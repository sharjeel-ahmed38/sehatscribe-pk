"use client";

import React, { useState, useEffect } from "react";
import { FileText, FlaskConical, ShieldCheck, AlertTriangle, GitCompare } from "lucide-react";
import { DocumentAnalysisResult } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { getTranslations } from "@/lib/i18n";
import { localizePatientShortName } from "@/lib/clinicalUrdu";
import { ResultsView } from "./ResultsView";
import { LabTrendsCard } from "./LabTrendsCard";

export const HistoryView: React.FC = () => {
  const { language, activePatientId, activePatient } = useAccessibility();
  const t = getTranslations(language);
  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<DocumentAnalysisResult | null>(null);
  const patientShortName = localizePatientShortName(activePatient?.name || t.common.patient, language);

  useEffect(() => {
    fetch(`/api/db?type=records&patientId=${activePatientId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.records) {
          // Sort chronologically (newest first)
          const sorted = [...data.records].sort((a: DocumentAnalysisResult, b: DocumentAnalysisResult) => {
            return new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime();
          });
          setRecords(sorted);
          setSelectedRecord((prev) => prev || sorted[0] || null);
        }
      })
      .catch((err) => console.error("History fetch error:", err));
  }, [activePatientId]);

  const rxList = records.filter((r) => r.documentType === "prescription");
  const latestRx = rxList[0];
  const previousRx = rxList[1];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/70 px-2.5 py-1 rounded-full border border-teal-200 dark:border-teal-800/70">
            {t.history.badge}
          </span>
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-1.5">
            {language === "urdu"
              ? `${patientShortName} کے تمام سابقہ نسخے اور لیب رپورٹس`
              : language === "roman_urdu"
              ? `${patientShortName} Ke Tamam Purane Nuskhay aur Lab Reports`
              : "Chronological Medical History & Prescription Timeline"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.history.subtitle}
          </p>
        </div>

        <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shrink-0">
          {t.history.recordCount(records.length)}
        </span>
      </div>

      {/* Interactive Lab Biomarker Trends */}
      <LabTrendsCard patientId={activePatientId} patientName={patientShortName} />

      {/* Past vs Current Prescription Side-by-Side Comparison */}
      {latestRx && (
        <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm">
              {t.history.snapshotTitle}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.history.previousRxLabel}
                </span>
                {previousRx?.prescriptionVersion && (
                  <bdi dir="ltr" className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono font-bold text-[10px]">
                    {previousRx.prescriptionVersion}
                  </bdi>
                )}
              </div>
              {previousRx ? (
                <>
                  <p className="font-bold text-slate-900 dark:text-slate-50">
                    <bdi dir="ltr">{previousRx.doctorOrLabInfo.clinicOrLabName} ({previousRx.doctorOrLabInfo.date})</bdi>
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 mt-1">
                    <bdi dir="ltr">{(previousRx.medicines || []).map((m) => `${m.name} ${m.strength}`).join(", ") || t.history.noMeds}</bdi>
                  </p>
                </>
              ) : (
                <p className="text-slate-600 dark:text-slate-300">
                  <bdi dir="ltr">Glucophage 500mg, Loprin 75mg</bdi>
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                  {t.history.currentRxLabel}
                </span>
                {latestRx.prescriptionVersion && (
                  <bdi dir="ltr" className="px-2 py-0.5 rounded bg-teal-700 text-white font-mono font-bold text-[10px]">
                    {latestRx.prescriptionVersion}
                  </bdi>
                )}
              </div>
              <p className="font-bold text-slate-900 dark:text-slate-50">
                <bdi dir="ltr">{latestRx.doctorOrLabInfo.clinicOrLabName} ({latestRx.doctorOrLabInfo.date})</bdi>
              </p>
              <p className="text-slate-700 dark:text-slate-200 mt-1">
                <bdi dir="ltr">{(latestRx.medicines || []).map((m) => `${m.name} ${m.strength}`).join(", ") || t.history.noMeds}</bdi>
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 4 Cols: Vertical Chronological Timeline */}
        <div className="lg:col-span-4 relative space-y-4">
          {records.length === 0 ? (
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 text-center text-slate-500 dark:text-slate-400 text-sm">
              {t.history.noRecords}
            </div>
          ) : (
            records.map((rec, index) => {
              const isSelected = selectedRecord?.id === rec.id;
              const isRx = rec.documentType === "prescription";
              const isApproved = rec.pharmacistReview?.status === "approved";
              const isLast = index === records.length - 1;
              const diffChips = rec.prescriptionDiff || [];

              return (
                <div key={rec.id} className="relative flex items-start gap-3">
                  {/* Vertical timeline rail */}
                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className="absolute top-9 bottom-[-18px] start-4 w-0.5 bg-slate-200 dark:bg-slate-800"
                    />
                  )}

                  {/* Timeline Node Icon */}
                  <div
                    className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 border ${
                      isRx
                        ? "bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700"
                        : "bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700"
                    }`}
                  >
                    {isRx ? <FileText className="w-4 h-4" /> : <FlaskConical className="w-4 h-4" />}
                  </div>

                  {/* Timeline Card */}
                  <div
                    onClick={() => setSelectedRecord(rec)}
                    className={`flex-1 min-w-0 p-4 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? "bg-teal-50/70 dark:bg-teal-950/50 border-teal-500 shadow-sm ring-1 ring-teal-500"
                        : "bg-white dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        {rec.prescriptionVersion && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 dark:bg-teal-950 text-white dark:text-teal-200 border border-slate-700 dark:border-teal-800/70 text-[10px] font-mono font-extrabold">
                            {rec.prescriptionVersion}
                          </span>
                        )}
                        <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                          {isRx ? t.history.prescriptionLabel : t.history.labReportLabel}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {rec.doctorOrLabInfo.date || rec.rawAnalysisTimestamp.split("T")[0]}
                      </span>
                    </div>

                    <h4 className="font-bold text-slate-900 dark:text-slate-50 text-sm truncate mt-1">
                      {rec.doctorOrLabInfo.clinicOrLabName || rec.doctorOrLabInfo.doctorName}
                    </h4>
                    {rec.doctorOrLabInfo.doctorName && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{rec.doctorOrLabInfo.doctorName}</p>
                    )}

                    {/* Verification Badge */}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isApproved
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70"
                            : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70"
                        }`}
                      >
                        {isApproved ? (
                          <>
                            <ShieldCheck className="w-3 h-3" /> {t.results.verificationCompleted}
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3 h-3" /> {t.results.verificationPending}
                          </>
                        )}
                      </span>

                      {rec.interactions && rec.interactions.length > 0 && (
                        <span className="text-[10px] font-bold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-800/70">
                          {t.queue.alertsCount(rec.interactions.length)}
                        </span>
                      )}
                    </div>

                    {/* Medicines Added/Changed Chips */}
                    {diffChips.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {diffChips.slice(0, 3).map((d, dIdx) => (
                          <span
                            key={dIdx}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold"
                          >
                            {d.medicineName} ({d.status.replace(/_/g, " ")})
                          </span>
                        ))}
                      </div>
                    ) : rec.medicines && rec.medicines.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {rec.medicines.slice(0, 3).map((m, mIdx) => (
                          <span
                            key={mIdx}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold"
                          >
                            {m.name} {m.strength}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                      {rec.summary[language] || rec.summary.en}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right 8 Cols: Full Details of Selected Record */}
        <div className="lg:col-span-8 min-w-0">
          {selectedRecord ? (
            <ResultsView
              record={selectedRecord}
              onRecordUpdated={(updated) => {
                setSelectedRecord(updated);
                setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
              }}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-12 border border-slate-200 dark:border-slate-800 text-center text-slate-400 dark:text-slate-500">
              {t.history.selectPrompt}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
