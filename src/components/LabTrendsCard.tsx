"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea
} from "recharts";
import { TrendingUp, FlaskConical, Info } from "lucide-react";
import { DocumentAnalysisResult, LabBiomarker } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { getTranslations } from "@/lib/i18n";

interface LabTrendsCardProps {
  patientId: string;
  currentRecord?: DocumentAnalysisResult;
  patientName?: string;
}

interface TrendPoint {
  dateLabel: string;
  rawDate: string;
  labName: string;
  value: number;
  unit: string;
  status: LabBiomarker["status"];
  referenceRange: string;
  normalMin?: number;
  normalMax?: number;
  interpretationEn: string;
  interpretationRoman: string;
  interpretationUrdu: string;
}

function normalizeBiomarkerKey(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("hba1c")) return "HbA1c";
  if (lower.includes("fasting") || lower.includes("fbs")) return "Fasting Blood Sugar (FBS)";
  if (lower.includes("hemoglobin") || lower === "hb" || lower.includes("(hb)")) return "Hemoglobin (Hb)";
  if (lower.includes("creatinine")) return "Serum Creatinine";
  if (lower.includes("vitamin d")) return "25-OH Vitamin D";
  if (lower.includes("vitamin b12") || lower.includes("b12")) return "Vitamin B12";
  if (lower.includes("tsh")) return "TSH (Thyroid)";
  if (lower.includes("cholesterol")) return "Total Cholesterol";
  if (lower.includes("alt") || lower.includes("sgpt")) return "ALT (SGPT)";
  if (lower.includes("wbc")) return "WBC Count";
  return name.split("(")[0].trim() || name;
}

export const LabTrendsCard: React.FC<LabTrendsCardProps> = ({
  patientId,
  currentRecord,
  patientName
}) => {
  const { language, darkMode } = useAccessibility();
  const t = getTranslations(language);

  const [fetchedRecords, setFetchedRecords] = useState<DocumentAnalysisResult[]>([]);
  const [selectedMetric, setSelectedMetric] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/db?type=records&patientId=${encodeURIComponent(patientId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.records)) {
          setFetchedRecords(data.records);
        }
      })
      .catch(() => {
        // Non-blocking trend hydration
      });
    return () => {
      cancelled = true;
    };
  }, [patientId, currentRecord?.id]);

  const seriesByMetric = useMemo(() => {
    const map = new Map<string, TrendPoint[]>();
    const combined = [...fetchedRecords];
    if (
      currentRecord &&
      currentRecord.documentType === "lab_report" &&
      !combined.some((r) => r.id === currentRecord.id)
    ) {
      combined.push(currentRecord);
    }

    const labRecords = combined
      .filter(
        (r) =>
          r.documentType === "lab_report" &&
          Array.isArray(r.biomarkers) &&
          r.biomarkers.length > 0
      )
      .sort(
        (a, b) =>
          new Date(a.doctorOrLabInfo?.date || a.rawAnalysisTimestamp).getTime() -
          new Date(b.doctorOrLabInfo?.date || b.rawAnalysisTimestamp).getTime()
      );

    for (const rec of labRecords) {
      const rawDate = rec.doctorOrLabInfo?.date || rec.rawAnalysisTimestamp.slice(0, 10);
      const dateLabel = rawDate.slice(0, 10);
      const labName = rec.doctorOrLabInfo?.clinicOrLabName || "Diagnostic Lab";

      for (const bio of rec.biomarkers || []) {
        const numericVal =
          typeof bio.value === "number" ? bio.value : parseFloat(String(bio.value));
        if (Number.isNaN(numericVal)) continue;

        const key = normalizeBiomarkerKey(bio.name);
        const list = map.get(key) || [];
        const refRange =
          bio.referenceRange ||
          (bio.normalMin !== undefined && bio.normalMax !== undefined
            ? `${bio.normalMin} – ${bio.normalMax} ${bio.unit || ""}`.trim()
            : bio.unit || "Report ref");

        list.push({
          dateLabel,
          rawDate,
          labName,
          value: numericVal,
          unit: bio.unit || "",
          status: bio.status,
          referenceRange: refRange,
          normalMin: bio.normalMin,
          normalMax: bio.normalMax,
          interpretationEn: bio.interpretation?.en || "",
          interpretationRoman: bio.interpretation?.roman_urdu || "",
          interpretationUrdu: bio.interpretation?.urdu || "",
        });
        map.set(key, list);
      }
    }

    return map;
  }, [fetchedRecords, currentRecord]);

  const metricNames = useMemo(() => {
    return Array.from(seriesByMetric.keys()).sort((a, b) => {
      const lenDiff = (seriesByMetric.get(b)?.length || 0) - (seriesByMetric.get(a)?.length || 0);
      return lenDiff !== 0 ? lenDiff : a.localeCompare(b);
    });
  }, [seriesByMetric]);

  const activeMetric = metricNames.includes(selectedMetric)
    ? selectedMetric
    : metricNames[0] || "";

  const points = useMemo(
    () => (activeMetric ? seriesByMetric.get(activeMetric) || [] : []),
    [activeMetric, seriesByMetric]
  );

  if (metricNames.length === 0) {
    return (
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-[#E2E8F0] dark:border-[#1E293B] text-xs text-slate-500 dark:text-slate-400">
        {t.labs.noTrendData}
      </div>
    );
  }

  const latestPoint = points[points.length - 1];
  const prevPoint = points.length >= 2 ? points[points.length - 2] : null;
  const delta = prevPoint ? Number((latestPoint.value - prevPoint.value).toFixed(2)) : null;

  const gridColor = darkMode ? "#1E293B" : "#E2E8F0";
  const axisColor = darkMode ? "#94A3B8" : "#64748B";

  const latestInterpretation =
    language === "urdu"
      ? latestPoint?.interpretationUrdu || latestPoint?.interpretationEn
      : language === "roman_urdu"
        ? latestPoint?.interpretationRoman || latestPoint?.interpretationEn
        : latestPoint?.interpretationEn;

  return (
    <section className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-4 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0D9488] dark:text-teal-300 uppercase tracking-wider">
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>{t.labs.trendsTitle}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {patientName ? `${patientName} — ` : ""}
            {t.labs.trendsSubtitle}
          </p>
        </div>

        {latestPoint && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-xs">
              <span className="text-slate-500 dark:text-slate-400 me-1.5">{t.labs.latestValueLabel}:</span>
              <bdi dir="ltr" className="font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
                {latestPoint.value} {latestPoint.unit}
              </bdi>
            </div>
            {delta !== null && (
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  delta > 0
                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800"
                    : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800"
                }`}
              >
                <bdi dir="ltr">
                  {delta > 0 ? `+${delta}` : delta} {latestPoint.unit}
                </bdi>{" "}
                ({t.labs.changeFromPrior})
              </span>
            )}
          </div>
        )}
      </div>

      {/* Biomarker Pills */}
      <div className="flex flex-wrap gap-1.5">
        {metricNames.map((mName) => {
          const count = seriesByMetric.get(mName)?.length || 0;
          const active = mName === activeMetric;
          return (
            <button
              key={mName}
              type="button"
              onClick={() => setSelectedMetric(mName)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                active
                  ? "bg-[#0D9488] text-white border-[#0D9488]"
                  : "bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-400"
              }`}
            >
              <bdi dir="ltr">{mName}</bdi>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  active ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                <bdi dir="ltr">{count}</bdi>
              </span>
            </button>
          );
        })}
      </div>

      {/* Recharts Line Graph */}
      <div className="w-full h-64 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] p-3" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 12, right: 20, left: 4, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
            <XAxis
              dataKey="dateLabel"
              tick={{ fill: axisColor, fontSize: 11 }}
              stroke={axisColor}
            />
            <YAxis
              tick={{ fill: axisColor, fontSize: 11 }}
              stroke={axisColor}
              domain={["auto", "auto"]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: darkMode ? "#111827" : "#FFFFFF",
                borderColor: darkMode ? "#1E293B" : "#E2E8F0",
                borderRadius: "0.75rem",
                fontSize: "12px",
                color: darkMode ? "#F1F5F9" : "#0F172A",
              }}
              formatter={(val: unknown) => [`${String(val)} ${latestPoint?.unit || ""}`, activeMetric]}
              labelFormatter={(label) => `${t.labs.dateTooltipPrefix} ${label}`}
            />
            {latestPoint?.normalMin !== undefined && latestPoint?.normalMax !== undefined && (
              <ReferenceArea
                y1={latestPoint.normalMin}
                y2={latestPoint.normalMax}
                fill="#10B981"
                fillOpacity={0.12}
              />
            )}
            <Line
              type="monotone"
              dataKey="value"
              stroke="#0D9488"
              strokeWidth={3}
              dot={{ r: 5, fill: "#0D9488", stroke: "#FFFFFF", strokeWidth: 2 }}
              activeDot={{ r: 7 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Reference Range & Multilingual Clinical Explanation */}
      {latestPoint && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
              <FlaskConical className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
              <span>{t.labs.labRefLabel}</span>
            </div>
            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <bdi dir="ltr">{latestPoint.referenceRange}</bdi>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              <bdi dir="ltr">{latestPoint.labName} • {latestPoint.dateLabel}</bdi>
            </p>
          </div>

          <div className="p-3 rounded-xl bg-teal-50/50 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/70 space-y-1">
            <span className="font-bold text-[#0D9488] dark:text-teal-300 block">
              {t.labs.historicalVsLatest}
            </span>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
              {latestInterpretation}
            </p>
          </div>
        </div>
      )}

      {/* Lab Variation Disclaimer */}
      <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
        <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <span>{t.labs.labVaryDisclaimer}</span>
      </div>
    </section>
  );
};
