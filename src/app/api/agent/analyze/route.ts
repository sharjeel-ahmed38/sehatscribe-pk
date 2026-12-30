import { NextRequest, NextResponse } from "next/server";
import { AgentTools, GeminiJsonSyntaxError } from "@/lib/agentTools";
import { SehatDatabase } from "@/lib/db";
import { computeBiomarkerReviewFlags, computeMedicineReviewFlags } from "@/lib/cds";
import { calculateGeminiCost, formatActionableGeminiError, isRateLimitedFailure } from "@/lib/gemini";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";
import { BuiltinSampleId, getCachedSampleExtraction, RATE_LIMIT_BADGE_TEXT } from "@/lib/sampleFallback";
import { validateExtractedDocument } from "@/lib/validation";
import { evaluateClinicalSafety } from "@/lib/safetyEngine";
import { DocumentAnalysisResult, AgentStepTrace } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BASE64_CHARS = 20_000_000; // ~15MB decoded image limit
const SSE_DEADLINE_MS = 50_000;

function jsonError(error: string, code: string, status: number) {
  return NextResponse.json({ error, code }, { status });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit("analyze", getClientIp(req), 12, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError("Request body must be a JSON object.", "INVALID_BODY", 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonError("Malformed JSON request body.", "INVALID_JSON", 400);
  }

  const imageBase64 = body.imageBase64;
  const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "image/png";
  const patientId = typeof body.patientId === "string" ? body.patientId.trim() : "patient-ammi-salma";
  const rawSampleHint = typeof body.sampleHint === "string" ? body.sampleHint.trim() : undefined;
  const sampleHint: BuiltinSampleId | undefined =
    rawSampleHint === "sample_1_rx" || rawSampleHint === "sample_2_lab" ? rawSampleHint : undefined;

  if (typeof imageBase64 !== "string" || imageBase64.trim().length < 20) {
    return jsonError("Missing or invalid imageBase64 payload.", "MISSING_IMAGE", 400);
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return jsonError(
      `Unsupported mimeType "${mimeType}". Allowed: image/png, image/jpeg, image/webp.`,
      "UNSUPPORTED_MIME_TYPE",
      400
    );
  }

  if (imageBase64.length > MAX_BASE64_CHARS) {
    return jsonError(
      "Image payload exceeds 15MB maximum limit. Please compress or resize the image.",
      "PAYLOAD_TOO_LARGE",
      413
    );
  }

  const strippedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, "").trim();
  if (!/^[A-Za-z0-9+/=\s]+$/.test(strippedBase64) || strippedBase64.length < 16) {
    return jsonError("Invalid base64 image encoding.", "INVALID_BASE64", 400);
  }

  if (!patientId || patientId.length > 100) {
    return jsonError("Invalid patientId parameter.", "INVALID_PATIENT_ID", 400);
  }

  const encoder = new TextEncoder();

  const customReadable = new ReadableStream({
    async start(controller) {
      let streamClosed = false;

      function closeStream() {
        if (!streamClosed) {
          streamClosed = true;
          try {
            controller.close();
          } catch {
            // Ignore double-close errors
          }
        }
      }

      function sendEvent(type: "trace" | "result" | "error", data: unknown) {
        if (streamClosed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          streamClosed = true;
        }
      }

      const deadlineTimer = setTimeout(() => {
        sendEvent("error", {
          message: "Analysis pipeline exceeded maximum execution window (50s). Please try again with a clearer or smaller image.",
          code: "STREAM_TIMEOUT",
        });
        closeStream();
      }, SSE_DEADLINE_MS);

      try {
        const pipelineStart = Date.now();
        const traces: AgentStepTrace[] = [];

        function recordTrace(step: AgentStepTrace) {
          const existingIdx = traces.findIndex((t) => t.id === step.id);
          if (existingIdx >= 0) {
            traces[existingIdx] = step;
          } else {
            traces.push(step);
          }
          sendEvent("trace", step);
        }

        // STEP 1: Vision & Document Extraction Agent
        const t1Start = Date.now();
        recordTrace({
          id: "step-1-vision",
          agentName: "Vision & Extraction Agent",
          toolName: "extract_medical_document",
          status: "running",
          durationMs: 0,
          details: "Inspecting handwritten clinical text or lab biomarker table with Gemini Vision..."
        });

        let extractedDoc: Partial<DocumentAnalysisResult>;
        let modelUsed = "gemini-2.5-flash";
        let promptTokens = 0;
        let outputTokens = 0;
        let totalTokens = 0;
        let isCachedFallback = false;
        let fallbackNotice: string | undefined;

        try {
          const visionRes = await AgentTools.extract_medical_document(imageBase64, mimeType);
          extractedDoc = visionRes.document;
          modelUsed = visionRes.modelUsed;
          promptTokens = visionRes.tokenUsage.promptTokens;
          outputTokens = visionRes.tokenUsage.outputTokens;
          totalTokens = visionRes.tokenUsage.totalTokens;

          const t1Duration = Date.now() - t1Start;
          recordTrace({
            id: "step-1-vision",
            agentName: "Vision & Extraction Agent",
            toolName: "extract_medical_document",
            status: "done",
            durationMs: t1Duration,
            modelUsed,
            tokenUsage: visionRes.tokenUsage,
            details: `Extracted ${
              extractedDoc.documentType === "prescription"
                ? `${extractedDoc.medicines?.length || 0} medicines`
                : `${extractedDoc.biomarkers?.length || 0} biomarkers`
            } via ${modelUsed}.`,
            output: {
              modelUsed,
              tokenUsage: visionRes.tokenUsage,
              documentType: extractedDoc.documentType,
              itemsCount: extractedDoc.medicines?.length || extractedDoc.biomarkers?.length || 0,
              doctorOrLab: extractedDoc.doctorOrLabInfo
            }
          });
        } catch (visionErr) {
          const t1Duration = Date.now() - t1Start;
          const isRateLimited = isRateLimitedFailure(visionErr);
          const isJsonMalformed = visionErr instanceof GeminiJsonSyntaxError;
          const cachedSample =
            isRateLimited || isJsonMalformed ? getCachedSampleExtraction(sampleHint) : null;

          if (cachedSample) {
            const noticeText = isRateLimited
              ? RATE_LIMIT_BADGE_TEXT
              : "Live API JSON Recovery — Showing Cached Gemini 2.5 Output";
            console.warn("Serving cached sample extraction after vision error:", visionErr);
            extractedDoc = cachedSample.document;
            modelUsed = cachedSample.modelUsed;
            isCachedFallback = true;
            fallbackNotice = noticeText;

            recordTrace({
              id: "step-1-vision",
              agentName: "Vision & Extraction Agent",
              toolName: "extract_medical_document",
              status: "done",
              durationMs: t1Duration,
              modelUsed,
              tokenUsage: cachedSample.tokenUsage,
              details: `${noticeText} — running live local safety, generics & schedule tools.`,
              output: {
                isCachedFallback: true,
                fallbackNotice: noticeText,
                documentType: extractedDoc.documentType,
                itemsCount: extractedDoc.medicines?.length || extractedDoc.biomarkers?.length || 0
              }
            });
          } else {
            const actionableError = formatActionableGeminiError(visionErr);
            console.error("Vision extraction failed:", visionErr);

            recordTrace({
              id: "step-1-vision",
              agentName: "Vision & Extraction Agent",
              toolName: "extract_medical_document",
              status: "error",
              durationMs: t1Duration,
              details: actionableError,
              output: { error: actionableError }
            });

            sendEvent("error", { message: actionableError, code: "VISION_EXTRACTION_FAILED" });
            closeStream();
            return;
          }
        }

        // STEP 2: Deterministic Clinical Safety Rules Engine (DDI, Allergies, Duplicate Salts, Ceilings, Precautions)
        const t2Start = Date.now();
        recordTrace({
          id: "step-2-safety",
          agentName: "Deterministic Clinical Safety Engine",
          toolName: "check_drug_interactions",
          status: "running",
          durationMs: 0,
          details: "Executing deterministic interaction, allergy cross-reactivity, salt duplication, dose ceiling & precaution rules..."
        });

        const [patientProfile, patientRecords] = await Promise.all([
          SehatDatabase.getPatientById(patientId),
          SehatDatabase.getRecords(patientId)
        ]);
        const recentLabs = patientRecords
          .filter((r) => r.documentType === "lab_report" && Array.isArray(r.biomarkers))
          .sort((a, b) => new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime())
          .slice(0, 2)
          .flatMap((r) => r.biomarkers || []);

        const extractedMedicines = extractedDoc.medicines || [];
        const newMedNames = extractedMedicines.map((m) => m.name);
        const prescriptionDiff = await AgentTools.compare_prescription_with_history(patientId, extractedMedicines);
        const safetyEvaluation = evaluateClinicalSafety({
          medicines: extractedMedicines,
          patient: patientProfile,
          recentLabs
        });
        const detectedInteractions = safetyEvaluation.interactions;
        extractedDoc.medicines = safetyEvaluation.normalizedMedicines;
        const t2Duration = Date.now() - t2Start;

        recordTrace({
          id: "step-2-safety",
          agentName: "Deterministic Clinical Safety Engine",
          toolName: "check_drug_interactions",
          status: "done",
          durationMs: t2Duration,
          details:
            detectedInteractions.length > 0
              ? `Deterministic engine triggered ${detectedInteractions.length} clinical rule(s) & ${safetyEvaluation.manualVerificationFlags.length} manual review flag(s); compared ${prescriptionDiff.length} item(s) against history.`
              : `Deterministic rules passed (${safetyEvaluation.manualVerificationFlags.length} manual verification flag(s)); compared ${prescriptionDiff.length} item(s) against history.`,
          output: {
            rulesTriggered: safetyEvaluation.findings.map((f) => f.ruleId),
            manualVerificationFlags: safetyEvaluation.manualVerificationFlags,
            interactionsFound: detectedInteractions,
            prescriptionDiff
          }
        });

        // STEP 3: Clinical Safety & Pharmacist Agent - Find Pakistani Generics
        const t3Start = Date.now();
        recordTrace({
          id: "step-3-generics",
          agentName: "Clinical Safety & Pharmacist Agent",
          toolName: "find_pakistani_generics",
          status: "running",
          durationMs: 0,
          details: "Matching multinational Pakistani brand names to DRAP bioequivalent local generics..."
        });

        const genericMatches = AgentTools.find_pakistani_generics(
          extractedDoc.medicines?.map((m) => ({ name: m.name, strength: m.strength })) || []
        );
        const t3Duration = Date.now() - t3Start;

        recordTrace({
          id: "step-3-generics",
          agentName: "Clinical Safety & Pharmacist Agent",
          toolName: "find_pakistani_generics",
          status: "done",
          durationMs: t3Duration,
          details: `Identified ${genericMatches.generics.length} DRAP approved generics. Potential monthly savings: PKR ${genericMatches.totalMonthlySavingsPKR}`,
          output: genericMatches
        });

        // STEP 4: Clinical Safety & Pharmacist Agent - Triage Red Flags
        const t4Start = Date.now();
        recordTrace({
          id: "step-4-redflags",
          agentName: "Clinical Safety & Pharmacist Agent",
          toolName: "triage_red_flags",
          status: "running",
          durationMs: 0,
          details: "Triaging emergency clinical warning signs and drafting smart questions for the doctor..."
        });

        const triage = AgentTools.triage_red_flags(
          extractedDoc.documentType || "prescription",
          newMedNames,
          extractedDoc.biomarkers,
          detectedInteractions
        );
        const t4Duration = Date.now() - t4Start;

        recordTrace({
          id: "step-4-redflags",
          agentName: "Clinical Safety & Pharmacist Agent",
          toolName: "triage_red_flags",
          status: "done",
          durationMs: t4Duration,
          details: `Evaluated clinical risk: ${triage.redFlags.length} urgent alert(s) generated + ${triage.doctorQuestions.en.length} doctor follow-up questions prepared.`,
          output: triage
        });

        // STEP 5: Care & Accessibility Agent - Save Medication Schedule
        const t5Start = Date.now();
        recordTrace({
          id: "step-5-schedule",
          agentName: "Care & Accessibility Agent",
          toolName: "save_medication_schedule",
          status: "running",
          durationMs: 0,
          details: "Persisting prescription doses into Subah, Dopehar, Shaam, and Raat Pakistani daily slots in DB..."
        });

        const savedDoses = await AgentTools.save_medication_schedule(patientId, extractedDoc.medicines);
        const t5Duration = Date.now() - t5Start;

        recordTrace({
          id: "step-5-schedule",
          agentName: "Care & Accessibility Agent",
          toolName: "save_medication_schedule",
          status: "done",
          durationMs: t5Duration,
          details: `Successfully scheduled ${savedDoses.length} daily dosage slots into patient database.`,
          output: { savedDosesCount: savedDoses.length }
        });

        // STEP 6: Care & Accessibility Agent - Generate Accessible Summary
        const t6Start = Date.now();
        recordTrace({
          id: "step-6-summary",
          agentName: "Care & Accessibility Agent",
          toolName: "generate_accessible_summary",
          status: "running",
          durationMs: 0,
          details: "Synthesizing accessible guidance in English, Roman Urdu, and Urdu script for audio readout..."
        });

        const finalSummary = await AgentTools.generate_accessible_summary(
          extractedDoc.summary || {
            en: "Prescription analysis completed.",
            roman_urdu: "Nuskhay ka tajzia mukammal ho gaya hai.",
            urdu: "طبی تجزیہ مکمل کر لیا گیا ہے۔"
          },
          detectedInteractions,
          genericMatches.generics.length,
          genericMatches.totalMonthlySavingsPKR
        );
        const t6Duration = Date.now() - t6Start;

        recordTrace({
          id: "step-6-summary",
          agentName: "Care & Accessibility Agent",
          toolName: "generate_accessible_summary",
          status: "done",
          durationMs: t6Duration,
          details: "Accessible multilingual summaries ready with 1-click TTS audio support.",
          output: { summaryLanguages: ["en", "roman_urdu", "urdu"] }
        });

        const totalDurationMs = Date.now() - pipelineStart;
        const cost = calculateGeminiCost(promptTokens, outputTokens);
        const telemetry = {
          modelUsed,
          promptTokens,
          outputTokens,
          totalTokens,
          estimatedCostUSD: cost.usd,
          estimatedCostPKR: cost.pkr,
          totalDurationMs,
          stepsCompleted: traces.filter((t) => t.status === "done").length,
          totalSteps: 6,
          ...(isCachedFallback ? { isCachedFallback: true, fallbackNotice } : {})
        };

        const enrichedMedicines = (extractedDoc.medicines || []).map((med) => {
          const flags = computeMedicineReviewFlags(med, detectedInteractions);
          return {
            ...med,
            confidenceLevel: flags.confidenceLevel,
            requiresPharmacistReview: flags.requiresPharmacistReview
          };
        });

        const enrichedBiomarkers = (extractedDoc.biomarkers || []).map((bio) => {
          const flags = computeBiomarkerReviewFlags(bio);
          return {
            ...bio,
            confidence: flags.confidence,
            confidenceLevel: flags.confidenceLevel,
            requiresPharmacistReview: flags.requiresPharmacistReview
          };
        });

        const validation = validateExtractedDocument({
          ...extractedDoc,
          medicines: enrichedMedicines,
          biomarkers: enrichedBiomarkers
        });
        const prescriptionVersion =
          extractedDoc.documentType === "prescription"
            ? await SehatDatabase.getNextPrescriptionVersion(patientId)
            : undefined;

        const hasUncertainConfidence = enrichedMedicines.some(
          (m) =>
            (m.confidence ?? 95) < 85 ||
            m.confidenceLevel === "low" ||
            m.needsManualVerification ||
            m.requiresPharmacistReview
        );
        const hasFlaggedBiomarkers = enrichedBiomarkers.some(
          (b) => b.requiresPharmacistReview || b.confidenceLevel === "low"
        );
        const needsVerification =
          hasUncertainConfidence ||
          hasFlaggedBiomarkers ||
          detectedInteractions.length > 0 ||
          safetyEvaluation.requiresPharmacistSignOff ||
          validation.status === "needs_review";

        const recordId = `rec-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const nowIso = new Date().toISOString();
        const isPrescription = (extractedDoc.documentType || "prescription") === "prescription";

        // Strict HITL Policy: AI-extracted prescriptions ALWAYS start as "pending_review" and are NEVER auto-approved.
        const initialStatus = isPrescription
          ? "pending_review"
          : needsVerification
            ? "pending_review"
            : "approved";

        const initialAuditEntry = isPrescription
          ? [
              {
                id: `audit-ai-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                recordId,
                patientId,
                actorRole: "system" as const,
                actorName: `AI Extraction (${modelUsed})`,
                action: "ai_extracted" as const,
                previousValue: "unprocessed",
                newValue: "pending_review",
                clinicalNote: needsVerification
                  ? "AI extraction completed with safety/verification flags; queued as Pending Review for pharmacist verification."
                  : "AI extraction completed; queued as Pending Review (prescriptions never auto-approve).",
                summary: `AI extracted prescription ${prescriptionVersion || ""} → Pending Review`,
                timestamp: nowIso,
              },
            ]
          : [];

        const finalRecord: DocumentAnalysisResult = {
          id: recordId,
          patientId,
          documentType: extractedDoc.documentType || "prescription",
          doctorOrLabInfo: extractedDoc.doctorOrLabInfo || {
            doctorName: "Attending Physician",
            clinicOrLabName: "Medical Center",
            specialty: "General Medicine",
            date: nowIso.split("T")[0]
          },
          medicines: enrichedMedicines,
          biomarkers: enrichedBiomarkers,
          interactions: detectedInteractions,
          generics: genericMatches.generics,
          redFlags: triage.redFlags,
          doctorQuestions: triage.doctorQuestions,
          summary: finalSummary,
          totalMonthlySavingsPKR: genericMatches.totalMonthlySavingsPKR,
          rawAnalysisTimestamp: nowIso,
          thumbnailBase64: imageBase64.substring(0, 1000),
          telemetry,
          prescriptionVersion,
          prescriptionDiff,
          validation,
          pharmacistReview: {
            status: initialStatus,
            ...(!isPrescription && initialStatus === "approved"
              ? { reviewedAt: nowIso, reviewedBy: "Auto-Verified (Normal Lab Markers)" }
              : {})
          },
          auditTrail: initialAuditEntry
        };

        if (streamClosed) {
          return;
        }

        await SehatDatabase.saveRecord(finalRecord);

        sendEvent("result", {
          record: finalRecord,
          traces,
          telemetry
        });

        closeStream();
      } catch (err: unknown) {
        console.error("Agent loop failure:", err);
        const errorMsg = err instanceof Error ? err.message : "Internal multi-agent orchestration error";
        sendEvent("error", { message: errorMsg, code: "ORCHESTRATION_ERROR" });
        closeStream();
      } finally {
        clearTimeout(deadlineTimer);
      }
    }
  });

  return new Response(customReadable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    }
  });
}
