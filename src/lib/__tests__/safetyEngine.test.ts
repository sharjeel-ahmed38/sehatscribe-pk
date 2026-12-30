import { describe, expect, it } from "vitest";
import { evaluateClinicalSafety } from "@/lib/safetyEngine";
import { ExtractedMedicine, LabBiomarker, PatientProfile } from "@/lib/types";

function makePatient(overrides: Partial<PatientProfile> = {}): PatientProfile {
  return {
    id: "patient-test-1",
    name: "Test Patient",
    relationship: "Self",
    age: 42,
    gender: "female",
    allergies: [],
    chronicConditions: [],
    activeMedications: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeMed(overrides: Partial<ExtractedMedicine> = {}): ExtractedMedicine {
  return {
    id: "med-test-1",
    name: "Panadol",
    strength: "500mg",
    dosage: "1 tablet",
    frequency: "Twice daily (BD)",
    duration: "5 Days",
    route: "Oral",
    foodTiming: "after_food",
    slots: ["subah", "raat"],
    confidence: 95,
    confidenceLevel: "high",
    requiresPharmacistReview: false,
    instructions: {
      en: "Take 1 tablet twice daily after food.",
      roman_urdu: "Subah aur raat khane ke baad 1 goli lein.",
      urdu: "صبح اور رات کھانے کے بعد ایک گولی لیں۔",
    },
    ...overrides,
  };
}

describe("Deterministic Clinical Safety Engine (evaluateClinicalSafety)", () => {
  it("1. Passes clean high-confidence extraction with zero alerts or manual review flags", () => {
    const patient = makePatient({ age: 38 });
    const medicines = [makeMed({ name: "Panadol", strength: "500mg", frequency: "Twice daily (BD)", confidence: 96 })];

    const result = evaluateClinicalSafety({ medicines, patient });

    expect(result.findings).toHaveLength(0);
    expect(result.hasHighRisk).toBe(false);
    expect(result.manualVerificationFlags).toHaveLength(0);
    expect(result.requiresPharmacistSignOff).toBe(false);
    expect(result.normalizedMedicines[0].needsManualVerification).toBe(false);
  });

  it("2. Detects Penicillin / Augmentin allergy cross-reactivity conflict with HIGH severity", () => {
    const patient = makePatient({ allergies: ["Penicillin"] });
    const medicines = [makeMed({ name: "Augmentin", strength: "625mg", frequency: "Twice daily (BD)" })];

    const result = evaluateClinicalSafety({ medicines, patient });

    const allergyFinding = result.findings.find((f) => f.category === "allergy");
    expect(allergyFinding).toBeDefined();
    expect(allergyFinding?.severity).toBe("high");
    expect(allergyFinding?.drugsInvolved.some((d) => d.includes("AUGMENTIN"))).toBe(true);
    expect(result.hasHighRisk).toBe(true);
    expect(result.requiresPharmacistSignOff).toBe(true);
  });

  it("3. Detects Panadol + Calpol duplicate active Paracetamol salt alert", () => {
    const patient = makePatient();
    const medicines = [
      makeMed({ id: "m1", name: "Panadol", strength: "500mg", frequency: "Twice daily (BD)" }),
      makeMed({ id: "m2", name: "Calpol", strength: "500mg", frequency: "Once daily (OD)" }),
    ];

    const result = evaluateClinicalSafety({ medicines, patient });

    const dupFinding = result.findings.find(
      (f) => f.category === "duplicate_therapy" && f.ruleId.includes("PARACETAMOL")
    );
    expect(dupFinding).toBeDefined();
    expect(dupFinding?.severity).toBe("high");
    expect(dupFinding?.drugsInvolved).toEqual(["PANADOL", "CALPOL"]);
  });

  it("4. Detects daily dosage ceiling breach (>4000mg/day Paracetamol)", () => {
    const patient = makePatient();
    const medicines = [
      makeMed({ id: "m1", name: "Panadol", strength: "1000mg", dosage: "1 tablet", frequency: "QID" }), // 4000mg
      makeMed({ id: "m2", name: "Calpol", strength: "500mg", dosage: "1 tablet", frequency: "Twice daily (BD)" }), // +1000mg = 5000mg
    ];

    const result = evaluateClinicalSafety({ medicines, patient });

    const ceilingFinding = result.findings.find((f) => f.category === "dosage_ceiling");
    expect(ceilingFinding).toBeDefined();
    expect(ceilingFinding?.severity).toBe("high");
    expect(ceilingFinding?.ruleId).toBe("DOSE_CEILING_PARACETAMOL");
    expect(ceilingFinding?.clinicalRationale).toContain("5000 mg/day");
  });

  it("5. Detects Clopidogrel + Omeprazole (Risek) CYP2C19 drug interaction", () => {
    const patient = makePatient({
      activeMedications: [
        {
          id: "active-clopidogrel",
          name: "Clopidogrel",
          dosage: "75mg",
          frequency: "Once daily (OD)",
          timing: "after_food",
          slots: ["subah"],
          prescribedDate: "2026-02-01",
        },
      ],
    });
    const medicines = [makeMed({ name: "Risek", strength: "40mg", frequency: "Once daily (OD)" })];

    const result = evaluateClinicalSafety({ medicines, patient });

    const ddi = result.findings.find((f) => f.ruleId === "DDI_CLOPIDOGREL_OMEPRAZOLE");
    expect(ddi).toBeDefined();
    expect(ddi?.severity).toBe("high");
    expect(ddi?.evidenceReference).toContain("CPIC");
  });

  it("6a. Triggers pregnancy precaution on contraindicated drugs (Ibuprofen / Lisinopril)", () => {
    const patient = makePatient({ isPregnant: true, age: 29 });
    const medicines = [makeMed({ name: "Brufen", strength: "400mg", frequency: "Twice daily (BD)" })];

    const result = evaluateClinicalSafety({ medicines, patient });

    const pregFinding = result.findings.find(
      (f) => f.category === "precaution" && f.ruleId.startsWith("PREGNANCY_")
    );
    expect(pregFinding).toBeDefined();
    expect(pregFinding?.severity).toBe("high");
  });

  it("6b. Triggers renal precaution when Creatinine lab is elevated alongside Metformin", () => {
    const patient = makePatient({ age: 58 });
    const recentLabs: LabBiomarker[] = [
      {
        name: "Serum Creatinine",
        value: 2.3,
        unit: "mg/dL",
        normalMin: 0.6,
        normalMax: 1.2,
        status: "High",
        interpretation: { en: "Elevated creatinine", roman_urdu: "High", urdu: "زیادہ" },
      },
    ];
    const medicines = [makeMed({ name: "Glucophage", genericSalt: "Metformin HCl", strength: "500mg" })];

    const result = evaluateClinicalSafety({ medicines, patient, recentLabs });

    const renalFinding = result.findings.find((f) => f.ruleId === "RENAL_METFORMIN_MALA");
    expect(renalFinding).toBeDefined();
    expect(renalFinding?.severity).toBe("high");
    expect(result.hasHighRisk).toBe(true);
  });

  it("7. Flags low-confidence or illegible handwriting explicitly as Needs Manual Verification", () => {
    const patient = makePatient();
    const medicines = [
      makeMed({
        name: "Illegible Tablet ???",
        strength: "",
        frequency: "As directed",
        confidence: 64,
        confidenceLevel: "low",
        missingFields: ["strength", "frequency"],
      }),
    ];

    const result = evaluateClinicalSafety({ medicines, patient });

    expect(result.manualVerificationFlags).toHaveLength(1);
    expect(result.manualVerificationFlags[0].status).toBe("Needs Manual Verification");
    expect(result.normalizedMedicines[0].needsManualVerification).toBe(true);
    expect(result.normalizedMedicines[0].requiresPharmacistReview).toBe(true);
    expect(result.requiresPharmacistSignOff).toBe(true);
  });

  it("8. Detects ACE-Inhibitor + Spironolactone & Warfarin + Aspirin major drug interactions", () => {
    const patient = makePatient({
      activeMedications: [
        {
          id: "active-warfarin",
          name: "Warfarin",
          dosage: "5mg",
          frequency: "Once daily (OD)",
          timing: "after_food",
          slots: ["raat"],
          prescribedDate: "2026-01-10",
        },
      ],
    });
    const medicines = [
      makeMed({ id: "m1", name: "Zestril (Lisinopril)", strength: "10mg", frequency: "OD" }),
      makeMed({ id: "m2", name: "Aldactone (Spironolactone)", strength: "25mg", frequency: "OD" }),
      makeMed({ id: "m3", name: "Loprin", strength: "75mg", frequency: "OD" }),
    ];

    const result = evaluateClinicalSafety({ medicines, patient });

    expect(result.findings.some((f) => f.ruleId === "DDI_ACE_K_SPARING_DIURETIC")).toBe(true);
    expect(result.findings.some((f) => f.ruleId === "DDI_WARFARIN_NSAID_ASPIRIN")).toBe(true);
  });
});
