import fs from "fs";
import os from "os";
import path from "path";
import {
  AppDatabase,
  PatientProfile,
  DocumentAnalysisResult,
  MedicationScheduleItem,
  ChatMessage,
  ClinicalAuditLogEntry,
} from "./types";

const KARACHI_TIMEZONE = "Asia/Karachi";

/**
 * Resolves YYYY-MM-DD in Pakistan Standard Time (Asia/Karachi) rather than UTC.
 */
export function getKarachiDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: KARACHI_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getTmpDbPath(): string {
  const tmpBase = fs.existsSync("/tmp") ? "/tmp" : os.tmpdir();
  return path.join(tmpBase, "sehatscribe-db.json");
}

function getDbFilePath(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.K_SERVICE) {
    return getTmpDbPath();
  }

  const localDir = path.join(process.cwd(), "data");
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    fs.accessSync(localDir, fs.constants.W_OK);
    return path.join(localDir, "sehatscribe-db.json");
  } catch {
    return getTmpDbPath();
  }
}

export interface DbStorageAdapter {
  readonly kind: "upstash" | "file";
  read(): Promise<AppDatabase | null>;
  write(db: AppDatabase): Promise<void>;
}

const UPSTASH_DB_KEY = "sehatscribe:pk:db:v1";
const UPSTASH_TIMEOUT_MS = 5000;

class UpstashRedisStorageAdapter implements DbStorageAdapter {
  readonly kind = "upstash" as const;
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(baseUrl: string, token: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.token = token;
  }

  async read(): Promise<AppDatabase | null> {
    const res = await fetch(`${this.baseUrl}/get/${encodeURIComponent(UPSTASH_DB_KEY)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`Upstash REST read failed with HTTP ${res.status}`);
    }

    const payload = (await res.json()) as { result?: string | null };
    if (!payload?.result || typeof payload.result !== "string") {
      return null;
    }

    return JSON.parse(payload.result) as AppDatabase;
  }

  async write(db: AppDatabase): Promise<void> {
    const res = await fetch(`${this.baseUrl}/set/${encodeURIComponent(UPSTASH_DB_KEY)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(db),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`Upstash REST write failed with HTTP ${res.status}`);
    }
  }
}

let inMemoryFallbackDb: AppDatabase | null = null;
let fileWriteQueue: Promise<void> = Promise.resolve();

class FileStorageAdapter implements DbStorageAdapter {
  readonly kind = "file" as const;

  async read(): Promise<AppDatabase | null> {
    const filePath = getDbFilePath();
    if (!fs.existsSync(filePath)) {
      return inMemoryFallbackDb;
    }
    const raw = await fs.promises.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as AppDatabase;
    inMemoryFallbackDb = parsed;
    return parsed;
  }

  async write(db: AppDatabase): Promise<void> {
    inMemoryFallbackDb = db;
    const serialized = JSON.stringify(db, null, 2);
    const primaryPath = getDbFilePath();
    const targets = primaryPath === getTmpDbPath() ? [primaryPath] : [primaryPath, getTmpDbPath()];

    fileWriteQueue = fileWriteQueue
      .catch(() => {
        // Keep queue alive if an earlier write errored
      })
      .then(async () => {
        for (const filePath of targets) {
          try {
            const dir = path.dirname(filePath);
            if (!fs.existsSync(dir)) {
              await fs.promises.mkdir(dir, { recursive: true });
            }
            const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
            await fs.promises.writeFile(tmpFile, serialized, "utf-8");
            try {
              await fs.promises.rename(tmpFile, filePath);
            } catch {
              await fs.promises.writeFile(filePath, serialized, "utf-8");
              if (fs.existsSync(tmpFile)) {
                await fs.promises.unlink(tmpFile);
              }
            }
            return;
          } catch (err) {
            console.warn(`DB write fallback from ${filePath}:`, err);
          }
        }
      });

    await fileWriteQueue;
  }
}

function getStorageAdapter(): DbStorageAdapter {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    return new UpstashRedisStorageAdapter(upstashUrl, upstashToken);
  }

  return new FileStorageAdapter();
}

const DEFAULT_PATIENT_SALMA: PatientProfile = {
  id: "patient-ammi-salma",
  name: "Ammi (Salma Bibi)",
  relationship: "Mother",
  age: 64,
  gender: "female",
  allergies: ["Sulfa Drugs", "Penicillin sensitivity (mild)"],
  chronicConditions: ["Type 2 Diabetes Mellitus", "Hypertension", "Mild Osteoarthritis"],
  pregnancyStatus: "none",
  isPregnant: false,
  renalImpairment: false,
  hepaticImpairment: false,
  emergencyContact: {
    name: "Bilal Ahmed",
    phone: "+92-300-5550142",
    relationship: "Son (Primary Caregiver)",
  },
  activeMedications: [
    {
      id: "med-glucophage-500",
      name: "Glucophage (Metformin)",
      dosage: "500mg",
      frequency: "Twice daily (BD)",
      timing: "after_food",
      slots: ["subah", "raat"],
      prescribedBy: "Dr. Tariq (Diabetologist)",
      prescribedDate: "2026-01-15",
      notes: "Take immediately after breakfast and dinner for blood sugar control",
    },
    {
      id: "med-loprin-75",
      name: "Loprin (Aspirin)",
      dosage: "75mg",
      frequency: "Once daily (OD)",
      timing: "after_food",
      slots: ["dopehar"],
      prescribedBy: "Dr. Farooq (Cardiologist)",
      prescribedDate: "2026-02-10",
      notes: "Cardioprotective low-dose aspirin. Caution: NSAIDs cause stomach bleeding risk!",
    },
  ],
  createdAt: "2026-01-15T10:00:00.000Z",
};

const DEFAULT_PATIENT_AYESHA: PatientProfile = {
  id: "patient-ayesha-pregnant",
  name: "Ayesha Tariq",
  relationship: "Daughter-in-law",
  age: 28,
  gender: "female",
  allergies: ["NSAID sensitivity (stomach ulcer risk)"],
  chronicConditions: ["Pregnancy (2nd Trimester - 22 Weeks)", "Iron Deficiency Anemia", "Vitamin D Deficiency"],
  pregnancyStatus: "pregnant",
  isPregnant: true,
  renalImpairment: false,
  hepaticImpairment: false,
  emergencyContact: {
    name: "Tariq Mahmood",
    phone: "+92-321-5550198",
    relationship: "Husband",
  },
  activeMedications: [
    {
      id: "med-fefol-vit",
      name: "Fefol Vit (Iron + Folic Acid)",
      dosage: "150mg/0.5mg",
      frequency: "Once daily (OD)",
      timing: "after_food",
      slots: ["dopehar"],
      prescribedBy: "Dr. Sadia Mirza (OB-GYN)",
      prescribedDate: "2026-02-05",
      notes: "Take after lunch with citrus/water; avoid taking with tea or calcium.",
    },
    {
      id: "med-calcee-d",
      name: "Calcee-D (Calcium + Vitamin D)",
      dosage: "500mg/400IU",
      frequency: "Once daily (OD)",
      timing: "after_food",
      slots: ["raat"],
      prescribedBy: "Dr. Sadia Mirza (OB-GYN)",
      prescribedDate: "2026-02-05",
      notes: "Pregnancy bone & fetal development supplementation.",
    },
  ],
  createdAt: "2026-01-20T09:00:00.000Z",
};

const DEFAULT_PATIENT_HAMZA: PatientProfile = {
  id: "patient-hamza-peds",
  name: "Hamza Ali",
  relationship: "Grandson (Pediatric)",
  age: 9,
  gender: "male",
  allergies: ["Aspirin / Salicylate sensitivity"],
  chronicConditions: ["Mild Intermittent Childhood Asthma", "Acute Tonsillitis"],
  pregnancyStatus: "not_applicable",
  isPregnant: false,
  renalImpairment: false,
  hepaticImpairment: false,
  emergencyContact: {
    name: "Mrs. Saima Ali",
    phone: "+92-333-5550284",
    relationship: "Mother",
  },
  activeMedications: [
    {
      id: "med-ventolin-prn",
      name: "Ventolin Inhaler (Salbutamol)",
      dosage: "100mcg (2 puffs PRN)",
      frequency: "As needed for wheeze",
      timing: "anytime",
      slots: ["subah"],
      prescribedBy: "Dr. Noman Qureshi (Pediatrician)",
      prescribedDate: "2026-02-14",
      notes: "Pediatric rescue inhaler with spacer. Avoid Aspirin/Disprin under age 16.",
    },
  ],
  createdAt: "2026-02-14T11:30:00.000Z",
};

const DEFAULT_RECORD_PAST: DocumentAnalysisResult = {
  id: "rec-initial-lab-ammi",
  patientId: "patient-ammi-salma",
  documentType: "lab_report",
  doctorOrLabInfo: {
    clinicOrLabName: "Chughtai Lab - Clifton Karachi Branch",
    doctorName: "Referred by Dr. Tariq",
    specialty: "Clinical Pathology",
    date: "2026-02-01",
    city: "Karachi",
  },
  biomarkers: [
    {
      name: "Fasting Blood Sugar (FBS)",
      value: 148,
      unit: "mg/dL",
      normalMin: 70,
      normalMax: 100,
      status: "High",
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Elevated fasting blood sugar indicating diabetic glycemic fluctuation.",
        roman_urdu: "Khali pait sugar 148 mg/dL hai jo normal (100) se zyada hai.",
        urdu: "خالی پیٹ بلڈ شوگر 148 ہے جو نارمل حد (100) سے زیادہ ہے۔",
      },
    },
    {
      name: "HbA1c (Glycated Hemoglobin)",
      value: 7.9,
      unit: "%",
      normalMin: 4.0,
      normalMax: 5.7,
      status: "High",
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: true,
      interpretation: {
        en: "Suboptimal 3-month glycemic control. Recommended target is below 7.0%.",
        roman_urdu: "Pichlay 3 mahinon ki sugar ka ausat 7.9% hai. Doctor se rabta karein.",
        urdu: "پچھلے تین مہینوں کی اوسط شوگر 7.9 فیصد ہے جو ذیابیطس کنٹرول بہتر کرنے کی متقاضی ہے۔",
      },
    },
    {
      name: "Serum Creatinine",
      value: 0.9,
      unit: "mg/dL",
      normalMin: 0.6,
      normalMax: 1.2,
      status: "Normal",
      confidence: 97,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      interpretation: {
        en: "Normal kidney function marker.",
        roman_urdu: "Gurdon ki karkardagi bilkul theek aur normal hai.",
        urdu: "گردوں کا افعال (کریٹینین) بالکل درست اور معمول کے مطابق ہے۔",
      },
    },
  ],
  redFlags: [
    {
      level: "WARNING",
      title: {
        en: "Uncontrolled Blood Sugar Levels",
        roman_urdu: "Khoon Mein Sugar Ka Zyada Hona",
        urdu: "خون میں شوگر کی غیر متوازن سطح",
      },
      details: {
        en: "HbA1c 7.9% shows prolonged hyperglycemia despite daily Glucophage.",
        roman_urdu: "HbA1c 7.9% hai, doctor Glucophage ki dose barha ya tabdeel kar sakte hain.",
        urdu: "ایچ بی اے ون سی 7.9 فیصد بتاتا ہے کہ شوگر کی دوا میں ممکنہ ردوبدل درکار ہو سکتا ہے۔",
      },
      actionRequired: {
        en: "Share this lab report with Dr. Tariq during next follow-up.",
        roman_urdu: "Apne maahir-e-amraaz-e-ziyabetes se naye mashwaray ke liye milien.",
        urdu: "اپنے معالج سے جلد رجوع فرمائیں۔",
      },
    },
  ],
  doctorQuestions: {
    en: [
      "Should we adjust Glucophage dosage to reach an HbA1c below 7%?",
      "Is an eye or diabetic foot exam due this quarter?",
      "Are there dietary carbs we should further curtail?",
    ],
    roman_urdu: [
      "Kya sugar behtar karne ke liye Glucophage ki miqdar badalni chahiye?",
      "Kya aankhon aur paon ka muaina karwana zaroori hai?",
      "Khanay peenay mein mazeed kya parhez karna chahiye?",
    ],
    urdu: [
      "کیا شوگر 7 فیصد سے کم لانے کے لیے دوا کی مقدار بڑھانی ہوگی؟",
      "کیا ذیابیطس کے باعث آنکھوں اور پاؤں کا معائنہ درکار ہے؟",
      "غذا میں کون سی مزید احتیاطی تدابیر اختیار کی جائیں؟",
    ],
  },
  summary: {
    en: "Ammi's previous Chughtai lab report shows kidneys are healthy, but blood sugar (HbA1c 7.9%) requires ongoing dietary discipline and doctor check-in.",
    roman_urdu: "Ammi ki pichli Chughtai report ke mutabiq gurday theek hain magar sugar 7.9% hai jis par nazar rakhna zaroori hai.",
    urdu: "امی کی سابقہ چغتائی لیب رپورٹ کے مطابق گردے نارمل ہیں تاہم تین ماہ کی شوگر 7.9 فیصد ہے جس پر پرہیز اور ڈاکٹر سے مشاورت ضروری ہے۔",
  },
  rawAnalysisTimestamp: "2026-02-01T11:30:00.000Z",
};

const DEFAULT_RECORD_RX_V1: DocumentAnalysisResult = {
  id: "rec-seed-rx-v1",
  patientId: "patient-ammi-salma",
  documentType: "prescription",
  prescriptionVersion: "v1",
  doctorOrLabInfo: {
    clinicOrLabName: "Jinnah Medical OPD — Karachi",
    doctorName: "Dr. Tariq Mehmood",
    specialty: "Internal Medicine",
    date: "2026-01-18",
    city: "Karachi",
  },
  medicines: [
    {
      id: "med-v1-glucophage",
      name: "Glucophage",
      strength: "500mg",
      frequency: "Once daily (OD)",
      duration: "30 Days",
      foodTiming: "after_food",
      slots: ["subah"],
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 tablet once daily after breakfast.",
        roman_urdu: "Subah nashtay ke baad 1 goli lein.",
        urdu: "صبح ناشتے کے بعد ایک گولی لیں۔",
      },
    },
    {
      id: "med-v1-loprin",
      name: "Loprin",
      strength: "75mg",
      frequency: "Once daily (OD)",
      duration: "30 Days",
      foodTiming: "after_food",
      slots: ["dopehar"],
      confidence: 97,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 tablet daily after lunch.",
        roman_urdu: "Dopehar khane ke baad 1 goli lein.",
        urdu: "دوپہر کھانے کے بعد ایک گولی لیں۔",
      },
    },
    {
      id: "med-v1-amlocard",
      name: "Amlocard",
      strength: "5mg",
      frequency: "Once daily (OD)",
      duration: "30 Days",
      foodTiming: "after_food",
      slots: ["subah"],
      confidence: 94,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 tablet every morning for blood pressure.",
        roman_urdu: "Blood pressure ke liye rozana subah 1 goli lein.",
        urdu: "بلڈ پریشر کے لیے روزانہ صبح ایک گولی لیں۔",
      },
    },
    {
      id: "med-v1-calpol",
      name: "Calpol",
      strength: "500mg",
      frequency: "As needed (PRN)",
      duration: "5 Days",
      foodTiming: "after_food",
      slots: ["shaam"],
      confidence: 93,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 tablet if fever or mild body aches occur.",
        roman_urdu: "Bukhar ya halke dard ki soorat mein 1 goli lein.",
        urdu: "بخار یا ہلکے درد کی صورت میں ایک گولی لیں۔",
      },
    },
  ],
  doctorQuestions: {
    en: ["Monitor fasting sugar before next review."],
    roman_urdu: ["Agle checkup se pehle khali pait sugar check karein."],
    urdu: ["اگلے معائنے سے پہلے خالی پیٹ شوگر چیک کروائیں۔"],
  },
  summary: {
    en: "Baseline diabetes and blood pressure maintenance prescription (v1).",
    roman_urdu: "Sugar aur blood pressure ki buniyadi dawaiyon ka nuskha (v1).",
    urdu: "ذیابیطس اور بلڈ پریشر کا بنیادی نسخہ (v1)۔",
  },
  rawAnalysisTimestamp: "2026-01-18T10:30:00.000Z",
  pharmacistReview: {
    status: "approved",
    reviewedAt: "2026-01-18T11:15:00.000Z",
    reviewedBy: "Dr. Ayesha Khan, PharmD",
  },
  auditTrail: [
    {
      id: "audit-seed-v1",
      recordId: "rec-seed-rx-v1",
      patientId: "patient-ammi-salma",
      actorRole: "pharmacist",
      actorName: "Dr. Ayesha Khan, PharmD",
      action: "approved_signoff",
      previousValue: "pending_review",
      newValue: "approved",
      clinicalNote: "Baseline chronic therapy verified.",
      summary: "Pharmacist (Dr. Ayesha Khan, PharmD) approved & signed off clinical record rec-seed-rx-v1.",
      timestamp: "2026-01-18T11:15:00.000Z",
    },
  ],
};

const DEFAULT_RECORD_RX_V2: DocumentAnalysisResult = {
  id: "rec-seed-rx-v2",
  patientId: "patient-ammi-salma",
  documentType: "prescription",
  prescriptionVersion: "v2",
  doctorOrLabInfo: {
    clinicOrLabName: "Karachi Family Medical Complex",
    doctorName: "Dr. Tariq Mehmood",
    specialty: "Internal Medicine & Diabetology",
    date: "2026-02-05",
    city: "Karachi",
  },
  medicines: [
    {
      id: "med-v2-glucophage",
      name: "Glucophage",
      strength: "500mg",
      frequency: "Twice daily (BD)",
      duration: "30 Days",
      foodTiming: "after_food",
      slots: ["subah", "raat"],
      confidence: 96,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Increased to 1 tablet twice daily after breakfast and dinner following elevated HbA1c (7.9%).",
        roman_urdu: "HbA1c (7.9%) barhne par subah aur raat khane ke baad 1-1 goli kar di gayi hai.",
        urdu: "شوگر (HbA1c 7.9%) بڑھنے پر صبح اور رات کھانے کے بعد ایک ایک گولی تجویز کی گئی ہے۔",
      },
    },
    {
      id: "med-v2-loprin",
      name: "Loprin",
      strength: "75mg",
      frequency: "Once daily (OD)",
      duration: "30 Days",
      foodTiming: "after_food",
      slots: ["dopehar"],
      confidence: 98,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Continue 1 tablet daily after lunch for heart protection.",
        roman_urdu: "Dopehar khane ke baad 1 goli jari rakhein.",
        urdu: "دوپہر کھانے کے بعد ایک گولی جاری رکھیں۔",
      },
    },
    {
      id: "med-v2-concor",
      name: "Concor",
      strength: "5mg",
      frequency: "Once daily (OD)",
      duration: "30 Days",
      foodTiming: "after_food",
      slots: ["subah"],
      confidence: 95,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Newly added beta-blocker: take 1 tablet every morning.",
        roman_urdu: "Nayi dawai: rozana subah 1 goli lein.",
        urdu: "نئی شامل کردہ دوا: روزانہ صبح ایک گولی لیں۔",
      },
    },
    {
      id: "med-v2-risek",
      name: "Risek",
      strength: "20mg",
      frequency: "Once daily before breakfast (OD)",
      duration: "30 Days",
      foodTiming: "before_food",
      slots: ["subah"],
      confidence: 94,
      confidenceLevel: "high",
      requiresPharmacistReview: false,
      instructions: {
        en: "Take 1 capsule 30 minutes before breakfast for gastric protection.",
        roman_urdu: "Maiday ki hifazat ke liye nashtay se 30 minute pehle 1 capsule lein.",
        urdu: "معدے کی حفاظت کے لیے ناشتے سے 30 منٹ پہلے ایک کیپسول لیں۔",
      },
    },
  ],
  doctorQuestions: {
    en: [
      "Should Glucophage frequency increase be re-evaluated after 3 months via repeat HbA1c?",
      "Any dizziness to monitor after switching from Amlocard to Concor?",
    ],
    roman_urdu: [
      "Kya 3 mahinay baad dubara HbA1c karwa kar Glucophage ki dose check karni hogi?",
      "Amlocard se Concor par switch karne ke baad chakkar waghera to nahi aate?",
    ],
    urdu: [
      "کیا تین ماہ بعد دوبارہ HbA1c ٹیسٹ کروا کر دوا کی مقدار کا جائزہ لینا ہوگا؟",
      "دوا تبدیلی کے بعد چکر یا کمزوری کی علامات پر نظر رکھنی چاہیے؟",
    ],
  },
  summary: {
    en: "Follow-up prescription (v2): Glucophage stepped up from OD to BD after elevated HbA1c (7.9%), Concor 5mg & Risek 20mg added, Amlocard 5mg discontinued.",
    roman_urdu: "Follow-up nuskha (v2): Sugar report ke baad Glucophage subah-raat (BD) kar di gayi, Concor aur Risek shamil ki gayin aur Amlocard band kar di gayi.",
    urdu: "فالو اپ نسخہ (v2): شوگر ٹیسٹ کے بعد گلوکوفیج صبح و رات (BD) کر دی گئی، کونکور اور رائزک شامل جبکہ ایملوکارڈ بند کی گئیں۔",
  },
  rawAnalysisTimestamp: "2026-02-05T14:30:00.000Z",
  pharmacistReview: {
    status: "approved",
    reviewedAt: "2026-02-05T15:20:00.000Z",
    reviewedBy: "Dr. Ayesha Khan, PharmD",
  },
  auditTrail: [
    {
      id: "audit-seed-v2",
      recordId: "rec-seed-rx-v2",
      patientId: "patient-ammi-salma",
      actorRole: "pharmacist",
      actorName: "Dr. Ayesha Khan, PharmD",
      action: "approved_signoff",
      previousValue: "pending_review",
      newValue: "approved",
      clinicalNote: "Confirmed Glucophage step-up (OD -> BD) alongside HbA1c 7.9% and Amlocard -> Concor transition.",
      summary: "Pharmacist (Dr. Ayesha Khan, PharmD) approved & signed off clinical record rec-seed-rx-v2.",
      timestamp: "2026-02-05T15:20:00.000Z",
    },
  ],
};

function getSeedScheduleItems(): MedicationScheduleItem[] {
  const todayPk = getKarachiDateString();
  return [
    {
      id: "sched-1",
      patientId: "patient-ammi-salma",
      medicineName: "Glucophage 500mg",
      dosage: "1 Tablet",
      timing: "after_food",
      slot: "subah",
      taken: true,
      takenAt: new Date().toISOString(),
      instructionsUrdu: "ناشتے کے فوراً بعد پانی کے ساتھ لیں۔",
      instructionsRoman: "Nashtay ke foran baad paani ke sath lein.",
      instructionsEnglish: "Take immediately after breakfast with a glass of water.",
      date: todayPk,
    },
    {
      id: "sched-2",
      patientId: "patient-ammi-salma",
      medicineName: "Loprin 75mg",
      dosage: "1 Tablet",
      timing: "after_food",
      slot: "dopehar",
      taken: false,
      instructionsUrdu: "دوپہر کے کھانے کے بعد لیں۔ خالی پیٹ ہرگز نہ لیں۔",
      instructionsRoman: "Dopehar ke khanay ke baad lein. Khali pait hargiz na lein.",
      instructionsEnglish: "Take after lunch. Never take on an empty stomach.",
      date: todayPk,
    },
    {
      id: "sched-3",
      patientId: "patient-ammi-salma",
      medicineName: "Glucophage 500mg",
      dosage: "1 Tablet",
      timing: "after_food",
      slot: "raat",
      taken: false,
      instructionsUrdu: "رات کے کھانے کے بعد پانی کے ساتھ لیں۔",
      instructionsRoman: "Raat ke khanay ke baad paani ke sath lein.",
      instructionsEnglish: "Take immediately after dinner with water.",
      date: todayPk,
    },
  ];
}

const EXTRA_SEEDED_PATIENTS: PatientProfile[] = [
  DEFAULT_PATIENT_SALMA,
  DEFAULT_PATIENT_AYESHA,
  DEFAULT_PATIENT_HAMZA,
];

const EXTRA_SEEDED_LABS: DocumentAnalysisResult[] = [
  {
    id: "rec-lab-ammi-jan",
    patientId: "patient-ammi-salma",
    documentType: "lab_report",
    doctorOrLabInfo: {
      clinicOrLabName: "Chughtai Lab - Clifton Karachi",
      doctorName: "Referred by Dr. Tariq",
      specialty: "Clinical Pathology",
      date: "2026-01-10",
      city: "Karachi",
    },
    biomarkers: [
      {
        name: "Fasting Blood Sugar (FBS)",
        panel: "FBS_RBS",
        value: 136,
        unit: "mg/dL",
        referenceRange: "70 – 100 mg/dL",
        normalMin: 70,
        normalMax: 100,
        status: "High",
        confidence: 96,
        confidenceLevel: "high",
        requiresPharmacistReview: false,
        interpretation: {
          en: "Baseline elevated fasting blood glucose prior to Glucophage dose optimization.",
          roman_urdu: "Ibtidayi fasting sugar 136 mg/dL thi jo normal had se thori zyada hai.",
          urdu: "ابتدائی فاسٹنگ بلڈ شوگر 136 تھی جو نارمل حد سے کچھ زیادہ ہے۔",
        },
      },
      {
        name: "HbA1c (Glycated Hemoglobin)",
        panel: "HbA1c",
        value: 7.4,
        unit: "%",
        referenceRange: "4.0 – 5.7 %",
        normalMin: 4.0,
        normalMax: 5.7,
        status: "High",
        confidence: 97,
        confidenceLevel: "high",
        requiresPharmacistReview: false,
        interpretation: {
          en: "Baseline 3-month HbA1c of 7.4%; glycemic target for diabetes is typically <7.0%.",
          roman_urdu: "January mein HbA1c 7.4% thi; mazeed control behtar karne ki zaroorat thi.",
          urdu: "جنوری کی رپورٹ میں اوسط شوگر 7.4 فیصد تھی۔",
        },
      },
      {
        name: "Serum Creatinine",
        panel: "RFT",
        value: 0.88,
        unit: "mg/dL",
        referenceRange: "0.6 – 1.2 mg/dL",
        normalMin: 0.6,
        normalMax: 1.2,
        status: "Normal",
        confidence: 97,
        confidenceLevel: "high",
        requiresPharmacistReview: false,
        interpretation: {
          en: "Healthy baseline kidney filtration marker.",
          roman_urdu: "Gurdon ka test (Creatinine 0.88) bilkul normal tha.",
          urdu: "گردوں کا بنیادی ٹیسٹ بالکل نارمل تھا۔",
        },
      },
    ],
    doctorQuestions: {
      en: ["Continue quarterly HbA1c and kidney RFT monitoring?"],
      roman_urdu: ["Kya har 3 mahinay baad HbA1c aur gurdon ka test dobara karwayen?"],
      urdu: ["کیا ہر تین ماہ بعد شوگر اور گردوں کا ٹیسٹ کروایا جائے؟"],
    },
    summary: {
      en: "January baseline lab panel showing mild glycemic elevation (HbA1c 7.4%, FBS 136 mg/dL) and normal renal creatinine.",
      roman_urdu: "January report: Sugar thori barhi hui (HbA1c 7.4%) aur gurday normal hain.",
      urdu: "جنوری کی لیب رپورٹ میں شوگر قدرے زیادہ (7.4%) جبکہ گردے بالکل نارمل تھے۔",
    },
    rawAnalysisTimestamp: "2026-01-10T09:15:00.000Z",
    pharmacistReview: {
      status: "approved",
      reviewedAt: "2026-01-10T10:00:00.000Z",
      reviewedBy: "Dr. Ayesha Khan, PharmD",
    },
  },
  {
    id: "rec-lab-ammi-mar",
    patientId: "patient-ammi-salma",
    documentType: "lab_report",
    doctorOrLabInfo: {
      clinicOrLabName: "Aga Khan University Hospital Lab (AKU)",
      doctorName: "Referred by Dr. Tariq",
      specialty: "Endocrinology & Pathology",
      date: "2026-03-01",
      city: "Karachi",
    },
    biomarkers: [
      {
        name: "Fasting Blood Sugar (FBS)",
        panel: "FBS_RBS",
        value: 172,
        unit: "mg/dL",
        referenceRange: "70 – 99 mg/dL (AKU Ref)",
        normalMin: 70,
        normalMax: 99,
        status: "High",
        confidence: 97,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Rising fasting glucose (172 mg/dL vs 148 in Feb) indicates dietary/dose review is needed.",
          roman_urdu: "Fasting sugar barh kar 172 mg/dL ho gayi hai. Doctor se mashwara zaroori hai.",
          urdu: "فاسٹنگ شوگر بڑھ کر 172 ہو گئی ہے؛ معالج سے خوراک اور دوا کا جائزہ لیں۔",
        },
      },
      {
        name: "HbA1c (Glycated Hemoglobin)",
        panel: "HbA1c",
        value: 8.4,
        unit: "%",
        referenceRange: "4.2 – 5.6 % (AKU NGSP)",
        normalMin: 4.2,
        normalMax: 5.6,
        status: "Critical",
        confidence: 97,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Upward HbA1c trend (7.4% -> 7.9% -> 8.4%) warrants diabetologist follow-up.",
          roman_urdu: "HbA1c musalsal barh kar 8.4% tak pohanch gayi hai.",
          urdu: "تین ماہ کی اوسط شوگر مسلسل اضافے کے ساتھ 8.4 فیصد تک پہنچ گئی ہے۔",
        },
      },
      {
        name: "Serum Creatinine",
        panel: "RFT",
        value: 1.0,
        unit: "mg/dL",
        referenceRange: "0.55 – 1.15 mg/dL",
        normalMin: 0.55,
        normalMax: 1.15,
        status: "Normal",
        confidence: 96,
        confidenceLevel: "high",
        requiresPharmacistReview: false,
        interpretation: {
          en: "Serum Creatinine remains within AKU lab's normal adult female reference interval.",
          roman_urdu: "Creatinine 1.0 mg/dL abhi bhi normal had ke andar hai.",
          urdu: "کریٹینین 1.0 ہے جو لیبارٹری کی نارمل حد کے اندر ہے۔",
        },
      },
      {
        name: "25-OH Vitamin D",
        panel: "Vitamin_D",
        value: 18,
        unit: "ng/mL",
        referenceRange: "30 – 100 ng/mL (Sufficient)",
        normalMin: 30,
        normalMax: 100,
        status: "Low",
        confidence: 95,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Vitamin D insufficiency (18 ng/mL), common in older Pakistani adults; discuss replacement.",
          roman_urdu: "Vitamin D kam (18 ng/mL) hai; joron ke dard aur haddiyon ke liye doctor se poochein.",
          urdu: "وٹامن ڈی کی کمی (18 ng/mL) پائی گئی ہے؛ ڈاکٹر سے سپلیمنٹ کا مشورہ کریں۔",
        },
      },
    ],
    doctorQuestions: {
      en: [
        "Given the upward HbA1c trend (7.4% -> 8.4%), should diabetes therapy be adjusted?",
        "Should Vitamin D3 weekly/monthly supplementation be added?",
      ],
      roman_urdu: [
        "HbA1c 7.4% se barh kar 8.4% ho gayi hai — kya dawai tabdeel karni hogi?",
        "Kya Vitamin D ke drops ya capsules shuru kiye jayen?",
      ],
      urdu: [
        "شوگر 7.4% سے بڑھ کر 8.4% ہونے پر کیا علاج میں تبدیلی درکار ہے؟",
        "کیا وٹامن ڈی کے سپلیمنٹس شروع کیے جائیں؟",
      ],
    },
    summary: {
      en: "March AKU follow-up shows upward HbA1c (8.4%) and FBS (172 mg/dL) with Vitamin D deficiency (18 ng/mL) and preserved Creatinine (1.0 mg/dL).",
      roman_urdu: "March report mein sugar (HbA1c 8.4%, FBS 172) aur Vitamin D ki kami (18) zahir hui hai; gurday normal hain.",
      urdu: "مارچ کی اے کے یو رپورٹ میں شوگر (8.4%) اور وٹامن ڈی کی کمی (18) ظاہر ہوئی جبکہ گردوں کا ٹیسٹ نارمل ہے۔",
    },
    rawAnalysisTimestamp: "2026-03-01T11:00:00.000Z",
    pharmacistReview: {
      status: "approved",
      reviewedAt: "2026-03-01T12:15:00.000Z",
      reviewedBy: "Dr. Ayesha Khan, PharmD",
    },
  },
  {
    id: "rec-lab-ayesha-feb",
    patientId: "patient-ayesha-pregnant",
    documentType: "lab_report",
    doctorOrLabInfo: {
      clinicOrLabName: "Islamabad Diagnostic Centre (IDC)",
      doctorName: "Dr. Sadia Mirza",
      specialty: "OB-GYN Antenatal Care",
      date: "2026-01-25",
      city: "Islamabad",
    },
    biomarkers: [
      {
        name: "Hemoglobin (Hb)",
        panel: "CBC",
        value: 10.2,
        unit: "g/dL",
        referenceRange: "11.5 – 15.5 g/dL (Adult Female)",
        normalMin: 11.5,
        normalMax: 15.5,
        status: "Low",
        confidence: 95,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Mild first/second trimester anemia (10.2 g/dL); prenatal iron started.",
          roman_urdu: "Hamal mein khoon ki halka kami (10.2 g/dL); iron capsule shuru karwaye gaye.",
          urdu: "حمل کے دوران خون کی ہلکی کمی (10.2 g/dL)؛ آئرن کیپسول تجویز کیے گئے۔",
        },
      },
    ],
    doctorQuestions: {
      en: ["Take Fefol Vit separated from dairy/calcium by 2 hours?"],
      roman_urdu: ["Kya iron aur calcium ki goli mein 2 ghantay ka waqfa rakhna behtar hai?"],
      urdu: ["کیا آئرن اور کیلشیم کی گولی میں دو گھنٹے کا وقفہ رکھا جائے؟"],
    },
    summary: {
      en: "January antenatal CBC showing mild iron-deficiency anemia (Hb 10.2 g/dL).",
      roman_urdu: "January CBC mein hemoglobin 10.2 g/dL tha.",
      urdu: "جنوری کی سی بی سی رپورٹ میں ہیموگلوبن 10.2 تھا۔",
    },
    rawAnalysisTimestamp: "2026-01-25T10:00:00.000Z",
    pharmacistReview: {
      status: "approved",
      reviewedAt: "2026-01-25T10:45:00.000Z",
      reviewedBy: "Dr. Ayesha Khan, PharmD",
    },
  },
  {
    id: "rec-lab-ayesha-mar",
    patientId: "patient-ayesha-pregnant",
    documentType: "lab_report",
    doctorOrLabInfo: {
      clinicOrLabName: "Islamabad Diagnostic Centre (IDC)",
      doctorName: "Dr. Sadia Mirza",
      specialty: "OB-GYN Antenatal Care",
      date: "2026-02-22",
      city: "Islamabad",
    },
    biomarkers: [
      {
        name: "Hemoglobin (Hb)",
        panel: "CBC",
        value: 9.4,
        unit: "g/dL",
        referenceRange: "11.5 – 15.5 g/dL (Pregnancy 2nd Tri >=10.5)",
        normalMin: 11.5,
        normalMax: 15.5,
        status: "Low",
        confidence: 96,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Declining antenatal hemoglobin (10.2 -> 9.4 g/dL); OB-GYN follow-up advised for iron absorption or IV iron review.",
          roman_urdu: "Hemoglobin 10.2 se kam ho kar 9.4 g/dL ho gaya hai; apni lady doctor ko dikhayein.",
          urdu: "ہیموگلوبن 10.2 سے کم ہو کر 9.4 ہو گیا ہے؛ اپنی معالج سے فوری مشورہ کریں۔",
        },
      },
      {
        name: "25-OH Vitamin D",
        panel: "Vitamin_D",
        value: 19,
        unit: "ng/mL",
        referenceRange: "30 – 100 ng/mL",
        normalMin: 30,
        normalMax: 100,
        status: "Low",
        confidence: 95,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Low Vitamin D (19 ng/mL) during 2nd trimester pregnancy.",
          roman_urdu: "Hamal ke doran Vitamin D ki kami (19 ng/mL) maujood hai.",
          urdu: "دورانِ حمل وٹامن ڈی کی کمی (19 ng/mL) پائی گئی ہے۔",
        },
      },
      {
        name: "TSH (Thyroid Stimulating Hormone)",
        panel: "Thyroid",
        value: 2.1,
        unit: "mIU/L",
        referenceRange: "0.2 – 3.0 mIU/L (2nd Trimester)",
        normalMin: 0.2,
        normalMax: 3.0,
        status: "Normal",
        confidence: 96,
        confidenceLevel: "high",
        requiresPharmacistReview: false,
        interpretation: {
          en: "Normal trimester-specific maternal thyroid function.",
          roman_urdu: "Thyroid test (TSH 2.1) hamal ke mutabiq bilkul normal hai.",
          urdu: "تھائی رائیڈ ٹیسٹ (TSH) حمل کے مطابق بالکل نارمل ہے۔",
        },
      },
    ],
    doctorQuestions: {
      en: ["Does Hemoglobin drop from 10.2 to 9.4 g/dL require parenteral/higher-dose iron?"],
      roman_urdu: ["Kya Hb 9.4 par taqat ka injection ya iron ki dose barhani hogi?"],
      urdu: ["کیا ہیموگلوبن 9.4 ہونے پر آئرن کی مقدار بڑھانے یا ڈرپ کی ضرورت ہے؟"],
    },
    summary: {
      en: "February antenatal labs: TSH normal (2.1 mIU/L), Hemoglobin lowered to 9.4 g/dL, Vitamin D insufficient (19 ng/mL).",
      roman_urdu: "February report mein khoon aur Vitamin D ki kami wazeh hai; thyroid normal hai.",
      urdu: "فروری کی لیب رپورٹ میں خون اور وٹامن ڈی کی کمی ظاہر ہوئی ہے جبکہ تھائی رائیڈ نارمل ہے۔",
    },
    rawAnalysisTimestamp: "2026-02-22T10:30:00.000Z",
    pharmacistReview: {
      status: "approved",
      reviewedAt: "2026-02-22T11:10:00.000Z",
      reviewedBy: "Dr. Ayesha Khan, PharmD",
    },
  },
  {
    id: "rec-lab-hamza-1",
    patientId: "patient-hamza-peds",
    documentType: "lab_report",
    doctorOrLabInfo: {
      clinicOrLabName: "Shaukat Khanum Lab Collection Centre",
      doctorName: "Dr. Noman Qureshi",
      specialty: "Pediatrics",
      date: "2026-02-14",
      city: "Lahore",
    },
    biomarkers: [
      {
        name: "WBC Count (Total Leukocyte)",
        panel: "CBC",
        value: 14.8,
        unit: "x10^9/L",
        referenceRange: "4.5 – 11.0 x10^9/L (Pediatric)",
        normalMin: 4.5,
        normalMax: 11.0,
        status: "High",
        confidence: 96,
        confidenceLevel: "high",
        requiresPharmacistReview: true,
        interpretation: {
          en: "Elevated white blood cell count consistent with acute bacterial/tonsillar infection.",
          roman_urdu: "White blood cells (WBC 14.8) barhay hue hain jo gale ke infection ko zahir karte hain.",
          urdu: "سفید خلیات (WBC) کی تعداد 14.8 ہے جو شدید گلے کے انفیکشن کی علامت ہے۔",
        },
      },
      {
        name: "Hemoglobin (Hb)",
        panel: "CBC",
        value: 12.1,
        unit: "g/dL",
        referenceRange: "11.5 – 15.0 g/dL (Child 6–12y)",
        normalMin: 11.5,
        normalMax: 15.0,
        status: "Normal",
        confidence: 97,
        confidenceLevel: "high",
        requiresPharmacistReview: false,
        interpretation: {
          en: "Normal pediatric hemoglobin level.",
          roman_urdu: "Bachay ka khoon (Hb 12.1) normal hai.",
          urdu: "بچے کا ہیموگلوبن نارمل ہے۔",
        },
      },
    ],
    doctorQuestions: {
      en: ["Complete full antibiotic duration even if fever resolves?"],
      roman_urdu: ["Kya bukhar utarnay ke baad bhi antibiotic ka poora course mukammal karna hai?"],
      urdu: ["کیا بخار اترنے کے بعد بھی اینٹی بائیوٹک کا پورا کورس مکمل کرنا ضروری ہے؟"],
    },
    summary: {
      en: "Pediatric CBC showing elevated WBC count (14.8 x10^9/L) compatible with acute tonsillitis; normal hemoglobin.",
      roman_urdu: "Hamza ki CBC report mein infection (WBC 14.8) barha hua hai aur khoon normal hai.",
      urdu: "حمزہ کی سی بی سی رپورٹ میں انفیکشن کے سفید خلیات بڑھے ہوئے ہیں جبکہ ہیموگلوبن نارمل ہے۔",
    },
    rawAnalysisTimestamp: "2026-02-14T13:00:00.000Z",
    pharmacistReview: {
      status: "approved",
      reviewedAt: "2026-02-14T13:30:00.000Z",
      reviewedBy: "Dr. Ayesha Khan, PharmD",
    },
  },
];

function seedDatabase(): AppDatabase {
  return {
    patients: [...EXTRA_SEEDED_PATIENTS],
    records: [
      DEFAULT_RECORD_RX_V2,
      DEFAULT_RECORD_PAST,
      DEFAULT_RECORD_RX_V1,
      ...EXTRA_SEEDED_LABS,
    ],
    schedules: getSeedScheduleItems(),
    chatHistory: {
      "patient-ammi-salma": [
        {
          id: "seed-msg-1",
          role: "assistant",
          content:
            "Assalam-o-Alaikum! Main SehatScribe AI hoon. Ammi (Salma Bibi) ke adwiyat ya lab reports ke hawalay se koi bhi sawal poochiye — Urdu, Roman Urdu, ya English mein.",
          language: "roman_urdu",
          timestamp: "2026-02-01T12:00:00.000Z",
        },
      ],
    },
    auditLogs: [
      ...(DEFAULT_RECORD_RX_V2.auditTrail || []),
      ...(DEFAULT_RECORD_RX_V1.auditTrail || []),
    ],
  };
}

function ensureSeedVersionsBackfilled(db: AppDatabase): boolean {
  let mutated = false;
  const patientIds = new Set(db.patients.map((p) => p.id));

  for (const seedPatient of EXTRA_SEEDED_PATIENTS) {
    if (!patientIds.has(seedPatient.id)) {
      db.patients.push(seedPatient);
      patientIds.add(seedPatient.id);
      mutated = true;
    } else if (seedPatient.id === "patient-ammi-salma") {
      const existingAmmi = db.patients.find((p) => p.id === "patient-ammi-salma");
      if (existingAmmi && !existingAmmi.emergencyContact) {
        existingAmmi.emergencyContact = seedPatient.emergencyContact;
        existingAmmi.pregnancyStatus = existingAmmi.pregnancyStatus || "none";
        mutated = true;
      }
    }
  }

  const existingIds = new Set(db.records.map((r) => r.id));
  const rxCount = db.records.filter(
    (r) => r.patientId === "patient-ammi-salma" && r.documentType === "prescription"
  ).length;
  if (rxCount < 2) {
    if (!existingIds.has(DEFAULT_RECORD_RX_V1.id)) {
      db.records.push(DEFAULT_RECORD_RX_V1);
      existingIds.add(DEFAULT_RECORD_RX_V1.id);
      mutated = true;
    }
    if (!existingIds.has(DEFAULT_RECORD_RX_V2.id)) {
      db.records.unshift(DEFAULT_RECORD_RX_V2);
      existingIds.add(DEFAULT_RECORD_RX_V2.id);
      mutated = true;
    }
  }

  for (const labRec of EXTRA_SEEDED_LABS) {
    if (!existingIds.has(labRec.id)) {
      db.records.push(labRec);
      existingIds.add(labRec.id);
      mutated = true;
    }
  }

  return mutated;
}

function isValidDatabase(candidate: unknown): candidate is AppDatabase {
  if (!candidate || typeof candidate !== "object") return false;
  const db = candidate as AppDatabase;
  return (
    Array.isArray(db.patients) &&
    db.patients.length > 0 &&
    Array.isArray(db.records) &&
    Array.isArray(db.schedules) &&
    typeof db.chatHistory === "object" &&
    db.chatHistory !== null
  );
}

/**
 * Ensures each patient has active daily schedule items for the current Asia/Karachi date.
 * Automatically rolls over active/verified prescriptions after midnight PKT so adherence never resets to 0/0.
 */
function ensureTodayScheduleRollover(db: AppDatabase, targetDatePk: string): boolean {
  let mutated = false;

  for (const patient of db.patients) {
    const hasTodayRows = db.schedules.some(
      (s) => s.patientId === patient.id && s.date === targetDatePk
    );
    if (hasTodayRows) continue;

    // 1. Gather medicines from latest approved verified prescriptions (excluding unverified flagged scans)
    const verifiedPrescriptions = db.records
      .filter(
        (r) =>
          r.patientId === patient.id &&
          r.documentType === "prescription" &&
          r.pharmacistReview?.status === "approved" &&
          Array.isArray(r.medicines) &&
          r.medicines.length > 0
      )
      .sort((a, b) => new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime());

    const priorScheduleByMedSlot = new Map<string, MedicationScheduleItem>();
    for (const prev of db.schedules) {
      if (prev.patientId !== patient.id) continue;
      const rootKey = `${prev.medicineName.toLowerCase().split("(")[0].trim()}|${prev.slot}`;
      priorScheduleByMedSlot.set(rootKey, prev);
    }

    const generatedKeys = new Set<string>();
    const rolledItems: MedicationScheduleItem[] = [];

    const addRolledItem = (
      medLabel: string,
      slot: "subah" | "dopehar" | "shaam" | "raat",
      timing: MedicationScheduleItem["timing"],
      instructionsEn: string,
      instructionsRoman: string,
      instructionsUrdu: string
    ) => {
      const normalizedKey = `${medLabel.toLowerCase().replace(/\s+/g, " ").trim()}|${slot}`;
      if (generatedKeys.has(normalizedKey)) return;
      generatedKeys.add(normalizedKey);

      const priorKey = `${medLabel.toLowerCase().split("(")[0].trim()}|${slot}`;
      const priorMatch = priorScheduleByMedSlot.get(priorKey);

      rolledItems.push({
        id: `sched-roll-${targetDatePk}-${slot}-${rolledItems.length + 1}-${Math.random().toString(36).substring(2, 6)}`,
        patientId: patient.id,
        medicineName: medLabel,
        dosage: priorMatch?.dosage || "1 Tablet / Dose",
        timing,
        slot,
        taken: false,
        instructionsEnglish: priorMatch?.instructionsEnglish || instructionsEn,
        instructionsRoman: priorMatch?.instructionsRoman || instructionsRoman,
        instructionsUrdu: priorMatch?.instructionsUrdu || instructionsUrdu,
        date: targetDatePk,
      });
    };

    // Include latest verified prescription medicines
    if (verifiedPrescriptions[0]?.medicines) {
      for (const med of verifiedPrescriptions[0].medicines) {
        const medLabel = `${med.name} ${med.strength || ""}`.trim();
        for (const slot of med.slots || ["subah"]) {
          addRolledItem(
            medLabel,
            slot,
            med.foodTiming || "after_food",
            med.instructions?.en || `Take ${medLabel} as directed.`,
            med.instructions?.roman_urdu || `${medLabel} hidayat ke mutabiq lein.`,
            med.instructions?.urdu || `${medLabel} ہدایت کے مطابق لیں۔`
          );
        }
      }
    }

    // Include baseline/active patient medications (e.g., Glucophage 500mg, Loprin 75mg)
    for (const activeMed of patient.activeMedications || []) {
      const shortBrand = activeMed.name.replace(/\s*\([^)]*\)/g, "").trim();
      const medLabel = `${shortBrand} ${activeMed.dosage || ""}`.trim();
      for (const slot of activeMed.slots || ["subah"]) {
        addRolledItem(
          medLabel,
          slot,
          activeMed.timing || "after_food",
          activeMed.notes || `Take ${medLabel} as prescribed.`,
          `${medLabel} rozana waqt par lein.`,
          `${medLabel} روزانہ مقررہ وقت پر استعمال کریں۔`
        );
      }
    }

    if (rolledItems.length > 0) {
      db.schedules.push(...rolledItems);
      mutated = true;
    }
  }

  return mutated;
}

export class SehatDatabase {
  private static async readRaw(): Promise<AppDatabase> {
    const adapter = getStorageAdapter();
    try {
      const loaded = await adapter.read();
      if (!loaded || !isValidDatabase(loaded)) {
        const seeded = seedDatabase();
        await adapter.write(seeded);
        return seeded;
      }

      let mutated = false;
      if (!Array.isArray(loaded.auditLogs)) {
        loaded.auditLogs = [];
        mutated = true;
      }

      if (ensureSeedVersionsBackfilled(loaded)) {
        mutated = true;
      }

      const todayPk = getKarachiDateString();
      if (ensureTodayScheduleRollover(loaded, todayPk)) {
        mutated = true;
      }

      if (mutated) {
        await adapter.write(loaded);
      }

      return loaded;
    } catch (err) {
      console.warn(`DB read warning (${adapter.kind}), re-seeding safely:`, err);
      const seeded = inMemoryFallbackDb ?? seedDatabase();
      inMemoryFallbackDb = seeded;
      try {
        await adapter.write(seeded);
      } catch (writeErr) {
        console.warn("DB fallback write failed:", writeErr);
      }
      return seeded;
    }
  }

  private static async writeRaw(db: AppDatabase): Promise<void> {
    inMemoryFallbackDb = db;
    const adapter = getStorageAdapter();
    await adapter.write(db);
  }

  // Patients
  static async getPatients(): Promise<PatientProfile[]> {
    const db = await this.readRaw();
    return db.patients;
  }

  static async getPatientById(id: string): Promise<PatientProfile | undefined> {
    const db = await this.readRaw();
    return db.patients.find((p) => p.id === id);
  }

  static async addPatient(patient: PatientProfile): Promise<void> {
    const db = await this.readRaw();
    const normalized: PatientProfile = {
      ...patient,
      isPregnant: patient.pregnancyStatus === "pregnant" || Boolean(patient.isPregnant),
    };
    const existingIdx = db.patients.findIndex((p) => p.id === normalized.id);
    if (existingIdx >= 0) {
      db.patients[existingIdx] = normalized;
    } else {
      db.patients.push(normalized);
    }
    await this.writeRaw(db);
  }

  static async updatePatient(patient: PatientProfile): Promise<PatientProfile | null> {
    const db = await this.readRaw();
    const idx = db.patients.findIndex((p) => p.id === patient.id);
    if (idx < 0) return null;
    const prev = db.patients[idx];
    const updated: PatientProfile = {
      ...prev,
      ...patient,
      isPregnant: patient.pregnancyStatus === "pregnant" || Boolean(patient.isPregnant),
      createdAt: prev.createdAt || patient.createdAt,
    };
    db.patients[idx] = updated;
    await this.writeRaw(db);
    return updated;
  }

  static async updatePatientMedications(
    patientId: string,
    newMedications: PatientProfile["activeMedications"]
  ): Promise<void> {
    const db = await this.readRaw();
    const patient = db.patients.find((p) => p.id === patientId);
    if (patient) {
      const map = new Map<string, (typeof newMedications)[0]>();
      for (const m of patient.activeMedications) {
        map.set(m.name.toLowerCase().trim(), m);
      }
      for (const m of newMedications) {
        map.set(m.name.toLowerCase().trim(), m);
      }
      patient.activeMedications = Array.from(map.values());
      await this.writeRaw(db);
    }
  }

  static async updatePatientAllergies(patientId: string, allergies: string[]): Promise<PatientProfile | null> {
    const db = await this.readRaw();
    const patient = db.patients.find((p) => p.id === patientId);
    if (!patient) return null;
    patient.allergies = Array.from(
      new Set(allergies.map((a) => a.trim()).filter((a) => a.length > 0))
    );
    await this.writeRaw(db);
    return patient;
  }

  // Records / Documents
  static async getRecords(patientId?: string): Promise<DocumentAnalysisResult[]> {
    const db = await this.readRaw();
    const list = patientId ? db.records.filter((r) => r.patientId === patientId) : db.records;
    const byPatientAsc = new Map<string, number>();
    const asc = [...list].sort(
      (a, b) => new Date(a.rawAnalysisTimestamp).getTime() - new Date(b.rawAnalysisTimestamp).getTime()
    );
    for (const rec of asc) {
      if (rec.documentType === "prescription" && !rec.prescriptionVersion) {
        const nextNum = (byPatientAsc.get(rec.patientId) ?? 0) + 1;
        byPatientAsc.set(rec.patientId, nextNum);
        rec.prescriptionVersion = `v${nextNum}`;
      } else if (rec.documentType === "prescription" && rec.prescriptionVersion) {
        const parsed = parseInt(rec.prescriptionVersion.replace(/^v/i, ""), 10);
        if (!Number.isNaN(parsed)) {
          byPatientAsc.set(rec.patientId, Math.max(byPatientAsc.get(rec.patientId) ?? 0, parsed));
        }
      }
    }
    return list;
  }

  static async getLatestPrescription(
    patientId: string,
    excludeRecordId?: string
  ): Promise<DocumentAnalysisResult | undefined> {
    const records = (await this.getRecords(patientId))
      .filter((r) => r.documentType === "prescription" && r.id !== excludeRecordId)
      .sort((a, b) => new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime());
    return records[0];
  }

  static async getNextPrescriptionVersion(patientId: string): Promise<string> {
    const rxCount = (await this.getRecords(patientId)).filter(
      (r) => r.documentType === "prescription"
    ).length;
    return `v${rxCount + 1}`;
  }

  static async getRecordById(id: string): Promise<DocumentAnalysisResult | undefined> {
    const db = await this.readRaw();
    return db.records.find((r) => r.id === id);
  }

  static async saveRecord(record: DocumentAnalysisResult): Promise<void> {
    const db = await this.readRaw();
    const existingIdx = db.records.findIndex((r) => r.id === record.id);
    if (existingIdx >= 0) {
      const existingTrail = db.records[existingIdx].auditTrail || [];
      const incomingTrail = record.auditTrail || [];
      const mergedMap = new Map<string, ClinicalAuditLogEntry>();
      for (const e of [...incomingTrail, ...existingTrail]) {
        mergedMap.set(e.id, e);
      }
      const mergedTrail = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      db.records[existingIdx] = {
        ...record,
        auditTrail: mergedTrail,
      };
    } else {
      if (record.documentType === "prescription" && !record.prescriptionVersion) {
        const rxCount = db.records.filter(
          (r) => r.patientId === record.patientId && r.documentType === "prescription"
        ).length;
        record.prescriptionVersion = `v${rxCount + 1}`;
      }
      if (!Array.isArray(record.auditTrail)) {
        record.auditTrail = [];
      }
      if (!Array.isArray(db.auditLogs)) {
        db.auditLogs = [];
      }
      for (const entry of record.auditTrail) {
        if (!db.auditLogs.some((l) => l.id === entry.id)) {
          db.auditLogs.unshift(entry);
        }
      }
      db.records.unshift(record);
    }
    await this.writeRaw(db);
  }

  // Medication Schedule (Pakistan Asia/Karachi date resolution)
  static async getSchedule(patientId: string, date?: string): Promise<MedicationScheduleItem[]> {
    const db = await this.readRaw();
    const targetDate = date || getKarachiDateString();
    return db.schedules.filter((s) => s.patientId === patientId && s.date === targetDate);
  }

  static async getAllSchedules(patientId: string): Promise<MedicationScheduleItem[]> {
    const db = await this.readRaw();
    return db.schedules.filter((s) => s.patientId === patientId);
  }

  static async saveScheduleItems(items: MedicationScheduleItem[]): Promise<void> {
    const db = await this.readRaw();
    for (const item of items) {
      const idx = db.schedules.findIndex((s) => s.id === item.id);
      if (idx >= 0) {
        db.schedules[idx] = item;
      } else {
        db.schedules.push(item);
      }
    }
    await this.writeRaw(db);
  }

  static async toggleScheduleItem(id: string): Promise<MedicationScheduleItem | null> {
    const db = await this.readRaw();
    const item = db.schedules.find((s) => s.id === id);
    if (item) {
      item.taken = !item.taken;
      item.takenAt = item.taken ? new Date().toISOString() : undefined;
      await this.writeRaw(db);
      return item;
    }
    return null;
  }

  static async markScheduleSlotTaken(
    patientId: string,
    slot: "subah" | "dopehar" | "shaam" | "raat",
    date?: string
  ): Promise<MedicationScheduleItem[]> {
    const db = await this.readRaw();
    const targetDate = date || getKarachiDateString();
    const updated: MedicationScheduleItem[] = [];
    const nowIso = new Date().toISOString();

    for (const item of db.schedules) {
      if (item.patientId === patientId && item.date === targetDate && item.slot === slot) {
        item.taken = true;
        item.takenAt = nowIso;
        updated.push(item);
      }
    }

    if (updated.length > 0) {
      await this.writeRaw(db);
    }
    return updated;
  }

  // Chat History
  static async getChatHistory(patientId: string): Promise<ChatMessage[]> {
    const db = await this.readRaw();
    return db.chatHistory[patientId] || [];
  }

  static async appendChatMessage(patientId: string, message: ChatMessage): Promise<void> {
    const db = await this.readRaw();
    if (!db.chatHistory[patientId]) {
      db.chatHistory[patientId] = [];
    }
    db.chatHistory[patientId].push(message);
    await this.writeRaw(db);
  }

  // Clinical Audit Log (Pharmacist HITL & Sign-offs)
  static async getAuditLogs(patientId?: string): Promise<ClinicalAuditLogEntry[]> {
    const db = await this.readRaw();
    const logs = db.auditLogs || [];
    if (patientId) {
      return logs.filter((l) => l.patientId === patientId);
    }
    return logs;
  }

  static async appendAuditLog(entry: ClinicalAuditLogEntry): Promise<void> {
    const db = await this.readRaw();
    if (!Array.isArray(db.auditLogs)) {
      db.auditLogs = [];
    }
    if (!db.auditLogs.some((l) => l.id === entry.id)) {
      db.auditLogs.unshift(entry);
    }

    const record = db.records.find((r) => r.id === entry.recordId);
    if (record) {
      if (!Array.isArray(record.auditTrail)) {
        record.auditTrail = [];
      }
      if (!record.auditTrail.some((e) => e.id === entry.id)) {
        record.auditTrail.unshift(entry);
      }
    }

    await this.writeRaw(db);
  }

  static async approveRecordSignOff(
    recordId: string,
    patientId: string,
    reviewerName = "Dr. Ayesha Khan, PharmD",
    clinicalNote?: string
  ): Promise<DocumentAnalysisResult | null> {
    const db = await this.readRaw();
    const record = db.records.find((r) => r.id === recordId);
    if (!record) return null;

    const previousStatus = record.pharmacistReview?.status || "pending_review";
    const nowIso = new Date().toISOString();
    record.pharmacistReview = {
      status: "approved",
      reviewedAt: nowIso,
      reviewedBy: reviewerName,
    };

    const auditEntry: ClinicalAuditLogEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordId,
      patientId,
      actorRole: "pharmacist",
      actorName: reviewerName,
      action: "approved_signoff",
      previousValue: previousStatus,
      newValue: "approved",
      clinicalNote:
        clinicalNote?.trim() ||
        "Pharmacist completed HITL review, verified interactions/confidence flags, and signed off.",
      summary: `Pharmacist (${reviewerName}) transitioned record ${recordId}: ${previousStatus} → approved.`,
      timestamp: nowIso,
    };

    if (!Array.isArray(record.auditTrail)) {
      record.auditTrail = [];
    }
    record.auditTrail.unshift(auditEntry);

    if (!Array.isArray(db.auditLogs)) {
      db.auditLogs = [];
    }
    db.auditLogs.unshift(auditEntry);

    await this.writeRaw(db);
    return record;
  }

  static async requestRecordClarification(
    recordId: string,
    patientId: string,
    reviewerName = "Dr. Ayesha Khan, PharmD",
    clarificationNote: string
  ): Promise<DocumentAnalysisResult | null> {
    const db = await this.readRaw();
    const record = db.records.find((r) => r.id === recordId);
    if (!record) return null;

    const previousStatus = record.pharmacistReview?.status || "pending_review";
    const nowIso = new Date().toISOString();
    const cleanNote = clarificationNote.trim();

    record.pharmacistReview = {
      status: "needs_clarification",
      reviewedAt: nowIso,
      reviewedBy: reviewerName,
      clarificationNote: cleanNote,
    };

    const auditEntry: ClinicalAuditLogEntry = {
      id: `audit-clarify-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordId,
      patientId,
      actorRole: "pharmacist",
      actorName: reviewerName,
      action: "needs_clarification",
      previousValue: previousStatus,
      newValue: "needs_clarification",
      clinicalNote: cleanNote,
      summary: `Pharmacist (${reviewerName}) flagged ${recordId} as Needs Clarification (${previousStatus} → needs_clarification): "${cleanNote}"`,
      timestamp: nowIso,
    };

    if (!Array.isArray(record.auditTrail)) {
      record.auditTrail = [];
    }
    record.auditTrail.unshift(auditEntry);

    if (!Array.isArray(db.auditLogs)) {
      db.auditLogs = [];
    }
    db.auditLogs.unshift(auditEntry);

    await this.writeRaw(db);
    return record;
  }

  static async getClinicalAnalytics() {
    const db = await this.readRaw();
    const rxRecords = db.records.filter(
      (r) => r.documentType === "prescription" || (r.medicines && r.medicines.length > 0)
    );
    const labRecords = db.records.filter((r) => r.documentType === "lab_report");

    let drugInteractionsCaught = 0;
    let allergyConflictsPrevented = 0;
    let duplicateSaltsCaught = 0;
    let doseAndPrecautionFlags = 0;

    for (const r of db.records) {
      for (const inter of r.interactions || []) {
        if (inter.category === "allergy") {
          allergyConflictsPrevented++;
        } else if (inter.category === "duplicate_therapy") {
          duplicateSaltsCaught++;
        } else if (inter.category === "dosage_ceiling" || inter.category === "precaution") {
          doseAndPrecautionFlags++;
        } else {
          drugInteractionsCaught++;
        }
      }
    }

    let pendingReviews = 0;
    let approvedReviews = 0;
    let needsClarificationReviews = 0;

    for (const rx of rxRecords) {
      const st = rx.pharmacistReview?.status || "pending_review";
      if (st === "approved") {
        approvedReviews++;
      } else if (st === "needs_clarification") {
        needsClarificationReviews++;
      } else {
        pendingReviews++;
      }
    }

    return {
      totalPatients: db.patients.length,
      prescriptionsAnalyzed: rxRecords.length,
      labReportsAnalyzed: labRecords.length,
      drugInteractionsCaught,
      allergyConflictsPrevented,
      duplicateSaltsCaught,
      doseAndPrecautionFlags,
      pendingReviews,
      approvedReviews,
      needsClarificationReviews,
      totalAuditEvents: (db.auditLogs || []).length,
      records: db.records,
      patients: db.patients,
      auditLogs: db.auditLogs || [],
    };
  }

  // Metrics for Impact Dashboard
  static async getImpactMetrics() {
    const db = await this.readRaw();
    let totalSavingsPKR = 0;
    let interactionsPrevented = 0;
    let highRiskAlerts = 0;

    for (const r of db.records) {
      if (r.totalMonthlySavingsPKR) {
        totalSavingsPKR += r.totalMonthlySavingsPKR;
      }
      if (r.interactions) {
        for (const inter of r.interactions) {
          if (inter.severity === "HIGH") {
            interactionsPrevented++;
            highRiskAlerts++;
          } else if (inter.severity === "MEDIUM") {
            interactionsPrevented++;
          }
        }
      }
      if (r.redFlags) {
        highRiskAlerts += r.redFlags.filter(
          (f) => f.level === "EMERGENCY" || f.level === "WARNING"
        ).length;
      }
    }

    const totalRecords = db.records.length;
    const totalPatients = db.patients.length;
    const todayPk = getKarachiDateString();
    const todaySchedules = db.schedules.filter((s) => s.date === todayPk);
    const totalSchedules = todaySchedules.length;
    const dosesTaken = todaySchedules.filter((s) => s.taken).length;
    const adherenceRate = totalSchedules > 0 ? Math.round((dosesTaken / totalSchedules) * 100) : 100;

    return {
      totalSavingsPKR,
      interactionsPrevented,
      highRiskAlerts,
      totalRecords,
      totalPatients,
      adherenceRate,
      dosesTaken,
      totalDoses: totalSchedules,
    };
  }
}
