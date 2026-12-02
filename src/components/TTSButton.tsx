"use client";

import React from "react";
import { Volume2, Square } from "lucide-react";
import { useAccessibility } from "@/lib/accessibilityContext";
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
  label = "Listen / Suniye",
  className = "",
  size = "md"
}) => {
  const { speakText, stopSpeaking, isSpeaking, language } = useAccessibility();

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
      className={`inline-flex items-center gap-1.5 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${
        isSpeaking
          ? "bg-rose-100 text-rose-700 border border-rose-300 animate-pulse"
          : "bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200"
      } ${buttonSize} ${className}`}
      title={isSpeaking ? "Stop Speaking" : "Listen via voice"}
      aria-label={label}
    >
      {isSpeaking ? (
        <>
          <Square className="w-3.5 h-3.5 fill-current" />
          <span>Stop</span>
        </>
      ) : (
        <>
          <Volume2 className="w-4 h-4 text-teal-600" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
};
