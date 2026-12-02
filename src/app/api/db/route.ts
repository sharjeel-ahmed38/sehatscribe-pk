import { NextRequest, NextResponse } from "next/server";
import { SehatDatabase } from "@/lib/db";
import { AgentTools } from "@/lib/agentTools";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";
  const patientId = searchParams.get("patientId") || "patient-ammi-salma";

  if (type === "patients") {
    return NextResponse.json({ patients: SehatDatabase.getPatients() });
  }

  if (type === "records") {
    return NextResponse.json({ records: SehatDatabase.getRecords(patientId) });
  }

  if (type === "schedules") {
    return NextResponse.json({ schedules: SehatDatabase.getSchedule(patientId) });
  }

  if (type === "impact") {
    return NextResponse.json({ metrics: SehatDatabase.getImpactMetrics() });
  }

  if (type === "auditLogs") {
    return NextResponse.json({ auditLogs: SehatDatabase.getAuditLogs(patientId) });
  }

  return NextResponse.json({
    patients: SehatDatabase.getPatients(),
    records: SehatDatabase.getRecords(patientId),
    schedules: SehatDatabase.getSchedule(patientId),
    impact: SehatDatabase.getImpactMetrics(),
    auditLogs: SehatDatabase.getAuditLogs(patientId)
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      action,
      scheduleId,
      patient,
      patientId = "patient-ammi-salma",
      recordId,
      medicineIndex,
      newName,
      newStrength,
      allergies,
      reviewerName
    } = body;

    if (action === "toggleSchedule" && scheduleId) {
      const updated = SehatDatabase.toggleScheduleItem(scheduleId);
      return NextResponse.json({ success: true, item: updated });
    }

    if (action === "createPatient" && patient) {
      SehatDatabase.addPatient(patient);
      return NextResponse.json({ success: true, patient });
    }

    if (action === "updateAllergies" && Array.isArray(allergies)) {
      const cleanAllergies = allergies.filter((a): a is string => typeof a === "string");
      const updatedPatient = SehatDatabase.updatePatientAllergies(patientId, cleanAllergies);
      if (!updatedPatient) {
        return NextResponse.json({ error: "Patient not found", code: "PATIENT_NOT_FOUND" }, { status: 404 });
      }
      return NextResponse.json({ success: true, patient: updatedPatient });
    }

    if (
      action === "verifyMedicine" &&
      typeof recordId === "string" &&
      typeof medicineIndex === "number" &&
      typeof newName === "string" &&
      newName.trim()
    ) {
      const updatedRecord = await AgentTools.recheckRecordSafety(
        patientId,
        recordId,
        medicineIndex,
        newName,
        typeof newStrength === "string" ? newStrength : ""
      );
      if (!updatedRecord) {
        return NextResponse.json({ error: "Record or medicine entry not found" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        record: updatedRecord,
        auditLogs: SehatDatabase.getAuditLogs(patientId)
      });
    }

    if (action === "approveRecord" && typeof recordId === "string") {
      const approved = SehatDatabase.approveRecordSignOff(
        recordId,
        patientId,
        typeof reviewerName === "string" && reviewerName.trim() ? reviewerName.trim() : "Dr. Ayesha Khan, PharmD"
      );
      if (!approved) {
        return NextResponse.json({ error: "Record not found" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        record: approved,
        auditLogs: SehatDatabase.getAuditLogs(patientId)
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Database API error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
