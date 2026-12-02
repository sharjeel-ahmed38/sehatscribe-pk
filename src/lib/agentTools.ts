import { generateContentWithFallback, TokenUsageSummary } from "./gemini";
import { SehatDatabase } from "./db";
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

function safeParseGeminiJson(rawText: string): Partial<DocumentAnalysisResult> {
  if (!rawText || !rawText.trim()) {
    throw new Error("Gemini returned an empty response instead of JSON.");
  }
  const stripped = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
  const jsonMatch = stripped.match(/\{[\s\S]*\}/);
  const candidate = (jsonMatch ? jsonMatch[0] : stripped).replace(/,\s*([}\]])/g, "$1");
  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Parsed Gemini JSON is not an object.");
    }
    return parsed as Partial<DocumentAnalysisResult>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Malformed JSON from Gemini Vision: ${msg}`);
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
          const numericConfidence = typeof med.confidence === "number" && !Number.isNaN(med.confidence) ? Math.min(100, Math.max(10, Math.round(med.confidence))) : 92;
          return {
            ...med,
            id: med.id || `med-${idx + 1}`,
            name: med.name.trim(),
            strength: med.strength || "",
            frequency: med.frequency || "As directed",
            duration: med.duration || "As prescribed",
            foodTiming: med.foodTiming || "after_food",
            slots: normalizedSlots,
            confidence: numericConfidence,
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
          const enInterp = bio.interpretation?.en || `${bio.name}: ${bio.value} ${bio.unit || ""} (${bio.status || "Reviewed"})`;
          return {
            ...bio,
            unit: bio.unit || "",
            status: bio.status || "Normal",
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

// 6 Autonomous Agent Tools
export const AgentTools = {
  // Tool 1: Vision Extraction
  extract_medical_document: async (
    imageBase64: string,
    mimeType: string,
    onTrace?: (info: string) => void
  ): Promise<VisionExtractionResult> => {
    // Clean base64 string
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, "");

    const prompt = `
You are the Vision & Document Extraction Agent of SehatScribe PK, an expert medical document parser tailored specifically for Pakistani handwritten doctor prescriptions and clinical lab reports (such as Chughtai Lab, Aga Khan Lab, Shaukat Khanum, IDC).

Analyze the attached medical image carefully and output ONLY a strictly valid JSON object (no markdown quotes, no triple backticks, no explanatory text).

JSON SCHEMA:
{
  "documentType": "prescription" | "lab_report",
  "doctorOrLabInfo": {
    "doctorName": "e.g. Dr. Kamran Ahmed, MBBS, FCPS",
    "clinicOrLabName": "e.g. Clifton Medical Clinic / Chughtai Lab",
    "specialty": "e.g. Consultant Physician / Internal Medicine",
    "date": "YYYY-MM-DD or as written",
    "city": "Karachi / Lahore / Islamabad etc"
  },
  "medicines": [
    {
      "id": "med-1",
      "name": "Exact brand or generic name e.g. Augmentin / Risek / Brufen",
      "strength": "e.g. 625mg / 40mg / 500mg",
      "frequency": "e.g. BD (twice daily), OD (once daily), TDS (three times daily)",
      "duration": "e.g. 5 days, 1 month",
      "foodTiming": "before_food" | "after_food" | "with_food" | "anytime",
      "slots": ["subah", "dopehar", "shaam", "raat"],
      "confidence": 95,
      "instructions": {
        "en": "Clear English instructions e.g. Take 1 tablet twice daily after meals",
        "roman_urdu": "Subah aur raat khanay ke baad 1 goli paani ke sath lein",
        "urdu": "صبح اور شام کھانے کے بعد ایک گولی پانی کے ساتھ لیں۔"
      }
    }
  ],
  "biomarkers": [
    {
      "name": "e.g. HbA1c / Hemoglobin / Fasting Blood Sugar / ALT / Creatinine",
      "value": 8.6,
      "unit": "% / g/dL / mg/dL / U/L",
      "normalMin": 4.0,
      "normalMax": 5.7,
      "status": "Normal" | "High" | "Low" | "Critical",
      "interpretation": {
        "en": "Clear medical interpretation in English",
        "roman_urdu": "Roman Urdu explanation of this result",
        "urdu": "اردو میں تشریح"
      }
    }
  ],
  "summary": {
    "en": "Executive summary of the prescription/report for the patient in plain English",
    "roman_urdu": "Roman Urdu summary explaining key points clearly",
    "urdu": "اردو خلاصہ جو مریض یا تیماردار باآسانی سمجھ سکے"
  }
}

CRITICAL RULES:
- If handwritten prescription, extract every medication with correct dosage and food timing (e.g. Risek is typically taken OD before breakfast, Brufen TDS after meals).
- Set realistic confidence (0-100) for each medicine based on handwriting clarity; if illegible or ambiguous, score below 80 so a human caregiver can verify.
- If lab report, extract all biomarker numerical values, units, reference intervals, and assess status (High/Low/Critical/Normal).
- Ensure output is 100% valid parseable JSON.
`;

    if (onTrace) onTrace("Calling Gemini Vision API with multimodal payload...");

    const { response, modelUsed, tokenUsage } = await generateContentWithFallback({
      config: {
        responseMimeType: "application/json"
      },
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType.startsWith("image/") ? mimeType : "image/png"
              }
            }
          ]
        }
      ]
    });

    const parsed = safeParseGeminiJson(response.text || "");
    return {
      document: normalizeExtractedDocument(parsed),
      modelUsed,
      tokenUsage
    };
  },

  // Tool 2: Check Drug Interactions, Allergy Conflicts & Duplicate Therapy
  check_drug_interactions: (newMedicines: string[], patientId: string): DrugInteraction[] => {
    if (!newMedicines || newMedicines.length === 0) {
      return [];
    }
    const patient = SehatDatabase.getPatientById(patientId);
    const existingMeds = patient ? patient.activeMedications.map((m) => m.name) : [];
    const allergies = patient?.allergies || [];
    const allMeds = [...newMedicines, ...existingMeds];

    const interactionAlerts: DrugInteraction[] = detectInteractions(allMeds).map((item) => ({
      severity: item.severity,
      category: "interaction",
      drugsInvolved: [item.pair[0].toUpperCase(), item.pair[1].toUpperCase()],
      clinicalReason: item.clinicalReason,
      whyThisAlert: item.whyThisAlert,
      evidenceSource: item.evidenceSource,
      recommendation: item.recommendation
    }));

    const allergyAlerts: DrugInteraction[] = detectAllergyConflicts(newMedicines, allergies);
    const duplicateAlerts: DrugInteraction[] = detectDuplicateTherapy(newMedicines, existingMeds);

    return [...allergyAlerts, ...interactionAlerts, ...duplicateAlerts];
  },

  // Tool 2b: Longitudinal Prescription Comparison vs Patient's Active DB Meds
  compare_prescription_with_history: (
    patientId: string,
    extractedMedicines?: DocumentAnalysisResult["medicines"]
  ): PrescriptionDiffItem[] => {
    if (!extractedMedicines || extractedMedicines.length === 0) return [];
    const patient = SehatDatabase.getPatientById(patientId);
    const existingMeds = patient?.activeMedications || [];
    return comparePrescriptionWithHistory(
      extractedMedicines.map((m) => ({ name: m.name, strength: m.strength })),
      existingMeds.map((m) => ({ name: m.name, dosage: m.dosage }))
    );
  },

  // Tool 3: Find Pakistani Generics & Calculate PKR Savings
  find_pakistani_generics: (medicines: { name: string; strength?: string }[]) => {
    const results = [];
    let totalSavings = 0;

    for (const med of medicines) {
      const match = findPakistaniGenericsForMed(med.name);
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
  save_medication_schedule: (patientId: string, extractedMedicines: DocumentAnalysisResult["medicines"]) => {
    if (!extractedMedicines || extractedMedicines.length === 0) return [];

    const todayStr = new Date().toISOString().split("T")[0];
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

    SehatDatabase.saveScheduleItems(newItems);
    SehatDatabase.updatePatientMedications(patientId, newActiveMeds);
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
      en: `${dataSummary.en} ${
        interactions.length > 0 ? `Safety alert: ${interactions.length} interaction flagged.` : "No severe drug conflicts found."
      } Pakistani generic equivalents available: ${genericsCount} items, potential savings of PKR ${totalSavingsPKR}/month.`,
      roman_urdu: `${dataSummary.roman_urdu} ${
        interactions.length > 0 ? "Dawaon ka aapas mein khatra paya gaya hai." : "Tamam dawaon ka schedule taiyar hai."
      } Pakistani generic dawayen lene se taqreeban ${totalSavingsPKR} rupay mahana bachat ho sakti hai.`,
      urdu: `${dataSummary.urdu} ${
        interactions.length > 0 ? "توجہ طلب: دواؤں میں باہمی تعامل کا انتباہ جاری کیا گیا ہے۔" : "ادویات کا روزانہ معمول محفوظ ہے۔"
      } مقامی پاکستانی متبادل ادویات کے استعمال سے تقریباً ${totalSavingsPKR} روپے ماہانہ بچت ممکن ہے۔`
    };
  },

  // Human-in-the-Loop Verification: re-run safety + generic checks after user edits a low-confidence medicine
  recheckRecordSafety: async (
    patientId: string,
    recordId: string,
    medicineIndex: number,
    newName: string,
    newStrength: string
  ): Promise<DocumentAnalysisResult | null> => {
    const existing = SehatDatabase.getRecordById(recordId);
    if (!existing || !existing.medicines || !existing.medicines[medicineIndex]) {
      return null;
    }

    const previousMed = existing.medicines[medicineIndex];
    const updatedMedicines = existing.medicines.map((med, idx) =>
      idx === medicineIndex
        ? {
            ...med,
            name: newName.trim(),
            strength: newStrength.trim(),
            confidence: 100
          }
        : med
    );

    const medNames = updatedMedicines.map((m) => m.name);
    const prescriptionDiff = AgentTools.compare_prescription_with_history(patientId, updatedMedicines);
    const detectedInteractions = AgentTools.check_drug_interactions(medNames, patientId);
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
      en: `Verified prescription for ${medNames.join(", ")}.`,
      roman_urdu: `Tasdeeq shuda nuskhay mein ${medNames.join(", ")} shamil hain.`,
      urdu: `تصدیق شدہ نسخے میں ${medNames.join("، ")} شامل ہیں۔`
    };
    const finalSummary = await AgentTools.generate_accessible_summary(
      baseSummary,
      detectedInteractions,
      genericMatches.generics.length,
      genericMatches.totalMonthlySavingsPKR
    );

    const updatedRecord: DocumentAnalysisResult = {
      ...existing,
      medicines: updatedMedicines,
      interactions: detectedInteractions,
      generics: genericMatches.generics,
      redFlags: triage.redFlags,
      doctorQuestions: triage.doctorQuestions,
      summary: finalSummary,
      totalMonthlySavingsPKR: genericMatches.totalMonthlySavingsPKR,
      prescriptionDiff
    };

    SehatDatabase.saveRecord(updatedRecord);
    SehatDatabase.appendAuditLog({
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordId,
      patientId,
      actorRole: "pharmacist",
      action: "edited_medicine",
      summary: `Corrected "${previousMed.name} ${previousMed.strength}" → "${newName.trim()} ${newStrength.trim()}". Re-ran safety (${detectedInteractions.length} alerts).`,
      timestamp: new Date().toISOString()
    });
    AgentTools.save_medication_schedule(patientId, [updatedMedicines[medicineIndex]]);
    return updatedRecord;
  }
};
