"use client";

import React, { useState, useEffect } from "react";
import { DemoUploadBar } from "@/components/DemoUploadBar";
import { AgentTracePanel } from "@/components/AgentTracePanel";
import { ResultsView } from "@/components/ResultsView";
import { FollowUpChat } from "@/components/FollowUpChat";
import { DocumentAnalysisResult, AgentStepTrace, TelemetryInfo } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { AlertCircle, RefreshCw, Sparkles, ShieldCheck, ShieldAlert, Plus, X } from "lucide-react";

export const WorkspaceView: React.FC = () => {
  const { activePatientId } = useAccessibility();
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [currentMimeType, setCurrentMimeType] = useState<string>("image/png");
  const [currentSampleHint, setCurrentSampleHint] = useState<"sample_1_rx" | "sample_2_lab" | undefined>(undefined);
  const [imageLabel, setImageLabel] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [traces, setTraces] = useState<AgentStepTrace[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetryInfo | null>(null);
  const [latestResult, setLatestResult] = useState<DocumentAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Patient Allergy Profile state (customizable tags persisted to DB)
  const [allergies, setAllergies] = useState<string[]>(["Sulfa Drugs", "Penicillin sensitivity (mild)"]);
  const [newAllergyInput, setNewAllergyInput] = useState("");
  const [savingAllergies, setSavingAllergies] = useState(false);

  useEffect(() => {
    fetch("/api/db?type=patients")
      .then((r) => r.json())
      .then((d) => {
        const patient = (d.patients || []).find((p: { id: string }) => p.id === activePatientId) || d.patients?.[0];
        if (patient?.allergies) {
          setAllergies(patient.allergies);
        }
      })
      .catch(() => {
        // Ignore initial load errors
      });
  }, [activePatientId]);

  const persistAllergies = async (updatedList: string[]) => {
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
      const data = await res.json();
      if (data.success && data.patient?.allergies) {
        setAllergies(data.patient.allergies);
      }
    } catch {
      // Revert silently if offline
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
    const next = [...allergies, cleaned];
    setNewAllergyInput("");
    setAllergies(next);
    await persistAllergies(next);
  };

  const handleRemoveAllergy = async (tag: string) => {
    if (savingAllergies) return;
    const next = allergies.filter((a) => a !== tag);
    setAllergies(next);
    await persistAllergies(next);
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

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || "";

        for (const evt of events) {
          if (!evt.trim()) continue;
          const lines = evt.split(/\r?\n/);
          let eventType = "";
          let dataStr = "";

          for (const line of lines) {
            if (line.startsWith("event: ")) {
              eventType = line.replace("event: ", "").trim();
            } else if (line.startsWith("data: ")) {
              dataStr = line.replace("data: ", "").trim();
            }
          }

          if (dataStr) {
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
                  setLatestResult(parsedData.record);
                  if (parsedData.record.telemetry && !parsedData.telemetry) {
                    setTelemetry(parsedData.record.telemetry);
                  }
                }
              } else if (eventType === "error") {
                setErrorMessage(parsedData.message || "An error occurred during agent analysis");
              }
            } catch (pErr) {
              console.warn("Parse error for event line:", pErr);
            }
          }
        }
      }
    } catch (err: unknown) {
      console.error("Agent execution error:", err);
      const msg = err instanceof Error ? err.message : "Multi-agent streaming pipeline failed";
      setErrorMessage(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const hasActiveDocument = Boolean(currentImage || traces.length > 0 || latestResult || errorMessage);

  return (
    <div className="space-y-6">
      {/* 1-Click Demo Cards & Upload Dropzone */}
      <DemoUploadBar onImageSelected={startAnalysis} isAnalyzing={isAnalyzing} />

      {/* Patient Allergy Profile Bar (Persisted in DB & checked by Safety Agent) */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-1 rounded-full border border-rose-200 dark:border-rose-800/70">
            <ShieldAlert className="w-3.5 h-3.5" />
            Ammi&apos;s Documented Allergies:
          </span>
          {allergies.length === 0 ? (
            <span className="text-xs text-slate-500 dark:text-slate-400 italic">No allergies recorded</span>
          ) : (
            allergies.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveAllergy(tag)}
                  className="text-amber-700 dark:text-amber-300 hover:text-rose-700 dark:hover:text-rose-300"
                  aria-label={`Remove ${tag} allergy`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>

        <form onSubmit={handleAddAllergy} className="flex items-center gap-2">
          <input
            type="text"
            value={newAllergyInput}
            onChange={(e) => setNewAllergyInput(e.target.value)}
            placeholder="Add allergy (e.g. NSAID, Sulfa)..."
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 text-xs w-52"
          />
          <button
            type="submit"
            disabled={!newAllergyInput.trim() || savingAllergies}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Desktop 12-Col Grid / Mobile Stacked Workspace */}
      {hasActiveDocument ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 Columns: Document Preview + Vertical Timeline Stepper */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-28">
            {currentImage && (
              <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/70 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-800/70">
                    Active Document
                  </span>
                  {isAnalyzing && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-300">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Analyzing...
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-20 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentImage}
                      alt="Document Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm line-clamp-2">{imageLabel}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {isAnalyzing
                        ? "Multi-agent tools running sequentially..."
                        : errorMessage
                        ? "Pipeline paused on upstream error"
                        : "Clinical extraction complete"}
                    </p>
                  </div>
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

          {/* Right 7 Columns: Clinical Alerts, Results, Caregiver Card, Follow-Up Chat */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            {errorMessage && (
              <div className="p-5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 border-s-4 border-s-rose-500 text-rose-950 dark:text-rose-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-300 mt-0.5" />
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm">Gemini Vision / Agent Error</h4>
                    <p className="text-xs mt-1 text-rose-900 dark:text-rose-200 break-words leading-relaxed">{errorMessage}</p>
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
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 self-start sm:self-center shadow-xs transition-colors"
                  >
                    Retry Analysis
                  </button>
                )}
              </div>
            )}

            {isAnalyzing && !latestResult && !errorMessage && (
              <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-8 border border-slate-200/80 dark:border-slate-800 shadow-sm text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800/70 text-teal-700 dark:text-teal-300 mx-auto flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 animate-spin" />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-slate-50 text-base">
                  Orchestrating Clinical Safety Agents...
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Extracting handwritten prescriptions, cross-checking Ammi&apos;s Loprin/Glucophage history &amp; allergies, and calculating DRAP PKR savings.
                </p>
              </div>
            )}

            {latestResult && (
              <div className="space-y-6 animate-fadeIn">
                <ResultsView
                  record={latestResult}
                  onRecordUpdated={(updated) => setLatestResult(updated)}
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
        /* Clean Empty State Hero Prompt */
        <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-8 sm:p-10 border border-slate-200/80 dark:border-slate-800 shadow-sm text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white mx-auto flex items-center justify-center shadow-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
            Ready to Decode Handwritten Prescriptions &amp; Lab Reports
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            Click <strong className="text-slate-800 dark:text-slate-200">Sample 1 (Handwritten Rx)</strong> or{" "}
            <strong className="text-slate-800 dark:text-slate-200">Sample 2 (Chughtai Lab)</strong> above, or upload a photo to launch the 6-tool Gemini Vision, Drug Safety, Allergy Guard &amp; DRAP Generics pipeline.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              Brufen + Loprin &amp; Penicillin Allergy Guard
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
              Duplicate Therapy Deduplication
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
              HITL &lt;85% Handwriting Verification
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
