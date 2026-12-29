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
import { openPrintableClinicalReport } from "@/lib/reportGenerator";

interface CaregiverDashboardBannerProps {
  onOpenSchedule?: () => void;
}

export const CaregiverDashboardBanner: React.FC<CaregiverDashboardBannerProps> = ({ onOpenSchedule }) => {
  const { activePatientId, language } = useAccessibility();
  const { showToast } = useToast();
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [schedules, setSchedules] = useState<MedicationScheduleItem[]>([]);
  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/db?type=all&patientId=${activePatientId}`)
      .then((r) => r.json())
      .then((d) => {
        const foundPatient = (d.patients || []).find((p: PatientProfile) => p.id === activePatientId) || d.patients?.[0];
        if (foundPatient) setPatient(foundPatient);
        if (d.schedules) setSchedules(d.schedules);
        if (d.records) setRecords(d.records);
      })
      .catch(() => {
        // Ignore non-blocking load errors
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
        title: "Care Plan Copied",
        message: "Caregiver WhatsApp care plan copied to clipboard."
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast({
        variant: "error",
        title: "Clipboard Copy Failed",
        message: "Could not access clipboard. Check browser permissions."
      });
    }
  };

  return (
    <section className="mb-6 bg-white dark:bg-slate-900/90 rounded-2xl p-5 sm:p-6 border border-teal-200 dark:border-teal-800/70 border-s-4 border-s-teal-600 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70 shrink-0">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/70 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800/70">
              Caregiver Family Command View
            </span>
            <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
              {patient?.name || "Active Patient"} — Adherence &amp; Emergency Monitoring
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live family adherence ({adherence}%), missed/pending dose alerts &amp; 1-click WhatsApp care plan export.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={exportWhatsAppCarePlan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-bold shadow-xs transition-all"
          >
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            <span>{copied ? "Care Plan Copied!" : "1-Click WhatsApp Care Plan"}</span>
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors"
            >
              <Printer className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Download Clinical Report</span>
            </button>
          )}
          {onOpenSchedule && (
            <button
              type="button"
              onClick={onOpenSchedule}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors"
            >
              <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Open Pill Schedule</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 space-y-1.5">
          <span className="font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            Pending / Missed-Dose Alerts ({pendingDoses.length})
          </span>
          {pendingDoses.length === 0 ? (
            <p className="text-emerald-800 dark:text-emerald-300 font-semibold">All today&apos;s doses completed!</p>
          ) : (
            <ul className="space-y-1 text-amber-950 dark:text-amber-100 font-medium">
              {pendingDoses.slice(0, 4).map((d) => (
                <li key={d.id}>
                  • <strong>{d.medicineName}</strong> ({d.slot.toUpperCase()})
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 space-y-1.5">
          <span className="font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            Emergency Red-Flag Summary ({latestAlerts.length + latestInteractions.length})
          </span>
          {latestAlerts.length === 0 && latestInteractions.length === 0 ? (
            <p className="text-slate-600 dark:text-slate-400">No emergency alerts active.</p>
          ) : (
            <ul className="space-y-1 text-rose-900 dark:text-rose-100 font-medium">
              {latestInteractions.slice(0, 2).map((i, idx) => (
                <li key={`ci-${idx}`}>• [HIGH] {i.drugsInvolved.join(" + ")}</li>
              ))}
              {latestAlerts.slice(0, 2).map((f, idx) => (
                <li key={`cf-${idx}`}>• [{f.level}] {f.title[language] || f.title.en}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
            Documented Allergies &amp; Adherence
          </span>
          <p className="text-slate-900 dark:text-slate-50 font-bold text-base font-mono">
            {adherence}% Adherence ({takenDoses.length}/{schedules.length})
          </p>
          <p className="text-slate-600 dark:text-slate-300">
            <strong>Allergies:</strong> {patient?.allergies.join(", ") || "None recorded"}
          </p>
        </div>
      </div>
    </section>
  );
};
