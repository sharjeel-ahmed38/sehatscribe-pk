import { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from "@google/genai";

/**
 * Creates a GoogleGenAI client.
 * Modern Gemini / AI Studio keys (both AIza... and AQ...) authenticate against
 * the standard Gemini API endpoint when initialized with `{ apiKey }`.
 */
export function createGeminiClient(explicitApiKey?: string): GoogleGenAI | null {
  const apiKey = (explicitApiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    return null;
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

interface TargetAttemptError {
  target: string;
  status: string;
  message: string;
}

class GeminiAggregateError extends Error {
  attempts: TargetAttemptError[];

  constructor(message: string, attempts: TargetAttemptError[]) {
    super(message);
    this.name = "GeminiAggregateError";
    this.attempts = attempts;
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

export function formatActionableGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return "GEMINI_API_KEY is missing in .env.local. Add a valid Gemini API key to run live inference.";
  }

  if (err instanceof GeminiAggregateError && err.attempts.length > 0) {
    const all429 = err.attempts.every(
      (a) => a.status === "429" || a.message.includes("RESOURCE_EXHAUSTED")
    );
    const details = err.attempts
      .map((a) => `${a.target} [${a.status}]: ${a.message.slice(0, 140)}`)
      .join(" | ");

    if (all429) {
      return `Gemini quota exhausted across all fallback models (${err.attempts.map((a) => a.target).join(", ")}). Details: ${details}`;
    }

    return `Gemini request failed across targets — ${details}`;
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
const REQUEST_TIMEOUT_MS = 20000;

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

/**
 * Runs generateContent using a single consolidated Gemini call with automatic
 * fallback across Standard Gemini API targets (works for both AIza... and AQ... keys)
 * and optional Vertex AI Express fallback for AQ... keys when Vertex AI is enabled.
 */
export async function generateContentWithFallback(
  params: Omit<GenerateContentParameters, "model">,
  explicitApiKey?: string
): Promise<{ response: GenerateContentResponse; modelUsed: string; tokenUsage: TokenUsageSummary }> {
  const apiKey = (explicitApiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }

  const disabled = disabledTargetCache.get(apiKey) || new Set<string>();
  const studioClient = new GoogleGenAI({ apiKey });

  const allTargets: CandidateTarget[] = [
    { label: "studio:gemini-2.5-flash", modelDisplay: "gemini-2.5-flash", endpointGroup: "studio", client: studioClient, model: "gemini-2.5-flash" },
    { label: "studio:gemini-3.5-flash-lite", modelDisplay: "gemini-3.5-flash-lite", endpointGroup: "studio", client: studioClient, model: "gemini-3.5-flash-lite" },
    { label: "studio:gemini-2.5-flash-lite", modelDisplay: "gemini-2.5-flash-lite", endpointGroup: "studio", client: studioClient, model: "gemini-2.5-flash-lite" },
    { label: "studio:gemini-3.5-flash", modelDisplay: "gemini-3.5-flash", endpointGroup: "studio", client: studioClient, model: "gemini-3.5-flash" },
    { label: "studio:gemini-3.8-flash", modelDisplay: "gemini-3.8-flash", endpointGroup: "studio", client: studioClient, model: "gemini-3.8-flash" },
    { label: "studio:gemini-2.0-flash-lite", modelDisplay: "gemini-2.0-flash-lite", endpointGroup: "studio", client: studioClient, model: "gemini-2.0-flash-lite" }
  ];

  if (apiKey.startsWith("AQ.")) {
    const vertexClient = new GoogleGenAI({ vertexai: true, apiKey });
    allTargets.push(
      { label: "vertex:gemini-2.5-flash", modelDisplay: "gemini-2.5-flash (Vertex AI)", endpointGroup: "vertex", client: vertexClient, model: "gemini-2.5-flash" },
      { label: "vertex:gemini-2.5-flash-lite", modelDisplay: "gemini-2.5-flash-lite (Vertex AI)", endpointGroup: "vertex", client: vertexClient, model: "gemini-2.5-flash-lite" }
    );
  }

  const targets = allTargets.filter(
    (t) => !disabled.has(t.label) && !disabled.has(`group:${t.endpointGroup}`)
  );

  // Prefer previously verified working target for this key first
  const cachedLabel = workingTargetCache.get(apiKey);
  if (cachedLabel) {
    targets.sort((a, b) => (a.label === cachedLabel ? -1 : b.label === cachedLabel ? 1 : 0));
  }

  const attempts: TargetAttemptError[] = [];

  for (const target of targets) {
    if (disabled.has(`group:${target.endpointGroup}`)) continue;
    try {
      const response = await withTimeout(
        target.client.models.generateContent({
          ...params,
          model: target.model
        }),
        REQUEST_TIMEOUT_MS,
        target.label
      );
      workingTargetCache.set(apiKey, target.label);
      const usage = response.usageMetadata;
      const promptTokens = usage?.promptTokenCount ?? 0;
      const outputTokens = usage?.candidatesTokenCount ?? 0;
      const totalTokens = usage?.totalTokenCount ?? promptTokens + outputTokens;
      return {
        response,
        modelUsed: target.modelDisplay,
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
      attempts.push({
        target: target.label,
        status,
        message: rawMessage
      });

      console.error(
        `[Gemini] Target ${target.label} failed with status=${status}: ${rawMessage}`
      );
    }
  }

  throw new GeminiAggregateError(
    `All ${attempts.length} Gemini targets failed: ${attempts
      .map((a) => `${a.target}[${a.status}]`)
      .join(", ")}`,
    attempts
  );
}
