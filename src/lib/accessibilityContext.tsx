"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Language, UserRole } from "./types";

interface AccessibilityContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  highContrast: boolean;
  toggleHighContrast: () => void;
  elderlyMode: boolean;
  toggleElderlyMode: () => void;
  activePatientId: string;
  setActivePatientId: (id: string) => void;
  isSpeaking: boolean;
  ttsNotice: string | null;
  clearTtsNotice: () => void;
  speakText: (text: string, langHint?: Language) => void;
  stopSpeaking: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("roman_urdu");
  const [role, setRole] = useState<UserRole>("patient");
  const [highContrast, setHighContrast] = useState(false);
  const [elderlyMode, setElderlyMode] = useState(false);
  const [activePatientId, setActivePatientId] = useState("patient-ammi-salma");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dir = language === "urdu" ? "rtl" : "ltr";
      document.documentElement.lang = language === "urdu" ? "ur" : "en";
    }
  }, [language]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", highContrast);
    }
  }, [highContrast]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      try {
        const list = synth.getVoices();
        if (list.length > 0) setVoices(list);
      } catch {
        // Ignore restricted browser voice API errors
      }
    };
    loadVoices();
    synth.onvoiceschanged = loadVoices;
    return () => {
      synth.onvoiceschanged = null;
    };
  }, []);

  const toggleHighContrast = () => setHighContrast((prev) => !prev);
  const toggleElderlyMode = () => setElderlyMode((prev) => !prev);
  const clearTtsNotice = () => setTtsNotice(null);

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const speakText = (text: string, langHint: Language = language) => {
    if (!text || !text.trim()) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setTtsNotice("Voice readout (SpeechSynthesis) is unavailable in this browser.");
      return;
    }

    try {
      setTtsNotice(null);
      stopSpeaking();

      const utterance = new SpeechSynthesisUtterance(text.trim());
      const availableVoices = voices.length > 0 ? voices : window.speechSynthesis.getVoices();

      if (langHint === "urdu" || langHint === "roman_urdu") {
        utterance.lang = "ur-PK";
        const urVoice = availableVoices.find((v) => v.lang.toLowerCase().includes("ur") || v.lang.includes("PK"));
        const hiVoice = availableVoices.find((v) => v.lang.toLowerCase().includes("hi") || v.lang.includes("IN"));
        if (urVoice) {
          utterance.voice = urVoice;
        } else if (hiVoice) {
          utterance.voice = hiVoice;
        }
        utterance.rate = 0.9;
      } else {
        utterance.lang = "en-US";
        const enVoice = availableVoices.find((v) => v.lang.toLowerCase().startsWith("en"));
        if (enVoice) utterance.voice = enVoice;
        utterance.rate = 1.0;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => {
        setIsSpeaking(false);
        setTtsNotice("Browser audio playback failed or no compatible TTS voice was found.");
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
      setTtsNotice("Unable to start browser voice playback.");
    }
  };

  return (
    <AccessibilityContext.Provider
      value={{
        language,
        setLanguage,
        role,
        setRole,
        highContrast,
        toggleHighContrast,
        elderlyMode,
        toggleElderlyMode,
        activePatientId,
        setActivePatientId,
        isSpeaking,
        ttsNotice,
        clearTtsNotice,
        speakText,
        stopSpeaking
      }}
    >
      <div
        className={`${highContrast ? "high-contrast" : ""} ${
          elderlyMode ? "elderly-scale" : ""
        } transition-all duration-150 min-h-screen overflow-x-hidden`}
      >
        {children}
      </div>
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error("useAccessibility must be used within an AccessibilityProvider");
  }
  return ctx;
}
