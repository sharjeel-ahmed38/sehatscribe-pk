export type Language = "en" | "roman_urdu" | "urdu";
export type UserRole = "patient" | "caregiver" | "pharmacist";

export type ConfidenceLevel = "high" | "medium" | "low";

export interface ClinicalAuditLogEntry {
  id: string;
  recordId: string;
  patientId: string;
  actorRole: "pharmacist" | "caregiver" | "system";
  actorName?: string;
  action:
    | "edited_medicine"
    | "approved_signoff"
    | "needs_clarification"
    | "ai_extracted";
  previousValue?: string;
  newValue?: string;
  clinicalNote?: string;
  summary: string;
  timestamp: string;
}

export interface PrescriptionDiffItem {
  medicineName: string;
  strength: string;
  status:
    | "added"
    | "removed"
    | "dosage_increased"
    | "dosage_decreased"
    | "frequency_changed"
    | "continued"
    | "duplicate_therapy"
    | "new"
    | "changed";
  previousReference?: string;
  notes: string;
}

export interface ExtractionValidationIssue {
  medicineIndex: number;
  medicineName: string;
  code: "MISSING_DOSAGE" | "MISSING_FREQUENCY" | "LOW_CONFIDENCE" | "UNUSUAL_DURATION";
  severity: "warning" | "error";
  message: string;
}

export interface ExtractionValidationSummary {
  status: "passed" | "needs_review";
  issueCount: number;
  issues: ExtractionValidationIssue[];
  checkedAt: string;
}

export interface PharmacistReviewMeta {
  status: "pending_review" | "approved" | "needs_clarification";
  reviewedAt?: string;
  reviewedBy?: string;
  clarificationNote?: string;
}

export type PregnancyStatus = "not_applicable" | "pregnant" | "lactating" | "none";

export interface EmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface PatientProfile {
  id: string;
  name: string;
  relationship: string;
  age: number;
  gender: "female" | "male" | "other";
  allergies: string[];
  chronicConditions: string[];
  activeMedications: ActiveMedication[];
  pregnancyStatus?: PregnancyStatus;
  isPregnant?: boolean;
  renalImpairment?: boolean;
  hepaticImpairment?: boolean;
  emergencyContact?: EmergencyContact;
  createdAt: string;
}

export interface ActiveMedication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  timing: "before_food" | "after_food" | "with_food" | "anytime";
  slots: ("subah" | "dopehar" | "shaam" | "raat")[];
  prescribedBy?: string;
  prescribedDate: string;
  notes?: string;
}

export interface MedicationScheduleItem {
  id: string;
  patientId: string;
  medicineName: string;
  dosage: string;
  timing: "before_food" | "after_food" | "with_food" | "anytime";
  slot: "subah" | "dopehar" | "shaam" | "raat";
  taken: boolean;
  takenAt?: string;
  instructionsUrdu: string;
  instructionsRoman: string;
  instructionsEnglish: string;
  date: string;
}

export interface ExtractedMedicine {
  id: string;
  name: string;
  genericSalt?: string;
  strength: string;
  dosage?: string;
  frequency: string;
  duration: string;
  route?: string;
  foodTiming: "before_food" | "after_food" | "with_food" | "anytime";
  slots: ("subah" | "dopehar" | "shaam" | "raat")[];
  missingFields?: string[];
  needsManualVerification?: boolean;
  confidence: number;
  confidenceLevel?: ConfidenceLevel;
  requiresPharmacistReview?: boolean;
  instructions: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

export type LabPanelName =
  | "CBC"
  | "HbA1c"
  | "FBS_RBS"
  | "Lipid_Profile"
  | "LFT"
  | "RFT"
  | "Thyroid"
  | "Vitamin_D"
  | "Vitamin_B12"
  | "Electrolytes"
  | "Other";

export interface LabBiomarker {
  name: string;
  panel?: LabPanelName | string;
  value: number | string;
  unit: string;
  referenceRange?: string;
  normalMin?: number;
  normalMax?: number;
  status: "Normal" | "High" | "Low" | "Critical";
  confidence?: number;
  confidenceLevel?: ConfidenceLevel;
  requiresPharmacistReview?: boolean;
  interpretation: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

export interface DrugInteraction {
  severity: "HIGH" | "MEDIUM" | "LOW";
  category?: "interaction" | "allergy" | "duplicate_therapy" | "precaution" | "dosage_ceiling";
  ruleId?: string;
  drugsInvolved: string[];
  clinicalReason: string;
  mechanism?: string;
  whyThisAlert?: string;
  evidenceSource?: string;
  recommendedAction?: string;
  recommendation: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

export interface PakistaniGenericAlternative {
  prescribedBrand: string;
  activeMolecule: string;
  pakistaniGeneric: string;
  originPricePKR: number;
  genericPricePKR: number;
  monthlySavingsPKR: number;
  drapApprovedNotes: string;
}

export interface RedFlagAlert {
  level: "EMERGENCY" | "WARNING" | "ADVISORY";
  title: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
  details: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
  actionRequired: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
}

export interface TelemetryInfo {
  modelUsed: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUSD: number;
  estimatedCostPKR: number;
  totalDurationMs: number;
  stepsCompleted: number;
  totalSteps: number;
  isCachedFallback?: boolean;
  fallbackNotice?: string;
}

export interface DocumentAnalysisResult {
  id: string;
  patientId: string;
  documentType: "prescription" | "lab_report";
  doctorOrLabInfo: {
    doctorName?: string;
    clinicOrLabName?: string;
    specialty?: string;
    date?: string;
    city?: string;
  };
  medicines?: ExtractedMedicine[];
  biomarkers?: LabBiomarker[];
  interactions?: DrugInteraction[];
  generics?: PakistaniGenericAlternative[];
  redFlags?: RedFlagAlert[];
  doctorQuestions: {
    en: string[];
    roman_urdu: string[];
    urdu: string[];
  };
  summary: {
    en: string;
    roman_urdu: string;
    urdu: string;
  };
  totalMonthlySavingsPKR?: number;
  rawAnalysisTimestamp: string;
  thumbnailBase64?: string;
  telemetry?: TelemetryInfo;
  prescriptionVersion?: string;
  prescriptionDiff?: PrescriptionDiffItem[];
  validation?: ExtractionValidationSummary;
  pharmacistReview?: PharmacistReviewMeta;
  auditTrail?: ClinicalAuditLogEntry[];
}

export interface AgentStepTrace {
  id: string;
  agentName: string;
  toolName: string;
  status: "queued" | "running" | "done" | "error";
  durationMs: number;
  details: string;
  modelUsed?: string;
  tokenUsage?: {
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  payload?: Record<string, unknown>;
  output?: Record<string, unknown>;
}

export interface ChatActionExecuted {
  toolName: string;
  summary: string;
  data?: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  language: Language;
  timestamp: string;
  agentTraces?: AgentStepTrace[];
  actionExecuted?: ChatActionExecuted;
  isCachedFallback?: boolean;
  fallbackNotice?: string;
}

export interface AppDatabase {
  patients: PatientProfile[];
  records: DocumentAnalysisResult[];
  schedules: MedicationScheduleItem[];
  chatHistory: Record<string, ChatMessage[]>;
  auditLogs?: ClinicalAuditLogEntry[];
}
