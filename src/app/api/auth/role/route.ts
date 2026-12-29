import { NextRequest, NextResponse } from "next/server";
import {
  createSignedRoleToken,
  getRoleSessionFromRequest,
  ROLE_COOKIE_NAME,
  verifyCsrfOrigin,
} from "@/lib/auth";
import { getClientIp, checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { AuthRoleBodySchema } from "@/lib/schemas";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = getRoleSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, session: null });
  }
  return NextResponse.json({ authenticated: true, session });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit("auth-role", getClientIp(req), 30, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  const csrf = verifyCsrfOrigin(req);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.reason, code: "CSRF_FORBIDDEN" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body.", code: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = AuthRoleBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid role. Allowed demo roles: caregiver, pharmacist.", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  const { token, session } = createSignedRoleToken(parsed.data.role);
  const res = NextResponse.json({ success: true, session });

  res.cookies.set({
    name: ROLE_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 12,
  });

  return res;
}

export async function DELETE(req: NextRequest) {
  const csrf = verifyCsrfOrigin(req);
  if (!csrf.ok) {
    return NextResponse.json({ error: csrf.reason, code: "CSRF_FORBIDDEN" }, { status: 403 });
  }

  const res = NextResponse.json({ success: true });
  res.cookies.delete(ROLE_COOKIE_NAME);
  return res;
}
