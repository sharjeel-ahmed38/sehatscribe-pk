"use client";

import React from "react";
import {
  HeartPulse,
  Sun,
  Moon,
  Type,
  Users,
  Cpu,
  CalendarCheck2,
  FolderHeart,
  BarChart3,
  UserCheck,
  HeartHandshake,
  Stethoscope
} from "lucide-react";
import { useAccessibility } from "@/lib/accessibilityContext";
import { UserRole } from "@/lib/types";

interface HeaderProps {
  activeTab: "workspace" | "schedule" | "history" | "impact";
  setActiveTab: (tab: "workspace" | "schedule" | "history" | "impact") => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  const {
    language,
    setLanguage,
    role,
    setRole,
    highContrast,
    toggleHighContrast,
    elderlyMode,
    toggleElderlyMode
  } = useAccessibility();

  const roles: { id: UserRole; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "patient", label: "Patient", icon: UserCheck },
    { id: "caregiver", label: "Caregiver", icon: HeartHandshake },
    { id: "pharmacist", label: "Pharmacist", icon: Stethoscope }
  ];

  const navItems: {
    id: HeaderProps["activeTab"];
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "workspace",
      label: language === "urdu" ? "ایجنٹ ورک اسپیس" : "Agent Workspace",
      icon: Cpu
    },
    {
      id: "schedule",
      label: language === "urdu" ? "روزانہ شیڈول" : "Daily Pill Schedule",
      icon: CalendarCheck2
    },
    {
      id: "history",
      label: language === "urdu" ? "میڈیکل ریکارڈ" : "Records & History",
      icon: FolderHeart
    },
    {
      id: "impact",
      label: language === "urdu" ? "کارکردگی اور آرکیٹیکچر" : "Impact & Architecture",
      icon: BarChart3
    }
  ];

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 dark:bg-slate-950/85 border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Row: Brand, 1-Click Role Switcher, Language & Dark Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab("workspace")}
            className="flex items-center gap-3 text-start focus:outline-none group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 flex items-center justify-center text-white shadow-sm shadow-teal-700/20 group-hover:shadow-md transition-all shrink-0">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900 dark:text-slate-50">
                  Sehat<span className="text-teal-700 dark:text-teal-400">Scribe</span>{" "}
                  <span className="text-xs font-black px-1.5 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200 border border-teal-200/80 dark:border-teal-800/70">
                    PK
                  </span>
                </span>
                <span className="hidden xl:inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800">
                  DevFest PK 2026 • Gemini AI
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block truncate">
                Clinical Safety, Drug Versioning &amp; Multilingual Care
              </p>
            </div>
          </button>

          {/* Right Controls: 1-Click Role Switcher + Family Pill + Language + Dark/Accessibility */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1-Click Role Switcher: Patient | Caregiver | Pharmacist */}
            <div
              role="group"
              aria-label="Clinical Role Switcher"
              className="inline-flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800"
            >
              {roles.map((r) => {
                const RIcon = r.icon;
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                      active
                        ? "bg-slate-900 dark:bg-teal-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <RIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Compact Family Profile Pill */}
            <div
              className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs"
              title="Active Family Patient Profile"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <Users className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="font-bold text-slate-800 dark:text-slate-200">Ammi • 64y</span>
            </div>

            {/* Segmented Language Selector */}
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  language === "en"
                    ? "bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage("roman_urdu")}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                  language === "roman_urdu"
                    ? "bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Roman
              </button>
              <button
                type="button"
                onClick={() => setLanguage("urdu")}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all font-urdu ${
                  language === "urdu"
                    ? "bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                اردو
              </button>
            </div>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleHighContrast}
              className={`p-2 rounded-xl text-xs font-semibold transition-all border ${
                highContrast
                  ? "bg-slate-900 text-amber-300 border-slate-700 hover:bg-slate-800 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-100"
              }`}
              title={highContrast ? "Switch to Light Mode" : "Switch to Flagship Dark Mode"}
              aria-label="Toggle Dark Mode"
              aria-pressed={highContrast}
            >
              {highContrast ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleElderlyMode}
              className={`p-2 rounded-xl text-xs font-bold transition-all border ${
                elderlyMode
                  ? "bg-teal-700 text-white border-teal-800 shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
              title="Elderly / Large Text Mode"
              aria-label="Toggle Large Text Mode"
              aria-pressed={elderlyMode}
            >
              <Type className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Row: Segmented Pill Navigation */}
        <div className="pb-3 pt-0.5 overflow-x-auto">
          <nav
            aria-label="Primary sections"
            className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 min-w-max"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
                    isActive
                      ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800/80"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
