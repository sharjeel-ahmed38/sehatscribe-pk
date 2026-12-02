// Generates genuine high-resolution PNG base64 images rendered onto an HTML5 canvas
// This guarantees Gemini Vision processes genuine image/png documents every time with zero broken external URLs

export function createSamplePrescriptionCanvas(): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve("");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      resolve("");
      return;
    }

    // Prescription Paper Background (medical cream/light clinical tint)
    ctx.fillStyle = "#FAFBF9";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle paper edge border
    ctx.strokeStyle = "#0D9488";
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

    // Clinic Header Banner
    ctx.fillStyle = "#0F766E";
    ctx.fillRect(24, 24, canvas.width - 48, 140);

    // Header Text
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 32px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("DR. KAMRAN AHMED CLINIC", 50, 75);

    ctx.font = "18px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#CCFBF1";
    ctx.fillText("MBBS (Dow), FCPS (Internal Medicine) | PMDC Reg: 44219-K", 50, 105);
    ctx.fillText("Karachi Family Medical Complex, Main Clifton, Karachi | Tel: 021-35876543", 50, 135);

    // Patient Info Bar
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(36, 180, canvas.width - 72, 60);

    ctx.fillStyle = "#1E293B";
    ctx.font = "bold 18px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("PATIENT: Salma Bibi (Ammi)", 55, 217);
    ctx.fillText("AGE: 64 Yrs  |  GENDER: Female", 420, 217);
    ctx.fillText("DATE: 30-Nov-2026", 710, 217);

    // Rx Symbol
    ctx.font = "bold italic 72px 'Georgia', serif";
    ctx.fillStyle = "#0D9488";
    ctx.fillText("Rx", 55, 320);

    // Prescribed Medicines - Handwritten prescription styling
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;

    // Line 1: Augmentin
    ctx.beginPath();
    ctx.moveTo(55, 430);
    ctx.lineTo(840, 430);
    ctx.stroke();

    ctx.font = "bold 28px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#0F172A";
    ctx.fillText("1. Tab. Augmentin 625 mg", 65, 390);
    ctx.font = "italic 22px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("1 Tab BD x 5 Days (After Food / Subah & Raat)", 100, 420);

    // Line 2: Risek
    ctx.beginPath();
    ctx.moveTo(55, 540);
    ctx.lineTo(840, 540);
    ctx.stroke();

    ctx.font = "bold 28px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#0F172A";
    ctx.fillText("2. Cap. Risek 40 mg", 65, 500);
    ctx.font = "italic 22px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("1 Cap OD before breakfast x 14 Days (Subah Khali Pait)", 100, 530);

    // Line 3: Brufen (Triggers interaction with Ammi's Loprin in DB!)
    ctx.beginPath();
    ctx.moveTo(55, 650);
    ctx.lineTo(840, 650);
    ctx.stroke();

    ctx.font = "bold 28px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#0F172A";
    ctx.fillText("3. Tab. Brufen 400 mg", 65, 610);
    ctx.font = "italic 22px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#B91C1C";
    ctx.fillText("1 Tab TDS x 3 Days (For Joint Pain / Subah, Dopehar, Raat)", 100, 640);

    // Clinical advice note
    ctx.font = "18px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#475569";
    ctx.fillText("Adv: Take Risek 30 min before meals. Drink 8-10 glasses of water daily.", 65, 740);
    ctx.fillText("Review in clinic if fever or body aches persist past 3 days.", 65, 770);

    // Doctor Stamp & Signature Box
    ctx.strokeRect(550, 950, 280, 130);
    ctx.font = "italic 24px 'Brush Script MT', cursive, sans-serif";
    ctx.fillStyle = "#1E3A8A";
    ctx.fillText("Dr. Kamran Ahmed", 590, 1010);
    ctx.font = "bold 15px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#0F766E";
    ctx.fillText("SEAL: CLINICAL SPECIALIST", 590, 1045);
    ctx.fillText("KARACHI - PAKISTAN", 590, 1065);

    // Footer
    ctx.font = "13px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText("This prescription generated for DevFest 2026 SehatScribe clinical agent validation.", 55, 1140);

    resolve(canvas.toDataURL("image/png"));
  });
}

export function createSampleLabReportCanvas(): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve("");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      resolve("");
      return;
    }

    // Lab Report Clean White / Clinical blue border
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#0284C7";
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

    // Lab Header
    ctx.fillStyle = "#0369A1";
    ctx.fillRect(24, 24, canvas.width - 48, 120);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 34px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("CHUGHTAI LAB (KARACHI)", 50, 75);

    ctx.font = "17px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillStyle = "#E0F2FE";
    ctx.fillText("ISO 15189 Certified Diagnostic Molecular & Pathology Center", 50, 105);
    ctx.fillText("24/7 Helpline: 03-111-456-789 | Web: www.chughtailab.com", 50, 130);

    // Patient & Specimen Info Table
    ctx.fillStyle = "#F1F5F9";
    ctx.fillRect(36, 160, canvas.width - 72, 90);

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 16px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("PATIENT: Salma Bibi (Ammi)", 55, 195);
    ctx.fillText("AGE/SEX: 64 Yrs / Female", 380, 195);
    ctx.fillText("LAB NO: KHI-994821", 680, 195);

    ctx.fillText("REF BY: Dr. Kamran Ahmed", 55, 230);
    ctx.fillText("SAMPLE: Whole Blood (EDTA/Fluoride)", 380, 230);
    ctx.fillText("DATE: 30-Nov-2026", 680, 230);

    // Department Header
    ctx.fillStyle = "#0284C7";
    ctx.fillRect(36, 270, canvas.width - 72, 35);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 17px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("CLINICAL BIOCHEMISTRY & COMPLETE BLOOD COUNT (CBC)", 55, 294);

    // Table Columns Header
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(36, 320, canvas.width - 72, 40);

    ctx.fillStyle = "#1E293B";
    ctx.font = "bold 16px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("TEST NAME", 55, 345);
    ctx.fillText("OBSERVED VALUE", 360, 345);
    ctx.fillText("UNIT", 530, 345);
    ctx.fillText("REFERENCE RANGE", 680, 345);

    const rows = [
      { name: "HbA1c (Glycated Hemoglobin)", val: "8.6", unit: "%", ref: "4.0 - 5.7 (Target < 7.0)", flag: "HIGH" },
      { name: "Estimated Average Glucose (eAG)", val: "200", unit: "mg/dL", ref: "70 - 126", flag: "HIGH" },
      { name: "Fasting Blood Glucose", val: "192", unit: "mg/dL", ref: "70 - 100", flag: "HIGH" },
      { name: "Hemoglobin (Hb)", val: "9.6", unit: "g/dL", ref: "12.0 - 15.5", flag: "LOW" },
      { name: "Total RBC Count", val: "3.7", unit: "mil/uL", ref: "4.2 - 5.4", flag: "LOW" },
      { name: "Serum Creatinine", val: "0.9", unit: "mg/dL", ref: "0.6 - 1.2", flag: "NORMAL" }
    ];

    let y = 395;
    for (const r of rows) {
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 17px 'Segoe UI', Tahoma, sans-serif";
      ctx.fillText(r.name, 55, y);

      if (r.flag === "HIGH") {
        ctx.fillStyle = "#B91C1C"; // Red bold for high
        ctx.font = "bold 20px 'Segoe UI', Tahoma, sans-serif";
        ctx.fillText(`${r.val}  ▲`, 360, y);
      } else if (r.flag === "LOW") {
        ctx.fillStyle = "#B45309"; // Amber bold for low
        ctx.font = "bold 20px 'Segoe UI', Tahoma, sans-serif";
        ctx.fillText(`${r.val}  ▼`, 360, y);
      } else {
        ctx.fillStyle = "#15803D"; // Green for normal
        ctx.font = "18px 'Segoe UI', Tahoma, sans-serif";
        ctx.fillText(r.val, 360, y);
      }

      ctx.font = "16px 'Segoe UI', Tahoma, sans-serif";
      ctx.fillStyle = "#475569";
      ctx.fillText(r.unit, 530, y);
      ctx.fillText(r.ref, 680, y);

      ctx.strokeStyle = "#E2E8F0";
      ctx.beginPath();
      ctx.moveTo(36, y + 15);
      ctx.lineTo(canvas.width - 36, y + 15);
      ctx.stroke();

      y += 55;
    }

    // Pathologist Notes
    ctx.fillStyle = "#FEF3C7";
    ctx.fillRect(36, 750, canvas.width - 72, 90);
    ctx.strokeStyle = "#F59E0B";
    ctx.strokeRect(36, 750, canvas.width - 72, 90);

    ctx.fillStyle = "#92400E";
    ctx.font = "bold 15px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("PATHOLOGIST COMMENT:", 50, 775);
    ctx.font = "14px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("1. Elevated HbA1c (8.6%) signifies poor glycemic control over preceding 8-12 weeks.", 50, 800);
    ctx.fillText("2. Hemoglobin (9.6 g/dL) reveals microcytic hypochromic picture. Clinical correlation recommended.", 50, 825);

    // Signatures
    ctx.fillStyle = "#0F172A";
    ctx.font = "14px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("Verified by: Dr. Sarah Niazi, M.Phil (Hematology)", 55, 1020);
    ctx.fillText("Chief Pathologist: Prof. Dr. A. S. Chughtai", 520, 1020);

    // Footer
    ctx.fillStyle = "#94A3B8";
    ctx.font = "13px 'Segoe UI', Tahoma, sans-serif";
    ctx.fillText("End of Electronic Diagnostic Report — Validated on Chughtai LIMS System", 55, 1140);

    resolve(canvas.toDataURL("image/png"));
  });
}
