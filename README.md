# 🩺 SehatScribe PK (صحت سکرائب)
> **SehatScribe PK — AI-Assisted Clinical Decision-Support & Medication Safety Platform**  
> *Hybrid AI + Deterministic Drug Safety Rules, 3-State Pharmacist Verification, Longitudinal Versioning, & Bilingual Urdu RTL Accessibility*

---

## 🎯 Problem Focus (Pakistan Clinical Care)
Handwritten prescriptions and complex laboratory reports remain difficult for many patients and family caregivers to interpret reliably—increasing risks of missed drug-drug interactions (e.g., NSAIDs alongside cardioprotective Aspirin or Warfarin, CYP2C19 Clopidogrel+Omeprazole attenuation), documented drug allergies, duplicate active salts sold under multiple Pakistani brand names, and unaddressed lab trends. Meanwhile, DRAP-registered Pakistani bioequivalent generics are frequently overlooked in favor of costlier reference brands.

**SehatScribe PK** addresses this with an open-source, clinician-in-the-loop architecture pairing **Google Gemini Multimodal Vision** (strictly scoped to OCR, structured field parsing, and plain multilingual explanations) with a **deterministic server-side Clinical Safety Rules Engine**.

---

## 🏗️ Hybrid AI + Deterministic Architecture

```mermaid
flowchart TD
    User["Patient / Caregiver / Pharmacist"] --> Orchestrator["Gemini Multi-Key Vision Parser<br/>(gemini-2.5-flash -> 2.5-flash-lite -> 3.5-flash-lite)"]

    subgraph ClinicalPipeline["SSE Streaming Safety & Care Pipeline"]
        Orchestrator --> Extract["1. Structured OCR & Missing-Field Parsing<br/>(Generic Salt, Strength, Dosage, Frequency, Confidence %)"]
        Extract --> Val["2. Extraction Validation Engine<br/>(src/lib/validation.ts)"]
        Val --> Safety["3. Deterministic Safety Rules Engine<br/>(src/lib/safetyEngine.ts + pakMedicineDb.ts)"]

        Safety --> RuleA["DDI, Allergy Cross-Reactivity & Duplicate Salt Rules"]
        Safety --> RuleB["Daily Dose Ceilings & Pregnancy/Renal/Age Precautions"]
        Safety --> RuleC["Longitudinal Prescription Version Diff (v1 -> v2)"]
        Safety --> RuleD["DRAP Generic Equivalents & Cross-Visit Lab Trends"]

        RuleA --> Queue["4. 3-State Pharmacist Verification Queue<br/>(Pending Review -> Approved / Needs Clarification)"]
        RuleB --> Queue
        RuleC --> Care["5. Daily Schedule & Voice-to-Action Assistant<br/>(Asia/Karachi Subah/Dopehar/Shaam/Raat + Urdu RTL)"]
    end

    Queue --> Audit["Immutable Clinical Audit Trail + Printable/CSV Export"]
```

---

## 🌟 Core Capabilities

1. **Hybrid AI + Deterministic Safety Rules Engine (`src/lib/safetyEngine.ts` & `src/lib/pakMedicineDb.ts`)**:
   - Gemini Vision performs multimodal OCR, missing-field detection, and multilingual explanations only—never autonomous diagnosis or autonomous prescription edits.
   - Server-side TypeScript clinical rules deterministically evaluate major drug-drug interactions (`Warfarin + Aspirin/NSAID`, `NSAID + Aspirin`, `Clopidogrel + Omeprazole`, `ACE-Inhibitor + K-Sparing Diuretic`), allergy cross-reactivity (`Penicillin`, `Sulfa`, `NSAID/Salicylate`), duplicate active salts across local Pakistani brands (e.g., `Panadol` + `Calpol`), 24-hour dosage ceilings (`Paracetamol > 4,000mg/day`), pregnancy/renal/hepatic/age precautions, and `Needs Manual Verification` flagging for low-confidence (`<85%`) handwriting.
2. **3-State Pharmacist Verification Workflow & Audit Trail (`src/components/PharmacistQueueView.tsx`)**:
   - AI-extracted prescriptions always start as `Pending Review` (never auto-approved).
   - Authenticated pharmacist demo sessions can edit extracted medicines, re-run deterministic safety checks, transition records to `Approved` or `Needs Clarification` (with required doctor clarification notes), and log every transition in an immutable audit trail.
3. **Side-by-Side Prescription Version Comparison (`src/components/PrescriptionDiffView.tsx`)**:
   - Tracks `v1`, `v2`, `v3`... prescription versions per patient, highlighting **Added**, **Discontinued**, **Dosage / Frequency Changed**, **Brand Switched (Same Salt)**, and **Cross-Visit Lab Context**.
4. **Expanded Lab Analyzer, Recharts Trends & Clinical Analytics (`src/components/LabTrendsCard.tsx` & `src/components/AnalyticsView.tsx`)**:
   - Captures structured panels (`CBC`, `HbA1c`, `FBS/RBS`, `Lipid Profile`, `LFT`, `RFT`, `Thyroid`, `Vitamin D`, `Vitamin B12`, `Electrolytes`) preserving printed lab-specific reference ranges and visualizing multi-visit trajectories alongside a Clinical Analytics dashboard and CSV dataset export.
5. **Complete Patient Profiles & Bilingual Urdu RTL Accessibility (`src/components/PatientsView.tsx` & `src/lib/i18n.ts`)**:
   - Full patient management (live search, registration with duplicate warnings, conditions, allergies, pregnancy/renal/hepatic flags, emergency contacts, and timeline) paired with English, Roman Urdu, and full RTL Urdu (`اردو`), High-Contrast, Elderly Large Text, and TTS audio readouts.
6. **Automated Test Suite (`src/lib/__tests__/safetyEngine.test.ts`)**:
   - Deterministic Vitest unit suite (`npm test`) covering clean passes, allergy conflicts, duplicate salts, daily dose ceilings, drug interactions, pregnancy/renal triggers, and manual verification flags.

---

## 🚀 Local Setup

### Prerequisites
- Node.js 20+
- One or more Google Gemini API keys from [Google AI Studio](https://aistudio.google.com/)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment & Run
Copy `.env.example` to `.env.local` and configure your keys:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_API_KEY_2=optional_backup_key
GEMINI_API_KEY_3=optional_third_key
SESSION_SECRET=replace_with_a_long_random_secret
# Optional for Vercel production shared state:
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
DOCKER_BUILD=0
PORT=3000
```

Run tests, typecheck, and dev server:
```bash
npm test
npx tsc --noEmit
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🐳 Docker / Cloud Run Deployment

`Dockerfile` sets `ENV DOCKER_BUILD=1` prior to `npm run build`, enabling Next.js `output: "standalone"` in `next.config.ts`. For local manual standalone builds, run `DOCKER_BUILD=1 npm run build`.

```bash
gcloud run deploy sehat-scribe-pk \
  --source . \
  --platform managed \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY="your_api_key_here",SESSION_SECRET="your_session_secret"
```
