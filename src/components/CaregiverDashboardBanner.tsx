"use client";

import React, { useState, useEffect } from "react";
import {
  HeartHandshake,
  BellRing,
  Share2,
  ShieldAlert,
  Check,
  Clock,
  Printer
} from "lucide-react";
import { DocumentAnalysisResult, MedicationScheduleItem, PatientProfile } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { getLocalizedRedFlagLevel, getLocalizedSeverity, getTranslations } from "@/lib/i18n";
import { localizeAllergy, localizePatientName } from "@/lib/clinicalUrdu";
import { openPrintableClinicalReport } from "@/lib/reportGenerator";

interface CaregiverDashboardBannerProps {
  onOpenSchedule?: () => void;
}

export const CaregiverDashboardBanner: React.FC<CaregiverDashboardBannerProps> = ({ onOpenSchedule }) => {
  const { activePatientId, language } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);

  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [schedules, setSchedules] = useState<MedicationScheduleItem[]>([]);
  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/db?type=all&patientId=${encodeURIComponent(activePatientId)}`)
      .then((r) => r.json())
      .then((d) => {
        const foundPatient =
          (d.patients || []).find((p: PatientProfile) => p.id === activePatientId) || d.patients?.[0];
        if (foundPatient) setPatient(foundPatient);
        if (d.schedules) setSchedules(d.schedules);
        if (d.records) setRecords(d.records);
      })
      .catch(() => {
        // Non-blocking load error
      });
  }, [activePatientId]);

  const pendingDoses = schedules.filter((s) => !s.taken);
  const takenDoses = schedules.filter((s) => s.taken);
  const adherence = schedules.length > 0 ? Math.round((takenDoses.length / schedules.length) * 100) : 100;
  const latestAlerts = records.flatMap((r) => r.redFlags || []).slice(0, 3);
  const latestInteractions = records.flatMap((r) => r.interactions || []).filter((i) => i.severity === "HIGH");

  const exportWhatsAppCarePlan = async () => {
    const lines = [
      `👨‍👩‍👧 *SEHATSCRIBE FAMILY CAREGIVER REPORT*`,
      `Patient: ${patient?.name || "Patient"}${patient?.age ? ` (${patient.age}y)` : ""}`,
      `Allergies: ${patient?.allergies.join(", ") || "None"}`,
      `Today's Adherence: ${adherence}% (${takenDoses.length}/${schedules.length} doses taken)`,
      ``,
      pendingDoses.length > 0
        ? `⏰ *MISSED / PENDING DOSES TODAY:*\n${pendingDoses
            .map((p) => `• ${p.medicineName} [${p.slot.toUpperCase()}] — ${p.instructionsRoman}`)
            .join("\n")}`
        : `✅ All scheduled doses for today have been taken!`,
      latestInteractions.length > 0
        ? `\n🚨 *HIGH-RISK SAFETY ALERTS:*\n${latestInteractions
            .map((i) => `• ${i.drugsInvolved.join(" + ")}: ${i.recommendation.roman_urdu}`)
            .join("\n")}`
        : ``,
      ``,
      `_Shared via SehatScribe PK Caregiver Portal_`
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      showToast({
        variant: "success",
        title: t.caregiverBanner.whatsappCopied,
        message: t.caregiverBanner.whatsappShare
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast({
        variant: "error",
        title: "Clipboard Error",
        message: "Could not access clipboard. Check browser permissions."
      });
    }
  };

  return (
    <section className="mb-6 bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] border-s-4 border-s-[#0D9488] shadow-2xs space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800/70 shrink-0">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-start">
            <span className="inline-block text-[11px] font-bold text-[#0D9488] dark:text-teal-200 bg-teal-50 dark:bg-teal-950/70 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800/70">
              {t.caregiverBanner.badge}
            </span>
            <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {localizePatientName(patient?.name || t.common.patient, language)} — {t.caregiverBanner.headingSuffix}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.caregiverBanner.subtitle(adherence)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={exportWhatsAppCarePlan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            {copied ? <Check className="w-4 h-4 shrink-0" /> : <Share2 className="w-4 h-4 shrink-0" />}
            <span>{copied ? t.caregiverBanner.whatsappCopied : t.caregiverBanner.whatsappShare}</span>
          </button>
          {records[0] && (
            <button
              type="button"
              onClick={() => {
                const outcome = openPrintableClinicalReport(records[0], patient, schedules);
                if (outcome.popupBlocked) {
                  showToast({
                    variant: "warning",
                    title: "Popup Blocked",
                    message: "Print popup was blocked by your browser — downloaded the HTML clinical report instead."
                  });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
            >
              <Printer className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span>{t.caregiverBanner.downloadReport}</span>
            </button>
          )}
          {onOpenSchedule && (
            <button
              type="button"
              onClick={onOpenSchedule}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] text-xs font-semibold border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
            >
              <Clock className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span>{t.caregiverBanner.openSchedule}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-start">
        {/* Pending / Missed-Dose Alerts */}
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/70 space-y-2">
          <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{t.caregiverBanner.pendingTitle(pendingDoses.length)}</span>
          </span>
          {pendingDoses.length === 0 ? (
            <p className="text-emerald-800 dark:text-emerald-300 font-semibold leading-relaxed">
              {t.caregiverBanner.allDosesDone}
            </p>
          ) : (
            <ul className="space-y-1.5 text-amber-950 dark:text-amber-100 font-medium">
              {pendingDoses.slice(0, 4).map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-1.5">
                  <span>•</span>
                  <strong className="font-bold">
                    <bdi dir="ltr">{d.medicineName}</bdi>
                  </strong>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800">
                    {t.schedule.slots[d.slot].name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Emergency Red-Flag Summary */}
        <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/70 space-y-2">
          <span className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{t.caregiverBanner.redFlagsTitle(latestAlerts.length + latestInteractions.length)}</span>
          </span>
          {latestAlerts.length === 0 && latestInteractions.length === 0 ? (
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.caregiverBanner.noEmergencyAlerts}
            </p>
          ) : (
            <ul className="space-y-2 text-rose-900 dark:text-rose-100 font-medium">
              {latestInteractions.slice(0, 2).map((i, idx) => (
                <li key={`ci-${idx}`} className="flex flex-wrap items-center gap-1.5 leading-relaxed">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white shrink-0">
                    {getLocalizedSeverity("HIGH", language)}
                  </span>
                  <bdi dir="ltr" className="font-semibold">
                    {i.drugsInvolved.join(" + ")}
                  </bdi>
                </li>
              ))}
              {latestAlerts.slice(0, 2).map((f, idx) => (
                <li key={`cf-${idx}`} className="flex flex-wrap items-start gap-1.5 leading-relaxed">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 shrink-0 mt-0.5">
                    {getLocalizedRedFlagLevel(f.level, language)}
                  </span>
                  <span>{f.title[language] || f.title.en}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Documented Allergies & Adherence */}
        <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <span className="font-bold text-slate-600 dark:text-slate-400 block">
            {t.caregiverBanner.allergiesTitle}
          </span>
          <p className="text-[#0F172A] dark:text-[#F1F5F9] font-bold text-base flex flex-wrap items-center gap-1.5">
            <span>{t.caregiverBanner.adherenceSummary(adherence)}</span>
            <bdi dir="ltr" className="font-mono text-sm text-slate-500 dark:text-slate-400">
              ({takenDoses.length}/{schedules.length})
            </bdi>
          </p>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong>{t.caregiverBanner.allergiesLabel}</strong>{" "}
            {patient?.allergies.length ? (
              patient.allergies
                .map((a) => localizeAllergy(a, language))
                .join(language === "urdu" ? "، " : ", ")
            ) : (
              t.common.noneRecorded
            )}
          </p>
        </div>
      </div>
    </section>
  );
};
