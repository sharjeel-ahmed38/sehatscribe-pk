"use client";

import React from "react";
import { Volume2, Square } from "lucide-react";
import { useAccessibility } from "@/lib/accessibilityContext";
import { getTranslations } from "@/lib/i18n";
import { Language } from "@/lib/types";

interface TTSButtonProps {
  text: string;
  langHint?: Language;
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export const TTSButton: React.FC<TTSButtonProps> = ({
  text,
  langHint,
  label,
  className = "",
  size = "md"
}) => {
  const { speakText, stopSpeaking, isSpeaking, language } = useAccessibility();
  const t = getTranslations(language);
  const resolvedLabel = label || t.common.listen;

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSpeaking) {
      stopSpeaking();
    } else {
      speakText(text, langHint || language);
    }
  };

  const buttonSize =
    size === "sm"
      ? "px-2.5 py-1 text-xs"
      : size === "lg"
      ? "px-4 py-2.5 text-base font-semibold"
      : "px-3 py-1.5 text-sm font-medium";

  return (
    <button
      onClick={handleToggle}
      type="button"
      className={`inline-flex items-center gap-1.5 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950 ${
        isSpeaking
          ? "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-200 border border-rose-300 dark:border-rose-800/70 animate-pulse"
          : "bg-teal-50 dark:bg-teal-950/70 hover:bg-teal-100 dark:hover:bg-teal-900/70 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800/70"
      } ${buttonSize} ${className}`}
      title={isSpeaking ? t.common.stop : resolvedLabel}
      aria-label={resolvedLabel}
    >
      {isSpeaking ? (
        <>
          <Square className="w-3.5 h-3.5 fill-current" />
          <span>{t.common.stop}</span>
        </>
      ) : (
        <>
          <Volume2 className="w-4 h-4 text-teal-600 dark:text-teal-300" />
          <span>{resolvedLabel}</span>
        </>
      )}
    </button>
  );
};
