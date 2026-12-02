import {
  DocumentAnalysisResult,
  ExtractedMedicine,
  ExtractionValidationIssue,
  ExtractionValidationSummary
} from "./types";

const DOSAGE_UNIT_REGEX = /\d+(\.\d+)?\s*(mg|ml|mcg|ug|g|gm|iu|%|drops|puffs|units|tab|cap)/i;
const VAGUE_VALUE_REGEX = /^(unknown|unspecified|n\/a|na|none|-|\?+|as directed|as prescribed)$/i;

function parseDurationDays(durationStr: string): number | null {
  const clean = durationStr.toLowerCase().trim();
  const dayMatch = clean.match(/(\d+)\s*(d|day|days)\b/);
  if (dayMatch) return Number(dayMatch[1]);
  const weekMatch = clean.match(/(\d+)\s*(w|wk|week|weeks)\b/);
  if (weekMatch) return Number(weekMatch[1]) * 7;
  const monthMatch = clean.match(/(\d+)\s*(m|mo|month|months)\b/);
  if (monthMatch) return Number(monthMatch[1]) * 30;
  return null;
}

function isAcuteOnlyDrug(medName: string): boolean {
  const lower = medName.toLowerCase();
  return ["augmentin", "amoxicillin", "brufen", "ibuprofen", "flagyl", "metronidazole", "azithromycin"].some(
    (k) => lower.includes(k)
  );
}

/**
 * Deterministic post-extraction clinical quality & completeness validation engine.
 * Checks dosage/units, frequency, handwriting confidence (<85%), and duration anomalies.
 */
export function validateExtractedMedicines(
  medicines: ExtractedMedicine[] | undefined
): ExtractionValidationSummary {
  const issues: ExtractionValidationIssue[] = [];
  const meds = Array.isArray(medicines) ? medicines : [];

  meds.forEach((med, idx) => {
    const label = med.name || `Medicine #${idx + 1}`;
    const strength = (med.strength || "").trim();
    const frequency = (med.frequency || "").trim();
    const duration = (med.duration || "").trim();
    const confidence = med.confidence ?? 95;

    // 1. Missing dosage / unit (e.g., mg, ml, mcg, g)
    if (!strength || !DOSAGE_UNIT_REGEX.test(strength)) {
      issues.push({
        medicineIndex: idx,
        medicineName: label,
        code: "MISSING_DOSAGE",
        severity: "error",
        message: `${label}: Missing or non-standard dosage/unit (expected mg, ml, mcg, g, or IU).`
      });
    }

    // 2. Missing or vague frequency
    if (!frequency || frequency.length < 2 || VAGUE_VALUE_REGEX.test(frequency)) {
      issues.push({
        medicineIndex: idx,
        medicineName: label,
        code: "MISSING_FREQUENCY",
        severity: "warning",
        message: `${label}: Missing or ambiguous dosing frequency (e.g., OD, BD, TDS).`
      });
    }

    // 3. Ambiguous handwriting (confidence < 85%)
    if (confidence < 85) {
      issues.push({
        medicineIndex: idx,
        medicineName: label,
        code: "LOW_CONFIDENCE",
        severity: "warning",
        message: `${label}: Ambiguous handwriting confidence (${confidence}% < 85%) requires review.`
      });
    }

    // 4. Unusual or missing duration
    if (!duration || VAGUE_VALUE_REGEX.test(duration)) {
      issues.push({
        medicineIndex: idx,
        medicineName: label,
        code: "UNUSUAL_DURATION",
        severity: "warning",
        message: `${label}: Duration is missing or unspecified.`
      });
    } else {
      const days = parseDurationDays(duration);
      if (days !== null) {
        if (days <= 0 || days > 90) {
          issues.push({
            medicineIndex: idx,
            medicineName: label,
            code: "UNUSUAL_DURATION",
            severity: "warning",
            message: `${label}: Unusual treatment duration (${duration}); verify intended therapy length.`
          });
        } else if (isAcuteOnlyDrug(label) && days > 21) {
          issues.push({
            medicineIndex: idx,
            medicineName: label,
            code: "UNUSUAL_DURATION",
            severity: "warning",
            message: `${label}: Acute antibiotic/NSAID duration exceeds 21 days (${duration}); confirm with prescriber.`
          });
        }
      }
    }
  });

  return {
    status: issues.length === 0 ? "passed" : "needs_review",
    issueCount: issues.length,
    issues,
    checkedAt: new Date().toISOString()
  };
}

export function validateExtractedDocument(
  doc: Partial<DocumentAnalysisResult>
): ExtractionValidationSummary {
  if (doc.documentType === "lab_report") {
    return {
      status: "passed",
      issueCount: 0,
      issues: [],
      checkedAt: new Date().toISOString()
    };
  }
  return validateExtractedMedicines(doc.medicines);
}
