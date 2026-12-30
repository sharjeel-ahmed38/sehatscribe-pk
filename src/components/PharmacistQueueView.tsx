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
  ShieldCheck,
  Lock,
  ChevronDown,
  ChevronUp,
  MessageSquareWarning
} from "lucide-react";
import { ClinicalAuditLogEntry, DocumentAnalysisResult, MedicationScheduleItem, PatientProfile } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { computeMedicineReviewFlags, isMedicineVerificationLocked } from "@/lib/cds";
import { getLocalizedRole, getTranslations } from "@/lib/i18n";
import { openPrintableClinicalReport } from "@/lib/reportGenerator";

export const PharmacistQueueView: React.FC = () => {
  const { activePatientId, role, setRole, language } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);

  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [auditLogs, setAuditLogs] = useState<ClinicalAuditLogEntry[]>([]);
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [schedules, setSchedules] = useState<MedicationScheduleItem[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editStrength, setEditStrength] = useState("");
  const [editNote, setEditNote] = useState("");
  const [signOffNotes, setSignOffNotes] = useState<Record<string, string>>({});
  const [clarifyNotes, setClarifyNotes] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending_review" | "needs_clarification" | "approved"
  >("all");
  const [openAuditIds, setOpenAuditIds] = useState<Record<string, boolean>>({});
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
            actionLabel: t.queue.switchToPharmacist,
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
          newStrength: editStrength.trim(),
          ...(editNote.trim() ? { clinicalNote: editNote.trim() } : {})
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
      setEditNote("");
      setOpenAuditIds((prev) => ({ ...prev, [recordId]: true }));
      const successMsg = "Medicine updated, safety checks re-executed, and logged to immutable Clinical Audit Trail.";
      setStatusMessage(successMsg);
      showToast({ variant: "success", title: t.queue.verifiedStatus, message: successMsg });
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
    const note = signOffNotes[recordId]?.trim();
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approveRecord",
          patientId: activePatientId,
          recordId,
          reviewerName: "Dr. Ayesha Khan, PharmD",
          ...(note ? { clinicalNote: note } : {})
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.record) {
        notifyHttpFailure(res.status, "Failed to approve clinical record.", data?.error);
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      setSignOffNotes((prev) => ({ ...prev, [recordId]: "" }));
      setOpenAuditIds((prev) => ({ ...prev, [recordId]: true }));
      const successMsg = `Record ${recordId} transitioned → Approved.`;
      setStatusMessage(successMsg);
      showToast({ variant: "success", title: t.queue.verifiedStatus, message: successMsg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error while approving record.";
      setErrorMessage(msg);
      showToast({ variant: "error", title: "Network Error", message: msg });
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestClarification = async (recordId: string) => {
    if (busyId) return;
    const note = (clarifyNotes[recordId] || "").trim();
    if (note.length < 5) {
      setErrorMessage(t.queue.clarificationRequiredError);
      showToast({
        variant: "warning",
        title: t.queue.clarificationStatus,
        message: t.queue.clarificationRequiredError
      });
      return;
    }

    setBusyId(`clarify-${recordId}`);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "requestClarification",
          patientId: activePatientId,
          recordId,
          reviewerName: "Dr. Ayesha Khan, PharmD",
          clarificationNote: note
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.record) {
        notifyHttpFailure(res.status, "Failed to request doctor clarification.", data?.error);
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      setClarifyNotes((prev) => ({ ...prev, [recordId]: "" }));
      setOpenAuditIds((prev) => ({ ...prev, [recordId]: true }));
      const successMsg = `Record ${recordId} transitioned → Needs Clarification (note sent for doctor review).`;
      setStatusMessage(successMsg);
      showToast({ variant: "warning", title: t.queue.clarificationStatus, message: successMsg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error while requesting clarification.";
      setErrorMessage(msg);
      showToast({ variant: "error", title: "Network Error", message: msg });
    } finally {
      setBusyId(null);
    }
  };

  const getRecordAuditTrail = (rec: DocumentAnalysisResult): ClinicalAuditLogEntry[] => {
    const map = new Map<string, ClinicalAuditLogEntry>();
    for (const item of [
      ...(rec.auditTrail || []),
      ...auditLogs.filter((l) => l.recordId === rec.id)
    ]) {
      map.set(item.id, item);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  };

  const rxRecords = records.filter(
    (r) => r.documentType === "prescription" || (r.medicines && r.medicines.length > 0)
  );
  const pendingCount = rxRecords.filter(
    (r) => (r.pharmacistReview?.status || "pending_review") === "pending_review"
  ).length;
  const clarificationCount = rxRecords.filter(
    (r) => r.pharmacistReview?.status === "needs_clarification"
  ).length;
  const verifiedCount = rxRecords.filter(
    (r) => r.pharmacistReview?.status === "approved"
  ).length;

  const filteredRxRecords =
    statusFilter === "all"
      ? rxRecords
      : rxRecords.filter(
          (r) => (r.pharmacistReview?.status || "pending_review") === statusFilter
        );

  return (
    <section className="space-y-6 text-start">
      {/* Clinical Review Inbox Header */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800/80 shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tracking-tight">
                {t.queue.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.queue.subtitle}
              </p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-[11px] text-slate-600 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                <span>{t.cds.disclaimerBadge}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/70">
              {t.queue.pendingBadge(pendingCount)}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-900/70">
              {t.queue.clarificationBadge(clarificationCount)}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/70">
              {t.queue.verifiedBadge(verifiedCount)}
            </span>
          </div>
        </div>

        {/* 3-State Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `${t.queue.filterAll} (${rxRecords.length})` },
              { id: "pending_review", label: `${t.queue.pendingStatus} (${pendingCount})` },
              { id: "needs_clarification", label: `${t.queue.clarificationStatus} (${clarificationCount})` },
              { id: "approved", label: `${t.queue.verifiedStatus} (${verifiedCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                statusFilter === f.id
                  ? "bg-[#0D9488] text-white border-[#0D9488]"
                  : "bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-400"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {role !== "pharmacist" && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
            <span>
              {t.queue.roleNoticePrefix} <strong>{getLocalizedRole(role, language)}</strong>{" "}
              {t.queue.roleNoticeSuffix}
            </span>
            <button
              type="button"
              onClick={() => setRole("pharmacist")}
              className="px-3.5 py-1.5 rounded-lg bg-[#0D9488] hover:bg-teal-700 text-white font-semibold shrink-0 self-start sm:self-center transition-colors"
            >
              {t.queue.switchToPharmacist}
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

        {filteredRxRecords.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 bg-[#F8FAFC] dark:bg-[#0B1120] rounded-xl text-center border border-[#E2E8F0] dark:border-[#1E293B]">
            {t.queue.emptyQueue}
          </p>
        ) : (
          <div className="space-y-4">
            {filteredRxRecords.map((rec) => {
              const reviewStatus = rec.pharmacistReview?.status || "pending_review";
              const isApproved = reviewStatus === "approved";
              const needsClarification = reviewStatus === "needs_clarification";
              const alertCount = rec.interactions?.length || 0;
              const recordAuditTrail = getRecordAuditTrail(rec);
              const isAuditOpen = Boolean(openAuditIds[rec.id]);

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
                          <bdi
                            dir="ltr"
                            className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#0F172A] dark:bg-teal-950 text-white dark:text-teal-200 border border-slate-700 dark:border-teal-800"
                          >
                            {rec.prescriptionVersion}
                          </bdi>
                        )}
                        <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm sm:text-base">
                          <bdi dir="ltr">
                            {rec.doctorOrLabInfo.clinicOrLabName || rec.doctorOrLabInfo.doctorName}
                          </bdi>
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            isApproved
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/70"
                              : needsClarification
                                ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-900/70"
                                : "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-900/70"
                          }`}
                        >
                          {!isApproved && !needsClarification && <Lock className="w-3 h-3 shrink-0" />}
                          {needsClarification && <MessageSquareWarning className="w-3 h-3 shrink-0" />}
                          <span>
                            {isApproved
                              ? t.queue.verifiedStatus
                              : needsClarification
                                ? t.queue.clarificationStatus
                                : t.queue.pendingStatus}
                          </span>
                        </span>
                        {alertCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/70">
                            <ShieldAlert className="w-3 h-3 shrink-0" />
                            <span>{t.queue.alertsCount(alertCount)}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        <bdi dir="ltr">
                          {rec.id} • {rec.doctorOrLabInfo.date || "Today"}
                        </bdi>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const outcome = openPrintableClinicalReport(
                            rec,
                            patient,
                            schedules,
                            recordAuditTrail
                          );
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
                        <Printer className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span>{t.common.exportReport}</span>
                      </button>

                      {!isApproved && (
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => handleApproveSignOff(rec.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{busyId === rec.id ? t.queue.signing : t.queue.approveSignOff}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {needsClarification && rec.pharmacistReview?.clarificationNote && (
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                      <span className="font-bold flex items-center gap-1.5">
                        <MessageSquareWarning className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>{t.queue.clarificationSentBanner}</span>
                      </span>
                      <p className="font-medium ps-5">{rec.pharmacistReview.clarificationNote}</p>
                    </div>
                  )}

                  {!isApproved && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={signOffNotes[rec.id] || ""}
                        onChange={(e) =>
                          setSignOffNotes((prev) => ({ ...prev, [rec.id]: e.target.value }))
                        }
                        placeholder={t.cds.signOffNotePlaceholder}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25"
                      />

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={clarifyNotes[rec.id] || ""}
                          onChange={(e) =>
                            setClarifyNotes((prev) => ({ ...prev, [rec.id]: e.target.value }))
                          }
                          placeholder={t.queue.clarificationPlaceholder}
                          aria-label={t.queue.clarificationNoteLabel}
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs focus:outline-none focus:border-rose-500"
                        />
                        <button
                          type="button"
                          disabled={busyId === `clarify-${rec.id}`}
                          onClick={() => handleRequestClarification(rec.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white transition-colors shrink-0"
                        >
                          <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {busyId === `clarify-${rec.id}`
                              ? t.queue.sendingClarification
                              : t.queue.requestClarification}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Medicine Verification Rows with HITL Lock Gating & Inline Edit Forms */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(rec.medicines || []).map((med, idx) => {
                      const conf = med.confidence ?? 95;
                      const flags = computeMedicineReviewFlags(med, rec.interactions);
                      const isLocked = isMedicineVerificationLocked(med, rec);
                      const key = `${rec.id}-${idx}`;
                      const isEditing = editingKey === key;

                      return (
                        <div
                          key={med.id || idx}
                          className={`p-4 rounded-xl border bg-white dark:bg-[#111827] space-y-2.5 ${
                            isLocked
                              ? "border-amber-300 dark:border-amber-800 ring-1 ring-amber-200/70 dark:ring-amber-900/50"
                              : "border-[#E2E8F0] dark:border-[#1E293B]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <bdi
                                  dir="ltr"
                                  className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm"
                                >
                                  {med.name} {med.strength}
                                </bdi>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border inline-flex items-center gap-1 ${
                                    flags.confidenceLevel === "low"
                                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-900/70"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/70"
                                  }`}
                                >
                                  <span>{t.cds.confidenceLevelLabels[flags.confidenceLevel]}</span>
                                  <bdi dir="ltr">({conf}%)</bdi>
                                </span>
                                {isLocked && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>{t.cds.pendingPharmacistLock}</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                <bdi dir="ltr">{med.frequency}</bdi>
                              </p>
                            </div>

                            <button
                              type="button"
                              data-compact-btn
                              onClick={() => {
                                if (isEditing) {
                                  setEditingKey(null);
                                  setEditNote("");
                                } else {
                                  setEditingKey(key);
                                  setEditName(med.name);
                                  setEditStrength(med.strength);
                                  setEditNote("");
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors shrink-0"
                            >
                              <Pencil className="w-3 h-3 text-[#0D9488] dark:text-teal-400 shrink-0" />
                              <span>{isEditing ? t.common.cancel : t.queue.verifyEdit}</span>
                            </button>
                          </div>

                          {isEditing && (
                            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2.5">
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25"
                                  placeholder={t.queue.medicinePlaceholder}
                                />
                                <input
                                  type="text"
                                  dir="ltr"
                                  value={editStrength}
                                  onChange={(e) => setEditStrength(e.target.value)}
                                  className="w-full sm:w-28 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25"
                                  placeholder={t.queue.strengthPlaceholder}
                                />
                              </div>
                              <input
                                type="text"
                                value={editNote}
                                onChange={(e) => setEditNote(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25"
                                placeholder={t.cds.clinicalNotePlaceholder}
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === key || !editName.trim()}
                                  onClick={() => handleSaveEdit(rec.id, idx)}
                                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                                >
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                  <span>{busyId === key ? t.queue.saving : t.queue.saveRecheck}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingKey(null);
                                    setEditNote("");
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                                >
                                  <X className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t.common.cancel}</span>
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
                          {t.queue.signedOffBy}{" "}
                          <bdi dir="ltr" className="font-bold">
                            {rec.pharmacistReview?.reviewedBy || t.common.pharmacist}
                          </bdi>
                        </span>
                      </div>
                      {rec.pharmacistReview?.reviewedAt && (
                        <bdi dir="ltr" className="font-mono text-[11px] opacity-85">
                          {new Date(rec.pharmacistReview.reviewedAt).toLocaleString()}
                        </bdi>
                      )}
                    </div>
                  )}

                  {/* Collapsible Clinical Verification Audit Log per Prescription Record */}
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] overflow-hidden">
                    <button
                      type="button"
                      data-compact-btn
                      aria-expanded={isAuditOpen}
                      onClick={() =>
                        setOpenAuditIds((prev) => ({ ...prev, [rec.id]: !prev[rec.id] }))
                      }
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ClipboardList className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span>{t.cds.auditTrailTitle}</span>
                        <bdi
                          dir="ltr"
                          className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-600 dark:text-slate-300"
                        >
                          {recordAuditTrail.length}
                        </bdi>
                      </span>
                      {isAuditOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>

                    {isAuditOpen && (
                      <div className="p-3.5 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2 text-xs">
                        {recordAuditTrail.length === 0 ? (
                          <p className="text-slate-500 dark:text-slate-400">
                            {t.cds.noRecordAuditEntries}
                          </p>
                        ) : (
                          recordAuditTrail.map((entry) => (
                            <div
                              key={entry.id}
                              className="p-3 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`px-2 py-0.5 rounded font-semibold text-[10px] border ${
                                      entry.action === "approved_signoff"
                                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80"
                                        : entry.action === "needs_clarification"
                                          ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/80"
                                          : "bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border-teal-200 dark:border-teal-800/80"
                                    }`}
                                  >
                                    {entry.action === "approved_signoff"
                                      ? t.queue.signOffTag
                                      : entry.action === "needs_clarification"
                                        ? t.queue.clarificationTag
                                        : entry.action === "ai_extracted"
                                          ? t.queue.aiExtractedTag
                                          : t.queue.medicineEditTag}
                                  </span>
                                  <bdi dir="ltr" className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                    {entry.actorName || entry.actorRole} ({entry.actorRole})
                                  </bdi>
                                </div>
                                <bdi dir="ltr" className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  {new Date(entry.timestamp).toLocaleString()}
                                </bdi>
                              </div>
                              {(entry.previousValue || entry.newValue) && (
                                <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                                  <bdi dir="ltr">
                                    {entry.previousValue || "—"} → {entry.newValue || "—"}
                                  </bdi>
                                </p>
                              )}
                              {entry.clinicalNote && (
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                  <bdi dir="ltr">{entry.clinicalNote}</bdi>
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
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
            <ClipboardList className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
            <span>{t.queue.auditLogTitle}</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {t.queue.auditEntries(auditLogs.length)}
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.queue.noAuditLogs}</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {auditLogs.slice(0, 8).map((log) => (
              <li
                key={log.id}
                className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded font-semibold text-[10px] shrink-0 border ${
                      log.action === "approved_signoff"
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80"
                        : log.action === "needs_clarification"
                          ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/80"
                          : "bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border-teal-200 dark:border-teal-800/80"
                    }`}
                  >
                    {log.action === "approved_signoff"
                      ? t.queue.signOffTag
                      : log.action === "needs_clarification"
                        ? t.queue.clarificationTag
                        : log.action === "ai_extracted"
                          ? t.queue.aiExtractedTag
                          : t.queue.medicineEditTag}
                  </span>
                  <bdi dir="ltr" className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    {log.summary}
                  </bdi>
                </div>
                <bdi dir="ltr" className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </bdi>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
