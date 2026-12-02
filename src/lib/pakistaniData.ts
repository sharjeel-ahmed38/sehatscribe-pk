export interface GenericDrugMapping {
  prescribedBrand: string;
  activeMolecule: string;
  pakistaniGeneric: string;
  brandPricePKR: number;
  genericPricePKR: number;
  drapNotes: string;
}

export const PAKISTANI_DRUG_DATABASE: GenericDrugMapping[] = [
  {
    prescribedBrand: "Augmentin 625mg",
    activeMolecule: "Co-Amoxiclav (Amoxicillin + Clavulanic Acid 500/125mg)",
    pakistaniGeneric: "Curam 625mg / Masticlav (Local DRAP Approved)",
    brandPricePKR: 420,
    genericPricePKR: 195,
    drapNotes: "High-grade local bioequivalent antibiotic manufactured by CCL / PharmEvo with verified DRAP bioequivalence."
  },
  {
    prescribedBrand: "Risek 40mg",
    activeMolecule: "Omeprazole 40mg (Proton Pump Inhibitor)",
    pakistaniGeneric: "Omez 40mg / Prosan 40mg",
    brandPricePKR: 380,
    genericPricePKR: 140,
    drapNotes: "Reduces stomach acid. Local DRAP standard generic provides identical 24-hr gastric pH control."
  },
  {
    prescribedBrand: "Brufen 400mg",
    activeMolecule: "Ibuprofen 400mg (NSAID)",
    pakistaniGeneric: "Profan 400mg / Ibufen",
    brandPricePKR: 110,
    genericPricePKR: 45,
    drapNotes: "Non-steroidal anti-inflammatory. Significant GI bleeding risk when taken alongside Aspirin/Loprin."
  },
  {
    prescribedBrand: "Glucophage 500mg",
    activeMolecule: "Metformin HCl 500mg (Biguanide)",
    pakistaniGeneric: "Neodipar 500mg / Metfor 500mg",
    brandPricePKR: 180,
    genericPricePKR: 70,
    drapNotes: "First-line oral antidiabetic in Pakistan. Take immediately after meals to reduce stomach upset."
  },
  {
    prescribedBrand: "Lipitor 20mg",
    activeMolecule: "Atorvastatin Calcium 20mg (Statin)",
    pakistaniGeneric: "Atorva 20mg / Lipirex 20mg",
    brandPricePKR: 850,
    genericPricePKR: 290,
    drapNotes: "Cholesterol reducing. Take preferably in the evening (Raat) after dinner."
  },
  {
    prescribedBrand: "Concor 5mg",
    activeMolecule: "Bisoprolol Fumarate 5mg (Beta Blocker)",
    pakistaniGeneric: "Bisor 5mg / Cardicor 5mg",
    brandPricePKR: 340,
    genericPricePKR: 130,
    drapNotes: "Anti-hypertensive & heart rate stabilizer. Do not discontinue abruptly."
  },
  {
    prescribedBrand: "Panadol CF / Panadol Extra",
    activeMolecule: "Paracetamol 500mg + Caffeine 65mg",
    pakistaniGeneric: "Disprol Extra / Paramol Extra",
    brandPricePKR: 90,
    genericPricePKR: 40,
    drapNotes: "Analgesic/Antipyretic. Do not exceed 4000mg Paracetamol per 24 hours to prevent liver toxicity."
  },
  {
    prescribedBrand: "Flagyl 400mg",
    activeMolecule: "Metronidazole 400mg",
    pakistaniGeneric: "Entamizole / Metrogyl 400mg",
    brandPricePKR: 130,
    genericPricePKR: 55,
    drapNotes: "Antimicrobial. Strictly avoid alcohol or cough syrups containing ethanol during course."
  }
];

export interface KnownInteraction {
  pair: [string, string];
  severity: "HIGH" | "MEDIUM" | "LOW";
  clinicalReason: string;
  recommendation: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

export const CLINICAL_INTERACTION_RULES: KnownInteraction[] = [
  {
    pair: ["brufen", "loprin"],
    severity: "HIGH",
    clinicalReason: "Concomitant use of Ibuprofen (Brufen - NSAID) and Aspirin (Loprin - Antiplatelet) exponentially elevates risk of upper gastrointestinal ulceration and severe bleeding. Furthermore, Ibuprofen can competitively inhibit the cardioprotective antiplatelet effect of low-dose Aspirin.",
    recommendation: {
      en: "URGENT: Avoid combining Brufen with Loprin. If pain relief is required, consult your doctor for safe alternatives like Paracetamol or a topical gel.",
      roman_urdu: "KHABARDAAR: Brufen aur Loprin ek sath lene se maiday mein zakham (ulcer) aur khoon behne ka shadeed khatra hota hai. Dard ke liye Paracetamol behtar hai.",
      urdu: "خبردار: بروفین اور لوپرین ایک ساتھ لینے سے معدے میں زخم (السر) اور خون بہنے کا شدید خطرہ ہوتا ہے۔ درد کے لیے ڈاکٹر کے مشورے سے پیراسیٹامول استعمال کریں۔"
    }
  },
  {
    pair: ["ibuprofen", "aspirin"],
    severity: "HIGH",
    clinicalReason: "NSAID + Low-dose Aspirin synergy leads to severe GI bleeding and blunted cardiovascular protection.",
    recommendation: {
      en: "Avoid dual therapy without gastroprotection (such as PPI). Seek physician review.",
      roman_urdu: "Baghair doctori hidayat ke NSAID aur Aspirin sath mat lein.",
      urdu: "ڈاکٹر کی اجازت کے بغیر بروفین اور اسپرین کا بیک وقت استعمال ہرگز نہ کریں۔"
    }
  },
  {
    pair: ["glucophage", "contrast_dye"],
    severity: "HIGH",
    clinicalReason: "Metformin with iodinated radiologic contrast poses risk of lactic acidosis.",
    recommendation: {
      en: "Withhold Metformin 48 hours prior to radiocontrast imaging.",
      roman_urdu: "Kisi bhi scan/X-ray dye se 48 ghantay pehle Metformin roki jati hai.",
      urdu: "ریڈیوگرافک کنٹراسٹ سے قبل میٹفورمین کا استعمال عارضی طور پر روکا جائے۔"
    }
  },
  {
    pair: ["augmentin", "risek"],
    severity: "LOW",
    clinicalReason: "Proton pump inhibitors like Risek (Omeprazole) can minimally alter the gastric pH required for antibiotic absorption, but are safely co-prescribed to minimize antibiotic-associated gastritis.",
    recommendation: {
      en: "Safe to take as directed. Take Risek 30 minutes before breakfast and Augmentin immediately after eating.",
      roman_urdu: "Risek subah nashtay se aadha ghanta pehle lein, aur Augmentin nashtay ke baad lein.",
      urdu: "رائزک صبح ناشتے سے آدھا گھنٹہ قبل اور آگمینٹن کھانے کے بعد لیں۔"
    }
  }
];

export function findPakistaniGenericsForMed(medName: string): GenericDrugMapping | null {
  const clean = medName.toLowerCase().trim();
  for (const item of PAKISTANI_DRUG_DATABASE) {
    const brandLower = item.prescribedBrand.toLowerCase();
    const moleculeLower = item.activeMolecule.toLowerCase();
    if (clean.includes(brandLower.split(" ")[0]) || brandLower.includes(clean) || moleculeLower.includes(clean)) {
      return item;
    }
  }
  return null;
}

export function detectInteractions(medList: string[]): KnownInteraction[] {
  const detected: KnownInteraction[] = [];
  const normalized = medList.map((m) => m.toLowerCase());

  for (const rule of CLINICAL_INTERACTION_RULES) {
    const [d1, d2] = rule.pair;
    const hasD1 = normalized.some((m) => m.includes(d1));
    const hasD2 = normalized.some((m) => m.includes(d2));

    if (hasD1 && hasD2) {
      detected.push(rule);
    }
  }
  return detected;
}
