"use client";

import React, { useState } from "react";
import { AccessibilityProvider, useAccessibility } from "@/lib/accessibilityContext";
import { ToastProvider } from "@/lib/toastContext";
import { getTranslations } from "@/lib/i18n";
import { AppTab, Header } from "@/components/Header";
import { WorkspaceView } from "@/components/WorkspaceView";
import { ScheduleView } from "@/components/ScheduleView";
import { HistoryView } from "@/components/HistoryView";
import { ImpactView } from "@/components/ImpactView";
import { CaregiverDashboardBanner } from "@/components/CaregiverDashboardBanner";
import { PharmacistQueueView } from "@/components/PharmacistQueueView";
import { PatientsView } from "@/components/PatientsView";
import { AnalyticsView } from "@/components/AnalyticsView";
import { ShieldCheck } from "lucide-react";

function SehatScribeShell() {
  const [activeTab, setActiveTab] = useState<AppTab>("workspace");
  const { role, setRole, language } = useAccessibility();
  const t = getTranslations(language);

  const handleOpenPharmacistQueue = () => {
    setRole("pharmacist");
    setActiveTab("queue");
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === "workspace" && (
          <WorkspaceView onOpenPharmacistQueue={handleOpenPharmacistQueue} />
        )}

        {activeTab === "patients" && <PatientsView />}

        {activeTab === "schedule" && (
          <div className="space-y-6">
            {role === "caregiver" && (
              <CaregiverDashboardBanner onOpenSchedule={() => setActiveTab("schedule")} />
            )}
            <ScheduleView />
          </div>
        )}

        {activeTab === "queue" && <PharmacistQueueView />}
        {activeTab === "analytics" && <AnalyticsView />}
        {activeTab === "history" && <HistoryView />}
        {activeTab === "impact" && <ImpactView />}
      </main>

      {/* Calm Clinical Disclaimer & Secondary Navigation Footer */}
      <footer className="bg-white dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#1E293B] py-6 mt-auto mb-16 md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 text-start">
            <ShieldCheck className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
            <span>
              <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                {t.header.disclaimerPrefix}
              </strong>{" "}
              {t.header.disclaimerText}
            </span>
          </div>

          <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400 font-semibold shrink-0">
            <button
              type="button"
              data-compact-btn
              onClick={() => setActiveTab("history")}
              className="hover:text-[#0D9488] dark:hover:text-teal-400 transition-colors"
            >
              {t.header.recordsAndHistoryBtn}
            </button>
            <button
              type="button"
              data-compact-btn
              onClick={() => setActiveTab("impact")}
              className="hover:text-[#0D9488] dark:hover:text-teal-400 transition-colors"
            >
              {t.header.impactAndArchBtn}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <ToastProvider>
      <AccessibilityProvider>
        <SehatScribeShell />
      </AccessibilityProvider>
    </ToastProvider>
  );
}
