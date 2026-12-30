"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import {
  Users,
  FileText,
  FlaskConical,
  ShieldAlert,
  AlertOctagon,
  ClipboardCheck,
  Download,
  BarChart3
} from "lucide-react";
import { ClinicalAuditLogEntry, DocumentAnalysisResult, PatientProfile } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { getTranslations } from "@/lib/i18n";

interface ClinicalAnalyticsPayload {
  totalPatients: number;
  prescriptionsAnalyzed: number;
  labReportsAnalyzed: number;
  drugInteractionsCaught: number;
  allergyConflictsPrevented: number;
  duplicateSaltsCaught: number;
  doseAndPrecautionFlags: number;
  pendingReviews: number;
  approvedReviews: number;
  needsClarificationReviews: number;
  totalAuditEvents: number;
  records: DocumentAnalysisResult[];
  patients: PatientProfile[];
  auditLogs: ClinicalAuditLogEntry[];
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const AnalyticsView: React.FC = () => {
  const { language, darkMode } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);

  const [data, setData] = useState<ClinicalAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/db?type=analytics")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.analytics) {
          setData(json.analytics);
        }
      })
      .catch(() => {
        // Ignore non-fatal initial load error
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleExportCsv = () => {
    if (!data) return;
    const patientMap = new Map(data.patients.map((p) => [p.id, p]));
    const headers = [
      "Record ID",
      "Patient ID",
      "Patient Name",
      "Document Type",
      "Version",
      "Date",
      "Clinic / Lab",
      "Medicines / Biomarkers Count",
      "Total Safety Alerts",
      "Verification Status",
      "Reviewed By",
      "Clarification Note",
      "Monthly Generic Savings (PKR)"
    ];

    const rows = data.records.map((r) => {
      const p = patientMap.get(r.patientId);
      const count = r.documentType === "prescription" ? (r.medicines?.length || 0) : (r.biomarkers?.length || 0);
      return [
        r.id,
        r.patientId,
        p?.name || r.patientId,
        r.documentType,
        r.prescriptionVersion || "",
        r.doctorOrLabInfo?.date || r.rawAnalysisTimestamp.slice(0, 10),
        r.doctorOrLabInfo?.clinicOrLabName || "",
        count,
        r.interactions?.length || 0,
        r.pharmacistReview?.status || "pending_review",
        r.pharmacistReview?.reviewedBy || "",
        r.pharmacistReview?.clarificationNote || "",
        r.totalMonthlySavingsPKR || 0
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csvContent = [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sehatscribe-clinical-dataset-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
      variant: "success",
      title: "CSV Exported",
      message: t.analytics.exportCsvSuccess
    });
  };

  if (loading || !data) {
    return (
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-8 border border-[#E2E8F0] dark:border-[#1E293B] text-center text-xs text-slate-500 dark:text-slate-400">
        {t.analytics.loadingAnalytics}
      </div>
    );
  }

  const alertChartData = [
    { name: t.analytics.interactionsLabel, count: data.drugInteractionsCaught, fill: "#E11D48" },
    { name: t.analytics.allergiesLabel, count: data.allergyConflictsPrevented, fill: "#F97316" },
    { name: t.analytics.duplicatesLabel, count: data.duplicateSaltsCaught, fill: "#D97706" },
    { name: t.analytics.dosePrecautionLabel, count: data.doseAndPrecautionFlags, fill: "#0D9488" },
  ];

  const pipelineChartData = [
    { name: t.analytics.pendingLabel, value: data.pendingReviews, color: "#D97706" },
    { name: t.analytics.approvedLabel, value: data.approvedReviews, color: "#10B981" },
    { name: t.analytics.clarificationLabel, value: data.needsClarificationReviews, color: "#E11D48" },
  ].filter((d) => d.value > 0);

  const gridColor = darkMode ? "#1E293B" : "#E2E8F0";
  const axisColor = darkMode ? "#94A3B8" : "#64748B";

  return (
    <section className="space-y-6 text-start">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0D9488] dark:text-teal-300 uppercase tracking-wider">
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>{t.analytics.title}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            {t.analytics.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{t.analytics.exportCsvBtn}</span>
        </button>
      </div>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.analytics.kpiPatients}</p>
            <p className="text-2xl font-black text-[#0F172A] dark:text-[#F1F5F9] mt-1 font-mono">
              <bdi dir="ltr">{data.totalPatients}</bdi>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.analytics.kpiPrescriptions}</p>
            <p className="text-2xl font-black text-[#0F172A] dark:text-[#F1F5F9] mt-1 font-mono">
              <bdi dir="ltr">{data.prescriptionsAnalyzed}</bdi>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.analytics.kpiLabs}</p>
            <p className="text-2xl font-black text-[#0F172A] dark:text-[#F1F5F9] mt-1 font-mono">
              <bdi dir="ltr">{data.labReportsAnalyzed}</bdi>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
            <FlaskConical className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.analytics.kpiInteractions}</p>
            <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 font-mono">
              <bdi dir="ltr">{data.drugInteractionsCaught}</bdi>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.analytics.kpiAllergies}</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 font-mono">
              <bdi dir="ltr">{data.allergyConflictsPrevented}</bdi>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300">
            <AlertOctagon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t.analytics.kpiReviews}</p>
            <p className="text-2xl font-black text-[#0F172A] dark:text-[#F1F5F9] mt-1 font-mono">
              <bdi dir="ltr">
                {data.pendingReviews} / {data.approvedReviews}
              </bdi>
            </p>
            <p className="text-[11px] text-rose-600 dark:text-rose-300 font-semibold mt-0.5">
              {t.analytics.clarificationLabel}: <bdi dir="ltr">{data.needsClarificationReviews}</bdi>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Two Clean Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Safety Alerts Breakdown */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
          <div>
            <h3 className="font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
              {t.analytics.chartAlertsTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.analytics.chartAlertsSubtitle}
            </p>
          </div>
          <div className="w-full h-64 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] p-3" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={alertChartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} stroke={axisColor} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} stroke={axisColor} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? "#111827" : "#FFFFFF",
                    borderColor: darkMode ? "#1E293B" : "#E2E8F0",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                    color: darkMode ? "#F1F5F9" : "#0F172A",
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {alertChartData.map((entry, idx) => (
                    <Cell key={`bar-${idx}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Verification Pipeline Status */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
          <div>
            <h3 className="font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
              {t.analytics.chartPipelineTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.analytics.chartPipelineSubtitle}
            </p>
          </div>
          <div className="w-full h-64 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] p-3" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pipelineChartData.length > 0 ? pipelineChartData : [{ name: "Empty", value: 1, color: "#94A3B8" }]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={4}
                >
                  {(pipelineChartData.length > 0 ? pipelineChartData : [{ name: "Empty", value: 1, color: "#94A3B8" }]).map(
                    (entry, idx) => (
                      <Cell key={`pie-${idx}`} fill={entry.color} />
                    )
                  )}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? "#111827" : "#FFFFFF",
                    borderColor: darkMode ? "#1E293B" : "#E2E8F0",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                    color: darkMode ? "#F1F5F9" : "#0F172A",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};
