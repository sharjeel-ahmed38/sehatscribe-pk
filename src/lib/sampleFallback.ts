import { DocumentAnalysisResult, Language, PatientProfile } from "./types";
import { TokenUsageSummary } from "./gemini";

export const RATE_LIMIT_BADGE_TEXT = "Live API Rate-Limited — Showing Cached Gemini 2.5 Output";

export type BuiltinSampleId = "sample_1_rx" | "sample_2_lab";

const SAMPLE_1_RX_DOCUMENT: Partial<DocumentAnalysisResult> = {
  documentType: "prescription",
  doctorOrLabInfo: {
    doctorName: "Dr. Kamran Ahmed",
    clinicOrLabName: "Dr. Kamran Ahmed Clinic — Karachi Family Medical Complex",
    specialty: "Internal Medicine",
    date: "2026-11-30",
    city: "Karachi"
  },
  medicines: [
    {
      id: "med-sample-augmentin",
      name: "Augmentin",
      strength: "625mg",
      frequency: "Twice daily (BD)",
      duration: "5 Days",
      foodTiming: "after_food",
      slots: ["subah", "raat"],
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 tablet twice daily after breakfast and dinner for 5 days.",
        roman_urdu: "Subah aur raat khane ke baad 1 goli 5 din tak lein.",
        urdu: "صبح اور رات کھانے کے بعد ایک گولی 5 دن تک استعمال کریں۔"
      }
    },
    {
      id: "med-sample-risek",
      name: "Risek",
      strength: "40mg",
      frequency: "Once daily before breakfast (OD)",
      duration: "14 Days",
      foodTiming: "before_food",
      slots: ["subah"],
      confidence: 95,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 capsule 30 minutes before breakfast daily for 14 days to protect the stomach.",
        roman_urdu: "Subah nashtay se 30 minute pehle khali pait 1 capsule 14 din tak lein.",
        urdu: "صبح ناشتے سے 30 منٹ پہلے خالی پیٹ ایک کیپسول 14 دن تک لیں۔"
      }
    },
    {
      id: "med-sample-brufen",
      name: "Brufen",
      strength: "400mg",
      frequency: "Three times daily (TDS)",
      duration: "3 Days",
      foodTiming: "after_food",
      slots: ["subah", "dopehar", "raat"],
      confidence: 81,
      confidenceLevel: "low",
      requiresPharmacistReview: true,
      instructions: {
        en: "Handwritten dosage requires pharmacist verification: 1 tablet three times daily after meals for joint pain (Hold if taking Loprin/Aspirin).",
        roman_urdu: "Dard ke liye 1 goli subah, dopehar, raat khane ke baad — magar Loprin ke sath doktor se mashwara zaroori hai.",
        urdu: "درد کے لیے صبح، دوپہر، رات کھانے کے بعد ایک گولی، لیکن لوپرین کے ساتھ ڈاکٹر سے مشورہ ضروری ہے۔"
      }
    }
  ],
  biomarkers: [],
  summary: {
    en: "Prescription from Dr. Kamran Ahmed includes Augmentin 625mg (antibiotic, 5 days), Risek 40mg (stomach protection before breakfast), and Brufen 400mg (pain relief, caution with active Loprin 75mg).",
    roman_urdu: "Dr. Kamran Ahmed ke nuskhay mein Augmentin 625mg, subah khali pait Risek 40mg aur dard ke liye Brufen 400mg shamil hain (Loprin ke sath Brufen par ehtiyat zaroori hai).",
    urdu: "ڈاکٹر کامران احمد کے نسخے میں آگمنٹن 625 ملی گرام، ناشتے سے پہلے رائزک 40 ملی گرام اور درد کے لیے بروفین 400 ملی گرام شامل ہیں (لوپرین کے ساتھ بروفین میں احتیاط ضروری ہے)۔"
  }
};

const SAMPLE_2_LAB_DOCUMENT: Partial<DocumentAnalysisResult> = {
  documentType: "lab_report",
  doctorOrLabInfo: {
    doctorName: "Dr. Sarah Niazi / Prof. Dr. A. S. Chughtai",
    clinicOrLabName: "Chughtai Lab (Karachi)",
    specialty: "Clinical Biochemistry & Hematology",
    date: "2026-11-30",
    city: "Karachi"
  },
  medicines: [],
  biomarkers: [
    {
      name: "HbA1c (Glycated Hemoglobin)",
      value: 8.6,
      unit: "%",
      normalMin: 4.0,
      normalMax: 5.7,
      status: "Critical",
      confidence: 95,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Markedly elevated 3-month average blood sugar (8.6% vs target <7.0%). Consult diabetologist to review Glucophage dosing.",
        roman_urdu: "3 mahinon ki ausat sugar 8.6% hai jo kafi zyada hai. Diabetologist se Glucophage ki miqdar par mashwara karein.",
        urdu: "تین ماہ کی اوسط شوگر 8.6 فیصد ہے جو نمایاں طور پر زیادہ ہے؛ ڈاکٹر سے رجوع کریں۔"
      }
    },
    {
      name: "Fasting Blood Glucose",
      value: 192,
      unit: "mg/dL",
      normalMin: 70,
      normalMax: 100,
      status: "High",
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Elevated fasting blood glucose (192 mg/dL).",
        roman_urdu: "Khali pait blood sugar 192 mg/dL hai jo normal (100) se zyada hai.",
        urdu: "خالی پیٹ بلڈ شوگر 192 ہے جو نارمل حد سے زیادہ ہے۔"
      }
    },
    {
      name: "Estimated Average Glucose (eAG)",
      value: 200,
      unit: "mg/dL",
      normalMin: 70,
      normalMax: 126,
      status: "High",
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Elevated estimated average glucose corresponding to HbA1c 8.6%.",
        roman_urdu: "Ausat glucose 200 mg/dL hai jo barhi hui sugar ko zahir karta hai.",
        urdu: "اوسط گلوکوز 200 ہے جو زیادہ بلڈ شوگر کی نشاندہی کرتا ہے۔"
      }
    },
    {
      name: "Hemoglobin (Hb)",
      value: 9.6,
      unit: "g/dL",
      normalMin: 12.0,
      normalMax: 15.5,
      status: "Low",
      confidence: 94,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Low hemoglobin (9.6 g/dL) indicating moderate anemia requiring clinical correlation and iron/ferritin follow-up.",
        roman_urdu: "Khoon ki kami (Hemoglobin 9.6 g/dL) hai; doctor se iron aur khoon ke test ka poochiye.",
        urdu: "ہیموگلوبن 9.6 کم ہے جو خون کی کمی کی علامت ہے؛ ڈاکٹر سے مشورہ کریں۔"
      }
    },
    {
      name: "Total RBC Count",
      value: 3.7,
      unit: "mil/uL",
      normalMin: 4.2,
      normalMax: 5.4,
      status: "Low",
      confidence: 94,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Mildly reduced red blood cell count.",
        roman_urdu: "Red blood cells (RBC) ki tadad mamool se thori kam hai.",
        urdu: "خون کے سرخ خلیات کی تعداد معمول سے کچھ کم ہے۔"
      }
    },
    {
      name: "Serum Creatinine",
      value: 0.9,
      unit: "mg/dL",
      normalMin: 0.6,
      normalMax: 1.2,
      status: "Normal",
      confidence: 97,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      interpretation: {
        en: "Normal kidney filtration marker (0.9 mg/dL).",
        roman_urdu: "Gurdon ka test (Creatinine 0.9) bilkul normal hai.",
        urdu: "گردوں کا ٹیسٹ (کریٹینین 0.9) بالکل نارمل ہے۔"
      }
    }
  ],
  summary: {
    en: "Chughtai Lab report shows critical glycemic elevation (HbA1c 8.6%, FBS 192 mg/dL) and low Hemoglobin (9.6 g/dL), while Serum Creatinine (0.9 mg/dL) remains normal.",
    roman_urdu: "Chughtai Lab report mein HbA1c (8.6%) aur khali pait sugar (192) zyada hai aur khoon (Hb 9.6) kam hai, jabke gurdon ka test normal (0.9) hai.",
    urdu: "چغتائی لیب کی رپورٹ میں شوگر (HbA1c 8.6%) زیادہ اور خون (9.6) کم ہے جبکہ گردوں کا ٹیسٹ نارمل ہے۔"
  }
};

export function getCachedSampleExtraction(sampleHint?: BuiltinSampleId): {
  document: Partial<DocumentAnalysisResult>;
  modelUsed: string;
  tokenUsage: TokenUsageSummary;
} | null {
  if (sampleHint !== "sample_1_rx" && sampleHint !== "sample_2_lab") {
    return null;
  }

  const doc = sampleHint === "sample_1_rx" ? SAMPLE_1_RX_DOCUMENT : SAMPLE_2_LAB_DOCUMENT;
  return {
    document: JSON.parse(JSON.stringify(doc)) as Partial<DocumentAnalysisResult>,
    modelUsed: "gemini-2.5-flash (cached fallback)",
    tokenUsage: {
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0
    }
  };
}

export function buildRateLimitedChatFallback(
  message: string,
  language: Language,
  patient: PatientProfile | undefined,
  documentContext?: {
    medicines?: { name: string; strength?: string }[];
    interactions?: { severity: string; drugsInvolved: string[]; clinicalReason?: string }[];
    biomarkers?: { name: string; value: unknown; status: string; unit?: string }[];
  }
): string {
  const q = message.toLowerCase();
  const patientName = patient?.name || "Patient";
  const activeMeds = patient?.activeMedications?.map((m) => `${m.name} ${m.dosage}`).join(", ") || "Glucophage 500mg, Loprin 75mg";
  const allergies = patient?.allergies?.join(", ") || "Sulfa Drugs, Penicillin sensitivity (mild)";
  const docMeds = documentContext?.medicines?.map((m) => `${m.name} ${m.strength || ""}`.trim()).filter(Boolean) || [];

  if (q.includes("brufen") || q.includes("loprin") || q.includes("bleed") || q.includes("interact")) {
    if (language === "urdu") {
      return `${patientName} کی موجودہ ادویات میں Loprin (اسپرین 75mg) شامل ہے۔ Brufen (آئبوپروفین) ایک NSAID ہے جو Loprin کے ساتھ معدے میں خون بہنے (GI bleeding) کا خطرہ بڑھاتی ہے اور گردوں پر دباؤ ڈال سکتی ہے۔ درد کے لیے ڈاکٹر یا فارماسسٹ سے محفوظ متبادل پوچھیں۔`;
    }
    if (language === "roman_urdu") {
      return `${patientName} pehle se Loprin (Aspirin 75mg) le rahi hain. Brufen (NSAID) aur Loprin ek sath lene se maiday mein bleeding ka khatra aur gurdon par dabao barh jata hai, aur Loprin ka dil ko bachane wala asar kam ho sakta hai. Brufen rok kar doctor se mehfooz painkiller poochiye.`;
    }
    return `${patientName} is currently on Loprin (Aspirin 75mg). Combining Brufen (an NSAID) with Loprin increases gastrointestinal bleeding risk, reduces Loprin's cardioprotective effect, and stresses the kidneys in diabetes/hypertension. Avoid Brufen and consult her doctor for a safer pain option.`;
  }

  if (q.includes("allerg") || q.includes("augmentin") || q.includes("penicillin") || q.includes("sulfa")) {
    if (language === "urdu") {
      return `${patientName} کے پروفائل میں ${allergies} کی الرجی درج ہے۔ اگر نسخے میں Augmentin (پینسلین گروپ) شامل ہو تو دینے سے پہلے ڈاکٹر کو الرجی کے بارے میں ضرور آگاہ کریں۔`;
    }
    if (language === "roman_urdu") {
      return `${patientName} ke record mein ${allergies} ki allergy darj hai. Kyunki Augmentin penicillin group ki dawai hai, is liye shuru karne se pehle doctor ya pharmacist ko allergy zaroor batayein.`;
    }
    return `${patientName}'s profile lists allergies to ${allergies}. Because Augmentin is a penicillin-class antibiotic, alert her doctor or pharmacist before starting it so they can confirm safety or switch classes.`;
  }

  if (language === "urdu") {
    return `${patientName} کی فعال ادویات: ${activeMeds}۔${docMeds.length > 0 ? ` حالیہ دستاویز کی ادویات: ${docMeds.join("، ")}۔` : ""} درج الرجی: ${allergies}۔ کسی بھی نئی دوا یا خوراک میں تبدیلی سے پہلے اپنے معالج سے مشورہ کریں۔`;
  }
  if (language === "roman_urdu") {
    return `${patientName} ki mojooda dawaiyan: ${activeMeds}.${docMeds.length > 0 ? ` Is nuskhay ki dawaiyan: ${docMeds.join(", ")}.` : ""} Allergy record: ${allergies}. Khurak ya timing ke liye hamesha doctor ki hidayat par amal karein.`;
  }
  return `${patientName}'s active medications: ${activeMeds}.${docMeds.length > 0 ? ` Current document medicines: ${docMeds.join(", ")}.` : ""} Documented allergies: ${allergies}. Please review any high-risk alerts or dosage changes with her attending physician or pharmacist.`;
}
