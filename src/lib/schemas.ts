import { z } from "zod";

const SLOT_ENUM = z.enum(["subah", "dopehar", "shaam", "raat"]);
const TIMING_ENUM = z.enum(["before_food", "after_food", "with_food", "anytime"]);

export const AuthRoleBodySchema = z.object({
  role: z.enum(["caregiver", "pharmacist"]),
});

const ActiveMedicationSchema = z.object({
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(140),
  dosage: z.string().trim().min(1).max(80),
  frequency: z.string().trim().min(1).max(80),
  timing: TIMING_ENUM.default("after_food"),
  slots: z.array(SLOT_ENUM).min(1).max(4),
  prescribedBy: z.string().trim().max(120).optional(),
  prescribedDate: z.string().trim().min(4).max(40),
  notes: z.string().trim().max(500).optional(),
});

export const EmergencyContactSchema = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(5).max(30),
  relationship: z.string().trim().min(1).max(60),
});

export const PatientSchema = z.object({
  id: z.string().trim().min(2).max(100),
  name: z.string().trim().min(1).max(120),
  relationship: z.string().trim().min(1).max(60),
  age: z.number().int().min(0).max(130),
  gender: z.enum(["female", "male", "other"]),
  allergies: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  chronicConditions: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  activeMedications: z.array(ActiveMedicationSchema).max(50).default([]),
  pregnancyStatus: z.enum(["not_applicable", "pregnant", "lactating", "none"]).optional(),
  isPregnant: z.boolean().optional(),
  renalImpairment: z.boolean().optional(),
  hepaticImpairment: z.boolean().optional(),
  emergencyContact: EmergencyContactSchema.optional(),
  createdAt: z.string().trim().min(4).max(64).optional(),
});

export const DbPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggleSchedule"),
    scheduleId: z.string().trim().min(1).max(120),
  }),
  z.object({
    action: z.literal("createPatient"),
    patient: PatientSchema,
  }),
  z.object({
    action: z.literal("updatePatient"),
    patient: PatientSchema,
  }),
  z.object({
    action: z.literal("updateAllergies"),
    patientId: z.string().trim().min(1).max(100).default("patient-ammi-salma"),
    allergies: z.array(z.string().trim().min(1).max(80)).max(30),
  }),
  z.object({
    action: z.literal("verifyMedicine"),
    patientId: z.string().trim().min(1).max(100).default("patient-ammi-salma"),
    recordId: z.string().trim().min(1).max(120),
    medicineIndex: z.number().int().min(0).max(100),
    newName: z.string().trim().min(1).max(140),
    newStrength: z.string().trim().max(80).optional().default(""),
    clinicalNote: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal("approveRecord"),
    patientId: z.string().trim().min(1).max(100).default("patient-ammi-salma"),
    recordId: z.string().trim().min(1).max(120),
    reviewerName: z.string().trim().min(2).max(100).optional(),
    clinicalNote: z.string().trim().max(400).optional(),
  }),
  z.object({
    action: z.literal("requestClarification"),
    patientId: z.string().trim().min(1).max(100).default("patient-ammi-salma"),
    recordId: z.string().trim().min(1).max(120),
    reviewerName: z.string().trim().min(2).max(100).optional(),
    clarificationNote: z
      .string()
      .trim()
      .min(5, "Clarification note for doctor review must be at least 5 characters.")
      .max(500),
  }),
]);
