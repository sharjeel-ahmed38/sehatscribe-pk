import { ConfidenceLevel, Language, RedFlagAlert, UserRole } from "./types";

export interface UiTranslations {
  cds: {
    disclaimerBadge: string;
    pendingPharmacistLock: string;
    requiresReviewFlag: string;
    auditTrailTitle: string;
    clinicalNotePlaceholder: string;
    signOffNotePlaceholder: string;
    noRecordAuditEntries: string;
    confidenceLevelLabels: Record<ConfidenceLevel, string>;
  };
  common: {
    caregiver: string;
    pharmacist: string;
    patient: string;
    listen: string;
    stop: string;
    dismiss: string;
    cancel: string;
    add: string;
    noneRecorded: string;
    loading: string;
    exportReport: string;
  };
  severity: {
    highRisk: string;
    mediumRisk: string;
    lowRisk: string;
    emergency: string;
    warning: string;
    advisory: string;
  };
  header: {
    workspaceTab: string;
    patientsTab: string;
    scheduleTab: string;
    queueTab: string;
    analyticsTab: string;
    historyTab: string;
    impactTab: string;
    mobileWorkspace: string;
    mobilePatients: string;
    mobileSchedule: string;
    mobileQueue: string;
    mobileAnalytics: string;
    mobileHistory: string;
    display: string;
    displayTitle: string;
    patientProfile: string;
    clinicalRole: string;
    darkMode: string;
    highContrast: string;
    elderlyText: string;
    readingScript: string;
    recordsAndArch: string;
    disclaimerPrefix: string;
    disclaimerText: string;
    recordsAndHistoryBtn: string;
    impactAndArchBtn: string;
    impactShort: string;
  };
  caregiverBanner: {
    badge: string;
    headingSuffix: string;
    subtitle: (adherence: number) => string;
    whatsappShare: string;
    whatsappCopied: string;
    downloadReport: string;
    openSchedule: string;
    pendingTitle: (count: number) => string;
    allDosesDone: string;
    redFlagsTitle: (count: number) => string;
    noEmergencyAlerts: string;
    allergiesTitle: string;
    adherenceSummary: (adherence: number) => string;
    allergiesLabel: string;
  };
  schedule: {
    badge: string;
    title: (patientShortName: string) => string;
    subtitle: (patientShortName: string) => string;
    whatsappShare: string;
    whatsappCopied: string;
    printChart: string;
    adherenceProgress: (taken: number, total: number) => string;
    doseSingular: string;
    dosePlural: string;
    noMedsSlot: (slotLabel: string) => string;
    beforeFood: string;
    afterFood: string;
    takenBadge: string;
    pendingBadge: string;
    slots: {
      subah: { name: string; time: string };
      dopehar: { name: string; time: string };
      shaam: { name: string; time: string };
      raat: { name: string; time: string };
    };
  };
  upload: {
    title: string;
    subtitle: (patientShortName: string) => string;
    badge: string;
    dropTitle: string;
    dropSubtitle: string;
    chooseFile: string;
    camera: string;
    sample1Tag: string;
    sample1Title: string;
    sample1Desc: string;
    sample2Tag: string;
    sample2Title: string;
    sample2Desc: string;
  };
  workspace: {
    allergiesBadge: (patientShortName: string) => string;
    allergyPlaceholder: string;
    scannedDocBadge: string;
    analyzing: string;
    runningChecks: string;
    analysisInterrupted: string;
    analysisReady: string;
    analysisErrorTitle: string;
    retryAnalysis: string;
    reviewingTitle: string;
    reviewingSubtitle: (patientShortName: string) => string;
    emptyTitle: string;
    emptyDesc: string;
    pillAllergyGuard: string;
    pillVersionDiff: string;
    pillPharmacistQueue: string;
  };
  trace: {
    title: string;
    stepsLabel: (done: number, total: number) => string;
    hide: string;
    inspect: string;
    cachedNotice: string;
  };
  results: {
    highRiskBadge: string;
    needsReviewBadge: string;
    safeBadge: string;
    verifiedBadge: string;
    verdictHighRiskTitle: string;
    verdictHighRiskSub: (count: number, patientShortName: string) => string;
    verdictEmergencySub: (count: number) => string;
    verdictCautionTitle: string;
    verdictCautionUncertainSub: (count: number) => string;
    verdictCautionMildSub: string;
    verdictVerifiedTitle: string;
    verdictClearTitle: string;
    verdictClearSub: (count: number, patientShortName: string) => string;
    sendToPharmacist: string;
    viewInPharmacistQueue: string;
    confidenceSummaryTitle: string;
    overallConfidence: string;
    verifiedFields: (count: number) => string;
    uncertainFields: (count: number) => string;
    validationPassed: string;
    validationNeedsReview: (count: number) => string;
    verificationCompleted: string;
    verificationPending: string;
    exportHtml: string;
    exportTxt: string;
    evidenceReasoning: string;
    verifyEditMedicine: string;
    listenLabel: string;
    beforeFood: string;
    afterFood: string;
    instructionsLabel: string;
  };
  queue: {
    title: string;
    subtitle: string;
    pendingBadge: (count: number) => string;
    verifiedBadge: (count: number) => string;
    clarificationBadge: (count: number) => string;
    filterAll: string;
    roleNoticePrefix: string;
    roleNoticeSuffix: string;
    switchToPharmacist: string;
    emptyQueue: string;
    pendingStatus: string;
    verifiedStatus: string;
    clarificationStatus: string;
    alertsCount: (count: number) => string;
    approveSignOff: string;
    signing: string;
    requestClarification: string;
    sendingClarification: string;
    clarificationNoteLabel: string;
    clarificationPlaceholder: string;
    clarificationRequiredError: string;
    clarificationSentBanner: string;
    verifyEdit: string;
    medicinePlaceholder: string;
    strengthPlaceholder: string;
    saveRecheck: string;
    saving: string;
    signedOffBy: string;
    auditLogTitle: string;
    auditEntries: (count: number) => string;
    noAuditLogs: string;
    signOffTag: string;
    medicineEditTag: string;
    clarificationTag: string;
    aiExtractedTag: string;
  };
  chat: {
    title: string;
    subtitle: string;
    toolBadge: string;
    loadingHistory: string;
    actionLabel: string;
    audioReadout: string;
    listenSuniye: string;
    thinking: string;
    quickLabel: string;
    inputPlaceholder: string;
    welcomeContent: string;
  };
  pakMed: {
    referenceBanner: string;
    activeSalt: string;
    therapeuticClass: string;
    dailyCeiling: string;
    localAlternatives: string;
    referenceBrandNote: (pkr: number) => string;
  };
  diff: {
    compareVersionsBtn: (count: number) => string;
    hideCompareBtn: string;
    title: string;
    subtitle: string;
    baseVersion: string;
    targetVersion: string;
    added: string;
    removed: string;
    modified: string;
    unchanged: string;
    sameSaltBrandSwitch: string;
    baselineLabel: string;
    newLabel: string;
    crossVisitLabContext: string;
    noLabContext: string;
    noDiffMeds: string;
    versionsAvailable: (count: number) => string;
  };
  patients: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    registerBtn: string;
    cancelRegister: string;
    duplicateWarning: string;
    activeProfileBadge: string;
    setActiveBtn: string;
    editProfileBtn: string;
    saveProfileBtn: string;
    saving: string;
    fullNameLabel: string;
    ageLabel: string;
    genderLabel: string;
    relationshipLabel: string;
    pregnancyLabel: string;
    renalFlag: string;
    hepaticFlag: string;
    conditionsLabel: string;
    allergiesLabel: string;
    emergencyNameLabel: string;
    emergencyPhoneLabel: string;
    emergencyRelLabel: string;
    activeMedsTitle: string;
    timelineTitle: string;
    noTimelineRecords: string;
    conditionsCardTitle: string;
    allergiesCardTitle: string;
    emergencyCardTitle: string;
    pregnantBadge: string;
    renalBadge: string;
    hepaticBadge: string;
    pregnancyPrecautionsBadge: string;
    renalWatchBadge: string;
    ageSummary: (age: number) => string;
    medCountBadge: (count: number) => string;
    allergyCountBadge: (count: number) => string;
    genderOptions: {
      female: string;
      male: string;
      other: string;
    };
    pregnancyOptions: {
      none: string;
      pregnant: string;
      lactating: string;
      not_applicable: string;
    };
  };
  labs: {
    trendsTitle: string;
    trendsSubtitle: string;
    labRefLabel: string;
    labVaryDisclaimer: string;
    historicalVsLatest: string;
    noTrendData: string;
    latestValueLabel: string;
    changeFromPrior: string;
    dateTooltipPrefix: string;
  };
  history: {
    badge: string;
    subtitle: string;
    recordCount: (count: number) => string;
    snapshotTitle: string;
    previousRxLabel: string;
    currentRxLabel: string;
    noRecords: string;
    prescriptionLabel: string;
    labReportLabel: string;
    selectPrompt: string;
    noMeds: string;
  };
  analytics: {
    title: string;
    subtitle: string;
    exportCsvBtn: string;
    exportCsvSuccess: string;
    kpiPatients: string;
    kpiPrescriptions: string;
    kpiLabs: string;
    kpiInteractions: string;
    kpiAllergies: string;
    kpiReviews: string;
    chartAlertsTitle: string;
    chartAlertsSubtitle: string;
    chartPipelineTitle: string;
    chartPipelineSubtitle: string;
    interactionsLabel: string;
    allergiesLabel: string;
    duplicatesLabel: string;
    dosePrecautionLabel: string;
    pendingLabel: string;
    approvedLabel: string;
    clarificationLabel: string;
    loadingAnalytics: string;
  };
}

const EN_TRANSLATIONS: UiTranslations = {
  cds: {
    disclaimerBadge:
      "CDS Observation Only — Not a medical diagnosis; no autonomous prescription edits.",
    pendingPharmacistLock: "Pending Pharmacist Verification",
    requiresReviewFlag: "Pharmacist Review Required",
    auditTrailTitle: "Clinical Verification Audit Log",
    clinicalNotePlaceholder: "Clinical note (e.g. Verified strength against patient history)",
    signOffNotePlaceholder: "Optional sign-off note for clinical audit trail...",
    noRecordAuditEntries: "No verification edits or sign-offs logged on this record yet.",
    confidenceLevelLabels: {
      high: "High",
      medium: "Medium",
      low: "Low",
    },
  },
  common: {
    caregiver: "Caregiver",
    pharmacist: "Pharmacist",
    patient: "Patient",
    listen: "Listen",
    stop: "Stop",
    dismiss: "Dismiss",
    cancel: "Cancel",
    add: "Add",
    noneRecorded: "None recorded",
    loading: "Loading...",
    exportReport: "Export Clinical Report",
  },
  severity: {
    highRisk: "HIGH RISK",
    mediumRisk: "CAUTION",
    lowRisk: "LOW",
    emergency: "EMERGENCY",
    warning: "WARNING",
    advisory: "ADVISORY",
  },
  header: {
    workspaceTab: "Workspace",
    patientsTab: "Patients",
    scheduleTab: "Schedule",
    queueTab: "Pharmacist Queue",
    analyticsTab: "Analytics",
    historyTab: "Records & History",
    impactTab: "Impact & Architecture",
    mobileWorkspace: "Workspace",
    mobilePatients: "Patients",
    mobileSchedule: "Schedule",
    mobileQueue: "Queue",
    mobileAnalytics: "Analytics",
    mobileHistory: "History",
    display: "Display",
    displayTitle: "Display & Accessibility",
    patientProfile: "Patient Profile",
    clinicalRole: "Clinical Role",
    darkMode: "Dark Mode",
    highContrast: "High Contrast",
    elderlyText: "Elderly Large Text",
    readingScript: "Reading Script",
    recordsAndArch: "Clinical Records & Architecture",
    disclaimerPrefix: "Medical Disclaimer:",
    disclaimerText:
      "Assistive AI scribe — always confirm prescription changes with a licensed physician or pharmacist.",
    recordsAndHistoryBtn: "Records & History",
    impactAndArchBtn: "Impact & Architecture",
    impactShort: "Impact",
  },
  caregiverBanner: {
    badge: "Caregiver Family Command View",
    headingSuffix: "Adherence & Emergency Monitoring",
    subtitle: (adherence) =>
      `Live family adherence (${adherence}%), missed/pending dose alerts & 1-click WhatsApp care plan export.`,
    whatsappShare: "1-Click WhatsApp Care Plan",
    whatsappCopied: "Care Plan Copied!",
    downloadReport: "Download Clinical Report",
    openSchedule: "Open Pill Schedule",
    pendingTitle: (count) => `Pending / Missed-Dose Alerts (${count})`,
    allDosesDone: "All today's doses completed!",
    redFlagsTitle: (count) => `Emergency Red-Flag Summary (${count})`,
    noEmergencyAlerts: "No emergency alerts active.",
    allergiesTitle: "Documented Allergies & Adherence",
    adherenceSummary: (adherence) => `${adherence}% Adherence`,
    allergiesLabel: "Allergies:",
  },
  schedule: {
    badge: "Daily Timeline • Pakistan Standard Time",
    title: (name) => `${name}'s Daily Medication Schedule`,
    subtitle: (name) =>
      `Check off each dose after taking it to keep ${name}'s adherence tracker up to date.`,
    whatsappShare: "WhatsApp Share",
    whatsappCopied: "Copied for WhatsApp!",
    printChart: "Print Chart",
    adherenceProgress: (taken, total) =>
      `Today's Adherence (${taken} of ${total} doses completed)`,
    doseSingular: "Dose",
    dosePlural: "Doses",
    noMedsSlot: (slot) => `No medicines scheduled for ${slot}.`,
    beforeFood: "Before Food",
    afterFood: "After Food",
    takenBadge: "Taken ✓",
    pendingBadge: "Pending",
    slots: {
      subah: { name: "Morning", time: "8:00 AM – 10:00 AM" },
      dopehar: { name: "Afternoon", time: "1:00 PM – 2:30 PM" },
      shaam: { name: "Evening", time: "5:00 PM – 6:30 PM" },
      raat: { name: "Night", time: "8:30 PM – 10:00 PM" },
    },
  },
  upload: {
    title: "Scan Prescription or Lab Report",
    subtitle: (name) =>
      `Upload a document or run a 1-click clinical test cross-checked against ${name}'s profile.`,
    badge: "Multimodal Safety Check",
    dropTitle: "Upload Medical Image",
    dropSubtitle:
      "Drag & drop a prescription or lab report photo (PNG, JPEG, WEBP). Large photos resize automatically.",
    chooseFile: "Choose File",
    camera: "Camera",
    sample1Tag: "Interaction Test",
    sample1Title: "Sample 1: Handwritten Rx",
    sample1Desc: "Dr. Kamran • Augmentin, Risek & Brufen (tests Loprin conflict).",
    sample2Tag: "Abnormal HbA1c",
    sample2Title: "Sample 2: Chughtai Lab",
    sample2Desc: "HbA1c 8.6%, FBS 192 mg/dL & Hemoglobin 9.6 g/dL triage.",
  },
  workspace: {
    allergiesBadge: (name) => `${name}'s Documented Allergies`,
    allergyPlaceholder: "Add allergy (e.g. NSAID, Sulfa)...",
    scannedDocBadge: "Scanned Document",
    analyzing: "Analyzing",
    runningChecks: "Running safety & generic checks...",
    analysisInterrupted: "Analysis interrupted",
    analysisReady: "Clinical analysis ready",
    analysisErrorTitle: "Clinical Analysis Error",
    retryAnalysis: "Retry Analysis",
    reviewingTitle: "Reviewing Prescription Safety...",
    reviewingSubtitle: (name) =>
      `Checking handwritten medicines, cross-referencing ${name}'s active medications & allergies, and matching DRAP generics.`,
    emptyTitle: "Calm, Verified Prescription Intelligence",
    emptyDesc:
      "Upload a prescription photo or click Sample 1 / Sample 2 above to check drug interactions, allergy conflicts, and Pakistani generic savings.",
    pillAllergyGuard: "Allergy & Interaction Guard",
    pillVersionDiff: "Prescription Version Diff",
    pillPharmacistQueue: "Pharmacist Verification Queue",
  },
  trace: {
    title: "Agent Reasoning Trace",
    stepsLabel: (done, total) => `${done}/${total} steps`,
    hide: "Hide",
    inspect: "Inspect",
    cachedNotice: "Live API Rate-Limited — Cached Sample Output",
  },
  results: {
    highRiskBadge: "High Risk",
    needsReviewBadge: "Needs Review",
    safeBadge: "Safe",
    verifiedBadge: "Verified",
    verdictHighRiskTitle: "Clinical Safety Verdict: High-Risk Alert Detected",
    verdictHighRiskSub: (count, name) =>
      `${count} interaction/allergy flag(s) detected against ${name}'s history.`,
    verdictEmergencySub: (count) =>
      `${count} emergency red-flag warning(s) require immediate clinical attention.`,
    verdictCautionTitle: "Clinical Safety Verdict: Caution — Review Recommended",
    verdictCautionUncertainSub: (count) =>
      `${count} uncertain field(s) (<85% confidence) need verification.`,
    verdictCautionMildSub: "Mild clinical caution noted; verify instructions with a pharmacist.",
    verdictVerifiedTitle: "Clinical Safety Verdict: Pharmacist Verified & Clear",
    verdictClearTitle: "Clinical Safety Verdict: Clear — No Conflicts Detected",
    verdictClearSub: (count, name) =>
      `All ${count} extracted item(s) checked against ${name}'s profile.`,
    sendToPharmacist: "Send to Pharmacist",
    viewInPharmacistQueue: "View in Pharmacist Queue",
    confidenceSummaryTitle: "Extraction Confidence Summary",
    overallConfidence: "Overall Extraction Confidence",
    verifiedFields: (count) => `Verified Fields: ${count}`,
    uncertainFields: (count) => `Uncertain (<85%): ${count}`,
    validationPassed: "Validation Passed",
    validationNeedsReview: (count) => `Needs Review (${count})`,
    verificationCompleted: "Verification Completed",
    verificationPending: "Verification Pending",
    exportHtml: "Export .HTML",
    exportTxt: "Export .TXT",
    evidenceReasoning: "Evidence-Based Reasoning",
    verifyEditMedicine: "Verify / Edit Medicine",
    listenLabel: "Listen",
    beforeFood: "Before Food",
    afterFood: "After Food",
    instructionsLabel: "Instructions",
  },
  queue: {
    title: "Pharmacist Clinical Review Inbox",
    subtitle:
      "Inspect low-confidence handwriting (<85%) and safety flags before final sign-off.",
    pendingBadge: (count) => `Pending Review: ${count}`,
    verifiedBadge: (count) => `Approved: ${count}`,
    clarificationBadge: (count) => `Needs Clarification: ${count}`,
    filterAll: "All",
    roleNoticePrefix: "Viewing in",
    roleNoticeSuffix:
      "mode. Switch to the Pharmacist demo role to edit medicines, request clarification, or approve records.",
    switchToPharmacist: "Switch to Pharmacist Role",
    emptyQueue:
      "No prescriptions match this filter yet. Analyze a prescription in Workspace to queue it as Pending Review.",
    pendingStatus: "Pending Review",
    verifiedStatus: "Approved",
    clarificationStatus: "Needs Clarification",
    alertsCount: (count) => `${count} Alert(s)`,
    approveSignOff: "Approve & Sign Off",
    signing: "Approving...",
    requestClarification: "Needs Clarification",
    sendingClarification: "Sending...",
    clarificationNoteLabel: "Doctor Clarification Note (Required for Needs Clarification):",
    clarificationPlaceholder: "Specify missing strength, alternative drug request, or dosage query for prescribing doctor...",
    clarificationRequiredError: "Please enter a clarification note (min 5 characters) before sending back for doctor review.",
    clarificationSentBanner: "Clarification Requested — Returned for Doctor Review:",
    verifyEdit: "Verify / Edit",
    medicinePlaceholder: "Medicine Name",
    strengthPlaceholder: "Strength",
    saveRecheck: "Save & Re-Check",
    saving: "Saving...",
    signedOffBy: "Approved by",
    auditLogTitle: "Immutable Clinical Verification Audit Log",
    auditEntries: (count) => `${count} entries`,
    noAuditLogs: "No verification events logged yet.",
    signOffTag: "Approved",
    medicineEditTag: "Medicine Edit",
    clarificationTag: "Clarification",
    aiExtractedTag: "AI Queued",
  },
  chat: {
    title: "Follow-Up Clinical Assistant",
    subtitle: "Ask clinical questions or run Voice-to-Action schedule commands",
    toolBadge: "Tool-Enabled",
    loadingHistory: "Loading saved conversation history...",
    actionLabel: "Action:",
    audioReadout: "Audio Readout",
    listenSuniye: "Listen",
    thinking: "Checking patient record & clinical agent...",
    quickLabel: "Quick:",
    inputPlaceholder: "Ask question or command (e.g. Mark night dose taken)...",
    welcomeContent:
      "Hello! I am your Voice-to-Action clinical agent. Ask questions or run voice commands like 'Mark night dose taken' or 'Find cheap generic alternatives'.",
  },
  pakMed: {
    referenceBanner: "Informational Generic Salt Reference — Confirm with Pharmacist",
    activeSalt: "Active Salt",
    therapeuticClass: "Therapeutic Class",
    dailyCeiling: "Adult Ceiling",
    localAlternatives: "Pakistani Generic Options",
    referenceBrandNote: (pkr) => `Ref. brand ~PKR ${pkr}`,
  },
  diff: {
    compareVersionsBtn: (count) => `Compare Versions (${count})`,
    hideCompareBtn: "Hide Version Diff",
    title: "Side-by-Side Prescription Version Comparison",
    subtitle:
      "Track added, discontinued, dosage-modified, and salt-equivalent medicines across visits with recent lab context.",
    baseVersion: "Baseline Version (Older)",
    targetVersion: "Target Version (Newer)",
    added: "Added",
    removed: "Discontinued",
    modified: "Dosage / Freq Changed",
    unchanged: "Unchanged",
    sameSaltBrandSwitch: "Brand Changed (Same Salt)",
    baselineLabel: "Baseline",
    newLabel: "Updated",
    crossVisitLabContext: "Cross-Visit Lab Context",
    noLabContext: "No recent lab biomarkers recorded for this patient yet.",
    noDiffMeds: "No medicines recorded in the selected versions.",
    versionsAvailable: (count) => `${count} version${count === 1 ? "" : "s"} available`,
  },
  patients: {
    title: "Complete Patient Medical Profiles & Timeline",
    subtitle:
      "Manage patient demographics, chronic conditions, pregnancy/organ precautions, emergency contacts, and medical records.",
    searchPlaceholder: "Search by patient name, condition, allergy, or medicine...",
    registerBtn: "+ Register New Patient",
    cancelRegister: "Close Registration Form",
    duplicateWarning:
      "Potential duplicate profile detected: an existing patient already has this same Name and Age.",
    activeProfileBadge: "Active Patient",
    setActiveBtn: "Switch to Patient",
    editProfileBtn: "Edit Profile",
    saveProfileBtn: "Save Patient Profile",
    saving: "Saving...",
    fullNameLabel: "Full Name",
    ageLabel: "Age (Years)",
    genderLabel: "Gender",
    relationshipLabel: "Family Relationship",
    pregnancyLabel: "Pregnancy / Lactation Status",
    renalFlag: "Known Renal Impairment / CKD",
    hepaticFlag: "Known Hepatic / Liver Impairment",
    conditionsLabel: "Medical Conditions (comma-separated)",
    allergiesLabel: "Allergies (comma-separated)",
    emergencyNameLabel: "Emergency Contact Name",
    emergencyPhoneLabel: "Emergency Contact Phone",
    emergencyRelLabel: "Contact Relationship",
    activeMedsTitle: "Active Prescriptions & Medications",
    timelineTitle: "Chronological Prescription & Lab Timeline",
    noTimelineRecords: "No prescriptions or lab reports recorded for this patient yet.",
    conditionsCardTitle: "Conditions",
    allergiesCardTitle: "Allergies",
    emergencyCardTitle: "Emergency & Precautions",
    pregnantBadge: "Pregnant",
    renalBadge: "Renal Flag",
    hepaticBadge: "Hepatic Flag",
    pregnancyPrecautionsBadge: "Pregnancy Precautions Active",
    renalWatchBadge: "Renal Dosing Watch",
    ageSummary: (age) => `Age ${age}y`,
    medCountBadge: (count) => `${count} ${count === 1 ? "Med" : "Meds"}`,
    allergyCountBadge: (count) => `${count} ${count === 1 ? "Allergy" : "Allergies"}`,
    genderOptions: {
      female: "Female",
      male: "Male",
      other: "Other",
    },
    pregnancyOptions: {
      none: "Not Pregnant",
      pregnant: "Pregnant (Caution Rules Active)",
      lactating: "Lactating / Breastfeeding",
      not_applicable: "Not Applicable",
    },
  },
  labs: {
    trendsTitle: "Lab Reports Trend Chart (Previous vs. Latest)",
    trendsSubtitle:
      "Compare lab readings chronologically using the exact printed laboratory reference ranges.",
    labRefLabel: "Printed Lab Ref Range",
    labVaryDisclaimer:
      "Clinical Note: Reference intervals vary by laboratory and assay method — always interpret results against the printed range on your original lab report.",
    historicalVsLatest: "Historical vs. Latest Trend",
    noTrendData: "Upload or analyze 1+ lab report to visualize biomarker trends.",
    latestValueLabel: "Latest Reading",
    changeFromPrior: "vs. prior visit",
    dateTooltipPrefix: "Date:",
  },
  history: {
    badge: "Chronological Prescription Timeline",
    subtitle:
      "Versioned vertical timeline showing v1/v2/v3 history, dosage/frequency diffs, verification badges & full clinical reports.",
    recordCount: (count) => `${count} Record${count === 1 ? "" : "s"}`,
    snapshotTitle: "Past vs. Current Prescription Snapshot",
    previousRxLabel: "Previous Prescription / Baseline",
    currentRxLabel: "Current Latest Prescription",
    noRecords: "No medical records saved yet.",
    prescriptionLabel: "Prescription",
    labReportLabel: "Lab Report",
    selectPrompt: "Select a timeline record from the left to inspect its full clinical analysis.",
    noMeds: "No medicines recorded",
  },
  analytics: {
    title: "Clinical Safety & Verification Analytics",
    subtitle:
      "Live aggregated metrics across all patient records, deterministic safety catches, and the 3-state pharmacist verification pipeline.",
    exportCsvBtn: "Export Clinical Dataset (CSV)",
    exportCsvSuccess: "Clinical dataset exported as CSV.",
    kpiPatients: "Total Patients",
    kpiPrescriptions: "Prescriptions Analyzed",
    kpiLabs: "Lab Reports Analyzed",
    kpiInteractions: "Drug Interactions Caught",
    kpiAllergies: "Allergy Conflicts Prevented",
    kpiReviews: "Pending vs. Approved Reviews",
    chartAlertsTitle: "Safety Alerts Breakdown",
    chartAlertsSubtitle: "Deterministic catches by clinical rule category",
    chartPipelineTitle: "Verification Pipeline Status",
    chartPipelineSubtitle: "3-State prescription verification distribution",
    interactionsLabel: "Interactions",
    allergiesLabel: "Allergies",
    duplicatesLabel: "Duplicate Salts",
    dosePrecautionLabel: "Dose / Precaution",
    pendingLabel: "Pending Review",
    approvedLabel: "Approved",
    clarificationLabel: "Needs Clarification",
    loadingAnalytics: "Loading live database analytics...",
  },
};

const ROMAN_URDU_TRANSLATIONS: UiTranslations = {
  ...EN_TRANSLATIONS,
  cds: {
    ...EN_TRANSLATIONS.cds,
    disclaimerBadge:
      "Sirf Clinical Decision-Support (CDS) — Yeh hatmi tashkhees nahi aur khudkar dawai tabdeel nahi hoti.",
    requiresReviewFlag: "Pharmacist Review Zaroori",
    clinicalNotePlaceholder: "Clinical note likhein (e.g. Strength aur interaction check)",
    signOffNotePlaceholder: "Sign-off ke liye ikhtiyari clinical note...",
    noRecordAuditEntries: "Is record par abhi tak koi verification edit ya sign-off darj nahi hai.",
  },
  schedule: {
    ...EN_TRANSLATIONS.schedule,
    title: (name) => `${name} Ka Rozana Dawai Schedule`,
    subtitle: (name) =>
      `Har dawai lene ke baad checkbox dabayein taa ke ${name} ka live adherence record update rahe.`,
    slots: {
      subah: { name: "Subah (Morning)", time: "8:00 AM – 10:00 AM" },
      dopehar: { name: "Dopehar (Afternoon)", time: "1:00 PM – 2:30 PM" },
      shaam: { name: "Shaam (Evening)", time: "5:00 PM – 6:30 PM" },
      raat: { name: "Raat (Night)", time: "8:30 PM – 10:00 PM" },
    },
  },
  chat: {
    ...EN_TRANSLATIONS.chat,
    title: "Voice-to-Action & Follow-Up Agent",
    inputPlaceholder: "Sawal likhein ya command dein (e.g. Raat ki dawai taken mark kar do)...",
    welcomeContent:
      "Assalam-o-Alaikum! Main SehatScribe Voice-to-Action & follow-up agent hoon. Sawal poochiye ya command dein (maslan: 'Raat ki dawai taken mark kar do' ya 'Sasta alternative batao').",
  },
  pakMed: {
    referenceBanner: "Informational Generic Salt Reference — Pharmacist se Tasdeeq Karein",
    activeSalt: "Active Salt",
    therapeuticClass: "Therapeutic Class",
    dailyCeiling: "Adult Ceiling",
    localAlternatives: "Pakistani Mutabadil Brands",
    referenceBrandNote: (pkr) => `Asal brand ~PKR ${pkr}`,
  },
  diff: {
    compareVersionsBtn: (count) => `Versions Compare Karein (${count})`,
    hideCompareBtn: "Comparison Band Karein",
    title: "Nuskha Versions Ka Aamne-Saamne Mawazna",
    subtitle:
      "Nayi shamil, band shuda, aur khuraak ki tabdeeli wali dawaiyan lab report ke hawale ke sath dekhein.",
    baseVersion: "Purana Version (Baseline)",
    targetVersion: "Naya Version (Target)",
    added: "Nayi Shamil",
    removed: "Band Kar Di Gayi",
    modified: "Dose / Waqt Tabdeel",
    unchanged: "Barqarar (Unchanged)",
    sameSaltBrandSwitch: "Brand Tabdeel (Same Salt)",
    baselineLabel: "Purana",
    newLabel: "Naya",
    crossVisitLabContext: "Lab Report Ka Pas-e-Manzar",
    noLabContext: "Is mareez ki koi haliya lab report record nahi hui.",
    noDiffMeds: "Muntakhab versions mein koi dawai nahi mili.",
    versionsAvailable: (count) => `${count} version${count === 1 ? "" : "s"} dastiyab`,
  },
  patients: {
    ...EN_TRANSLATIONS.patients,
    title: "Mareezon Ke Mukammal Tibbi Profiles aur Timeline",
    registerBtn: "+ Naya Mareez Register Karein",
  },
  labs: {
    ...EN_TRANSLATIONS.labs,
    trendsTitle: "Lab Reports Trend Chart (Pichli vs. Nayi Report)",
    labRefLabel: "Lab Ki Di Hui Had (Ref Range)",
    labVaryDisclaimer:
      "Tibbi Note: Har laboratory ke reference ranges alag ho sakte hain — hamesha apni asal report par chhape range ke mutabiq parhein.",
  },
  analytics: {
    ...EN_TRANSLATIONS.analytics,
    title: "Clinical Safety aur Verification Analytics",
    exportCsvBtn: "Clinical Dataset Export Karein (CSV)",
  },
  history: {
    ...EN_TRANSLATIONS.history,
  },
};

const URDU_TRANSLATIONS: UiTranslations = {
  cds: {
    disclaimerBadge:
      "صرف کلینیکل معاونت (CDS) — حتمی طبی تشخیص یا خودکار نسخہ تبدیلی نہیں۔",
    pendingPharmacistLock: "فارماسسٹ تصدیق زیر التوا",
    requiresReviewFlag: "فارماسسٹ جائزہ درکار",
    auditTrailTitle: "کلینیکل تصدیقی آڈٹ لاگ",
    clinicalNotePlaceholder: "کلینیکل نوٹ (مثلاً: خوراک اور تعاملات کی جانچ مکمل)",
    signOffNotePlaceholder: "حتمی منظوری کے لیے اختیاری کلینیکل نوٹ...",
    noRecordAuditEntries: "اس نسخے پر ابھی تک کوئی تصدیقی ترمیم یا منظوری ریکارڈ نہیں ہوئی۔",
    confidenceLevelLabels: {
      high: "زیادہ اعتماد",
      medium: "درمیانہ اعتماد",
      low: "کم اعتماد",
    },
  },
  common: {
    caregiver: "نگہداشت کنندہ",
    pharmacist: "فارماسسٹ",
    patient: "مریض",
    listen: "سنیں",
    stop: "بند کریں",
    dismiss: "بند کریں",
    cancel: "منسوخ کریں",
    add: "شامل کریں",
    noneRecorded: "کوئی درج نہیں",
    loading: "لوڈ ہو رہا ہے...",
    exportReport: "کلینیکل رپورٹ محفوظ کریں",
  },
  severity: {
    highRisk: "شدید خطرہ",
    mediumRisk: "احتیاط",
    lowRisk: "کم خطرہ",
    emergency: "ہنگامی",
    warning: "انتباہ",
    advisory: "ہدایت",
  },
  header: {
    workspaceTab: "ورک اسپیس",
    patientsTab: "مریض پروفائلز",
    scheduleTab: "روزانہ شیڈول",
    queueTab: "فارماسسٹ جائزہ",
    analyticsTab: "تجزیات",
    historyTab: "طبی ریکارڈ",
    impactTab: "کارکردگی اور آرکیٹیکچر",
    mobileWorkspace: "ورک اسپیس",
    mobilePatients: "مریض",
    mobileSchedule: "شیڈول",
    mobileQueue: "جائزہ",
    mobileAnalytics: "تجزیات",
    mobileHistory: "ریکارڈ",
    display: "ڈسپلے",
    displayTitle: "ڈسپلے اور رسائی",
    patientProfile: "مریض کا پروفائل",
    clinicalRole: "طبی کردار",
    darkMode: "ڈارک موڈ",
    highContrast: "ہائی کنٹراسٹ",
    elderlyText: "بزرگوں کے لیے بڑا فونٹ",
    readingScript: "زبان کا انتخاب",
    recordsAndArch: "طبی ریکارڈ اور آرکیٹیکچر",
    disclaimerPrefix: "طبی انتباہ:",
    disclaimerText:
      "یہ اے آئی معاون نظام ہے — دوا میں کسی بھی تبدیلی سے پہلے مستند ڈاکٹر یا فارماسسٹ سے تصدیق ضرور کریں۔",
    recordsAndHistoryBtn: "ریکارڈز اور تاریخ",
    impactAndArchBtn: "کارکردگی اور آرکیٹیکچر",
    impactShort: "کارکردگی",
  },
  caregiverBanner: {
    badge: "خاندانی نگہداشت کمانڈ ویو",
    headingSuffix: "ادویات کی پابندی اور ہنگامی نگرانی",
    subtitle: (adherence) =>
      `خاندانی نگرانی: ${adherence}% پابندی، باقی خوراکوں کے انتباہات اور ایک کلک واٹس ایپ کیئر پلان۔`,
    whatsappShare: "واٹس ایپ کیئر پلان کاپی کریں",
    whatsappCopied: "کیئر پلان کاپی ہو گیا!",
    downloadReport: "کلینیکل رپورٹ ڈاؤن لوڈ کریں",
    openSchedule: "دواؤں کا شیڈول کھولیں",
    pendingTitle: (count) => `باقی / رہ جانے والی خوراکیں (${count})`,
    allDosesDone: "آج کی تمام خوراکیں مکمل ہو چکی ہیں!",
    redFlagsTitle: (count) => `ہنگامی خطرے کے انتباہات (${count})`,
    noEmergencyAlerts: "اس وقت کوئی ہنگامی انتباہ موجود نہیں۔",
    allergiesTitle: "درج شدہ الرجی اور پابندی",
    adherenceSummary: (adherence) => `${adherence}% پابندی`,
    allergiesLabel: "الرجی:",
  },
  schedule: {
    badge: "روزانہ ٹائم لائن • پاکستان معیاری وقت",
    title: (name) => `${name} کا روزانہ ادویاتی شیڈول`,
    subtitle: (name) =>
      `ہر خوراک لینے کے بعد نشان لگائیں تاکہ ${name} کا روزانہ ریکارڈ اپ ڈیٹ رہے۔`,
    whatsappShare: "واٹس ایپ شیئر",
    whatsappCopied: "واٹس ایپ کے لیے کاپی ہو گیا!",
    printChart: "چارٹ پرنٹ کریں",
    adherenceProgress: (taken, total) =>
      `آج کی پابندی (${total} میں سے ${taken} خوراکیں مکمل)`,
    doseSingular: "خوراک",
    dosePlural: "خوراکیں",
    noMedsSlot: (slot) => `${slot} کے وقت کوئی دوا مقرر نہیں ہے۔`,
    beforeFood: "خالی پیٹ",
    afterFood: "کھانے کے بعد",
    takenBadge: "لے لی گئی ✓",
    pendingBadge: "باقی ہے",
    slots: {
      subah: { name: "صبح (ناشتہ)", time: "8:00 AM – 10:00 AM" },
      dopehar: { name: "دوپہر (کھانا)", time: "1:00 PM – 2:30 PM" },
      shaam: { name: "شام (عصر)", time: "5:00 PM – 6:30 PM" },
      raat: { name: "رات (سونے سے قبل)", time: "8:30 PM – 10:00 PM" },
    },
  },
  upload: {
    title: "نسخہ یا لیب رپورٹ اسکین کریں",
    subtitle: (name) =>
      `تصویر اپ لوڈ کریں یا ${name} کے ریکارڈ کے ساتھ ایک کلک کلینیکل ٹیسٹ چلائیں۔`,
    badge: "ملٹی موڈل حفاظتی جانچ",
    dropTitle: "طبی تصویر اپ لوڈ کریں",
    dropSubtitle:
      "نسخے یا لیب رپورٹ کی تصویر یہاں ڈالیں (PNG, JPEG, WEBP)۔ بڑی تصاویر خودکار چھوٹی ہو جائیں گی۔",
    chooseFile: "فائل منتخب کریں",
    camera: "کیمرہ",
    sample1Tag: "تعامل ٹیسٹ",
    sample1Title: "نمونہ 1: ہاتھ سے لکھا نسخہ",
    sample1Desc: "ڈاکٹر کامران • آگمینٹن، رائزک اور بروفین (لوپرین تعامل کی جانچ)۔",
    sample2Tag: "غیر معمولی HbA1c",
    sample2Title: "نمونہ 2: چغتائی لیب رپورٹ",
    sample2Desc: "HbA1c 8.6%، شوگر 192 mg/dL اور ہیموگلوبن 9.6 g/dL کا تجزیہ۔",
  },
  workspace: {
    allergiesBadge: (name) => `${name} کی درج شدہ الرجی`,
    allergyPlaceholder: "نئی الرجی شامل کریں (مثلاً NSAID، Sulfa)...",
    scannedDocBadge: "اسکین شدہ دستاویز",
    analyzing: "تجزیہ جاری ہے",
    runningChecks: "حفاظتی جانچ اور متبادل ادویات تلاش کی جا رہی ہیں...",
    analysisInterrupted: "تجزیہ منقطع ہو گیا",
    analysisReady: "طبی تجزیہ تیار ہے",
    analysisErrorTitle: "طبی تجزیے میں خرابی",
    retryAnalysis: "دوبارہ کوشش کریں",
    reviewingTitle: "نسخے کی حفاظتی جانچ جاری ہے...",
    reviewingSubtitle: (name) =>
      `ہاتھ سے لکھی ادویات کی شناخت، ${name} کی موجودہ ادویات و الرجی سے موازنہ اور مقامی متبادل کی تلاش جاری ہے۔`,
    emptyTitle: "مستند اور آسان طبی نسخہ فہمی",
    emptyDesc:
      "اوپر موجود نمونہ 1 یا نمونہ 2 پر کلک کریں یا نسخے کی تصویر اپ لوڈ کریں تاکہ ادویاتی تعامل، الرجی اور پاکستانی متبادل ادویات کی جانچ ہو سکے۔",
    pillAllergyGuard: "الرجی اور تعامل سے تحفظ",
    pillVersionDiff: "نسخے کی تبدیلیوں کا موازنہ",
    pillPharmacistQueue: "فارماسسٹ تصدیقی قطار",
  },
  trace: {
    title: "ایجنٹ تجزیاتی مراحل",
    stepsLabel: (done, total) => `${done}/${total} مراحل`,
    hide: "چھپائیں",
    inspect: "مراحل دیکھیں",
    cachedNotice: "لائیو اے پی آئی کی حد مکمل — محفوظ شدہ نمونہ نتیجہ دکھایا جا رہا ہے",
  },
  results: {
    highRiskBadge: "شدید خطرہ",
    needsReviewBadge: "جائزہ درکار",
    safeBadge: "محفوظ",
    verifiedBadge: "تصدیق شدہ",
    verdictHighRiskTitle: "طبی حفاظتی فیصلہ: شدید ادویاتی خطرہ یا الرجی تعامل",
    verdictHighRiskSub: (count, name) =>
      `${name} کے طبی ریکارڈ کے ساتھ ${count} ادویاتی یا الرجی انتباہات پائے گئے ہیں۔`,
    verdictEmergencySub: (count) =>
      `${count} ہنگامی علامات کے لیے فوری ڈاکٹر سے رجوع ضروری ہے۔`,
    verdictCautionTitle: "طبی حفاظتی فیصلہ: احتیاط — نظرِ ثانی ضروری ہے",
    verdictCautionUncertainSub: (count) =>
      `تحریر میں ${count} غیر یقینی اندراجات (<85% اعتماد) کی تصدیق درکار ہے۔`,
    verdictCautionMildSub: "معمولی احتیاط درکار ہے؛ استعمال سے قبل فارماسسٹ سے تصدیق کریں۔",
    verdictVerifiedTitle: "طبی حفاظتی فیصلہ: فارماسسٹ سے تصدیق شدہ اور محفوظ",
    verdictClearTitle: "طبی حفاظتی فیصلہ: محفوظ — کوئی تعامل نہیں ملا",
    verdictClearSub: (count, name) =>
      `تمام ${count} نکات ${name} کے طبی ریکارڈ کے مطابق چیک کر لیے گئے ہیں۔`,
    sendToPharmacist: "فارماسسٹ کو بھیجیں",
    viewInPharmacistQueue: "فارماسسٹ قطار دیکھیں",
    confidenceSummaryTitle: "تحریری شناخت کا اعتماد",
    overallConfidence: "مجموعی تحریری اعتماد",
    verifiedFields: (count) => `تصدیق شدہ اندراجات: ${count}`,
    uncertainFields: (count) => `غیر یقینی (<85%): ${count}`,
    validationPassed: "تصدیق مکمل",
    validationNeedsReview: (count) => `جائزہ درکار (${count})`,
    verificationCompleted: "تصدیق مکمل",
    verificationPending: "تصدیق زیر التوا",
    exportHtml: ".HTML محفوظ کریں",
    exportTxt: ".TXT محفوظ کریں",
    evidenceReasoning: "طبی ثبوت اور وجہ",
    verifyEditMedicine: "دوا کی تصحیح / تصدیق",
    listenLabel: "سنیں",
    beforeFood: "خالی پیٹ",
    afterFood: "کھانے کے بعد",
    instructionsLabel: "ہدایات",
  },
  queue: {
    title: "فارماسسٹ کلینیکل جائزہ ان باکس",
    subtitle:
      "حتمی منظوری سے قبل کم اعتماد والی تحریر (<85%) اور حفاظتی انتباہات کا جائزہ لیں۔",
    pendingBadge: (count) => `جائزہ زیر التوا: ${count}`,
    verifiedBadge: (count) => `منظور شدہ: ${count}`,
    clarificationBadge: (count) => `وضاحت درکار: ${count}`,
    filterAll: "تمام",
    roleNoticePrefix: "آپ اس وقت",
    roleNoticeSuffix:
      "موڈ میں ہیں۔ ادویات میں ترمیم، وضاحت طلبی یا منظوری کے لیے فارماسسٹ کردار منتخب کریں۔",
    switchToPharmacist: "فارماسسٹ کردار منتخب کریں",
    emptyQueue:
      "اس فلٹر میں کوئی نسخہ موجود نہیں ہے۔ ورک اسپیس میں نیا نسخہ اسکین کریں۔",
    pendingStatus: "جائزہ زیر التوا",
    verifiedStatus: "منظور شدہ",
    clarificationStatus: "وضاحت درکار",
    alertsCount: (count) => `${count} انتباہ`,
    approveSignOff: "منظور اور دستخط کریں",
    signing: "منظوری جاری ہے...",
    requestClarification: "وضاحت درکار ہے",
    sendingClarification: "بھیجا جا رہا ہے...",
    clarificationNoteLabel: "ڈاکٹر کے لیے وضاحتی نوٹ (لازمی):",
    clarificationPlaceholder: "معالج کے لیے خوراک، مقدار یا متبادل دوا کے بارے میں سوال لکھیں...",
    clarificationRequiredError: "ڈاکٹر کو واپس بھیجنے سے پہلے وضاحتی نوٹ (کم از کم 5 حروف) درج کریں۔",
    clarificationSentBanner: "وضاحت طلب کر لی گئی — ڈاکٹر کے جائزے کے لیے واپس ارسال:",
    verifyEdit: "تصحیح / تصدیق",
    medicinePlaceholder: "دوا کا نام",
    strengthPlaceholder: "مقدار (mg)",
    saveRecheck: "محفوظ کریں اور دوبارہ جانچیں",
    saving: "محفوظ ہو رہا ہے...",
    signedOffBy: "منظور شدہ از",
    auditLogTitle: "مستقل کلینیکل تصدیقی آڈٹ لاگ",
    auditEntries: (count) => `${count} اندراجات`,
    noAuditLogs: "ابھی تک کوئی تصدیقی کارروائی ریکارڈ نہیں ہوئی۔",
    signOffTag: "حتمی منظوری",
    medicineEditTag: "دوا کی تصحیح",
    clarificationTag: "وضاحت طلبی",
    aiExtractedTag: "اے آئی انٹری",
  },
  chat: {
    title: "طبی معاون اور وائس ایکشن ایجنٹ",
    subtitle: "طبی سوالات پوچھیں یا آواز سے شیڈول کمانڈ چلائیں",
    toolBadge: "ٹول فعال",
    loadingHistory: "محفوظ گفتگو لوڈ ہو رہی ہے...",
    actionLabel: "کارروائی:",
    audioReadout: "آواز میں سنیں",
    listenSuniye: "سنیں",
    thinking: "مریض کا ریکارڈ اور کلینیکل ایجنٹ چیک کیا جا رہا ہے...",
    quickLabel: "فوری سوالات:",
    inputPlaceholder: "سوال یا وائس کمانڈ لکھیں (مثلاً: رات کی دوا لے لی)...",
    welcomeContent:
      "السلام علیکم! میں صحت سکرائب کا کونسلنگ اور ایکشن ایجنٹ ہوں۔ آپ سوال پوچھ سکتے ہیں یا آواز سے کمانڈ دے سکتے ہیں (مثلاً: رات کی دوا لے لی ہے)۔",
  },
  pakMed: {
    referenceBanner: "معلوماتی جینرک سالٹ حوالہ — فارماسسٹ سے تصدیق ضرور کریں",
    activeSalt: "بنیادی سالٹ",
    therapeuticClass: "ادویاتی گروپ",
    dailyCeiling: "بالغ یومیہ حد",
    localAlternatives: "پاکستانی متبادل ادویات",
    referenceBrandNote: (pkr) => `اصل برانڈ تقریباً PKR ${pkr}`,
  },
  diff: {
    compareVersionsBtn: (count) => `نسخوں کا موازنہ (${count})`,
    hideCompareBtn: "موازنہ بند کریں",
    title: "نسخوں کے مختلف ورژنز کا آمنے سامنے موازنہ",
    subtitle:
      "نئی شامل شدہ، بند کی گئی، اور خوراک یا وقت میں تبدیل شدہ ادویات لیب رپورٹس کے سیاق و سباق کے ساتھ دیکھیں۔",
    baseVersion: "بنیادی ورژن (پرانا)",
    targetVersion: "مطلوبہ ورژن (نیا)",
    added: "نئی شامل",
    removed: "بند کر دی گئی",
    modified: "خوراک / وقت تبدیل",
    unchanged: "برقرار",
    sameSaltBrandSwitch: "برانڈ تبدیل (یکساں سالٹ)",
    baselineLabel: "پرانا",
    newLabel: "نیا",
    crossVisitLabContext: "مختلف وزٹس کی لیب رپورٹس کا حوالہ",
    noLabContext: "اس مریض کی کوئی حالیہ لیب رپورٹ ریکارڈ میں موجود نہیں۔",
    noDiffMeds: "منتخب کردہ ورژنز میں کوئی دوا درج نہیں ہے۔",
    versionsAvailable: (count) => `${count} ورژنز دستیاب ہیں`,
  },
  patients: {
    title: "مریضوں کے مکمل طبی پروفائلز اور ریکارڈ ٹائم لائن",
    subtitle:
      "مریض کی عمر، امراض، حمل یا گردے/جگر کی کیفیت، ہنگامی رابطہ اور نسخوں و لیب رپورٹس کی مکمل تاریخ محفوظ کریں۔",
    searchPlaceholder: "مریض کا نام، مرض، الرجی یا دوا تلاش کریں...",
    registerBtn: "+ نیا مریض رجسٹر کریں",
    cancelRegister: "فارم بند کریں",
    duplicateWarning:
      "ممکنہ دوہرا پروفائل: اسی نام اور عمر کا مریض پہلے سے ریکارڈ میں موجود ہے۔",
    activeProfileBadge: "منتخب مریض",
    setActiveBtn: "مریض منتخب کریں",
    editProfileBtn: "پروفائل ترمیم",
    saveProfileBtn: "پروفائل محفوظ کریں",
    saving: "محفوظ ہو رہا ہے...",
    fullNameLabel: "مکمل نام",
    ageLabel: "عمر (سال)",
    genderLabel: "جنس",
    relationshipLabel: "رشتہ",
    pregnancyLabel: "حمل یا رضاعت کی صورتحال",
    renalFlag: "گردوں کی کمزوری (گردوں کی احتیاط)",
    hepaticFlag: "جگر کی بیماری (جگر کی احتیاط)",
    conditionsLabel: "طبی امراض (کوما سے الگ کریں)",
    allergiesLabel: "الرجی (کوما سے الگ کریں)",
    emergencyNameLabel: "ہنگامی رابطہ شخص کا نام",
    emergencyPhoneLabel: "ہنگامی فون نمبر",
    emergencyRelLabel: "رابطے کا رشتہ",
    activeMedsTitle: "موجودہ فعال ادویات",
    timelineTitle: "نسخوں اور لیب رپورٹس کی تاریخی ٹائم لائن",
    noTimelineRecords: "اس مریض کا کوئی نسخہ یا لیب رپورٹ ابھی تک موجود نہیں۔",
    conditionsCardTitle: "امراض / طبی کیفیت",
    allergiesCardTitle: "الرجی",
    emergencyCardTitle: "ہنگامی رابطہ اور احتیاط",
    pregnantBadge: "حاملہ",
    renalBadge: "گردوں کی احتیاط",
    hepaticBadge: "جگر کی احتیاط",
    pregnancyPrecautionsBadge: "دورانِ حمل حفاظتی اصول فعال",
    renalWatchBadge: "گردوں کی خوراک کی نگرانی",
    ageSummary: (age) => `عمر ${age} سال`,
    medCountBadge: (count) => `${count} ${count === 1 ? "دوا" : "ادویات"}`,
    allergyCountBadge: (count) => `${count} الرجی`,
    genderOptions: {
      female: "خاتون",
      male: "مرد",
      other: "دیگر",
    },
    pregnancyOptions: {
      none: "حمل نہیں",
      pregnant: "حاملہ (خصوصی حفاظتی قوانین فعال)",
      lactating: "دودھ پلانے والی ماں",
      not_applicable: "لاگو نہیں",
    },
  },
  labs: {
    trendsTitle: "لیب رپورٹس کا تقابلی گراف (سابقہ بمقابلہ جدید)",
    trendsSubtitle:
      "ہر ٹیسٹ کا تاریخی رجحان لیبارٹری کی اپنی مطبوعہ ریفرنس رینج کے مطابق دیکھیں۔",
    labRefLabel: "لیبارٹری کی دی گئی حد",
    labVaryDisclaimer:
      "طبی وضاحت: مختلف لیبارٹریز کی نارمل حدود مختلف ہو سکتی ہیں — ہمیشہ اپنی اصل رپورٹ پر لکھی حد کو ترجیح دیں۔",
    historicalVsLatest: "تاریخی اور تازہ ترین رجحان",
    noTrendData: "رجحان دیکھنے کے لیے کم از کم ایک لیب رپورٹ اپ لوڈ کریں۔",
    latestValueLabel: "تازہ ترین نتیجہ",
    changeFromPrior: "پچھلے وزٹ کے مقابلے میں",
    dateTooltipPrefix: "تاریخ:",
  },
  history: {
    badge: "نسخوں کی تاریخی ٹائم لائن",
    subtitle:
      "مریض کے تمام پرانے اور نئے نسخے، خوراک کی تبدیلیاں، تصدیقی اسٹیٹس اور مکمل کلینیکل رپورٹس۔",
    recordCount: (count) => `${count} ریکارڈز`,
    snapshotTitle: "سابقہ اور موجودہ نسخے کا تقابلی جائزہ",
    previousRxLabel: "سابقہ نسخہ / بنیادی ریکارڈ",
    currentRxLabel: "تازہ ترین موجودہ نسخہ",
    noRecords: "ابھی تک کوئی طبی ریکارڈ محفوظ نہیں ہوا۔",
    prescriptionLabel: "نسخہ",
    labReportLabel: "لیب رپورٹ",
    selectPrompt: "مکمل تفصیل دیکھنے کے لیے بائیں جانب سے کسی ریکارڈ کا انتخاب کریں۔",
    noMeds: "کوئی دوا درج نہیں",
  },
  analytics: {
    title: "کلینیکل سیفٹی اور تصدیقی تجزیات ڈیش بورڈ",
    subtitle:
      "تمام مریضوں کے ریکارڈ، ڈیٹرمینسٹک حفاظتی انتباہات اور تین مرحلہ وار فارماسسٹ تصدیق کی براہِ راست تفصیلات۔",
    exportCsvBtn: "کلینیکل ڈیٹاسیٹ محفوظ کریں (CSV)",
    exportCsvSuccess: "کلینیکل ڈیٹاسیٹ CSV فائل میں ڈاؤن لوڈ ہو گیا۔",
    kpiPatients: "کل مریض",
    kpiPrescriptions: "تجزیہ شدہ نسخے",
    kpiLabs: "تجزیہ شدہ لیب رپورٹس",
    kpiInteractions: "پکڑے گئے ادویاتی تعامل",
    kpiAllergies: "روکی گئی الرجی کی خرابیاں",
    kpiReviews: "زیر التوا بمقابلہ منظور شدہ",
    chartAlertsTitle: "حفاظتی انتباہات کی درجہ بندی",
    chartAlertsSubtitle: "ہر حفاظتی اصول کے مطابق الرٹس کی تعداد",
    chartPipelineTitle: "تصدیقی پائپ لائن کی صورتحال",
    chartPipelineSubtitle: "تین مرحلہ وار فارماسسٹ جائزے کی تقسیم",
    interactionsLabel: "ادویاتی تعامل",
    allergiesLabel: "الرجی",
    duplicatesLabel: "مکرر سالٹ",
    dosePrecautionLabel: "خوراک / احتیاط",
    pendingLabel: "جائزہ زیر التوا",
    approvedLabel: "منظور شدہ",
    clarificationLabel: "وضاحت درکار",
    loadingAnalytics: "لائیو ڈیٹابیس تجزیات لوڈ ہو رہے ہیں...",
  },
};

export function getTranslations(language: Language): UiTranslations {
  if (language === "urdu") return URDU_TRANSLATIONS;
  if (language === "roman_urdu") return ROMAN_URDU_TRANSLATIONS;
  return EN_TRANSLATIONS;
}

export function getLocalizedRole(role: UserRole, language: Language): string {
  const t = getTranslations(language);
  if (role === "pharmacist") return t.common.pharmacist;
  if (role === "caregiver") return t.common.caregiver;
  return t.common.patient;
}

export function getLocalizedRedFlagLevel(level: RedFlagAlert["level"], language: Language): string {
  const t = getTranslations(language);
  if (level === "EMERGENCY") return t.severity.emergency;
  if (level === "WARNING") return t.severity.warning;
  return t.severity.advisory;
}

export function getLocalizedSeverity(severity: "HIGH" | "MEDIUM" | "LOW", language: Language): string {
  const t = getTranslations(language);
  if (severity === "HIGH") return t.severity.highRisk;
  if (severity === "MEDIUM") return t.severity.mediumRisk;
  return t.severity.lowRisk;
}

export function getLocalizedGender(
  gender: "female" | "male" | "other",
  language: Language
): string {
  const t = getTranslations(language);
  return t.patients.genderOptions[gender] || gender;
}

const RELATIONSHIP_URDU_MAP: Record<string, string> = {
  mother: "والدہ",
  father: "والد",
  "daughter-in-law": "بہو",
  "grandson (pediatric)": "پوتا (بچوں کا مریض)",
  grandson: "پوتا",
  granddaughter: "پوتی",
  "son (primary caregiver)": "بیٹا — بنیادی نگہداشت کنندہ",
  son: "بیٹا",
  daughter: "بیٹی",
  husband: "شوہر",
  wife: "اہلیہ",
  spouse: "شریکِ حیات",
  self: "خود",
  child: "بچہ",
  "family member": "خاندان کا فرد",
  caregiver: "نگہداشت کنندہ",
};

export function getLocalizedRelationship(relationship: string, language: Language): string {
  const clean = (relationship || "").trim();
  if (!clean) return "";
  if (language !== "urdu") return clean;
  const mapped = RELATIONSHIP_URDU_MAP[clean.toLowerCase()];
  return mapped || clean;
}
