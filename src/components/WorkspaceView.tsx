"use client";

import React, { useState, useEffect } from "react";
import { DemoUploadBar } from "@/components/DemoUploadBar";
import { AgentTracePanel } from "@/components/AgentTracePanel";
import { ResultsView } from "@/components/ResultsView";
import { FollowUpChat } from "@/components/FollowUpChat";
import { DocumentAnalysisResult, AgentStepTrace, TelemetryInfo } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { AlertCircle, RefreshCw, Sparkles, ShieldCheck, ShieldAlert, Plus, X } from "lucide-react";

interface WorkspaceViewProps {
  onOpenPharmacistQueue?: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({ onOpenPharmacistQueue }) => {
  const { activePatientId, activePatient, refreshPatients } = useAccessibility();
  const { showToast } = useToast();
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [currentMimeType, setCurrentMimeType] = useState<string>("image/png");
  const [currentSampleHint, setCurrentSampleHint] = useState<"sample_1_rx" | "sample_2_lab" | undefined>(undefined);
  const [imageLabel, setImageLabel] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [traces, setTraces] = useState<AgentStepTrace[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetryInfo | null>(null);
  const [latestResult, setLatestResult] = useState<DocumentAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [allergies, setAllergies] = useState<string[]>(["Sulfa Drugs", "Penicillin sensitivity (mild)"]);
  const [newAllergyInput, setNewAllergyInput] = useState("");
  const [savingAllergies, setSavingAllergies] = useState(false);

  const patientDisplayName = activePatient?.name || "Patient";
  const patientShortName = patientDisplayName.split(" (")[0].trim() || patientDisplayName;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/db?type=patients")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(d?.error || `Failed to load patient profile (HTTP ${r.status}).`);
        }
        return d;
      })
      .then((d) => {
        if (cancelled) return;
        const patient =
          (d.patients || []).find((p: { id: string }) => p.id === activePatientId) || d.patients?.[0];
        if (patient?.allergies) {
          setAllergies(patient.allergies);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast({
            variant: "warning",
            title: "Profile Sync Warning",
            message: err instanceof Error ? err.message : "Could not refresh patient allergies."
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activePatientId, showToast]);

  const persistAllergies = async (updatedList: string[], previousList: string[]): Promise<boolean> => {
    setSavingAllergies(true);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "updateAllergies",
          patientId: activePatientId,
          allergies: updatedList
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.patient?.allergies) {
        throw new Error(data?.error || `Unable to update allergies (HTTP ${res.status}).`);
      }
      setAllergies(data.patient.allergies);
      void refreshPatients();
      return true;
    } catch (err) {
      setAllergies(previousList);
      showToast({
        variant: "error",
        title: "Allergy Update Failed",
        message:
          err instanceof Error
            ? err.message
            : "Could not persist allergy changes. Reverted to previous list."
      });
      return false;
    } finally {
      setSavingAllergies(false);
    }
  };

  const handleAddAllergy = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newAllergyInput.trim();
    if (!cleaned || savingAllergies) return;
    if (allergies.some((a) => a.toLowerCase() === cleaned.toLowerCase())) {
      setNewAllergyInput("");
      return;
    }
    const previous = allergies;
    const next = [...allergies, cleaned];
    setNewAllergyInput("");
    setAllergies(next);
    const saved = await persistAllergies(next, previous);
    if (!saved) {
      setNewAllergyInput(cleaned);
    }
  };

  const handleRemoveAllergy = async (tag: string) => {
    if (savingAllergies) return;
    const previous = allergies;
    const next = allergies.filter((a) => a !== tag);
    setAllergies(next);
    await persistAllergies(next, previous);
  };

  const startAnalysis = async (
    base64: string,
    mimeType: string,
    label: string,
    sampleHint?: "sample_1_rx" | "sample_2_lab"
  ) => {
    setCurrentImage(base64);
    setCurrentMimeType(mimeType);
    setCurrentSampleHint(sampleHint);
    setImageLabel(label);
    setIsAnalyzing(true);
    setTraces([]);
    setTelemetry(null);
    setLatestResult(null);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/agent/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          patientId: activePatientId,
          ...(sampleHint ? { sampleHint } : {})
        })
      });

      if (!response.ok || !response.body) {
        let errDetail = `Server returned ${response.status}: Failed to start multi-agent analysis`;
        try {
          const errJson = await response.json();
          if (errJson?.error) {
            errDetail = errJson.code ? `[${errJson.code}] ${errJson.error}` : errJson.error;
          }
        } catch {
          // Non-JSON error response
        }
        throw new Error(errDetail);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let receivedResult = false;
      let streamError: string | null = null;
      let parseFailureCount = 0;

      const processSseEvent = (evt: string) => {
        if (!evt.trim()) return;
        const lines = evt.split(/\r?\n/);
        let eventType = "";
        const dataLines: string[] = [];

        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventType = line.slice("event:".length).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice("data:".length).trimStart());
          }
        }

        const dataStr = dataLines.join("\n").trim();
        if (!dataStr) return;

        try {
          const parsedData = JSON.parse(dataStr);
          if (eventType === "trace") {
            setTraces((prev) => {
              const idx = prev.findIndex((t) => t.id === parsedData.id);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = parsedData;
                return copy;
              }
              return [...prev, parsedData];
            });
          } else if (eventType === "result") {
            if (parsedData.telemetry) {
              setTelemetry(parsedData.telemetry);
            }
            if (parsedData.record) {
              receivedResult = true;
              setLatestResult(parsedData.record);
              if (parsedData.record.telemetry && !parsedData.telemetry) {
                setTelemetry(parsedData.record.telemetry);
              }
            }
          } else if (eventType === "error") {
            streamError = parsedData.message || "An error occurred during agent analysis";
            setErrorMessage(streamError);
          }
        } catch (pErr) {
          parseFailureCount += 1;
          console.warn("Parse error for SSE event:", pErr);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          if (buffer.trim()) {
            const trailingEvents = buffer.split(/\r?\n\r?\n/);
            for (const trailingEvt of trailingEvents) {
              processSseEvent(trailingEvt);
            }
            buffer = "";
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || "";

        for (const evt of events) {
          processSseEvent(evt);
        }
      }

      if (!receivedResult && !streamError) {
        const missingResultMsg =
          parseFailureCount > 0
            ? "Received malformed stream data from the clinical agent pipeline. Please click Retry Analysis."
            : "The analysis stream closed before returning clinical results. Please check your connection and click Retry Analysis.";
        setErrorMessage(missingResultMsg);
        showToast({
          variant: "error",
          title: "Incomplete Analysis Stream",
          message: missingResultMsg
        });
      }
    } catch (err: unknown) {
      console.error("Agent execution error:", err);
      const msg = err instanceof Error ? err.message : "Multi-agent streaming pipeline failed";
      setErrorMessage(msg);
      showToast({
        variant: "error",
        title: "Analysis Failed",
        message: msg
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const hasActiveDocument = Boolean(currentImage || traces.length > 0 || latestResult || errorMessage);

  return (
    <div className="space-y-6">
      {/* Prescription Upload Card & 1-Click Test Cases */}
      <DemoUploadBar onImageSelected={startAnalysis} isAnalyzing={isAnalyzing} />

      {/* Calm Documented Allergies Strip */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl px-5 py-4 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/35 px-2.5 py-1 rounded-full border border-rose-200 dark:border-rose-900/70">
            <ShieldAlert className="w-3.5 h-3.5" />
            {patientShortName}&apos;s Documented Allergies
          </span>
          {allergies.length === 0 ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">No allergies recorded</span>
          ) : (
            allergies.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-900/70"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  data-compact-btn
                  onClick={() => handleRemoveAllergy(tag)}
                  className="text-amber-700 dark:text-amber-300 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
                  aria-label={`Remove ${tag} allergy`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>

        <form onSubmit={handleAddAllergy} className="flex items-center gap-2 w-full lg:w-auto">
          <input
            type="text"
            value={newAllergyInput}
            onChange={(e) => setNewAllergyInput(e.target.value)}
            placeholder="Add allergy (e.g. NSAID, Sulfa)..."
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/20 text-xs flex-1 min-w-0 sm:w-56"
          />
          <button
            type="submit"
            disabled={!newAllergyInput.trim() || savingAllergies}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Breathing 12-Column Clinical Workspace */}
      {hasActiveDocument ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 Cols: Sticky Document Preview aligned to h-16 header (lg:top-20) + Collapsible Trace */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            {currentImage && (
              <div className="bg-white dark:bg-[#111827] rounded-2xl p-4 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#0D9488] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800/80">
                    Scanned Document
                  </span>
                  {isAnalyzing && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] dark:text-teal-300">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Analyzing
                    </span>
                  )}
                </div>

                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden max-h-60 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentImage}
                    alt="Document Preview"
                    className="w-full h-48 object-contain"
                  />
                </div>

                <div className="min-w-0">
                  <h3 className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] text-xs line-clamp-2">
                    {imageLabel}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAnalyzing
                      ? "Running safety & generic checks..."
                      : errorMessage
                      ? "Analysis interrupted"
                      : "Clinical analysis ready"}
                  </p>
                </div>
              </div>
            )}

            <AgentTracePanel
              traces={traces}
              isAnalyzing={isAnalyzing}
              telemetry={telemetry}
              record={latestResult}
            />
          </div>

          {/* Right 8 Cols: Clinical Safety Verdict, Structured Results, Follow-Up Chat */}
          <div className="lg:col-span-8 space-y-6 min-w-0">
            {errorMessage && (
              <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/70 border-s-4 border-s-rose-600 text-rose-950 dark:text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm">Clinical Analysis Error</h4>
                    <p className="text-xs mt-1 text-rose-900 dark:text-rose-200 break-words leading-relaxed">
                      {errorMessage}
                    </p>
                  </div>
                </div>
                {currentImage && (
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() =>
                      startAnalysis(
                        currentImage,
                        currentMimeType,
                        imageLabel || "Retry Document",
                        currentSampleHint
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 self-start sm:self-center transition-colors"
                  >
                    Retry Analysis
                  </button>
                )}
              </div>
            )}

            {isAnalyzing && !latestResult && !errorMessage && (
              <div className="bg-white dark:bg-[#111827] rounded-2xl p-10 border border-[#E2E8F0] dark:border-[#1E293B] text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70 text-[#0D9488] dark:text-teal-300 mx-auto flex items-center justify-center">
                  <RefreshCw className="w-5 h-5 animate-spin" />
                </div>
                <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-base">
                  Reviewing Prescription Safety...
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  Checking handwritten medicines, cross-referencing {patientShortName}&apos;s active medications &amp; allergies, and matching DRAP generics.
                </p>
              </div>
            )}

            {latestResult && (
              <div className="space-y-6 animate-fadeIn">
                <ResultsView
                  record={latestResult}
                  onRecordUpdated={(updated) => setLatestResult(updated)}
                  onSendToPharmacist={onOpenPharmacistQueue}
                />

                <FollowUpChat
                  patientId={activePatientId}
                  documentContext={{
                    documentType: latestResult.documentType,
                    doctorOrLabInfo: latestResult.doctorOrLabInfo,
                    medicines: latestResult.medicines,
                    biomarkers: latestResult.biomarkers,
                    interactions: latestResult.interactions,
                    generics: latestResult.generics,
                    totalMonthlySavingsPKR: latestResult.totalMonthlySavingsPKR
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-10 border border-[#E2E8F0] dark:border-[#1E293B] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0D9488] dark:text-teal-300 mx-auto flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Calm, Verified Prescription Intelligence
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            Upload a prescription photo or click{" "}
            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">Sample 1</strong> /{" "}
            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">Sample 2</strong> above to check drug interactions, allergy conflicts, and Pakistani generic savings.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
              Allergy &amp; Interaction Guard
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
              Prescription Version Diff
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
              Pharmacist Verification Queue
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
