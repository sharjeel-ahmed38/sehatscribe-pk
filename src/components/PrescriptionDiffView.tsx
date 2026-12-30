"use client";

import React, { useMemo, useState } from "react";
import {
  GitCompare,
  PlusCircle,
  MinusCircle,
  RefreshCw,
  CheckCircle2,
  FlaskConical,
  ArrowRight,
  AlertTriangle
} from "lucide-react";
import { LabBiomarker, DocumentAnalysisResult, ExtractedMedicine } from "@/lib/types";
import { lookupPakistanMedicine } from "@/lib/pakMedicineDb";
import { useAccessibility } from "@/lib/accessibilityContext";
import { getTranslations } from "@/lib/i18n";

interface PrescriptionDiffViewProps {
  records: DocumentAnalysisResult[];
  patientName: string;
}

type DiffStatus = "added" | "removed" | "modified" | "unchanged";

interface MedicineDiffRow {
  key: string;
  status: DiffStatus;
  activeSalt?: string;
  sameSaltBrandSwitch: boolean;
  baseMed?: ExtractedMedicine;
  targetMed?: ExtractedMedicine;
  changeSummary?: string;
}

function normalizeRoot(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(\d+\s*(mg|mcg|g|ml)|tab|tablet|cap|capsule|syrup|syp)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatSpec(med: ExtractedMedicine): string {
  return [med.strength, med.frequency].filter(Boolean).join(" • ") || "As directed";
}

function getVersionMatchKey(med: ExtractedMedicine): { key: string; salt?: string } {
  const pak = lookupPakistanMedicine(med.name);
  if (pak) {
    return { key: `salt:${pak.id}`, salt: pak.activeSalt };
  }
  return { key: `name:${normalizeRoot(med.name)}` };
}

export const PrescriptionDiffView: React.FC<PrescriptionDiffViewProps> = ({
  records,
  patientName
}) => {
  const { language } = useAccessibility();
  const t = getTranslations(language);

  const prescriptions = useMemo(() => {
    return records
      .filter((r) => r.documentType === "prescription")
      .sort(
        (a, b) =>
          new Date(a.rawAnalysisTimestamp).getTime() -
          new Date(b.rawAnalysisTimestamp).getTime()
      );
  }, [records]);

  const labReports = useMemo(() => {
    return records
      .filter((r) => r.documentType === "lab_report" && Array.isArray(r.biomarkers) && r.biomarkers.length > 0)
      .sort(
        (a, b) =>
          new Date(b.rawAnalysisTimestamp).getTime() -
          new Date(a.rawAnalysisTimestamp).getTime()
      );
  }, [records]);

  const defaultBaseId =
    prescriptions.length >= 2 ? prescriptions[prescriptions.length - 2].id : prescriptions[0]?.id || "";
  const defaultTargetId = prescriptions[prescriptions.length - 1]?.id || "";

  const [selectedBaseId, setSelectedBaseId] = useState<string>("");
  const [selectedTargetId, setSelectedTargetId] = useState<string>("");

  const effectiveBaseId = prescriptions.some((p) => p.id === selectedBaseId)
    ? selectedBaseId
    : defaultBaseId;
  const effectiveTargetId = prescriptions.some((p) => p.id === selectedTargetId)
    ? selectedTargetId
    : defaultTargetId;

  const baseRecord = prescriptions.find((p) => p.id === effectiveBaseId);
  const targetRecord = prescriptions.find((p) => p.id === effectiveTargetId);

  const diffRows = useMemo<MedicineDiffRow[]>(() => {
    if (!baseRecord || !targetRecord) return [];

    const baseMeds = baseRecord.medicines || [];
    const targetMeds = targetRecord.medicines || [];

    const baseMap = new Map<string, { med: ExtractedMedicine; salt?: string }>();
    for (const m of baseMeds) {
      const match = getVersionMatchKey(m);
      baseMap.set(match.key, { med: m, salt: match.salt });
    }

    const targetMap = new Map<string, { med: ExtractedMedicine; salt?: string }>();
    for (const m of targetMeds) {
      const match = getVersionMatchKey(m);
      targetMap.set(match.key, { med: m, salt: match.salt });
    }

    const allKeys = Array.from(new Set([...baseMap.keys(), ...targetMap.keys()]));
    const rows: MedicineDiffRow[] = [];

    for (const key of allKeys) {
      const b = baseMap.get(key);
      const tg = targetMap.get(key);

      if (!b && tg) {
        rows.push({
          key,
          status: "added",
          activeSalt: tg.salt,
          sameSaltBrandSwitch: false,
          targetMed: tg.med,
          changeSummary: formatSpec(tg.med)
        });
      } else if (b && !tg) {
        rows.push({
          key,
          status: "removed",
          activeSalt: b.salt,
          sameSaltBrandSwitch: false,
          baseMed: b.med,
          changeSummary: formatSpec(b.med)
        });
      } else if (b && tg) {
        const oldSpec = formatSpec(b.med);
        const newSpec = formatSpec(tg.med);
        const oldRoot = normalizeRoot(b.med.name);
        const newRoot = normalizeRoot(tg.med.name);
        const brandSwitched = oldRoot !== newRoot;
        const doseChanged =
          (b.med.strength || "").trim().toLowerCase() !==
            (tg.med.strength || "").trim().toLowerCase() ||
          (b.med.frequency || "").trim().toLowerCase() !==
            (tg.med.frequency || "").trim().toLowerCase();

        if (doseChanged || brandSwitched) {
          rows.push({
            key,
            status: "modified",
            activeSalt: tg.salt || b.salt,
            sameSaltBrandSwitch: brandSwitched,
            baseMed: b.med,
            targetMed: tg.med,
            changeSummary:
              doseChanged
                ? `${oldSpec} -> ${newSpec}`
                : `${b.med.name} -> ${tg.med.name}`
          });
        } else {
          rows.push({
            key,
            status: "unchanged",
            activeSalt: tg.salt || b.salt,
            sameSaltBrandSwitch: false,
            baseMed: b.med,
            targetMed: tg.med,
            changeSummary: newSpec
          });
        }
      }
    }

    const order: Record<DiffStatus, number> = {
      added: 0,
      modified: 1,
      removed: 2,
      unchanged: 3
    };
    return rows.sort((a, b) => order[a.status] - order[b.status]);
  }, [baseRecord, targetRecord]);

  const counts = useMemo(() => {
    return diffRows.reduce(
      (acc, r) => {
        acc[r.status] += 1;
        return acc;
      },
      { added: 0, removed: 0, modified: 0, unchanged: 0 }
    );
  }, [diffRows]);

  const labContextItems = useMemo(() => {
    const items: Array<{ labDate: string; labName: string; bio: LabBiomarker; relevanceNote: string }> = [];
    const activeMedText = diffRows
      .filter((r) => r.status !== "removed")
      .map((r) => `${r.targetMed?.name || ""} ${r.activeSalt || ""}`.toLowerCase())
      .join(" ");

    for (const lab of labReports.slice(0, 2)) {
      for (const bio of lab.biomarkers || []) {
        const lower = bio.name.toLowerCase();
        let relevanceNote = "";
        if (lower.includes("hba1c") || lower.includes("sugar") || lower.includes("glucose")) {
          if (activeMedText.includes("metformin") || activeMedText.includes("glucophage")) {
            relevanceNote = "Glycemic control context for Metformin / Glucophage regimen";
          }
        } else if (lower.includes("creatinine") || lower.includes("egfr") || lower.includes("kidney")) {
          relevanceNote = "Renal baseline relevant to Metformin & NSAID safety";
        } else if (lower.includes("hemoglobin") || lower.includes("hb")) {
          relevanceNote = "Relevant when co-prescribing Aspirin / NSAIDs (GI bleed watch)";
        }

        if (bio.status !== "Normal" || relevanceNote) {
          items.push({
            labDate: lab.doctorOrLabInfo?.date || lab.rawAnalysisTimestamp.slice(0, 10),
            labName: lab.doctorOrLabInfo?.clinicOrLabName || "Lab Report",
            bio,
            relevanceNote
          });
        }
      }
    }

    return items.slice(0, 4);
  }, [labReports, diffRows]);

  if (prescriptions.length < 2) {
    return null;
  }

  return (
    <section className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-5 text-start">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0D9488] dark:text-teal-300 uppercase tracking-wider">
            <GitCompare className="w-4 h-4 shrink-0" />
            <span>{t.diff.title}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {patientName} — {t.diff.subtitle}
          </p>
        </div>

        {/* Summary Counters */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/70">
            +<bdi dir="ltr">{counts.added}</bdi> {t.diff.added}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70">
            <bdi dir="ltr">{counts.modified}</bdi> {t.diff.modified}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70">
            -<bdi dir="ltr">{counts.removed}</bdi> {t.diff.removed}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <bdi dir="ltr">{counts.unchanged}</bdi> {t.diff.unchanged}
          </span>
        </div>
      </div>

      {/* Side-by-Side Version Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {t.diff.baseVersion}
          </label>
          <select
            value={effectiveBaseId}
            onChange={(e) => setSelectedBaseId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#0D9488]"
          >
            {prescriptions.map((rx, idx) => {
              const ver = rx.prescriptionVersion || `v${idx + 1}`;
              const dt = rx.doctorOrLabInfo?.date || rx.rawAnalysisTimestamp.slice(0, 10);
              const doc = rx.doctorOrLabInfo?.doctorName || rx.doctorOrLabInfo?.clinicOrLabName || "Prescription";
              return (
                <option key={rx.id} value={rx.id}>
                  {ver} • {dt} — {doc}
                </option>
              );
            })}
          </select>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {t.diff.targetVersion}
          </label>
          <select
            value={effectiveTargetId}
            onChange={(e) => setSelectedTargetId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#0D9488]"
          >
            {prescriptions.map((rx, idx) => {
              const ver = rx.prescriptionVersion || `v${idx + 1}`;
              const dt = rx.doctorOrLabInfo?.date || rx.rawAnalysisTimestamp.slice(0, 10);
              const doc = rx.doctorOrLabInfo?.doctorName || rx.doctorOrLabInfo?.clinicOrLabName || "Prescription";
              return (
                <option key={rx.id} value={rx.id}>
                  {ver} • {dt} — {doc}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Diff Rows */}
      {diffRows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
          {t.diff.noDiffMeds}
        </p>
      ) : (
        <div className="space-y-2.5">
          {diffRows.map((row) => {
            const medDisplay = row.targetMed?.name || row.baseMed?.name || "Medicine";

            const cardClass =
              row.status === "added"
                ? "bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70"
                : row.status === "removed"
                ? "bg-rose-50/50 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/70"
                : row.status === "modified"
                ? "bg-amber-50/50 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70"
                : "bg-slate-50/70 dark:bg-[#0B1120] border-[#E2E8F0] dark:border-[#1E293B]";

            return (
              <div
                key={row.key}
                className={`p-3.5 rounded-xl border transition-colors ${cardClass}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {row.status === "added" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700">
                        <PlusCircle className="w-3 h-3 shrink-0" />
                        <span>{t.diff.added}</span>
                      </span>
                    )}
                    {row.status === "removed" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-900/70 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-700">
                        <MinusCircle className="w-3 h-3 shrink-0" />
                        <span>{t.diff.removed}</span>
                      </span>
                    )}
                    {row.status === "modified" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                        <RefreshCw className="w-3 h-3 shrink-0" />
                        <span>{row.sameSaltBrandSwitch ? t.diff.sameSaltBrandSwitch : t.diff.modified}</span>
                      </span>
                    )}
                    {row.status === "unchanged" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>{t.diff.unchanged}</span>
                      </span>
                    )}

                    <bdi dir="ltr" className="font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                      {medDisplay}
                    </bdi>

                    {row.activeSalt && (
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">
                        (<bdi dir="ltr">{row.activeSalt}</bdi>)
                      </span>
                    )}
                  </div>

                  {row.changeSummary && (
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                      <bdi dir="ltr">{row.changeSummary}</bdi>
                    </div>
                  )}
                </div>

                {/* Side-by-side detail grid for modified or brand-switched rows */}
                {(row.baseMed || row.targetMed) && row.status === "modified" && (
                  <div className="mt-2.5 pt-2.5 border-t border-amber-200/70 dark:border-amber-800/50 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {row.baseMed && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-200/60 dark:border-amber-900/60">
                        <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block">
                          {t.diff.baselineLabel} (<bdi dir="ltr">{baseRecord?.prescriptionVersion || "v1"}</bdi>)
                        </span>
                        <bdi dir="ltr" className="font-semibold text-slate-700 dark:text-slate-300">
                          {row.baseMed.name} {row.baseMed.strength} • {row.baseMed.frequency}
                        </bdi>
                      </div>
                    )}
                    {row.targetMed && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-amber-300 dark:border-amber-700">
                        <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300 block">
                          {t.diff.newLabel} (<bdi dir="ltr">{targetRecord?.prescriptionVersion || "v2"}</bdi>)
                        </span>
                        <bdi dir="ltr" className="font-bold text-slate-900 dark:text-slate-50 inline-flex items-center gap-1">
                          <ArrowRight className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>
                            {row.targetMed.name} {row.targetMed.strength} • {row.targetMed.frequency}
                          </span>
                        </bdi>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Cross-Visit Lab Context Callout */}
      <div className="p-4 rounded-xl bg-teal-50/60 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800/70 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-teal-900 dark:text-teal-200">
          <FlaskConical className="w-4 h-4 text-[#0D9488] dark:text-teal-400 shrink-0" />
          <span>{t.diff.crossVisitLabContext}</span>
        </div>

        {labContextItems.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-400">{t.diff.noLabContext}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {labContextItems.map((item, idx) => {
              const isAlert = item.bio.status !== "Normal";
              return (
                <div
                  key={`${item.bio.name}-${idx}`}
                  className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-teal-200/70 dark:border-teal-900/60 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <bdi dir="ltr" className="font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.bio.name}
                    </bdi>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        isAlert
                          ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800"
                          : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
                      }`}
                    >
                      <bdi dir="ltr">
                        {item.bio.value} {item.bio.unit} ({item.bio.status})
                      </bdi>
                    </span>
                  </div>
                  {item.relevanceNote && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1">
                      {isAlert && <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />}
                      <span>{item.relevanceNote}</span>
                    </p>
                  )}
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    <bdi dir="ltr">{item.labName} • {item.labDate}</bdi>
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
