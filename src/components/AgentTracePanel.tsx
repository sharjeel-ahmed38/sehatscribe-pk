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
  Coins
} from "lucide-react";
import { AgentStepTrace, TelemetryInfo } from "@/lib/types";

interface AgentTracePanelProps {
  traces: AgentStepTrace[];
  isAnalyzing: boolean;
  telemetry?: TelemetryInfo | null;
}

export const AgentTracePanel: React.FC<AgentTracePanelProps> = ({ traces, isAnalyzing, telemetry }) => {
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);

  if (traces.length === 0 && !isAnalyzing) {
    return null;
  }

  const toggleExpand = (id: string) => {
    setExpandedTraceId((prev) => (prev === id ? null : id));
  };

  const visionTrace = traces.find((t) => t.id === "step-1-vision");
  const activeModelLabel = telemetry?.modelUsed || visionTrace?.modelUsed || "Gemini Multimodal";
  const doneCount = traces.filter((t) => t.status === "done").length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition-all">
      {/* Stepper Header */}
      <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-200/80 shrink-0">
            <Cpu className={`w-4 h-4 ${isAnalyzing ? "animate-pulse" : ""}`} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-slate-900 text-sm">Multi-Agent Pipeline</h3>
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                {activeModelLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Live tool execution &amp; trace inspector</p>
          </div>
        </div>

        {isAnalyzing && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
            <span className="w-2 h-2 rounded-full bg-teal-600 animate-ping" />
            Running
          </span>
        )}
      </div>

      {/* Real-Time Cost & Latency Telemetry Strip */}
      {(telemetry || doneCount > 0) && (
        <div className="px-5 py-2.5 bg-slate-900 text-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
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
              Steps:{" "}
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

      {/* Vertical Timeline Stepper */}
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
                {/* Vertical connector line */}
                {!isLast && (
                  <div
                    aria-hidden="true"
                    className={`absolute top-7 bottom-[-14px] start-3.5 w-0.5 ${
                      isDone ? "bg-emerald-200" : isError ? "bg-rose-200" : "bg-slate-200"
                    }`}
                  />
                )}

                {/* Status Node */}
                <div
                  className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                    isError
                      ? "bg-rose-50 border-rose-300 text-rose-600"
                      : isDone
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : isRunning
                      ? "bg-teal-50 border-teal-400 text-teal-700"
                      : "bg-slate-50 border-slate-200 text-slate-400"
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

                {/* Step Body */}
                <div
                  className={`flex-1 min-w-0 rounded-xl border transition-all ${
                    isError
                      ? "bg-rose-50/70 border-rose-200"
                      : isRunning
                      ? "bg-teal-50/40 border-teal-300 shadow-xs"
                      : "bg-slate-50/50 border-slate-200/80 hover:border-slate-300"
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
                            isError ? "text-rose-700" : "text-teal-700"
                          }`}
                        >
                          {trace.agentName}
                        </span>
                        <span className="text-[11px] font-mono bg-white text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                          {trace.toolName}()
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 font-medium break-words ${
                          isError ? "text-rose-900" : "text-slate-700"
                        }`}
                      >
                        {trace.details}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {trace.durationMs > 0 && (
                        <span className="text-[11px] font-mono font-semibold text-slate-600 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                          {trace.durationMs}ms
                        </span>
                      )}
                      <button
                        type="button"
                        className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                        aria-label="Toggle inspect payload"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Dark-Code JSON Inspector */}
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
