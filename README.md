# 🩺 SehatScribe PK (صحت سکرائب)
> **DevFest Pakistan 2026 Buildathon Multi-Agent Clinical AI Platform**  
> *Theme: "Agents of Change" | Clinical Safety, Drug Versioning, & Multilingual Care for Pakistani Families*

---

## 🎯 Problem Statement (Pakistan)
In Pakistan, over 70% of handwritten doctor prescriptions are difficult for patients and elder caregivers to interpret accurately, leading to dangerous drug-drug interactions (e.g., Ibuprofen/Brufen alongside Aspirin/Loprin inducing severe gastrointestinal hemorrhage), missed allergies, and skipped doses. Meanwhile, brand-name medicines are costly while DRAP-approved Pakistani bioequivalent generics remain underutilized.

**SehatScribe PK** combines **Google Gemini Multimodal Vision**, deterministic clinical safety/validation engines, prescription versioning, and Urdu accessibility into a production-ready Next.js 16 application.

---

## 🏗️ Multi-Agent & Clinical Safety Architecture

```mermaid
flowchart TD
    User["Patient / Caregiver / Pharmacist"] --> Orchestrator["Gemini Multi-Key Orchestrator<br/>(gemini-2.5-flash -> 2.5-flash-lite -> 3.5-flash-lite)"]

    subgraph MultiAgentLoop["SSE Streaming Clinical Pipeline"]
        Orchestrator --> Agent1["1. Vision & Extraction Agent<br/>(extract_medical_document + JSON auto-retry)"]
        Agent1 --> Val["Deterministic Extraction Validation<br/>(src/lib/validation.ts)"]
        Val --> Agent2["2. Clinical Safety & Pharmacist Agent"]

        Agent2 --> ToolA["check_drug_interactions + Versioned Diff<br/>(Mechanism, Evidence Source, Clinical Action)"]
        Agent2 --> ToolB["find_pakistani_generics<br/>(DRAP bioequivalents & PKR savings)"]
        Agent2 --> ToolC["triage_red_flags<br/>(Emergency alerts & doctor questions)"]

        ToolA --> Agent3["3. Care & Accessibility Agent"]
        ToolB --> Agent3
        ToolC --> Agent3

        Agent3 --> ToolD["save_medication_schedule<br/>(Asia/Karachi daily Subah/Dopehar/Shaam/Raat rollover)"]
        Agent3 --> ToolE["generate_accessible_summary<br/>(English, Roman Urdu, اردو RTL)"]
    end

    Agent3 --> LiveUI["AI Transparency Panel, Confidence Dashboard & Clinical Report Export"]
    LiveUI --> TTS["1-Click 'Suniye / Listen' TTS Audio"]
    LiveUI --> Chat["Voice-to-Action Follow-Up Agent"]
```

---

## 🌟 Key Features & Hardening

1. **Resilient Multi-Key Gemini Routing (`src/lib/gemini.ts`)**:
   - Rotates automatically across `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, and `GEMINI_API_KEY_3`.
   - Auto-detects Standard Gemini API vs. Vertex AI Express endpoints and falls back cleanly across `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-3.5-flash-lite`, and `gemini-2.0-flash-lite`, with automatic JSON truncation recovery and honest sample fallback on quota exhaustion.
2. **Prescription Versioning, Safety & Quality Validation**:
   - Assigns sequential prescription versions (`v1`, `v2`, `v3`...) and diffs **Added**, **Removed / Stopped**, **Dosage Increased / Decreased**, **Frequency Changed**, and **Duplicate Therapy** items.
   - Outputs structured **Mechanism**, **Evidence Source** (BNF / WHO / DRAP), and **Recommended Clinical Action** on all safety and allergy alerts.
3. **Serverless-Ready Persistence (`src/lib/db.ts`)**:
   - Async storage adapter supporting **Upstash Redis REST** (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) for shared multi-instance state on Vercel, with automatic fallback to atomic local JSON (`./data/sehatscribe-db.json` or `/tmp` in containerized environments).
   - Resolves daily medication schedules using **Pakistan timezone (`Asia/Karachi`)** and auto-rolls over active doses each day so schedules never drop to `0/0` after midnight.
4. **Role-Protected Mutations, Validation & Rate Limiting**:
   - HMAC-signed HTTP-only role session cookie (`/api/auth/role`) supporting `caregiver` and `pharmacist` roles, CSRF origin validation, strict Zod schemas on `/api/db`, sliding-window IP rate limiting (`429` + `Retry-After`), and HTTP security headers (`next.config.ts`).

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

Start development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🐳 Docker / Google Cloud Run Deployment

`Dockerfile` sets `ENV DOCKER_BUILD=1` prior to `npm run build`, enabling Next.js `output: "standalone"` in `next.config.ts`. For local manual standalone builds, run with `DOCKER_BUILD=1 npm run build`.

```bash
gcloud run deploy sehat-scribe-pk \
  --source . \
  --platform managed \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY="your_api_key_here",SESSION_SECRET="your_session_secret"
```
