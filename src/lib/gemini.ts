import { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from "@google/genai";

/**
 * Collects all configured Gemini API keys in priority order for multi-key rotation.
 */
export function getConfiguredApiKeys(explicitApiKey?: string): string[] {
  const candidates = [
    explicitApiKey,
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3
  ];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      keys.push(trimmed);
    }
  }
  return keys;
}

/**
 * Creates a GoogleGenAI client using the verified working mode for the key.
 */
export function createGeminiClient(
  explicitApiKey?: string,
  options?: { vertexai?: boolean }
): GoogleGenAI | null {
  const apiKey = getConfiguredApiKeys(explicitApiKey)[0];
  if (!apiKey) {
    return null;
  }

  if (options?.vertexai) {
    return new GoogleGenAI({ vertexai: true, apiKey });
  }

  return new GoogleGenAI({ apiKey });
}

export interface TokenUsageSummary {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export function calculateGeminiCost(promptTokens: number, outputTokens: number): {
  usd: number;
  pkr: number;
} {
  // Gemini Flash-tier reference pricing: ~$0.15/1M input, ~$0.60/1M output; 1 USD ~ 278 PKR
  const usd = (promptTokens * 0.15 + outputTokens * 0.6) / 1_000_000;
  const pkr = usd * 278;
  return {
    usd: Number(usd.toFixed(6)),
    pkr: Number(pkr.toFixed(2))
  };
}

export interface TargetAttemptError {
  keyIndex: number;
  target: string;
  status: string;
  message: string;
}

export class GeminiAggregateError extends Error {
  attempts: TargetAttemptError[];
  keysTried: number;

  constructor(message: string, attempts: TargetAttemptError[], keysTried: number) {
    super(message);
    this.name = "GeminiAggregateError";
    this.attempts = attempts;
    this.keysTried = keysTried;
  }
}

function extractHttpStatus(err: unknown): string {
  if (typeof err === "object" && err !== null && "status" in err) {
    const s = (err as { status?: unknown }).status;
    if (typeof s === "number" || typeof s === "string") return String(s);
  }
  const msg = err instanceof Error ? err.message : String(err);
  const codeMatch = msg.match(/"code":\s*(\d{3})/);
  if (codeMatch) return codeMatch[1];
  if (msg.startsWith("Timeout after")) return "TIMEOUT";
  return "UNKNOWN";
}

/**
 * Returns true when live Gemini attempts failed due to rate-limiting / quota / transient capacity (429/503)
 * across all keys & fallback models (rather than a missing or invalid API key).
 */
export function isRateLimitedFailure(err: unknown): boolean {
  if (err instanceof GeminiAggregateError && err.attempts.length > 0) {
    const hasInvalidKey = err.attempts.some(
      (a) => a.message.includes("API_KEY_INVALID") || a.status === "401"
    );
    if (hasInvalidKey) return false;
    return err.attempts.some(
      (a) =>
        a.status === "429" ||
        a.status === "503" ||
        a.message.includes("RESOURCE_EXHAUSTED") ||
        a.message.includes("UNAVAILABLE")
    );
  }
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured") || raw.includes("API_KEY_INVALID")) {
    return false;
  }
  return raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED") || raw.includes("503");
}

export function formatActionableGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return "GEMINI_API_KEY is missing in .env.local. Add GEMINI_API_KEY (and optional GEMINI_API_KEY_2 / _3) to run live Gemini inference.";
  }

  if (err instanceof GeminiAggregateError && err.attempts.length > 0) {
    const all429 = err.attempts.every(
      (a) => a.status === "429" || a.message.includes("RESOURCE_EXHAUSTED")
    );
    const details = err.attempts
      .slice(-4)
      .map((a) => `key#${a.keyIndex}:${a.target} [${a.status}]: ${a.message.slice(0, 120)}`)
      .join(" | ");

    if (all429) {
      return `Gemini 429 quota exhausted across ${err.keysTried} key(s) and fallback models. Details: ${details}`;
    }

    return `Gemini failed across ${err.keysTried} key(s) — ${details}`;
  }

  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return `Gemini API quota/rate limit (429 RESOURCE_EXHAUSTED): ${raw.slice(0, 260)}`;
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) {
    return `Gemini model temporarily overloaded (503 UNAVAILABLE): ${raw.slice(0, 240)}`;
  }
  if (raw.includes("401") || raw.includes("403") || raw.includes("API_KEY_INVALID")) {
    return `Gemini API permission/auth error: ${raw.slice(0, 260)}`;
  }
  return `Gemini API error: ${raw.slice(0, 280)}`;
}

interface CandidateTarget {
  label: string;
  modelDisplay: string;
  endpointGroup: "vertex" | "studio";
  client: GoogleGenAI;
  model: string;
}

const workingTargetCache = new Map<string, string>();
const disabledTargetCache = new Map<string, Set<string>>();
const keyCooldownUntil = new Map<string, number>();
const REQUEST_TIMEOUT_MS = 11000;
const KEY_429_COOLDOWN_MS = 60 * 1000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout after ${ms}ms waiting for ${label}`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isServiceDisabledError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("SERVICE_DISABLED") || msg.includes("aiplatform.googleapis.com");
}

function isModelRetiredError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("no longer available") ||
    msg.includes("is not found for API version") ||
    msg.includes("not supported for generateContent")
  );
}

function buildTargetsForKey(apiKey: string): CandidateTarget[] {
  const disabled = disabledTargetCache.get(apiKey) || new Set<string>();
  const studioClient = new GoogleGenAI({ apiKey });

  const studioTargets: CandidateTarget[] = [
    { label: "studio:gemini-2.5-flash", modelDisplay: "gemini-2.5-flash", endpointGroup: "studio", client: studioClient, model: "gemini-2.5-flash" },
    { label: "studio:gemini-2.5-flash-lite", modelDisplay: "gemini-2.5-flash-lite", endpointGroup: "studio", client: studioClient, model: "gemini-2.5-flash-lite" },
    { label: "studio:gemini-3.5-flash-lite", modelDisplay: "gemini-3.5-flash-lite", endpointGroup: "studio", client: studioClient, model: "gemini-3.5-flash-lite" },
    { label: "studio:gemini-3.5-flash", modelDisplay: "gemini-3.5-flash", endpointGroup: "studio", client: studioClient, model: "gemini-3.5-flash" },
    { label: "studio:gemini-3.8-flash", modelDisplay: "gemini-3.8-flash", endpointGroup: "studio", client: studioClient, model: "gemini-3.8-flash" },
    { label: "studio:gemini-2.0-flash", modelDisplay: "gemini-2.0-flash", endpointGroup: "studio", client: studioClient, model: "gemini-2.0-flash" },
    { label: "studio:gemini-2.0-flash-lite", modelDisplay: "gemini-2.0-flash-lite", endpointGroup: "studio", client: studioClient, model: "gemini-2.0-flash-lite" }
  ];

  let allTargets: CandidateTarget[] = studioTargets;

  if (apiKey.startsWith("AQ.")) {
    const vertexClient = new GoogleGenAI({ vertexai: true, apiKey });
    const vertexTargets: CandidateTarget[] = [
      { label: "vertex:gemini-2.5-flash", modelDisplay: "gemini-2.5-flash (Vertex AI)", endpointGroup: "vertex", client: vertexClient, model: "gemini-2.5-flash" },
      { label: "vertex:gemini-2.5-flash-lite", modelDisplay: "gemini-2.5-flash-lite (Vertex AI)", endpointGroup: "vertex", client: vertexClient, model: "gemini-2.5-flash-lite" },
      { label: "vertex:gemini-2.0-flash", modelDisplay: "gemini-2.0-flash (Vertex AI)", endpointGroup: "vertex", client: vertexClient, model: "gemini-2.0-flash" }
    ];
    // AQ. keys should try Vertex AI Express first, then Studio fallback
    allTargets = [...vertexTargets, ...studioTargets];
  }

  const targets = allTargets.filter(
    (t) => !disabled.has(t.label) && !disabled.has(`group:${t.endpointGroup}`)
  );

  // Prefer the verified working mode/model for this key first
  const cachedLabel = workingTargetCache.get(apiKey);
  if (cachedLabel) {
    targets.sort((a, b) => (a.label === cachedLabel ? -1 : b.label === cachedLabel ? 1 : 0));
  }

  return targets;
}

export const CDS_SYSTEM_INSTRUCTION =
  "You are a Clinical Decision-Support (CDS) AI assistant for SehatScribe PK. " +
  "Present all outputs strictly as assistive clinical decision-support observations only. " +
  "Never issue a definitive medical diagnosis, never replace a licensed physician or pharmacist, " +
  "and never autonomously alter dosages, frequencies, or prescriptions.";

/**
 * Runs generateContent across multiple backup keys (GEMINI_API_KEY, GEMINI_API_KEY_2, GEMINI_API_KEY_3)
 * and automatically detects Standard vs Vertex AI Express mode plus Flash/Lite model fallbacks.
 */
export async function generateContentWithFallback(
  params: Omit<GenerateContentParameters, "model">,
  explicitApiKey?: string
): Promise<{ response: GenerateContentResponse; modelUsed: string; tokenUsage: TokenUsageSummary }> {
  const rawKeys = getConfiguredApiKeys(explicitApiKey);
  if (rawKeys.length === 0) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }

  // Try keys not currently in 429 cooldown first, then cooldown keys as final attempt
  const now = Date.now();
  const orderedKeys = [...rawKeys].sort((a, b) => {
    const aCooling = (keyCooldownUntil.get(a) ?? 0) > now ? 1 : 0;
    const bCooling = (keyCooldownUntil.get(b) ?? 0) > now ? 1 : 0;
    return aCooling - bCooling;
  });

  const attempts: TargetAttemptError[] = [];

  for (let kIdx = 0; kIdx < orderedKeys.length; kIdx++) {
    const apiKey = orderedKeys[kIdx];
    const keyNum = rawKeys.indexOf(apiKey) + 1;
    const disabled = disabledTargetCache.get(apiKey) || new Set<string>();
    const targets = buildTargetsForKey(apiKey);
    let saw429OnKey = false;

    for (const target of targets) {
      if (disabled.has(`group:${target.endpointGroup}`)) continue;
      try {
        const response = await withTimeout(
          target.client.models.generateContent({
            ...params,
            config: {
              systemInstruction: params.config?.systemInstruction || CDS_SYSTEM_INSTRUCTION,
              ...params.config
            },
            model: target.model
          }),
          REQUEST_TIMEOUT_MS,
          target.label
        );
        workingTargetCache.set(apiKey, target.label);
        keyCooldownUntil.delete(apiKey);

        const usage = response.usageMetadata;
        const promptTokens = usage?.promptTokenCount ?? 0;
        const outputTokens = usage?.candidatesTokenCount ?? 0;
        const totalTokens = usage?.totalTokenCount ?? promptTokens + outputTokens;
        return {
          response,
          modelUsed: rawKeys.length > 1 ? `${target.modelDisplay} (key #${keyNum})` : target.modelDisplay,
          tokenUsage: { promptTokens, outputTokens, totalTokens }
        };
      } catch (err) {
        if (workingTargetCache.get(apiKey) === target.label) {
          workingTargetCache.delete(apiKey);
        }
        if (isServiceDisabledError(err)) {
          disabled.add(`group:${target.endpointGroup}`);
          disabledTargetCache.set(apiKey, disabled);
        } else if (isModelRetiredError(err)) {
          disabled.add(target.label);
          disabledTargetCache.set(apiKey, disabled);
        }

        const status = extractHttpStatus(err);
        const rawMessage = err instanceof Error ? err.message : String(err);
        if (status === "429" || rawMessage.includes("RESOURCE_EXHAUSTED")) {
          saw429OnKey = true;
        }

        attempts.push({
          keyIndex: keyNum,
          target: target.label,
          status,
          message: rawMessage
        });

        console.error(
          `[Gemini] key#${keyNum} target ${target.label} failed with status=${status}: ${rawMessage}`
        );
      }
    }

    if (saw429OnKey) {
      keyCooldownUntil.set(apiKey, Date.now() + KEY_429_COOLDOWN_MS);
    }
  }

  throw new GeminiAggregateError(
    `All ${rawKeys.length} key(s) and fallback targets failed: ${attempts
      .map((a) => `k${a.keyIndex}:${a.target}[${a.status}]`)
      .join(", ")}`,
    attempts,
    rawKeys.length
  );
}