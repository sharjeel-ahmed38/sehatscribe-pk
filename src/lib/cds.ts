import {
  ConfidenceLevel,
  DocumentAnalysisResult,
  DrugInteraction,
  ExtractedMedicine,
  LabBiomarker
} from "./types";

export const CDS_DISCLAIMER_EN =
  "Clinical Decision-Support (CDS) Only: AI observations assist clinicians and caregivers—never a medical diagnosis and no autonomous prescription changes.";

export const CDS_DISCLAIMER_ROMAN =
  "Sirf Clinical Decision-Support (CDS): AI mushahidat sirf madad ke liye hain — yeh hatmi tashkhees nahi aur na hi khudkar dawai tabdeel karta hai.";

export const CDS_DISCLAIMER_URDU =
  "صرف کلینیکل معاونت (CDS): یہ اے آئی مشاہدات حتمی طبی تشخیص نہیں ہیں اور نہ ہی نظام خودکار طور پر دوا یا خوراک تبدیل کرتا ہے۔";

export function scoreToConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 90) return "high";
  if (score >= 85) return "medium";
  return "low";
}

export function isMedicineLinkedToHighInteraction(
  medName: string,
  interactions?: DrugInteraction[]
): boolean {
  if (!medName || !Array.isArray(interactions) || interactions.length === 0) return false;
  const cleanMed = medName.toLowerCase().trim();
  const medFirstToken = cleanMed.split(/\s+/)[0] || cleanMed;

  return interactions.some((inter) => {
    if (inter.severity !== "HIGH") return false;
    return (inter.drugsInvolved || []).some((drug) => {
      const cleanDrug = drug.toLowerCase().trim();
      const drugFirstToken = cleanDrug.split(/\s+/)[0] || cleanDrug;
      return (
        cleanDrug.includes(medFirstToken) ||
        cleanMed.includes(drugFirstToken)
      );
    });
  });
}

export function computeMedicineReviewFlags(
  med: Pick<ExtractedMedicine, "name" | "confidence" | "confidenceLevel" | "requiresPharmacistReview">,
  interactions?: DrugInteraction[]
): { confidenceLevel: ConfidenceLevel; requiresPharmacistReview: boolean } {
  const numericScore = typeof med.confidence === "number" ? med.confidence : 92;
  const derivedLevel = scoreToConfidenceLevel(numericScore);
  const confidenceLevel: ConfidenceLevel =
    derivedLevel === "low" ? "low" : med.confidenceLevel || derivedLevel;

  const linkedHighInteraction = isMedicineLinkedToHighInteraction(med.name, interactions);
  const requiresPharmacistReview = Boolean(
    med.requiresPharmacistReview ||
      confidenceLevel === "low" ||
      numericScore < 85 ||
      linkedHighInteraction
  );

  return { confidenceLevel, requiresPharmacistReview };
}

export function computeBiomarkerReviewFlags(
  bio: Pick<LabBiomarker, "status" | "confidence" | "confidenceLevel" | "requiresPharmacistReview">
): { confidence: number; confidenceLevel: ConfidenceLevel; requiresPharmacistReview: boolean } {
  const numericScore = typeof bio.confidence === "number" ? bio.confidence : 94;
  const confidenceLevel = bio.confidenceLevel || scoreToConfidenceLevel(numericScore);
  const abnormal = bio.status === "Critical" || bio.status === "High" || bio.status === "Low";
  const requiresPharmacistReview = Boolean(
    bio.requiresPharmacistReview || confidenceLevel === "low" || abnormal
  );
  return { confidence: numericScore, confidenceLevel, requiresPharmacistReview };
}

export function isMedicineVerificationLocked(
  med: ExtractedMedicine,
  record: Pick<DocumentAnalysisResult, "interactions" | "pharmacistReview">
): boolean {
  if (record.pharmacistReview?.status === "approved") {
    return false;
  }
  const flags = computeMedicineReviewFlags(med, record.interactions);
  return flags.confidenceLevel === "low" || flags.requiresPharmacistReview;
}

export function isRecordPendingPharmacistVerification(
  record: Pick<
    DocumentAnalysisResult,
    "medicines" | "biomarkers" | "interactions" | "pharmacistReview" | "validation"
  >
): boolean {
  if (record.pharmacistReview?.status === "approved") {
    return false;
  }
  const hasLockedMed = (record.medicines || []).some((m) => isMedicineVerificationLocked(m, record));
  const hasReviewBiomarker = (record.biomarkers || []).some(
    (b) => b.requiresPharmacistReview || b.confidenceLevel === "low" || b.status === "Critical"
  );
  const hasHighInteraction = (record.interactions || []).some((i) => i.severity === "HIGH");
  const needsValidation = record.validation?.status === "needs_review";
  return hasLockedMed || hasReviewBiomarker || hasHighInteraction || needsValidation;
}
