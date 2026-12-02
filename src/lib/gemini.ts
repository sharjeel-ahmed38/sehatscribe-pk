import { GoogleGenAI, GenerateContentParameters, GenerateContentResponse } from "@google/genai";

/**
 * Creates a GoogleGenAI client supporting both standard Gemini API keys (AIza...)
 * and Vertex AI Express API keys (AQ...).
 */
export function createGeminiClient(explicitApiKey?: string): GoogleGenAI | null {
  const apiKey = (explicitApiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    return null;
  }

  if (apiKey.startsWith("AQ.")) {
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

export function formatActionableGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return "GEMINI_API_KEY is missing in .env.local. Add a valid AIza... or Vertex AI AQ... key to run live Gemini inference.";
  }
  if (raw.includes("SERVICE_DISABLED") || raw.includes("aiplatform.googleapis.com")) {
    return "Your AQ. Vertex AI Express key's GCP project does not have Vertex AI (aiplatform.googleapis.com) enabled, and AI Studio fallback hit quota/capacity limits. Enable Vertex AI in Google Cloud Console or use an AIza... Gemini API key with active quota.";
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return "Gemini API rate/daily quota exceeded (429 RESOURCE_EXHAUSTED). Wait for quota reset or switch to a billed Gemini / Vertex AI key in .env.local.";
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) {
    return "Gemini model endpoint is temporarily overloaded (503 UNAVAILABLE). Please retry in a few seconds.";
  }
  if (raw.includes("401") || raw.includes("403") || raw.includes("API_KEY_INVALID")) {
    return "Gemini API authentication failed (401/403). Verify GEMINI_API_KEY in .env.local.";
  }
  return `Gemini API error: ${raw.slice(0, 220)}`;
}

interface CandidateTarget {
  label: string;
  modelDisplay: string;
  client: GoogleGenAI;
  model: string;
}

const workingTargetCache = new Map<string, string>();
const disabledTargetCache = new Map<string, Set<string>>();
const REQUEST_TIMEOUT_MS = 12000;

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

function isPermanentUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("SERVICE_DISABLED") || msg.includes("403") || msg.includes("no longer available");
}

/**
 * Runs generateContent using the configured Gemini client (Vertex AI Express for AQ. keys,
 * AI Studio for AIza keys) with automatic fallback across endpoints/models if a specific
 * endpoint or model is unavailable or experiencing transient load.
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
  const allTargets: CandidateTarget[] = [];

  if (apiKey.startsWith("AQ.")) {
    const vertexClient = new GoogleGenAI({ vertexai: true, apiKey });
    const studioClient = new GoogleGenAI({ apiKey });
    allTargets.push(
      { label: "vertex:gemini-2.5-flash", modelDisplay: "gemini-2.5-flash (Vertex AI)", client: vertexClient, model: "gemini-2.5-flash" },
      { label: "studio:gemini-4-hydrogen", modelDisplay: "gemini-4-hydrogen", client: studioClient, model: "gemini-4-hydrogen" },
      { label: "studio:gemini-3.8-flash", modelDisplay: "gemini-3.8-flash", client: studioClient, model: "gemini-3.8-flash" },
      { label: "studio:gemini-4-hydrogen#retry", modelDisplay: "gemini-4-hydrogen", client: studioClient, model: "gemini-4-hydrogen" }
    );
  } else {
    const studioClient = new GoogleGenAI({ apiKey });
    allTargets.push(
      { label: "studio:gemini-2.5-flash", modelDisplay: "gemini-2.5-flash", client: studioClient, model: "gemini-2.5-flash" },
      { label: "studio:gemini-4-hydrogen", modelDisplay: "gemini-4-hydrogen", client: studioClient, model: "gemini-4-hydrogen" },
      { label: "studio:gemini-3.8-flash", modelDisplay: "gemini-3.8-flash", client: studioClient, model: "gemini-3.8-flash" },
      { label: "studio:gemini-4-hydrogen#retry", modelDisplay: "gemini-4-hydrogen", client: studioClient, model: "gemini-4-hydrogen" }
    );
  }

  const targets = allTargets.filter((t) => !disabled.has(t.label));

  // Prefer previously verified working target for this key first
  const cachedLabel = workingTargetCache.get(apiKey);
  if (cachedLabel) {
    targets.sort((a, b) => (a.label === cachedLabel ? -1 : b.label === cachedLabel ? 1 : 0));
  }

  let lastError: unknown;
  for (const target of targets) {
    try {
      if (target.label.endsWith("#retry")) {
        await new Promise((r) => setTimeout(r, 800));
      }
      const response = await withTimeout(
        target.client.models.generateContent({
          ...params,
          model: target.model
        }),
        REQUEST_TIMEOUT_MS,
        target.label
      );
      workingTargetCache.set(apiKey, target.label.replace("#retry", ""));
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
      lastError = err;
      if (workingTargetCache.get(apiKey) === target.label) {
        workingTargetCache.delete(apiKey);
      }
      if (isPermanentUnavailableError(err)) {
        disabled.add(target.label);
        disabledTargetCache.set(apiKey, disabled);
      }
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Gemini target ${target.label} unavailable (${msg.slice(0, 120)}), trying next...`);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All Gemini targets failed.");
}
