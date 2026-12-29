"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Language, PatientProfile, UserRole } from "./types";

interface AccessibilityContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  highContrast: boolean;
  toggleHighContrast: () => void;
  elderlyMode: boolean;
  toggleElderlyMode: () => void;
  activePatientId: string;
  setActivePatientId: (id: string) => void;
  patients: PatientProfile[];
  activePatient: PatientProfile | null;
  refreshPatients: () => Promise<void>;
  isSpeaking: boolean;
  ttsNotice: string | null;
  clearTtsNotice: () => void;
  speakText: (text: string, langHint?: Language) => void;
  stopSpeaking: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("roman_urdu");
  const [role, setRoleState] = useState<UserRole>("caregiver");
  const [darkMode, setDarkMode] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [elderlyMode, setElderlyMode] = useState(false);
  const [activePatientId, setActivePatientId] = useState("patient-ammi-salma");
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const refreshPatients = useCallback(async () => {
    try {
      const res = await fetch("/api/db?type=patients");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.patients)) {
        setPatients(data.patients);
      }
    } catch {
      // Non-blocking profile hydration
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/db?type=patients")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.patients)) {
          setPatients(data.patients);
        }
      })
      .catch(() => {
        // Non-blocking profile hydration
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activePatient =
    patients.find((p) => p.id === activePatientId) || patients[0] || null;

  useEffect(() => {
    let cancelled = false;
    async function initDemoRoleSession() {
      try {
        const res = await fetch("/api/auth/role", { method: "GET" });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (!data.authenticated) {
          await fetch("/api/auth/role", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role: "caregiver" }),
          });
        } else if (data.session?.role === "pharmacist") {
          setRoleState("pharmacist");
        } else if (data.session?.role === "caregiver") {
          setRoleState("caregiver");
        }
      } catch {
        // Non-blocking demo session init
      }
    }
    void initDemoRoleSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const setRole = (nextRole: UserRole) => {
    setRoleState(nextRole);
    const sessionRole = nextRole === "pharmacist" ? "pharmacist" : "caregiver";
    void fetch("/api/auth/role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: sessionRole }),
    }).catch(() => {
      // Ignore network errors while switching UI role
    });
  };

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dir = language === "urdu" ? "rtl" : "ltr";
      document.documentElement.lang = language === "urdu" ? "ur" : "en";
    }
  }, [language]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", darkMode);
    }
  }, [darkMode]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("high-contrast", highContrast);
    }
  }, [highContrast]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("elderly-scale", elderlyMode);
    }
  }, [elderlyMode]);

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

  const toggleDarkMode = () => setDarkMode((prev) => !prev);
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
        const urVoice = availableVoices.find(
          (v) => v.lang.toLowerCase().includes("ur") || v.lang.includes("PK")
        );
        const hiVoice = availableVoices.find(
          (v) => v.lang.toLowerCase().includes("hi") || v.lang.includes("IN")
        );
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
        darkMode,
        toggleDarkMode,
        highContrast,
        toggleHighContrast,
        elderlyMode,
        toggleElderlyMode,
        activePatientId,
        setActivePatientId,
        patients,
        activePatient,
        refreshPatients,
        isSpeaking,
        ttsNotice,
        clearTtsNotice,
        speakText,
        stopSpeaking
      }}
    >
      <div className={elderlyMode ? "elderly-scale" : ""}>{children}</div>
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error("useAccessibility must be used within AccessibilityProvider");
  }
  return ctx;
}
