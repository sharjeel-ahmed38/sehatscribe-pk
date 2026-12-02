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
  mechanism: string;
  whyThisAlert: string;
  evidenceSource: string;
  recommendedAction: string;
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
    clinicalReason:
      "Concomitant use of Ibuprofen (Brufen - NSAID) and Aspirin (Loprin - Antiplatelet) exponentially elevates risk of upper gastrointestinal ulceration and severe bleeding. Furthermore, Ibuprofen competitively blocks Aspirin's COX-1 binding site, blunting cardioprotection.",
    mechanism:
      "NSAID-induced COX-1 & renal prostaglandin inhibition combined with competitive Aspirin active-site displacement, compromising gastric mucosal integrity and platelet inhibition.",
    whyThisAlert:
      "Patient DB shows active daily Loprin 75mg (Aspirin) for heart protection. Adding Brufen (Ibuprofen) creates dual COX-1 gastric mucosa irritation and cancels Aspirin's antiplatelet benefit.",
    evidenceSource: "BNF / WHO Essential Medicines / DRAP Safety Guidelines",
    recommendedAction:
      "Withhold Brufen 400mg; contact prescribing physician or pharmacist to substitute stomach-safe analgesia such as Paracetamol (Panadol 500mg).",
    recommendation: {
      en: "URGENT: Avoid combining Brufen with Loprin. Ask your doctor for a stomach-safe alternative like Paracetamol (Panadol).",
      roman_urdu:
        "KHABARDAAR: Brufen aur Loprin ek sath lene se maiday mein zakham (ulcer) aur khoon behne ka shadeed khatra hota hai. Dard ke liye Paracetamol behtar hai.",
      urdu: "خبردار: بروفین اور لوپرین ایک ساتھ لینے سے معدے میں زخم (السر) اور خون بہنے کا شدید خطرہ ہوتا ہے۔ درد کے لیے ڈاکٹر کے مشورے سے پیراسیٹامول استعمال کریں۔"
    }
  },
  {
    pair: ["ibuprofen", "aspirin"],
    severity: "HIGH",
    clinicalReason:
      "NSAID + Low-dose Aspirin synergy leads to severe GI bleeding and blunted cardiovascular protection.",
    mechanism:
      "Dual cyclooxygenase (COX-1) suppression reduces gastroprotective prostaglandins and impairs renal perfusion while competing for platelet acetylation.",
    whyThisAlert:
      "Both Ibuprofen and Aspirin inhibit protective gastric prostaglandins while increasing mucosal bleeding susceptibility.",
    evidenceSource: "BNF / WHO Essential Medicines / DRAP Safety Guidelines",
    recommendedAction:
      "Discontinue duplicate NSAID exposure and confirm cardioprotective Aspirin monotherapy with attending physician.",
    recommendation: {
      en: "Avoid dual therapy without physician review and gastroprotection.",
      roman_urdu: "Baghair doctori hidayat ke NSAID aur Aspirin sath mat lein.",
      urdu: "ڈاکٹر کی اجازت کے بغیر بروفین اور اسپرین کا بیک وقت استعمال ہرگز نہ کریں۔"
    }
  },
  {
    pair: ["glucophage", "contrast_dye"],
    severity: "HIGH",
    clinicalReason: "Metformin with iodinated radiologic contrast poses risk of lactic acidosis.",
    mechanism:
      "Iodinated contrast-induced transient renal vasoconstriction decreases Metformin renal elimination, increasing systemic lactate accumulation.",
    whyThisAlert: "Contrast media can transiently reduce renal clearance of Metformin.",
    evidenceSource: "WHO Essential Medicines / BNF & ACR Renal Safety Protocol",
    recommendedAction:
      "Hold Metformin 48 hours prior to radiocontrast imaging and verify baseline Serum Creatinine / eGFR before resuming.",
    recommendation: {
      en: "Withhold Metformin 48 hours prior to radiocontrast imaging.",
      roman_urdu: "Kisi bhi scan/X-ray dye se 48 ghantay pehle Metformin roki jati hai.",
      urdu: "ریڈیوگرافک کنٹراسٹ سے قبل میٹفورمین کا استعمال عارضی طور پر روکا جائے۔"
    }
  },
  {
    pair: ["augmentin", "risek"],
    severity: "LOW",
    clinicalReason:
      "Proton pump inhibitors like Risek (Omeprazole) can minimally alter gastric pH, though commonly co-prescribed to minimize antibiotic-associated gastritis.",
    mechanism:
      "PPI-mediated parietal H+/K+ ATPase inhibition elevates gastric pH, reducing dyspepsia without clinically impairing Amoxicillin-Clavulanate bioavailability.",
    whyThisAlert:
      "Both medications appear on the same prescription; spacing Risek 30 minutes before breakfast optimizes gastric protection and antibiotic tolerance.",
    evidenceSource: "BNF / DRAP Primary Care Co-Prescribing Guidance",
    recommendedAction:
      "Proceed safely as scheduled: administer Risek 30 minutes pre-breakfast and Augmentin immediately after meals.",
    recommendation: {
      en: "Safe to take as directed. Take Risek 30 minutes before breakfast and Augmentin after eating.",
      roman_urdu: "Risek subah nashtay se aadha ghanta pehle lein, aur Augmentin nashtay ke baad lein.",
      urdu: "رائزک صبح ناشتے سے آدھا گھanta قبل اور آگمینٹن کھانے کے بعد لیں۔"
    }
  }
];

interface IngredientGroup {
  canonicalMolecule: string;
  allergens: string[];
  aliases: string[];
}

export const INGREDIENT_GROUPS: IngredientGroup[] = [
  {
    canonicalMolecule: "Amoxicillin + Clavulanic Acid (Penicillin Class)",
    allergens: ["penicillin", "amoxicillin", "beta-lactam", "augmentin"],
    aliases: ["augmentin", "amoxicillin", "co-amoxiclav", "curam", "masticlav", "amoxil", "klamox"]
  },
  {
    canonicalMolecule: "Trimethoprim + Sulfamethoxazole (Sulfa Class)",
    allergens: ["sulfa", "sulfonamide", "sulfamethoxazole", "cotrimoxazole"],
    aliases: ["septran", "bactrim", "cotrimoxazole", "sulfamethoxazole", "sulfa"]
  },
  {
    canonicalMolecule: "Omeprazole (Proton Pump Inhibitor)",
    allergens: ["omeprazole", "ppi"],
    aliases: ["risek", "omeprazole", "omez", "prosan", "losec"]
  },
  {
    canonicalMolecule: "Ibuprofen (NSAID)",
    allergens: ["nsaid", "ibuprofen", "brufen"],
    aliases: ["brufen", "ibuprofen", "profan", "ibufen", "advil"]
  },
  {
    canonicalMolecule: "Metformin HCl (Biguanide)",
    allergens: ["metformin"],
    aliases: ["glucophage", "metformin", "neodipar", "metfor"]
  },
  {
    canonicalMolecule: "Low-Dose Aspirin (Antiplatelet / NSAID)",
    allergens: ["aspirin", "salicylate", "nsaid"],
    aliases: ["loprin", "aspirin", "disprin", "ecosprin"]
  },
  {
    canonicalMolecule: "Atorvastatin (Statin)",
    allergens: ["atorvastatin", "statin"],
    aliases: ["lipitor", "atorvastatin", "atorva", "lipirex"]
  },
  {
    canonicalMolecule: "Paracetamol / Acetaminophen",
    allergens: ["paracetamol", "acetaminophen"],
    aliases: ["panadol", "paracetamol", "disprol", "paramol", "calpol"]
  },
  {
    canonicalMolecule: "Bisoprolol (Beta Blocker)",
    allergens: ["bisoprolol"],
    aliases: ["concor", "bisoprolol", "bisor", "cardicor"]
  },
  {
    canonicalMolecule: "Metronidazole",
    allergens: ["metronidazole"],
    aliases: ["flagyl", "metronidazole", "entamizole", "metrogyl"]
  }
];

function findIngredientGroup(medName: string): IngredientGroup | null {
  const clean = medName.toLowerCase().trim();
  for (const group of INGREDIENT_GROUPS) {
    if (group.aliases.some((alias) => clean.includes(alias))) {
      return group;
    }
  }
  return null;
}

export interface ExplainableClinicalAlert {
  severity: "HIGH" | "MEDIUM" | "LOW";
  category: "interaction" | "allergy" | "duplicate_therapy";
  drugsInvolved: string[];
  clinicalReason: string;
  mechanism: string;
  whyThisAlert: string;
  evidenceSource: string;
  recommendedAction: string;
  recommendation: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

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

export function detectAllergyConflicts(newMedList: string[], allergies: string[]): ExplainableClinicalAlert[] {
  if (!allergies || allergies.length === 0) return [];
  const alerts: ExplainableClinicalAlert[] = [];
  const normalizedAllergies = allergies.map((a) => a.toLowerCase().trim()).filter(Boolean);

  for (const med of newMedList) {
    const medLower = med.toLowerCase().trim();
    const group = findIngredientGroup(med);

    for (const allergyRaw of normalizedAllergies) {
      const directMatch = medLower.includes(allergyRaw) || allergyRaw.includes(medLower);
      const classMatch = group
        ? group.allergens.some((tag) => allergyRaw.includes(tag) || tag.includes(allergyRaw))
        : false;

      if (directMatch || classMatch) {
        const moleculeLabel = group ? group.canonicalMolecule : med;
        alerts.push({
          severity: "HIGH",
          category: "allergy",
          drugsInvolved: [med.toUpperCase(), `ALLERGY: ${allergyRaw.toUpperCase()}`],
          clinicalReason: `${med} (${moleculeLabel}) conflicts with the patient's documented "${allergyRaw}" allergy, risking hypersensitivity reactions (urticaria, bronchospasm, or anaphylaxis).`,
          mechanism: `IgE-mediated & T-cell class cross-reactivity between ${moleculeLabel} and documented "${allergyRaw}" sensitization.`,
          whyThisAlert: `Patient profile lists "${allergyRaw}" allergy. ${med} belongs to ${moleculeLabel}, which shares cross-reactive beta-lactam/chemical structure with the documented allergen.`,
          evidenceSource: "BNF / WHO Essential Medicines / DRAP Allergy Guidelines",
          recommendedAction: `Do NOT dispense or administer ${med}. Escalate immediately to prescriber for a non-cross-reactive alternative.`,
          recommendation: {
            en: `DO NOT TAKE ${med}. Inform your doctor immediately about the patient's ${allergyRaw} allergy and request a non-cross-reactive alternative.`,
            roman_urdu: `KHABARDAAR: ${med} hargiz na lein! Patient ko "${allergyRaw}" se allergy hai. Foran doctor se mutabadil dawai talab karein.`,
            urdu: `خبردار: ${med} ہرگز نہ لیں! مریض کو "${allergyRaw}" کی الرجی ہے۔ فوراً معالج کو آگاہ کر کے محفوظ متبادل دوا لیں۔`
          }
        });
        break;
      }
    }
  }

  return alerts;
}

export function detectDuplicateTherapy(
  newMedList: string[],
  existingMedList: string[]
): ExplainableClinicalAlert[] {
  const alerts: ExplainableClinicalAlert[] = [];
  const seenMolecules = new Map<string, string[]>();

  const registerDrug = (medName: string, sourceLabel: string) => {
    const group = findIngredientGroup(medName);
    const key = group ? group.canonicalMolecule : medName.toLowerCase().replace(/\d+\s*(mg|mcg|g|ml)/gi, "").trim();
    if (!key) return;
    const existing = seenMolecules.get(key) || [];
    existing.push(`${medName} (${sourceLabel})`);
    seenMolecules.set(key, existing);
  };

  for (const m of newMedList) registerDrug(m, "New Rx");
  for (const m of existingMedList) registerDrug(m, "Active DB");

  for (const [molecule, entries] of seenMolecules.entries()) {
    const hasNewRx = entries.some((e) => e.includes("(New Rx)"));
    const cleanBrands = entries.map((e) => e.replace(/ \(New Rx\)| \(Active DB\)/g, "").trim());
    const distinctBrandRoots = new Set(cleanBrands.map((b) => b.toLowerCase().split(" ")[0]));
    const newRxSameBrandCount = entries.filter((e) => e.includes("(New Rx)")).length;

    // Flag if >=2 distinct brands share the same salt, OR same brand appears twice within the new prescription
    if (hasNewRx && (distinctBrandRoots.size >= 2 || newRxSameBrandCount >= 2)) {
      alerts.push({
        severity: "MEDIUM",
        category: "duplicate_therapy",
        drugsInvolved: cleanBrands.map((b) => b.toUpperCase()),
        clinicalReason: `Duplicate therapy detected for active ingredient "${molecule}". Taking two brands with the same active molecule risks accidental double-dosing and toxicity.`,
        mechanism: `Additive systemic exposure to identical pharmacological salt (${molecule}) across two distinct commercial brand names.`,
        whyThisAlert: `Both ${entries.join(" and ")} map to the same canonical molecule (${molecule}). Caregivers often unknowingly administer both brand names together.`,
        evidenceSource: "WHO ATC Canonical Molecule Registry / DRAP Safety Guidelines",
        recommendedAction: `Reconcile duplicate brands with the dispensing pharmacist and discontinue the redundant product before administration.`,
        recommendation: {
          en: `Verify with your pharmacist or doctor before taking both products containing ${molecule} to avoid accidental overdose.`,
          roman_urdu: `Dhyan dein: Dono dawaon (${entries.join(" aur ")}) mein ek hi salt (${molecule}) hai. Double dose se bachnay ke liye doctor se tasdeeq karein.`,
          urdu: `احتیاط: ان دونوں ادویات میں ایک ہی فعال جزو (${molecule}) شامل ہے۔ دوہری خوراک سے بچنے کے لیے معالج سے تصدیق کریں۔`
        }
      });
    }
  }

  return alerts;
}

export interface PrescriptionDiffResult {
  medicineName: string;
  strength: string;
  status:
    | "added"
    | "removed"
    | "dosage_increased"
    | "dosage_decreased"
    | "frequency_changed"
    | "continued"
    | "duplicate_therapy";
  previousReference?: string;
  notes: string;
}

function parseStrengthMg(raw?: string): number | null {
  if (!raw) return null;
  const m = raw.toLowerCase().replace(/\s+/g, "").match(/^(\d+(?:\.\d+)?)(mg|mcg|ug|g|gm|ml)/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  const unit = m[2];
  if (unit === "g" || unit === "gm") return val * 1000;
  if (unit === "mcg" || unit === "ug") return val / 1000;
  return val;
}

function normalizeFrequencyCode(raw?: string): string {
  if (!raw) return "";
  const s = raw.toLowerCase();
  if (s.includes("od") || s.includes("once") || s.includes("1x") || s.includes("daily")) {
    if (!s.includes("twice") && !s.includes("bd") && !s.includes("tds") && !s.includes("three")) return "OD";
  }
  if (s.includes("bd") || s.includes("twice") || s.includes("2x")) return "BD";
  if (s.includes("tds") || s.includes("tid") || s.includes("three") || s.includes("3x")) return "TDS";
  if (s.includes("qid") || s.includes("four") || s.includes("4x")) return "QID";
  if (s.includes("prn") || s.includes("sos") || s.includes("needed")) return "PRN";
  return s.replace(/\s+/g, " ").trim();
}

export function comparePrescriptionWithHistory(
  extractedMeds: { name: string; strength?: string; frequency?: string }[],
  existingActiveMeds: { name: string; dosage?: string; frequency?: string }[],
  previousPrescriptionMeds?: { name: string; strength?: string; frequency?: string }[]
): PrescriptionDiffResult[] {
  if (!extractedMeds || extractedMeds.length === 0) return [];

  const results: PrescriptionDiffResult[] = [];
  const baselinePool: { name: string; dosage?: string; frequency?: string; fromPriorRx?: boolean }[] = [];

  if (previousPrescriptionMeds && previousPrescriptionMeds.length > 0) {
    for (const pm of previousPrescriptionMeds) {
      baselinePool.push({ name: pm.name, dosage: pm.strength, frequency: pm.frequency, fromPriorRx: true });
    }
  }
  for (const am of existingActiveMeds) {
    const alreadyInPool = baselinePool.some(
      (b) => b.name.toLowerCase().split(" ")[0] === am.name.toLowerCase().split(" ")[0]
    );
    if (!alreadyInPool) {
      baselinePool.push({ name: am.name, dosage: am.dosage, frequency: am.frequency, fromPriorRx: false });
    }
  }

  const matchedBaselineRoots = new Set<string>();

  for (const med of extractedMeds) {
    const newName = med.name.trim();
    const newStrength = (med.strength || "").trim();
    const newFreq = (med.frequency || "").trim();
    const newGroup = findIngredientGroup(newName);
    const newBrandRoot = newName.toLowerCase().split(" ")[0];

    let matchedExisting: (typeof baselinePool)[number] | undefined;
    let isSameBrand = false;

    for (const prev of baselinePool) {
      const prevLower = prev.name.toLowerCase();
      const prevRoot = prevLower.split(" ")[0];
      const prevGroup = findIngredientGroup(prev.name);

      if (prevLower.includes(newBrandRoot) || newName.toLowerCase().includes(prevRoot)) {
        matchedExisting = prev;
        isSameBrand = true;
        matchedBaselineRoots.add(prevRoot);
        break;
      }
      if (newGroup && prevGroup && newGroup.canonicalMolecule === prevGroup.canonicalMolecule) {
        matchedExisting = prev;
        isSameBrand = false;
        matchedBaselineRoots.add(prevRoot);
        break;
      }
    }

    if (!matchedExisting) {
      results.push({
        medicineName: newName,
        strength: newStrength,
        status: "added",
        notes: "Newly prescribed therapy added compared to patient's prior prescription & DB history."
      });
    } else if (!isSameBrand) {
      results.push({
        medicineName: newName,
        strength: newStrength,
        status: "duplicate_therapy",
        previousReference: `${matchedExisting.name} ${matchedExisting.dosage || ""}`.trim(),
        notes: `Alternate brand sharing same active salt (${newGroup?.canonicalMolecule || "active ingredient"}) as ${matchedExisting.name}.`
      });
    } else {
      const prevMg = parseStrengthMg(matchedExisting.dosage);
      const newMg = parseStrengthMg(newStrength);
      const prevDosageNorm = (matchedExisting.dosage || "").toLowerCase().replace(/\s+/g, "");
      const newDosageNorm = newStrength.toLowerCase().replace(/\s+/g, "");
      const prevFreqNorm = normalizeFrequencyCode(matchedExisting.frequency);
      const newFreqNorm = normalizeFrequencyCode(newFreq);
      const prevRef = `${matchedExisting.name} ${matchedExisting.dosage || ""}`.trim();

      if (prevMg !== null && newMg !== null && prevMg !== newMg) {
        const isIncrease = newMg > prevMg;
        results.push({
          medicineName: newName,
          strength: newStrength,
          status: isIncrease ? "dosage_increased" : "dosage_decreased",
          previousReference: `${prevRef} (${matchedExisting.dosage || ""})`.trim(),
          notes: `Dosage ${isIncrease ? "increased" : "decreased"}: ${matchedExisting.name} ${matchedExisting.dosage} → ${newStrength}.`
        });
      } else if (prevDosageNorm && newDosageNorm && prevDosageNorm !== newDosageNorm) {
        results.push({
          medicineName: newName,
          strength: newStrength,
          status: "dosage_increased",
          previousReference: prevRef,
          notes: `Dosage strength changed: ${matchedExisting.dosage} → ${newStrength}.`
        });
      } else if (prevFreqNorm && newFreqNorm && prevFreqNorm !== newFreqNorm) {
        results.push({
          medicineName: newName,
          strength: newStrength,
          status: "frequency_changed",
          previousReference: `${prevRef} (${matchedExisting.frequency})`,
          notes: `Dosing schedule changed from ${matchedExisting.frequency} to ${newFreq}.`
        });
      } else {
        results.push({
          medicineName: newName,
          strength: newStrength,
          status: "continued",
          previousReference: prevRef,
          notes: `Continued therapy matching prior regimen (${prevRef}).`
        });
      }
    }
  }

  // Flag medications present in the previous prescription that were stopped/removed in this version
  if (previousPrescriptionMeds && previousPrescriptionMeds.length > 0) {
    for (const pm of previousPrescriptionMeds) {
      const root = pm.name.toLowerCase().split(" ")[0];
      if (!matchedBaselineRoots.has(root)) {
        results.push({
          medicineName: pm.name,
          strength: pm.strength || "",
          status: "removed",
          previousReference: `${pm.name} ${pm.strength || ""}`.trim(),
          notes: `Present in previous prescription (${pm.frequency || "prior regimen"}) but omitted / stopped in this prescription version.`
        });
      }
    }
  }

  return results;
}
