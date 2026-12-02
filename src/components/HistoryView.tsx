"use client";

import React, { useState, useEffect } from "react";
import { FileText, FlaskConical } from "lucide-react";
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
          setRecords(data.records);
          setSelectedRecord((prev) => prev || data.records[0] || null);
        }
      })
      .catch((err) => console.error("History fetch error:", err));
  }, [activePatientId]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
            Database Records Archive
          </span>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            {language === "urdu"
              ? "امی کے تمام سابقہ نسخے اور لیب رپورٹس"
              : language === "roman_urdu"
              ? "Ammi Ke Tamam Purane Nuskhay aur Lab Reports"
              : "Medical History & Past Analyzed Records"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any archived prescription or lab test to review autonomous agent safety traces and follow-up guidance.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: List of Records */}
        <div className="space-y-3">
          {records.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-slate-500 text-sm">
              No medical records saved yet.
            </div>
          ) : (
            records.map((rec) => {
              const isSelected = selectedRecord?.id === rec.id;
              const isRx = rec.documentType === "prescription";

              return (
                <div
                  key={rec.id}
                  onClick={() => setSelectedRecord(rec)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? "bg-teal-50/80 border-teal-500 shadow-sm ring-1 ring-teal-500"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2.5 rounded-xl shrink-0 ${
                        isRx ? "bg-teal-100 text-teal-800" : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {isRx ? <FileText className="w-5 h-5" /> : <FlaskConical className="w-5 h-5" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                          {isRx ? "Prescription" : "Lab Report"}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {rec.doctorOrLabInfo.date || "2026"}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 text-sm truncate mt-0.5">
                        {rec.doctorOrLabInfo.clinicOrLabName || rec.doctorOrLabInfo.doctorName}
                      </h4>

                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {rec.summary[language] || rec.summary.en}
                      </p>

                      {rec.interactions && rec.interactions.length > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          <span>{rec.interactions.length} Safety Alert Flagged</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Full Details of Selected Record */}
        <div className="lg:col-span-2 min-w-0">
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
              Select a record from the left to view full analysis.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
