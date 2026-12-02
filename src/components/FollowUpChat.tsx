"use client";

import React, { useState, useRef, useEffect } from "react";
import { Send, Mic, MicOff, Bot, User, Sparkles, MessageSquare, Zap, AlertCircle } from "lucide-react";
import { ChatMessage, Language } from "@/lib/types";
import { TTSButton } from "./TTSButton";
import { useAccessibility } from "@/lib/accessibilityContext";

interface FollowUpChatProps {
  patientId: string;
  documentContext?: Record<string, unknown>;
}

function getWelcomeMessage(lang: Language): ChatMessage {
  return {
    id: "welcome-1",
    role: "assistant",
    content:
      lang === "urdu"
        ? "السلام علیکم! میں صحت سکرائب کا کونسلنگ اور ایکشن ایجنٹ ہوں۔ آپ سوال پوچھ سکتے ہیں یا آواز سے کمانڈ دے سکتے ہیں (مثلاً: رات کی دوا لے لی ہے)۔"
        : lang === "roman_urdu"
        ? "Assalam-o-Alaikum! Main SehatScribe Voice-to-Action & follow-up agent hoon. Sawal poochiye ya command dein (maslan: 'Raat ki dawai taken mark kar do' ya 'Sasta alternative batao')."
        : "Hello! I am your Voice-to-Action clinical agent. Ask questions or run voice commands like 'Mark night dose taken' or 'Find cheap generic alternatives'.",
    language: lang,
    timestamp: "2026-11-30T10:00:00.000Z"
  };
}

export const FollowUpChat: React.FC<FollowUpChatProps> = ({ patientId, documentContext }) => {
  const { language } = useAccessibility();
  const [messages, setMessages] = useState<ChatMessage[]>(() => [getWelcomeMessage(language)]);
  const [inputValue, setInputValue] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const msgCounterRef = useRef(0);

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

    setMessages((prev) => [...prev, userMsg]);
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

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `Chat request failed with HTTP ${res.status}`);
      }
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reach clinical chat agent.";
      setChatNotice(msg);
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
      setChatNotice("Voice microphone (Web Speech API) is not supported in this browser. Please type your question or command below.");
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
        handleSend(cleaned);
      };

      recognition.start();
    } catch {
      setIsRecording(false);
      setChatNotice("Could not access microphone. Please check browser permissions.");
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col h-[540px]">
      {/* Chat Header */}
      <div className="px-5 py-4 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-xs shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base leading-tight truncate">
              {language === "urdu"
                ? "طبی معاون اور وائس ایکشن ایجنٹ"
                : language === "roman_urdu"
                ? "Voice-to-Action & Follow-Up Agent"
                : "Voice & Text Follow-Up Agent"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Ask clinical questions or run Voice-to-Action tools
            </p>
          </div>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200 font-bold border border-teal-200 dark:border-teal-800/70 shrink-0">
          Tool-Enabled
        </span>
      </div>

      {/* Messages Scroll Area */}
      <div ref={scrollRef} className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#F8FAFC] dark:bg-slate-950/70">
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={`flex items-end gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold shadow-xs ${
                  isUser ? "bg-teal-700" : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-300"
                }`}
              >
                {isUser ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-teal-700 dark:text-teal-300" />}
              </div>

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed ${
                  isUser
                    ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-be-xs shadow-sm"
                    : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bs-xs shadow-xs"
                }`}
              >
                {m.isCachedFallback && (
                  <div className="mb-2 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-[11px] font-bold inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      {m.fallbackNotice || "Live API Rate-Limited — Showing Cached Gemini 2.5 Output"}
                    </span>
                  </div>
                )}

                {m.actionExecuted && (
                  <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200 text-xs font-mono flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      <strong>Action:</strong> {m.actionExecuted.toolName}() — {m.actionExecuted.summary}
                    </span>
                  </div>
                )}

                <p className="font-medium break-words">{m.content}</p>

                {!isUser && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">Audio Readout</span>
                    <TTSButton text={m.content} size="sm" label="Listen / Suniye" />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-medium py-2">
            <span className="w-2 h-2 rounded-full bg-teal-600 animate-ping" />
            <span>Executing clinical agent / tool action...</span>
          </div>
        )}
      </div>

      {/* Inline Notice / Error Banner */}
      {chatNotice && (
        <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/60 border-t border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="truncate">{chatNotice}</span>
          </div>
          <button type="button" onClick={() => setChatNotice(null)} className="font-bold underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Quick Prompts Bar */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs">
        <span className="text-slate-500 dark:text-slate-400 font-semibold shrink-0 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> Voice/Quick:
        </span>
        {quickQuestions.map((q, idx) => (
          <button
            key={`q-${idx}`}
            onClick={() => handleSend(q)}
            type="button"
            className="shrink-0 px-3 py-1 bg-white dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-700 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-200 rounded-full border border-slate-200/90 dark:border-slate-700 font-medium transition-colors shadow-2xs"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Form with Pulsing Mic Ring */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={toggleSpeechRecognition}
          className={`p-2.5 rounded-xl transition-all focus:outline-none shrink-0 ${
            isRecording
              ? "bg-rose-600 text-white ring-4 ring-rose-500/30 animate-pulse"
              : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700"
          }`}
          title="Speak voice command or question (Web Speech API)"
          aria-label="Microphone"
        >
          {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-teal-700 dark:text-teal-400" />}
        </button>

        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={
            language === "urdu"
              ? "سوال یا وائس کمانڈ لکھیں (مثلاً: رات کی دوا لے لی)..."
              : language === "roman_urdu"
              ? "Sawal likhein ya command dein (e.g. Raat ki dawai taken mark kar do)..."
              : "Ask question or command (e.g. Mark night dose taken)..."
          }
          className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 text-sm transition-colors"
        />

        <button
          type="submit"
          disabled={!inputValue.trim() || loading}
          className="p-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-50 text-white rounded-xl transition-all shrink-0 shadow-xs"
          aria-label="Send message"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};
