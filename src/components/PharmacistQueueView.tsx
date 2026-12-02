"use client";

import React, { useState, useEffect } from "react";
import {
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Check,
  X,
  ClipboardList,
  ShieldAlert,
  Printer
} from "lucide-react";
import { ClinicalAuditLogEntry, DocumentAnalysisResult, MedicationScheduleItem, PatientProfile } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { openPrintableClinicalReport } from "@/lib/reportGenerator";

export const PharmacistQueueView: React.FC = () => {
  const { activePatientId } = useAccessibility();
  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);
  const [auditLogs, setAuditLogs] = useState<ClinicalAuditLogEntry[]>([]);
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [schedules, setSchedules] = useState<MedicationScheduleItem[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editStrength, setEditStrength] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadQueue = () => {
    fetch(`/api/db?type=all&patientId=${activePatientId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.records) setRecords(d.records);
        if (d.auditLogs) setAuditLogs(d.auditLogs);
        if (d.schedules) setSchedules(d.schedules);
        const found = (d.patients || []).find((p: PatientProfile) => p.id === activePatientId) || d.patients?.[0];
        if (found) setPatient(found);
      })
      .catch((err) => console.error("Pharmacist queue fetch error:", err));
  };

  useEffect(() => {
    loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePatientId]);

  const handleSaveEdit = async (recordId: string, medIndex: number) => {
    if (!editName.trim() || busyId) return;
    setBusyId(`${recordId}-${medIndex}`);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verifyMedicine",
          patientId: activePatientId,
          recordId,
          medicineIndex: medIndex,
          newName: editName.trim(),
          newStrength: editStrength.trim()
        })
      });
      const data = await res.json();
      if (data.success && data.record) {
        setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
        if (data.auditLogs) setAuditLogs(data.auditLogs);
        setEditingKey(null);
        setStatusMessage("Medicine updated, safety checks re-executed, and logged to Clinical Audit Log.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveSignOff = async (recordId: string) => {
    if (busyId) return;
    setBusyId(recordId);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approveRecord",
          patientId: activePatientId,
          recordId,
          reviewerName: "Dr. Ayesha Khan, PharmD"
        })
      });
      const data = await res.json();
      if (data.success && data.record) {
        setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
        if (data.auditLogs) setAuditLogs(data.auditLogs);
        setStatusMessage(`Record ${recordId} approved & signed off.`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const rxRecords = records.filter((r) => r.documentType === "prescription" || (r.medicines && r.medicines.length > 0));

  return (
    <section className="mb-6 space-y-5">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-slate-900 text-teal-300 shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
                Pharmacist Verification View (HITL)
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 mt-1">
                Clinical Verification Queue &amp; Sign-Off
              </h2>
              <p className="text-xs text-slate-500">
                Flags extractions with confidence &lt;85% or clinical alerts for pharmacist verification &amp; persistent audit logging.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
            {rxRecords.length} Rx in Queue
          </span>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {rxRecords.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 bg-slate-50 rounded-xl text-center border border-slate-200/80">
            No scanned prescriptions in queue yet. Click <strong>Sample 1: Handwritten Rx</strong> below to queue a prescription for Pharmacist verification.
          </p>
        ) : (
          <div className="space-y-4">
            {rxRecords.map((rec) => {
              const isApproved = rec.pharmacistReview?.status === "approved";
              const alertCount = rec.interactions?.length || 0;

              return (
                <div
                  key={rec.id}
                  className="rounded-2xl p-4 sm:p-5 border border-slate-200/80 bg-slate-50/50 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {rec.doctorOrLabInfo.clinicOrLabName || rec.doctorOrLabInfo.doctorName}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isApproved
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {isApproved
                            ? `Approved • ${rec.pharmacistReview?.reviewedBy || "Pharmacist"}`
                            : "Pending Pharmacist Review"}
                        </span>
                        {alertCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <ShieldAlert className="w-3 h-3" />
                            {alertCount} Alert(s)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        Record ID: {rec.id} • Date: {rec.doctorOrLabInfo.date || "Today"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openPrintableClinicalReport(rec, patient, schedules)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Download Clinical Report</span>
                      </button>

                      <button
                        type="button"
                        disabled={isApproved || busyId === rec.id}
                        onClick={() => handleApproveSignOff(rec.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                          isApproved
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-default"
                            : "bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white shadow-xs"
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isApproved ? "Signed Off ✓" : busyId === rec.id ? "Signing..." : "Approve & Sign Off"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Medicine Verification Rows */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(rec.medicines || []).map((med, idx) => {
                      const conf = med.confidence ?? 95;
                      const needsAttention = conf < 85;
                      const key = `${rec.id}-${idx}`;
                      const isEditing = editingKey === key;

                      return (
                        <div
                          key={med.id || idx}
                          className={`p-3.5 rounded-xl border bg-white space-y-2 ${
                            needsAttention ? "border-amber-400 ring-1 ring-amber-200" : "border-slate-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-slate-900 text-sm">
                                  {med.name} {med.strength}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                                    needsAttention
                                      ? "bg-amber-50 text-amber-800 border-amber-300"
                                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  }`}
                                >
                                  {needsAttention && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                                  {conf}%
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">{med.frequency}</p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingKey(null);
                                } else {
                                  setEditingKey(key);
                                  setEditName(med.name);
                                  setEditStrength(med.strength);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>{isEditing ? "Cancel" : "Edit / Verify Medicine"}</span>
                            </button>
                          </div>

                          {isEditing && (
                            <div className="pt-2 border-t border-slate-100 space-y-2">
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                                  placeholder="Medicine Name"
                                />
                                <input
                                  type="text"
                                  value={editStrength}
                                  onChange={(e) => setEditStrength(e.target.value)}
                                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                                  placeholder="Strength"
                                />
                              </div>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === key || !editName.trim()}
                                  onClick={() => handleSaveEdit(rec.id, idx)}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-bold"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>{busyId === key ? "Saving..." : "Save & Re-Check Safety"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingKey(null)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                                >
                                  <X className="w-3 h-3" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Persistent Clinical Audit Log */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-teal-700" />
            Persistent Clinical Audit Log (DB-Backed)
          </h3>
          <span className="text-[11px] font-mono text-slate-500">{auditLogs.length} entries</span>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 italic">
            No pharmacist edits or sign-offs logged yet. Edit a medicine or click &quot;Approve &amp; Sign Off&quot; above.
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {auditLogs.slice(0, 8).map((log) => (
              <li
                key={log.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-bold text-[10px] uppercase me-2">
                    {log.action === "approved_signoff" ? "Sign-Off" : "Medicine Edit"}
                  </span>
                  <span className="font-medium text-slate-800">{log.summary}</span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
