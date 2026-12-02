import fs from "fs";
import os from "os";
import path from "path";
import {
  AppDatabase,
  PatientProfile,
  DocumentAnalysisResult,
  MedicationScheduleItem,
  ChatMessage,
  ClinicalAuditLogEntry
} from "./types";

function getTmpDbPath(): string {
  const tmpBase = fs.existsSync("/tmp") ? "/tmp" : os.tmpdir();
  return path.join(tmpBase, "sehatscribe-db.json");
}

// Determine safe writable storage path across local, Cloud Run, Docker, and Vercel serverless environments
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
      notes: "Take immediately after breakfast and dinner for blood sugar control"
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
      notes: "Cardioprotective low-dose aspirin. Caution: NSAIDs cause stomach bleeding risk!"
    }
  ],
  createdAt: "2026-01-15T10:00:00.000Z"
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
    city: "Karachi"
  },
  biomarkers: [
    {
      name: "Fasting Blood Sugar (FBS)",
      value: 148,
      unit: "mg/dL",
      normalMin: 70,
      normalMax: 100,
      status: "High",
      interpretation: {
        en: "Elevated fasting blood sugar indicating diabetic glycemic fluctuation.",
        roman_urdu: "Khali pait sugar 148 mg/dL hai jo normal (100) se zyada hai.",
        urdu: "خالی پیٹ بلڈ شوگر 148 ہے جو نارمل حد (100) سے زیادہ ہے۔"
      }
    },
    {
      name: "HbA1c (Glycated Hemoglobin)",
      value: 7.9,
      unit: "%",
      normalMin: 4.0,
      normalMax: 5.7,
      status: "High",
      interpretation: {
        en: "Suboptimal 3-month glycemic control. Recommended target is below 7.0%.",
        roman_urdu: "Pichlay 3 mahinon ki sugar ka ausat 7.9% hai. Doctor se rabta karein.",
        urdu: "پچھلے تین مہینوں کی اوسط شوگر 7.9 فیصد ہے جو ذیابیطس کنٹرول بہتر کرنے کی متقاضی ہے۔"
      }
    },
    {
      name: "Serum Creatinine",
      value: 0.9,
      unit: "mg/dL",
      normalMin: 0.6,
      normalMax: 1.2,
      status: "Normal",
      interpretation: {
        en: "Normal kidney function marker.",
        roman_urdu: "Gurdon ki karkardagi bilkul theek aur normal hai.",
        urdu: "گردوں کا افعال (کریٹینین) بالکل درست اور معمول کے مطابق ہے۔"
      }
    }
  ],
  redFlags: [
    {
      level: "WARNING",
      title: {
        en: "Uncontrolled Blood Sugar Levels",
        roman_urdu: "Khoon Mein Sugar Ka Zyada Hona",
        urdu: "خون میں شوگر کی غیر متوازن سطح"
      },
      details: {
        en: "HbA1c 7.9% shows prolonged hyperglycemia despite daily Glucophage.",
        roman_urdu: "HbA1c 7.9% hai, doctor Glucophage ki dose barha ya tabdeel kar sakte hain.",
        urdu: "ایچ بی اے ون سی 7.9 فیصد بتاتا ہے کہ شوگر کی دوا میں ممکنہ ردوبدل درکار ہو سکتا ہے۔"
      },
      actionRequired: {
        en: "Share this lab report with Dr. Tariq during next follow-up.",
        roman_urdu: "Apne maahir-e-amraaz-e-ziyabetes se naye mashwaray ke liye milien.",
        urdu: "اپنے معالج سے جلد رجوع فرمائیں۔"
      }
    }
  ],
  doctorQuestions: {
    en: [
      "Should we adjust Glucophage dosage to reach an HbA1c below 7%?",
      "Is an eye or diabetic foot exam due this quarter?",
      "Are there dietary carbs we should further curtail?"
    ],
    roman_urdu: [
      "Kya sugar behtar karne ke liye Glucophage ki miqdar badalni chahiye?",
      "Kya aankhon aur paon ka muaina karwana zaroori hai?",
      "Khanay peenay mein mazeed kya parhez karna chahiye?"
    ],
    urdu: [
      "کیا شوگر 7 فیصد سے کم لانے کے لیے دوا کی مقدار بڑھانی ہوگی؟",
      "کیا ذیابیطس کے باعث آنکھوں اور پاؤں کا معائنہ درکار ہے؟",
      "غذا میں کون سی مزید احتیاطی تدابیر اختیار کی جائیں؟"
    ]
  },
  summary: {
    en: "Ammi's previous Chughtai lab report shows kidneys are healthy, but blood sugar (HbA1c 7.9%) requires ongoing dietary discipline and doctor check-in.",
    roman_urdu: "Ammi ki pichli Chughtai report ke mutabiq gurday theek hain magar sugar 7.9% hai jis par nazar rakhna zaroori hai.",
    urdu: "امی کی سابقہ چغتائی لیب رپورٹ کے مطابق گردے نارمل ہیں تاہم تین ماہ کی شوگر 7.9 فیصد ہے جس پر پرہیز اور ڈاکٹر سے مشاورت ضروری ہے۔"
  },
  rawAnalysisTimestamp: "2026-02-01T11:30:00.000Z",
  prescriptionVersion: "v1"
};

function getSeedScheduleItems(): MedicationScheduleItem[] {
  const today = new Date().toISOString().split("T")[0];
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
      date: today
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
      date: today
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
      date: today
    }
  ];
}

function seedDatabase(): AppDatabase {
  return {
    patients: [DEFAULT_PATIENT_SALMA],
    records: [DEFAULT_RECORD_PAST],
    schedules: getSeedScheduleItems(),
    chatHistory: {
      "patient-ammi-salma": [
        {
          id: "seed-msg-1",
          role: "assistant",
          content: "Assalam-o-Alaikum! Main SehatScribe AI hoon. Ammi (Salma Bibi) ke adwiyat ya lab reports ke hawalay se koi bhi sawal poochiye — Urdu, Roman Urdu, ya English mein.",
          language: "roman_urdu",
          timestamp: "2026-02-01T12:00:00.000Z"
        }
      ]
    },
    auditLogs: []
  };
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

let inMemoryFallbackDb: AppDatabase | null = null;

export class SehatDatabase {
  private static readRaw(): AppDatabase {
    const filePath = getDbFilePath();
    try {
      if (!fs.existsSync(filePath)) {
        const seeded = inMemoryFallbackDb ?? seedDatabase();
        this.writeRaw(seeded);
        return seeded;
      }
      const data = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(data);
      if (!isValidDatabase(parsed)) {
        const seeded = seedDatabase();
        this.writeRaw(seeded);
        return seeded;
      }
      if (!Array.isArray(parsed.auditLogs)) {
        parsed.auditLogs = [];
      }
      inMemoryFallbackDb = parsed;
      return parsed;
    } catch (err) {
      console.warn("DB read warning, re-seeding safely:", err);
      const seeded = inMemoryFallbackDb ?? seedDatabase();
      inMemoryFallbackDb = seeded;
      this.writeRaw(seeded);
      return seeded;
    }
  }

  private static writeRaw(db: AppDatabase): void {
    inMemoryFallbackDb = db;
    const primaryPath = getDbFilePath();
    const targets = primaryPath === getTmpDbPath() ? [primaryPath] : [primaryPath, getTmpDbPath()];
    const serialized = JSON.stringify(db, null, 2);

    for (const filePath of targets) {
      try {
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpFile, serialized, "utf-8");
        try {
          fs.renameSync(tmpFile, filePath);
        } catch {
          // Cross-device or Windows rename fallback
          fs.writeFileSync(filePath, serialized, "utf-8");
          if (fs.existsSync(tmpFile)) {
            fs.unlinkSync(tmpFile);
          }
        }
        return;
      } catch (err) {
        console.warn(`DB write fallback from ${filePath}:`, err);
      }
    }
  }

  // Patients
  static getPatients(): PatientProfile[] {
    return this.readRaw().patients;
  }

  static getPatientById(id: string): PatientProfile | undefined {
    return this.readRaw().patients.find((p) => p.id === id);
  }

  static addPatient(patient: PatientProfile): void {
    const db = this.readRaw();
    const existingIdx = db.patients.findIndex((p) => p.id === patient.id);
    if (existingIdx >= 0) {
      db.patients[existingIdx] = patient;
    } else {
      db.patients.push(patient);
    }
    this.writeRaw(db);
  }

  static updatePatientMedications(patientId: string, newMedications: PatientProfile["activeMedications"]): void {
    const db = this.readRaw();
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
      this.writeRaw(db);
    }
  }

  static updatePatientAllergies(patientId: string, allergies: string[]): PatientProfile | null {
    const db = this.readRaw();
    const patient = db.patients.find((p) => p.id === patientId);
    if (!patient) return null;
    patient.allergies = Array.from(
      new Set(allergies.map((a) => a.trim()).filter((a) => a.length > 0))
    );
    this.writeRaw(db);
    return patient;
  }

  // Records / Documents
  static getRecords(patientId?: string): DocumentAnalysisResult[] {
    const db = this.readRaw();
    const list = patientId ? db.records.filter((r) => r.patientId === patientId) : db.records;
    // Backfill explicit prescription versions v1, v2, v3... chronologically for older saved records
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

  static getLatestPrescription(patientId: string, excludeRecordId?: string): DocumentAnalysisResult | undefined {
    const records = this.getRecords(patientId)
      .filter((r) => r.documentType === "prescription" && r.id !== excludeRecordId)
      .sort((a, b) => new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime());
    return records[0];
  }

  static getNextPrescriptionVersion(patientId: string): string {
    const rxCount = this.getRecords(patientId).filter((r) => r.documentType === "prescription").length;
    return `v${rxCount + 1}`;
  }

  static getRecordById(id: string): DocumentAnalysisResult | undefined {
    return this.readRaw().records.find((r) => r.id === id);
  }

  static saveRecord(record: DocumentAnalysisResult): void {
    const db = this.readRaw();
    const existingIdx = db.records.findIndex((r) => r.id === record.id);
    if (existingIdx >= 0) {
      db.records[existingIdx] = record;
    } else {
      if (record.documentType === "prescription" && !record.prescriptionVersion) {
        const rxCount = db.records.filter(
          (r) => r.patientId === record.patientId && r.documentType === "prescription"
        ).length;
        record.prescriptionVersion = `v${rxCount + 1}`;
      }
      db.records.unshift(record);
    }
    this.writeRaw(db);
  }

  // Medication Schedule
  static getSchedule(patientId: string, date?: string): MedicationScheduleItem[] {
    const db = this.readRaw();
    const targetDate = date || new Date().toISOString().split("T")[0];
    return db.schedules.filter((s) => s.patientId === patientId && s.date === targetDate);
  }

  static getAllSchedules(patientId: string): MedicationScheduleItem[] {
    return this.readRaw().schedules.filter((s) => s.patientId === patientId);
  }

  static saveScheduleItems(items: MedicationScheduleItem[]): void {
    const db = this.readRaw();
    for (const item of items) {
      const idx = db.schedules.findIndex((s) => s.id === item.id);
      if (idx >= 0) {
        db.schedules[idx] = item;
      } else {
        db.schedules.push(item);
      }
    }
    this.writeRaw(db);
  }

  static toggleScheduleItem(id: string): MedicationScheduleItem | null {
    const db = this.readRaw();
    const item = db.schedules.find((s) => s.id === id);
    if (item) {
      item.taken = !item.taken;
      item.takenAt = item.taken ? new Date().toISOString() : undefined;
      this.writeRaw(db);
      return item;
    }
    return null;
  }

  static markScheduleSlotTaken(
    patientId: string,
    slot: "subah" | "dopehar" | "shaam" | "raat",
    date?: string
  ): MedicationScheduleItem[] {
    const db = this.readRaw();
    const targetDate = date || new Date().toISOString().split("T")[0];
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
      this.writeRaw(db);
    }
    return updated;
  }

  // Chat History
  static getChatHistory(patientId: string): ChatMessage[] {
    return this.readRaw().chatHistory[patientId] || [];
  }

  static appendChatMessage(patientId: string, message: ChatMessage): void {
    const db = this.readRaw();
    if (!db.chatHistory[patientId]) {
      db.chatHistory[patientId] = [];
    }
    db.chatHistory[patientId].push(message);
    this.writeRaw(db);
  }

  // Clinical Audit Log (Pharmacist HITL & Sign-offs)
  static getAuditLogs(patientId?: string): ClinicalAuditLogEntry[] {
    const db = this.readRaw();
    const logs = db.auditLogs || [];
    if (patientId) {
      return logs.filter((l) => l.patientId === patientId);
    }
    return logs;
  }

  static appendAuditLog(entry: ClinicalAuditLogEntry): void {
    const db = this.readRaw();
    if (!Array.isArray(db.auditLogs)) {
      db.auditLogs = [];
    }
    db.auditLogs.unshift(entry);
    this.writeRaw(db);
  }

  static approveRecordSignOff(
    recordId: string,
    patientId: string,
    reviewerName = "Dr. Ayesha Khan, PharmD"
  ): DocumentAnalysisResult | null {
    const db = this.readRaw();
    const record = db.records.find((r) => r.id === recordId);
    if (!record) return null;

    const nowIso = new Date().toISOString();
    record.pharmacistReview = {
      status: "approved",
      reviewedAt: nowIso,
      reviewedBy: reviewerName
    };

    if (!Array.isArray(db.auditLogs)) {
      db.auditLogs = [];
    }
    db.auditLogs.unshift({
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      recordId,
      patientId,
      actorRole: "pharmacist",
      action: "approved_signoff",
      summary: `Pharmacist (${reviewerName}) approved & signed off clinical record ${recordId}.`,
      timestamp: nowIso
    });

    this.writeRaw(db);
    return record;
  }

  // Metrics for Impact Dashboard
  static getImpactMetrics() {
    const db = this.readRaw();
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
        highRiskAlerts += r.redFlags.filter((f) => f.level === "EMERGENCY" || f.level === "WARNING").length;
      }
    }

    const totalRecords = db.records.length;
    const totalPatients = db.patients.length;
    const totalSchedules = db.schedules.length;
    const dosesTaken = db.schedules.filter((s) => s.taken).length;
    const adherenceRate = totalSchedules > 0 ? Math.round((dosesTaken / totalSchedules) * 100) : 100;

    return {
      totalSavingsPKR,
      interactionsPrevented,
      highRiskAlerts,
      totalRecords,
      totalPatients,
      adherenceRate,
      dosesTaken,
      totalDoses: totalSchedules
    };
  }
}
