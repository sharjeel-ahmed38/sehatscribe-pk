import { Language } from "./types";

const PATIENT_NAME_URDU: Record<string, string> = {
  "ammi (salma bibi)": "امی (سلمیٰ بی بی)",
  ammi: "امی",
  "ayesha tariq": "عائشہ طارق",
  "hamza ali": "حمزہ علی",
};

const PERSON_NAME_URDU: Record<string, string> = {
  "bilal ahmed": "بلال احمد",
  "tariq mahmood": "طارق محمود",
  "mrs. saima ali": "مسز صائمہ علی",
};

const CONDITION_URDU: Record<string, string> = {
  "type 2 diabetes mellitus": "ذیابیطس ٹائپ 2 (شوگر)",
  hypertension: "بلڈ پریشر (ہائپرٹینشن)",
  "mild osteoarthritis": "جوڑوں کا ہلکا درد",
  "pregnancy (2nd trimester - 22 weeks)": "حمل (دوسرا سہ ماہی - 22 ہفتے)",
  "iron deficiency anemia": "خون اور آئرن کی کمی (انیمیا)",
  "vitamin d deficiency": "وٹامن ڈی کی کمی",
  "mild intermittent childhood asthma": "بچوں کا ہلکا دمہ (استھما)",
  "acute tonsillitis": "گلے اور ٹانسلز کا شدید انفیکشن",
  "acute infection": "شدید انفیکشن",
};

const ALLERGY_URDU: Record<string, string> = {
  "sulfa drugs": "سلفا ادویات سے الرجی",
  "penicillin sensitivity (mild)": "پینسلین الرجی (ہلکی)",
  penicillin: "پینسلین الرجی",
  "nsaid sensitivity (stomach ulcer risk)": "درد کش ادویات (NSAID) سے الرجی — معدے کے زخم کا خطرہ",
  "aspirin / salicylate sensitivity": "اسپرین / سیلی سیلیٹ الرجی",
};

export function localizePatientName(name: string, language: Language): string {
  const clean = (name || "").trim();
  if (!clean || language !== "urdu") return clean;
  return PATIENT_NAME_URDU[clean.toLowerCase()] || clean;
}

export function localizePatientShortName(name: string, language: Language): string {
  const clean = (name || "").trim();
  const shortEn = clean.split(" (")[0].trim() || clean;
  if (language !== "urdu") return shortEn;
  return PATIENT_NAME_URDU[clean.toLowerCase()] || PATIENT_NAME_URDU[shortEn.toLowerCase()] || shortEn;
}

export function localizePersonName(name: string, language: Language): string {
  const clean = (name || "").trim();
  if (!clean || language !== "urdu") return clean;
  return PERSON_NAME_URDU[clean.toLowerCase()] || clean;
}

export function localizeCondition(condition: string, language: Language): string {
  const clean = (condition || "").trim();
  if (!clean || language !== "urdu") return clean;
  const lower = clean.toLowerCase();
  if (CONDITION_URDU[lower]) return CONDITION_URDU[lower];
  if (lower.includes("diabetes")) return "ذیابیطس (شوگر)";
  if (lower.includes("hypertension") || lower.includes("blood pressure")) return "بلڈ پریشر (ہائپرٹینشن)";
  if (lower.includes("osteoarthritis") || lower.includes("arthritis")) return "جوڑوں کا درد";
  if (lower.includes("anemia")) return "خون کی کمی (انیمیا)";
  if (lower.includes("pregnant") || lower.includes("pregnancy")) return "حمل";
  if (lower.includes("asthma")) return "دمہ (استھما)";
  if (lower.includes("kidney") || lower.includes("renal") || lower.includes("ckd")) return "گردوں کی بیماری (CKD)";
  return clean;
}

export function localizeAllergy(allergy: string, language: Language): string {
  const clean = (allergy || "").trim();
  if (!clean || language !== "urdu") return clean;
  const lower = clean.toLowerCase();
  if (ALLERGY_URDU[lower]) return ALLERGY_URDU[lower];
  if (lower.includes("sulfa")) return "سلفا ادویات سے الرجی";
  if (lower.includes("penicillin")) return "پینسلین الرجی";
  if (lower.includes("nsaid")) return "درد کش ادویات (NSAID) سے الرجی";
  if (lower.includes("aspirin") || lower.includes("salicylate")) return "اسپرین الرجی";
  return clean;
}

export function localizeFrequency(frequency: string, language: Language): string {
  const clean = (frequency || "").trim();
  if (!clean || language !== "urdu") return clean;
  const lower = clean.toLowerCase();
  if (lower.includes("once daily") || /\bod\b/.test(lower)) return "روزانہ ایک بار";
  if (lower.includes("twice daily") || /\bbd\b/.test(lower) || /\bbid\b/.test(lower)) return "دن میں دو بار";
  if (lower.includes("three times") || /\btds\b/.test(lower) || /\btid\b/.test(lower)) return "دن میں تین بار";
  if (lower.includes("four times") || /\bqid\b/.test(lower)) return "دن میں چار بار";
  if (lower.includes("wheeze") || lower.includes("as needed") || /\bprn\b/.test(lower)) {
    return "ضرورت کے وقت (سانس کی تکلیف میں)";
  }
  if (lower.includes("before breakfast")) return "ناشتے سے پہلے روزانہ ایک بار";
  if (lower.includes("as directed")) return "ڈاکٹر کی ہدایت کے مطابق";
  return clean;
}
