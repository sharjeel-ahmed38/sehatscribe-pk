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

function seedDatabase(): AppDatabase {
  return {
    patients: [DEFAULT_PATIENT_SALMA],
    records: [DEFAULT_RECORD_RX_V2, DEFAULT_RECORD_PAST, DEFAULT_RECORD_RX_V1],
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
  if (!db.patients.some((p) => p.id === "patient-ammi-salma")) {
    return false;
  }
  const existingIds = new Set(db.records.map((r) => r.id));
  const rxCount = db.records.filter(
    (r) => r.patientId === "patient-ammi-salma" && r.documentType === "prescription"
  ).length;
  if (rxCount < 2) {
    if (!existingIds.has(DEFAULT_RECORD_RX_V1.id)) {
      db.records.push(DEFAULT_RECORD_RX_V1);
      mutated = true;
    }
    if (!existingIds.has(DEFAULT_RECORD_RX_V2.id)) {
      db.records.unshift(DEFAULT_RECORD_RX_V2);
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
    const existingIdx = db.patients.findIndex((p) => p.id === patient.id);
    if (existingIdx >= 0) {
      db.patients[existingIdx] = patient;
    } else {
      db.patients.push(patient);
    }
    await this.writeRaw(db);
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
      summary: `Pharmacist (${reviewerName}) approved & signed off clinical record ${recordId}.`,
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
