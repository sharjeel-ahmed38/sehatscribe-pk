import { NextRequest, NextResponse } from "next/server";
import { formatActionableGeminiError, generateContentWithFallback, isRateLimitedFailure } from "@/lib/gemini";
import { SehatDatabase } from "@/lib/db";
import { AgentTools } from "@/lib/agentTools";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";
import { buildRateLimitedChatFallback, RATE_LIMIT_BADGE_TEXT } from "@/lib/sampleFallback";
import { ChatActionExecuted, ChatMessage, Language } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type SlotType = "subah" | "dopehar" | "shaam" | "raat";

function detectSlotFromText(text: string): SlotType | null {
  const q = text.toLowerCase();
  if (q.includes("subah") || q.includes("morning") || q.includes("breakfast") || text.includes("صبح")) return "subah";
  if (q.includes("dopehar") || q.includes("afternoon") || q.includes("lunch") || text.includes("دوپہر")) return "dopehar";
  if (q.includes("shaam") || q.includes("evening") || text.includes("شام")) return "shaam";
  if (q.includes("raat") || q.includes("night") || q.includes("dinner") || text.includes("رات")) return "raat";
  return null;
}

async function tryHandleVoiceAction(
  message: string,
  patientId: string,
  language: Language,
  documentContext?: { medicines?: { name: string; strength?: string }[] }
): Promise<{ replyText: string; actionExecuted: ChatActionExecuted } | null> {
  const q = message.toLowerCase();

  // Action 1: Mark dose slot as taken (e.g., "Raat ki dawai taken mark kar do" / "Mark morning dose taken")
  const isMarkTakenIntent =
    (q.includes("mark") || q.includes("taken") || q.includes("le li") || q.includes("kha li") || q.includes("done") || message.includes("لے لی") || message.includes("مکمل")) &&
    (q.includes("dawai") || q.includes("dose") || q.includes("medicine") || q.includes("goli") || detectSlotFromText(message) !== null || message.includes("دوا"));

  if (isMarkTakenIntent) {
    const slot = detectSlotFromText(message);
    if (slot) {
      const updated = await SehatDatabase.markScheduleSlotTaken(patientId, slot);
      const medNames = updated.map((u) => u.medicineName).join(", ");
      const summary = updated.length > 0
        ? `Marked ${updated.length} dose(s) in ${slot.toUpperCase()} slot as Taken (${medNames}).`
        : `No scheduled doses found in ${slot.toUpperCase()} slot for today.`;

      let replyText = "";
      if (updated.length > 0) {
        if (language === "urdu") {
          replyText = `${slot} کے وقت کی ${updated.length} دوا (${medNames}) کامیابی سے "لے لی گئی" (Taken) نشان زد کر دی گئی ہے۔`;
        } else if (language === "roman_urdu") {
          replyText = `Ji bilkul! ${slot.toUpperCase()} slot ki ${updated.length} dawai (${medNames}) DB mein "Taken" mark kar di gayi hai.`;
        } else {
          replyText = `Done! Marked ${updated.length} medication(s) in the ${slot.toUpperCase()} slot (${medNames}) as Taken in the database.`;
        }
      } else {
        if (language === "urdu") {
          replyText = `آج کے شیڈول میں ${slot} کے وقت کوئی دوا موجود نہیں ہے۔`;
        } else if (language === "roman_urdu") {
          replyText = `Aaj ke schedule mein ${slot.toUpperCase()} slot mein koi dawai nahi mili.`;
        } else {
          replyText = `No scheduled medications were found in today's ${slot.toUpperCase()} slot.`;
        }
      }

      return {
        replyText,
        actionExecuted: {
          toolName: "mark_schedule_slot_taken",
          summary,
          data: { slot, updatedCount: updated.length, medicines: updated.map((u) => u.medicineName) }
        }
      };
    }
  }

  // Action 2: Find cheap Pakistani DRAP generic alternative
  const isGenericIntent =
    q.includes("alternative") ||
    q.includes("generic") ||
    q.includes("sasta") ||
    q.includes("sasti") ||
    q.includes("cheaper") ||
    q.includes("bachat") ||
    message.includes("متبادل") ||
    message.includes("سستی");

  if (isGenericIntent) {
    const patient = await SehatDatabase.getPatientById(patientId);
    const contextMeds = documentContext?.medicines?.length
      ? documentContext.medicines
      : patient?.activeMedications.map((m) => ({ name: m.name, strength: m.dosage })) || [];

    const matchedInput = contextMeds.filter((m) => q.includes(m.name.toLowerCase().split(" ")[0]));
    const targetMeds = matchedInput.length > 0 ? matchedInput : contextMeds;

    if (targetMeds.length > 0) {
      const genericResult = AgentTools.find_pakistani_generics(targetMeds);
      const lines = genericResult.generics.map(
        (g) => `${g.prescribedBrand} -> ${g.pakistaniGeneric} (Rs. ${g.genericPricePKR} vs Rs. ${g.originPricePKR}, save Rs. ${g.monthlySavingsPKR}/mo)`
      );

      let replyText = "";
      if (language === "urdu") {
        replyText = `DRAP منظور شدہ سستے پاکستانی متبادل: ${lines.join(" | ")}۔ ماہانہ مجموعی بچت تقریباً ${genericResult.totalMonthlySavingsPKR} روپے ہے۔`;
      } else if (language === "roman_urdu") {
        replyText = `Pakistani DRAP-approved saste generics: ${lines.join(" | ")}. Total mahana bachat taqreeban Rs. ${genericResult.totalMonthlySavingsPKR} ho sakti hai.`;
      } else {
        replyText = `DRAP-approved Pakistani generic alternatives: ${lines.join(" | ")}. Total estimated monthly savings: PKR ${genericResult.totalMonthlySavingsPKR}.`;
      }

      return {
        replyText,
        actionExecuted: {
          toolName: "find_pakistani_generics",
          summary: `Matched ${genericResult.generics.length} DRAP bioequivalent generic(s); PKR ${genericResult.totalMonthlySavingsPKR}/mo savings.`,
          data: { totalMonthlySavingsPKR: genericResult.totalMonthlySavingsPKR, genericsCount: genericResult.generics.length }
        }
      };
    }
  }

  // Action 3: Check today's pending schedule
  const isScheduleQuery =
    (q.includes("baqi") || q.includes("remaining") || q.includes("pending") || q.includes("schedule") || message.includes("باقی") || message.includes("شیڈول")) &&
    (q.includes("dawai") || q.includes("dose") || q.includes("aaj") || q.includes("today") || message.includes("آج"));

  if (isScheduleQuery) {
    const todaySchedule = await SehatDatabase.getSchedule(patientId);
    const pending = todaySchedule.filter((s) => !s.taken);
    const pendingDesc = pending.map((p) => `${p.medicineName} (${p.slot})`).join(", ");

    let replyText = "";
    if (pending.length === 0) {
      replyText =
        language === "urdu"
          ? "ماشاءاللہ! آج کی تمام مقررہ ادویات لی جا چکی ہیں۔"
          : language === "roman_urdu"
            ? "MashaAllah! Aaj ki tamam dawaiyan li ja chuki hain."
            : "All scheduled doses for today have been taken!";
    } else {
      replyText =
        language === "urdu"
          ? `آج کی باقی رہ جانے والی ادویات (${pending.length}): ${pendingDesc}۔`
          : language === "roman_urdu"
            ? `Aaj ki baqi ${pending.length} dawaiyan yeh hain: ${pendingDesc}.`
            : `Remaining doses for today (${pending.length}): ${pendingDesc}.`;
    }

    return {
      replyText,
      actionExecuted: {
        toolName: "get_pending_schedule",
        summary: `Checked today's DB schedule: ${pending.length} pending out of ${todaySchedule.length} total doses.`,
        data: { pendingCount: pending.length, totalCount: todaySchedule.length }
      }
    };
  }

  return null;
}

const ALLOWED_LANGUAGES = new Set<Language>(["en", "roman_urdu", "urdu"]);
const MAX_MESSAGE_LENGTH = 2000;

export async function POST(req: NextRequest) {
  const rl = checkRateLimit("chat", getClientIp(req), 25, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Request body must be a JSON object.", code: "INVALID_BODY" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body.", code: "INVALID_JSON" }, { status: 400 });
  }

  try {
    const patientId = typeof body.patientId === "string" ? body.patientId.trim() : "patient-ammi-salma";
    const message = body.message;
    const rawLang = typeof body.language === "string" ? body.language.trim() : "roman_urdu";
    const documentContext =
      body.documentContext && typeof body.documentContext === "object"
        ? (body.documentContext as { medicines?: { name: string; strength?: string }[] })
        : undefined;

    if (!patientId || patientId.length > 100) {
      return NextResponse.json({ error: "Invalid patientId.", code: "INVALID_PATIENT_ID" }, { status: 400 });
    }

    if (typeof message !== "string" || !message.trim() || message.trim().length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Message must be a non-empty string under ${MAX_MESSAGE_LENGTH} characters.`, code: "INVALID_MESSAGE" },
        { status: 400 }
      );
    }

    if (!ALLOWED_LANGUAGES.has(rawLang as Language)) {
      return NextResponse.json(
        { error: `Unsupported language "${rawLang}". Allowed: en, roman_urdu, urdu.`, code: "INVALID_LANGUAGE" },
        { status: 400 }
      );
    }

    const lang = rawLang as Language;

    // 1. Check Smart Voice-to-Action tool intents first
    const actionResult = await tryHandleVoiceAction(message.trim(), patientId, lang, documentContext);
    if (actionResult) {
      const assistantMsg: ChatMessage = {
        id: `chat-${Date.now()}`,
        role: "assistant",
        content: actionResult.replyText,
        language: lang,
        timestamp: new Date().toISOString(),
        actionExecuted: actionResult.actionExecuted
      };

      await SehatDatabase.appendChatMessage(patientId, {
        id: `user-${Date.now()}`,
        role: "user",
        content: message.trim(),
        language: lang,
        timestamp: new Date().toISOString()
      });
      await SehatDatabase.appendChatMessage(patientId, assistantMsg);

      return NextResponse.json({ message: assistantMsg });
    }

    // 2. General Conversational Clinical Q&A via live Gemini
    const patient = await SehatDatabase.getPatientById(patientId);
    const existingMeds = patient?.activeMedications.map((m) => `${m.name} (${m.dosage}, ${m.frequency})`).join(", ") || "None";
    const chronic = patient?.chronicConditions.join(", ") || "None";
    const allergies = patient?.allergies.join(", ") || "None";

    // Compact document context to minimize Free Tier prompt tokens
    const compactContext = documentContext
      ? {
        medicines: (documentContext.medicines || []).map((m) => `${m.name} ${m.strength || ""}`.trim()),
        interactions: ((documentContext as { interactions?: { severity: string; drugsInvolved: string[] }[] }).interactions || []).map(
          (i) => `${i.severity}:${i.drugsInvolved.join("+")}`
        ),
        biomarkers: ((documentContext as { biomarkers?: { name: string; value: unknown; status: string }[] }).biomarkers || []).map(
          (b) => `${b.name}=${b.value}(${b.status})`
        )
      }
      : null;

    const systemPrompt = `SehatScribe PK Clinical Decision-Support (CDS) AI assistant. Language=${lang} (en|roman_urdu|urdu).
CDS Guardrail: Frame all guidance strictly as clinical decision-support observations only. Never provide a final medical diagnosis, never replace a physician or pharmacist, and never make autonomous dosage or prescription changes.
Patient: ${patient?.name || "Patient"}, ${patient?.age ? `${patient.age}y` : "Age unknown"}, Chronic: ${chronic}, Allergies: ${allergies}, Active Meds: ${existingMeds}.
Doc Context: ${compactContext ? JSON.stringify(compactContext) : "None"}.
Keep reply warm, safe, accurate, under 120 words, and never contradict high-risk allergy/interaction alerts.`;

    let replyText = "";
    let isCachedFallback = false;
    try {
      const { response } = await generateContentWithFallback({
        config: {
          maxOutputTokens: 350
        },
        contents: [
          {
            role: "user",
            parts: [{ text: `${systemPrompt}\n\nQuestion: ${message.trim()}` }]
          }
        ]
      });
      replyText = (response.text || "").trim();
    } catch (genErr) {
      if (isRateLimitedFailure(genErr)) {
        console.warn("All live Gemini keys/models rate-limited on chat; serving clinical context fallback:", genErr);
        replyText = buildRateLimitedChatFallback(message.trim(), lang, patient, documentContext);
        isCachedFallback = true;
      } else {
        const actionableError = formatActionableGeminiError(genErr);
        console.error("Gemini chat error:", genErr);
        return NextResponse.json({ error: actionableError }, { status: 502 });
      }
    }

    if (!replyText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Please rephrase your question and try again." },
        { status: 502 }
      );
    }

    const assistantMsg: ChatMessage = {
      id: `chat-${Date.now()}`,
      role: "assistant",
      content: replyText,
      language: lang,
      timestamp: new Date().toISOString(),
      ...(isCachedFallback
        ? { isCachedFallback: true, fallbackNotice: RATE_LIMIT_BADGE_TEXT }
        : {})
    };

    await SehatDatabase.appendChatMessage(patientId, {
      id: `user-${Date.now()}`,
      role: "user",
      content: message.trim(),
      language: lang,
      timestamp: new Date().toISOString()
    });
    await SehatDatabase.appendChatMessage(patientId, assistantMsg);

    return NextResponse.json({ message: assistantMsg });
  } catch (err: unknown) {
    console.error("Chat API error:", err);
    const msg = err instanceof Error ? err.message : "Internal chat error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
