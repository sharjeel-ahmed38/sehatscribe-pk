"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  HeartPulse,
  Sun,
  Moon,
  Eye,
  Type,
  SlidersHorizontal,
  Cpu,
  CalendarCheck2,
  ClipboardCheck,
  FolderHeart,
  BarChart3,
  HeartHandshake,
  Stethoscope,
  Users,
  ChevronDown,
  X
} from "lucide-react";
import { useAccessibility } from "@/lib/accessibilityContext";
import { getTranslations } from "@/lib/i18n";
import { localizePatientShortName } from "@/lib/clinicalUrdu";
import { Language } from "@/lib/types";

export type AppTab =
  | "workspace"
  | "patients"
  | "schedule"
  | "queue"
  | "analytics"
  | "history"
  | "impact";

interface HeaderProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  const {
    language,
    setLanguage,
    role,
    setRole,
    darkMode,
    toggleDarkMode,
    highContrast,
    toggleHighContrast,
    elderlyMode,
    toggleElderlyMode,
    activePatientId,
    setActivePatientId,
    patients,
    activePatient
  } = useAccessibility();

  const t = getTranslations(language);
  const [displayOpen, setDisplayOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!displayOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setDisplayOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDisplayOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [displayOpen]);

  const primaryTabs: {
    id: AppTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
      {
        id: "workspace",
        label: t.header.workspaceTab,
        mobileLabel: t.header.mobileWorkspace,
        icon: Cpu
      },
      {
        id: "patients",
        label: t.header.patientsTab,
        mobileLabel: t.header.mobilePatients,
        icon: Users
      },
      {
        id: "schedule",
        label: t.header.scheduleTab,
        mobileLabel: t.header.mobileSchedule,
        icon: CalendarCheck2
      },
      {
        id: "queue",
        label: t.header.queueTab,
        mobileLabel: t.header.mobileQueue,
        icon: ClipboardCheck
      },
      {
        id: "analytics",
        label: t.header.analyticsTab,
        mobileLabel: t.header.mobileAnalytics,
        icon: BarChart3
      }
    ];

  const isPharmacist = role === "pharmacist";
  const isUrdu = language === "urdu";
  const patientShortLabel = activePatient
    ? `${localizePatientShortName(activePatient.name, language)} • ${activePatient.age}${isUrdu ? " سال" : "y"}`
    : t.common.loading;

  return (
    <>
      {/* Single-Row Sticky Clinical App Bar (h-16) */}
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] transition-colors">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left / Start: Brand Mark + Primary Pill Navigation Tabs */}
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <button
              type="button"
              data-compact-btn
              onClick={() => setActiveTab("workspace")}
              className="flex items-center gap-2.5 text-start focus:outline-none shrink-0 group"
            >
              <div className="w-9 h-9 rounded-xl bg-[#0D9488] flex items-center justify-center text-white shadow-xs group-hover:bg-teal-700 transition-colors shrink-0">
                <HeartPulse className="w-5 h-5" />
              </div>
              <bdi
                dir="ltr"
                className="font-bold text-base tracking-tight text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap"
              >
                SehatScribe <span className="text-[#0D9488] dark:text-teal-400">PK</span>
              </bdi>
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden md:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]"
            >
              {primaryTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-compact-btn
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg font-semibold transition-all whitespace-nowrap leading-normal ${isUrdu ? "text-[13px]" : "text-xs"} ${active
                      ? "bg-white dark:bg-[#1E293B] text-[#0D9488] dark:text-teal-300 shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {tab.id === "queue" ? (
                      <>
                        <span className="hidden xl:inline">{tab.label}</span>
                        <span className="xl:hidden">{tab.mobileLabel}</span>
                      </>
                    ) : (
                      <span>{tab.label}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right / End: Patient Switcher, 1-Click Role Toggle, EN / اردو Toggle, Display Popover */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Patient Switcher Dropdown */}
            <div className="relative hidden sm:flex items-center">
              <Users className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 absolute start-2.5 pointer-events-none" />
              <select
                aria-label={t.header.patientProfile}
                value={activePatient?.id || activePatientId}
                onChange={(e) => setActivePatientId(e.target.value)}
                data-compact-btn
                dir={isUrdu ? "rtl" : "ltr"}
                className={`appearance-none h-9 ps-8 pe-7 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-slate-300 dark:hover:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30 cursor-pointer max-w-[175px] truncate leading-normal ${isUrdu ? "text-[13px]" : "text-xs"}`}
              >
                {patients.length === 0 ? (
                  <option value={activePatientId}>{patientShortLabel}</option>
                ) : (
                  patients.map((p) => {
                    const shortName = localizePatientShortName(p.name, language);
                    return (
                      <option key={p.id} value={p.id}>
                        {shortName} • {p.age}{isUrdu ? " سال" : "y"}
                      </option>
                    );
                  })
                )}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute end-2 pointer-events-none" />
            </div>

            {/* 1-Click Role Switcher (Caregiver / Pharmacist) */}
            <button
              type="button"
              data-compact-btn
              onClick={() => setRole(isPharmacist ? "caregiver" : "pharmacist")}
              title={t.header.clinicalRole}
              className={`hidden md:inline-flex items-center gap-1.5 h-9 px-3 py-1.5 rounded-xl font-semibold border transition-all whitespace-nowrap leading-normal ${isUrdu ? "text-[13px]" : "text-xs"} ${isPharmacist
                ? "bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border-teal-200 dark:border-teal-800"
                : "bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-300 dark:hover:border-teal-700"
                }`}
            >
              {isPharmacist ? (
                <Stethoscope className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <HeartHandshake className="w-3.5 h-3.5 shrink-0 text-[#0D9488] dark:text-teal-400" />
              )}
              <span>{isPharmacist ? t.common.pharmacist : t.common.caregiver}</span>
            </button>

            {/* Compact EN / اردو Pill Toggle */}
            <div
              role="group"
              aria-label={t.header.readingScript}
              className="inline-flex items-center h-9 p-0.5 rounded-xl bg-slate-100 dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B]"
            >
              <button
                type="button"
                data-compact-btn
                onClick={() => setLanguage("en")}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-all ${language !== "urdu"
                  ? "bg-white dark:bg-[#1E293B] text-[#0D9488] dark:text-teal-300 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                  }`}
              >
                <bdi dir="ltr">EN</bdi>
              </button>
              <button
                type="button"
                data-compact-btn
                onClick={() => setLanguage("urdu")}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold font-urdu transition-all flex items-center ${language === "urdu"
                  ? "bg-white dark:bg-[#1E293B] text-[#0D9488] dark:text-teal-300 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                  }`}
              >
                اردو
              </button>
            </div>

            {/* Single Display Popover Button */}
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                data-compact-btn
                onClick={() => setDisplayOpen((prev) => !prev)}
                aria-expanded={displayOpen}
                aria-haspopup="dialog"
                aria-label={t.header.display}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 py-1.5 rounded-xl font-semibold border transition-all whitespace-nowrap leading-normal ${isUrdu ? "text-[13px]" : "text-xs"} ${displayOpen || darkMode || highContrast || elderlyMode
                  ? "bg-teal-50/80 dark:bg-[#111827] text-[#0D9488] dark:text-teal-300 border-teal-200 dark:border-teal-800/80"
                  : "bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border-[#E2E8F0] dark:border-[#1E293B] hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t.header.display}</span>
              </button>

              {displayOpen && (
                <div
                  role="dialog"
                  aria-label={t.header.displayTitle}
                  className="absolute end-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] shadow-xl p-4 space-y-4 z-50 animate-fadeIn text-start"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] pb-2.5">
                    <span className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {t.header.displayTitle}
                    </span>
                    <button
                      type="button"
                      data-compact-btn
                      onClick={() => setDisplayOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={t.common.dismiss}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Mobile Patient & Role controls inside popover on small screens */}
                  <div className="space-y-2 sm:hidden">
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t.header.patientProfile}
                    </label>
                    <select
                      dir="ltr"
                      value={activePatient?.id || activePatientId}
                      onChange={(e) => setActivePatientId(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                    >
                      {patients.length === 0 ? (
                        <option value={activePatientId}>{patientShortLabel}</option>
                      ) : (
                        patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.age}y)
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-2 md:hidden">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t.header.clinicalRole}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: "caregiver", label: t.common.caregiver },
                          { id: "pharmacist", label: t.common.pharmacist }
                        ] as const
                      ).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          data-compact-btn
                          onClick={() => setRole(r.id)}
                          className={`py-1.5 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${role === r.id
                            ? "bg-[#0D9488] text-white border-[#0D9488]"
                            : "bg-slate-50 dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B]"
                            }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Independent Display Toggles */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      data-compact-btn
                      onClick={toggleDarkMode}
                      aria-pressed={darkMode}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {darkMode ? (
                          <Moon className="w-4 h-4 text-teal-400 shrink-0" />
                        ) : (
                          <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                        <span>{t.header.darkMode}</span>
                      </span>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${darkMode ? "bg-[#0D9488] justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                          }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>

                    <button
                      type="button"
                      data-compact-btn
                      onClick={toggleHighContrast}
                      aria-pressed={highContrast}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        <Eye className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span>{t.header.highContrast}</span>
                      </span>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${highContrast ? "bg-[#0D9488] justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                          }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>

                    <button
                      type="button"
                      data-compact-btn
                      onClick={toggleElderlyMode}
                      aria-pressed={elderlyMode}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        <Type className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span>{t.header.elderlyText}</span>
                      </span>
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${elderlyMode ? "bg-[#0D9488] justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
                          }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  </div>

                  {/* Reading Script */}
                  <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t.header.readingScript}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "en", label: "English" },
                          { id: "roman_urdu", label: "Roman" },
                          { id: "urdu", label: "اردو" }
                        ] as { id: Language; label: string }[]
                      ).map((langOpt) => (
                        <button
                          key={langOpt.id}
                          type="button"
                          data-compact-btn
                          onClick={() => setLanguage(langOpt.id)}
                          className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${language === langOpt.id
                            ? "bg-teal-50 dark:bg-teal-950/70 text-[#0D9488] dark:text-teal-300 border-teal-300 dark:border-teal-700"
                            : "bg-slate-50 dark:bg-[#0B1120] text-slate-600 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B]"
                            }`}
                        >
                          {langOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Secondary Views (History & Architecture) */}
                  <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t.header.recordsAndArch}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-compact-btn
                        onClick={() => {
                          setActiveTab("history");
                          setDisplayOpen(false);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-colors ${activeTab === "history"
                          ? "bg-teal-50 dark:bg-teal-950/70 text-[#0D9488] dark:text-teal-300 border-teal-300 dark:border-teal-700"
                          : "bg-slate-50 dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B]"
                          }`}
                      >
                        <FolderHeart className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.header.mobileHistory}</span>
                      </button>
                      <button
                        type="button"
                        data-compact-btn
                        onClick={() => {
                          setActiveTab("impact");
                          setDisplayOpen(false);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-colors ${activeTab === "impact"
                          ? "bg-teal-50 dark:bg-teal-950/70 text-[#0D9488] dark:text-teal-300 border-teal-300 dark:border-teal-700"
                          : "bg-slate-50 dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B]"
                          }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.header.impactShort}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E293B] grid grid-cols-5 px-1 no-print"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-compact-btn
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors ${isActive
                ? "text-[#0D9488] dark:text-teal-400"
                : "text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[72px]">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
