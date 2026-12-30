"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ShieldAlert,
  TrendingDown,
  HelpCircle,
  Sun,
  Sunset,
  Moon,
  Coffee,
  Sparkles,
  Pencil,
  Check,
  X,
  AlertTriangle,
  Coins,
  ChevronDown,
  ChevronUp,
  GitCompare,
  Gauge,
  Download,
  Printer,
  FileText,
  ShieldCheck,
  Lock,
  ClipboardList,
  FlaskConical
} from "lucide-react";
import {
  ClinicalAuditLogEntry,
  DocumentAnalysisResult,
  MedicationScheduleItem,
  PatientProfile
} from "@/lib/types";
import { TTSButton } from "./TTSButton";
import { CaregiverEmergencyCard } from "./CaregiverEmergencyCard";
import { LabTrendsCard } from "./LabTrendsCard";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import {
  computeBiomarkerReviewFlags,
  computeMedicineReviewFlags,
  isMedicineVerificationLocked,
  isRecordPendingPharmacistVerification
} from "@/lib/cds";
import { getLocalizedRedFlagLevel, getLocalizedSeverity, getTranslations } from "@/lib/i18n";
import { localizeFrequency, localizePatientShortName } from "@/lib/clinicalUrdu";
import { lookupPakistanMedicine } from "@/lib/pakMedicineDb";
import { validateExtractedDocument } from "@/lib/validation";
import {
  downloadClinicalReportHtml,
  downloadClinicalReportTxt,
  openPrintableClinicalReport
} from "@/lib/reportGenerator";

interface ResultsViewProps {
  record: DocumentAnalysisResult;
  onRecordUpdated?: (updated: DocumentAnalysisResult) => void;
  onSendToPharmacist?: () => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  record,
  onRecordUpdated,
  onSendToPharmacist
}) => {
  const { language, activePatientId, activePatient, ttsNotice, clearTtsNotice } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);
  const patientShortName = localizePatientShortName(activePatient?.name || t.common.patient, language);
  const [activeSubTab, setActiveSubTab] = useState<"clinical" | "generics">("clinical");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editStrength, setEditStrength] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [expandedAlertIdx, setExpandedAlertIdx] = useState<number | null>(0);
  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
  const [patientSchedules, setPatientSchedules] = useState<MedicationScheduleItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<ClinicalAuditLogEntry[]>([]);
  const [auditOpen, setAuditOpen] = useState(false);

  const medCardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    fetch(`/api/db?type=all&patientId=${activePatientId}`)
      .then((r) => r.json())
      .then((d) => {
        const p = (d.patients || []).find((pt: PatientProfile) => pt.id === activePatientId) || d.patients?.[0];
        if (p) setPatientProfile(p);
        if (d.schedules) setPatientSchedules(d.schedules);
        if (d.auditLogs) setAuditLogs(d.auditLogs);
      })
      .catch(() => {
        // Non-blocking enrichment for report exports
      });
  }, [activePatientId, record.id]);

  const isUrdu = language === "urdu";
  const isRoman = language === "roman_urdu";

  const redFlags = record.redFlags || [];
  const interactions = record.interactions || [];
  const medicines = record.medicines || [];

  // AI Confidence Dashboard metrics
  const uncertainFields = medicines
    .map((med, idx) => {
      const conf = med.confidence ?? 95;
      const reasons: string[] = [];
      if (conf < 85) reasons.push(`Handwriting ${conf}% (<85%)`);
      if (!med.strength || !med.strength.trim()) reasons.push("Unclear dosage");
      if (!med.duration || med.duration.toLowerCase().includes("as prescribed")) {
        reasons.push("Unspecified duration");
      }
      if (reasons.length === 0) return null;
      return { idx, med, conf, reasons };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const overallConfidence =
    medicines.length > 0
      ? Math.round(medicines.reduce((sum, m) => sum + (m.confidence ?? 95), 0) / medicines.length)
      : 96;

  const verifiedCount = Math.max(0, medicines.length - uncertainFields.length);
  const recordPendingLock = isRecordPendingPharmacistVerification(record);
  const isVerificationApproved = record.pharmacistReview?.status === "approved" || !recordPendingLock;
  const validationSummary = record.validation || validateExtractedDocument(record);

  const recordAuditTrail = (() => {
    const map = new Map<string, ClinicalAuditLogEntry>();
    for (const item of [
      ...(record.auditTrail || []),
      ...auditLogs.filter((l) => l.recordId === record.id)
    ]) {
      map.set(item.id, item);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  })();

  const startEditing = (idx: number, name: string, strength: string) => {
    setEditingIndex(idx);
    setEditName(name);
    setEditStrength(strength);
    setEditError(null);
  };

  const jumpToUncertainMedicine = (idx: number, name: string, strength: string) => {
    setActiveSubTab("clinical");
    startEditing(idx, name, strength);
    setTimeout(() => {
      medCardRefs.current[idx]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const submitMedicineVerification = async (idx: number) => {
    if (!editName.trim() || savingEdit) return;
    setSavingEdit(true);
    setEditError(null);

    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verifyMedicine",
          patientId: activePatientId,
          recordId: record.id,
          medicineIndex: idx,
          newName: editName.trim(),
          newStrength: editStrength.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.record) {
        throw new Error(data.error || "Failed to verify medicine update.");
      }
      setEditingIndex(null);
      if (onRecordUpdated) {
        onRecordUpdated(data.record);
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Could not save verification.");
    } finally {
      setSavingEdit(false);
    }
  };

  const findGenericForMedicine = (medName: string) => {
    const clean = medName.toLowerCase().trim();
    return (record.generics || []).find(
      (g) =>
        g.prescribedBrand.toLowerCase().includes(clean.split(" ")[0]) ||
        clean.includes(g.prescribedBrand.toLowerCase().split(" ")[0])
    );
  };

  const hasHighRisk =
    interactions.some((i) => i.severity === "HIGH") ||
    redFlags.some((f) => f.level === "EMERGENCY");
  const hasCaution =
    !hasHighRisk &&
    (interactions.length > 0 ||
      redFlags.some((f) => f.level === "WARNING") ||
      uncertainFields.length > 0 ||
      validationSummary.status === "needs_review");

  const verdictConfig = hasHighRisk
    ? {
      wrapper:
        "bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900/70 border-s-4 border-s-rose-600 text-rose-950 dark:text-rose-100",
      badge:
        "bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800",
      title: t.results.verdictHighRiskTitle,
      subtitle:
        interactions.length > 0
          ? t.results.verdictHighRiskSub(interactions.length, patientShortName)
          : t.results.verdictEmergencySub(redFlags.length)
    }
    : hasCaution
      ? {
        wrapper:
          "bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/70 border-s-4 border-s-amber-500 text-amber-950 dark:text-amber-100",
        badge:
          "bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800",
        title: t.results.verdictCautionTitle,
        subtitle:
          uncertainFields.length > 0
            ? t.results.verdictCautionUncertainSub(uncertainFields.length)
            : t.results.verdictCautionMildSub
      }
      : {
        wrapper:
          "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-900/70 border-s-4 border-s-emerald-600 text-emerald-950 dark:text-emerald-100",
        badge:
          "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800",
        title: isVerificationApproved ? t.results.verdictVerifiedTitle : t.results.verdictClearTitle,
        subtitle: t.results.verdictClearSub(
          medicines.length || record.biomarkers?.length || 0,
          patientShortName
        )
      };

  return (
    <div className="space-y-6 text-start">
      {ttsNotice && (
        <div className="rounded-2xl p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2">
          <span>{ttsNotice}</span>
          <button type="button" data-compact-btn onClick={clearTtsNotice} className="font-bold underline shrink-0">
            {t.common.dismiss}
          </button>
        </div>
      )}

      {/* Top Clinical Safety Verdict Banner + Primary / Secondary Actions */}
      <div className={`rounded-2xl p-5 border shadow-2xs space-y-4 ${verdictConfig.wrapper}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${verdictConfig.badge}`}>
              {hasHighRisk ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              ) : hasCaution ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isVerificationApproved
                  ? t.results.verifiedBadge
                  : hasHighRisk
                    ? t.results.highRiskBadge
                    : hasCaution
                      ? t.results.needsReviewBadge
                      : t.results.safeBadge}
              </span>
            </span>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">{verdictConfig.title}</h2>
            <p className="text-xs opacity-90 leading-relaxed">{verdictConfig.subtitle}</p>
            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[#0B1120]/80 border border-current/15 text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{t.cds.disclaimerBadge}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            <button
              type="button"
              onClick={() => {
                const outcome = openPrintableClinicalReport(
                  record,
                  patientProfile,
                  patientSchedules,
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>{t.common.exportReport}</span>
            </button>

            {onSendToPharmacist && (
              <button
                type="button"
                onClick={onSendToPharmacist}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                <span>
                  {isVerificationApproved ? t.results.viewInPharmacistQueue : t.results.sendToPharmacist}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* AI Confidence Dashboard + Validation Engine + Export Formats */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70 shrink-0">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-slate-900 dark:text-slate-50 text-base">
                  {t.results.confidenceSummaryTitle}
                </h3>
                {record.prescriptionVersion && (
                  <bdi
                    dir="ltr"
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono font-extrabold bg-slate-900 dark:bg-teal-950 text-white dark:text-teal-200 border border-slate-700 dark:border-teal-800/70"
                  >
                    {record.prescriptionVersion}
                  </bdi>
                )}
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${isVerificationApproved
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70"
                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70"
                    }`}
                >
                  {isVerificationApproved ? (
                    <>
                      <ShieldCheck className="w-3 h-3 shrink-0" /> {t.results.verificationCompleted}
                    </>
                  ) : record.pharmacistReview?.status === "needs_clarification" ? (
                    <>
                      <AlertTriangle className="w-3 h-3 shrink-0" /> {t.queue.clarificationStatus}
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3 shrink-0" /> {t.results.verificationPending}
                    </>
                  )}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${validationSummary.status === "passed"
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70"
                    : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800/70"
                    }`}
                >
                  {validationSummary.status === "passed" ? (
                    <>
                      <Check className="w-3 h-3 shrink-0" /> {t.results.validationPassed}
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3 shrink-0" />{" "}
                      {t.results.validationNeedsReview(validationSummary.issueCount)}
                    </>
                  )}
                </span>
                {record.telemetry?.isCachedFallback && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800/70 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{t.trace.cachedNotice}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {record.documentType === "prescription"
                  ? `${t.results.verifiedFields(verifiedCount)} • ${t.results.uncertainFields(uncertainFields.length)}`
                  : `${record.biomarkers?.length || 0}`}
              </p>
            </div>
          </div>

          {/* Secondary Clinical Report Downloads (.HTML / .TXT) */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() =>
                downloadClinicalReportHtml(record, patientProfile, patientSchedules, recordAuditTrail)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
              title="Download standalone HTML report"
            >
              <Download className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <bdi dir="ltr">{t.results.exportHtml}</bdi>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadClinicalReportTxt(record, patientProfile, patientSchedules, recordAuditTrail)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
              title="Download plain-text clinical report"
            >
              <FileText className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <bdi dir="ltr">{t.results.exportTxt}</bdi>
            </button>
          </div>
        </div>

        {/* Confidence Progress Bar & Verified/Uncertain Counters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-6 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-600 dark:text-slate-400">{t.results.overallConfidence}</span>
              <bdi dir="ltr" className="font-mono text-slate-900 dark:text-slate-50">
                {overallConfidence}%
              </bdi>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${overallConfidence >= 85
                  ? "bg-gradient-to-r from-teal-600 to-emerald-500"
                  : "bg-gradient-to-r from-amber-500 to-orange-500"
                  }`}
                style={{ width: `${overallConfidence}%` }}
              />
            </div>
          </div>

          <div className="md:col-span-6 flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70 font-bold">
              {t.results.verifiedFields(verifiedCount)}
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border font-bold ${uncertainFields.length > 0
                ? "bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800/70"
                : "bg-slate-50 dark:bg-slate-950/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                }`}
            >
              {t.results.uncertainFields(uncertainFields.length)}
            </span>
          </div>
        </div>

        {/* Deterministic Validation Engine Issues (if any) */}
        {validationSummary.issues.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
            <span className="font-bold text-rose-700 dark:text-rose-300 block">
              AI Extraction Quality &amp; Validation Engine Findings:
            </span>
            <ul className="space-y-1">
              {validationSummary.issues.map((issue, iIdx) => (
                <li
                  key={`val-${iIdx}`}
                  className="px-3 py-1.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 flex items-center justify-between gap-2"
                >
                  <span>• {issue.message}</span>
                  <button
                    type="button"
                    onClick={() =>
                      jumpToUncertainMedicine(
                        issue.medicineIndex,
                        medicines[issue.medicineIndex]?.name || issue.medicineName,
                        medicines[issue.medicineIndex]?.strength || ""
                      )
                    }
                    className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-[11px] font-bold shrink-0 hover:bg-rose-100 dark:hover:bg-rose-900/50"
                  >
                    Fix
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Clickable Uncertain Fields Jump-To-Verify Pills */}
        {uncertainFields.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-amber-800 dark:text-amber-300">Needs Verification (click to edit):</span>
            {uncertainFields.map((item) => (
              <button
                key={`uncertain-${item.idx}`}
                type="button"
                onClick={() => jumpToUncertainMedicine(item.idx, item.med.name, item.med.strength)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800/70 font-bold transition-colors"
              >
                <Pencil className="w-3 h-3 text-amber-700 dark:text-amber-300" />
                <span>
                  {item.med.name} ({item.reasons.join(", ")})
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Safety Alerts Banner (Left-accented clinical alert card with Evidence-Based Explainable AI) */}
      {(redFlags.length > 0 || interactions.length > 0) && (
        <div className="rounded-2xl p-5 bg-rose-50/70 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 border-s-4 border-s-rose-500 shadow-sm hover:shadow-md transition-all">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-200/80 dark:border-rose-800/60 pb-3.5 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-xs shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-rose-950 dark:text-rose-100">
                  {isUrdu
                    ? "طبی انتباہ اور ادویاتی تعامل (Clinical Safety Alert)"
                    : isRoman
                      ? "Khabardaar: Adwiyat Ka Khatarnaak Rabta / Safety Alert"
                      : "Clinical Safety & Cross-Prescription Alert"}
                </h3>
                <p className="text-xs text-rose-800 dark:text-rose-200/90 font-medium">
                  {isUrdu
                    ? `${patientShortName} کی موجودہ ادویات اور الرجی کے ساتھ جانچ کی گئی ہے۔`
                    : isRoman
                      ? `${patientShortName} ki pehle se mojood adwiyat aur allergies ke sath cross-check kiya gaya hai.`
                      : `Cross-checked against ${patientShortName}'s active DB medications & documented allergies.`}
                </p>
              </div>
            </div>
            <TTSButton
              text={
                interactions[0]
                  ? interactions[0].recommendation[language] || interactions[0].clinicalReason
                  : redFlags[0]?.details[language] || "Safety warning active"
              }
              label={isUrdu ? "انتباہ سنیں" : t.common.listen}
              size="sm"
            />
          </div>

          <div className="space-y-3">
            {interactions.map((inter, i) => {
              const isAlertExpanded = expandedAlertIdx === i;
              return (
                <div
                  key={`inter-${i}`}
                  className="bg-white dark:bg-slate-900/95 rounded-2xl p-4 border border-rose-200/90 dark:border-rose-800/60 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${inter.severity === "HIGH"
                          ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800/70"
                          : inter.severity === "MEDIUM"
                            ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                          }`}
                      >
                        {getLocalizedSeverity(inter.severity, language)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {inter.category === "allergy"
                          ? isUrdu
                            ? "الرجی تعامل"
                            : "Allergy Conflict"
                          : inter.category === "duplicate_therapy"
                            ? isUrdu
                              ? "مکرر سالٹ / دوا"
                              : "Duplicate Salt"
                            : inter.category === "dosage_ceiling"
                              ? isUrdu
                                ? "یومیہ خوراک کی حد"
                                : "Dose Ceiling Exceeded"
                              : inter.category === "precaution"
                                ? isUrdu
                                  ? "طبی احتیاط"
                                  : "Clinical Precaution"
                                : isUrdu
                                  ? "ادویاتی تعامل"
                                  : "Drug Interaction"}
                      </span>
                      <bdi dir="ltr" className="font-bold text-slate-900 dark:text-slate-50 text-sm">
                        {inter.drugsInvolved.join(" + ")}
                      </bdi>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedAlertIdx(isAlertExpanded ? null : i)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      <span>{t.results.evidenceReasoning}</span>
                      {isAlertExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {isAlertExpanded && (
                    <div className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                          Clinical Pharmacology &amp; Evidence ({inter.severity} Severity)
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800/70">
                          {inter.evidenceSource || "BNF / WHO Essential Medicines / DRAP Safety Guidelines"}
                        </span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                        <strong className="text-slate-900 dark:text-white">Mechanism: </strong>
                        {inter.mechanism || inter.clinicalReason}
                      </p>
                      {inter.whyThisAlert && (
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          <strong className="text-slate-800 dark:text-slate-100">Patient Context: </strong>
                          {inter.whyThisAlert}
                        </p>
                      )}
                      {inter.recommendedAction && (
                        <p className="text-teal-900 dark:text-teal-200 leading-relaxed font-semibold">
                          <strong>Recommended Clinical Action: </strong>
                          {inter.recommendedAction}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="text-xs sm:text-sm font-semibold text-rose-900 dark:text-rose-200 mt-2.5 bg-rose-50/80 dark:bg-rose-950/50 p-3 rounded-xl border border-rose-200/80 dark:border-rose-800/60">
                    <span className="font-bold">Patient Guidance: </span>
                    {inter.recommendation[language] || inter.recommendation.en}
                  </p>
                </div>
              );
            })}

            {redFlags.map((flag, idx) => (
              <div
                key={`flag-${idx}`}
                className="bg-white dark:bg-slate-900/95 rounded-2xl p-4 border border-rose-200/90 dark:border-rose-800/60 shadow-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70">
                    {getLocalizedRedFlagLevel(flag.level, language)}
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-slate-50 text-sm">
                    {flag.title[language] || flag.title.en}
                  </h4>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {flag.details[language] || flag.details.en}
                </p>
                <p className="text-xs font-semibold text-rose-800 dark:text-rose-300 mt-2">
                  <span className="font-bold">Action Required: </span>
                  {flag.actionRequired[language] || flag.actionRequired.en}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accessible Multilingual Summary Card */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 shadow-2xs transition-colors border border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 rounded-xl border border-teal-200/70 dark:border-teal-800/70 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 dark:text-slate-50 text-base">
                {isUrdu
                  ? "ڈاکٹر کی ہدایت کا آسان خلاصہ"
                  : isRoman
                    ? "Dawai aur Report Ka Khulaasa"
                    : "Accessible Patient Summary"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {record.doctorOrLabInfo.clinicOrLabName || "Clinical Document"} •{" "}
                {record.doctorOrLabInfo.date || "Today"}
              </p>
            </div>
          </div>
          <TTSButton
            text={record.summary[language] || record.summary.en}
            label={isUrdu ? "خلاصہ سنیں" : t.common.listen}
          />
        </div>
        <p className="text-slate-800 dark:text-slate-200 text-sm sm:text-base leading-relaxed font-medium">
          {record.summary[language] || record.summary.en}
        </p>
      </div>

      {/* Segmented View Switcher: Clinical Cards | DRAP Generic Savings */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <button
            onClick={() => setActiveSubTab("clinical")}
            type="button"
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 ${activeSubTab === "clinical"
              ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
          >
            {record.documentType === "prescription"
              ? `Extracted Medicines (${medicines.length})`
              : `Lab Biomarkers (${record.biomarkers?.length || 0})`}
          </button>

          {record.generics && record.generics.length > 0 && (
            <button
              onClick={() => setActiveSubTab("generics")}
              type="button"
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 shrink-0 ${activeSubTab === "generics"
                ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              <span>Pakistani Generics</span>
              {record.totalMonthlySavingsPKR ? (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${activeSubTab === "generics"
                    ? "bg-white/20 text-white"
                    : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70"
                    }`}
                >
                  Save Rs. {record.totalMonthlySavingsPKR}/mo
                </span>
              ) : null}
            </button>
          )}
        </div>
      </div>

      {/* SUB-VIEW 1: Structured Medicine Cards or Gradient Lab Biomarker Bars */}
      {activeSubTab === "clinical" && (
        <div className="space-y-4">
          {record.documentType === "prescription" && medicines.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {medicines.map((med, idx) => {
                const confidence = med.confidence ?? 95;
                const medFlags = computeMedicineReviewFlags(med, record.interactions);
                const isLowConfidence =
                  Boolean(med.needsManualVerification) || medFlags.confidenceLevel === "low" || confidence < 85;
                const isLocked = isMedicineVerificationLocked(med, record);
                const isEditing = editingIndex === idx;
                const genericMatch = findGenericForMedicine(med.name);
                const pakEntry = lookupPakistanMedicine(med.name);

                return (
                  <div
                    key={med.id || idx}
                    ref={(el) => {
                      medCardRefs.current[idx] = el;
                    }}
                    className={`bg-white dark:bg-[#111827] rounded-2xl p-5 border shadow-2xs transition-colors flex flex-col justify-between ${isLocked || isLowConfidence
                      ? "border-amber-300 dark:border-amber-800 ring-1 ring-amber-200/70 dark:ring-amber-900/50"
                      : "border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0D9488]/60 dark:hover:border-teal-700"
                      }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <bdi dir="ltr" className="text-lg font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
                              {med.name}
                            </bdi>
                            {med.strength && (
                              <bdi dir="ltr" className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200 text-xs font-bold border border-teal-200 dark:border-teal-800/70">
                                {med.strength}
                              </bdi>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                            {localizeFrequency(med.frequency, language)} • <bdi dir="ltr">{med.duration}</bdi>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingIndex(null) : startEditing(idx, med.name, med.strength)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${isLowConfidence
                              ? "bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800/70"
                              : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                              }`}
                            title="Human-in-the-Loop: Verify or Edit Medicine"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{isEditing ? t.common.cancel : t.results.verifyEditMedicine}</span>
                          </button>
                          <TTSButton
                            text={`${med.name} ${med.strength}. ${med.instructions[language] || med.instructions.en}`}
                            size="sm"
                            label={t.results.listenLabel}
                          />
                        </div>
                      </div>

                      {/* Badges Row: Confidence Level + HITL Lock + PKR Savings */}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${isLowConfidence
                            ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                            }`}
                        >
                          {isLowConfidence && <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />}
                          <span>{t.cds.confidenceLevelLabels[medFlags.confidenceLevel]}</span>
                          <bdi dir="ltr">({confidence}%)</bdi>
                        </span>

                        {(med.needsManualVerification || isLowConfidence) && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>
                              {isUrdu ? "دستی تصدیق درکار" : "Needs Manual Verification"}
                            </span>
                          </span>
                        )}

                        {isLocked && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>{t.cds.pendingPharmacistLock}</span>
                          </span>
                        )}

                        {genericMatch && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70 inline-flex items-center gap-1">
                            <Coins className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <bdi dir="ltr">
                              Save PKR {genericMatch.monthlySavingsPKR}/mo ({genericMatch.pakistaniGeneric.split("/")[0].trim()})
                            </bdi>
                          </span>
                        )}
                      </div>

                      {/* Human-in-the-Loop Verification Inline Editor */}
                      {(isEditing || isLowConfidence) && (
                        <div
                          className={`mt-3 p-3 rounded-xl border text-xs ${isLowConfidence
                            ? "bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-100"
                            : "bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                            }`}
                        >
                          {isLowConfidence && !isEditing && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold">
                                Confidence is below 85%. Please verify handwriting before taking.
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditing(idx, med.name, med.strength)}
                                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                              >
                                Verify / Edit Medicine
                              </button>
                            </div>
                          )}

                          {isEditing && (
                            <div className="space-y-2">
                              <p className="font-bold">Verify Medicine (Re-checks safety &amp; savings):</p>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  placeholder="Medicine Name"
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold"
                                />
                                <input
                                  type="text"
                                  value={editStrength}
                                  onChange={(e) => setEditStrength(e.target.value)}
                                  placeholder="Strength"
                                  className="w-full sm:w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold"
                                />
                              </div>
                              {editError && <p className="text-rose-700 dark:text-rose-300 font-semibold">{editError}</p>}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={savingEdit || !editName.trim()}
                                  onClick={() => submitMedicineVerification(idx)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-bold disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{savingEdit ? "Re-checking..." : "Confirm & Re-Check"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingIndex(null)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Food Timing Pill + Time-of-Day Pills */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 font-bold border border-amber-200 dark:border-amber-800/70">
                          <Coffee className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          {med.foodTiming === "before_food"
                            ? t.results.beforeFood
                            : t.results.afterFood}
                        </span>

                        {med.slots.includes("subah") && (
                          <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Sun className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>{t.schedule.slots.subah.name}</span>
                          </span>
                        )}
                        {med.slots.includes("dopehar") && (
                          <span className="px-2.5 py-1 bg-orange-50 dark:bg-orange-950/60 text-orange-900 dark:text-orange-200 border border-orange-200 dark:border-orange-800/70 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Sun className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                            <span>{t.schedule.slots.dopehar.name}</span>
                          </span>
                        )}
                        {med.slots.includes("shaam") && (
                          <span className="px-2.5 py-1 bg-purple-50 dark:bg-purple-950/60 text-purple-900 dark:text-purple-200 border border-purple-200 dark:border-purple-800/70 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Sunset className="w-3 h-3 text-purple-600 dark:text-purple-400 shrink-0" />
                            <span>{t.schedule.slots.shaam.name}</span>
                          </span>
                        )}
                        {med.slots.includes("raat") && (
                          <span className="px-2.5 py-1 bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Moon className="w-3 h-3 text-indigo-300 shrink-0" />
                            <span>{t.schedule.slots.raat.name}</span>
                          </span>
                        )}
                      </div>

                      {/* Instructions */}
                      <div className="mt-3.5 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                          {t.results.instructionsLabel}
                        </p>
                        <p className="text-sm text-slate-800 dark:text-slate-200 font-medium mt-0.5 leading-relaxed">
                          {med.instructions[language] || med.instructions.en}
                        </p>
                      </div>

                      {/* Pakistan Generic Salt Reference Box */}
                      {(pakEntry || genericMatch) && (
                        <div className="mt-3 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 space-y-2 text-start">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5">
                              <FlaskConical className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                              <span>{t.pakMed.referenceBanner}</span>
                            </p>
                            {pakEntry && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 border border-emerald-200 dark:border-emerald-800">
                                <bdi dir="ltr">{t.pakMed.referenceBrandNote(pakEntry.referenceBrandPricePKR)}</bdi>
                              </span>
                            )}
                          </div>

                          {pakEntry && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                              <div className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-emerald-200/60 dark:border-emerald-900/60">
                                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                                  {t.pakMed.activeSalt}
                                </span>
                                <bdi dir="ltr" className="font-bold text-slate-900 dark:text-slate-100">
                                  {pakEntry.activeSalt}
                                </bdi>
                              </div>
                              <div className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-emerald-200/60 dark:border-emerald-900/60">
                                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                                  {t.pakMed.therapeuticClass}
                                </span>
                                <bdi dir="ltr" className="font-semibold text-slate-800 dark:text-slate-200">
                                  {pakEntry.therapeuticClass}
                                </bdi>
                              </div>
                              <div className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-emerald-200/60 dark:border-emerald-900/60">
                                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                                  {t.pakMed.dailyCeiling}
                                </span>
                                <bdi dir="ltr" className="font-semibold text-slate-800 dark:text-slate-200">
                                  {pakEntry.adultDailyCeiling}
                                </bdi>
                              </div>
                            </div>
                          )}

                          {pakEntry && pakEntry.affordablePakistaniGenerics.length > 0 && (
                            <div className="pt-0.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block mb-1">
                                {t.pakMed.localAlternatives}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {pakEntry.affordablePakistaniGenerics.map((alt) => (
                                  <span
                                    key={alt.brandName}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
                                  >
                                    <bdi dir="ltr">
                                      {alt.brandName} (~PKR {alt.estimatedPricePKR})
                                    </bdi>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Lab Biomarker Gradient Range Bars + Reference Disclaimer + Recharts Trends */}
          {record.documentType === "lab_report" && record.biomarkers && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{t.labs.labVaryDisclaimer}</span>
              </div>

              {record.biomarkers.map((bio, idx) => {
                const numVal = typeof bio.value === "number" ? bio.value : parseFloat(bio.value as string);
                const isCrit = bio.status === "Critical";
                const isHigh = bio.status === "High" || isCrit;
                const isLow = bio.status === "Low";

                let markerPercent = 50;
                if (!isNaN(numVal) && bio.normalMin !== undefined && bio.normalMax !== undefined && bio.normalMax > bio.normalMin) {
                  const span = bio.normalMax - bio.normalMin;
                  if (numVal < bio.normalMin) {
                    markerPercent = Math.max(4, 25 - ((bio.normalMin - numVal) / span) * 20);
                  } else if (numVal > bio.normalMax) {
                    markerPercent = Math.min(96, 75 + ((numVal - bio.normalMax) / span) * 20);
                  } else {
                    markerPercent = 25 + ((numVal - bio.normalMin) / span) * 50;
                  }
                }

                const bioFlags = computeBiomarkerReviewFlags(bio);
                const bioNeedsReview =
                  bioFlags.requiresPharmacistReview && record.pharmacistReview?.status !== "approved";

                return (
                  <div
                    key={`bio-${idx}`}
                    className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-slate-900 dark:text-slate-50 text-base">
                            <bdi dir="ltr">{bio.name}</bdi>
                          </h4>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${isCrit
                              ? "bg-rose-600 text-white border-rose-700"
                              : isHigh
                                ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800/70"
                                : isLow
                                  ? "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-200 border-sky-200 dark:border-sky-800/70"
                                  : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70"
                              }`}
                          >
                            {bio.status}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {t.cds.confidenceLevelLabels[bioFlags.confidenceLevel]}{" "}
                            <bdi dir="ltr">({bioFlags.confidence}%)</bdi>
                          </span>
                          {bioNeedsReview && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>{t.cds.requiresReviewFlag}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>
                            {t.labs.labRefLabel}:{" "}
                            <bdi dir="ltr" className="font-semibold text-slate-700 dark:text-slate-300">
                              {bio.referenceRange ||
                                `${bio.normalMin ?? "0"} – ${bio.normalMax ?? "100"} ${bio.unit}`.trim()}
                            </bdi>
                          </span>
                          {bio.panel && bio.panel !== "Other" && (
                            <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[10px] font-bold">
                              <bdi dir="ltr">{bio.panel}</bdi>
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-end">
                          <span className="text-2xl font-black text-slate-900 dark:text-slate-50 font-mono">
                            {bio.value}
                          </span>
                          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 ms-1">{bio.unit}</span>
                        </div>
                        <TTSButton
                          text={`${bio.name}: ${bio.value} ${bio.unit}. Status is ${bio.status}. ${bio.interpretation[language] || bio.interpretation.en
                            }`}
                          size="sm"
                          label="Listen"
                        />
                      </div>
                    </div>

                    <div className="mt-4 mb-2">
                      <div className="relative h-3 w-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-rose-500 shadow-inner">
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-slate-950 dark:bg-white border-2 border-white dark:border-slate-950 shadow-md ring-2 ring-slate-900/20 dark:ring-white/30 transition-all"
                          style={{ left: `${markerPercent}%` }}
                          title={`${bio.value} ${bio.unit}`}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1.5">
                        <span>{isUrdu ? "کم" : "Low"}</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {isUrdu ? "نارمل حد" : "Healthy Target"}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          {isUrdu ? "زیادہ / تشویشناک" : "High / Critical"}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 font-medium leading-relaxed">
                      {bio.interpretation[language] || bio.interpretation.en}
                    </p>
                  </div>
                );
              })}

              <LabTrendsCard
                patientId={record.patientId}
                currentRecord={record}
                patientName={patientShortName}
              />
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: Scannable Pakistani DRAP Generics & Monthly PKR Savings Cards */}
      {activeSubTab === "generics" && record.generics && (
        <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-50 text-lg flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {isUrdu
                    ? "ڈریپ (DRAP) سے منظور شدہ پاکستانی متبادل ادویات"
                    : "DRAP-Approved Pakistani Generic Equivalents"}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isUrdu
                  ? "مقامی معیاری متبادل ادویات جو ماہانہ علاج کے اخراجات کم کرتی ہیں۔"
                  : "Bioequivalent local brands that reduce monthly household medicine bills."}
              </p>
            </div>
            {record.totalMonthlySavingsPKR ? (
              <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/60 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 text-end shrink-0">
                <span className="text-[11px] text-emerald-800 dark:text-emerald-200 font-bold uppercase tracking-wider block">
                  {isUrdu ? "ممکنہ ماہانہ بچت" : "Monthly Household Savings"}
                </span>
                <bdi dir="ltr" className="text-xl font-black text-emerald-700 dark:text-emerald-300 font-mono block">
                  PKR {record.totalMonthlySavingsPKR.toLocaleString()} / mo
                </bdi>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {record.generics.map((gen, idx) => (
              <div
                key={`gen-${idx}`}
                className="rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 hover:bg-white dark:hover:bg-slate-900 hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {isUrdu ? "تجویز کردہ برانڈ" : "Prescribed Brand"}
                      </span>
                      <h4 className="font-extrabold text-slate-900 dark:text-slate-50 text-base">
                        <bdi dir="ltr">{gen.prescribedBrand}</bdi>
                      </h4>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        <bdi dir="ltr">{gen.activeMolecule}</bdi>
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70 shrink-0 font-mono">
                      <bdi dir="ltr">
                        {isUrdu ? `بچت Rs. ${gen.monthlySavingsPKR}` : `Save Rs. ${gen.monthlySavingsPKR}`}
                      </bdi>
                    </span>
                  </div>

                  <div className="mt-3 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/70">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
                      {isUrdu ? "مقامی متبادل دوا" : "Recommended Local Generic"}
                    </span>
                    <p className="font-bold text-emerald-900 dark:text-emerald-100 text-sm mt-0.5">
                      <bdi dir="ltr">{gen.pakistaniGeneric}</bdi>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{gen.drapApprovedNotes}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70 dark:border-slate-800 font-mono">
                  <span className="text-slate-500 dark:text-slate-400 line-through">
                    {isUrdu ? "برانڈ:" : "Brand:"} <bdi dir="ltr">Rs. {gen.originPricePKR}</bdi>
                  </span>
                  <span className="font-extrabold text-slate-900 dark:text-slate-50">
                    {isUrdu ? "متبادل:" : "Generic:"} <bdi dir="ltr">Rs. {gen.genericPricePKR}</bdi>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prescription Diff & Versioned Change Detection Card */}
      {record.prescriptionDiff && record.prescriptionDiff.length > 0 && (
        <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70">
                <GitCompare className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-slate-50 text-base">
                    Prescription Versioning &amp; Change Detection
                  </h4>
                  {record.prescriptionVersion && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-extrabold bg-slate-900 dark:bg-teal-950 text-white dark:text-teal-200 border border-slate-700 dark:border-teal-800/70">
                      {record.prescriptionVersion}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detects added, removed/stopped, dosage-changed &amp; frequency-changed medicines vs. prior history
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {record.prescriptionDiff.map((diff, idx) => {
              const badgeStyle =
                diff.status === "duplicate_therapy" || diff.status === "removed"
                  ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800/70"
                  : diff.status === "dosage_increased" ||
                    diff.status === "dosage_decreased" ||
                    diff.status === "frequency_changed" ||
                    diff.status === "changed"
                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70"
                    : diff.status === "continued"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70"
                      : "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-200 border-sky-200 dark:border-sky-800/70";
              const badgeLabel =
                diff.status === "duplicate_therapy"
                  ? "Duplicate Therapy"
                  : diff.status === "removed"
                    ? "Removed / Stopped"
                    : diff.status === "dosage_increased"
                      ? "Dosage Increased"
                      : diff.status === "dosage_decreased"
                        ? "Dosage Decreased"
                        : diff.status === "frequency_changed"
                          ? "Frequency Changed"
                          : diff.status === "changed"
                            ? "Changed"
                            : diff.status === "continued"
                              ? "Continued"
                              : "Added";

              return (
                <div
                  key={`diff-${idx}`}
                  className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-50 text-sm">
                      {diff.medicineName} {diff.strength}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${badgeStyle}`}>
                      {badgeLabel}
                    </span>
                  </div>
                  {diff.previousReference && (
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Prior Active: {diff.previousReference}
                    </p>
                  )}
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{diff.notes}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Caregiver & Doctor Emergency Alert Card */}
      <CaregiverEmergencyCard record={record} />

      {/* Collapsible Clinical Verification Audit Log */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs overflow-hidden">
        <button
          type="button"
          data-compact-btn
          aria-expanded={auditOpen}
          onClick={() => setAuditOpen((prev) => !prev)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="inline-flex items-center gap-2 font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
            <ClipboardList className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
            <span>{t.cds.auditTrailTitle}</span>
            <bdi
              dir="ltr"
              className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-600 dark:text-slate-300"
            >
              {recordAuditTrail.length}
            </bdi>
          </span>
          {auditOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {auditOpen && (
          <div className="p-4 sm:p-5 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] space-y-2.5 text-xs">
            {recordAuditTrail.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">{t.cds.noRecordAuditEntries}</p>
            ) : (
              recordAuditTrail.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800/80 font-semibold text-[10px]">
                        {entry.action === "approved_signoff"
                          ? t.queue.signOffTag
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

      {/* Doctor Questions Checklist */}
      {record.doctorQuestions && (
        <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/70">
              <HelpCircle className="w-4 h-4" />
            </div>
            <h4 className="font-bold text-slate-900 dark:text-slate-50 text-base">
              {isUrdu
                ? "ڈاکٹر سے پوچھنے کے لیے اہم سوالات"
                : isRoman
                  ? "Doctor se poochne ke liye zaroori sawalat"
                  : "Smart Questions to Ask Your Doctor"}
            </h4>
          </div>
          <ul className="space-y-2 text-sm text-slate-800 dark:text-slate-200 font-medium">
            {(record.doctorQuestions[language] || record.doctorQuestions.en).map((q, i) => (
              <li
                key={`dq-${i}`}
                className="flex items-start gap-2.5 bg-slate-50/70 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800"
              >
                <span className="w-5 h-5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-xs flex items-center justify-center shrink-0 font-bold mt-0.5">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{q}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
