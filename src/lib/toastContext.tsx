"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export type ToastVariant = "error" | "warning" | "success" | "info";

export interface ToastOptions {
  title?: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastItem extends Required<Pick<ToastOptions, "message" | "variant">> {
  id: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextType {
  showToast: (options: ToastOptions) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const MAX_VISIBLE_TOASTS = 4;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({
      title,
      message,
      variant = "info",
      durationMs,
      actionLabel,
      onAction,
    }: ToastOptions) => {
      if (!message || !message.trim()) return;

      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timeoutMs = durationMs ?? (variant === "error" || variant === "warning" ? 6500 : 4000);

      setToasts((prev) => {
        const next: ToastItem[] = [
          ...prev,
          { id, title, message: message.trim(), variant, actionLabel, onAction },
        ];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          for (const item of evicted) {
            const t = timersRef.current.get(item.id);
            if (t) {
              clearTimeout(t);
              timersRef.current.delete(item.id);
            }
          }
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      const timer = setTimeout(() => {
        dismissToast(id);
      }, timeoutMs);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      for (const timer of activeTimers.values()) {
        clearTimeout(timer);
      }
      activeTimers.clear();
    };
  }, []);

  const styleMap: Record<
    ToastVariant,
    {
      container: string;
      iconColor: string;
      Icon: React.ComponentType<{ className?: string }>;
    }
  > = {
    error: {
      container:
        "bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-800/80 text-rose-950 dark:text-rose-100 border-s-4 border-s-rose-600",
      iconColor: "text-rose-600 dark:text-rose-400",
      Icon: AlertCircle,
    },
    warning: {
      container:
        "bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-800/80 text-amber-950 dark:text-amber-100 border-s-4 border-s-amber-500",
      iconColor: "text-amber-600 dark:text-amber-400",
      Icon: AlertTriangle,
    },
    success: {
      container:
        "bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800/80 text-emerald-950 dark:text-emerald-100 border-s-4 border-s-emerald-600",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      Icon: CheckCircle2,
    },
    info: {
      container:
        "bg-white dark:bg-slate-900 border-teal-300 dark:border-teal-800/80 text-slate-900 dark:text-slate-100 border-s-4 border-s-teal-600",
      iconColor: "text-teal-600 dark:text-teal-400",
      Icon: Info,
    },
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {/* Global Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 end-4 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none no-print"
      >
        {toasts.map((toast) => {
          const cfg = styleMap[toast.variant];
          const IconComponent = cfg.Icon;
          return (
            <div
              key={toast.id}
              role={toast.variant === "error" ? "alert" : "status"}
              className={`pointer-events-auto rounded-2xl p-4 border shadow-lg backdrop-blur-md transition-all flex items-start gap-3 ${cfg.container}`}
            >
              <IconComponent className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.iconColor}`} />
              <div className="flex-1 min-w-0 space-y-1 text-start">
                {toast.title && (
                  <p className="text-xs font-extrabold tracking-tight">{toast.title}</p>
                )}
                <p className="text-xs leading-relaxed break-words opacity-95">{toast.message}</p>
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                    className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-[11px] font-bold transition-colors"
                  >
                    {toast.actionLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
