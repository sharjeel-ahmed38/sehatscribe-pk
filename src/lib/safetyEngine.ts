import {
  DrugInteraction,
  ExtractedMedicine,
  LabBiomarker,
  PatientProfile,
} from "./types";

export type SafetyRuleSeverity = "high" | "medium" | "low";

export type SafetyRuleCategory =
  | "interaction"
  | "allergy"
  | "duplicate_therapy"
  | "precaution"
  | "dosage_ceiling";

export interface SafetyRuleFinding {
  ruleId: string;
  category: SafetyRuleCategory;
  severity: SafetyRuleSeverity;
  drugsInvolved: string[];
  clinicalRationale: string;
  mechanism: string;
  whyThisAlert: string;
  evidenceReference: string;
  recommendedAction: string;
  recommendation: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

export interface ManualVerificationFlag {
  medicineIndex: number;
  medicineName: string;
  status: "Needs Manual Verification";
  reasons: string[];
}

export interface ClinicalSafetyEvaluationInput {
  medicines: ExtractedMedicine[];
  patient?: PatientProfile | null;
  recentLabs?: LabBiomarker[];
}

export interface ClinicalSafetyEvaluationOutput {
  findings: SafetyRuleFinding[];
  interactions: DrugInteraction[];
  normalizedMedicines: ExtractedMedicine[];
  manualVerificationFlags: ManualVerificationFlag[];
  hasHighRisk: boolean;
  requiresPharmacistSignOff: boolean;
}

interface CanonicalDrugDefinition {
  saltId: string;
  saltName: string;
  therapeuticClass: string;
  safetyGroups: string[];
  allergyTags: string[];
  aliases: string[];
  dailyCeilingMg?: number;
  hepaticCeilingMg?: number;
}

const CANONICAL_DRUGS: CanonicalDrugDefinition[] = [
  {
    saltId: "paracetamol",
    saltName: "Paracetamol (Acetaminophen)",
    therapeuticClass: "Analgesic / Antipyretic",
    safetyGroups: ["analgesic"],
    allergyTags: ["paracetamol", "acetaminophen"],
    aliases: [
      "panadol",
      "calpol",
      "disprol",
      "paramol",
      "febrol",
      "paracetamol",
      "acetaminophen",
    ],
    dailyCeilingMg: 4000,
    hepaticCeilingMg: 2000,
  },
  {
    saltId: "co_amoxiclav",
    saltName: "Amoxicillin + Clavulanic Acid",
    therapeuticClass: "Penicillin / Beta-Lactam Antibiotic",
    safetyGroups: ["penicillin", "beta_lactam"],
    allergyTags: ["penicillin", "amoxicillin", "ampicillin", "beta-lactam", "augmentin"],
    aliases: [
      "augmentin",
      "calamox",
      "curam",
      "masticlav",
      "klamox",
      "co-amoxiclav",
      "amoxil",
      "amoxicillin",
    ],
    dailyCeilingMg: 3000,
  },
  {
    saltId: "ampicillin",
    saltName: "Ampicillin",
    therapeuticClass: "Penicillin / Beta-Lactam Antibiotic",
    safetyGroups: ["penicillin", "beta_lactam"],
    allergyTags: ["penicillin", "ampicillin", "amoxicillin", "beta-lactam"],
    aliases: ["ampicillin", "ampiclox"],
    dailyCeilingMg: 4000,
  },
  {
    saltId: "aspirin",
    saltName: "Aspirin (Acetylsalicylic Acid)",
    therapeuticClass: "Antiplatelet / Salicylate NSAID",
    safetyGroups: ["antiplatelet", "salicylate", "nsaid_class"],
    allergyTags: ["aspirin", "salicylate", "nsaid", "loprin", "disprin"],
    aliases: ["loprin", "ascard", "disprin", "ecosprin", "aspirin", "acetylsalicylic"],
    dailyCeilingMg: 4000,
  },
  {
    saltId: "ibuprofen",
    saltName: "Ibuprofen",
    therapeuticClass: "Non-Steroidal Anti-Inflammatory (NSAID)",
    safetyGroups: ["nsaid", "nsaid_class"],
    allergyTags: ["nsaid", "ibuprofen", "brufen"],
    aliases: ["brufen", "arinac", "profan", "ibufen", "advil", "ibuprofen"],
    dailyCeilingMg: 2400,
  },
  {
    saltId: "mefenamic_acid",
    saltName: "Mefenamic Acid",
    therapeuticClass: "Non-Steroidal Anti-Inflammatory (NSAID)",
    safetyGroups: ["nsaid", "nsaid_class"],
    allergyTags: ["nsaid", "mefenamic", "ponstan"],
    aliases: ["ponstan", "mefenamic", "mefnac"],
    dailyCeilingMg: 1500,
  },
  {
    saltId: "diclofenac",
    saltName: "Diclofenac",
    therapeuticClass: "Non-Steroidal Anti-Inflammatory (NSAID)",
    safetyGroups: ["nsaid", "nsaid_class"],
    allergyTags: ["nsaid", "diclofenac", "voltral", "voltaren"],
    aliases: ["voltral", "voltaren", "dicloran", "cataflam", "diclofenac"],
    dailyCeilingMg: 150,
  },
  {
    saltId: "naproxen",
    saltName: "Naproxen",
    therapeuticClass: "Non-Steroidal Anti-Inflammatory (NSAID)",
    safetyGroups: ["nsaid", "nsaid_class"],
    allergyTags: ["nsaid", "naproxen", "synflex"],
    aliases: ["synflex", "naprosyn", "naproxen"],
    dailyCeilingMg: 1250,
  },
  {
    saltId: "warfarin",
    saltName: "Warfarin Sodium",
    therapeuticClass: "Vitamin K Antagonist Anticoagulant",
    safetyGroups: ["anticoagulant"],
    allergyTags: ["warfarin"],
    aliases: ["warfarin", "coumadin", "marevan"],
  },
  {
    saltId: "clopidogrel",
    saltName: "Clopidogrel",
    therapeuticClass: "P2Y12 Antiplatelet Agent",
    safetyGroups: ["antiplatelet", "cyp2c19_substrate"],
    allergyTags: ["clopidogrel"],
    aliases: ["clopidogrel", "plavix", "lowplat", "nopid"],
    dailyCeilingMg: 300,
  },
  {
    saltId: "omeprazole",
    saltName: "Omeprazole",
    therapeuticClass: "Proton Pump Inhibitor (PPI)",
    safetyGroups: ["ppi", "cyp2c19_inhibitor"],
    allergyTags: ["omeprazole", "ppi"],
    aliases: ["risek", "omega", "omez", "prosan", "losec", "omeprazole"],
    dailyCeilingMg: 80,
  },
  {
    saltId: "esomeprazole",
    saltName: "Esomeprazole",
    therapeuticClass: "Proton Pump Inhibitor (PPI)",
    safetyGroups: ["ppi", "cyp2c19_inhibitor"],
    allergyTags: ["esomeprazole", "ppi"],
    aliases: ["nexium", "esomeprazole", "esokem"],
    dailyCeilingMg: 80,
  },
  {
    saltId: "metformin",
    saltName: "Metformin HCl",
    therapeuticClass: "Biguanide Oral Antidiabetic",
    safetyGroups: ["biguanide"],
    allergyTags: ["metformin"],
    aliases: ["glucophage", "neodipar", "metfor", "metformin"],
    dailyCeilingMg: 2550,
  },
  {
    saltId: "lisinopril",
    saltName: "Lisinopril",
    therapeuticClass: "ACE Inhibitor",
    safetyGroups: ["ace_inhibitor"],
    allergyTags: ["lisinopril", "ace inhibitor"],
    aliases: ["lisinopril", "zestril"],
    dailyCeilingMg: 80,
  },
  {
    saltId: "enalapril",
    saltName: "Enalapril",
    therapeuticClass: "ACE Inhibitor",
    safetyGroups: ["ace_inhibitor"],
    allergyTags: ["enalapril", "ace inhibitor"],
    aliases: ["enalapril", "renitec"],
    dailyCeilingMg: 40,
  },
  {
    saltId: "ramipril",
    saltName: "Ramipril",
    therapeuticClass: "ACE Inhibitor",
    safetyGroups: ["ace_inhibitor"],
    allergyTags: ["ramipril", "ace inhibitor"],
    aliases: ["ramipril", "tritace"],
    dailyCeilingMg: 10,
  },
  {
    saltId: "captopril",
    saltName: "Captopril",
    therapeuticClass: "ACE Inhibitor",
    safetyGroups: ["ace_inhibitor"],
    allergyTags: ["captopril", "ace inhibitor"],
    aliases: ["captopril", "capoten"],
    dailyCeilingMg: 150,
  },
  {
    saltId: "spironolactone",
    saltName: "Spironolactone",
    therapeuticClass: "Potassium-Sparing Diuretic",
    safetyGroups: ["potassium_sparing_diuretic"],
    allergyTags: ["spironolactone"],
    aliases: ["spironolactone", "aldactone"],
    dailyCeilingMg: 400,
  },
  {
    saltId: "amiloride",
    saltName: "Amiloride",
    therapeuticClass: "Potassium-Sparing Diuretic",
    safetyGroups: ["potassium_sparing_diuretic"],
    allergyTags: ["amiloride"],
    aliases: ["amiloride", "moduretic"],
  },
  {
    saltId: "cotrimoxazole",
    saltName: "Trimethoprim + Sulfamethoxazole",
    therapeuticClass: "Sulfonamide Antibiotic",
    safetyGroups: ["sulfonamide"],
    allergyTags: ["sulfa", "sulfonamide", "sulfamethoxazole", "cotrimoxazole"],
    aliases: ["septran", "bactrim", "cotrimoxazole", "co-trimoxazole", "sulfamethoxazole"],
    dailyCeilingMg: 1920,
  },
  {
    saltId: "atorvastatin",
    saltName: "Atorvastatin",
    therapeuticClass: "HMG-CoA Reductase Inhibitor (Statin)",
    safetyGroups: ["statin"],
    allergyTags: ["atorvastatin", "statin"],
    aliases: ["lipitor", "atorva", "lipirex", "avas", "atorvastatin"],
    dailyCeilingMg: 80,
  },
  {
    saltId: "amlodipine",
    saltName: "Amlodipine",
    therapeuticClass: "Calcium Channel Blocker",
    safetyGroups: ["ccb"],
    allergyTags: ["amlodipine"],
    aliases: ["norvasc", "amlocard", "sofvasc", "amlod", "amlodipine"],
    dailyCeilingMg: 10,
  },
  {
    saltId: "bisoprolol",
    saltName: "Bisoprolol",
    therapeuticClass: "Beta-1 Blocker",
    safetyGroups: ["beta_blocker"],
    allergyTags: ["bisoprolol"],
    aliases: ["concor", "bisor", "cardicor", "bisoprolol"],
    dailyCeilingMg: 20,
  },
  {
    saltId: "metronidazole",
    saltName: "Metronidazole",
    therapeuticClass: "Nitroimidazole Antimicrobial",
    safetyGroups: ["nitroimidazole"],
    allergyTags: ["metronidazole"],
    aliases: ["flagyl", "entamizole", "metrogyl", "metronidazole"],
    dailyCeilingMg: 2000,
  },
  {
    saltId: "ciprofloxacin",
    saltName: "Ciprofloxacin",
    therapeuticClass: "Fluoroquinolone Antibiotic",
    safetyGroups: ["fluoroquinolone"],
    allergyTags: ["ciprofloxacin", "fluoroquinolone"],
    aliases: ["ciprofloxacin", "ciproxin", "novidat"],
    dailyCeilingMg: 1500,
  },
  {
    saltId: "doxycycline",
    saltName: "Doxycycline",
    therapeuticClass: "Tetracycline Antibiotic",
    safetyGroups: ["tetracycline"],
    allergyTags: ["doxycycline", "tetracycline"],
    aliases: ["doxycycline", "vibramycin"],
  },
];

interface ResolvedMedicineRecord {
  index: number;
  source: "New Rx" | "Active DB";
  rawName: string;
  brandRoot: string;
  strength?: string;
  dosage?: string;
  frequency?: string;
  genericSaltInput?: string;
  canonical?: CanonicalDrugDefinition;
}

const ILLEGIBLE_MARKER_REGEX =
  /(illegible|unreadable|unclear|\?\?\?|cannot read|blurry|unknown medicine)/i;

function resolveCanonicalDrug(
  name: string,
  genericSalt?: string
): CanonicalDrugDefinition | undefined {
  const cleanName = (name || "").toLowerCase().trim();
  const cleanSalt = (genericSalt || "").toLowerCase().trim();

  if (cleanName) {
    for (const def of CANONICAL_DRUGS) {
      if (
        def.aliases.some((alias) => cleanName.includes(alias)) ||
        cleanName.includes(def.saltName.toLowerCase())
      ) {
        return def;
      }
    }
  }

  if (cleanSalt) {
    for (const def of CANONICAL_DRUGS) {
      if (
        def.aliases.some((alias) => cleanSalt.includes(alias)) ||
        cleanSalt.includes(def.saltName.toLowerCase())
      ) {
        return def;
      }
    }
  }

  return undefined;
}

function normalizeBrandRoot(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(\d+(?:\.\d+)?\s*(mg|mcg|ug|g|gm|ml)|tab|tablet|cap|capsule|syrup|syp)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseStrengthMgValue(strengthStr?: string, dosageStr?: string): number | null {
  const candidates = [strengthStr || "", dosageStr || ""];
  for (const raw of candidates) {
    const cleaned = raw.toLowerCase().replace(/,/g, "").trim();
    const match = cleaned.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|ug|g|gm)\b/);
    if (match) {
      const value = parseFloat(match[1]);
      if (Number.isNaN(value)) continue;
      const unit = match[2];
      if (unit === "g" || unit === "gm") return value * 1000;
      if (unit === "mcg" || unit === "ug") return value / 1000;
      return value;
    }
  }
  return null;
}

function parseUnitsPerIntake(dosageStr?: string, frequencyStr?: string): number {
  const text = `${dosageStr || ""} ${frequencyStr || ""}`.toLowerCase();
  const unitMatch = text.match(
    /\b(\d+(?:\.\d+)?)\s*(tab|tabs|tablet|tablets|cap|caps|capsule|capsules|pill|pills|goli)\b/
  );
  if (unitMatch) {
    const qty = parseFloat(unitMatch[1]);
    if (!Number.isNaN(qty) && qty > 0 && qty <= 10) return qty;
  }
  return 1;
}

function parseDosesPerDay(frequencyStr?: string): number | null {
  const s = (frequencyStr || "").toLowerCase().trim();
  if (!s) return null;

  const timesMatch = s.match(/\b(\d+)\s*(?:x|times?)\b/);
  if (timesMatch) {
    const count = parseInt(timesMatch[1], 10);
    if (!Number.isNaN(count) && count > 0 && count <= 12) return count;
  }

  const hourlyMatch = s.match(/\b(?:every|q)\s*(\d+)\s*(?:h|hr|hrs|hour|hours)\b/);
  if (hourlyMatch) {
    const hours = parseInt(hourlyMatch[1], 10);
    if (!Number.isNaN(hours) && hours > 0 && hours <= 24) {
      return Math.max(1, Math.round(24 / hours));
    }
  }

  if (/\b(qid|q\.i\.d|four times|char bar)\b/.test(s)) return 4;
  if (/\b(tds|tid|t\.d\.s|t\.i\.d|three times|teen bar)\b/.test(s)) return 3;
  if (/\b(bd|bid|b\.d|b\.i\.d|twice|do bar)\b/.test(s)) return 2;
  if (/\b(od|o\.d|once|daily|ek bar|hs|nocte|at night|subah|raat)\b/.test(s)) return 1;
  return null;
}

function inferPatientClinicalFlags(
  patient?: PatientProfile | null,
  recentLabs: LabBiomarker[] = []
) {
  const conditions = (patient?.chronicConditions || []).join(" ").toLowerCase();
  const isPregnant = Boolean(patient?.isPregnant) || /\bpregnan|gestation|antenatal\b/.test(conditions);
  const age = typeof patient?.age === "number" ? patient.age : null;

  const hasRenalLabFlag = recentLabs.some((lab) => {
    const lower = lab.name.toLowerCase();
    const num = typeof lab.value === "number" ? lab.value : parseFloat(String(lab.value));
    if (lower.includes("creatinine")) {
      return (!Number.isNaN(num) && num >= 1.5) || lab.status === "High" || lab.status === "Critical";
    }
    if (lower.includes("egfr")) {
      return (!Number.isNaN(num) && num < 60) || lab.status === "Low" || lab.status === "Critical";
    }
    if (lower.includes("urea") || lower.includes("bun")) {
      return lab.status === "High" || lab.status === "Critical";
    }
    return false;
  });

  const hasHepaticLabFlag = recentLabs.some((lab) => {
    const lower = lab.name.toLowerCase();
    if (
      lower.includes("alt") ||
      lower.includes("sgpt") ||
      lower.includes("ast") ||
      lower.includes("sgot") ||
      lower.includes("bilirubin")
    ) {
      return lab.status === "High" || lab.status === "Critical";
    }
    return false;
  });

  const renalImpairment =
    Boolean(patient?.renalImpairment) ||
    /\b(renal|kidney|ckd|nephropathy|dialysis)\b/.test(conditions) ||
    hasRenalLabFlag;

  const hepaticImpairment =
    Boolean(patient?.hepaticImpairment) ||
    /\b(liver|hepatic|cirrhosis|hepatitis|fatty liver)\b/.test(conditions) ||
    hasHepaticLabFlag;

  return {
    age,
    isPregnant,
    renalImpairment,
    hepaticImpairment,
  };
}

function toDrugInteraction(finding: SafetyRuleFinding): DrugInteraction {
  const severityMap: Record<SafetyRuleSeverity, DrugInteraction["severity"]> = {
    high: "HIGH",
    medium: "MEDIUM",
    low: "LOW",
  };

  return {
    severity: severityMap[finding.severity],
    category: finding.category,
    ruleId: finding.ruleId,
    drugsInvolved: finding.drugsInvolved,
    clinicalReason: finding.clinicalRationale,
    mechanism: finding.mechanism,
    whyThisAlert: finding.whyThisAlert,
    evidenceSource: finding.evidenceReference,
    recommendedAction: finding.recommendedAction,
    recommendation: finding.recommendation,
  };
}

/**
 * Deterministic Clinical Safety Rules Engine.
 * Executes server-side against structured AI extractions, patient allergies,
 * active medications, demographics (age/pregnancy), organ impairment (renal/hepatic),
 * duplicate active salts, and 24-hour dosage ceilings.
 */
export function evaluateClinicalSafety(
  input: ClinicalSafetyEvaluationInput
): ClinicalSafetyEvaluationOutput {
  const medicines = Array.isArray(input.medicines) ? input.medicines : [];
  const patient = input.patient ?? null;
  const recentLabs = Array.isArray(input.recentLabs) ? input.recentLabs : [];
  const existingMeds = patient?.activeMedications || [];
  const allergies = patient?.allergies || [];

  const flags = inferPatientClinicalFlags(patient, recentLabs);

  // Build resolved records across New Rx and Active DB
  const newRxResolved: ResolvedMedicineRecord[] = medicines.map((m, idx) => ({
    index: idx,
    source: "New Rx",
    rawName: m.name.trim(),
    brandRoot: normalizeBrandRoot(m.name),
    strength: m.strength,
    dosage: m.dosage,
    frequency: m.frequency,
    genericSaltInput: m.genericSalt,
    canonical: resolveCanonicalDrug(m.name, m.genericSalt),
  }));

  const existingResolved: ResolvedMedicineRecord[] = existingMeds.map((m, idx) => ({
    index: idx,
    source: "Active DB",
    rawName: m.name.trim(),
    brandRoot: normalizeBrandRoot(m.name),
    strength: m.dosage,
    frequency: m.frequency,
    canonical: resolveCanonicalDrug(m.name),
  }));

  const allResolved = [...newRxResolved, ...existingResolved];
  const findings: SafetyRuleFinding[] = [];
  const manualVerificationFlags: ManualVerificationFlag[] = [];
  const highRiskMedIndices = new Set<number>();

  const hasSalt = (saltId: string) =>
    allResolved.find((r) => r.canonical?.saltId === saltId);
  const hasGroup = (groupName: string) =>
    allResolved.filter((r) => r.canonical?.safetyGroups.includes(groupName));
  const newHasSaltOrGroup = (saltOrGroup: string) =>
    newRxResolved.some(
      (r) =>
        r.canonical?.saltId === saltOrGroup ||
        r.canonical?.safetyGroups.includes(saltOrGroup)
    );

  const registerHighMed = (drugLabel: string) => {
    const lower = drugLabel.toLowerCase();
    newRxResolved.forEach((r) => {
      if (
        r.rawName.toLowerCase() === lower ||
        lower.includes(r.brandRoot) ||
        (r.canonical && lower.includes(r.canonical.saltName.toLowerCase()))
      ) {
        highRiskMedIndices.add(r.index);
      }
    });
  };

  // =========================================================================
  // 1. DRUG-TO-DRUG INTERACTION RULES (Major Clinical Pairs)
  // =========================================================================

  // DDI-01: Warfarin + Aspirin / NSAIDs
  const warfarinMed = hasSalt("warfarin");
  const nsaidOrAspirin = [
    ...hasGroup("nsaid"),
    ...allResolved.filter((r) => r.canonical?.saltId === "aspirin"),
  ];
  if (
    warfarinMed &&
    nsaidOrAspirin.length > 0 &&
    (warfarinMed.source === "New Rx" || nsaidOrAspirin.some((m) => m.source === "New Rx"))
  ) {
    const partner = nsaidOrAspirin[0];
    registerHighMed(warfarinMed.rawName);
    registerHighMed(partner.rawName);
    findings.push({
      ruleId: "DDI_WARFARIN_NSAID_ASPIRIN",
      category: "interaction",
      severity: "high",
      drugsInvolved: [warfarinMed.rawName.toUpperCase(), partner.rawName.toUpperCase()],
      clinicalRationale: `Combining ${warfarinMed.rawName} (anticoagulant) with ${partner.rawName} (${partner.canonical?.saltName || "NSAID/Aspirin"}) dramatically elevates risk of life-threatening gastrointestinal or intracranial bleeding.`,
      mechanism:
        "Synergistic impairment of vitamin K-dependent coagulation factors alongside platelet/COX-1 mucosal prostaglandin inhibition and gastric erosion.",
      whyThisAlert: `Medication list pairs systemic anticoagulant (${warfarinMed.rawName}) with ${partner.rawName}.`,
      evidenceReference: "BNF / ACC-AHA Antithrombotic Safety Guidelines",
      recommendedAction:
        "Avoid NSAIDs and unmonitored Aspirin with Warfarin. Verify INR closely and contact prescribing physician for non-NSAID analgesia.",
      recommendation: {
        en: `HIGH RISK: Combining ${warfarinMed.rawName} and ${partner.rawName} causes severe bleeding risk. Consult your doctor immediately.`,
        roman_urdu: `SHADEED KHATRA: ${warfarinMed.rawName} aur ${partner.rawName} ek sath lene se khoon behne ka sakht khatra hota hai. Foran doctor se rabta karein.`,
        urdu: `شدید خطرہ: ${warfarinMed.rawName} اور ${partner.rawName} ایک ساتھ لینے سے اندرونی خون بہنے کا شدید خطرہ ہوتا ہے۔ فوراً ڈاکٹر سے رجوع کریں۔`,
      },
    });
  }

  // DDI-02: Low-Dose Aspirin + Systemic NSAID (e.g., Loprin + Brufen)
  const aspirinMed = hasSalt("aspirin");
  const systemicNsaids = hasGroup("nsaid");
  if (
    aspirinMed &&
    systemicNsaids.length > 0 &&
    (aspirinMed.source === "New Rx" || systemicNsaids.some((m) => m.source === "New Rx"))
  ) {
    const nsaid = systemicNsaids[0];
    registerHighMed(aspirinMed.rawName);
    registerHighMed(nsaid.rawName);
    findings.push({
      ruleId: "DDI_ASPIRIN_NSAID",
      category: "interaction",
      severity: "high",
      drugsInvolved: [nsaid.rawName.toUpperCase(), aspirinMed.rawName.toUpperCase()],
      clinicalRationale: `Concomitant ${nsaid.rawName} (NSAID) and ${aspirinMed.rawName} (Aspirin) exponentially increases upper GI ulceration/bleeding risk and competitively blocks Aspirin cardioprotection.`,
      mechanism:
        "Dual COX-1 prostaglandin suppression depletes gastric mucosal defense while Ibuprofen/NSAIDs occupy Aspirin's platelet acetylation site.",
      whyThisAlert: `Patient regimen includes both ${aspirinMed.rawName} and ${nsaid.rawName}.`,
      evidenceReference: "BNF / WHO Essential Medicines / DRAP Safety Guidelines",
      recommendedAction: `Withhold ${nsaid.rawName} and ask prescribing clinician/pharmacist about stomach-safe Paracetamol alternatives.`,
      recommendation: {
        en: `URGENT: Avoid combining ${nsaid.rawName} with ${aspirinMed.rawName}. Ask your doctor for a stomach-safe alternative like Paracetamol.`,
        roman_urdu: `KHABARDAAR: ${nsaid.rawName} aur ${aspirinMed.rawName} ek sath lene se maiday mein zakham aur khoon behne ka khatra hota hai.`,
        urdu: `خبردار: ${nsaid.rawName} اور ${aspirinMed.rawName} ایک ساتھ لینے سے معدے میں زخم اور خون بہنے کا شدید خطرہ ہوتا ہے۔`,
      },
    });
  }

  // DDI-03: Clopidogrel + Omeprazole / Esomeprazole
  const clopidogrelMed = hasSalt("clopidogrel");
  const cyp2c19Ppis = hasGroup("cyp2c19_inhibitor");
  if (
    clopidogrelMed &&
    cyp2c19Ppis.length > 0 &&
    (clopidogrelMed.source === "New Rx" || cyp2c19Ppis.some((m) => m.source === "New Rx"))
  ) {
    const ppi = cyp2c19Ppis[0];
    registerHighMed(clopidogrelMed.rawName);
    registerHighMed(ppi.rawName);
    findings.push({
      ruleId: "DDI_CLOPIDOGREL_OMEPRAZOLE",
      category: "interaction",
      severity: "high",
      drugsInvolved: [clopidogrelMed.rawName.toUpperCase(), ppi.rawName.toUpperCase()],
      clinicalRationale: `${ppi.rawName} (${ppi.canonical?.saltName}) inhibits CYP2C19 bioactivation of ${clopidogrelMed.rawName}, reducing antiplatelet efficacy and increasing cardiovascular/stent thrombosis risk.`,
      mechanism:
        "Competitive CYP2C19 hepatic enzyme inhibition impairs conversion of Clopidogrel prodrug into its active thiol platelet-inhibiting metabolite.",
      whyThisAlert: `Both ${clopidogrelMed.rawName} and CYP2C19-inhibiting PPI (${ppi.rawName}) appear in patient regimen.`,
      evidenceReference: "FDA Boxed Warning / CPIC CYP2C19 Guideline / BNF",
      recommendedAction:
        "Consult cardiologist or pharmacist to consider switching Omeprazole/Esomeprazole to Pantoprazole or an H2 blocker (e.g., Famotidine).",
      recommendation: {
        en: `HIGH RISK: ${ppi.rawName} weakens ${clopidogrelMed.rawName}'s heart-protective blood-thinning effect. Ask your doctor about Pantoprazole instead.`,
        roman_urdu: `KHABARDAAR: ${ppi.rawName}, ${clopidogrelMed.rawName} ka asar kam kar deti hai. Doctor se Pantoprazole ke baray mein mashwara karein.`,
        urdu: `شدید انتباہ: ${ppi.rawName} لینے سے ${clopidogrelMed.rawName} (خون پتلا کرنے والی دوا) کا اثر کم ہو سکتا ہے۔ متبادل کے لیے معالج سے مشورہ کریں۔`,
      },
    });
  }

  // DDI-04: ACE-Inhibitor + Potassium-Sparing Diuretic
  const aceInhibitors = hasGroup("ace_inhibitor");
  const kSparingDiuretics = hasGroup("potassium_sparing_diuretic");
  if (
    aceInhibitors.length > 0 &&
    kSparingDiuretics.length > 0 &&
    (aceInhibitors.some((m) => m.source === "New Rx") ||
      kSparingDiuretics.some((m) => m.source === "New Rx"))
  ) {
    const ace = aceInhibitors[0];
    const kDiuretic = kSparingDiuretics[0];
    registerHighMed(ace.rawName);
    registerHighMed(kDiuretic.rawName);
    findings.push({
      ruleId: "DDI_ACE_K_SPARING_DIURETIC",
      category: "interaction",
      severity: "high",
      drugsInvolved: [ace.rawName.toUpperCase(), kDiuretic.rawName.toUpperCase()],
      clinicalRationale: `Co-administration of ACE inhibitor (${ace.rawName}) with potassium-sparing diuretic (${kDiuretic.rawName}) substantially raises the risk of severe hyperkalemia and cardiac arrhythmias.`,
      mechanism:
        "Additive suppression of angiotensin II-mediated aldosterone secretion and collecting duct sodium-potassium exchange causing potassium retention.",
      whyThisAlert: `Concurrent ACE inhibitor (${ace.rawName}) and K-sparing agent (${kDiuretic.rawName}) detected.`,
      evidenceReference: "BNF / KDIGO Hypertension & Electrolyte Safety Guidelines",
      recommendedAction:
        "Verify serum potassium (K+) and creatinine urgently; escalate to prescriber before dispensing together.",
      recommendation: {
        en: `HIGH RISK: ${ace.rawName} + ${kDiuretic.rawName} can dangerously elevate blood potassium. Confirm potassium lab monitoring with your doctor.`,
        roman_urdu: `SHADEED KHATRA: ${ace.rawName} aur ${kDiuretic.rawName} ek sath lene se khoon mein potassium khatarnak hadd tak barh sakta hai.`,
        urdu: `شدید خطرہ: ${ace.rawName} اور ${kDiuretic.rawName} بیک وقت لینے سے خون میں پوٹاشیم خطرناک حد تک بڑھ سکتا ہے۔ معالج سے تصدیق کریں۔`,
      },
    });
  }

  // DDI-05: Augmentin + Risek timing note (low severity supportive clinical note)
  const augMed = hasSalt("co_amoxiclav");
  const omepMed = hasSalt("omeprazole");
  if (augMed && omepMed && augMed.source === "New Rx" && omepMed.source === "New Rx") {
    findings.push({
      ruleId: "DDI_COAMOXICLAV_OMEPRAZOLE_TIMING",
      category: "interaction",
      severity: "low",
      drugsInvolved: [augMed.rawName.toUpperCase(), omepMed.rawName.toUpperCase()],
      clinicalRationale:
        "Proton pump inhibitors like Risek (Omeprazole) are commonly co-prescribed to reduce antibiotic gastritis; proper meal separation improves tolerance.",
      mechanism:
        "Pre-breakfast gastric H+/K+ ATPase blockade minimizes antibiotic-induced dyspepsia without impairing Co-amoxiclav bioavailability.",
      whyThisAlert: `Both ${omepMed.rawName} and ${augMed.rawName} appear on the prescription.`,
      evidenceReference: "BNF / DRAP Primary Care Co-Prescribing Guidance",
      recommendedAction: `Take ${omepMed.rawName} 30 minutes before breakfast and ${augMed.rawName} immediately after meals.`,
      recommendation: {
        en: `Timing guidance: Take ${omepMed.rawName} 30 minutes before breakfast and ${augMed.rawName} after meals.`,
        roman_urdu: `${omepMed.rawName} subah nashtay se aadha ghanta pehle aur ${augMed.rawName} khane ke baad lein.`,
        urdu: `ہدایت: ${omepMed.rawName} ناشتے سے آدھا گھنٹہ پہلے اور ${augMed.rawName} کھانے کے بعد استعمال کریں۔`,
      },
    });
  }

  // =========================================================================
  // 2. DRUG-TO-ALLERGY CROSS-REACTIVITY CHECKS
  // =========================================================================
  const normalizedAllergies = allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);
  for (const item of newRxResolved) {
    for (const allergyRaw of normalizedAllergies) {
      const directMatch =
        item.rawName.toLowerCase().includes(allergyRaw) ||
        allergyRaw.includes(item.brandRoot) ||
        (item.genericSaltInput &&
          item.genericSaltInput.toLowerCase().includes(allergyRaw));

      const crossReactiveMatch = item.canonical
        ? item.canonical.allergyTags.some(
            (tag) => allergyRaw.includes(tag) || tag.includes(allergyRaw)
          )
        : false;

      if (directMatch || crossReactiveMatch) {
        highRiskMedIndices.add(item.index);
        const saltLabel = item.canonical?.saltName || item.genericSaltInput || item.rawName;
        findings.push({
          ruleId: `ALLERGY_${item.canonical?.saltId.toUpperCase() || item.index}`,
          category: "allergy",
          severity: "high",
          drugsInvolved: [item.rawName.toUpperCase(), `ALLERGY: ${allergyRaw.toUpperCase()}`],
          clinicalRationale: `${item.rawName} (${saltLabel}) cross-reacts with the patient's documented "${allergyRaw}" allergy, risking hypersensitivity reactions (urticaria, angioedema, or anaphylaxis).`,
          mechanism: `IgE / T-cell mediated cross-reactivity between ${saltLabel} chemical structure and documented "${allergyRaw}" hypersensitivity.`,
          whyThisAlert: `Patient profile documents allergy "${allergyRaw}", which directly/cross-reactively contraindicates ${item.rawName}.`,
          evidenceReference: "BNF / WHO Essential Medicines / DRAP Allergy Safety Protocol",
          recommendedAction: `Do NOT dispense or administer ${item.rawName}. Escalate immediately to prescriber for a safe non-cross-reactive alternative.`,
          recommendation: {
            en: `DO NOT TAKE ${item.rawName}. Patient has a documented "${allergyRaw}" allergy. Request an urgent safe alternative.`,
            roman_urdu: `KHABARDAAR: ${item.rawName} hargiz na lein! Mareez ko "${allergyRaw}" ki allergy hai. Foran doctor se mutabadil dawai lein.`,
            urdu: `خبردار: ${item.rawName} ہرگز نہ لیں! مریض کو "${allergyRaw}" کی الرجی ہے۔ فوراً ڈاکٹر سے محفوظ متبادل دوا لیں۔`,
          },
        });
        break;
      }
    }
  }

  // =========================================================================
  // 3. DUPLICATE ACTIVE SALT & THERAPEUTIC DUPLICATION
  // =========================================================================
  const bySalt = new Map<string, ResolvedMedicineRecord[]>();
  for (const item of allResolved) {
    const saltKey = item.canonical?.saltId || item.brandRoot;
    if (!saltKey) continue;
    const list = bySalt.get(saltKey) || [];
    list.push(item);
    bySalt.set(saltKey, list);
  }

  for (const group of bySalt.values()) {
    const newRxGroup = group.filter((g) => g.source === "New Rx");
    if (newRxGroup.length === 0) continue;

    const distinctBrands = new Set(group.map((g) => g.brandRoot));
    if (distinctBrands.size >= 2 || newRxGroup.length >= 2) {
      const saltName =
        group[0].canonical?.saltName || group[0].genericSaltInput || group[0].rawName;
      const labels = Array.from(new Set(group.map((g) => g.rawName.toUpperCase())));
      newRxGroup.forEach((g) => highRiskMedIndices.add(g.index));

      findings.push({
        ruleId: `DUPLICATE_SALT_${(group[0].canonical?.saltId || group[0].brandRoot).toUpperCase()}`,
        category: "duplicate_therapy",
        severity: "high",
        drugsInvolved: labels,
        clinicalRationale: `Duplicate Active Salt detected: ${labels.join(" and ")} both deliver ${saltName}. Concurrent dosing risks accidental double-dosing and toxicity.`,
        mechanism: `Identical active pharmacological salt (${saltName}) repeated across distinct brands or duplicate entries.`,
        whyThisAlert: `${group.map((g) => `${g.rawName} [${g.source}]`).join(" & ")} resolve to the same active salt (${saltName}).`,
        evidenceReference: "Pakistan Clinical Salt Registry / WHO ATC / DRAP Guidelines",
        recommendedAction: `Reconcile duplicate ${saltName} brands with pharmacist and keep only a single intended brand.`,
        recommendation: {
          en: `DUPLICATE SALT RISK: ${labels.join(" & ")} both contain ${saltName}. Confirm which single product should be taken.`,
          roman_urdu: `DUPLICATE SALT KHATRA: ${labels.join(" aur ")} dono mein ek hi salt (${saltName}) hai. Double dose se bachnay ke liye tasdeeq karein.`,
          urdu: `ڈپلیکیٹ سالٹ خطرہ: ${labels.join(" اور ")} دونوں میں ایک ہی فعال سالٹ (${saltName}) شامل ہے۔ دوہری خوراک سے بچنے کے لیے تصدیق کریں۔`,
        },
      });
    }
  }

  // Therapeutic Duplication: Two distinct NSAIDs stacked (excluding already flagged Aspirin+Ibuprofen pair)
  const systemicNsaidSalts = new Set(systemicNsaids.map((n) => n.canonical?.saltId));
  if (
    systemicNsaids.some((n) => n.source === "New Rx") &&
    systemicNsaidSalts.size >= 2
  ) {
    const labels = Array.from(new Set(systemicNsaids.map((n) => n.rawName.toUpperCase())));
    systemicNsaids
      .filter((n) => n.source === "New Rx")
      .forEach((n) => highRiskMedIndices.add(n.index));
    findings.push({
      ruleId: "THERAPEUTIC_DUPLICATION_NSAID",
      category: "duplicate_therapy",
      severity: "high",
      drugsInvolved: labels,
      clinicalRationale: `Therapeutic NSAID Duplication: Multiple systemic NSAIDs (${labels.join(" + ")}) stack GI mucosal bleeding, renal hypoperfusion, and cardiovascular toxicity without added analgesic benefit.`,
      mechanism:
        "Additive non-selective COX-1 / COX-2 inhibition across multiple systemic NSAID molecules.",
      whyThisAlert: `Patient regimen stacks multiple systemic NSAIDs (${labels.join(", ")}).`,
      evidenceReference: "BNF / WHO Rational Prescribing / DRAP Safety Guidelines",
      recommendedAction: "Discontinue duplicate NSAID and retain only one anti-inflammatory agent if clinically required.",
      recommendation: {
        en: `DUPLICATE NSAID THERAPY: Avoid taking multiple NSAIDs (${labels.join(" & ")}) together.`,
        roman_urdu: `DO NSAIDS EK SATH: ${labels.join(" aur ")} ek sath lene se maiday aur gurdon ko nuqsan pohanch sakta hai.`,
        urdu: `دو NSAID ادویات بیک وقت: ${labels.join(" اور ")} ایک ساتھ لینے سے معدے اور گردوں کو نقصان کا شدید خطرہ ہے۔`,
      },
    });
  }

  // =========================================================================
  // 4. DAILY DOSE CEILING VALIDATION (Summed per active salt across New Rx)
  // =========================================================================
  const dailyDoseBySalt = new Map<
    string,
    { totalMg: number; ceilingMg: number; saltName: string; brands: Set<string>; indices: number[] }
  >();

  for (const item of newRxResolved) {
    if (!item.canonical?.dailyCeilingMg) continue;
    const perUnitMg = parseStrengthMgValue(item.strength, item.dosage);
    const dosesPerDay = parseDosesPerDay(item.frequency);
    if (perUnitMg === null || dosesPerDay === null) continue;

    const unitsPerIntake = parseUnitsPerIntake(item.dosage, item.frequency);
    const estimatedDailyMg = perUnitMg * unitsPerIntake * dosesPerDay;

    const ceilingMg =
      flags.hepaticImpairment && item.canonical.hepaticCeilingMg
        ? item.canonical.hepaticCeilingMg
        : item.canonical.dailyCeilingMg;

    const entry = dailyDoseBySalt.get(item.canonical.saltId) || {
      totalMg: 0,
      ceilingMg,
      saltName: item.canonical.saltName,
      brands: new Set<string>(),
      indices: [],
    };
    entry.totalMg += estimatedDailyMg;
    entry.brands.add(item.rawName.toUpperCase());
    entry.indices.push(item.index);
    dailyDoseBySalt.set(item.canonical.saltId, entry);
  }

  for (const [saltId, stats] of dailyDoseBySalt.entries()) {
    if (stats.totalMg > stats.ceilingMg) {
      stats.indices.forEach((idx) => highRiskMedIndices.add(idx));
      const brandList = Array.from(stats.brands);
      findings.push({
        ruleId: `DOSE_CEILING_${saltId.toUpperCase()}`,
        category: "dosage_ceiling",
        severity: "high",
        drugsInvolved: brandList,
        clinicalRationale: `Daily Dose Ceiling Exceeded for ${stats.saltName}: Combined prescribed intake is ~${Math.round(stats.totalMg)} mg/day, exceeding the safe adult ceiling of ${stats.ceilingMg} mg/day${flags.hepaticImpairment ? " (hepatic-adjusted limit)" : ""}.`,
        mechanism: `Cumulative 24-hour active ingredient exposure (${Math.round(stats.totalMg)} mg/day) exceeds metabolic saturation threshold (${stats.ceilingMg} mg/day), creating severe organ toxicity risk.`,
        whyThisAlert: `Strength x daily frequency across ${brandList.join(" + ")} equals ${Math.round(stats.totalMg)} mg/24h (limit ${stats.ceilingMg} mg/24h).`,
        evidenceReference: "BNF / FDA Maximum Daily Dose / DRAP Monograph",
        recommendedAction: `Hold excessive dosing immediately and verify intended frequency/strength with prescriber before dispensing.`,
        recommendation: {
          en: `OVERDOSE WARNING: Total daily dose of ${stats.saltName} (${Math.round(stats.totalMg)}mg/day) exceeds the ${stats.ceilingMg}mg/day limit. Confirm with doctor immediately.`,
          roman_urdu: `ZYADA MIQDAR KA KHATRA: ${stats.saltName} ki rozana khuraak (${Math.round(stats.totalMg)}mg) mehfooz hadd (${stats.ceilingMg}mg) se zyada hai. Foran doctor se tasdeeq karein.`,
          urdu: `زیادہ خوراک کا شدید خطرہ: ${stats.saltName} کی کل یومیہ مقدار (${Math.round(stats.totalMg)}mg) محفوظ حد (${stats.ceilingMg}mg) سے تجاوز کر گئی ہے۔ فوراً ڈاکٹر سے تصدیق کریں۔`,
        },
      });
    }
  }

  // =========================================================================
  // 5. CONTEXT-AWARE PRECAUTIONS (Age, Pregnancy, Renal, Hepatic)
  // =========================================================================

  // 5a. Pregnancy Contraindications & Precautions
  if (flags.isPregnant) {
    for (const item of newRxResolved) {
      const saltId = item.canonical?.saltId || "";
      const groups = item.canonical?.safetyGroups || [];
      const isTeratogenicHigh =
        saltId === "warfarin" ||
        groups.includes("ace_inhibitor") ||
        groups.includes("statin") ||
        groups.includes("tetracycline") ||
        groups.includes("nsaid");

      const isMedPregnancyCaution = saltId === "cotrimoxazole" || saltId === "metronidazole";

      if (isTeratogenicHigh || isMedPregnancyCaution) {
        if (isTeratogenicHigh) highRiskMedIndices.add(item.index);
        findings.push({
          ruleId: `PREGNANCY_${(saltId || item.brandRoot).toUpperCase()}`,
          category: "precaution",
          severity: isTeratogenicHigh ? "high" : "medium",
          drugsInvolved: [item.rawName.toUpperCase(), "PREGNANCY FLAG"],
          clinicalRationale: `${item.rawName} (${item.canonical?.saltName || "active agent"}) carries ${isTeratogenicHigh ? "major fetal toxicity / teratogenic" : "gestational"} risk during pregnancy.`,
          mechanism:
            groups.includes("nsaid")
              ? "Prostaglandin inhibition in pregnancy risks premature fetal ductus arteriosus closure and oligohydramnios."
              : "Placental transfer during pregnancy poses fetal developmental / renal / teratogenic risk.",
          whyThisAlert: `Patient profile indicates pregnancy while ${item.rawName} is prescribed.`,
          evidenceReference: "WHO Essential Medicines in Pregnancy / BNF / RCOG",
          recommendedAction: `Verify pregnancy safety with OB-GYN/prescriber before dispensing ${item.rawName}.`,
          recommendation: {
            en: `PREGNANCY ALERT: ${item.rawName} may harm pregnancy. Confirm pregnancy-safe alternatives with your OB-GYN.`,
            roman_urdu: `HAMAL MEIN EHTIYAT: ${item.rawName} hamal ke doran mehfooz nahi ho sakti. Apni lady doctor se zaroor tasdeeq karein.`,
            urdu: `حمل کے دوران احتیاط: ${item.rawName} دورانِ حمل نقصان دہ ہو سکتی ہے۔ استعمال سے قبل اپنی معالج سے تصدیق کریں۔`,
          },
        });
      }
    }
  }

  // 5b. Renal Impairment Precautions (conditions or Creatinine >= 1.5 / eGFR < 60)
  if (flags.renalImpairment) {
    if (newHasSaltOrGroup("metformin")) {
      const met = newRxResolved.find((r) => r.canonical?.saltId === "metformin")!;
      highRiskMedIndices.add(met.index);
      findings.push({
        ruleId: "RENAL_METFORMIN_MALA",
        category: "precaution",
        severity: "high",
        drugsInvolved: [met.rawName.toUpperCase(), "RENAL IMPAIRMENT"],
        clinicalRationale: `${met.rawName} (Metformin) carries risk of fatal Metformin-Associated Lactic Acidosis (MALA) in patients with renal impairment or elevated Serum Creatinine.`,
        mechanism:
          "Metformin is excreted unchanged by the kidneys; reduced GFR leads to drug accumulation and mitochondrial lactate buildup.",
        whyThisAlert: "Patient profile or recent RFT labs indicate renal impairment alongside Metformin.",
        evidenceReference: "KDIGO Diabetes in CKD / ADA / BNF Renal Prescribing",
        recommendedAction: "Confirm recent eGFR & Serum Creatinine with physician before continuing Metformin.",
        recommendation: {
          en: `RENAL PRECAUTION: Patient has kidney impairment markers; verify eGFR before taking ${met.rawName} (Metformin).`,
          roman_urdu: `GURDON KI EHTIYAT: Gurdon ki kamzori ya barhay hue creatinine mein ${met.rawName} ki miqdar doctor se check karwana lazmi hai.`,
          urdu: `گردوں کی احتیاط: گردوں کے ٹیسٹ متاثر ہونے کی صورت میں ${met.rawName} (میٹفورمین) استعمال کرنے سے پہلے معالج سے eGFR کی تصدیق کروائیں۔`,
        },
      });
    }

    const newNsaids = newRxResolved.filter((r) => r.canonical?.safetyGroups.includes("nsaid"));
    for (const nsaid of newNsaids) {
      highRiskMedIndices.add(nsaid.index);
      findings.push({
        ruleId: `RENAL_NSAID_${nsaid.brandRoot.toUpperCase()}`,
        category: "precaution",
        severity: "high",
        drugsInvolved: [nsaid.rawName.toUpperCase(), "RENAL IMPAIRMENT"],
        clinicalRationale: `${nsaid.rawName} (NSAID) constricts afferent glomerular arterioles and can precipitate acute kidney injury in patients with underlying renal impairment.`,
        mechanism:
          "Renal prostaglandin (PGE2/PGI2) blockade reduces renal blood flow and glomerular filtration pressure.",
        whyThisAlert: "Patient record or RFT labs show renal impairment with a systemic NSAID prescribed.",
        evidenceReference: "KDIGO Acute Kidney Injury Guidelines / BNF",
        recommendedAction: `Avoid systemic ${nsaid.rawName} in renal impairment; consult prescriber for renal-safe Paracetamol.`,
        recommendation: {
          en: `KIDNEY ALERT: Avoid ${nsaid.rawName} with kidney impairment. Ask your doctor for a kidney-safe pain option.`,
          roman_urdu: `GURDON KA KHATRA: Gurdon ki kamzori mein ${nsaid.rawName} nuqsan-deh ho sakti hai. Doctor se mehfooz dawai poochein.`,
          urdu: `گردوں کا شدید انتباہ: گردوں کے مرض میں ${nsaid.rawName} استعمال کرنے سے گریز کریں اور ڈاکٹر سے محفوظ متبادل پوچھیں۔`,
        },
      });
    }

    const renalMonitorMeds = newRxResolved.filter(
      (r) =>
        r.canonical?.safetyGroups.includes("ace_inhibitor") ||
        r.canonical?.safetyGroups.includes("potassium_sparing_diuretic") ||
        r.canonical?.saltId === "cotrimoxazole" ||
        r.canonical?.saltId === "co_amoxiclav"
    );
    for (const rm of renalMonitorMeds) {
      findings.push({
        ruleId: `RENAL_ADJUST_${(rm.canonical?.saltId || rm.brandRoot).toUpperCase()}`,
        category: "precaution",
        severity: "medium",
        drugsInvolved: [rm.rawName.toUpperCase(), "RENAL MONITORING"],
        clinicalRationale: `${rm.rawName} requires renal dose adjustment or electrolyte/creatinine monitoring in impaired renal function.`,
        mechanism:
          "Reduced renal clearance prolongs half-life or risks hyperkalemia/drug accumulation.",
        whyThisAlert: `Patient shows renal impairment history/labs alongside ${rm.rawName}.`,
        evidenceReference: "BNF Renal Dosing Guidance / DRAP",
        recommendedAction: "Verify creatinine clearance / eGFR dosing interval with pharmacist.",
        recommendation: {
          en: `Renal check: Verify kidney-adjusted dosing for ${rm.rawName} with your pharmacist or physician.`,
          roman_urdu: `Gurdon ke hisab se ${rm.rawName} ki khuraak apne pharmacist ya doctor se confirm karein.`,
          urdu: `گردوں کی کارکردگی کے مطابق ${rm.rawName} کی خوراک فارماسسٹ یا ڈاکٹر سے تصدیق کروائیں۔`,
        },
      });
    }
  }

  // 5c. Hepatic Impairment Precautions
  if (flags.hepaticImpairment) {
    const hepaticWatch = newRxResolved.filter(
      (r) =>
        r.canonical?.saltId === "paracetamol" ||
        r.canonical?.safetyGroups.includes("statin")
    );
    for (const hm of hepaticWatch) {
      findings.push({
        ruleId: `HEPATIC_${(hm.canonical?.saltId || hm.brandRoot).toUpperCase()}`,
        category: "precaution",
        severity: "medium",
        drugsInvolved: [hm.rawName.toUpperCase(), "HEPATIC IMPAIRMENT"],
        clinicalRationale: `${hm.rawName} undergoes primary hepatic metabolism/toxicity risk in liver impairment; lower ceiling (max 2,000mg/day for Paracetamol) and LFT monitoring apply.`,
        mechanism: "Impaired hepatic clearance increases reactive metabolite accumulation (NAPQI for Paracetamol) or transaminase elevation.",
        whyThisAlert: `Patient record or abnormal LFT biomarkers indicate hepatic impairment.`,
        evidenceReference: "BNF Hepatic Prescribing Guidance / AASLD",
        recommendedAction: "Confirm liver-safe dosing ceiling with physician.",
        recommendation: {
          en: `Liver caution: Use reduced dose and confirm ${hm.rawName} safety with your physician.`,
          roman_urdu: `Jigar ki kamzori mein ${hm.rawName} ki kam miqdar doctor ke mashwaray se istemal karein.`,
          urdu: `جگر کی کمزوری کی صورت میں ${hm.rawName} کی مقدار معالج کے مشورے سے کم رکھیں۔`,
        },
      });
    }
  }

  // 5d. Age Precautions (Pediatric & Geriatric)
  if (flags.age !== null && flags.age < 18) {
    if (flags.age < 16 && newHasSaltOrGroup("aspirin")) {
      const asp = newRxResolved.find((r) => r.canonical?.saltId === "aspirin")!;
      highRiskMedIndices.add(asp.index);
      findings.push({
        ruleId: "PEDIATRIC_ASPIRIN_REYES",
        category: "precaution",
        severity: "high",
        drugsInvolved: [asp.rawName.toUpperCase(), `AGE ${flags.age}Y`],
        clinicalRationale: `${asp.rawName} (Aspirin) is generally contraindicated under age 16 due to the risk of life-threatening Reye's syndrome.`,
        mechanism: "Salicylate-triggered hepatic mitochondrial injury and acute encephalopathy in children/adolescents.",
        whyThisAlert: `Patient age is ${flags.age} years (<16y) with Aspirin/Disprin prescribed.`,
        evidenceReference: "BNF for Children / WHO Essential Medicines",
        recommendedAction: "Do not give Aspirin to children/teens <16y without specialist pediatric cardiology directive.",
        recommendation: {
          en: `PEDIATRIC ALERT: Avoid ${asp.rawName} (Aspirin) under age 16 due to Reye's syndrome risk.`,
          roman_urdu: `BACHON MEIN KHATRA: 16 saal se kam umar mein ${asp.rawName} (Aspirin) dena khatarnak ho sakta hai.`,
          urdu: `بچوں کے لیے انتباہ: 16 سال سے کم عمر مریض کو ${asp.rawName} (اسپرین) ہرگز نہ دیں۔`,
        },
      });
    }

    const flqOrTet = newRxResolved.filter(
      (r) =>
        r.canonical?.safetyGroups.includes("fluoroquinolone") ||
        (flags.age! < 8 && r.canonical?.safetyGroups.includes("tetracycline"))
    );
    for (const pedMed of flqOrTet) {
      highRiskMedIndices.add(pedMed.index);
      findings.push({
        ruleId: `PEDIATRIC_${(pedMed.canonical?.saltId || pedMed.brandRoot).toUpperCase()}`,
        category: "precaution",
        severity: "high",
        drugsInvolved: [pedMed.rawName.toUpperCase(), `AGE ${flags.age}Y`],
        clinicalRationale: `${pedMed.rawName} carries pediatric developmental contraindications (cartilage/arthropathy or permanent tooth staining).`,
        mechanism: "Age-dependent musculoskeletal or dental calcium chelation toxicity in growing tissues.",
        whyThisAlert: `Pediatric patient (${flags.age}y) prescribed ${pedMed.rawName}.`,
        evidenceReference: "BNF for Children / WHO Pediatrics",
        recommendedAction: "Escalate immediately to pediatrician for an age-appropriate antibiotic.",
        recommendation: {
          en: `PEDIATRIC ALERT: Confirm ${pedMed.rawName} suitability with a pediatrician before use.`,
          roman_urdu: `BACHON KE LIYE EHTIYAT: ${pedMed.rawName} bachon mein dene se pehle child specialist se zaroor poochein.`,
          urdu: `بچوں کے لیے انتباہ: ${pedMed.rawName} بچوں کو دینے سے قبل ماہرِ امراضِ اطفال سے تصدیق کریں۔`,
        },
      });
    }
  } else if (flags.age !== null && flags.age >= 65) {
    const elderlyNsaids = newRxResolved.filter((r) => r.canonical?.safetyGroups.includes("nsaid"));
    for (const gMed of elderlyNsaids) {
      findings.push({
        ruleId: `GERIATRIC_NSAID_${gMed.brandRoot.toUpperCase()}`,
        category: "precaution",
        severity: "medium",
        drugsInvolved: [gMed.rawName.toUpperCase(), `AGE ${flags.age}Y`],
        clinicalRationale: `Beers Criteria Geriatric Precaution: Systemic NSAID (${gMed.rawName}) in adults >=65y carries elevated GI ulceration, fluid retention, and acute kidney injury risk.`,
        mechanism: "Age-related decline in gastric mucosal defense and renal reserve amplifies NSAID COX-1 toxicity.",
        whyThisAlert: `Patient is ${flags.age} years old (>=65y) and prescribed systemic NSAID (${gMed.rawName}).`,
        evidenceReference: "AGS Beers Criteria / BNF Elderly Prescribing",
        recommendedAction: "Use lowest effective dose for shortest duration with gastroprotection, or substitute Paracetamol.",
        recommendation: {
          en: `Senior safety tip (${flags.age}y): Systemic NSAIDs like ${gMed.rawName} require stomach protection and short duration in adults 65+.`,
          roman_urdu: `Buzurgon ke liye ehtiyat (${flags.age} saal): ${gMed.rawName} jaisi dard ki dawaiyan maiday ke liye bhari hoti hain, kam muddat ke liye lein.`,
          urdu: `بزرگوں کے لیے احتیاط (${flags.age} سال): ${gMed.rawName} جیسی درد کش ادویات معدے اور گردوں کے لیے احتیاط سے مختصر مدت تک استعمال کریں۔`,
        },
      });
    }
  }

  // =========================================================================
  // 6. LOW-CONFIDENCE / UNREADABLE HANDWRITING -> NEEDS MANUAL VERIFICATION
  // =========================================================================
  const normalizedMedicines: ExtractedMedicine[] = medicines.map((med, idx) => {
    const reasons: string[] = [];
    const score = typeof med.confidence === "number" ? med.confidence : 92;

    if (score < 85 || med.confidenceLevel === "low") {
      reasons.push(`Low OCR confidence (${score}% < 85%)`);
    }
    if (
      ILLEGIBLE_MARKER_REGEX.test(med.name || "") ||
      ILLEGIBLE_MARKER_REGEX.test(med.strength || "") ||
      ILLEGIBLE_MARKER_REGEX.test(med.dosage || "") ||
      ILLEGIBLE_MARKER_REGEX.test(med.frequency || "")
    ) {
      reasons.push("Unreadable / illegible handwritten text");
    }
    if (Array.isArray(med.missingFields) && med.missingFields.length > 0) {
      reasons.push(`Missing fields: ${med.missingFields.join(", ")}`);
    }
    if (!med.strength || !med.strength.trim()) {
      reasons.push("Missing strength/dosage");
    }
    if (!med.frequency || !med.frequency.trim() || /^(as directed|unknown|n\/a|\?+)$/i.test(med.frequency.trim())) {
      reasons.push("Unclear dosing frequency");
    }

    const needsManual = reasons.length > 0;
    if (needsManual) {
      manualVerificationFlags.push({
        medicineIndex: idx,
        medicineName: med.name,
        status: "Needs Manual Verification",
        reasons,
      });
    }

    const resolved = newRxResolved[idx];
    const hasHighRisk = highRiskMedIndices.has(idx);
    const derivedConfidenceLevel =
      score < 85 ? "low" : med.confidenceLevel || (score >= 90 ? "high" : "medium");

    return {
      ...med,
      genericSalt: med.genericSalt || resolved?.canonical?.saltName,
      needsManualVerification: needsManual,
      confidenceLevel: derivedConfidenceLevel,
      requiresPharmacistReview: Boolean(med.requiresPharmacistReview || needsManual || hasHighRisk),
    };
  });

  // Deduplicate identical ruleIds just in case
  const seenRuleIds = new Set<string>();
  const uniqueFindings = findings.filter((f) => {
    if (seenRuleIds.has(f.ruleId)) return false;
    seenRuleIds.add(f.ruleId);
    return true;
  });

  // Sort high -> medium -> low
  const severityRank: Record<SafetyRuleSeverity, number> = { high: 0, medium: 1, low: 2 };
  uniqueFindings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const interactions = uniqueFindings.map(toDrugInteraction);
  const hasHighRisk = uniqueFindings.some((f) => f.severity === "high");
  const requiresPharmacistSignOff =
    hasHighRisk ||
    manualVerificationFlags.length > 0 ||
    normalizedMedicines.some((m) => m.requiresPharmacistReview);

  return {
    findings: uniqueFindings,
    interactions,
    normalizedMedicines,
    manualVerificationFlags,
    hasHighRisk,
    requiresPharmacistSignOff,
  };
}

export function resolveMedicineGenericSalt(name: string, genericSalt?: string): string | null {
  return resolveCanonicalDrug(name, genericSalt)?.saltName || null;
}
