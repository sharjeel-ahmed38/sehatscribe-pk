"use client";

import React, { useState } from "react";
import {
  FileText,
  FlaskConical,
  Upload,
  Camera,
  AlertCircle,
  ArrowUpRight,
  ShieldAlert,
  Activity
} from "lucide-react";
import { createSamplePrescriptionCanvas, createSampleLabReportCanvas } from "@/lib/sampleCanvases";
import { useAccessibility } from "@/lib/accessibilityContext";

interface DemoUploadBarProps {
  onImageSelected: (
    base64: string,
    mimeType: string,
    label: string,
    sampleHint?: "sample_1_rx" | "sample_2_lab"
  ) => void;
  isAnalyzing: boolean;
}

const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024;
const TARGET_COMPRESS_THRESHOLD_BYTES = 3.5 * 1024 * 1024;
const MAX_DIMENSION_PX = 1600;

async function compressImageIfNeeded(
  file: File
): Promise<{ dataUrl: string; mimeType: string; compressed: boolean }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });

  if (file.size <= TARGET_COMPRESS_THRESHOLD_BYTES) {
    return { dataUrl: rawDataUrl, mimeType: file.type, compressed: false };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > MAX_DIMENSION_PX || height > MAX_DIMENSION_PX) {
        const scale = MAX_DIMENSION_PX / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, mimeType: file.type, compressed: false });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.84);
      resolve({ dataUrl: compressedDataUrl, mimeType: "image/jpeg", compressed: true });
    };
    img.onerror = () =>
      reject(new Error("Selected image file could not be decoded. Please try a standard PNG or JPEG photo."));
    img.src = rawDataUrl;
  });
}

export const DemoUploadBar: React.FC<DemoUploadBarProps> = ({ onImageSelected, isAnalyzing }) => {
  const { activePatient } = useAccessibility();
  const [selectedCase, setSelectedCase] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const patientShortName = activePatient?.name?.split(" (")[0].trim() || "Patient";

  const loadSample1 = async () => {
    setUploadError(null);
    setLoadingSample(true);
    setSelectedCase("prescription");
    try {
      const base64 = await createSamplePrescriptionCanvas();
      onImageSelected(
        base64,
        "image/png",
        "Sample 1: Handwritten Prescription (Dr. Kamran — Augmentin, Risek, Brufen)",
        "sample_1_rx"
      );
    } finally {
      setLoadingSample(false);
    }
  };

  const loadSample2 = async () => {
    setUploadError(null);
    setLoadingSample(true);
    setSelectedCase("lab_report");
    try {
      const base64 = await createSampleLabReportCanvas();
      onImageSelected(
        base64,
        "image/png",
        "Sample 2: Chughtai Lab Report (HbA1c 8.6% Critical, Hemoglobin 9.6 g/dL Low)",
        "sample_2_lab"
      );
    } finally {
      setLoadingSample(false);
    }
  };

  const processFile = async (file: File) => {
    setUploadError(null);
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setUploadError(
        `Unsupported file format (${file.type || "unknown"}). Please upload a standard PNG, JPEG, or WEBP medical image.`
      );
      return;
    }

    if (file.size > MAX_RAW_FILE_BYTES) {
      setUploadError("File exceeds 20MB maximum size. Please choose a smaller prescription or lab photo.");
      return;
    }

    setLoadingSample(true);
    try {
      const { dataUrl, mimeType, compressed } = await compressImageIfNeeded(file);
      setSelectedCase("custom");
      onImageSelected(
        dataUrl,
        mimeType,
        `Uploaded File: ${file.name}${compressed ? " (Auto-compressed)" : ""}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to process image file.";
      setUploadError(msg);
    } finally {
      setLoadingSample(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing || loadingSample) return;
    const file = e.dataTransfer.files?.[0];
    if (file) await processFile(file);
  };

  return (
    <section className="bg-white dark:bg-[#111827] rounded-2xl p-6 sm:p-7 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tracking-tight">
            Scan Prescription or Lab Report
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload a document or run a 1-click clinical test cross-checked against {patientShortName}&apos;s profile.
          </p>
        </div>
        <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 text-[11px] font-semibold border border-teal-200 dark:border-teal-800/80">
          Multimodal Safety Check
        </span>
      </div>

      {/* Breathing 12-Col Grid: Calm Dashed Upload Medical Card + 2 Sample Test Prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Primary Dashed Upload Medical Card */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-6 rounded-2xl p-5 border-2 border-dashed transition-all flex flex-col justify-between gap-4 ${
            isDragging
              ? "border-[#0D9488] bg-teal-50/50 dark:bg-teal-950/30"
              : "border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B1120]/70 hover:border-[#0D9488]/80 dark:hover:border-teal-600"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-[#0D9488] dark:text-teal-400 shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                Upload Medical Image
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Drag &amp; drop a prescription or lab report photo (PNG, JPEG, WEBP). Large photos resize automatically.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#0D9488] hover:bg-teal-700 text-white cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose File</span>
              <input
                type="file"
                accept="image/png, image/jpeg, image/webp"
                onChange={handleFileUpload}
                disabled={isAnalyzing || loadingSample}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer transition-colors">
              <Camera className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
              <span>Camera</span>
              <input
                type="file"
                accept="image/png, image/jpeg, image/webp"
                capture="environment"
                onChange={handleFileUpload}
                disabled={isAnalyzing || loadingSample}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Sample 1: Handwritten Rx */}
        <button
          type="button"
          disabled={isAnalyzing || loadingSample}
          onClick={loadSample1}
          className={`lg:col-span-3 text-start rounded-2xl p-5 border transition-all flex flex-col justify-between gap-3 group disabled:opacity-50 ${
            selectedCase === "prescription"
              ? "bg-teal-50/60 dark:bg-teal-950/35 border-[#0D9488] ring-1 ring-[#0D9488]"
              : "bg-white dark:bg-[#0B1120]/50 border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0D9488]/70 dark:hover:border-teal-700"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-[#0D9488] dark:text-teal-400">
              <FileText className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/70">
              <ShieldAlert className="w-3 h-3" />
              Interaction Test
            </span>
          </div>

          <div className="w-full">
            <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm flex items-center justify-between gap-1">
              <span>Sample 1: Handwritten Rx</span>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#0D9488] dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Dr. Kamran • Augmentin, Risek &amp; Brufen (tests Loprin conflict).
            </p>
          </div>
        </button>

        {/* Sample 2: Lab Report */}
        <button
          type="button"
          disabled={isAnalyzing || loadingSample}
          onClick={loadSample2}
          className={`lg:col-span-3 text-start rounded-2xl p-5 border transition-all flex flex-col justify-between gap-3 group disabled:opacity-50 ${
            selectedCase === "lab_report"
              ? "bg-teal-50/60 dark:bg-teal-950/35 border-[#0D9488] ring-1 ring-[#0D9488]"
              : "bg-white dark:bg-[#0B1120]/50 border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0D9488]/70 dark:hover:border-teal-700"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-sky-600 dark:text-sky-400">
              <FlaskConical className="w-4 h-4" />
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/70">
              <Activity className="w-3 h-3" />
              Abnormal HbA1c
            </span>
          </div>

          <div className="w-full">
            <h3 className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm flex items-center justify-between gap-1">
              <span>Sample 2: Chughtai Lab</span>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#0D9488] dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              HbA1c 8.6%, FBS 192 mg/dL &amp; Hemoglobin 9.6 g/dL triage.
            </p>
          </div>
        </button>
      </div>

      {uploadError && (
        <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/70 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{uploadError}</span>
        </div>
      )}
    </section>
  );
};
