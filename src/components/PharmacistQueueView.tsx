"use client";

import React, { useState, useEffect } from "react";
import {
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Check,
  X,
  ClipboardList,
  ShieldAlert,
  Printer,
  ShieldCheck
} from "lucide-react";
import { ClinicalAuditLogEntry, DocumentAnalysisResult, MedicationScheduleItem, PatientProfile } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { openPrintableClinicalReport } from "@/lib/reportGenerator";

export const PharmacistQueueView: React.FC = () => {
  const { activePatientId, role, setRole } = useAccessibility();
  const { showToast } = useToast();
  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [auditLogs, setAuditLogs] = useState<ClinicalAuditLogEntry[]>([]);
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [schedules, setSchedules] = useState<MedicationScheduleItem[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editStrength, setEditStrength] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchQueueData = async (patientId: string) => {
    const r = await fetch(`/api/db?type=all&patientId=${encodeURIComponent(patientId)}`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(d?.error || `Failed to load verification queue (HTTP ${r.status}).`);
    }
    return d;
  };

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/db?type=all&patientId=${encodeURIComponent(activePatientId)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(d?.error || `Failed to load verification queue (HTTP ${r.status}).`);
        }
        return d;
      })
      .then((d) => {
        if (cancelled) return;
        if (d.records) setRecords(d.records);
        if (d.auditLogs) setAuditLogs(d.auditLogs);
        if (d.schedules) setSchedules(d.schedules);
        const found =
          (d.patients || []).find((p: PatientProfile) => p.id === activePatientId) || d.patients?.[0];
        if (found) setPatient(found);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Could not load pharmacist verification queue.";
        setErrorMessage(msg);
        showToast({ variant: "error", title: "Queue Load Failed", message: msg });
      });
    return () => {
      cancelled = true;
    };
  }, [activePatientId, showToast]);

  const notifyHttpFailure = (status: number, fallbackMsg: string, serverMsg?: string) => {
    const isAuthError = status === 401 || status === 403;
    const isNotFound = status === 404;
    const message = isAuthError
      ? serverMsg || "Unauthorized: Switch to the Pharmacist Demo Role to verify or approve prescriptions."
      : isNotFound
      ? serverMsg || "Record or medicine entry was not found (404). Refreshing queue."
      : serverMsg || `${fallbackMsg} (HTTP ${status})`;

    setErrorMessage(message);
    showToast({
      variant: "error",
      title: isAuthError
        ? "Pharmacist Role Required"
        : isNotFound
        ? "Record Not Found"
        : status >= 500
        ? "Server Error"
        : "Verification Failed",
      message,
      ...(isAuthError && role !== "pharmacist"
        ? {
            actionLabel: "Switch to Pharmacist Role",
            onAction: () => setRole("pharmacist")
          }
        : {})
    });

    if (isNotFound) {
      void fetchQueueData(activePatientId)
        .then((d) => {
          if (d.records) setRecords(d.records);
          if (d.auditLogs) setAuditLogs(d.auditLogs);
          if (d.schedules) setSchedules(d.schedules);
        })
        .catch(() => {
          // Ignore secondary refresh error
        });
    }
  };

  const handleSaveEdit = async (recordId: string, medIndex: number) => {
    if (!editName.trim() || busyId) return;
    setBusyId(`${recordId}-${medIndex}`);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verifyMedicine",
          patientId: activePatientId,
          recordId,
          medicineIndex: medIndex,
          newName: editName.trim(),
          newStrength: editStrength.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.record) {
        notifyHttpFailure(res.status, "Failed to verify medicine.", data?.error);
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      setEditingKey(null);
      const successMsg = "Medicine updated, safety checks re-executed, and logged to Clinical Audit Log.";
      setStatusMessage(successMsg);
      showToast({ variant: "success", title: "Medicine Verified", message: successMsg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error while verifying medicine.";
      setErrorMessage(msg);
      showToast({ variant: "error", title: "Network Error", message: msg });
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveSignOff = async (recordId: string) => {
    if (busyId) return;
    setBusyId(recordId);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approveRecord",
          patientId: activePatientId,
          recordId,
          reviewerName: "Dr. Ayesha Khan, PharmD"
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.record) {
        notifyHttpFailure(res.status, "Failed to approve clinical record.", data?.error);
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      const successMsg = `Record ${recordId} approved & signed off.`;
      setStatusMessage(successMsg);
      showToast({ variant: "success", title: "Signed Off", message: successMsg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error while approving record.";
      setErrorMessage(msg);
      showToast({ variant: "error", title: "Network Error", message: msg });
    } finally {
      setBusyId(null);
    }
  };

  const rxRecords = records.filter(
    (r) => r.documentType === "prescription" || (r.medicines && r.medicines.length > 0)
  );
  const pendingCount = rxRecords.filter((r) => r.pharmacistReview?.status !== "approved").length;
  const verifiedCount = rxRecords.length - pendingCount;

  return (
    <section className="space-y-6">
      {/* Clinical Review Inbox Header */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800/80 shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tracking-tight">
                Pharmacist Clinical Review Inbox
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inspect low-confidence handwriting (&lt;85%) and safety flags before final sign-off.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/70">
              Pending Review: {pendingCount}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/70">
              Verified: {verifiedCount}
            </span>
          </div>
        </div>

        {role !== "pharmacist" && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100">
            <span>
              Viewing in <strong>{role}</strong> mode. Switch to the Pharmacist demo role to edit medicines or sign off records.
            </span>
            <button
              type="button"
              onClick={() => setRole("pharmacist")}
              className="px-3.5 py-1.5 rounded-lg bg-[#0D9488] hover:bg-teal-700 text-white font-semibold shrink-0 self-start sm:self-center transition-colors"
            >
              Switch to Pharmacist Role
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/70 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/70 text-rose-900 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {rxRecords.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 bg-[#F8FAFC] dark:bg-[#0B1120] rounded-xl text-center border border-[#E2E8F0] dark:border-[#1E293B]">
            No scanned prescriptions in the review inbox yet. Analyze a prescription in Workspace to queue it for pharmacist sign-off.
          </p>
        ) : (
          <div className="space-y-4">
            {rxRecords.map((rec) => {
              const isApproved = rec.pharmacistReview?.status === "approved";
              const alertCount = rec.interactions?.length || 0;

              return (
                <article
                  key={rec.id}
                  className="rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC]/60 dark:bg-[#0B1120]/60 space-y-4"
                >
                  {/* Inbox Item Header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {rec.prescriptionVersion && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#0F172A] dark:bg-teal-950 text-white dark:text-teal-200 border border-slate-700 dark:border-teal-800">
                            {rec.prescriptionVersion}
                          </span>
                        )}
                        <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm sm:text-base">
                          {rec.doctorOrLabInfo.clinicOrLabName || rec.doctorOrLabInfo.doctorName}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            isApproved
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/70"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-900/70"
                          }`}
                        >
                          {isApproved ? "Verified" : "Pending Review"}
                        </span>
                        {alertCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/70">
                            <ShieldAlert className="w-3 h-3" />
                            {alertCount} Alert(s)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        ID: {rec.id} • Date: {rec.doctorOrLabInfo.date || "Today"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const outcome = openPrintableClinicalReport(rec, patient, schedules);
                          if (outcome.popupBlocked) {
                            showToast({
                              variant: "warning",
                              title: "Popup Blocked",
                              message: "Print popup was blocked by your browser — downloaded the HTML clinical report instead."
                            });
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
                        <span>Export Report</span>
                      </button>

                      {!isApproved && (
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => handleApproveSignOff(rec.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{busyId === rec.id ? "Signing..." : "Approve & Sign Off"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Medicine Verification Rows with Inline Edit Forms */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(rec.medicines || []).map((med, idx) => {
                      const conf = med.confidence ?? 95;
                      const needsAttention = conf < 85;
                      const key = `${rec.id}-${idx}`;
                      const isEditing = editingKey === key;

                      return (
                        <div
                          key={med.id || idx}
                          className={`p-4 rounded-xl border bg-white dark:bg-[#111827] space-y-2.5 ${
                            needsAttention
                              ? "border-amber-300 dark:border-amber-800 ring-1 ring-amber-200/70 dark:ring-amber-900/50"
                              : "border-[#E2E8F0] dark:border-[#1E293B]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm">
                                  {med.name} {med.strength}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border inline-flex items-center gap-1 ${
                                    needsAttention
                                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-900/70"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/70"
                                  }`}
                                >
                                  {needsAttention && <AlertTriangle className="w-3 h-3" />}
                                  {conf}%
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {med.frequency}
                              </p>
                            </div>

                            <button
                              type="button"
                              data-compact-btn
                              onClick={() => {
                                if (isEditing) {
                                  setEditingKey(null);
                                } else {
                                  setEditingKey(key);
                                  setEditName(med.name);
                                  setEditStrength(med.strength);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors shrink-0"
                            >
                              <Pencil className="w-3 h-3 text-[#0D9488] dark:text-teal-400" />
                              <span>{isEditing ? "Cancel" : "Verify / Edit"}</span>
                            </button>
                          </div>

                          {isEditing && (
                            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2.5">
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25"
                                  placeholder="Medicine Name"
                                />
                                <input
                                  type="text"
                                  value={editStrength}
                                  onChange={(e) => setEditStrength(e.target.value)}
                                  className="w-full sm:w-28 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25"
                                  placeholder="Strength"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === key || !editName.trim()}
                                  onClick={() => handleSaveEdit(rec.id, idx)}
                                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{busyId === key ? "Saving..." : "Save & Re-Check"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingKey(null)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Sign-Off Confirmation Card */}
                  {isApproved && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                      <div className="flex items-center gap-2 font-semibold">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          Signed off by{" "}
                          <strong>{rec.pharmacistReview?.reviewedBy || "Pharmacist"}</strong>
                        </span>
                      </div>
                      {rec.pharmacistReview?.reviewedAt && (
                        <span className="font-mono text-[11px] opacity-85">
                          {new Date(rec.pharmacistReview.reviewedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Persistent Clinical Audit Log */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#0D9488] dark:text-teal-400" />
            Persistent Clinical Audit Log
          </h3>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {auditLogs.length} entries
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No pharmacist edits or sign-offs logged yet.
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {auditLogs.slice(0, 8).map((log) => (
              <li
                key={log.id}
                className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800/80 font-semibold text-[10px] uppercase me-2">
                    {log.action === "approved_signoff" ? "Sign-Off" : "Medicine Edit"}
                  </span>
                  <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{log.summary}</span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
