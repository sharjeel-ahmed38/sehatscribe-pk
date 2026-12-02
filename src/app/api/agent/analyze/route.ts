import { NextRequest } from "next/server";
import { AgentTools } from "@/lib/agentTools";
import { SehatDatabase } from "@/lib/db";
import { calculateGeminiCost, formatActionableGeminiError } from "@/lib/gemini";
import { DocumentAnalysisResult, AgentStepTrace } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  const customReadable = new ReadableStream({
    async start(controller) {
      function sendEvent(type: "trace" | "result" | "error", data: unknown) {
        controller.enqueue(encoder.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`));
      }

      try {
        const pipelineStart = Date.now();
        const body = await req.json();
        const { imageBase64, mimeType = "image/png", patientId = "patient-ammi-salma" } = body;

        if (!imageBase64 || typeof imageBase64 !== "string") {
          sendEvent("error", { message: "No image payload provided. Please select or upload a PNG/JPEG/WEBP medical image." });
          controller.close();
          return;
        }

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
            details: `Extracted ${extractedDoc.documentType === "prescription" ? `${extractedDoc.medicines?.length || 0} medicines` : `${extractedDoc.biomarkers?.length || 0} biomarkers`} via ${modelUsed}.`,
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

          sendEvent("error", { message: actionableError });
          controller.close();
          return;
        }

        // STEP 2: Clinical Safety & Pharmacist Agent - Tool 2: Check Drug Interactions
        const t2Start = Date.now();
        recordTrace({
          id: "step-2-safety",
          agentName: "Clinical Safety & Pharmacist Agent",
          toolName: "check_drug_interactions",
          status: "running",
          durationMs: 0,
          details: "Cross-referencing newly extracted drugs against patient's active DB medications..."
        });

        const newMedNames = extractedDoc.medicines?.map((m) => m.name) || [];
        const detectedInteractions = AgentTools.check_drug_interactions(newMedNames, patientId);
        const t2Duration = Date.now() - t2Start;

        recordTrace({
          id: "step-2-safety",
          agentName: "Clinical Safety & Pharmacist Agent",
          toolName: "check_drug_interactions",
          status: "done",
          durationMs: t2Duration,
          details: detectedInteractions.length > 0
            ? `Flagged ${detectedInteractions.length} clinical interaction(s) including ${detectedInteractions[0].severity} risk!`
            : "No severe cross-prescription interactions detected.",
          output: { interactionsFound: detectedInteractions }
        });

        // STEP 3: Clinical Safety & Pharmacist Agent - Tool 3: Find Pakistani Generics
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

        // STEP 4: Clinical Safety & Pharmacist Agent - Tool 4: Triage Red Flags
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

        // STEP 5: Care & Accessibility Agent - Tool 5: Save Medication Schedule
        const t5Start = Date.now();
        recordTrace({
          id: "step-5-schedule",
          agentName: "Care & Accessibility Agent",
          toolName: "save_medication_schedule",
          status: "running",
          durationMs: 0,
          details: "Persisting prescription doses into Subah, Dopehar, Shaam, and Raat Pakistani daily slots in DB..."
        });

        const savedDoses = AgentTools.save_medication_schedule(patientId, extractedDoc.medicines);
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

        // STEP 6: Care & Accessibility Agent - Tool 6: Generate Accessible Summary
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
          totalSteps: 6
        };

        const finalRecord: DocumentAnalysisResult = {
          id: `rec-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          patientId,
          documentType: extractedDoc.documentType || "prescription",
          doctorOrLabInfo: extractedDoc.doctorOrLabInfo || {
            doctorName: "Attending Physician",
            clinicOrLabName: "Medical Center",
            specialty: "General Medicine",
            date: new Date().toISOString().split("T")[0]
          },
          medicines: extractedDoc.medicines || [],
          biomarkers: extractedDoc.biomarkers || [],
          interactions: detectedInteractions,
          generics: genericMatches.generics,
          redFlags: triage.redFlags,
          doctorQuestions: triage.doctorQuestions,
          summary: finalSummary,
          totalMonthlySavingsPKR: genericMatches.totalMonthlySavingsPKR,
          rawAnalysisTimestamp: new Date().toISOString(),
          thumbnailBase64: imageBase64.substring(0, 1000),
          telemetry
        };

        SehatDatabase.saveRecord(finalRecord);

        sendEvent("result", {
          record: finalRecord,
          traces,
          telemetry
        });

        controller.close();
      } catch (err: unknown) {
        console.error("Agent loop failure:", err);
        const errorMsg = err instanceof Error ? err.message : "Internal multi-agent orchestration error";
        sendEvent("error", { message: errorMsg });
        controller.close();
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
