"use client";

import React, { useState } from "react";
import {
  Check,
  Clock,
  Code2,
  ChevronDown,
  ChevronUp,
  Cpu,
  AlertOctagon,
  Gauge,
  Coins,
  ShieldCheck,
  AlertTriangle
} from "lucide-react";
import { AgentStepTrace, DocumentAnalysisResult, TelemetryInfo } from "@/lib/types";

interface AgentTracePanelProps {
  traces: AgentStepTrace[];
  isAnalyzing: boolean;
  telemetry?: TelemetryInfo | null;
  record?: DocumentAnalysisResult | null;
}

export const AgentTracePanel: React.FC<AgentTracePanelProps> = ({
  traces,
  isAnalyzing,
  telemetry,
  record
}) => {
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);

  if (traces.length === 0 && !isAnalyzing) {
    return null;
  }

  const toggleExpand = (id: string) => {
    setExpandedTraceId((prev) => (prev === id ? null : id));
  };

  const visionTrace = traces.find((t) => t.id === "step-1-vision");
  const safetyTrace = traces.find((t) => t.id === "step-2-safety");
  const redFlagTrace = traces.find((t) => t.id === "step-4-redflags");
  const summaryTrace = traces.find((t) => t.id === "step-6-summary");

  const activeModelLabel = telemetry?.modelUsed || visionTrace?.modelUsed || "Gemini Multimodal";
  const doneCount = traces.filter((t) => t.status === "done").length;

  // 6-Stage Clinical Transparency Checklist derived directly from live SSE traces & record
  const isApproved = record?.pharmacistReview?.status === "approved";
  const hasUncertainMeds = (record?.medicines || []).some((m) => (m.confidence ?? 95) < 85);
  const hasAlerts = (record?.interactions?.length || 0) > 0;
  const verificationDone = Boolean(record && isApproved);
  const verificationPending = Boolean(record && !isApproved && (hasUncertainMeds || hasAlerts));

  const clinicalChecklist: {
    step: number;
    label: string;
    status: "queued" | "running" | "done" | "pending_review" | "error";
    detail?: string;
  }[] = [
    {
      step: 1,
      label: "Prescription image received",
      status: traces.length > 0 || isAnalyzing ? "done" : "queued"
    },
    {
      step: 2,
      label: "OCR completed",
      status:
        visionTrace?.status === "error"
          ? "error"
          : visionTrace?.status === "done"
          ? "done"
          : visionTrace?.status === "running"
          ? "running"
          : "queued",
      detail: visionTrace?.durationMs ? `${visionTrace.durationMs}ms` : undefined
    },
    {
      step: 3,
      label: "Medicine extraction completed",
      status:
        visionTrace?.status === "error"
          ? "error"
          : visionTrace?.status === "done"
          ? "done"
          : "queued",
      detail: record
        ? `${record.medicines?.length || record.biomarkers?.length || 0} items`
        : undefined
    },
    {
      step: 4,
      label: "Historical comparison completed",
      status:
        safetyTrace?.status === "done"
          ? "done"
          : safetyTrace?.status === "running"
          ? "running"
          : "queued",
      detail: record?.prescriptionDiff ? `${record.prescriptionDiff.length} diffed` : undefined
    },
    {
      step: 5,
      label: "Allergy & interaction checks completed",
      status:
        safetyTrace?.status === "done" && redFlagTrace?.status === "done"
          ? "done"
          : safetyTrace?.status === "running" || redFlagTrace?.status === "running"
          ? "running"
          : "queued",
      detail: record ? `${record.interactions?.length || 0} alerts` : undefined
    },
    {
      step: 6,
      label: verificationDone
        ? "Verification Completed"
        : verificationPending
        ? "Verification Pending"
        : summaryTrace?.status === "done"
        ? "Verification Completed"
        : "Verification Pending",
      status: verificationDone
        ? "done"
        : verificationPending
        ? "pending_review"
        : summaryTrace?.status === "done"
        ? "done"
        : "queued"
    }
  ];

  return (
    <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70 shrink-0">
            <Cpu className={`w-4 h-4 ${isAnalyzing ? "animate-pulse" : ""}`} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm">AI Processing Transparency Panel</h3>
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800/70">
                {activeModelLabel}
              </span>
              {telemetry?.isCachedFallback && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800/70">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{telemetry.fallbackNotice || "Live API Rate-Limited — Showing Cached Gemini 2.5 Output"}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Live clinical pipeline stages, latency telemetry &amp; JSON tool traces
            </p>
          </div>
        </div>

        {isAnalyzing && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/70 px-2.5 py-1 rounded-full border border-teal-200 dark:border-teal-800/70">
            <span className="w-2 h-2 rounded-full bg-teal-600 animate-ping" />
            Streaming
          </span>
        )}
      </div>

      {/* Real-Time Cost & Latency Telemetry Strip */}
      {(telemetry || doneCount > 0) && (
        <div className="px-5 py-2.5 bg-slate-900 dark:bg-slate-950 text-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-teal-400" />
              <strong className="text-white">
                {telemetry
                  ? `${telemetry.totalDurationMs}ms`
                  : `${traces.reduce((acc, t) => acc + (t.durationMs || 0), 0)}ms`}
              </strong>
            </span>
            <span>
              Tools:{" "}
              <strong className="text-white">
                {telemetry ? `${telemetry.stepsCompleted}/${telemetry.totalSteps}` : `${doneCount}/6`}
              </strong>
            </span>
            {telemetry && telemetry.totalTokens > 0 && (
              <span>
                Tokens: <strong className="text-amber-300">{telemetry.totalTokens.toLocaleString()}</strong>
              </span>
            )}
          </div>
          {telemetry && (
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Coins className="w-3.5 h-3.5 text-emerald-400" />
              <strong>
                ${telemetry.estimatedCostUSD.toFixed(4)} (Rs. {telemetry.estimatedCostPKR.toFixed(2)})
              </strong>
            </span>
          )}
        </div>
      )}

      {/* 6-Step Clinical Transparency Checklist */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {clinicalChecklist.map((item) => (
            <div
              key={item.step}
              className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                item.status === "done"
                  ? "bg-emerald-50/70 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200"
                  : item.status === "pending_review"
                  ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-200"
                  : item.status === "running"
                  ? "bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200"
                  : item.status === "error"
                  ? "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-200"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.status === "done" ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : item.status === "pending_review" ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : item.status === "running" ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-ping shrink-0" />
                ) : item.status === "error" ? (
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className="font-semibold truncate">
                  {item.step}. {item.label}
                </span>
              </div>
              {item.detail && (
                <span className="text-[10px] font-mono font-bold opacity-80 shrink-0">{item.detail}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Vertical Tool Execution Stepper with JSON Inspector */}
      <div className="p-4 sm:p-5">
        <div className="relative space-y-3">
          {traces.map((trace, index) => {
            const isExpanded = expandedTraceId === trace.id;
            const isDone = trace.status === "done";
            const isRunning = trace.status === "running";
            const isError = trace.status === "error";
            const isLast = index === traces.length - 1;

            return (
              <div key={`${trace.id}-${index}`} className="relative flex items-start gap-3">
                {!isLast && (
                  <div
                    aria-hidden="true"
                    className={`absolute top-7 bottom-[-14px] start-3.5 w-0.5 ${
                      isDone
                        ? "bg-emerald-200 dark:bg-emerald-800/70"
                        : isError
                        ? "bg-rose-200 dark:bg-rose-800/70"
                        : "bg-slate-200 dark:bg-slate-800"
                    }`}
                  />
                )}

                <div
                  className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                    isError
                      ? "bg-rose-50 dark:bg-rose-950/70 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-300"
                      : isDone
                      ? "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                      : isRunning
                      ? "bg-teal-50 dark:bg-teal-950/70 border-teal-400 dark:border-teal-700 text-teal-700 dark:text-teal-300"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {isError ? (
                    <AlertOctagon className="w-3.5 h-3.5" />
                  ) : isDone ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  ) : isRunning ? (
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-500 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-teal-600" />
                    </span>
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                </div>

                <div
                  className={`flex-1 min-w-0 rounded-xl border transition-all ${
                    isError
                      ? "bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70"
                      : isRunning
                      ? "bg-teal-50/40 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700 shadow-xs"
                      : "bg-slate-50/50 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div
                    className="p-3 flex items-start justify-between gap-2 cursor-pointer"
                    onClick={() => toggleExpand(trace.id)}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            isError ? "text-rose-700 dark:text-rose-300" : "text-teal-700 dark:text-teal-300"
                          }`}
                        >
                          {trace.agentName}
                        </span>
                        <span className="text-[11px] font-mono bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                          {trace.toolName}()
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 font-medium break-words ${
                          isError ? "text-rose-900 dark:text-rose-200" : "text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {trace.details}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {trace.durationMs > 0 && (
                        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                          {trace.durationMs}ms
                        </span>
                      )}
                      <button
                        type="button"
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded transition-colors"
                        aria-label="Toggle inspect payload"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 border-t border-slate-200/80 bg-slate-950 rounded-b-xl text-xs font-mono">
                      <div className="flex items-center justify-between text-slate-400 mb-1.5 text-[11px]">
                        <span className="flex items-center gap-1">
                          <Code2 className="w-3.5 h-3.5 text-teal-400" />
                          JSON Payload &amp; Output
                        </span>
                        <span>Tool Trace</span>
                      </div>
                      <pre className="p-2.5 bg-slate-900 rounded-lg text-emerald-300 overflow-x-auto text-[11px] leading-relaxed border border-slate-800">
                        {JSON.stringify(
                          {
                            agent: trace.agentName,
                            tool: trace.toolName,
                            status: trace.status,
                            durationMs: trace.durationMs,
                            modelUsed: trace.modelUsed,
                            tokenUsage: trace.tokenUsage,
                            output: trace.output || {}
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
