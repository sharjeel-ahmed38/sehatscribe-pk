"use client";

import React, { useState } from "react";
import {
  Sparkles,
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
  const [selectedCase, setSelectedCase] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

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
    <section className="bg-white dark:bg-slate-900/90 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200 text-[11px] font-bold uppercase tracking-wider border border-teal-200 dark:border-teal-800/70">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            1-Click Clinical Sandbox &amp; Upload
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-50 mt-1.5 tracking-tight">
            Analyze a Prescription or Lab Report
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          Auto-cross-checked against Ammi&apos;s active DB profile (Glucophage + Loprin)
        </p>
      </div>

      {/* 12-Col Grid: 2 Rich Sample Preview Cards + Dashed Dropzone */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Sample 1 Preview Card */}
        <button
          type="button"
          disabled={isAnalyzing || loadingSample}
          onClick={loadSample1}
          className={`md:col-span-4 text-start rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 group disabled:opacity-50 ${
            selectedCase === "prescription"
              ? "bg-teal-50/70 dark:bg-teal-950/50 border-teal-500 shadow-sm ring-2 ring-teal-500/20"
              : "bg-slate-50/60 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800/80 hover:border-teal-300 dark:hover:border-teal-700 hover:shadow-md hover:-translate-y-0.5"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-teal-700 dark:text-teal-400 shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800/70">
              <ShieldAlert className="w-3 h-3" />
              Drug Interaction Test
            </span>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm flex items-center justify-between gap-1">
              <span>Sample 1: Handwritten Rx</span>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors shrink-0" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Dr. Kamran • Augmentin 625mg, Risek 40mg &amp; Brufen 400mg (Loprin conflict)
            </p>
          </div>
        </button>

        {/* Sample 2 Preview Card */}
        <button
          type="button"
          disabled={isAnalyzing || loadingSample}
          onClick={loadSample2}
          className={`md:col-span-4 text-start rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 group disabled:opacity-50 ${
            selectedCase === "lab_report"
              ? "bg-sky-50/70 dark:bg-sky-950/50 border-sky-500 shadow-sm ring-2 ring-sky-500/20"
              : "bg-slate-50/60 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800/80 hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-md hover:-translate-y-0.5"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-sky-700 dark:text-sky-400 shadow-xs">
              <FlaskConical className="w-5 h-5" />
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70">
              <Activity className="w-3 h-3" />
              Abnormal HbA1c
            </span>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm flex items-center justify-between gap-1">
              <span>Sample 2: Chughtai Lab</span>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors shrink-0" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Biochemistry &amp; CBC • HbA1c 8.6%, FBS 192 mg/dL &amp; Hemoglobin 9.6 g/dL
            </p>
          </div>
        </button>

        {/* Modern Dashed Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`md:col-span-4 rounded-2xl p-4 border-2 border-dashed transition-all flex flex-col justify-between gap-3 ${
            isDragging
              ? "border-teal-600 bg-teal-50/70 dark:bg-teal-950/50"
              : "border-slate-300/90 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-950/50 hover:border-teal-500/70 dark:hover:border-teal-600 hover:bg-teal-50/30 dark:hover:bg-teal-950/30"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-xs shrink-0">
              <Upload className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 dark:text-slate-50 text-sm">Upload Rx or Lab Photo</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Drop PNG, JPEG, or WEBP (auto-resized &gt;3.5MB)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white cursor-pointer shadow-xs transition-all">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose Image</span>
              <input
                type="file"
                accept="image/png, image/jpeg, image/webp"
                onChange={handleFileUpload}
                disabled={isAnalyzing || loadingSample}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 cursor-pointer transition-colors">
              <Camera className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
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
      </div>

      {uploadError && (
        <div className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}
    </section>
  );
};
