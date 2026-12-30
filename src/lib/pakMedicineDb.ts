import { ExplainableClinicalAlert } from "./pakistaniData";

export type TherapeuticSafetyClass =
  | "nsaid_antiplatelet"
  | "analgesic_antipyretic"
  | "penicillin_antibiotic"
  | "ppi"
  | "biguanide_antidiabetic"
  | "statin"
  | "ccb_antihypertensive"
  | "beta_blocker"
  | "nitroimidazole"
  | "sulfonamide";

export interface PakistanMedicineEntry {
  id: string;
  activeSalt: string;
  therapeuticClass: string;
  safetyClass: TherapeuticSafetyClass;
  adultDailyCeiling: string;
  commonBrands: string[];
  affordablePakistaniGenerics: {
    brandName: string;
    manufacturerOrNote: string;
    estimatedPricePKR: number;
  }[];
  referenceBrandPricePKR: number;
  clinicalNotesEn: string;
  clinicalNotesUrdu: string;
  relatedLabKeywords?: string[];
}

export const PAKISTAN_MEDICINE_REGISTRY: PakistanMedicineEntry[] = [
  {
    id: "salt-paracetamol",
    activeSalt: "Paracetamol (Acetaminophen)",
    therapeuticClass: "Analgesic / Antipyretic",
    safetyClass: "analgesic_antipyretic",
    adultDailyCeiling: "Max 4,000mg / 24h (lower in liver impairment)",
    commonBrands: ["panadol", "calpol", "disprol", "paramol", "febrol", "paracetamol", "acetaminophen"],
    affordablePakistaniGenerics: [
      { brandName: "Disprol 500mg", manufacturerOrNote: "GSK / Local DRAP Bioequivalent", estimatedPricePKR: 35 },
      { brandName: "Paramol 500mg", manufacturerOrNote: "Mediceena / DRAP Standard", estimatedPricePKR: 32 },
      { brandName: "Febrol 500mg", manufacturerOrNote: "Highnoon Labs", estimatedPricePKR: 40 },
    ],
    referenceBrandPricePKR: 85,
    clinicalNotesEn: "Stomach-safe analgesic option vs. NSAIDs; avoid exceeding total 4g/day across combination products.",
    clinicalNotesUrdu: "درد اور بخار کے لیے معدے کے لیے نسبتاً محفوظ دوا؛ 24 گھنٹوں میں 4000 ملی گرام سے تجاوز نہ کریں۔",
  },
  {
    id: "salt-co-amoxiclav",
    activeSalt: "Co-amoxiclav (Amoxicillin + Clavulanic Acid)",
    therapeuticClass: "Beta-Lactam / Penicillin Antibiotic",
    safetyClass: "penicillin_antibiotic",
    adultDailyCeiling: "Max 3,000mg Amoxicillin eq / 24h",
    commonBrands: ["augmentin", "calamox", "curam", "masticlav", "amoxil", "klamox", "co-amoxiclav", "amoxicillin"],
    affordablePakistaniGenerics: [
      { brandName: "Calamox 625mg", manufacturerOrNote: "Bosch Pharma (DRAP Approved)", estimatedPricePKR: 210 },
      { brandName: "Curam 625mg", manufacturerOrNote: "Sandoz / Local Equivalent", estimatedPricePKR: 195 },
      { brandName: "Masticlav 625mg", manufacturerOrNote: "Getz Pharma", estimatedPricePKR: 190 },
    ],
    referenceBrandPricePKR: 420,
    clinicalNotesEn: "Contains Penicillin-class Amoxicillin; contraindicated in patients with documented Penicillin hypersensitivity.",
    clinicalNotesUrdu: "اس میں پینسلین گروپ کی اموکسیسلن شامل ہے؛ پینسلین الرجی والے مریضوں میں ہرگز استعمال نہ کریں۔",
  },
  {
    id: "salt-aspirin",
    activeSalt: "Aspirin (Acetylsalicylic Acid)",
    therapeuticClass: "Antiplatelet / Salicylate NSAID",
    safetyClass: "nsaid_antiplatelet",
    adultDailyCeiling: "75–300mg/day cardiac antiplatelet ceiling",
    commonBrands: ["loprin", "ascard", "disprin", "ecosprin", "aspirin"],
    affordablePakistaniGenerics: [
      { brandName: "Ascard 75mg", manufacturerOrNote: "Atco Labs (DRAP Registered)", estimatedPricePKR: 38 },
      { brandName: "Loprin 75mg", manufacturerOrNote: "Highnoon Labs", estimatedPricePKR: 45 },
    ],
    referenceBrandPricePKR: 65,
    clinicalNotesEn: "Cardioprotective antiplatelet; combining with systemic NSAIDs (e.g. Brufen) elevates GI bleed risk.",
    clinicalNotesUrdu: "دل اور خون کی نالیوں کی حفاظت کے لیے کم مقدار اسپرین؛ دیگر NSAIDs کے ساتھ معدے میں خون بہنے کا خطرہ بڑھتا ہے۔",
  },
  {
    id: "salt-metformin",
    activeSalt: "Metformin HCl",
    therapeuticClass: "Biguanide Oral Antidiabetic",
    safetyClass: "biguanide_antidiabetic",
    adultDailyCeiling: "Max 2,550mg / 24h (assess renal eGFR / Creatinine)",
    commonBrands: ["glucophage", "neodipar", "metfor", "metformin", "glucobay-m"],
    affordablePakistaniGenerics: [
      { brandName: "Neodipar 500mg", manufacturerOrNote: "Sanofi / Local Equivalent", estimatedPricePKR: 75 },
      { brandName: "Metfor 500mg", manufacturerOrNote: "Pharmevo / DRAP Standard", estimatedPricePKR: 68 },
    ],
    referenceBrandPricePKR: 180,
    clinicalNotesEn: "First-line type 2 diabetes therapy; take with or after meals and monitor HbA1c & renal Creatinine.",
    clinicalNotesUrdu: "ذیابیطس کی بنیادی دوا؛ کھانے کے بعد لیں اور شوگر (HbA1c) و گردوں کے ٹیسٹ (Creatinine) کی نگرانی کریں۔",
    relatedLabKeywords: ["hba1c", "glucose", "sugar", "fbs", "creatinine"],
  },
  {
    id: "salt-omeprazole",
    activeSalt: "Omeprazole",
    therapeuticClass: "Proton Pump Inhibitor (PPI)",
    safetyClass: "ppi",
    adultDailyCeiling: "Max 80mg / 24h (standard 20–40mg OD)",
    commonBrands: ["risek", "omega", "omez", "prosan", "losec", "omeprazole"],
    affordablePakistaniGenerics: [
      { brandName: "Omega 40mg / 20mg", manufacturerOrNote: "Ferozsons Labs (DRAP Approved)", estimatedPricePKR: 145 },
      { brandName: "Omez 40mg", manufacturerOrNote: "Barrett Hodgson / Local DRAP", estimatedPricePKR: 140 },
    ],
    referenceBrandPricePKR: 380,
    clinicalNotesEn: "Take 30 minutes before breakfast for optimal gastric acid suppression.",
    clinicalNotesUrdu: "بہترین اثر کے لیے صبح ناشتے سے 30 منٹ پہلے خالی پیٹ استعمال کریں۔",
  },
  {
    id: "salt-ibuprofen",
    activeSalt: "Ibuprofen",
    therapeuticClass: "Non-Steroidal Anti-Inflammatory (NSAID)",
    safetyClass: "nsaid_antiplatelet",
    adultDailyCeiling: "Max 2,400mg / 24h (lowest effective short duration)",
    commonBrands: ["brufen", "arinac", "profan", "ibufen", "advil", "ibuprofen"],
    affordablePakistaniGenerics: [
      { brandName: "Profan 400mg", manufacturerOrNote: "Efroze Chemical (DRAP Approved)", estimatedPricePKR: 48 },
      { brandName: "Ibufen 400mg", manufacturerOrNote: "Local DRAP Standard", estimatedPricePKR: 45 },
    ],
    referenceBrandPricePKR: 110,
    clinicalNotesEn: "NSAID pain/inflammation relief; avoid co-administration with Aspirin (Loprin/Ascard) or renal impairment.",
    clinicalNotesUrdu: "درد و سوزش کی NSAID دوا؛ لوپرین/اسکارڈ کے ساتھ معدے میں زخم اور گردوں پر دباؤ کا خطرہ بڑھتا ہے۔",
    relatedLabKeywords: ["creatinine", "hemoglobin", "hb", "rbc"],
  },
  {
    id: "salt-atorvastatin",
    activeSalt: "Atorvastatin Calcium",
    therapeuticClass: "HMG-CoA Reductase Inhibitor (Statin)",
    safetyClass: "statin",
    adultDailyCeiling: "Max 80mg / 24h",
    commonBrands: ["lipitor", "atorva", "lipirex", "avas", "atorvastatin"],
    affordablePakistaniGenerics: [
      { brandName: "Atorva 20mg", manufacturerOrNote: "Highnoon Labs (DRAP Approved)", estimatedPricePKR: 280 },
      { brandName: "Lipirex 20mg", manufacturerOrNote: "Getz Pharma", estimatedPricePKR: 295 },
    ],
    referenceBrandPricePKR: 850,
    clinicalNotesEn: "Lipid-lowering therapy for cardiovascular prevention; typically dosed in the evening.",
    clinicalNotesUrdu: "کولیسٹرول کم کرنے اور دل کی حفاظت کی دوا؛ عموماً رات کے وقت لی جاتی ہے۔",
  },
  {
    id: "salt-amlodipine",
    activeSalt: "Amlodipine Besylate",
    therapeuticClass: "Dihydropyridine Calcium Channel Blocker",
    safetyClass: "ccb_antihypertensive",
    adultDailyCeiling: "Max 10mg / 24h",
    commonBrands: ["norvasc", "amlocard", "sofvasc", "amlod", "amlodipine"],
    affordablePakistaniGenerics: [
      { brandName: "Amlocard 5mg", manufacturerOrNote: "Hilton Pharma (DRAP Approved)", estimatedPricePKR: 95 },
      { brandName: "Sofvasc 5mg", manufacturerOrNote: "Sami Pharma", estimatedPricePKR: 110 },
    ],
    referenceBrandPricePKR: 390,
    clinicalNotesEn: "Once-daily blood pressure medication; monitor ankle swelling and blood pressure trends.",
    clinicalNotesUrdu: "بلڈ پریشر کنٹرول کرنے کی دوا؛ ٹخنوں میں سوجن یا چکر کی صورت میں معالج کو آگاہ کریں۔",
  },
  {
    id: "salt-bisoprolol",
    activeSalt: "Bisoprolol Fumarate",
    therapeuticClass: "Cardioselective Beta-1 Blocker",
    safetyClass: "beta_blocker",
    adultDailyCeiling: "Max 20mg / 24h (typical 2.5–10mg OD)",
    commonBrands: ["concor", "bisor", "cardicor", "biso", "bisoprolol"],
    affordablePakistaniGenerics: [
      { brandName: "Bisor 5mg", manufacturerOrNote: "Getz Pharma (DRAP Approved)", estimatedPricePKR: 130 },
      { brandName: "Cardicor 5mg", manufacturerOrNote: "Pharmevo", estimatedPricePKR: 135 },
    ],
    referenceBrandPricePKR: 340,
    clinicalNotesEn: "Rate-control and blood pressure therapy; do not discontinue abruptly without physician guidance.",
    clinicalNotesUrdu: "دل کی دھڑکن اور بلڈ پریشر کو متوازن رکھنے کی دوا؛ ڈاکٹر کے مشورے کے بغیر اچانک بند نہ کریں۔",
  },
  {
    id: "salt-metronidazole",
    activeSalt: "Metronidazole",
    therapeuticClass: "Nitroimidazole Antimicrobial",
    safetyClass: "nitroimidazole",
    adultDailyCeiling: "Max 2,000mg / 24h",
    commonBrands: ["flagyl", "entamizole", "metrogyl", "metronidazole"],
    affordablePakistaniGenerics: [
      { brandName: "Metrogyl 400mg", manufacturerOrNote: "Local DRAP Standard", estimatedPricePKR: 55 },
      { brandName: "Entamizole", manufacturerOrNote: "Abbott / Compounded", estimatedPricePKR: 95 },
    ],
    referenceBrandPricePKR: 130,
    clinicalNotesEn: "Anaerobic/protozoal antimicrobial; strictly avoid alcohol-containing syrups during treatment.",
    clinicalNotesUrdu: "جراثیم کش دوا؛ علاج کے دوران الکحل والے شربت سے پرہیز کریں۔",
  },
  {
    id: "salt-cotrimoxazole",
    activeSalt: "Trimethoprim + Sulfamethoxazole",
    therapeuticClass: "Sulfonamide Antibiotic",
    safetyClass: "sulfonamide",
    adultDailyCeiling: "Max 1,920mg / 24h",
    commonBrands: ["septran", "bactrim", "cotrimoxazole", "sulfamethoxazole", "sulfa"],
    affordablePakistaniGenerics: [
      { brandName: "Septran DS", manufacturerOrNote: "GSK / DRAP Approved", estimatedPricePKR: 65 },
    ],
    referenceBrandPricePKR: 95,
    clinicalNotesEn: "Sulfonamide class; contraindicated in patients with documented Sulfa allergy.",
    clinicalNotesUrdu: "سلفونامائیڈ گروپ کی دوا؛ سلفا الرجی والے مریضوں میں ہرگز استعمال نہ کریں۔",
  },
];

export function lookupPakistanMedicine(medName: string): PakistanMedicineEntry | null {
  if (!medName || !medName.trim()) return null;
  const clean = medName.toLowerCase().trim();
  const firstToken = clean.split(/[\s(]+/)[0] || clean;

  for (const entry of PAKISTAN_MEDICINE_REGISTRY) {
    if (
      entry.commonBrands.some(
        (b) => clean.includes(b) || b === firstToken
      ) ||
      entry.activeSalt.toLowerCase().includes(firstToken)
    ) {
      return entry;
    }
  }
  return null;
}

/**
 * Deterministic server-side Duplicate Salt & Overlapping Therapeutic Class check.
 * Raises a HIGH-severity "Duplicate Salt Risk" alert whenever two local Pakistani brands
 * share the exact active generic salt or belong to overlapping NSAID/Antiplatelet exposure.
 */
export function detectDuplicateSaltsAndClasses(
  newMedList: string[],
  existingMedList: string[]
): ExplainableClinicalAlert[] {
  const alerts: ExplainableClinicalAlert[] = [];

  interface RegisteredMed {
    rawName: string;
    brandRoot: string;
    source: "New Rx" | "Active DB";
    entry: PakistanMedicineEntry;
  }

  const resolved: RegisteredMed[] = [];
  const addMed = (raw: string, source: "New Rx" | "Active DB") => {
    const entry = lookupPakistanMedicine(raw);
    if (!entry) return;
    resolved.push({
      rawName: raw.trim(),
      brandRoot: raw.toLowerCase().trim().split(/\s+/)[0] || raw.toLowerCase().trim(),
      source,
      entry,
    });
  };

  for (const m of newMedList) addMed(m, "New Rx");
  for (const m of existingMedList) addMed(m, "Active DB");

  // 1. Exact Duplicate Salt Detection across different brands (or repeated in New Rx)
  const bySaltId = new Map<string, RegisteredMed[]>();
  for (const item of resolved) {
    const list = bySaltId.get(item.entry.id) || [];
    list.push(item);
    bySaltId.set(item.entry.id, list);
  }

  for (const group of bySaltId.values()) {
    const hasNewRx = group.some((g) => g.source === "New Rx");
    const uniqueBrandRoots = new Set(group.map((g) => g.brandRoot));
    const newRxCount = group.filter((g) => g.source === "New Rx").length;

    if (hasNewRx && (uniqueBrandRoots.size >= 2 || newRxCount >= 2)) {
      const saltName = group[0].entry.activeSalt;
      const brandLabels = Array.from(new Set(group.map((g) => g.rawName.toUpperCase())));
      alerts.push({
        severity: "HIGH",
        category: "duplicate_therapy",
        drugsInvolved: brandLabels,
        clinicalReason: `Duplicate Salt Risk: ${brandLabels.join(" and ")} both contain the same active generic salt (${saltName}). Concurrent administration risks accidental double-dosing and exceeding the safe ceiling (${group[0].entry.adultDailyCeiling}).`,
        mechanism: `Identical active molecule (${saltName}) prescribed or continued across distinct Pakistani brand names, causing additive systemic exposure.`,
        whyThisAlert: `Both ${group.map((g) => `${g.rawName} [${g.source}]`).join(" and ")} map to ${saltName} in Pakistan's clinical salt registry.`,
        evidenceSource: "Pakistan Clinical Salt Registry / WHO ATC / DRAP Safety Guidelines",
        recommendedAction: `Do NOT administer both brands together. Confirm with the prescribing doctor or pharmacist which single brand containing ${saltName} should be continued.`,
        recommendation: {
          en: `DUPLICATE SALT RISK: Both ${brandLabels.join(" & ")} contain ${saltName}. Confirm with your pharmacist before taking both to prevent overdose.`,
          roman_urdu: `DUPLICATE SALT KHATRA: ${brandLabels.join(" aur ")} dono mein ek hi salt (${saltName}) hai. Double dose se bachnay ke liye pharmacist ya doctor se tasdeeq karein.`,
          urdu: `ڈپلیکیٹ سالٹ خطرہ: ${brandLabels.join(" اور ")} دونوں میں ایک ہی فعال سالٹ (${saltName}) شامل ہے۔ دوہری خوراک سے بچنے کے لیے فوراً فارماسسٹ یا ڈاکٹر سے تصدیق کریں۔`,
        },
      });
    }
  }

  // 2. Overlapping NSAID / Antiplatelet Safety Class Check across different salts
  const nsaidClassMeds = resolved.filter((r) => r.entry.safetyClass === "nsaid_antiplatelet");
  const distinctNsaidSalts = new Set(nsaidClassMeds.map((r) => r.entry.id));
  const hasNewNsaid = nsaidClassMeds.some((r) => r.source === "New Rx");

  if (hasNewNsaid && distinctNsaidSalts.size >= 2) {
    const involvedLabels = Array.from(new Set(nsaidClassMeds.map((m) => m.rawName.toUpperCase())));
    const involvedSalts = Array.from(new Set(nsaidClassMeds.map((m) => m.entry.activeSalt)));
    const alreadyCoveredByExplicitPair =
      involvedLabels.some((l) => l.includes("BRUFEN") || l.includes("IBUPROFEN")) &&
      involvedLabels.some((l) => l.includes("LOPRIN") || l.includes("ASPIRIN"));

    if (!alreadyCoveredByExplicitPair) {
      alerts.push({
        severity: "HIGH",
        category: "duplicate_therapy",
        drugsInvolved: involvedLabels,
        clinicalReason: `Overlapping NSAID / Antiplatelet Class Risk: ${involvedLabels.join(" + ")} (${involvedSalts.join(" + ")}) overlap on COX-1 gastric mucosa and renal prostaglandin inhibition, elevating GI bleeding and renal injury risk.`,
        mechanism: `Concurrent NSAID / Salicylate exposure across ${involvedSalts.join(" and ")} suppresses gastroprotective prostaglandins and impairs platelet/renal homeostasis.`,
        whyThisAlert: `Active medications and new prescription include overlapping Pakistani NSAID/antiplatelet brands (${involvedLabels.join(", ")}).`,
        evidenceSource: "BNF / WHO Essential Medicines / DRAP NSAID Safety Alert",
        recommendedAction: `Hold overlapping systemic NSAID and consult physician/pharmacist for gastro-safe analgesia (e.g., Paracetamol).`,
        recommendation: {
          en: `OVERLAPPING NSAID/ANTIPLATELET RISK: ${involvedLabels.join(" and ")} increase GI bleeding risk when combined. Consult your pharmacist or doctor.`,
          roman_urdu: `KHABARDAAR: ${involvedLabels.join(" aur ")} ek hi NSAID/antiplatelet class se hain — ek sath lene se maiday mein bleeding ka khatra barh jata hai.`,
          urdu: `خبردار: ${involvedLabels.join(" اور ")} ایک ہی NSAID/اینٹی پلیٹلیٹ گروپ سے ہیں؛ بیک وقت استعمال سے معدے میں خون بہنے کا شدید خطرہ بڑھ جاتا ہے۔`,
        },
      });
    }
  }

  return alerts;
}
