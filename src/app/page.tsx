"use client";

import React, { useState } from "react";
import { AccessibilityProvider, useAccessibility } from "@/lib/accessibilityContext";
import { Header } from "@/components/Header";
import { WorkspaceView } from "@/components/WorkspaceView";
import { ScheduleView } from "@/components/ScheduleView";
import { HistoryView } from "@/components/HistoryView";
import { ImpactView } from "@/components/ImpactView";
import { CaregiverDashboardBanner } from "@/components/CaregiverDashboardBanner";
import { PharmacistQueueView } from "@/components/PharmacistQueueView";
import { ShieldCheck } from "lucide-react";

function SehatScribeShell() {
  const [activeTab, setActiveTab] = useState<"workspace" | "schedule" | "history" | "impact">("workspace");
  const { role } = useAccessibility();

  return (
    <div className="flex flex-col min-h-screen">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {role === "caregiver" && (
          <CaregiverDashboardBanner onOpenSchedule={() => setActiveTab("schedule")} />
        )}
        {role === "pharmacist" && activeTab === "workspace" && <PharmacistQueueView />}

        {activeTab === "workspace" && <WorkspaceView />}
        {activeTab === "schedule" && <ScheduleView />}
        {activeTab === "history" && <HistoryView />}
        {activeTab === "impact" && <ImpactView />}
      </main>

      {/* Medical Disclaimer & Clinical Footer */}
      <footer className="bg-white/80 backdrop-blur-sm border-t border-slate-200/80 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-slate-600">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              <strong className="text-slate-800">Medical Disclaimer:</strong> SehatScribe PK is an AI assistive clinical scribe powered by Google Gemini. Always consult a licensed physician before changing prescribed medications.
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">
            DevFest Pakistan 2026 Buildathon (&quot;Agents of Change&quot;) • Google Cloud &amp; Gemini Multimodal Intelligence
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <AccessibilityProvider>
      <SehatScribeShell />
    </AccessibilityProvider>
  );
}
