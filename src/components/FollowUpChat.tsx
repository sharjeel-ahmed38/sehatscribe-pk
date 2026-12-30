"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Send, Mic, MicOff, Bot, User, Sparkles, MessageSquare, Zap, AlertCircle, ShieldCheck } from "lucide-react";
import { ChatMessage, Language } from "@/lib/types";
import { TTSButton } from "./TTSButton";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { getTranslations } from "@/lib/i18n";

interface FollowUpChatProps {
  patientId: string;
  documentContext?: Record<string, unknown>;
}

function getWelcomeMessage(lang: Language, timestamp = ""): ChatMessage {
  const t = getTranslations(lang);
  return {
    id: "welcome-1",
    role: "assistant",
    content: t.chat.welcomeContent,
    language: lang,
    timestamp
  };
}

export const FollowUpChat: React.FC<FollowUpChatProps> = ({ patientId, documentContext }) => {
  const { language } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);

  const [historyMessages, setHistoryMessages] = useState<ChatMessage[]>([]);
  const [hydratedPatientId, setHydratedPatientId] = useState<string | null>(null);
  const [welcomeTimestamp, setWelcomeTimestamp] = useState<string>(() => new Date().toISOString());
  const [inputValue, setInputValue] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const msgCounterRef = useRef(0);

  const isHydrating = hydratedPatientId !== patientId;

  useEffect(() => {
    let cancelled = false;
    async function hydrateChatHistory() {
      try {
        const res = await fetch(
          `/api/db?type=chatHistory&patientId=${encodeURIComponent(patientId)}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || `Failed to load chat history (HTTP ${res.status}).`);
        }
        if (cancelled) return;
        const persisted: ChatMessage[] = Array.isArray(data?.chatHistory) ? data.chatHistory : [];
        setWelcomeTimestamp(new Date().toISOString());
        setHistoryMessages(persisted);
        setHydratedPatientId(patientId);
      } catch (err) {
        if (!cancelled) {
          setHydratedPatientId(patientId);
          const msg = err instanceof Error ? err.message : "Could not load saved chat history.";
          setChatNotice(msg);
          showToast({
            variant: "warning",
            title: "Chat History Notice",
            message: msg
          });
        }
      }
    }
    void hydrateChatHistory();
    return () => {
      cancelled = true;
    };
  }, [patientId, showToast]);

  const messages = useMemo<ChatMessage[]>(() => {
    const welcome = getWelcomeMessage(language, welcomeTimestamp);
    return [welcome, ...historyMessages];
  }, [language, welcomeTimestamp, historyMessages]);

  const quickQuestions =
    language === "urdu"
      ? [
          "رات کی دوا لے لی ہے (Taken)",
          "ان ادویات کا سستا متبادل بتائیں",
          "آج کی کون سی دوا باقی ہے؟",
          "بروفین اور لوپرین ساتھ کیوں منع ہے؟"
        ]
      : language === "roman_urdu"
      ? [
          "Raat ki dawai taken mark kar do",
          "Is dawai ka sasta alternative batao",
          "Aaj ki kaun si dawai baqi hai?",
          "Brufen aur Loprin ek sath lene se kya hota hai?"
        ]
      : [
          "Mark night dose taken",
          "Find cheap generic alternatives",
          "What doses are pending today?",
          "Why is taking Brufen with Loprin dangerous?"
        ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async (queryText?: string) => {
    const textToSend = (queryText ?? inputValue).trim();
    if (!textToSend || loading) return;

    setChatNotice(null);
    msgCounterRef.current += 1;
    const messageId = `usr-${msgCounterRef.current}`;
    const currentTimeIso = new Date().toISOString();

    const userMsg: ChatMessage = {
      id: messageId,
      role: "user",
      content: textToSend,
      language,
      timestamp: currentTimeIso
    };

    setHistoryMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setLoading(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          message: textToSend,
          language,
          documentContext
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        throw new Error(data.error || `Chat request failed with HTTP ${res.status}`);
      }
      if (data.message) {
        setHistoryMessages((prev) => [...prev, data.message]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reach clinical chat agent.";
      setChatNotice(msg);
      showToast({
        variant: "error",
        title: "Follow-Up Chat Error",
        message: msg
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleSpeechRecognition = () => {
    if (typeof window === "undefined") return;
    setChatNotice(null);

    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setChatNotice(
        "Voice microphone (Web Speech API) is not supported in this browser. Please type your question or command below."
      );
      return;
    }

    if (isRecording) {
      setIsRecording(false);
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recognition = new (SpeechRecognition as any)();
      recognition.lang = language === "urdu" ? "ur-PK" : language === "roman_urdu" ? "ur-PK" : "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);
      recognition.onerror = () => {
        setIsRecording(false);
        setChatNotice("No clear voice input detected. Check microphone permissions or type your message.");
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (!transcript || !String(transcript).trim()) {
          setChatNotice("Heard empty audio. Please speak clearly or type your question.");
          return;
        }
        const cleaned = String(transcript).trim();
        setInputValue(cleaned);
        void handleSend(cleaned);
      };

      recognition.start();
    } catch {
      setIsRecording(false);
      setChatNotice("Could not access microphone. Please check browser permissions.");
    }
  };

  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs overflow-hidden flex flex-col min-h-[420px] h-[65vh] max-h-[680px]">
      {/* Calm Chat Header */}
      <div className="px-5 py-4 bg-[#F8FAFC] dark:bg-[#0B1120]/70 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0 text-start">
          <div className="p-2 rounded-xl bg-[#0D9488] text-white shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm leading-tight truncate">
              {t.chat.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {t.chat.subtitle}
            </p>
          </div>
        </div>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 font-semibold border border-teal-200 dark:border-teal-800/80 shrink-0">
          {t.chat.toolBadge}
        </span>
      </div>

      {/* Persistent CDS Disclaimer Badge */}
      <div className="px-5 py-2 bg-slate-50 dark:bg-[#0B1120] border-b border-[#E2E8F0] dark:border-[#1E293B] text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2 shrink-0 text-start">
        <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
        <span className="leading-snug">{t.cds.disclaimerBadge}</span>
      </div>

      {/* Scrollable Message Stream */}
      <div
        ref={scrollRef}
        className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#F8FAFC] dark:bg-[#0B1120]"
      >
        {isHydrating && (
          <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 animate-pulse">
            <span>{t.chat.loadingHistory}</span>
          </div>
        )}
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={`flex items-end gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
                  isUser
                    ? "bg-[#0D9488] border-[#0D9488] text-white"
                    : "bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-[#0D9488] dark:text-teal-400"
                }`}
              >
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed text-start ${
                  isUser
                    ? "bg-[#0D9488] text-white rounded-be-xs"
                    : "bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#1E293B] rounded-bs-xs shadow-2xs"
                }`}
              >
                {m.isCachedFallback && (
                  <div className="mb-2 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 text-amber-800 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.trace.cachedNotice}</span>
                  </div>
                )}

                {m.actionExecuted && (
                  <div className="mb-2.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 text-emerald-800 dark:text-emerald-200 text-xs font-mono flex flex-wrap items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      <strong>{t.chat.actionLabel}</strong>{" "}
                      <bdi dir="ltr">{m.actionExecuted.toolName}()</bdi> —{" "}
                      <bdi dir="ltr">{m.actionExecuted.summary}</bdi>
                    </span>
                  </div>
                )}

                <p className="font-medium break-words leading-relaxed">{m.content}</p>

                {!isUser && (
                  <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {t.chat.audioReadout}
                    </span>
                    <TTSButton text={m.content} size="sm" label={t.chat.listenSuniye} />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-medium py-1">
            <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-ping" />
            <span>{t.chat.thinking}</span>
          </div>
        )}
      </div>

      {/* Non-Blocking Notice Banner */}
      {chatNotice && (
        <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900/70 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="truncate">{chatNotice}</span>
          </div>
          <button
            type="button"
            data-compact-btn
            onClick={() => setChatNotice(null)}
            className="font-semibold underline shrink-0"
          >
            {t.common.dismiss}
          </button>
        </div>
      )}

      {/* Suggested Quick-Question Chips + Sticky Input Bar */}
      <div className="shrink-0 bg-white dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="px-4 py-2.5 flex items-center gap-2 overflow-x-auto text-xs border-b border-[#E2E8F0]/70 dark:border-[#1E293B]">
          <span className="text-slate-400 dark:text-slate-500 font-semibold shrink-0 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" /> {t.chat.quickLabel}
          </span>
          {quickQuestions.map((q, idx) => (
            <button
              key={`q-${idx}`}
              data-compact-btn
              onClick={() => void handleSend(q)}
              type="button"
              className="shrink-0 px-3 py-1 bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-teal-50 dark:hover:bg-teal-950/50 text-slate-700 dark:text-slate-200 hover:text-[#0D9488] dark:hover:text-teal-300 rounded-full border border-[#E2E8F0] dark:border-[#1E293B] font-medium transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleSpeechRecognition}
            className={`p-2.5 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-[#0D9488]/30 shrink-0 ${
              isRecording
                ? "bg-rose-600 text-white ring-4 ring-rose-500/25 animate-pulse"
                : "bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E293B]"
            }`}
            title={t.chat.inputPlaceholder}
            aria-label="Microphone"
          >
            {isRecording ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5 text-[#0D9488] dark:text-teal-400" />
            )}
          </button>

          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={t.chat.inputPlaceholder}
            className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/25 text-sm transition-colors"
          />

          <button
            type="submit"
            disabled={!inputValue.trim() || loading}
            className="p-2.5 bg-[#0D9488] hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl transition-colors shrink-0"
            aria-label="Send message"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};
