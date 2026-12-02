"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ShieldAlert,
  TrendingDown,
  HelpCircle,
  Sun,
  Sunset,
  Moon,
  Coffee,
  Sparkles,
  Pencil,
  Check,
  X,
  AlertTriangle,
  Coins,
  ChevronDown,
  ChevronUp,
  GitCompare,
  Gauge,
  Download,
  Printer,
  FileText,
  ShieldCheck
} from "lucide-react";
import { DocumentAnalysisResult, MedicationScheduleItem, PatientProfile } from "@/lib/types";
import { TTSButton } from "./TTSButton";
import { CaregiverEmergencyCard } from "./CaregiverEmergencyCard";
import { useAccessibility } from "@/lib/accessibilityContext";
import {
  downloadClinicalReportHtml,
  downloadClinicalReportTxt,
  openPrintableClinicalReport
} from "@/lib/reportGenerator";

interface ResultsViewProps {
  record: DocumentAnalysisResult;
  onRecordUpdated?: (updated: DocumentAnalysisResult) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({ record, onRecordUpdated }) => {
  const { language, activePatientId, ttsNotice, clearTtsNotice } = useAccessibility();
  const [activeSubTab, setActiveSubTab] = useState<"clinical" | "generics">("clinical");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editStrength, setEditStrength] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [expandedAlertIdx, setExpandedAlertIdx] = useState<number | null>(0);
  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
  const [patientSchedules, setPatientSchedules] = useState<MedicationScheduleItem[]>([]);

  const medCardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    fetch(`/api/db?type=all&patientId=${activePatientId}`)
      .then((r) => r.json())
      .then((d) => {
        const p = (d.patients || []).find((pt: PatientProfile) => pt.id === activePatientId) || d.patients?.[0];
        if (p) setPatientProfile(p);
        if (d.schedules) setPatientSchedules(d.schedules);
      })
      .catch(() => {
        // Non-blocking enrichment for report exports
      });
  }, [activePatientId, record.id]);

  const isUrdu = language === "urdu";
  const isRoman = language === "roman_urdu";

  const redFlags = record.redFlags || [];
  const interactions = record.interactions || [];
  const medicines = record.medicines || [];

  // AI Confidence Dashboard metrics
  const uncertainFields = medicines
    .map((med, idx) => {
      const conf = med.confidence ?? 95;
      const reasons: string[] = [];
      if (conf < 85) reasons.push(`Handwriting ${conf}% (<85%)`);
      if (!med.strength || !med.strength.trim()) reasons.push("Unclear dosage");
      if (!med.duration || med.duration.toLowerCase().includes("as prescribed")) {
        reasons.push("Unspecified duration");
      }
      if (reasons.length === 0) return null;
      return { idx, med, conf, reasons };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const overallConfidence =
    medicines.length > 0
      ? Math.round(medicines.reduce((sum, m) => sum + (m.confidence ?? 95), 0) / medicines.length)
      : 96;

  const verifiedCount = Math.max(0, medicines.length - uncertainFields.length);
  const isVerificationApproved = record.pharmacistReview?.status === "approved";

  const startEditing = (idx: number, name: string, strength: string) => {
    setEditingIndex(idx);
    setEditName(name);
    setEditStrength(strength);
    setEditError(null);
  };

  const jumpToUncertainMedicine = (idx: number, name: string, strength: string) => {
    setActiveSubTab("clinical");
    startEditing(idx, name, strength);
    setTimeout(() => {
      medCardRefs.current[idx]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const submitMedicineVerification = async (idx: number) => {
    if (!editName.trim() || savingEdit) return;
    setSavingEdit(true);
    setEditError(null);

    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verifyMedicine",
          patientId: activePatientId,
          recordId: record.id,
          medicineIndex: idx,
          newName: editName.trim(),
          newStrength: editStrength.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.record) {
        throw new Error(data.error || "Failed to verify medicine update.");
      }
      setEditingIndex(null);
      if (onRecordUpdated) {
        onRecordUpdated(data.record);
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Could not save verification.");
    } finally {
      setSavingEdit(false);
    }
  };

  const findGenericForMedicine = (medName: string) => {
    const clean = medName.toLowerCase().trim();
    return (record.generics || []).find(
      (g) =>
        g.prescribedBrand.toLowerCase().includes(clean.split(" ")[0]) ||
        clean.includes(g.prescribedBrand.toLowerCase().split(" ")[0])
    );
  };

  return (
    <div className="space-y-6">
      {ttsNotice && (
        <div className="rounded-2xl p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
          <span>{ttsNotice}</span>
          <button type="button" onClick={clearTtsNotice} className="font-bold underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* AI Confidence Dashboard + Download Clinical Report Toolbar */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-200/80 shrink-0">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base">Extraction Confidence Summary</h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${
                    isVerificationApproved
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {isVerificationApproved ? (
                    <>
                      <ShieldCheck className="w-3 h-3" /> Verification Completed
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3" /> Verification Pending
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {record.documentType === "prescription"
                  ? `${verifiedCount} verified medicine field(s) • ${uncertainFields.length} uncertain field(s) needing review`
                  : `${record.biomarkers?.length || 0} structured lab biomarkers extracted`}
              </p>
            </div>
          </div>

          {/* Download Clinical Report Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => openPrintableClinicalReport(record, patientProfile, patientSchedules)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-bold shadow-xs transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download Clinical Report (PDF)</span>
            </button>
            <button
              type="button"
              onClick={() => downloadClinicalReportHtml(record, patientProfile, patientSchedules)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 transition-colors"
              title="Download standalone HTML report"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.HTML</span>
            </button>
            <button
              type="button"
              onClick={() => downloadClinicalReportTxt(record, patientProfile, patientSchedules)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 transition-colors"
              title="Download plain-text clinical report"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>.TXT</span>
            </button>
          </div>
        </div>

        {/* Confidence Progress Bar & Verified/Uncertain Counters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-6 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-600">Overall Extraction Confidence</span>
              <span className="font-mono text-slate-900">{overallConfidence}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  overallConfidence >= 85
                    ? "bg-gradient-to-r from-teal-600 to-emerald-500"
                    : "bg-gradient-to-r from-amber-500 to-orange-500"
                }`}
                style={{ width: `${overallConfidence}%` }}
              />
            </div>
          </div>

          <div className="md:col-span-6 flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
              Verified Fields: {verifiedCount}
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border font-bold ${
                uncertainFields.length > 0
                  ? "bg-amber-50 text-amber-900 border-amber-300"
                  : "bg-slate-50 text-slate-600 border-slate-200"
              }`}
            >
              Uncertain (&lt;85%): {uncertainFields.length}
            </span>
          </div>
        </div>

        {/* Clickable Uncertain Fields Jump-To-Verify Pills */}
        {uncertainFields.length > 0 && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-amber-800">Needs Verification (click to edit):</span>
            {uncertainFields.map((item) => (
              <button
                key={`uncertain-${item.idx}`}
                type="button"
                onClick={() => jumpToUncertainMedicine(item.idx, item.med.name, item.med.strength)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold transition-colors"
              >
                <Pencil className="w-3 h-3 text-amber-700" />
                <span>
                  {item.med.name} ({item.reasons.join(", ")})
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Safety Alerts Banner (Left-accented clinical alert card with Explainable AI) */}
      {(redFlags.length > 0 || interactions.length > 0) && (
        <div className="rounded-2xl p-5 bg-rose-50/70 border border-rose-200 border-s-4 border-s-rose-500 shadow-sm hover:shadow-md transition-all">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-200/80 pb-3.5 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-xs shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-rose-950">
                  {isUrdu
                    ? "طبی انتباہ اور ادویاتی تعامل (Clinical Safety Alert)"
                    : isRoman
                    ? "Khabardaar: Adwiyat Ka Khatarnaak Rabta / Safety Alert"
                    : "Clinical Safety & Cross-Prescription Alert"}
                </h3>
                <p className="text-xs text-rose-800 font-medium">
                  {isUrdu
                    ? "امی کی موجودہ ادویات (لوپرین) اور نئے نسخے کے مابین جانچ کی گئی ہے۔"
                    : isRoman
                    ? "Ammi ki pehle se mojood adwiyat (Loprin 75mg) aur allergies ke sath cross-check kiya gaya hai."
                    : "Cross-checked against Ammi's active DB medications & documented allergies."}
                </p>
              </div>
            </div>
            <TTSButton
              text={
                interactions[0]
                  ? interactions[0].recommendation[language] || interactions[0].clinicalReason
                  : redFlags[0]?.details[language] || "Safety warning active"
              }
              label={isUrdu ? "انتباہ سنیں" : "Listen / Suniye"}
              size="sm"
            />
          </div>

          <div className="space-y-3">
            {interactions.map((inter, i) => {
              const isAlertExpanded = expandedAlertIdx === i;
              return (
                <div
                  key={`inter-${i}`}
                  className="bg-white rounded-2xl p-4 border border-rose-200/90 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                          inter.severity === "HIGH"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : inter.severity === "MEDIUM"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {inter.severity} RISK
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                        {inter.category === "allergy"
                          ? "Allergy Conflict"
                          : inter.category === "duplicate_therapy"
                          ? "Duplicate Therapy"
                          : "Drug Interaction"}
                      </span>
                      <span className="font-bold text-slate-900 text-sm">
                        {inter.drugsInvolved.join(" + ")}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedAlertIdx(isAlertExpanded ? null : i)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
                    >
                      <span>Clinical Reasoning (Explainable AI)</span>
                      {isAlertExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {isAlertExpanded && (
                    <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold uppercase tracking-wider text-teal-800">
                          Why this alert? ({inter.severity} Severity)
                        </span>
                        {inter.evidenceSource && (
                          <span className="text-[11px] text-slate-500 font-mono">{inter.evidenceSource}</span>
                        )}
                      </div>
                      <p className="text-slate-800 leading-relaxed font-medium">{inter.clinicalReason}</p>
                      {inter.whyThisAlert && (
                        <p className="text-slate-600 leading-relaxed">{inter.whyThisAlert}</p>
                      )}
                    </div>
                  )}

                  <p className="text-xs sm:text-sm font-semibold text-rose-900 mt-2.5 bg-rose-50/80 p-3 rounded-xl border border-rose-200/80">
                    <span className="font-bold">Recommended Action: </span>
                    {inter.recommendation[language] || inter.recommendation.en}
                  </p>
                </div>
              );
            })}

            {redFlags.map((flag, idx) => (
              <div
                key={`flag-${idx}`}
                className="bg-white rounded-2xl p-4 border border-rose-200/90 shadow-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase tracking-wider">
                    {flag.level}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {flag.title[language] || flag.title.en}
                  </h4>
                </div>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {flag.details[language] || flag.details.en}
                </p>
                <p className="text-xs font-semibold text-rose-800 mt-2">
                  <span className="font-bold">Action Required: </span>
                  {flag.actionRequired[language] || flag.actionRequired.en}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accessible Multilingual Summary Card */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all border border-slate-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-teal-50 text-teal-700 rounded-xl border border-teal-200/70 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-base">
                {isUrdu
                  ? "ڈاکٹر کی ہدایت کا آسان خلاصہ"
                  : isRoman
                  ? "Dawai aur Report Ka Khulaasa"
                  : "Accessible Patient Summary"}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {record.doctorOrLabInfo.clinicOrLabName || "Clinical Document"} •{" "}
                {record.doctorOrLabInfo.date || "Today"}
              </p>
            </div>
          </div>
          <TTSButton
            text={record.summary[language] || record.summary.en}
            label={isUrdu ? "خلاصہ سنیں" : "Listen / Suniye"}
          />
        </div>
        <p className="text-slate-800 text-sm sm:text-base leading-relaxed font-medium">
          {record.summary[language] || record.summary.en}
        </p>
      </div>

      {/* Segmented View Switcher: Clinical Cards | DRAP Generic Savings */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
          <button
            onClick={() => setActiveSubTab("clinical")}
            type="button"
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeSubTab === "clinical"
                ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {record.documentType === "prescription"
              ? `Extracted Medicines (${medicines.length})`
              : `Lab Biomarkers (${record.biomarkers?.length || 0})`}
          </button>

          {record.generics && record.generics.length > 0 && (
            <button
              onClick={() => setActiveSubTab("generics")}
              type="button"
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 shrink-0 ${
                activeSubTab === "generics"
                  ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Pakistani Generics</span>
              {record.totalMonthlySavingsPKR ? (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                    activeSubTab === "generics"
                      ? "bg-white/20 text-white"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  Save Rs. {record.totalMonthlySavingsPKR}/mo
                </span>
              ) : null}
            </button>
          )}
        </div>
      </div>

      {/* SUB-VIEW 1: Structured Medicine Cards or Gradient Lab Biomarker Bars */}
      {activeSubTab === "clinical" && (
        <div className="space-y-4">
          {record.documentType === "prescription" && medicines.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {medicines.map((med, idx) => {
                const confidence = med.confidence ?? 95;
                const isLowConfidence = confidence < 85;
                const isEditing = editingIndex === idx;
                const genericMatch = findGenericForMedicine(med.name);

                return (
                  <div
                    key={med.id || idx}
                    ref={(el) => {
                      medCardRefs.current[idx] = el;
                    }}
                    className={`bg-white rounded-2xl p-5 border shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${
                      isLowConfidence
                        ? "border-amber-300 ring-2 ring-amber-200/60"
                        : "border-slate-200/80 hover:border-teal-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-lg font-extrabold text-slate-900 tracking-tight">
                              {med.name}
                            </h4>
                            {med.strength && (
                              <span className="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-bold border border-teal-200">
                                {med.strength}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {med.frequency} • {med.duration}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingIndex(null) : startEditing(idx, med.name, med.strength)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                              isLowConfidence
                                ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300"
                                : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                            }`}
                            title="Human-in-the-Loop: Verify or Edit Medicine"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{isEditing ? "Cancel" : "Verify / Edit Medicine"}</span>
                          </button>
                          <TTSButton
                            text={`${med.name} ${med.strength}. ${med.instructions[language] || med.instructions.en}`}
                            size="sm"
                            label="Listen"
                          />
                        </div>
                      </div>

                      {/* Badges Row: Confidence + PKR Savings */}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${
                            isLowConfidence
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {isLowConfidence && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                          {confidence}% {isLowConfidence ? "Verify Handwriting" : "Confidence"}
                        </span>

                        {genericMatch && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                            <Coins className="w-3 h-3 text-emerald-600" />
                            Save PKR {genericMatch.monthlySavingsPKR}/mo ({genericMatch.pakistaniGeneric.split("/")[0].trim()})
                          </span>
                        )}
                      </div>

                      {/* Human-in-the-Loop Verification Inline Editor */}
                      {(isEditing || isLowConfidence) && (
                        <div
                          className={`mt-3 p-3 rounded-xl border text-xs ${
                            isLowConfidence
                              ? "bg-amber-50/80 border-amber-200 text-amber-950"
                              : "bg-slate-50 border-slate-200 text-slate-800"
                          }`}
                        >
                          {isLowConfidence && !isEditing && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold">
                                Confidence is below 85%. Please verify handwriting before taking.
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditing(idx, med.name, med.strength)}
                                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                              >
                                Verify / Edit Medicine
                              </button>
                            </div>
                          )}

                          {isEditing && (
                            <div className="space-y-2">
                              <p className="font-bold">Verify Medicine (Re-checks safety &amp; savings):</p>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  placeholder="Medicine Name"
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold"
                                />
                                <input
                                  type="text"
                                  value={editStrength}
                                  onChange={(e) => setEditStrength(e.target.value)}
                                  placeholder="Strength"
                                  className="w-full sm:w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold"
                                />
                              </div>
                              {editError && <p className="text-rose-700 font-semibold">{editError}</p>}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={savingEdit || !editName.trim()}
                                  onClick={() => submitMedicineVerification(idx)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-bold disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{savingEdit ? "Re-checking..." : "Confirm & Re-Check"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingIndex(null)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Food Timing Pill + Time-of-Day Pills */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                          <Coffee className="w-3 h-3 text-amber-600" />
                          {med.foodTiming === "before_food"
                            ? "Before Food (Khali Pait)"
                            : "After Food (Khanay ke Baad)"}
                        </span>

                        {med.slots.includes("subah") && (
                          <span className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Sun className="w-3 h-3 text-amber-600" /> Subah
                          </span>
                        )}
                        {med.slots.includes("dopehar") && (
                          <span className="px-2.5 py-1 bg-orange-50 text-orange-900 border border-orange-200 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Sun className="w-3 h-3 text-orange-600" /> Dopehar
                          </span>
                        )}
                        {med.slots.includes("shaam") && (
                          <span className="px-2.5 py-1 bg-purple-50 text-purple-900 border border-purple-200 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Sunset className="w-3 h-3 text-purple-600" /> Shaam
                          </span>
                        )}
                        {med.slots.includes("raat") && (
                          <span className="px-2.5 py-1 bg-slate-900 text-white border border-slate-800 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            <Moon className="w-3 h-3 text-indigo-300" /> Raat
                          </span>
                        )}
                      </div>

                      {/* Instructions */}
                      <div className="mt-3.5 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70">
                        <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">
                          Instructions
                        </p>
                        <p className="text-sm text-slate-800 font-medium mt-0.5 leading-relaxed">
                          {med.instructions[language] || med.instructions.en}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Lab Biomarker Gradient Range Bars */}
          {record.documentType === "lab_report" && record.biomarkers && (
            <div className="space-y-4">
              {record.biomarkers.map((bio, idx) => {
                const numVal = typeof bio.value === "number" ? bio.value : parseFloat(bio.value as string);
                const isCrit = bio.status === "Critical";
                const isHigh = bio.status === "High" || isCrit;
                const isLow = bio.status === "Low";

                let markerPercent = 50;
                if (!isNaN(numVal) && bio.normalMin !== undefined && bio.normalMax !== undefined && bio.normalMax > bio.normalMin) {
                  const span = bio.normalMax - bio.normalMin;
                  if (numVal < bio.normalMin) {
                    markerPercent = Math.max(4, 25 - ((bio.normalMin - numVal) / span) * 20);
                  } else if (numVal > bio.normalMax) {
                    markerPercent = Math.min(96, 75 + ((numVal - bio.normalMax) / span) * 20);
                  } else {
                    markerPercent = 25 + ((numVal - bio.normalMin) / span) * 50;
                  }
                }

                return (
                  <div
                    key={`bio-${idx}`}
                    className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-base">{bio.name}</h4>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                              isCrit
                                ? "bg-rose-600 text-white border-rose-700"
                                : isHigh
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : isLow
                                ? "bg-sky-50 text-sky-700 border-sky-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {bio.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Reference Interval: {bio.normalMin ?? "0"} – {bio.normalMax ?? "100"} {bio.unit}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-end">
                          <span className="text-2xl font-black text-slate-900 font-mono">
                            {bio.value}
                          </span>
                          <span className="text-xs font-bold text-slate-500 ms-1">{bio.unit}</span>
                        </div>
                        <TTSButton
                          text={`${bio.name}: ${bio.value} ${bio.unit}. Status is ${bio.status}. ${
                            bio.interpretation[language] || bio.interpretation.en
                          }`}
                          size="sm"
                          label="Listen"
                        />
                      </div>
                    </div>

                    <div className="mt-4 mb-2">
                      <div className="relative h-3 w-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-rose-500 shadow-inner">
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-slate-950 border-2 border-white shadow-md ring-2 ring-slate-900/20 transition-all"
                          style={{ left: `${markerPercent}%` }}
                          title={`${bio.value} ${bio.unit}`}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1.5">
                        <span>Low</span>
                        <span className="text-emerald-700">Healthy Target</span>
                        <span className="text-rose-600">High / Critical</span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 mt-2 font-medium leading-relaxed">
                      {bio.interpretation[language] || bio.interpretation.en}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: Scannable Pakistani DRAP Generics & Monthly PKR Savings Cards */}
      {activeSubTab === "generics" && record.generics && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-emerald-600" />
                DRAP-Approved Pakistani Generic Equivalents
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Bioequivalent local brands that reduce monthly household medicine bills.
              </p>
            </div>
            {record.totalMonthlySavingsPKR ? (
              <div className="px-4 py-2.5 bg-emerald-50 rounded-2xl border border-emerald-200 text-end shrink-0">
                <span className="text-[11px] text-emerald-800 font-bold uppercase tracking-wider block">
                  Monthly Household Savings
                </span>
                <span className="text-xl font-black text-emerald-700 font-mono">
                  PKR {record.totalMonthlySavingsPKR.toLocaleString()} / mo
                </span>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {record.generics.map((gen, idx) => (
              <div
                key={`gen-${idx}`}
                className="rounded-2xl p-4 border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Prescribed Brand
                      </span>
                      <h4 className="font-extrabold text-slate-900 text-base">{gen.prescribedBrand}</h4>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">{gen.activeMolecule}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 font-mono">
                      Save Rs. {gen.monthlySavingsPKR}
                    </span>
                  </div>

                  <div className="mt-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
                      Recommended Local Generic
                    </span>
                    <p className="font-bold text-emerald-900 text-sm mt-0.5">{gen.pakistaniGeneric}</p>
                    <p className="text-xs text-slate-600 mt-1">{gen.drapApprovedNotes}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70 font-mono">
                  <span className="text-slate-500 line-through">Brand: Rs. {gen.originPricePKR}</span>
                  <span className="font-extrabold text-slate-900">Generic: Rs. {gen.genericPricePKR}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prescription Diff & Longitudinal Comparison Card */}
      {record.prescriptionDiff && record.prescriptionDiff.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-200/80">
                <GitCompare className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-base">
                  Prescription Diff &amp; Longitudinal Comparison
                </h4>
                <p className="text-xs text-slate-500">
                  Compared against patient&apos;s previous active medications in DB
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {record.prescriptionDiff.map((diff, idx) => {
              const badgeStyle =
                diff.status === "duplicate_therapy"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : diff.status === "changed"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : diff.status === "continued"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-sky-50 text-sky-700 border-sky-200";
              const badgeLabel =
                diff.status === "duplicate_therapy"
                  ? "Duplicate Therapy"
                  : diff.status === "changed"
                  ? "Changed"
                  : diff.status === "continued"
                  ? "Continued"
                  : "New";

              return (
                <div
                  key={`diff-${idx}`}
                  className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">
                      {diff.medicineName} {diff.strength}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${badgeStyle}`}>
                      {badgeLabel}
                    </span>
                  </div>
                  {diff.previousReference && (
                    <p className="text-[11px] font-mono text-slate-500">
                      Prior Active: {diff.previousReference}
                    </p>
                  )}
                  <p className="text-slate-600 leading-relaxed">{diff.notes}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Caregiver & Doctor Emergency Alert Card */}
      <CaregiverEmergencyCard record={record} />

      {/* Doctor Questions Checklist */}
      {record.doctorQuestions && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200/70">
              <HelpCircle className="w-4 h-4" />
            </div>
            <h4 className="font-bold text-slate-900 text-base">
              {isUrdu
                ? "ڈاکٹر سے پوچھنے کے لیے اہم سوالات"
                : isRoman
                ? "Doctor se poochne ke liye zaroori sawalat"
                : "Smart Questions to Ask Your Doctor"}
            </h4>
          </div>
          <ul className="space-y-2 text-sm text-slate-800 font-medium">
            {(record.doctorQuestions[language] || record.doctorQuestions.en).map((q, i) => (
              <li
                key={`dq-${i}`}
                className="flex items-start gap-2.5 bg-slate-50/70 p-3 rounded-xl border border-slate-200/70"
              >
                <span className="w-5 h-5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-xs flex items-center justify-center shrink-0 font-bold mt-0.5">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{q}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
