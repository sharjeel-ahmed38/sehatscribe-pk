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
  AlertTriangle
} from "lucide-react";
import { AgentStepTrace, DocumentAnalysisResult, TelemetryInfo } from "@/lib/types";
import { useAccessibility } from "@/lib/accessibilityContext";
import { getTranslations } from "@/lib/i18n";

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
  const { language } = useAccessibility();
  const t = getTranslations(language);

  const [traceOpen, setTraceOpen] = useState(false);
  const [expandedJsonId, setExpandedJsonId] = useState<string | null>(null);

  if (traces.length === 0 && !isAnalyzing) {
    return null;
  }

  const visionTrace = traces.find((tr) => tr.id === "step-1-vision");
  const activeTrace = [...traces].reverse().find((tr) => tr.status === "running") || traces[traces.length - 1];
  const activeModelLabel = telemetry?.modelUsed || visionTrace?.modelUsed || "Gemini Multimodal";
  const doneCount = traces.filter((tr) => tr.status === "done").length;
  const totalDurationMs =
    telemetry?.totalDurationMs ?? traces.reduce((acc, tr) => acc + (tr.durationMs || 0), 0);

  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs overflow-hidden transition-colors">
      {/* Compact Header & Collapse Trigger */}
      <button
        type="button"
        onClick={() => setTraceOpen((prev) => !prev)}
        aria-expanded={traceOpen}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-start hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800/70 shrink-0">
            <Cpu className={`w-4 h-4 ${isAnalyzing ? "animate-pulse" : ""}`} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm">
                {t.trace.title}
              </h3>
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-slate-100 dark:bg-[#0B1120] text-slate-700 dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E293B]">
                {t.trace.stepsLabel(doneCount, 6)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {isAnalyzing && activeTrace ? (
                <bdi dir="ltr">
                  {activeTrace.agentName}: {activeTrace.toolName}()
                </bdi>
              ) : (
                <bdi dir="ltr">
                  {activeModelLabel} • {totalDurationMs}ms
                  {record?.pharmacistReview?.status === "approved" ? " • Verified" : ""}
                </bdi>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] dark:text-teal-400 shrink-0">
          <span>{traceOpen ? t.trace.hide : t.trace.inspect}</span>
          {traceOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {/* Live Compact Progress Strip while Analyzing (or Rate-Limit Notice) */}
      {(isAnalyzing || telemetry?.isCachedFallback) && (
        <div className="px-5 pb-3.5 pt-0 space-y-2 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC]/60 dark:bg-[#0B1120]/50 text-start">
          {telemetry?.isCachedFallback && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/70">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{t.trace.cachedNotice}</span>
            </div>
          )}

          {isAnalyzing && (
            <div className="pt-3 space-y-2">
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#0D9488] transition-all duration-300"
                  style={{ width: `${Math.max(12, Math.round((doneCount / 6) * 100))}%` }}
                />
              </div>
              {activeTrace && (
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-ping shrink-0" />
                  <bdi dir="ltr" className="truncate">
                    {activeTrace.details}
                  </bdi>
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Full Reasoning & Telemetry Drawer */}
      {traceOpen && (
        <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] p-4 sm:p-5 space-y-4 bg-[#F8FAFC]/40 dark:bg-[#0B1120]/40 animate-fadeIn">
          {telemetry && (
            <div
              dir="ltr"
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
                <strong>{telemetry.totalDurationMs}ms</strong>
                {telemetry.totalTokens > 0 && ` • ${telemetry.totalTokens.toLocaleString()} tokens`}
              </span>
              <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                ${telemetry.estimatedCostUSD.toFixed(4)} (Rs. {telemetry.estimatedCostPKR.toFixed(2)})
              </span>
            </div>
          )}

          <div className="space-y-2.5" dir="ltr">
            {traces.map((trace, index) => {
              const isJsonOpen = expandedJsonId === trace.id;
              const isDone = trace.status === "done";
              const isRunning = trace.status === "running";
              const isError = trace.status === "error";

              return (
                <div
                  key={`${trace.id}-${index}`}
                  className={`rounded-xl border transition-colors text-start ${
                    isError
                      ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70"
                      : isRunning
                      ? "bg-teal-50/50 dark:bg-teal-950/30 border-teal-300 dark:border-teal-800"
                      : "bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B]"
                  }`}
                >
                  <div
                    className="p-3 flex items-start justify-between gap-2.5 cursor-pointer"
                    onClick={() => setExpandedJsonId((prev) => (prev === trace.id ? null : trace.id))}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                          isError
                            ? "bg-rose-100 dark:bg-rose-950 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                            : isDone
                            ? "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500"
                        }`}
                      >
                        {isError ? (
                          <AlertOctagon className="w-3 h-3" />
                        ) : isDone ? (
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {trace.agentName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {trace.toolName}()
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed break-words">
                          {trace.details}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {trace.durationMs > 0 && (
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {trace.durationMs}ms
                        </span>
                      )}
                      <Code2 className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </div>

                  {isJsonOpen && (
                    <div className="px-3 pb-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                      <pre className="p-2.5 bg-[#0B1120] rounded-lg text-teal-300 overflow-x-auto text-[11px] leading-relaxed border border-[#1E293B]">
                        {JSON.stringify(
                          {
                            tool: trace.toolName,
                            status: trace.status,
                            durationMs: trace.durationMs,
                            modelUsed: trace.modelUsed,
                            output: trace.output || {}
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
