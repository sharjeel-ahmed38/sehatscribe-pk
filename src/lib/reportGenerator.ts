import {
  ClinicalAuditLogEntry,
  DocumentAnalysisResult,
  MedicationScheduleItem,
  PatientProfile
} from "./types";
import {
  CDS_DISCLAIMER_EN,
  CDS_DISCLAIMER_URDU,
  computeMedicineReviewFlags,
  isMedicineVerificationLocked
} from "./cds";

function escapeHtml(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getVerificationLabel(record: DocumentAnalysisResult): string {
  if (record.pharmacistReview?.status === "approved") {
    return `Verification Completed (${record.pharmacistReview.reviewedBy || "Verified"})`;
  }
  const hasUncertain = (record.medicines || []).some((m) => (m.confidence ?? 95) < 85);
  const hasAlerts = (record.interactions?.length || 0) > 0;
  return hasUncertain || hasAlerts ? "Verification Pending" : "Verification Completed";
}

export function buildClinicalReportHtml(
  record: DocumentAnalysisResult,
  patient?: PatientProfile | null,
  schedules: MedicationScheduleItem[] = [],
  auditLogs: ClinicalAuditLogEntry[] = []
): string {
  const verificationStatus = getVerificationLabel(record);
  const meds = record.medicines || [];
  const biomarkers = record.biomarkers || [];
  const alerts = record.interactions || [];
  const generics = record.generics || [];
  const redFlags = record.redFlags || [];
  const combinedAuditMap = new Map<string, ClinicalAuditLogEntry>();
  for (const entry of [
    ...(record.auditTrail || []),
    ...auditLogs.filter((l) => l.recordId === record.id)
  ]) {
    combinedAuditMap.set(entry.id, entry);
  }
  const recordAuditTrail = Array.from(combinedAuditMap.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const slots: ("subah" | "dopehar" | "shaam" | "raat")[] = ["subah", "dopehar", "shaam", "raat"];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SehatScribe PK — Clinical Analysis Report (${escapeHtml(record.id)})</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #f8fafc; line-height: 1.5; }
    .container { max-width: 860px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 16px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 800; color: #0f766e; }
    .meta { text-align: right; font-size: 12px; color: #475569; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .badge-ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .badge-warn { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .badge-high { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
    h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em; color: #0f766e; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-top: 24px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 13px; }
    .alert-card { background: #fff1f2; border: 1px solid #fecdd3; border-left: 4px solid #e11d48; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #475569; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { background: #fff; padding: 0; } .container { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="brand">SehatScribe PK — Clinical Analysis Report</div>
        <div style="font-size:13px;color:#475569;margin-top:4px;">
          ${escapeHtml(record.doctorOrLabInfo.clinicOrLabName || "Clinical Document")} • ${escapeHtml(record.doctorOrLabInfo.doctorName || "Attending Physician")}
        </div>
      </div>
      <div class="meta">
        <div><strong>Report ID:</strong> ${escapeHtml(record.id)}</div>
        <div><strong>Date:</strong> ${escapeHtml(record.doctorOrLabInfo.date || new Date().toISOString().split("T")[0])}</div>
        <div style="margin-top:6px;">
          <span class="badge ${verificationStatus.includes("Completed") ? "badge-ok" : "badge-warn"}">${escapeHtml(verificationStatus)}</span>
        </div>
      </div>
    </div>

    <div class="card" style="background:#f0fdfa;border-color:#99f6e4;margin-bottom:16px;">
      <div style="font-size:12px;color:#0f766e;"><strong>CDS Notice:</strong> ${escapeHtml(CDS_DISCLAIMER_EN)}</div>
      <div style="font-size:12px;color:#0f766e;margin-top:4px;" dir="rtl">${escapeHtml(CDS_DISCLAIMER_URDU)}</div>
    </div>

    <h2>1. Patient Profile &amp; Documented Allergies</h2>
    <div class="grid-2">
      <div class="card">
        <strong>Patient:</strong> ${escapeHtml(patient?.name || "Patient")} (${escapeHtml(patient?.age ?? "—")}y, ${escapeHtml(patient?.gender || "—")})<br />
        <strong>Chronic Conditions:</strong> ${escapeHtml(patient?.chronicConditions.join(", ") || "None recorded")}
      </div>
      <div class="card">
        <strong>Allergies:</strong> ${escapeHtml(patient?.allergies.join(", ") || "None recorded")}<br />
        <strong>Active DB Medications:</strong> ${escapeHtml(patient?.activeMedications.map((m) => `${m.name} (${m.dosage})`).join(", ") || "None")}
      </div>
    </div>

    <h2>2. Clinical Summary</h2>
    <div class="card">
      <p style="margin:0 0 8px;"><strong>English:</strong> ${escapeHtml(record.summary.en)}</p>
      <p style="margin:0 0 8px;"><strong>Roman Urdu:</strong> ${escapeHtml(record.summary.roman_urdu)}</p>
      <p style="margin:0;" dir="rtl"><strong>اردو:</strong> ${escapeHtml(record.summary.urdu)}</p>
    </div>

    ${
      alerts.length > 0 || redFlags.length > 0
        ? `<h2>3. Drug Interactions, Allergy Alerts &amp; Clinical Reasoning</h2>
           ${alerts
             .map(
               (a) => `<div class="alert-card">
               <div><span class="badge badge-high">${escapeHtml(a.severity)} RISK</span> <strong>${escapeHtml(a.drugsInvolved.join(" + "))}</strong></div>
               <p style="margin:6px 0;"><strong>Why this alert:</strong> ${escapeHtml(a.clinicalReason)} ${escapeHtml(a.whyThisAlert || "")}</p>
               <p style="margin:0;"><strong>Recommendation:</strong> ${escapeHtml(a.recommendation.en)}</p>
             </div>`
             )
             .join("")}
           ${redFlags
             .map(
               (f) => `<div class="alert-card">
               <div><span class="badge badge-warn">${escapeHtml(f.level)}</span> <strong>${escapeHtml(f.title.en)}</strong></div>
               <p style="margin:6px 0 0;">${escapeHtml(f.details.en)} — <em>${escapeHtml(f.actionRequired.en)}</em></p>
             </div>`
             )
             .join("")}`
        : `<h2>3. Clinical Safety Checks</h2><div class="card">No drug interactions, allergy conflicts, or duplicate therapies detected.</div>`
    }

    ${
      meds.length > 0
        ? `<h2>4. Extracted Medicines &amp; Confidence</h2>
           <table>
             <thead><tr><th>Medicine</th><th>Strength</th><th>Schedule &amp; Food</th><th>Confidence &amp; HITL Gate</th></tr></thead>
             <tbody>
               ${meds
                 .map((m) => {
                   const flags = computeMedicineReviewFlags(m, alerts);
                   const locked = isMedicineVerificationLocked(m, record);
                   return `<tr>
                   <td><strong>${escapeHtml(m.name)}</strong></td>
                   <td>${escapeHtml(m.strength)}</td>
                   <td>${escapeHtml(m.frequency)} (${escapeHtml(m.slots.join(", "))}) • ${escapeHtml(m.foodTiming)}</td>
                   <td>
                     <span class="badge ${(m.confidence ?? 95) >= 85 ? "badge-ok" : "badge-warn"}">${escapeHtml(flags.confidenceLevel.toUpperCase())} (${escapeHtml(m.confidence ?? 95)}%)</span>
                     ${locked ? `<span class="badge badge-warn" style="margin-left:4px;">Pending Pharmacist Verification</span>` : ""}
                   </td>
                 </tr>`;
                 })
                 .join("")}
             </tbody>
           </table>`
        : ""
    }

    ${
      biomarkers.length > 0
        ? `<h2>4. Laboratory Biomarkers</h2>
           <table>
             <thead><tr><th>Biomarker</th><th>Result</th><th>Reference Range</th><th>Status</th></tr></thead>
             <tbody>
               ${biomarkers
                 .map(
                   (b) => `<tr>
                   <td><strong>${escapeHtml(b.name)}</strong></td>
                   <td>${escapeHtml(b.value)} ${escapeHtml(b.unit)}</td>
                   <td>${escapeHtml(b.normalMin ?? 0)} – ${escapeHtml(b.normalMax ?? 100)} ${escapeHtml(b.unit)}</td>
                   <td><span class="badge ${b.status === "Normal" ? "badge-ok" : "badge-high"}">${escapeHtml(b.status)}</span></td>
                 </tr>`
                 )
                 .join("")}
             </tbody>
           </table>`
        : ""
    }

    ${
      generics.length > 0
        ? `<h2>5. Pakistani DRAP Generics &amp; Savings (Est. PKR ${escapeHtml(record.totalMonthlySavingsPKR || 0)}/mo)</h2>
           <table>
             <thead><tr><th>Prescribed Brand</th><th>Pakistani Generic Alternative</th><th>Brand PKR</th><th>Generic PKR</th><th>Savings/mo</th></tr></thead>
             <tbody>
               ${generics
                 .map(
                   (g) => `<tr>
                   <td>${escapeHtml(g.prescribedBrand)}</td>
                   <td><strong>${escapeHtml(g.pakistaniGeneric)}</strong></td>
                   <td>Rs. ${escapeHtml(g.originPricePKR)}</td>
                   <td>Rs. ${escapeHtml(g.genericPricePKR)}</td>
                   <td><strong>+Rs. ${escapeHtml(g.monthlySavingsPKR)}</strong></td>
                 </tr>`
                 )
                 .join("")}
             </tbody>
           </table>`
        : ""
    }

    <h2>6. Daily Medication Schedule (Subah / Dopehar / Shaam / Raat)</h2>
    <div class="grid-2">
      ${slots
        .map((slot) => {
          const items = schedules.filter((s) => s.slot === slot);
          return `<div class="card">
            <strong style="text-transform:uppercase;">${slot}</strong><br />
            ${
              items.length === 0
                ? "<span style='color:#64748b;'>No doses scheduled</span>"
                : items.map((it) => `• ${escapeHtml(it.medicineName)} (${it.taken ? "Taken" : "Pending"})`).join("<br />")
            }
          </div>`;
        })
        .join("")}
    </div>

    <h2>7. Clinical Verification Audit Log</h2>
    ${
      recordAuditTrail.length === 0
        ? `<div class="card">No verification edits or pharmacist sign-offs recorded on this document yet.</div>`
        : `<table>
             <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Change (Prev → New)</th><th>Clinical Note</th></tr></thead>
             <tbody>
               ${recordAuditTrail
                 .map(
                   (entry) => `<tr>
                     <td>${escapeHtml(new Date(entry.timestamp).toLocaleString())}</td>
                     <td>${escapeHtml(entry.actorName || entry.actorRole)} (${escapeHtml(entry.actorRole)})</td>
                     <td>${escapeHtml(entry.action === "approved_signoff" ? "Approved Sign-Off" : "Edited Medicine")}</td>
                     <td>${escapeHtml(entry.previousValue || "—")} → ${escapeHtml(entry.newValue || "—")}</td>
                     <td>${escapeHtml(entry.clinicalNote || entry.summary)}</td>
                   </tr>`
                 )
                 .join("")}
             </tbody>
           </table>`
    }

    <div class="footer">
      Generated by SehatScribe PK • Always verify prescriptions with a licensed physician or pharmacist before altering therapy.
    </div>
  </div>
</body>
</html>`;
}

export function buildClinicalReportTxt(
  record: DocumentAnalysisResult,
  patient?: PatientProfile | null,
  schedules: MedicationScheduleItem[] = [],
  auditLogs: ClinicalAuditLogEntry[] = []
): string {
  const verificationStatus = getVerificationLabel(record);
  const combinedAuditMap = new Map<string, ClinicalAuditLogEntry>();
  for (const entry of [
    ...(record.auditTrail || []),
    ...auditLogs.filter((l) => l.recordId === record.id)
  ]) {
    combinedAuditMap.set(entry.id, entry);
  }
  const recordAuditTrail = Array.from(combinedAuditMap.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const lines: string[] = [
    `SEHATSCRIBE PK — CLINICAL ANALYSIS REPORT`,
    `CDS DISCLAIMER (EN): ${CDS_DISCLAIMER_EN}`,
    `CDS DISCLAIMER (UR): ${CDS_DISCLAIMER_URDU}`,
    `Report ID: ${record.id}`,
    `Date: ${record.doctorOrLabInfo.date || new Date().toISOString().split("T")[0]}`,
    `Clinic / Lab: ${record.doctorOrLabInfo.clinicOrLabName || "N/A"}`,
    `Verification Status: ${verificationStatus}`,
    ``,
    `PATIENT PROFILE`,
    `- Name: ${patient?.name || "Patient"} (${patient?.age ?? "—"}y)`,
    `- Allergies: ${patient?.allergies.join(", ") || "None"}`,
    `- Active DB Meds: ${patient?.activeMedications.map((m) => `${m.name} (${m.dosage})`).join(", ") || "None"}`,
    ``,
    `SUMMARY`,
    `- EN: ${record.summary.en}`,
    `- Roman Urdu: ${record.summary.roman_urdu}`,
    ``,
    `EXTRACTED MEDICINES / BIOMARKERS`,
    ...(record.medicines || []).map((m) => {
      const flags = computeMedicineReviewFlags(m, record.interactions);
      const locked = isMedicineVerificationLocked(m, record);
      return `- ${m.name} ${m.strength} | ${m.frequency} | Slots: ${m.slots.join(", ")} | Confidence: ${flags.confidenceLevel.toUpperCase()} (${m.confidence ?? 95}%)${locked ? " | Pending Pharmacist Verification" : ""}`;
    }),
    ...(record.biomarkers || []).map(
      (b) => `- ${b.name}: ${b.value} ${b.unit} [${b.status}]${b.requiresPharmacistReview ? " | Pharmacist Review Required" : ""}`
    ),
    ``,
    `SAFETY ALERTS & EXPLAINABLE REASONING`,
    ...(record.interactions || []).map(
      (i) => `- [${i.severity}] ${i.drugsInvolved.join(" + ")}: ${i.clinicalReason} -> ${i.recommendation.en}`
    ),
    ``,
    `PAKISTANI GENERICS (Total Savings: PKR ${record.totalMonthlySavingsPKR || 0}/mo)`,
    ...(record.generics || []).map(
      (g) => `- ${g.prescribedBrand} -> ${g.pakistaniGeneric} (Save Rs. ${g.monthlySavingsPKR}/mo)`
    ),
    ``,
    `DAILY SCHEDULE`,
    ...schedules.map((s) => `- [${s.slot.toUpperCase()}] ${s.medicineName} (${s.taken ? "Taken" : "Pending"})`),
    ``,
    `CLINICAL VERIFICATION AUDIT LOG`,
    ...(recordAuditTrail.length === 0
      ? ["- No verification edits or pharmacist sign-offs logged on this record yet."]
      : recordAuditTrail.map(
          (entry) =>
            `- [${new Date(entry.timestamp).toLocaleString()}] ${entry.actorName || entry.actorRole} (${entry.actorRole}) | ${entry.action} | ${entry.previousValue || "—"} -> ${entry.newValue || "—"} | Note: ${entry.clinicalNote || entry.summary}`
        ))
  ];
  return lines.join("\n");
}

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadClinicalReportHtml(
  record: DocumentAnalysisResult,
  patient?: PatientProfile | null,
  schedules: MedicationScheduleItem[] = [],
  auditLogs: ClinicalAuditLogEntry[] = []
) {
  const html = buildClinicalReportHtml(record, patient, schedules, auditLogs);
  triggerFileDownload(html, `SehatScribe-Report-${record.id}.html`, "text/html;charset=utf-8");
}

export function downloadClinicalReportTxt(
  record: DocumentAnalysisResult,
  patient?: PatientProfile | null,
  schedules: MedicationScheduleItem[] = [],
  auditLogs: ClinicalAuditLogEntry[] = []
) {
  const txt = buildClinicalReportTxt(record, patient, schedules, auditLogs);
  triggerFileDownload(txt, `SehatScribe-Report-${record.id}.txt`, "text/plain;charset=utf-8");
}

export interface OpenPrintableReportResult {
  mode: "printed" | "downloaded_fallback";
  popupBlocked: boolean;
}

export function openPrintableClinicalReport(
  record: DocumentAnalysisResult,
  patient?: PatientProfile | null,
  schedules: MedicationScheduleItem[] = [],
  auditLogs: ClinicalAuditLogEntry[] = []
): OpenPrintableReportResult {
  const html = buildClinicalReportHtml(record, patient, schedules, auditLogs);
  try {
    const printWin = window.open("", "_blank", "width=940,height=780");
    if (printWin && !printWin.closed) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => {
        try {
          printWin.print();
        } catch {
          // Ignore print dialog cancellation
        }
      }, 300);
      return { mode: "printed", popupBlocked: false };
    }
  } catch {
    // Popup or document access blocked — fall back to HTML download
  }

  downloadClinicalReportHtml(record, patient, schedules);
  return { mode: "downloaded_fallback", popupBlocked: true };
}
