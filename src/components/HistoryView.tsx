"use client";

import React, { useState, useEffect } from "react";
import { FileText, FlaskConical, ShieldCheck, AlertTriangle, GitCompare } from "lucide-react";
import { DocumentAnalysisResult } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { ResultsView } from "./ResultsView";

export const HistoryView: React.FC = () => {
  const { language, activePatientId } = useAccessibility();
  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<DocumentAnalysisResult | null>(null);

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
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
            Chronological Prescription Timeline
          </span>
          <h2 className="text-xl font-bold text-slate-900 mt-1.5">
            {language === "urdu"
              ? "امی کے تمام سابقہ نسخے اور لیب رپورٹس"
              : language === "roman_urdu"
              ? "Ammi Ke Tamam Purane Nuskhay aur Lab Reports"
              : "Chronological Medical History & Prescription Timeline"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Newest-first vertical timeline showing added/changed medicines, verification badges &amp; full clinical reports.
          </p>
        </div>

        <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
          {records.length} Record(s)
        </span>
      </div>

      {/* Past vs Current Prescription Side-by-Side Comparison */}
      {latestRx && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-teal-700" />
            <h3 className="font-bold text-slate-900 text-sm">
              Past vs. Current Prescription Snapshot
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Previous Prescription / Baseline
              </span>
              {previousRx ? (
                <>
                  <p className="font-bold text-slate-900">
                    {previousRx.doctorOrLabInfo.clinicOrLabName} ({previousRx.doctorOrLabInfo.date})
                  </p>
                  <p className="text-slate-600 mt-1">
                    {(previousRx.medicines || []).map((m) => `${m.name} ${m.strength}`).join(", ") || "No meds"}
                  </p>
                </>
              ) : (
                <p className="text-slate-600">
                  Baseline DB Active Meds: <strong>Glucophage 500mg, Loprin 75mg</strong>
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200">
              <span className="font-bold uppercase tracking-wider text-teal-800 block mb-1">
                Current Latest Prescription
              </span>
              <p className="font-bold text-slate-900">
                {latestRx.doctorOrLabInfo.clinicOrLabName} ({latestRx.doctorOrLabInfo.date})
              </p>
              <p className="text-slate-700 mt-1">
                {(latestRx.medicines || []).map((m) => `${m.name} ${m.strength}`).join(", ") || "No meds"}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 4 Cols: Vertical Chronological Timeline */}
        <div className="lg:col-span-4 relative space-y-4">
          {records.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-slate-500 text-sm">
              No medical records saved yet.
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
                      className="absolute top-9 bottom-[-18px] start-4 w-0.5 bg-slate-200"
                    />
                  )}

                  {/* Timeline Node Icon */}
                  <div
                    className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 border ${
                      isRx
                        ? "bg-teal-50 text-teal-700 border-teal-300"
                        : "bg-sky-50 text-sky-700 border-sky-300"
                    }`}
                  >
                    {isRx ? <FileText className="w-4 h-4" /> : <FlaskConical className="w-4 h-4" />}
                  </div>

                  {/* Timeline Card */}
                  <div
                    onClick={() => setSelectedRecord(rec)}
                    className={`flex-1 min-w-0 p-4 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? "bg-teal-50/70 border-teal-500 shadow-sm ring-1 ring-teal-500"
                        : "bg-white border-slate-200/80 hover:border-slate-300 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                        {isRx ? "Prescription" : "Lab Report"}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {rec.doctorOrLabInfo.date || rec.rawAnalysisTimestamp.split("T")[0]}
                      </span>
                    </div>

                    <h4 className="font-bold text-slate-900 text-sm truncate mt-1">
                      {rec.doctorOrLabInfo.clinicOrLabName || rec.doctorOrLabInfo.doctorName}
                    </h4>
                    {rec.doctorOrLabInfo.doctorName && (
                      <p className="text-[11px] text-slate-500 truncate">{rec.doctorOrLabInfo.doctorName}</p>
                    )}

                    {/* Verification Badge */}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isApproved
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {isApproved ? (
                          <>
                            <ShieldCheck className="w-3 h-3" /> Verification Completed
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3 h-3" /> Verification Pending
                          </>
                        )}
                      </span>

                      {rec.interactions && rec.interactions.length > 0 && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                          {rec.interactions.length} Alert(s)
                        </span>
                      )}
                    </div>

                    {/* Medicines Added/Changed Chips */}
                    {diffChips.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {diffChips.slice(0, 3).map((d, dIdx) => (
                          <span
                            key={dIdx}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold"
                          >
                            {d.medicineName} ({d.status.replace("_", " ")})
                          </span>
                        ))}
                      </div>
                    ) : rec.medicines && rec.medicines.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {rec.medicines.slice(0, 3).map((m, mIdx) => (
                          <span
                            key={mIdx}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold"
                          >
                            {m.name} {m.strength}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <p className="text-xs text-slate-500 mt-2 line-clamp-2">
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
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center text-slate-400">
              Select a timeline record from the left to inspect its full clinical analysis.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
