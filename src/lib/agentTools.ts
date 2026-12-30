import crypto from "crypto";
import { generateContentWithFallback, TokenUsageSummary } from "./gemini";
import { getKarachiDateString, SehatDatabase } from "./db";
import { validateExtractedDocument } from "./validation";
import {
  computeBiomarkerReviewFlags,
  computeMedicineReviewFlags,
  isRecordPendingPharmacistVerification
} from "./cds";
import { detectDuplicateSaltsAndClasses, lookupPakistanMedicine } from "./pakMedicineDb";
import { evaluateClinicalSafety } from "./safetyEngine";
import {
  findPakistaniGenericsForMed,
  detectInteractions,
  detectAllergyConflicts,
  detectDuplicateTherapy,
  comparePrescriptionWithHistory
} from "./pakistaniData";
import {
  DocumentAnalysisResult,
  AgentStepTrace,
  MedicationScheduleItem,
  ActiveMedication,
  DrugInteraction,
  PrescriptionDiffItem
} from "./types";

type DailySlot = "subah" | "dopehar" | "shaam" | "raat";

function normalizeSlot(rawSlot: string): DailySlot {
  const s = rawSlot.toLowerCase().trim();
  if (s.includes("subah") || s.includes("morn") || s.includes("break") || s === "am") return "subah";
  if (s.includes("dopehar") || s.includes("after") || s.includes("noon") || s.includes("lunch")) return "dopehar";
  if (s.includes("shaam") || s.includes("even")) return "shaam";
  if (s.includes("raat") || s.includes("night") || s.includes("bed") || s.includes("din") || s === "pm") return "raat";
  return "subah";
}

export class GeminiJsonSyntaxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiJsonSyntaxError";
  }
}

function safeParseGeminiJson(rawText: string): Partial<DocumentAnalysisResult> {
  if (!rawText || !rawText.trim()) {
    throw new GeminiJsonSyntaxError("Gemini returned an empty response instead of JSON.");
  }
  const stripped = rawText.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const firstBrace = stripped.indexOf("{");
  const lastBrace = stripped.lastIndexOf("}");
  const extracted =
    firstBrace >= 0 && lastBrace > firstBrace
      ? stripped.slice(firstBrace, lastBrace + 1)
      : stripped;
  const candidate = extracted.replace(/,\s*([}\]])/g, "$1");
  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new GeminiJsonSyntaxError("Parsed Gemini JSON is not an object.");
    }
    return parsed as Partial<DocumentAnalysisResult>;
  } catch (err) {
    if (err instanceof GeminiJsonSyntaxError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    throw new GeminiJsonSyntaxError(`Malformed JSON from Gemini Vision: ${msg}`);
  }
}

function normalizeExtractedDocument(raw: Partial<DocumentAnalysisResult>): Partial<DocumentAnalysisResult> {
  const documentType = raw.documentType === "lab_report" ? "lab_report" : "prescription";

  const doctorOrLabInfo = {
    doctorName: raw.doctorOrLabInfo?.doctorName || "Attending Physician",
    clinicOrLabName: raw.doctorOrLabInfo?.clinicOrLabName || (documentType === "lab_report" ? "Diagnostic Laboratory" : "Medical Clinic"),
    specialty: raw.doctorOrLabInfo?.specialty || "General Medicine",
    date: raw.doctorOrLabInfo?.date || new Date().toISOString().split("T")[0],
    city: raw.doctorOrLabInfo?.city || "Pakistan"
  };

  const medicines = Array.isArray(raw.medicines)
    ? raw.medicines
      .filter((m) => m && typeof m.name === "string" && m.name.trim().length > 0)
      .map((med, idx) => {
        const normalizedSlots = Array.from(
          new Set((Array.isArray(med.slots) && med.slots.length > 0 ? med.slots : ["subah"]).map((slot) => normalizeSlot(String(slot))))
        );
        const enInstr = med.instructions?.en || `Take ${med.name} ${med.strength || ""} as directed.`.trim();
        const numericConfidence =
          typeof med.confidence === "number" && !Number.isNaN(med.confidence)
            ? Math.min(100, Math.max(10, Math.round(med.confidence)))
            : 92;
        const missingFields = Array.isArray(med.missingFields)
          ? med.missingFields.map((f) => String(f).trim()).filter(Boolean)
          : [];
        const hasMissingCore =
          missingFields.length > 0 ||
          !med.strength?.trim() ||
          /(illegible|unreadable|\?\?\?)/i.test(`${med.name} ${med.strength || ""} ${med.frequency || ""}`);
        const cdsFlags = computeMedicineReviewFlags({
          name: med.name.trim(),
          confidence: numericConfidence,
          confidenceLevel: med.confidenceLevel,
          requiresPharmacistReview: Boolean(med.requiresPharmacistReview || hasMissingCore)
        });
        return {
          ...med,
          id: med.id || `med-${idx + 1}`,
          name: med.name.trim(),
          genericSalt: typeof med.genericSalt === "string" ? med.genericSalt.trim() : undefined,
          strength: med.strength || "",
          dosage: typeof med.dosage === "string" ? med.dosage.trim() : undefined,
          frequency: med.frequency || "As directed",
          duration: med.duration || "As prescribed",
          route: typeof med.route === "string" ? med.route.trim() : "Oral",
          foodTiming: med.foodTiming || "after_food",
          slots: normalizedSlots,
          missingFields,
          needsManualVerification: Boolean(numericConfidence < 85 || cdsFlags.confidenceLevel === "low" || hasMissingCore),
          confidence: numericConfidence,
          confidenceLevel: cdsFlags.confidenceLevel,
          requiresPharmacistReview: cdsFlags.requiresPharmacistReview,
          instructions: {
            en: enInstr,
            roman_urdu: med.instructions?.roman_urdu || enInstr,
            urdu: med.instructions?.urdu || enInstr
          }
        };
      })
    : [];

  const biomarkers = Array.isArray(raw.biomarkers)
    ? raw.biomarkers
      .filter((b) => b && typeof b.name === "string")
      .map((bio) => {
        const enInterp =
          bio.interpretation?.en ||
          `${bio.name}: ${bio.value} ${bio.unit || ""} (${bio.status || "Reviewed"})`;
        const status = bio.status || "Normal";
        const bioFlags = computeBiomarkerReviewFlags({
          status,
          confidence: bio.confidence,
          confidenceLevel: bio.confidenceLevel,
          requiresPharmacistReview: bio.requiresPharmacistReview
        });
        const fallbackRange =
          bio.normalMin !== undefined && bio.normalMax !== undefined
            ? `${bio.normalMin} – ${bio.normalMax} ${bio.unit || ""}`.trim()
            : undefined;
        return {
          ...bio,
          panel: typeof bio.panel === "string" && bio.panel.trim() ? bio.panel.trim() : "Other",
          unit: bio.unit || "",
          referenceRange:
            typeof bio.referenceRange === "string" && bio.referenceRange.trim()
              ? bio.referenceRange.trim()
              : fallbackRange,
          status,
          confidence: bioFlags.confidence,
          confidenceLevel: bioFlags.confidenceLevel,
          requiresPharmacistReview: bioFlags.requiresPharmacistReview,
          interpretation: {
            en: enInterp,
            roman_urdu: bio.interpretation?.roman_urdu || enInterp,
            urdu: bio.interpretation?.urdu || enInterp
          }
        };
      })
    : [];

  const summaryEn = raw.summary?.en || (documentType === "lab_report" ? "Laboratory report extracted." : "Prescription extracted.");
  const summary = {
    en: summaryEn,
    roman_urdu: raw.summary?.roman_urdu || summaryEn,
    urdu: raw.summary?.urdu || summaryEn
  };

  return {
    documentType,
    doctorOrLabInfo,
    medicines,
    biomarkers,
    summary
  };
}

export interface AgentProgressCallback {
  (trace: AgentStepTrace): void;
}

export interface VisionExtractionResult {
  document: Partial<DocumentAnalysisResult>;
  modelUsed: string;
  tokenUsage: TokenUsageSummary;
}

const VISION_CACHE_TTL_MS = 15 * 60 * 1000;
const VISION_CACHE_MAX = 12;
const visionExtractionCache = new Map<string, { result: VisionExtractionResult; expiresAt: number }>();

// 6 Autonomous Agent Tools (1 consolidated Gemini Vision call + deterministic local safety/schedule tools)
export const AgentTools = {
  // Tool 1: Vision Extraction
  extract_medical_document: async (
    imageBase64: string,
    mimeType: string,
    onTrace?: (info: string) => void
  ): Promise<VisionExtractionResult> => {
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, "");
    const cacheKey = crypto.createHash("sha256").update(`${mimeType}:${cleanBase64}`).digest("hex");
    const cached = visionExtractionCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...cached.result,
        modelUsed: `${cached.result.modelUsed} (cached)`
      };
    }

    const prompt = `You are a Medical OCR & Structured Extraction Parser. Perform OCR extraction, structured field parsing, missing-field detection, and plain EN/Roman Urdu/Urdu instructions ONLY. Do NOT make autonomous diagnosis or autonomous prescription edits; deterministic safety rules evaluate risks server-side.
Return STRICT valid JSON only (no markdown):
{
  "documentType": "prescription" | "lab_report",
  "doctorOrLabInfo": { "doctorName": "", "clinicOrLabName": "", "specialty": "", "date": "YYYY-MM-DD", "city": "" },
  "medicines": [{
    "id": "med-1", "name": "", "genericSalt": "", "strength": "", "dosage": "1 tablet", "frequency": "", "duration": "", "route": "Oral",
    "foodTiming": "before_food" | "after_food" | "with_food" | "anytime",
    "slots": ["subah"|"dopehar"|"shaam"|"raat"],
    "missingFields": [],
    "confidence": 0-100,
    "confidenceLevel": "high" | "medium" | "low",
    "requiresPharmacistReview": true | false,
    "instructions": { "en": "", "roman_urdu": "", "urdu": "" }
  }],
  "biomarkers": [{
    "name": "", "panel": "CBC" | "HbA1c" | "FBS_RBS" | "Lipid_Profile" | "LFT" | "RFT" | "Thyroid" | "Vitamin_D" | "Vitamin_B12" | "Electrolytes" | "Other",
    "value": 0, "unit": "", "referenceRange": "exact printed range from report", "normalMin": 0, "normalMax": 0,
    "status": "Normal"|"High"|"Low"|"Critical",
    "confidence": 0-100,
    "confidenceLevel": "high" | "medium" | "low",
    "requiresPharmacistReview": true | false,
    "interpretation": { "en": "", "roman_urdu": "", "urdu": "" }
  }],
  "summary": { "en": "", "roman_urdu": "", "urdu": "" }
}
Rules: Extract every biomarker across CBC, HbA1c, FBS/RBS, Lipid Profile, LFT, RFT, Thyroid Profile, Vitamin D, Vitamin B12, and Electrolytes, ALWAYS preserving the printed lab referenceRange and unit from the report (never assume universal ranges). Never guess illegible handwriting silently. If handwritten name/strength/frequency is unclear, score confidence <85, set confidenceLevel="low", requiresPharmacistReview=true, and list unreadable attributes in "missingFields". Set requiresPharmacistReview=true for Critical/High/Low biomarkers. Use Urdu script for "urdu" and everyday Pakistani Roman Urdu for "roman_urdu".`;

    const strictRetryPrompt = `Return ONLY compact valid JSON (start with "{", end with "}", no markdown, keep every instruction/summary field under 15 words, escape all quotes):
{"documentType":"prescription"|"lab_report","doctorOrLabInfo":{"doctorName":"","clinicOrLabName":"","specialty":"","date":"YYYY-MM-DD","city":""},"medicines":[{"id":"med-1","name":"","genericSalt":"","strength":"","dosage":"1 tab","frequency":"","duration":"","route":"Oral","foodTiming":"after_food"|"before_food","slots":["subah"],"missingFields":[],"confidence":90,"instructions":{"en":"","roman_urdu":"","urdu":""}}],"biomarkers":[{"name":"","panel":"CBC","value":0,"unit":"","referenceRange":"","normalMin":0,"normalMax":0,"status":"Normal"|"High"|"Low"|"Critical","interpretation":{"en":"","roman_urdu":"","urdu":""}}],"summary":{"en":"","roman_urdu":"","urdu":""}}`;

    if (onTrace) onTrace("Calling consolidated Gemini Vision API with multimodal payload...");

    const imagePart = {
      inlineData: {
        data: cleanBase64,
        mimeType: mimeType.startsWith("image/") ? mimeType : "image/png"
      }
    };

    const callVision = (promptText: string) =>
      generateContentWithFallback({
        config: {
          responseMimeType: "application/json",
          maxOutputTokens: 8192,
          temperature: 0.1
        },
        contents: [
          {
            role: "user",
            parts: [{ text: promptText }, imagePart]
          }
        ]
      });

    let resultCall = await callVision(prompt);
    let parsed: Partial<DocumentAnalysisResult>;

    try {
      parsed = safeParseGeminiJson(resultCall.response.text || "");
    } catch (parseErr) {
      if (!(parseErr instanceof GeminiJsonSyntaxError)) {
        throw parseErr;
      }
      console.warn(
        "[AgentTools] Gemini Vision returned malformed/truncated JSON; retrying once with stricter concise JSON instruction:",
        parseErr.message
      );
      if (onTrace) onTrace("Retrying Gemini Vision once with stricter compact JSON instruction...");
      resultCall = await callVision(strictRetryPrompt);
      parsed = safeParseGeminiJson(resultCall.response.text || "");
    }

    const { modelUsed, tokenUsage } = resultCall;
    const extracted: VisionExtractionResult = {
      document: normalizeExtractedDocument(parsed),
      modelUsed,
      tokenUsage
    };

    if (visionExtractionCache.size >= VISION_CACHE_MAX) {
      const oldestKey = visionExtractionCache.keys().next().value;
      if (oldestKey) visionExtractionCache.delete(oldestKey);
    }
    visionExtractionCache.set(cacheKey, {
      result: extracted,
      expiresAt: Date.now() + VISION_CACHE_TTL_MS
    });

    return extracted;
  },

  // Tool 2: Hybrid Deterministic Safety Rules Engine (DDI, Allergies, Duplicate Salt, Ceilings, Precautions)
  evaluate_deterministic_safety: async (
    medicines: NonNullable<DocumentAnalysisResult["medicines"]>,
    patientId: string
  ) => {
    const [patient, records] = await Promise.all([
      SehatDatabase.getPatientById(patientId),
      SehatDatabase.getRecords(patientId)
    ]);
    const recentLabs = records
      .filter((r) => r.documentType === "lab_report" && Array.isArray(r.biomarkers))
      .sort((a, b) => new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime())
      .slice(0, 2)
      .flatMap((r) => r.biomarkers || []);

    return evaluateClinicalSafety({
      medicines,
      patient,
      recentLabs
    });
  },

  // Backwards-compatible wrapper accepting string[]
  check_drug_interactions: async (newMedicines: string[], patientId: string): Promise<DrugInteraction[]> => {
    if (!newMedicines || newMedicines.length === 0) {
      return [];
    }
    const syntheticMeds: NonNullable<DocumentAnalysisResult["medicines"]> = newMedicines.map((name, idx) => ({
      id: `check-${idx}`,
      name,
      strength: "",
      frequency: "As directed",
      duration: "As prescribed",
      foodTiming: "after_food",
      slots: ["subah"],
      confidence: 95,
      instructions: { en: "", roman_urdu: "", urdu: "" }
    }));

    const evaluation = await AgentTools.evaluate_deterministic_safety(syntheticMeds, patientId);
    if (evaluation.interactions.length > 0) {
      return evaluation.interactions;
    }

    // Preserve legacy string-based rules for any unlisted pairs
    const patient = await SehatDatabase.getPatientById(patientId);
    const existingMeds = patient ? patient.activeMedications.map((m) => m.name) : [];
    const allergies = patient?.allergies || [];
    const allMeds = [...newMedicines, ...existingMeds];
    const interactionAlerts: DrugInteraction[] = detectInteractions(allMeds).map((item) => ({
      severity: item.severity,
      category: "interaction",
      drugsInvolved: [item.pair[0].toUpperCase(), item.pair[1].toUpperCase()],
      clinicalReason: item.clinicalReason,
      mechanism: item.mechanism,
      whyThisAlert: item.whyThisAlert,
      evidenceSource: item.evidenceSource,
      recommendedAction: item.recommendedAction,
      recommendation: item.recommendation
    }));
    const allergyAlerts = detectAllergyConflicts(newMedicines, allergies);
    const pakSaltAlerts = detectDuplicateSaltsAndClasses(newMedicines, existingMeds);
    const legacyDuplicateAlerts = detectDuplicateTherapy(newMedicines, existingMeds).filter(
      (legacy) => !pakSaltAlerts.some((pak) => pak.drugsInvolved.join("|") === legacy.drugsInvolved.join("|"))
    );
    return [...allergyAlerts, ...pakSaltAlerts, ...interactionAlerts, ...legacyDuplicateAlerts];
  },

  // Tool 2b: Longitudinal Prescription Comparison vs Patient's Prior Prescription & Active DB Meds
  compare_prescription_with_history: async (
    patientId: string,
    extractedMedicines?: DocumentAnalysisResult["medicines"],
    excludeRecordId?: string
  ): Promise<PrescriptionDiffItem[]> => {
    if (!extractedMedicines || extractedMedicines.length === 0) return [];
    const [patient, previousRx] = await Promise.all([
      SehatDatabase.getPatientById(patientId),
      SehatDatabase.getLatestPrescription(patientId, excludeRecordId)
    ]);
    const existingMeds = patient?.activeMedications || [];
    return comparePrescriptionWithHistory(
      extractedMedicines.map((m) => ({ name: m.name, strength: m.strength, frequency: m.frequency })),
      existingMeds.map((m) => ({ name: m.name, dosage: m.dosage, frequency: m.frequency })),
      previousRx?.medicines?.map((m) => ({ name: m.name, strength: m.strength, frequency: m.frequency }))
    );
  },

  // Tool 3: Find Pakistani Generics & Calculate PKR Savings
  find_pakistani_generics: (medicines: { name: string; strength?: string }[]) => {
    const results = [];
    let totalSavings = 0;

    for (const med of medicines) {
      const match = findPakistaniGenericsForMed(med.name);
      const pakEntry = lookupPakistanMedicine(med.name);
      if (match) {
        const monthlySavings = (match.brandPricePKR - match.genericPricePKR) * 2; // ~2 packs per month avg
        totalSavings += monthlySavings;
        results.push({
          prescribedBrand: match.prescribedBrand,
          activeMolecule: match.activeMolecule,
          pakistaniGeneric: match.pakistaniGeneric,
          originPricePKR: match.brandPricePKR,
          genericPricePKR: match.genericPricePKR,
          monthlySavingsPKR: monthlySavings,
          drapApprovedNotes: match.drapNotes
        });
      } else if (pakEntry && pakEntry.affordablePakistaniGenerics.length > 0) {
        const topGen = pakEntry.affordablePakistaniGenerics[0];
        const monthlySavings = Math.max(40, (pakEntry.referenceBrandPricePKR - topGen.estimatedPricePKR) * 2);
        totalSavings += monthlySavings;
        results.push({
          prescribedBrand: med.name,
          activeMolecule: `${pakEntry.activeSalt} (${pakEntry.therapeuticClass})`,
          pakistaniGeneric: pakEntry.affordablePakistaniGenerics.map((g) => g.brandName).join(" / "),
          originPricePKR: pakEntry.referenceBrandPricePKR,
          genericPricePKR: topGen.estimatedPricePKR,
          monthlySavingsPKR: monthlySavings,
          drapApprovedNotes: `${topGen.manufacturerOrNote}. ${pakEntry.clinicalNotesEn}`
        });
      } else {
        results.push({
          prescribedBrand: med.name,
          activeMolecule: "Active molecule equivalent",
          pakistaniGeneric: `Generic ${med.name} (DRAP standard)`,
          originPricePKR: 350,
          genericPricePKR: 160,
          monthlySavingsPKR: 380,
          drapApprovedNotes: "Ask your local pharmacist for a DRAP registered equivalent."
        });
        totalSavings += 380;
      }
    }

    return { generics: results, totalMonthlySavingsPKR: totalSavings };
  },

  // Tool 4: Triage Red Flags & Emergency Guidance
  triage_red_flags: (
    documentType: "prescription" | "lab_report",
    medicines: string[],
    biomarkers?: { name: string; value: number | string; status: string }[],
    interactions?: { severity: string; clinicalReason: string }[]
  ) => {
    const redFlags = [];
    const doctorQuestions = {
      en: [
        "Are there any specific dietary restrictions I should observe with these medicines?",
        "What common side effects should I watch out for during the first week?",
        "When should I return for follow-up testing or prescription review?"
      ],
      roman_urdu: [
        "In adwiyat ke doran kya koi aisi cheez hai jo khanay se parhez karna chahiye?",
        "Pehle haftay mein kin mamooli ya ghair-mamooli asraat par nazar rakhni chahiye?",
        "Agla muaina ya lab test kitnay arsay baad karwana hoga?"
      ],
      urdu: [
        "ان ادویات کے استعمال کے دوران کون سی غذائی پرہیز لازمی ہے؟",
        "پہلے ہفتے میں کون سے ذیلی اثرات (سائیڈ ایفیکٹس) پر نظر رکھنی چاہیے؟",
        "اگلے معائنے یا ٹیسٹ کے لیے کب رجوع کرنا مناسب ہوگا؟"
      ]
    };

    const hasHighInteraction = interactions?.some((i) => i.severity === "HIGH");
    if (hasHighInteraction) {
      redFlags.push({
        level: "EMERGENCY" as const,
        title: {
          en: "Critical Drug Interaction Detected (GI Bleeding Risk)",
          roman_urdu: "Khatarnaak Dawai Ka Rabta (Maiday Mein Khoon Ka Khatra)",
          urdu: "انتہائی خطرناک ادویاتی تعامل (معدے میں زخم اور خون بہنے کا خدشہ)"
        },
        details: {
          en: "Simultaneous prescription of NSAID (Brufen) and Antiplatelet (Loprin/Aspirin) can cause acute gastrointestinal hemorrhage and cancel heart protection.",
          roman_urdu: "Brufen aur Loprin ek sath lene se maiday se khoon behne ka shadeed andesha hota hai.",
          urdu: "بروفین اور لوپرین بیک وقت لینے سے معدے میں السر اور خون کے اخراج کا شدید اندیشہ رہتا ہے۔"
        },
        actionRequired: {
          en: "DO NOT take both medicines together without consulting Dr. Kamran or your pharmacist immediately.",
          roman_urdu: "Dono adwiyat foran ek sath mat lein. Apne doctor se mutabadil dawai talab karein.",
          urdu: "دونوں ادویات ہرگز بیک وقت نہ لیں۔ فوراً ڈاکٹر یا مستند فارماسسٹ سے متبادل درد کش دوا لیں۔"
        }
      });

      doctorQuestions.en.unshift("Can we replace Brufen with a stomach-safe pain reliever like Paracetamol?");
      doctorQuestions.roman_urdu.unshift("Kya Brufen ki jagah Paracetamol ya koi maiday ke liye mehfooz dawai di ja sakti hai?");
      doctorQuestions.urdu.unshift("کیا بروفین کی جگہ پیراسیٹامول یا معدے کے لیے محفوظ دوا تجویز کی جا سکتی ہے؟");
    }

    if (biomarkers) {
      for (const b of biomarkers) {
        if (b.status === "Critical" || (b.name.toLowerCase().includes("hba1c") && Number(b.value) >= 8.5)) {
          redFlags.push({
            level: "WARNING" as const,
            title: {
              en: `Significantly Elevated ${b.name}: ${b.value}`,
              roman_urdu: `${b.name} Khatarnaak Hadd Tak Zyada Hai (${b.value})`,
              urdu: `${b.name} کی مقدار خطرناک حد تک زیادہ ہے (${b.value})`
            },
            details: {
              en: "Result exceeds safe clinical glycemic boundaries and heightens vascular complication risks.",
              roman_urdu: "Sugar ka yeh level dil, gurdon aur aankhon par asar andaaz ho sakta hai.",
              urdu: "شوگر کی یہ بلند سطح دل، گردوں اور بصارت کو متاثر کر سکتی ہے۔"
            },
            actionRequired: {
              en: "Schedule an urgent in-person clinical review with your endocrinologist.",
              roman_urdu: "Apne sugar ke specialist doctor se fori rabta karein.",
              urdu: "اپنے معالج ذیابیطس سے فوری رابطہ فرمائیں۔"
            }
          });
        }
        if (b.name.toLowerCase().includes("hemoglobin") && Number(b.value) < 10) {
          redFlags.push({
            level: "WARNING" as const,
            title: {
              en: `Moderate to Severe Anemia (Hemoglobin ${b.value} g/dL)`,
              roman_urdu: `Khoon Ki Shadeed Kami (Hemoglobin ${b.value} g/dL)`,
              urdu: `خون کی شدید کمی (ہیموگلوبن ${b.value} گرام/ڈی ایل)`
            },
            details: {
              en: "Low hemoglobin reduces oxygen delivery, causing dizziness, weakness, and elevated heart rate.",
              roman_urdu: "Khoon ki kami ki wajah se chakkar, kamzori aur thakan mehsoos ho sakti hai.",
              urdu: "خون کی کمی سستی، چکر اور دل کی دھڑکن تیز ہونے کا باعث بن سکتی ہے۔"
            },
            actionRequired: {
              en: "Discuss iron, B12, or dietary therapies with your physician.",
              roman_urdu: "Doctor se faulad (Iron) ki khorak ya supplements ke baray mein baat karein.",
              urdu: "ڈاکٹر کے مشورے سے آئرن یا فولاد کے سپلیمنٹ شروع فرمائیں۔"
            }
          });
        }
      }
    }

    return { redFlags, doctorQuestions };
  },

  // Tool 5: Save Medication Schedule into Database
  save_medication_schedule: async (patientId: string, extractedMedicines: DocumentAnalysisResult["medicines"]) => {
    if (!extractedMedicines || extractedMedicines.length === 0) return [];

    const todayStr = getKarachiDateString();
    const newItems: MedicationScheduleItem[] = [];
    const newActiveMeds: ActiveMedication[] = [];

    for (const med of extractedMedicines) {
      newActiveMeds.push({
        id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: med.name,
        dosage: med.strength || "Standard Dose",
        frequency: med.frequency,
        timing: med.foodTiming,
        slots: med.slots,
        prescribedDate: todayStr,
        notes: med.instructions.en
      });

      for (const slot of med.slots) {
        newItems.push({
          id: `sched-${Date.now()}-${slot}-${Math.random().toString(36).substring(2, 6)}`,
          patientId,
          medicineName: `${med.name} ${med.strength}`.trim(),
          dosage: "1 Dose / Tablet",
          timing: med.foodTiming,
          slot: slot,
          taken: false,
          instructionsUrdu: med.instructions.urdu,
          instructionsRoman: med.instructions.roman_urdu,
          instructionsEnglish: med.instructions.en,
          date: todayStr
        });
      }
    }

    await SehatDatabase.saveScheduleItems(newItems);
    await SehatDatabase.updatePatientMedications(patientId, newActiveMeds);
    return newItems;
  },

  // Tool 6: Generate Accessible Multilingual Summary
  generate_accessible_summary: async (
    dataSummary: { en: string; roman_urdu: string; urdu: string },
    interactions: { severity: string; clinicalReason: string }[],
    genericsCount: number,
    totalSavingsPKR: number
  ) => {
    return {
      en: `${dataSummary.en} ${interactions.length > 0 ? `Safety alert: ${interactions.length} interaction flagged.` : "No severe drug conflicts found."
        } Pakistani generic equivalents available: ${genericsCount} items, potential savings of PKR ${totalSavingsPKR}/month.`,
      roman_urdu: `${dataSummary.roman_urdu} ${interactions.length > 0 ? "Dawaon ka aapas mein khatra paya gaya hai." : "Tamam dawaon ka schedule taiyar hai."
        } Pakistani generic dawayen lene se taqreeban ${totalSavingsPKR} rupay mahana bachat ho sakti hai.`,
      urdu: `${dataSummary.urdu} ${interactions.length > 0 ? "توجہ طلب: دواؤں میں باہمی تعامل کا انتباہ جاری کیا گیا ہے۔" : "ادویات کا روزانہ معمول محفوظ ہے۔"
        } مقامی پاکستانی متبادل ادویات کے استعمال سے تقریباً ${totalSavingsPKR} روپے ماہانہ بچت ممکن ہے۔`
    };
  },

  // Human-in-the-Loop Verification: re-run safety + generic checks after pharmacist edits a medicine
  recheckRecordSafety: async (
    patientId: string,
    recordId: string,
    medicineIndex: number,
    newName: string,
    newStrength: string,
    actorName = "Pharmacist",
    clinicalNote?: string
  ): Promise<DocumentAnalysisResult | null> => {
    const existing = await SehatDatabase.getRecordById(recordId);
    if (!existing || !existing.medicines || !existing.medicines[medicineIndex]) {
      return null;
    }

    const previousMed = existing.medicines[medicineIndex];
    const editedMedicines = existing.medicines.map((med, idx) =>
      idx === medicineIndex
        ? {
            ...med,
            name: newName.trim(),
            strength: newStrength.trim(),
            confidence: 100,
            confidenceLevel: "high" as const,
            requiresPharmacistReview: false
          }
        : med
    );

    const medNames = editedMedicines.map((m) => m.name);
    const prescriptionDiff = await AgentTools.compare_prescription_with_history(patientId, editedMedicines, recordId);
    const safetyEvaluation = await AgentTools.evaluate_deterministic_safety(editedMedicines, patientId);
    const detectedInteractions = safetyEvaluation.interactions;

    // Re-evaluate CDS review flags against re-checked deterministic findings (keeps HIGH-interaction meds gated)
    const updatedMedicines = safetyEvaluation.normalizedMedicines.map((med) => {
      const flags = computeMedicineReviewFlags(med, detectedInteractions);
      return {
        ...med,
        confidenceLevel: flags.confidenceLevel,
        requiresPharmacistReview: flags.requiresPharmacistReview
      };
    });

    const validation = validateExtractedDocument({
      documentType: existing.documentType,
      medicines: updatedMedicines
    });
    const genericMatches = AgentTools.find_pakistani_generics(
      updatedMedicines.map((m) => ({ name: m.name, strength: m.strength }))
    );
    const triage = AgentTools.triage_red_flags(
      existing.documentType,
      medNames,
      existing.biomarkers,
      detectedInteractions
    );

    const baseSummary = {
      en: `CDS review updated for ${medNames.join(", ")}.`,
      roman_urdu: `Tasdeeq ke liye ${medNames.join(", ")} ka tajzia update kar diya gaya hai.`,
      urdu: `${medNames.join("، ")} کے لیے کلینیکل معاون جائزہ اپ ڈیٹ کر دیا گیا ہے۔`
    };
    const finalSummary = await AgentTools.generate_accessible_summary(
      baseSummary,
      detectedInteractions,
      genericMatches.generics.length,
      genericMatches.totalMonthlySavingsPKR
    );

    const stillLocked = isRecordPendingPharmacistVerification({
      medicines: updatedMedicines,
      biomarkers: existing.biomarkers,
      interactions: detectedInteractions,
      pharmacistReview: { status: "pending_review" },
      validation
    });

    const previousValue = `${previousMed.name} ${previousMed.strength}`.trim();
    const newValue = `${newName.trim()} ${newStrength.trim()}`.trim();
    const nowIso = new Date().toISOString();
    const auditEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordId,
      patientId,
      actorRole: "pharmacist" as const,
      actorName,
      action: "edited_medicine" as const,
      previousValue,
      newValue,
      clinicalNote:
        clinicalNote?.trim() ||
        "Pharmacist edited medicine extraction and re-executed drug interaction checks.",
      summary: `${actorName} updated "${previousValue}" → "${newValue}". Re-ran safety (${detectedInteractions.length} alerts).`,
      timestamp: nowIso
    };

    const updatedRecord: DocumentAnalysisResult = {
      ...existing,
      medicines: updatedMedicines,
      interactions: detectedInteractions,
      generics: genericMatches.generics,
      redFlags: triage.redFlags,
      doctorQuestions: triage.doctorQuestions,
      summary: finalSummary,
      totalMonthlySavingsPKR: genericMatches.totalMonthlySavingsPKR,
      prescriptionDiff,
      validation,
      pharmacistReview: stillLocked
        ? { status: "pending_review" }
        : existing.pharmacistReview,
      auditTrail: [...(existing.auditTrail || [])]
    };

    await SehatDatabase.saveRecord(updatedRecord);
    await SehatDatabase.appendAuditLog(auditEntry);
    await AgentTools.save_medication_schedule(patientId, [updatedMedicines[medicineIndex]]);
    return (await SehatDatabase.getRecordById(recordId)) || {
      ...updatedRecord,
      auditTrail: [auditEntry, ...(updatedRecord.auditTrail || [])]
    };
  }
};
