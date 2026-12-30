"use client";

import React, { useState, useEffect } from "react";
import {
  Sun,
  Sunset,
  Moon,
  Coffee,
  Check,
  Share2,
  Printer
} from "lucide-react";
import { MedicationScheduleItem } from "@/lib/types";
import { TTSButton } from "./TTSButton";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { getTranslations } from "@/lib/i18n";
import { localizePatientName, localizePatientShortName } from "@/lib/clinicalUrdu";

export const ScheduleView: React.FC = () => {
  const { language, activePatientId, activePatient } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);

  const [scheduleItems, setScheduleItems] = useState<MedicationScheduleItem[]>([]);
  const [loadedPatientId, setLoadedPatientId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isLoading = loadedPatientId !== activePatientId;
  const patientDisplayName = localizePatientName(activePatient?.name || t.common.patient, language);
  const patientShortName = localizePatientShortName(activePatient?.name || t.common.patient, language);

  useEffect(() => {
    let cancelled = false;
    async function fetchSchedules() {
      try {
        const res = await fetch(
          `/api/db?type=schedules&patientId=${encodeURIComponent(activePatientId)}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `Failed to load schedule (HTTP ${res.status}).`);
        }
        if (!cancelled) {
          setScheduleItems(Array.isArray(data.schedules) ? data.schedules : []);
          setLoadedPatientId(activePatientId);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadedPatientId(activePatientId);
          showToast({
            variant: "error",
            title: "Schedule Load Failed",
            message: err instanceof Error ? err.message : "Could not load today's medication schedule."
          });
        }
      }
    }
    void fetchSchedules();
    return () => {
      cancelled = true;
    };
  }, [activePatientId, showToast]);

  const toggleTaken = async (id: string) => {
    if (togglingId === id) return;
    const previousItems = scheduleItems;
    setTogglingId(id);
    setScheduleItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, taken: !item.taken } : item))
    );

    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggleSchedule", scheduleId: id })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.item) {
        throw new Error(data?.error || `Unable to update dose status (HTTP ${res.status}).`);
      }
      setScheduleItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, taken: data.item.taken, takenAt: data.item.takenAt } : item
        )
      );
    } catch (err) {
      setScheduleItems(previousItems);
      showToast({
        variant: "error",
        title: "Dose Update Failed",
        message: err instanceof Error ? err.message : "Failed to save dose status. Changes were reverted."
      });
    } finally {
      setTogglingId(null);
    }
  };

  const slots: ("subah" | "dopehar" | "shaam" | "raat")[] = ["subah", "dopehar", "shaam", "raat"];

  const slotLabels = {
    subah: {
      name: t.schedule.slots.subah.name,
      time: t.schedule.slots.subah.time,
      icon: Sun,
      accent:
        "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/70"
    },
    dopehar: {
      name: t.schedule.slots.dopehar.name,
      time: t.schedule.slots.dopehar.time,
      icon: Sun,
      accent:
        "bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-900/70"
    },
    shaam: {
      name: t.schedule.slots.shaam.name,
      time: t.schedule.slots.shaam.time,
      icon: Sunset,
      accent:
        "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900/70"
    },
    raat: {
      name: t.schedule.slots.raat.name,
      time: t.schedule.slots.raat.time,
      icon: Moon,
      accent:
        "bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-indigo-300 border-[#E2E8F0] dark:border-slate-700"
    }
  };

  const total = scheduleItems.length;
  const takenCount = scheduleItems.filter((s) => s.taken).length;
  const adherence = total > 0 ? Math.round((takenCount / total) * 100) : 100;

  const copyForWhatsApp = async () => {
    let text = `📋 *SEHATSCRIBE CARE PLAN — ${patientDisplayName.toUpperCase()}*\n`;
    text += `Date: ${new Date().toLocaleDateString("en-PK")}\n\n`;

    for (const slot of slots) {
      const items = scheduleItems.filter((i) => i.slot === slot);
      if (items.length > 0) {
        text += `⏰ *${slotLabels[slot].name.toUpperCase()} (${slotLabels[slot].time})*:\n`;
        for (const it of items) {
          const foodLabel =
            it.timing === "before_food" ? t.schedule.beforeFood : t.schedule.afterFood;
          const instr =
            language === "urdu"
              ? it.instructionsUrdu
              : language === "roman_urdu"
                ? it.instructionsRoman
                : it.instructionsEnglish;
          text += `• ${it.medicineName} (${it.dosage}) - ${foodLabel}\n  _${instr}_\n`;
        }
        text += `\n`;
      }
    }
    text += `_Generated by SehatScribe PK_`;

    let copySucceeded = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copySucceeded = true;
      } else if (typeof document !== "undefined") {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        copySucceeded = document.execCommand("copy");
        document.body.removeChild(textarea);
      }
    } catch {
      if (typeof document !== "undefined") {
        try {
          const textarea = document.createElement("textarea");
          textarea.value = text;
          textarea.setAttribute("readonly", "");
          textarea.style.position = "fixed";
          textarea.style.opacity = "0";
          document.body.appendChild(textarea);
          textarea.select();
          copySucceeded = document.execCommand("copy");
          document.body.removeChild(textarea);
        } catch {
          copySucceeded = false;
        }
      }
    }

    if (copySucceeded) {
      setCopied(true);
      showToast({
        variant: "success",
        title: t.schedule.whatsappCopied,
        message: `${patientShortName}`
      });
      setTimeout(() => setCopied(false), 2500);
    } else {
      showToast({
        variant: "error",
        title: "Clipboard Copy Failed",
        message: "Clipboard permission was denied. Use Print Chart to export or allow clipboard access."
      });
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse" aria-label={t.common.loading}>
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B] space-y-4">
          <div className="h-6 w-64 max-w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800/80" />
        </div>
        <div className="space-y-4">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B] space-y-3"
            >
              <div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Calm Header + Visual Adherence Progress Bar + WhatsApp Share */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="text-start">
            <span className="inline-block text-[11px] font-semibold text-[#0D9488] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800/80">
              {t.schedule.badge}
            </span>
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-2 tracking-tight">
              {t.schedule.title(patientShortName)}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {t.schedule.subtitle(patientShortName)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
            <button
              onClick={copyForWhatsApp}
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-semibold text-xs transition-colors"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>{copied ? t.schedule.whatsappCopied : t.schedule.whatsappShare}</span>
            </button>

            <button
              onClick={handlePrint}
              type="button"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] font-semibold text-xs border border-[#E2E8F0] dark:border-[#1E293B] transition-colors"
            >
              <Printer className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>{t.schedule.printChart}</span>
            </button>
          </div>
        </div>

        {/* Visual Adherence Progress Bar */}
        <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold gap-2">
            <span className="text-slate-600 dark:text-slate-300">
              {t.schedule.adherenceProgress(takenCount, total)}
            </span>
            <bdi dir="ltr" className="font-mono font-bold text-[#0D9488] dark:text-teal-400 shrink-0">
              {adherence}%
            </bdi>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0D9488] transition-all duration-500"
              style={{ width: `${adherence}%` }}
            />
          </div>
        </div>
      </div>

      {/* Calm Timeline Grouped by Morning / Afternoon / Evening / Night */}
      <div className="space-y-4">
        {slots.map((slotKey) => {
          const cfg = slotLabels[slotKey];
          const SlotIcon = cfg.icon;
          const items = scheduleItems.filter((i) => i.slot === slotKey);

          return (
            <section
              key={slotKey}
              className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-4"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2.5 rounded-xl border shrink-0 ${cfg.accent}`}>
                    <SlotIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 text-start">
                    <h3 className="font-bold text-sm sm:text-base text-[#0F172A] dark:text-[#F1F5F9]">
                      {cfg.name}
                    </h3>
                    <bdi dir="ltr" className="text-xs font-mono text-slate-500 dark:text-slate-400 block">
                      {cfg.time}
                    </bdi>
                  </div>
                </div>
                <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E293B] shrink-0">
                  {items.length} {items.length === 1 ? t.schedule.doseSingular : t.schedule.dosePlural}
                </span>
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 py-3 text-start">
                  {t.schedule.noMedsSlot(cfg.name)}
                </p>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        item.taken
                          ? "bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/60"
                          : "bg-[#F8FAFC] dark:bg-[#0B1120] border-[#E2E8F0] dark:border-[#1E293B]"
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 text-start">
                        {/* Large Accessible Checkbox Control */}
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.taken}
                          aria-label={`${item.medicineName} ${item.taken ? t.schedule.takenBadge : t.schedule.pendingBadge}`}
                          disabled={togglingId === item.id}
                          onClick={() => toggleTaken(item.id)}
                          className={`mt-0.5 w-11 h-11 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 disabled:opacity-50 ${
                            item.taken
                              ? "bg-[#0D9488] border-[#0D9488] text-white"
                              : "bg-white dark:bg-[#111827] border-slate-300 dark:border-slate-600 hover:border-[#0D9488] text-transparent"
                          }`}
                        >
                          <Check className="w-5 h-5 stroke-[2.75]" />
                        </button>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <bdi
                              dir="ltr"
                              className={`font-bold text-sm sm:text-base text-[#0F172A] dark:text-[#F1F5F9] ${
                                item.taken ? "line-through opacity-70" : ""
                              }`}
                            >
                              {item.medicineName}
                            </bdi>
                            <bdi
                              dir="ltr"
                              className="text-[11px] px-2 py-0.5 rounded-md font-semibold bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E293B]"
                            >
                              {item.dosage}
                            </bdi>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              <Coffee className="w-3 h-3 shrink-0" />
                              <span>
                                {item.timing === "before_food"
                                  ? t.schedule.beforeFood
                                  : t.schedule.afterFood}
                              </span>
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {language === "urdu"
                              ? item.instructionsUrdu
                              : language === "roman_urdu"
                              ? item.instructionsRoman
                              : item.instructionsEnglish}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 shrink-0 ps-14 sm:ps-0">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                            item.taken
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/70"
                              : "bg-white dark:bg-[#111827] text-slate-500 dark:text-slate-400 border-[#E2E8F0] dark:border-[#1E293B]"
                          }`}
                        >
                          {item.taken ? t.schedule.takenBadge : t.schedule.pendingBadge}
                        </span>
                        <TTSButton
                          text={`${item.medicineName}. ${
                            language === "urdu"
                              ? item.instructionsUrdu
                              : language === "roman_urdu"
                                ? item.instructionsRoman
                                : item.instructionsEnglish
                          }`}
                          size="sm"
                          label={t.common.listen}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
