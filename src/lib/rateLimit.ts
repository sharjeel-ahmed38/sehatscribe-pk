import { NextRequest, NextResponse } from "next/server";

interface WindowEntry {
  timestamps: number[];
}

const rateBuckets = new Map<string, WindowEntry>();
const MAX_TRACKED_KEYS = 2000;

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Sliding-window in-memory IP rate limiter.
 */
export function checkRateLimit(
  scope: string,
  clientIp: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const key = `${scope}:${clientIp}`;

  if (rateBuckets.size >= MAX_TRACKED_KEYS && !rateBuckets.has(key)) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }

  const entry = rateBuckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  entry.timestamps.push(now);
  rateBuckets.set(key, entry);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitResponse(
  retryAfterSeconds: number,
  message = "Too many requests from this IP. Please slow down and try again shortly."
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      code: "RATE_LIMITED",
      retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}
