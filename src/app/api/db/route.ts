import { NextRequest, NextResponse } from "next/server";
import { getRoleSessionFromRequest, verifyCsrfOrigin } from "@/lib/auth";
import { SehatDatabase } from "@/lib/db";
import { AgentTools } from "@/lib/agentTools";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";
import { DbPostSchema } from "@/lib/schemas";
import { PatientProfile } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit("db:get", getClientIp(req), 90, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";
  const patientId = (searchParams.get("patientId") || "patient-ammi-salma").trim();

  if (type === "patients") {
    return NextResponse.json({ patients: await SehatDatabase.getPatients() });
  }

  if (type === "records") {
    return NextResponse.json({ records: await SehatDatabase.getRecords(patientId) });
  }

  if (type === "schedules") {
    return NextResponse.json({ schedules: await SehatDatabase.getSchedule(patientId) });
  }

  if (type === "impact") {
    return NextResponse.json({ metrics: await SehatDatabase.getImpactMetrics() });
  }

  if (type === "auditLogs") {
    return NextResponse.json({ auditLogs: await SehatDatabase.getAuditLogs(patientId) });
  }

  if (type === "chatHistory") {
    return NextResponse.json({ chatHistory: await SehatDatabase.getChatHistory(patientId) });
  }

  if (type === "analytics") {
    return NextResponse.json({ analytics: await SehatDatabase.getClinicalAnalytics() });
  }

  const [patients, records, schedules, impact, auditLogs, chatHistory] = await Promise.all([
    SehatDatabase.getPatients(),
    SehatDatabase.getRecords(patientId),
    SehatDatabase.getSchedule(patientId),
    SehatDatabase.getImpactMetrics(),
    SehatDatabase.getAuditLogs(patientId),
    SehatDatabase.getChatHistory(patientId),
  ]);

  return NextResponse.json({
    patients,
    records,
    schedules,
    impact,
    auditLogs,
    chatHistory,
  });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit("db:post", getClientIp(req), 40, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  const csrf = verifyCsrfOrigin(req);
  if (!csrf.ok) {
    return NextResponse.json(
      { error: csrf.reason || "Cross-origin request rejected.", code: "CSRF_REJECTED" },
      { status: 403 }
    );
  }

  const session = getRoleSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      {
        error: "Session cookie missing or expired. Switch or initialize a demo role session first.",
        code: "UNAUTHORIZED",
      },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsedResult = DbPostSchema.safeParse(rawBody);
  if (!parsedResult.success) {
    return NextResponse.json(
      {
        error: "Invalid request payload.",
        code: "VALIDATION_ERROR",
        issues: parsedResult.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const payload = parsedResult.data;

  // Role authorization enforcement
  if (
    payload.action === "verifyMedicine" ||
    payload.action === "approveRecord" ||
    payload.action === "requestClarification"
  ) {
    if (session.role !== "pharmacist") {
      return NextResponse.json(
        {
          error:
            "Pharmacist role required. Switch to the Pharmacist role in the header to verify, flag clarification, or approve clinical records.",
          code: "FORBIDDEN_ROLE",
        },
        { status: 403 }
      );
    }
  } else if (session.role !== "caregiver" && session.role !== "pharmacist") {
    return NextResponse.json(
      { error: "Caregiver or Pharmacist role required.", code: "FORBIDDEN_ROLE" },
      { status: 403 }
    );
  }

  try {
    if (payload.action === "toggleSchedule") {
      const updated = await SehatDatabase.toggleScheduleItem(payload.scheduleId);
      if (!updated) {
        return NextResponse.json(
          { error: "Schedule item not found.", code: "SCHEDULE_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, item: updated });
    }

    if (payload.action === "createPatient") {
      const patientToSave: PatientProfile = {
        ...payload.patient,
        isPregnant:
          payload.patient.pregnancyStatus === "pregnant" || Boolean(payload.patient.isPregnant),
        createdAt: payload.patient.createdAt || new Date().toISOString(),
      };
      await SehatDatabase.addPatient(patientToSave);
      return NextResponse.json({ success: true, patient: patientToSave });
    }

    if (payload.action === "updatePatient") {
      const patientToUpdate: PatientProfile = {
        ...payload.patient,
        isPregnant:
          payload.patient.pregnancyStatus === "pregnant" || Boolean(payload.patient.isPregnant),
        createdAt: payload.patient.createdAt || new Date().toISOString(),
      };
      const updated = await SehatDatabase.updatePatient(patientToUpdate);
      if (!updated) {
        return NextResponse.json(
          { error: "Patient not found", code: "PATIENT_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, patient: updated });
    }

    if (payload.action === "updateAllergies") {
      const updatedPatient = await SehatDatabase.updatePatientAllergies(
        payload.patientId,
        payload.allergies
      );
      if (!updatedPatient) {
        return NextResponse.json(
          { error: "Patient not found", code: "PATIENT_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, patient: updatedPatient });
    }

    if (payload.action === "verifyMedicine") {
      const updatedRecord = await AgentTools.recheckRecordSafety(
        payload.patientId,
        payload.recordId,
        payload.medicineIndex,
        payload.newName,
        payload.newStrength,
        session.displayName,
        payload.clinicalNote
      );
      if (!updatedRecord) {
        return NextResponse.json(
          { error: "Record or medicine entry not found", code: "RECORD_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        record: updatedRecord,
        auditLogs: await SehatDatabase.getAuditLogs(payload.patientId),
      });
    }

    if (payload.action === "approveRecord") {
      const approved = await SehatDatabase.approveRecordSignOff(
        payload.recordId,
        payload.patientId,
        payload.reviewerName || session.displayName,
        payload.clinicalNote
      );
      if (!approved) {
        return NextResponse.json(
          { error: "Record not found", code: "RECORD_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        record: approved,
        auditLogs: await SehatDatabase.getAuditLogs(payload.patientId),
      });
    }

    if (payload.action === "requestClarification") {
      const clarified = await SehatDatabase.requestRecordClarification(
        payload.recordId,
        payload.patientId,
        payload.reviewerName || session.displayName,
        payload.clarificationNote
      );
      if (!clarified) {
        return NextResponse.json(
          { error: "Record not found", code: "RECORD_NOT_FOUND" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        record: clarified,
        auditLogs: await SehatDatabase.getAuditLogs(payload.patientId),
      });
    }

    return NextResponse.json({ error: "Invalid action", code: "INVALID_ACTION" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Database API error";
    return NextResponse.json({ error: msg, code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
