/**
 * Bangladesh RMG HRD Attendance, Late-to-OT Deduction & Sec 108 Payroll Engine
 *
 * Core Factory Rules:
 * - Standard Shift: 08:00 – 17:00 = 9h span (8h Regular Duty + 1h Lunch Break per BD Labour Act Sec 100 & 101)
 * - Grace Period: Up to 08:10 = 0 min late
 * - Late Deduction from OT:
 *     - "from_shift_start": Late > 08:10 deducts full minutes since 08:00 (e.g. 08:25 = 25m late)
 *     - "after_grace": Late > 08:10 deducts only excess after 08:10 (e.g. 08:25 = 15m late)
 * - OT Window: 17:00 – 20:00 (max 3h/day = 2h Compliance Regular OT [Sec 102] + 1h Extra OT tracked separately)
 * - Net (Original) OT = max(0, Gross OT - Late) — NEVER negative; unrecovered late feeds monthly Late Count
 * - Sec 108 OT Hourly Rate = (Basic BDT / 208) * 2
 */

export type LateCalculationBasis = "from_shift_start" | "after_grace";
export type OtRoundingMode = "exact" | "15min_floor" | "30min_floor" | "15min_nearest";
export type EmployeePunchStatus = "Present" | "Absent" | "Leave";

export interface HrdShiftPolicy {
  shiftStart: string; // "08:00"
  shiftEnd: string; // "17:00"
  lunchMinutes: number; // 60
  graceMinutes: number; // 10 -> 08:10 cutoff
  lateBasis: LateCalculationBasis;
  maxRegularOtMinutes: number; // 120 (2h BD Labour Act Sec 102)
  maxTotalOtMinutes: number; // 180 (3h up to 20:00)
  otRounding: OtRoundingMode;
  tiffinCutoffTime: string; // "19:30"
  tiffinAllowanceBdt: number; // 40
  bdtPerUsd: number; // 122
}

export interface HrdEmployeePunch {
  id: string;
  empId: string;
  name: string;
  section: string;
  grade: string;
  basicBdt: number;
  status: EmployeePunchStatus;
  inTime: string; // "HH:MM"
  outTime: string; // "HH:MM"
}

export type AttendanceAuditFlag =
  | "ON_TIME"
  | "GRACE_USED"
  | "LATE_DEDUCTED"
  | "LATE_NO_OT"
  | "EARLY_OUT"
  | "EXTRA_OT_ALERT"
  | "ABSENT"
  | "LEAVE";

export interface HrdCalculatedRow {
  punch: HrdEmployeePunch;
  inMin: number | null;
  outMin: number | null;
  spanMinutes: number;
  lunchAppliedMinutes: number;
  netDutyMinutes: number;
  rawLateFromStartMinutes: number;
  lateMinutes: number;
  earlyOutMinutes: number;
  grossOtMinutes: number;
  uncappedAfterShiftMinutes: number;
  deductedFromOtMinutes: number;
  unrecoveredLateMinutes: number;
  netOtRawMinutes: number;
  netOtPayableMinutes: number;
  regularOtMinutes: number;
  extraOtMinutes: number;
  otHourlyRateBdt: number;
  regularOtPayBdt: number;
  extraOtPayBdt: number;
  totalOtPayBdt: number;
  tiffinEligible: boolean;
  tiffinPayBdt: number;
  totalDailyExtraPayBdt: number;
  flags: AttendanceAuditFlag[];
}

export interface HrdBatchSummary {
  totalEmployees: number;
  presentCount: number;
  absentCount: number;
  leaveCount: number;
  graceUsedCount: number;
  lateCount: number;
  lateNoOtCount: number;
  earlyOutCount: number;
  extraOtWorkersCount: number;
  totalGrossOtMinutes: number;
  totalLateDeductedMinutes: number;
  totalUnrecoveredLateMinutes: number;
  totalRegularOtMinutes: number;
  totalExtraOtMinutes: number;
  totalNetOtMinutes: number;
  totalRegularOtPayBdt: number;
  totalExtraOtPayBdt: number;
  totalOtPayBdt: number;
  totalTiffinPayBdt: number;
  grandTotalExtraPayBdt: number;
  grandTotalExtraPayUsd: number;
}

export const DEFAULT_HRD_SHIFT_POLICY: HrdShiftPolicy = {
  shiftStart: "08:00",
  shiftEnd: "17:00",
  lunchMinutes: 60,
  graceMinutes: 10,
  lateBasis: "from_shift_start",
  maxRegularOtMinutes: 120,
  maxTotalOtMinutes: 180,
  otRounding: "exact",
  tiffinCutoffTime: "19:30",
  tiffinAllowanceBdt: 40,
  bdtPerUsd: 122,
};

export const SAMPLE_HRD_PUNCHES: HrdEmployeePunch[] = [
  {
    id: "emp-1",
    empId: "RMG-1001",
    name: "Md. Rakibul Islam",
    section: "Sewing Line 01",
    grade: "Grade-3 (Sr. Operator)",
    basicBdt: 8200,
    status: "Present",
    inTime: "08:00",
    outTime: "20:00",
  },
  {
    id: "emp-2",
    empId: "RMG-1002",
    name: "Mst. Fatema Khatun",
    section: "Sewing Line 01",
    grade: "Grade-4 (Operator)",
    basicBdt: 7800,
    status: "Present",
    inTime: "08:08",
    outTime: "20:00",
  },
  {
    id: "emp-3",
    empId: "RMG-1003",
    name: "Md. Sumon Mia",
    section: "Cutting Section",
    grade: "Grade-3 (Cutter)",
    basicBdt: 8400,
    status: "Present",
    inTime: "08:25",
    outTime: "20:00",
  },
  {
    id: "emp-4",
    empId: "RMG-1004",
    name: "Mst. Nasrin Akter",
    section: "Finishing & Iron",
    grade: "Grade-4 (Operator)",
    basicBdt: 7600,
    status: "Present",
    inTime: "08:40",
    outTime: "17:00",
  },
  {
    id: "emp-5",
    empId: "RMG-1005",
    name: "Md. Kamrul Hasan",
    section: "Wash Unit",
    grade: "Grade-3 (Wash Op)",
    basicBdt: 8000,
    status: "Present",
    inTime: "08:15",
    outTime: "19:00",
  },
  {
    id: "emp-6",
    empId: "RMG-1006",
    name: "Mst. Rozina Begum",
    section: "Sewing Line 02",
    grade: "Grade-5 (Helper)",
    basicBdt: 6700,
    status: "Present",
    inTime: "08:00",
    outTime: "16:30",
  },
  {
    id: "emp-7",
    empId: "RMG-1007",
    name: "Md. Arif Hossain",
    section: "Quality (Endline)",
    grade: "Grade-2 (QC Insp.)",
    basicBdt: 9200,
    status: "Absent",
    inTime: "",
    outTime: "",
  },
];

export function parseTimeToMinutes(value: string): number | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || hours < 0 || hours > 23 || mins < 0 || mins > 59) {
    return null;
  }
  return hours * 60 + mins;
}

export function formatMinutesToHm(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h 00m`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export function formatMinutesToDecimalHours(minutes: number): string {
  return (Math.max(0, minutes) / 60).toFixed(2);
}

export function addMinutesToTime(baseTime: string, addMinutes: number): string {
  const base = parseTimeToMinutes(baseTime);
  if (base === null) return baseTime;
  const total = ((base + addMinutes) % 1440 + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function applyOtRounding(minutes: number, mode: OtRoundingMode): number {
  const safe = Math.max(0, Math.round(minutes));
  if (safe === 0) return 0;
  switch (mode) {
    case "15min_floor":
      return Math.floor(safe / 15) * 15;
    case "30min_floor":
      return Math.floor(safe / 30) * 30;
    case "15min_nearest":
      return Math.round(safe / 15) * 15;
    case "exact":
    default:
      return safe;
  }
}

export function calculateEmployeeAttendanceRow(
  punch: HrdEmployeePunch,
  policy: HrdShiftPolicy
): HrdCalculatedRow {
  const basic = Math.max(0, Number(punch.basicBdt) || 0);
  const otHourlyRateBdt = Number(((basic / 208) * 2).toFixed(2));

  if (punch.status !== "Present") {
    return {
      punch,
      inMin: null,
      outMin: null,
      spanMinutes: 0,
      lunchAppliedMinutes: 0,
      netDutyMinutes: 0,
      rawLateFromStartMinutes: 0,
      lateMinutes: 0,
      earlyOutMinutes: 0,
      grossOtMinutes: 0,
      uncappedAfterShiftMinutes: 0,
      deductedFromOtMinutes: 0,
      unrecoveredLateMinutes: 0,
      netOtRawMinutes: 0,
      netOtPayableMinutes: 0,
      regularOtMinutes: 0,
      extraOtMinutes: 0,
      otHourlyRateBdt,
      regularOtPayBdt: 0,
      extraOtPayBdt: 0,
      totalOtPayBdt: 0,
      tiffinEligible: false,
      tiffinPayBdt: 0,
      totalDailyExtraPayBdt: 0,
      flags: [punch.status === "Leave" ? "LEAVE" : "ABSENT"],
    };
  }

  const shiftStartMin = parseTimeToMinutes(policy.shiftStart) ?? 480; // 08:00
  const shiftEndMin = parseTimeToMinutes(policy.shiftEnd) ?? 1020; // 17:00
  const tiffinCutoffMin = parseTimeToMinutes(policy.tiffinCutoffTime) ?? 1170; // 19:30

  const inMin = parseTimeToMinutes(punch.inTime);
  const rawOutMin = parseTimeToMinutes(punch.outTime);

  if (inMin === null || rawOutMin === null) {
    return {
      punch,
      inMin,
      outMin: rawOutMin,
      spanMinutes: 0,
      lunchAppliedMinutes: 0,
      netDutyMinutes: 0,
      rawLateFromStartMinutes: 0,
      lateMinutes: 0,
      earlyOutMinutes: 0,
      grossOtMinutes: 0,
      uncappedAfterShiftMinutes: 0,
      deductedFromOtMinutes: 0,
      unrecoveredLateMinutes: 0,
      netOtRawMinutes: 0,
      netOtPayableMinutes: 0,
      regularOtMinutes: 0,
      extraOtMinutes: 0,
      otHourlyRateBdt,
      regularOtPayBdt: 0,
      extraOtPayBdt: 0,
      totalOtPayBdt: 0,
      tiffinEligible: false,
      tiffinPayBdt: 0,
      totalDailyExtraPayBdt: 0,
      flags: ["ABSENT"],
    };
  }

  // Handle overnight punch gracefully if outTime crosses midnight
  const outMin = rawOutMin < inMin ? rawOutMin + 1440 : rawOutMin;

  // 1. Span & Lunch Break (1h lunch applied if total shift span exceeds 5h)
  const spanMinutes = Math.max(0, outMin - inMin);
  const lunchAppliedMinutes = spanMinutes > 300 ? Math.max(0, policy.lunchMinutes) : 0;
  const netDutyMinutes = Math.max(0, spanMinutes - lunchAppliedMinutes);

  // 2. Late Calculation (Grace cutoff e.g. 08:10)
  const rawLateFromStartMinutes = Math.max(0, inMin - shiftStartMin);
  let lateMinutes = 0;
  if (rawLateFromStartMinutes > policy.graceMinutes) {
    lateMinutes =
      policy.lateBasis === "after_grace"
        ? rawLateFromStartMinutes - policy.graceMinutes
        : rawLateFromStartMinutes;
  }

  // 3. Early Out (before 17:00)
  const earlyOutMinutes = Math.max(0, shiftEndMin - outMin);

  // 4. Gross OT (after 17:00 up to maxTotalOtMinutes e.g. 180m = 20:00)
  const uncappedAfterShiftMinutes = Math.max(0, outMin - shiftEndMin);
  const grossOtMinutes = Math.min(uncappedAfterShiftMinutes, Math.max(0, policy.maxTotalOtMinutes));

  // 5. Net (Original) OT = Gross OT minus Late (NEVER negative)
  const deductedFromOtMinutes = Math.min(grossOtMinutes, lateMinutes);
  const unrecoveredLateMinutes = Math.max(0, lateMinutes - grossOtMinutes);
  const netOtRawMinutes = Math.max(0, grossOtMinutes - lateMinutes);
  const netOtPayableMinutes = applyOtRounding(netOtRawMinutes, policy.otRounding);

  // 6. Split Compliance Regular OT (<= 2h/day Sec 102) vs Extra OT (7:00 PM – 8:00 PM)
  const regularCap = Math.max(0, policy.maxRegularOtMinutes);
  const regularOtMinutes = Math.min(netOtPayableMinutes, regularCap);
  const extraOtMinutes = Math.max(0, netOtPayableMinutes - regularCap);

  // 7. Sec 108 OT Pay + Evening Tiffin Allowance
  const rawRate = (basic / 208) * 2;
  const regularOtPayBdt = Number(((regularOtMinutes / 60) * rawRate).toFixed(2));
  const extraOtPayBdt = Number(((extraOtMinutes / 60) * rawRate).toFixed(2));
  const totalOtPayBdt = Number((regularOtPayBdt + extraOtPayBdt).toFixed(2));

  const tiffinEligible = outMin >= tiffinCutoffMin && netOtPayableMinutes > 0;
  const tiffinPayBdt = tiffinEligible ? Math.max(0, Number(policy.tiffinAllowanceBdt) || 0) : 0;
  const totalDailyExtraPayBdt = Number((totalOtPayBdt + tiffinPayBdt).toFixed(2));

  // 8. Compliance & HRD Audit Flags
  const flags: AttendanceAuditFlag[] = [];
  if (rawLateFromStartMinutes > 0 && rawLateFromStartMinutes <= policy.graceMinutes) {
    flags.push("GRACE_USED");
  } else if (lateMinutes > 0 && deductedFromOtMinutes > 0 && unrecoveredLateMinutes === 0) {
    flags.push("LATE_DEDUCTED");
  } else if (unrecoveredLateMinutes > 0) {
    flags.push("LATE_NO_OT");
  } else if (earlyOutMinutes === 0) {
    flags.push("ON_TIME");
  }

  if (earlyOutMinutes > 0) {
    flags.push("EARLY_OUT");
  }
  if (extraOtMinutes > 0) {
    flags.push("EXTRA_OT_ALERT");
  }

  return {
    punch,
    inMin,
    outMin,
    spanMinutes,
    lunchAppliedMinutes,
    netDutyMinutes,
    rawLateFromStartMinutes,
    lateMinutes,
    earlyOutMinutes,
    grossOtMinutes,
    uncappedAfterShiftMinutes,
    deductedFromOtMinutes,
    unrecoveredLateMinutes,
    netOtRawMinutes,
    netOtPayableMinutes,
    regularOtMinutes,
    extraOtMinutes,
    otHourlyRateBdt,
    regularOtPayBdt,
    extraOtPayBdt,
    totalOtPayBdt,
    tiffinEligible,
    tiffinPayBdt,
    totalDailyExtraPayBdt,
    flags,
  };
}

export function summarizeHrdBatch(
  rows: HrdCalculatedRow[],
  policy: HrdShiftPolicy
): HrdBatchSummary {
  const summary: HrdBatchSummary = {
    totalEmployees: rows.length,
    presentCount: 0,
    absentCount: 0,
    leaveCount: 0,
    graceUsedCount: 0,
    lateCount: 0,
    lateNoOtCount: 0,
    earlyOutCount: 0,
    extraOtWorkersCount: 0,
    totalGrossOtMinutes: 0,
    totalLateDeductedMinutes: 0,
    totalUnrecoveredLateMinutes: 0,
    totalRegularOtMinutes: 0,
    totalExtraOtMinutes: 0,
    totalNetOtMinutes: 0,
    totalRegularOtPayBdt: 0,
    totalExtraOtPayBdt: 0,
    totalOtPayBdt: 0,
    totalTiffinPayBdt: 0,
    grandTotalExtraPayBdt: 0,
    grandTotalExtraPayUsd: 0,
  };

  for (const r of rows) {
    if (r.punch.status === "Present") summary.presentCount += 1;
    else if (r.punch.status === "Leave") summary.leaveCount += 1;
    else summary.absentCount += 1;

    if (r.flags.includes("GRACE_USED")) summary.graceUsedCount += 1;
    if (r.lateMinutes > 0) summary.lateCount += 1;
    if (r.unrecoveredLateMinutes > 0) summary.lateNoOtCount += 1;
    if (r.earlyOutMinutes > 0) summary.earlyOutCount += 1;
    if (r.extraOtMinutes > 0) summary.extraOtWorkersCount += 1;

    summary.totalGrossOtMinutes += r.grossOtMinutes;
    summary.totalLateDeductedMinutes += r.deductedFromOtMinutes;
    summary.totalUnrecoveredLateMinutes += r.unrecoveredLateMinutes;
    summary.totalRegularOtMinutes += r.regularOtMinutes;
    summary.totalExtraOtMinutes += r.extraOtMinutes;
    summary.totalNetOtMinutes += r.netOtPayableMinutes;
    summary.totalRegularOtPayBdt += r.regularOtPayBdt;
    summary.totalExtraOtPayBdt += r.extraOtPayBdt;
    summary.totalOtPayBdt += r.totalOtPayBdt;
    summary.totalTiffinPayBdt += r.tiffinPayBdt;
    summary.grandTotalExtraPayBdt += r.totalDailyExtraPayBdt;
  }

  summary.totalRegularOtPayBdt = Number(summary.totalRegularOtPayBdt.toFixed(2));
  summary.totalExtraOtPayBdt = Number(summary.totalExtraOtPayBdt.toFixed(2));
  summary.totalOtPayBdt = Number(summary.totalOtPayBdt.toFixed(2));
  summary.totalTiffinPayBdt = Number(summary.totalTiffinPayBdt.toFixed(2));
  summary.grandTotalExtraPayBdt = Number(summary.grandTotalExtraPayBdt.toFixed(2));
  const fx = Math.max(1, Number(policy.bdtPerUsd) || 122);
  summary.grandTotalExtraPayUsd = Number((summary.grandTotalExtraPayBdt / fx).toFixed(2));

  return summary;
}

/**
 * Parse pasted ZKTeco / Biometric CSV or TSV rows:
 * Expected columns: EmpID, Name, Section, BasicBDT, InTime(HH:MM), OutTime(HH:MM)
 */
export function parseBiometricBulkText(text: string): HrdEmployeePunch[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const parsed: HrdEmployeePunch[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const parts = raw.includes("\t") ? raw.split("\t") : raw.split(",");
    if (parts.length < 4) continue;
    const firstCol = parts[0].trim().toLowerCase();
    if (firstCol === "empid" || firstCol === "emp id" || firstCol === "id") continue;

    const empId = parts[0].trim() || `RMG-${1000 + parsed.length + 1}`;
    const name = parts[1]?.trim() || "Worker";
    const section = parts[2]?.trim() || "Sewing Floor";
    const basicNum = Number(String(parts[3] || "7800").replace(/[^\d.]/g, "")) || 7800;
    const inTime = (parts[4] || "").trim();
    const outTime = (parts[5] || "").trim();
    const hasTimes = parseTimeToMinutes(inTime) !== null && parseTimeToMinutes(outTime) !== null;

    parsed.push({
      id: `imp-${Date.now()}-${i}`,
      empId,
      name,
      section,
      grade: "Biometric Import",
      basicBdt: basicNum,
      status: hasTimes ? "Present" : "Absent",
      inTime: hasTimes ? inTime : "",
      outTime: hasTimes ? outTime : "",
    });
  }

  return parsed;
}
