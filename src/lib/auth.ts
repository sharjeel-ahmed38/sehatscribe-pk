import crypto from "crypto";
import { NextRequest } from "next/server";

export type DemoSessionRole = "caregiver" | "pharmacist";

export const ROLE_COOKIE_NAME = "sehatscribe_role_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface RoleSessionPayload {
  role: DemoSessionRole;
  displayName: string;
  iat: number;
  exp: number;
}

const DEMO_ROLE_PROFILES: Record<DemoSessionRole, { displayName: string }> = {
  caregiver: { displayName: "Family Caregiver" },
  pharmacist: { displayName: "Dr. Ayesha Khan, PharmD" },
};

let warnedMissingSecret = false;

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }

  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[Auth] SESSION_SECRET is not set or too short; using derived fallback key. Configure SESSION_SECRET in production."
    );
  }

  const seed = process.env.GEMINI_API_KEY?.trim() || "sehatscribe-pk-demo-secret-key";
  return crypto.createHash("sha256").update(`sehatscribe-hmac:${seed}`).digest("hex");
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSignedRoleToken(role: DemoSessionRole): {
  token: string;
  session: RoleSessionPayload;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const session: RoleSessionPayload = {
    role,
    displayName: DEMO_ROLE_PROFILES[role].displayName,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(session), "utf-8").toString("base64url");
  const sig = signPayload(payloadB64);
  return {
    token: `${payloadB64}.${sig}`,
    session,
  };
}

export function verifySignedRoleToken(token: string | undefined | null): RoleSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(providedSig, "utf-8");
  const b = Buffer.from(expectedSig, "utf-8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf-8")
    ) as Partial<RoleSessionPayload>;

    if (
      (parsed.role !== "caregiver" && parsed.role !== "pharmacist") ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      role: parsed.role,
      displayName:
        typeof parsed.displayName === "string" && parsed.displayName.trim()
          ? parsed.displayName
          : DEMO_ROLE_PROFILES[parsed.role].displayName,
      iat: typeof parsed.iat === "number" ? parsed.iat : 0,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function getRoleSessionFromRequest(req: NextRequest): RoleSessionPayload | null {
  const cookieVal = req.cookies.get(ROLE_COOKIE_NAME)?.value;
  return verifySignedRoleToken(cookieVal);
}

/**
 * Validates Origin/Referer against the request Host for mutating browser requests.
 * Non-browser server/curl requests with neither header are allowed through cleanly;
 * any cross-site Origin or Referer is rejected.
 */
export function verifyCsrfOrigin(req: NextRequest): { ok: boolean; reason?: string } {
  const hostHeader = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim().toLowerCase();
  if (!hostHeader) {
    return { ok: true };
  }

  const originHeader = req.headers.get("origin");
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (originHost !== hostHeader) {
        return { ok: false, reason: `Cross-origin request rejected (${originHost} != ${hostHeader}).` };
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: "Malformed Origin header." };
    }
  }

  const refererHeader = req.headers.get("referer");
  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host.toLowerCase();
      if (refererHost !== hostHeader) {
        return { ok: false, reason: `Cross-origin Referer rejected (${refererHost} != ${hostHeader}).` };
      }
    } catch {
      return { ok: false, reason: "Malformed Referer header." };
    }
  }

  return { ok: true };
}
