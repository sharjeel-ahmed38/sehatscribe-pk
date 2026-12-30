"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  UserPlus,
  CheckCircle2,
  Pencil,
  ShieldAlert,
  Phone,
  Pill,
  FileText,
  FlaskConical,
  AlertTriangle,
  Baby,
  HeartPulse,
  Save,
  X
} from "lucide-react";
import { useAccessibility } from "@/lib/accessibilityContext";
import { useToast } from "@/lib/toastContext";
import { getLocalizedGender, getLocalizedRelationship, getTranslations } from "@/lib/i18n";
import {
  localizeAllergy,
  localizeCondition,
  localizeFrequency,
  localizePatientName,
  localizePatientShortName,
  localizePersonName
} from "@/lib/clinicalUrdu";
import { DocumentAnalysisResult, PatientProfile, PregnancyStatus } from "@/lib/types";
import { LabTrendsCard } from "./LabTrendsCard";

function splitCsv(val: string): string[] {
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export const PatientsView: React.FC = () => {
  const {
    patients,
    activePatientId,
    setActivePatientId,
    refreshPatients,
    language
  } = useAccessibility();
  const { showToast } = useToast();
  const t = getTranslations(language);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [records, setRecords] = useState<DocumentAnalysisResult[]>([]);

  // Registration Form State
  const [regName, setRegName] = useState("");
  const [regAge, setRegAge] = useState("45");
  const [regGender, setRegGender] = useState<PatientProfile["gender"]>("female");
  const [regRel, setRegRel] = useState("Family Member");
  const [regPregnancy, setRegPregnancy] = useState<PregnancyStatus>("none");
  const [regRenal, setRegRenal] = useState(false);
  const [regHepatic, setRegHepatic] = useState(false);
  const [regConditions, setRegConditions] = useState("");
  const [regAllergies, setRegAllergies] = useState("");
  const [regEmergName, setRegEmergName] = useState("");
  const [regEmergPhone, setRegEmergPhone] = useState("");
  const [regEmergRel, setRegEmergRel] = useState("");

  // Edit Form State
  const [editName, setEditName] = useState("");
  const [editAge, setEditAge] = useState("");
  const [editGender, setEditGender] = useState<PatientProfile["gender"]>("female");
  const [editRel, setEditRel] = useState("");
  const [editPregnancy, setEditPregnancy] = useState<PregnancyStatus>("none");
  const [editRenal, setEditRenal] = useState(false);
  const [editHepatic, setEditHepatic] = useState(false);
  const [editConditions, setEditConditions] = useState("");
  const [editAllergies, setEditAllergies] = useState("");
  const [editEmergName, setEditEmergName] = useState("");
  const [editEmergPhone, setEditEmergPhone] = useState("");
  const [editEmergRel, setEditEmergRel] = useState("");

  const effectiveSelectedPatient = useMemo(() => {
    const targetId = selectedId || activePatientId;
    return (
      patients.find((p) => p.id === targetId) ||
      patients.find((p) => p.id === activePatientId) ||
      patients[0] ||
      null
    );
  }, [patients, selectedId, activePatientId]);

  useEffect(() => {
    if (!effectiveSelectedPatient) return;
    let cancelled = false;
    fetch(`/api/db?type=records&patientId=${encodeURIComponent(effectiveSelectedPatient.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.records)) {
          const sorted = [...data.records].sort(
            (a: DocumentAnalysisResult, b: DocumentAnalysisResult) =>
              new Date(b.rawAnalysisTimestamp).getTime() - new Date(a.rawAnalysisTimestamp).getTime()
          );
          setRecords(sorted);
        }
      })
      .catch(() => {
        // Non-blocking timeline load
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveSelectedPatient]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return patients;
    return patients.filter((p) => {
      const haystack = [
        p.name,
        p.relationship,
        ...p.allergies,
        ...p.chronicConditions,
        ...p.activeMedications.map((m) => m.name)
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [patients, searchQuery]);

  const duplicateRegMatch = useMemo(() => {
    const cleanName = regName.trim().toLowerCase();
    const numericAge = parseInt(regAge, 10);
    if (!cleanName || Number.isNaN(numericAge)) return null;
    return (
      patients.find(
        (p) => p.name.trim().toLowerCase() === cleanName && p.age === numericAge
      ) || null
    );
  }, [patients, regName, regAge]);

  const startEditingProfile = (p: PatientProfile) => {
    setEditName(p.name);
    setEditAge(String(p.age));
    setEditGender(p.gender);
    setEditRel(p.relationship);
    setEditPregnancy(p.pregnancyStatus || (p.isPregnant ? "pregnant" : "none"));
    setEditRenal(Boolean(p.renalImpairment));
    setEditHepatic(Boolean(p.hepaticImpairment));
    setEditConditions(p.chronicConditions.join(", "));
    setEditAllergies(p.allergies.join(", "));
    setEditEmergName(p.emergencyContact?.name || "");
    setEditEmergPhone(p.emergencyContact?.phone || "");
    setEditEmergRel(p.emergencyContact?.relationship || "");
    setIsEditing(true);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAge = parseInt(regAge, 10);
    if (!regName.trim() || Number.isNaN(numericAge) || numericAge < 0 || numericAge > 130) {
      showToast({
        variant: "error",
        title: "Validation Error",
        message: "Please enter a valid patient name and age (0–130)."
      });
      return;
    }

    const slug = regName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 32);
    const newId = `patient-${slug || "member"}-${Date.now().toString(36)}`;

    const newPatient: PatientProfile = {
      id: newId,
      name: regName.trim(),
      age: numericAge,
      gender: regGender,
      relationship: regRel.trim() || "Family Member",
      allergies: splitCsv(regAllergies),
      chronicConditions: splitCsv(regConditions),
      activeMedications: [],
      pregnancyStatus: regPregnancy,
      isPregnant: regPregnancy === "pregnant",
      renalImpairment: regRenal,
      hepaticImpairment: regHepatic,
      ...(regEmergName.trim() && regEmergPhone.trim()
        ? {
            emergencyContact: {
              name: regEmergName.trim(),
              phone: regEmergPhone.trim(),
              relationship: regEmergRel.trim() || "Caregiver"
            }
          }
        : {}),
      createdAt: new Date().toISOString()
    };

    setSaving(true);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "createPatient", patient: newPatient })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data?.error || `Failed to register patient (HTTP ${res.status}).`);
      }

      await refreshPatients();
      setSelectedId(newId);
      setActivePatientId(newId);
      setShowRegister(false);
      setRegName("");
      setRegConditions("");
      setRegAllergies("");
      setRegEmergName("");
      setRegEmergPhone("");
      setRegEmergRel("");
      showToast({
        variant: "success",
        title: "Patient Registered",
        message: `${newPatient.name} (${newPatient.age}y) added and selected.`
      });
    } catch (err: unknown) {
      showToast({
        variant: "error",
        title: "Registration Failed",
        message: err instanceof Error ? err.message : "Could not save new patient profile."
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSelectedPatient) return;
    const numericAge = parseInt(editAge, 10);
    if (!editName.trim() || Number.isNaN(numericAge) || numericAge < 0 || numericAge > 130) {
      showToast({
        variant: "error",
        title: "Validation Error",
        message: "Please provide a valid patient name and age."
      });
      return;
    }

    const updatedPatient: PatientProfile = {
      ...effectiveSelectedPatient,
      name: editName.trim(),
      age: numericAge,
      gender: editGender,
      relationship: editRel.trim() || "Family Member",
      pregnancyStatus: editPregnancy,
      isPregnant: editPregnancy === "pregnant",
      renalImpairment: editRenal,
      hepaticImpairment: editHepatic,
      chronicConditions: splitCsv(editConditions),
      allergies: splitCsv(editAllergies),
      ...(editEmergName.trim() && editEmergPhone.trim()
        ? {
            emergencyContact: {
              name: editEmergName.trim(),
              phone: editEmergPhone.trim(),
              relationship: editEmergRel.trim() || "Caregiver"
            }
          }
        : { emergencyContact: undefined })
    };

    setSaving(true);
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updatePatient", patient: updatedPatient })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data?.error || `Failed to update profile (HTTP ${res.status}).`);
      }

      await refreshPatients();
      setIsEditing(false);
      showToast({
        variant: "success",
        title: "Profile Updated",
        message: `${updatedPatient.name} medical profile saved.`
      });
    } catch (err: unknown) {
      showToast({
        variant: "error",
        title: "Update Failed",
        message: err instanceof Error ? err.message : "Could not save profile changes."
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-start">
      {/* Top Header Banner */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0D9488] dark:text-teal-300 uppercase tracking-wider">
            <Users className="w-4 h-4 shrink-0" />
            <span>{t.patients.title}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            {t.patients.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRegister((prev) => !prev)}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold shadow-xs transition-colors shrink-0 leading-normal ${language === "urdu" ? "text-[13px] sm:text-sm" : "text-xs sm:text-sm"}`}
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>{showRegister ? t.patients.cancelRegister : t.patients.registerBtn}</span>
        </button>
      </div>

      {/* + Register New Patient Drawer / Form */}
      {showRegister && (
        <form
          onSubmit={handleRegisterSubmit}
          className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-teal-300 dark:border-teal-800 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-3">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t.patients.registerBtn}
            </h3>
            <button
              type="button"
              onClick={() => setShowRegister(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {duplicateRegMatch && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {t.patients.duplicateWarning} (<bdi dir="ltr">{duplicateRegMatch.name}, {duplicateRegMatch.age}y</bdi>)
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.fullNameLabel}
              </label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Bilal Raza"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.ageLabel}
              </label>
              <input
                type="number"
                required
                min={0}
                max={130}
                value={regAge}
                onChange={(e) => setRegAge(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.genderLabel}
              </label>
              <select
                value={regGender}
                onChange={(e) => setRegGender(e.target.value as PatientProfile["gender"])}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              >
                <option value="female">{t.patients.genderOptions.female}</option>
                <option value="male">{t.patients.genderOptions.male}</option>
                <option value="other">{t.patients.genderOptions.other}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.relationshipLabel}
              </label>
              <input
                type="text"
                required
                value={regRel}
                onChange={(e) => setRegRel(e.target.value)}
                placeholder="Mother / Father / Child"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.pregnancyLabel}
              </label>
              <select
                value={regPregnancy}
                onChange={(e) => setRegPregnancy(e.target.value as PregnancyStatus)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              >
                <option value="none">{t.patients.pregnancyOptions.none}</option>
                <option value="pregnant">{t.patients.pregnancyOptions.pregnant}</option>
                <option value="lactating">{t.patients.pregnancyOptions.lactating}</option>
                <option value="not_applicable">{t.patients.pregnancyOptions.not_applicable}</option>
              </select>
            </div>

            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer self-end">
              <input
                type="checkbox"
                checked={regRenal}
                onChange={(e) => setRegRenal(e.target.checked)}
                className="rounded border-slate-300 text-[#0D9488]"
              />
              <span className="font-semibold text-slate-700 dark:text-slate-200">{t.patients.renalFlag}</span>
            </label>

            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer self-end">
              <input
                type="checkbox"
                checked={regHepatic}
                onChange={(e) => setRegHepatic(e.target.checked)}
                className="rounded border-slate-300 text-[#0D9488]"
              />
              <span className="font-semibold text-slate-700 dark:text-slate-200">{t.patients.hepaticFlag}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.conditionsLabel}
              </label>
              <input
                type="text"
                value={regConditions}
                onChange={(e) => setRegConditions(e.target.value)}
                placeholder="Type 2 Diabetes, Hypertension, CKD Stage 2"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.allergiesLabel}
              </label>
              <input
                type="text"
                value={regAllergies}
                onChange={(e) => setRegAllergies(e.target.value)}
                placeholder="Penicillin, Sulfa Drugs, NSAID"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.emergencyNameLabel}
              </label>
              <input
                type="text"
                value={regEmergName}
                onChange={(e) => setRegEmergName(e.target.value)}
                placeholder="Contact Name"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.emergencyPhoneLabel}
              </label>
              <input
                type="text"
                value={regEmergPhone}
                onChange={(e) => setRegEmergPhone(e.target.value)}
                placeholder="+92-300-XXXXXXX"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                {t.patients.emergencyRelLabel}
              </label>
              <input
                type="text"
                value={regEmergRel}
                onChange={(e) => setRegEmergRel(e.target.value)}
                placeholder="Son / Spouse"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? t.patients.saving : t.patients.saveProfileBtn}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search Bar + Split Roster / Full Profile View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 4 Cols: Live Search + Seeded & Registered Patients */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.patients.searchPlaceholder}
              className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="space-y-2.5">
            {filteredPatients.map((p) => {
              const isSelected = effectiveSelectedPatient?.id === p.id;
              const isActiveWorkspace = activePatientId === p.id;
              const isPreg = p.pregnancyStatus === "pregnant" || p.isPregnant;
              return (
                <div
                  key={p.id}
                  onClick={() => {
                    setSelectedId(p.id);
                    setIsEditing(false);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setSelectedId(p.id);
                      setIsEditing(false);
                    }
                  }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-2 ${
                    isSelected
                      ? "bg-teal-50/70 dark:bg-teal-950/35 border-[#0D9488] dark:border-teal-600 shadow-xs"
                      : "bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] hover:border-teal-300 dark:hover:border-teal-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className={`font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate ${language === "urdu" ? "text-[15px]" : "text-sm"}`}>
                        {localizePatientName(p.name, language)}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{t.patients.ageSummary(p.age)}</span>
                        {" • "}
                        <span>{getLocalizedGender(p.gender, language)}</span>
                        {" • "}
                        <span>{getLocalizedRelationship(p.relationship, language)}</span>
                      </p>
                    </div>

                    {isActiveWorkspace && (
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold bg-[#0D9488] text-white shrink-0 leading-normal ${language === "urdu" ? "text-xs" : "text-[10px]"}`}>
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>{t.patients.activeProfileBadge}</span>
                      </span>
                    )}
                  </div>

                  <div className={`flex flex-wrap gap-1.5 font-bold ${language === "urdu" ? "text-xs" : "text-[10px]"}`}>
                    {isPreg && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800 leading-normal">
                        <Baby className="w-3 h-3 shrink-0" />
                        <span>{t.patients.pregnantBadge}</span>
                      </span>
                    )}
                    {p.renalImpairment && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 leading-normal">
                        {t.patients.renalBadge}
                      </span>
                    )}
                    {p.hepaticImpairment && (
                      <span className="px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/60 text-orange-800 dark:text-orange-200 border border-orange-200 dark:border-orange-800 leading-normal">
                        {t.patients.hepaticBadge}
                      </span>
                    )}
                    {p.allergies.length > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 leading-normal">
                        {t.patients.allergyCountBadge(p.allergies.length)}
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 leading-normal">
                      {t.patients.medCountBadge(p.activeMedications.length)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 8 Cols: Complete Medical Profile, Edit Drawer, Lab Trends & Chronological Timeline */}
        {effectiveSelectedPatient && (
          <div className="lg:col-span-8 space-y-6 min-w-0">
            <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
                    {localizePatientName(effectiveSelectedPatient.name, language)}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{t.patients.ageSummary(effectiveSelectedPatient.age)}</span>
                    {" • "}
                    <span>{getLocalizedGender(effectiveSelectedPatient.gender, language)}</span>
                    {" • "}
                    <span>{getLocalizedRelationship(effectiveSelectedPatient.relationship, language)}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activePatientId !== effectiveSelectedPatient.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePatientId(effectiveSelectedPatient.id);
                        showToast({
                          variant: "success",
                          title: "Active Patient Switched",
                          message: `Now running safety checks & schedule for ${effectiveSelectedPatient.name}.`
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-bold transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.patients.setActiveBtn}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      isEditing ? setIsEditing(false) : startEditingProfile(effectiveSelectedPatient)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
                    <span>{isEditing ? t.common.cancel : t.patients.editProfileBtn}</span>
                  </button>
                </div>
              </div>

              {isEditing ? (
                <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.fullNameLabel}</label>
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.ageLabel}</label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={130}
                        value={editAge}
                        onChange={(e) => setEditAge(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.genderLabel}</label>
                      <select
                        value={editGender}
                        onChange={(e) => setEditGender(e.target.value as PatientProfile["gender"])}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      >
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.relationshipLabel}</label>
                      <input
                        type="text"
                        required
                        value={editRel}
                        onChange={(e) => setEditRel(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.pregnancyLabel}</label>
                      <select
                        value={editPregnancy}
                        onChange={(e) => setEditPregnancy(e.target.value as PregnancyStatus)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      >
                        <option value="none">{t.patients.pregnancyOptions.none}</option>
                        <option value="pregnant">{t.patients.pregnancyOptions.pregnant}</option>
                        <option value="lactating">{t.patients.pregnancyOptions.lactating}</option>
                        <option value="not_applicable">{t.patients.pregnancyOptions.not_applicable}</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] self-end">
                      <input type="checkbox" checked={editRenal} onChange={(e) => setEditRenal(e.target.checked)} />
                      <span className="font-semibold">{t.patients.renalFlag}</span>
                    </label>
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] self-end">
                      <input type="checkbox" checked={editHepatic} onChange={(e) => setEditHepatic(e.target.checked)} />
                      <span className="font-semibold">{t.patients.hepaticFlag}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.conditionsLabel}</label>
                      <input
                        type="text"
                        value={editConditions}
                        onChange={(e) => setEditConditions(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.allergiesLabel}</label>
                      <input
                        type="text"
                        value={editAllergies}
                        onChange={(e) => setEditAllergies(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.emergencyNameLabel}</label>
                      <input
                        type="text"
                        value={editEmergName}
                        onChange={(e) => setEditEmergName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.emergencyPhoneLabel}</label>
                      <input
                        type="text"
                        value={editEmergPhone}
                        onChange={(e) => setEditEmergPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">{t.patients.emergencyRelLabel}</label>
                      <input
                        type="text"
                        value={editEmergRel}
                        onChange={(e) => setEditEmergRel(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{saving ? t.patients.saving : t.patients.saveProfileBtn}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 text-xs">
                  {/* Clinical Flags Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1.5">
                      <span className="font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span>{t.patients.conditionsCardTitle}</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {effectiveSelectedPatient.chronicConditions.length === 0 ? (
                          <span className="text-slate-500">{t.common.noneRecorded}</span>
                        ) : (
                          effectiveSelectedPatient.chronicConditions.map((c) => (
                            <span
                              key={c}
                              className={`px-2.5 py-1 rounded-full bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] font-semibold leading-normal ${language === "urdu" ? "text-[13px]" : "text-xs"}`}
                            >
                              {localizeCondition(c, language)}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 space-y-1.5">
                      <span className="font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.patients.allergiesCardTitle}</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {effectiveSelectedPatient.allergies.length === 0 ? (
                          <span className="text-slate-500">{t.common.noneRecorded}</span>
                        ) : (
                          effectiveSelectedPatient.allergies.map((a) => (
                            <span
                              key={a}
                              className={`px-2.5 py-1 rounded-full bg-white dark:bg-[#111827] border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-semibold leading-normal ${language === "urdu" ? "text-[13px]" : "text-xs"}`}
                            >
                              {localizeAllergy(a, language)}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1.5">
                      <span className="font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400 shrink-0" />
                        <span>{t.patients.emergencyCardTitle}</span>
                      </span>
                      {effectiveSelectedPatient.emergencyContact ? (
                        <div className="space-y-1">
                          <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9] text-sm leading-normal">
                            {localizePersonName(effectiveSelectedPatient.emergencyContact.name, language)}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 leading-normal">
                            {getLocalizedRelationship(
                              effectiveSelectedPatient.emergencyContact.relationship,
                              language
                            )}
                          </div>
                          <div className="pt-0.5">
                            <span
                              dir="ltr"
                              className="inline-block font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              {effectiveSelectedPatient.emergencyContact.phone}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-slate-500">{t.common.noneRecorded}</p>
                      )}
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {(effectiveSelectedPatient.pregnancyStatus === "pregnant" ||
                          effectiveSelectedPatient.isPregnant) && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-900 dark:text-purple-200 font-bold text-[10px]">
                            {t.patients.pregnancyPrecautionsBadge}
                          </span>
                        )}
                        {effectiveSelectedPatient.renalImpairment && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 font-bold text-[10px]">
                            {t.patients.renalWatchBadge}
                          </span>
                        )}
                        {effectiveSelectedPatient.hepaticImpairment && (
                          <span className="px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-900 dark:text-orange-200 font-bold text-[10px]">
                            {t.patients.hepaticBadge}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Active Medications */}
                  <div className="space-y-2">
                    <h4 className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-[#0D9488] dark:text-teal-400" />
                      <span>{t.patients.activeMedsTitle}</span>
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {effectiveSelectedPatient.activeMedications.length === 0 ? (
                        <span className="text-slate-500">{t.common.noneRecorded}</span>
                      ) : (
                        effectiveSelectedPatient.activeMedications.map((med) => (
                          <div
                            key={med.id}
                            className="px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] inline-flex flex-wrap items-center gap-2"
                          >
                            <bdi
                              dir="ltr"
                              className="px-2 py-0.5 rounded-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] font-bold text-xs text-[#0F172A] dark:text-[#F1F5F9]"
                            >
                              {med.name} {med.dosage}
                            </bdi>
                            <span className={language === "urdu" ? "text-[13px] font-medium text-slate-700 dark:text-slate-200 leading-normal" : "text-xs text-slate-500 dark:text-slate-400"}>
                              {localizeFrequency(med.frequency, language)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Recharts Biomarker Trends */}
            <LabTrendsCard
              patientId={effectiveSelectedPatient.id}
              patientName={localizePatientShortName(effectiveSelectedPatient.name, language)}
            />

            {/* Chronological Timeline of Prescriptions & Lab Reports */}
            <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#1E293B] shadow-2xs space-y-3">
              <h4 className="font-bold text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                {t.patients.timelineTitle}
              </h4>
              {records.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.patients.noTimelineRecords}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {records.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-[#0D9488] dark:text-teal-400 shrink-0">
                          {rec.documentType === "prescription" ? (
                            <FileText className="w-4 h-4" />
                          ) : (
                            <FlaskConical className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                              <bdi dir="ltr">
                                {rec.doctorOrLabInfo?.clinicOrLabName || rec.documentType}
                              </bdi>
                            </span>
                            {rec.prescriptionVersion && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-50 dark:bg-teal-950/60 text-[#0D9488] dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                <bdi dir="ltr">{rec.prescriptionVersion}</bdi>
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                            {rec.summary[language] || rec.summary.en}
                          </p>
                        </div>
                      </div>

                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        <bdi dir="ltr">
                          {rec.doctorOrLabInfo?.date || rec.rawAnalysisTimestamp.slice(0, 10)}
                        </bdi>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
