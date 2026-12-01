import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  RotateCcw,
  Send,
  Settings2,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  addMinutesToTime,
  calculateEmployeeAttendanceRow,
  DEFAULT_HRD_SHIFT_POLICY,
  formatMinutesToDecimalHours,
  formatMinutesToHm,
  parseBiometricBulkText,
  SAMPLE_HRD_PUNCHES,
  summarizeHrdBatch,
  type EmployeePunchStatus,
  type HrdEmployeePunch,
  type HrdShiftPolicy,
  type LateCalculationBasis,
  type OtRoundingMode,
} from "../lib/hrdAttendanceEngine";

interface HrdAttendanceOtEngineProps {
  canEdit: boolean;
  onPostBatchToErp: (payload: {
    code: string;
    title: string;
    partyOrDept: string;
    quantity: number;
    unitOfMeasure: string;
    amountUsd: number;
    status: string;
    stageRef: string;
    notes: string;
  }) => Promise<void>;
}

const POLICY_STORAGE_KEY = "erp_hrd_shift_policy_v1";
const PUNCHES_STORAGE_KEY = "erp_hrd_daily_punches_v1";

function loadStoredPolicy(): HrdShiftPolicy {
  if (typeof window === "undefined") return DEFAULT_HRD_SHIFT_POLICY;
  try {
    const raw = localStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return DEFAULT_HRD_SHIFT_POLICY;
    return { ...DEFAULT_HRD_SHIFT_POLICY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_HRD_SHIFT_POLICY;
  }
}

function loadStoredPunches(): HrdEmployeePunch[] {
  if (typeof window === "undefined") return SAMPLE_HRD_PUNCHES;
  try {
    const raw = localStorage.getItem(PUNCHES_STORAGE_KEY);
    if (!raw) return SAMPLE_HRD_PUNCHES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SAMPLE_HRD_PUNCHES;
  } catch {
    return SAMPLE_HRD_PUNCHES;
  }
}

export default function HrdAttendanceOtEngine({
  canEdit,
  onPostBatchToErp,
}: HrdAttendanceOtEngineProps) {
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftName, setShiftName] = useState("Shift A (General 08:00–17:00)");
  const [policy, setPolicy] = useState<HrdShiftPolicy>(loadStoredPolicy);
  const [punches, setPunches] = useState<HrdEmployeePunch[]>(loadStoredPunches);
  const [showPolicyPanel, setShowPolicyPanel] = useState(true);
  const [showImportBox, setShowImportBox] = useState(false);
  const [importText, setImportText] = useState("");
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policy));
    } catch {
      // ignore storage quota errors
    }
  }, [policy]);

  useEffect(() => {
    try {
      localStorage.setItem(PUNCHES_STORAGE_KEY, JSON.stringify(punches));
    } catch {
      // ignore storage quota errors
    }
  }, [punches]);

  const graceCutoffTime = useMemo(
    () => addMinutesToTime(policy.shiftStart, policy.graceMinutes),
    [policy.shiftStart, policy.graceMinutes]
  );

  const regularOtEndTime = useMemo(
    () => addMinutesToTime(policy.shiftEnd, policy.maxRegularOtMinutes),
    [policy.shiftEnd, policy.maxRegularOtMinutes]
  );

  const maxOtEndTime = useMemo(
    () => addMinutesToTime(policy.shiftEnd, policy.maxTotalOtMinutes),
    [policy.shiftEnd, policy.maxTotalOtMinutes]
  );

  const calculatedRows = useMemo(
    () => punches.map((p) => calculateEmployeeAttendanceRow(p, policy)),
    [punches, policy]
  );

  const summary = useMemo(
    () => summarizeHrdBatch(calculatedRows, policy),
    [calculatedRows, policy]
  );

  const updatePunch = (id: string, patch: Partial<HrdEmployeePunch>) => {
    setPunches((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addEmployeeRow = () => {
    const nextNum = 1001 + punches.length;
    setPunches((prev) => [
      ...prev,
      {
        id: `emp-${Date.now()}`,
        empId: `RMG-${nextNum}`,
        name: "New Worker",
        section: "Sewing Line 01",
        grade: "Grade-4 (Operator)",
        basicBdt: 7800,
        status: "Present",
        inTime: policy.shiftStart,
        outTime: maxOtEndTime,
      },
    ]);
  };

  const removeEmployeeRow = (id: string) => {
    setPunches((prev) => prev.filter((row) => row.id !== id));
  };

  const handleBulkImport = () => {
    const parsed = parseBiometricBulkText(importText);
    if (parsed.length === 0) {
      toast.error("No valid rows found. Format: EmpID, Name, Section, BasicBDT, InTime(08:15), OutTime(20:00)");
      return;
    }
    setPunches((prev) => [...prev, ...parsed]);
    setImportText("");
    setShowImportBox(false);
    toast.success(`Imported ${parsed.length} biometric attendance rows`);
  };

  const handleResetDemo = () => {
    setPolicy(DEFAULT_HRD_SHIFT_POLICY);
    setPunches(SAMPLE_HRD_PUNCHES);
    toast.success("Reset HRD Attendance & OT engine to Bangladesh RMG factory standard (08:00–17:00, 08:10 Grace, OT up to 20:00)");
  };

  const handleExportCsv = () => {
    const headers = [
      "Date",
      "Shift",
      "EmpID",
      "Name",
      "Section",
      "Grade",
      "Status",
      "BasicBDT",
      "InTime",
      "OutTime",
      "NetWorkHrs",
      "LateMin",
      "EarlyOutMin",
      "GrossOTMin",
      "LateDeductedFromOTMin",
      "UnrecoveredLateMin",
      "NetOTMin",
      "RegularOT_Sec102_Hrs",
      "ExtraOT_Hrs",
      "OTRateBDT_Hr",
      "RegularOTPayBDT",
      "ExtraOTPayBDT",
      "TotalOTPayBDT",
      "TiffinBDT",
      "TotalDailyExtraPayBDT",
      "AuditFlags",
    ];
    const lines = calculatedRows.map((r) =>
      [
        shiftDate,
        `"${shiftName.replace(/"/g, '""')}"`,
        r.punch.empId,
        `"${r.punch.name.replace(/"/g, '""')}"`,
        `"${r.punch.section.replace(/"/g, '""')}"`,
        `"${r.punch.grade.replace(/"/g, '""')}"`,
        r.punch.status,
        r.punch.basicBdt,
        r.punch.inTime,
        r.punch.outTime,
        formatMinutesToDecimalHours(r.netDutyMinutes),
        r.lateMinutes,
        r.earlyOutMinutes,
        r.grossOtMinutes,
        r.deductedFromOtMinutes,
        r.unrecoveredLateMinutes,
        r.netOtPayableMinutes,
        formatMinutesToDecimalHours(r.regularOtMinutes),
        formatMinutesToDecimalHours(r.extraOtMinutes),
        r.otHourlyRateBdt.toFixed(2),
        r.regularOtPayBdt.toFixed(2),
        r.extraOtPayBdt.toFixed(2),
        r.totalOtPayBdt.toFixed(2),
        r.tiffinPayBdt.toFixed(2),
        r.totalDailyExtraPayBdt.toFixed(2),
        `"${r.flags.join(" | ")}"`,
      ].join(",")
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hrd-attendance-net-ot-${shiftDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported HRD Attendance & Net-OT sheet (${shiftDate})`);
  };

  const handlePostToErpLedger = async () => {
    setPosting(true);
    try {
      const code = `ATT-OT-${shiftDate.replace(/-/g, "")}`;
      const lateRuleText =
        policy.lateBasis === "from_shift_start"
          ? `Late > ${graceCutoffTime} deducted from ${policy.shiftStart}`
          : `Late > ${graceCutoffTime} deducted after grace`;
      const notes = [
        `Present ${summary.presentCount}/${summary.totalEmployees} (Absent ${summary.absentCount}, Leave ${summary.leaveCount})`,
        `Late Count: ${summary.lateCount} (Deducted ${formatMinutesToHm(summary.totalLateDeductedMinutes)} from OT; Unrecovered ${formatMinutesToHm(summary.totalUnrecoveredLateMinutes)})`,
        `Net OT: ${formatMinutesToDecimalHours(summary.totalNetOtMinutes)}h [Sec 102 Reg ${formatMinutesToDecimalHours(summary.totalRegularOtMinutes)}h + Extra ${formatMinutesToDecimalHours(summary.totalExtraOtMinutes)}h]`,
        `OT Pay: ৳${summary.totalOtPayBdt.toLocaleString()} + Tiffin ৳${summary.totalTiffinPayBdt.toLocaleString()} = ৳${summary.grandTotalExtraPayBdt.toLocaleString()} (@৳${policy.bdtPerUsd}/$)`,
        `Rule: ${policy.shiftStart}–${policy.shiftEnd} (8h+1h Lunch) | ${lateRuleText} | Rounding: ${policy.otRounding}`,
      ].join(" | ");

      await onPostBatchToErp({
        code,
        title: `HRD Daily Attendance & Net-OT Verified Batch (${shiftDate})`,
        partyOrDept: shiftName,
        quantity: summary.presentCount,
        unitOfMeasure: "Employees",
        amountUsd: summary.grandTotalExtraPayUsd,
        status: "OT Verified",
        stageRef: `SEC108-OT-${shiftDate}`,
        notes,
      });
    } finally {
      setPosting(false);
    }
  };

  const renderFlagBadge = (flag: string) => {
    switch (flag) {
      case "ON_TIME":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold"
          >
            On Time
          </span>
        );
      case "GRACE_USED":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-bold"
          >
            Grace ≤{graceCutoffTime}
          </span>
        );
      case "LATE_DEDUCTED":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold"
          >
            Late → OT Cut
          </span>
        );
      case "LATE_NO_OT":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold"
          >
            Late (3d Rule)
          </span>
        );
      case "EARLY_OUT":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-700 text-[10px] font-bold"
          >
            Early Out
          </span>
        );
      case "EXTRA_OT_ALERT":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-bold"
          >
            Extra OT &gt;2h
          </span>
        );
      case "LEAVE":
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold"
          >
            Leave
          </span>
        );
      case "ABSENT":
      default:
        return (
          <span
            key={flag}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold"
          >
            Absent
          </span>
        );
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Top Engine Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Calculator size={16} className="text-blue-600 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">
              HRD Attendance, Late-to-OT Deduction &amp; Sec 108 Payroll Engine
            </h3>
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700">
              BD Labour Act 2006 (Sec 100 / 101 / 102 / 108)
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Shift{" "}
            <strong className="font-mono text-slate-800">
              {policy.shiftStart}–{policy.shiftEnd}
            </strong>{" "}
            (8h Duty + {policy.lunchMinutes}m Lunch) · Grace ≤{" "}
            <strong className="font-mono text-slate-800">{graceCutoffTime}</strong> · Regular OT{" "}
            <strong className="font-mono text-emerald-700">
              {policy.shiftEnd}–{regularOtEndTime}
            </strong>{" "}
            (≤2h) · Extra OT{" "}
            <strong className="font-mono text-purple-700">
              {regularOtEndTime}–{maxOtEndTime}
            </strong>{" "}
            · Net OT = max(0, Gross OT − Late)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPolicyPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Settings2 size={13} />
            <span>{showPolicyPanel ? "Hide Rules" : "Shift Rules"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImportBox((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Upload size={13} />
            <span>Biometric Paste</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={posting || summary.presentCount === 0}
              onClick={handlePostToErpLedger}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Send size={13} />
              <span>{posting ? "Posting..." : "Post Verified Batch to ERP"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Configurable Factory Policy Strip */}
      {showPolicyPanel && (
        <div className="px-5 py-4 border-b border-slate-200 bg-white space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Attendance Date
              </label>
              <input
                type="date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Shift Start / End
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="time"
                  value={policy.shiftStart}
                  onChange={(e) => setPolicy((p) => ({ ...p, shiftStart: e.target.value }))}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                />
                <input
                  type="time"
                  value={policy.shiftEnd}
                  onChange={(e) => setPolicy((p) => ({ ...p, shiftEnd: e.target.value }))}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Lunch (m) &amp; Grace (m)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={policy.lunchMinutes}
                  onChange={(e) =>
                    setPolicy((p) => ({ ...p, lunchMinutes: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                  title="Unpaid lunch break minutes (standard 60m)"
                />
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={policy.graceMinutes}
                  onChange={(e) =>
                    setPolicy((p) => ({ ...p, graceMinutes: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                  title="Grace period minutes (10m => 08:10 cutoff)"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Late Deduction Basis
              </label>
              <select
                value={policy.lateBasis}
                onChange={(e) =>
                  setPolicy((p) => ({ ...p, lateBasis: e.target.value as LateCalculationBasis }))
                }
                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-medium"
              >
                <option value="from_shift_start">From {policy.shiftStart} (Full Late)</option>
                <option value="after_grace">After {graceCutoffTime} (Excess Only)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                OT Rounding Slab
              </label>
              <select
                value={policy.otRounding}
                onChange={(e) =>
                  setPolicy((p) => ({ ...p, otRounding: e.target.value as OtRoundingMode }))
                }
                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-medium"
              >
                <option value="exact">Exact Minute (BSCI Fair)</option>
                <option value="15min_nearest">15-Min Nearest</option>
                <option value="15min_floor">15-Min Floor</option>
                <option value="30min_floor">30-Min Floor</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                OT Cap (m) &amp; Tiffin (৳)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={60}
                  max={360}
                  step={30}
                  value={policy.maxTotalOtMinutes}
                  onChange={(e) =>
                    setPolicy((p) => ({
                      ...p,
                      maxTotalOtMinutes: Math.max(60, Number(e.target.value) || 180),
                    }))
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                  title="Max total OT minutes (180m = 3h up to 20:00)"
                />
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={policy.tiffinAllowanceBdt}
                  onChange={(e) =>
                    setPolicy((p) => ({
                      ...p,
                      tiffinAllowanceBdt: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                  title="Evening tiffin allowance BDT if Out >= 19:30"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Clock size={12} className="text-blue-600" />
                <strong>Formula:</strong> Sec 108 OT Rate = <code className="font-mono bg-slate-100 px-1 rounded">(Basic ÷ 208) × 2</code>
              </span>
              <span>
                Shift Label:{" "}
                <input
                  type="text"
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value)}
                  className="px-2 py-0.5 border border-slate-200 rounded text-[11px] font-medium text-slate-800 w-52"
                />
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset Factory Defaults</span>
            </button>
          </div>
        </div>
      )}

      {/* Bulk ZKTeco / Biometric Paste Box */}
      {showImportBox && (
        <div className="px-5 py-4 border-b border-blue-200 bg-blue-50/40 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-800">
              Bulk Paste ZKTeco / Excel Biometric Rows (CSV or Tab-Separated)
            </p>
            <span className="text-[11px] font-mono text-slate-500">
              EmpID, Name, Section, BasicBDT, InTime, OutTime
            </span>
          </div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"RMG-2001, Md. Rahim Uddin, Sewing Line 03, 8200, 08:18, 20:00\nRMG-2002, Mst. Salma Akter, Finishing, 7600, 08:06, 19:00"}
            className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-500"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowImportBox(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleBulkImport}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              Import &amp; Calculate Rows
            </button>
          </div>
        </div>
      )}

      {/* 6 High-Contrast KPI Summary Cards */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/50 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <p className="text-[11px] font-semibold text-slate-500">Present / Total</p>
          <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {summary.presentCount} / {summary.totalEmployees}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Grace: {summary.graceUsedCount} · Abs: {summary.absentCount}
          </p>
        </div>

        <div className="bg-white border border-amber-200 rounded-lg p-3">
          <p className="text-[11px] font-semibold text-amber-700">Late Cut from OT</p>
          <p className="text-base font-bold font-mono tabular-nums text-amber-900 mt-0.5">
            {formatMinutesToHm(summary.totalLateDeductedMinutes)}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Late: {summary.lateCount} · Unrecov: {formatMinutesToHm(summary.totalUnrecoveredLateMinutes)}
          </p>
        </div>

        <div className="bg-white border border-emerald-200 rounded-lg p-3">
          <p className="text-[11px] font-semibold text-emerald-700">Regular OT (≤2h Sec 102)</p>
          <p className="text-base font-bold font-mono tabular-nums text-emerald-900 mt-0.5">
            {formatMinutesToDecimalHours(summary.totalRegularOtMinutes)} hrs
          </p>
          <p className="text-[10px] font-mono text-emerald-700 mt-0.5">
            ৳{summary.totalRegularOtPayBdt.toLocaleString()}
          </p>
        </div>

        <div className="bg-white border border-purple-200 rounded-lg p-3">
          <p className="text-[11px] font-semibold text-purple-700">Extra OT (&gt;2h, 7–8 PM)</p>
          <p className="text-base font-bold font-mono tabular-nums text-purple-900 mt-0.5">
            {formatMinutesToDecimalHours(summary.totalExtraOtMinutes)} hrs
          </p>
          <p className="text-[10px] font-mono text-purple-700 mt-0.5">
            ৳{summary.totalExtraOtPayBdt.toLocaleString()} ({summary.extraOtWorkersCount} workers)
          </p>
        </div>

        <div className="bg-white border border-blue-200 rounded-lg p-3">
          <p className="text-[11px] font-semibold text-blue-700">Total Net OT + Tiffin</p>
          <p className="text-base font-bold font-mono tabular-nums text-blue-950 mt-0.5">
            ৳{summary.grandTotalExtraPayBdt.toLocaleString()}
          </p>
          <p className="text-[10px] font-mono text-slate-500 mt-0.5">
            Tiffin ৳{summary.totalTiffinPayBdt} · ≈ ${summary.grandTotalExtraPayUsd}
          </p>
        </div>

        <div
          className={`border rounded-lg p-3 ${
            summary.extraOtWorkersCount > 0 || summary.lateNoOtCount > 0
              ? "bg-amber-50/70 border-amber-300"
              : "bg-emerald-50/70 border-emerald-300"
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-700">Compliance Check</p>
          <div className="flex items-center gap-1.5 mt-1">
            {summary.extraOtWorkersCount > 0 ? (
              <>
                <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                <span className="text-xs font-bold text-amber-900">
                  {summary.extraOtWorkersCount} Extra OT &gt;2h
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                <span className="text-xs font-bold text-emerald-900">Sec 102 Clean</span>
              </>
            )}
          </div>
          <p className="text-[10px] text-slate-600 mt-0.5">
            {summary.lateNoOtCount > 0
              ? `${summary.lateNoOtCount} Late w/o OT (3-day rule)`
              : "All late recovered via OT"}
          </p>
        </div>
      </div>

      {/* Interactive Attendance & Net-OT Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
            <tr>
              <th className="px-3 py-2.5 whitespace-nowrap">Emp ID &amp; Worker</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Basic (৳)</th>
              <th className="px-3 py-2.5 whitespace-nowrap">In Time</th>
              <th className="px-3 py-2.5 whitespace-nowrap">Out Time</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Net Work</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Gross OT</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Late Cut</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Net OT (Reg + Extra)</th>
              <th className="px-3 py-2.5 text-right whitespace-nowrap">OT Rate / Pay (৳)</th>
              <th className="px-3 py-2.5 whitespace-nowrap">HRD Audit Flag</th>
              {canEdit && <th className="px-2 py-2.5 text-right">Del</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {calculatedRows.map((row) => {
              const p = row.punch;
              return (
                <tr key={p.id} className="hover:bg-slate-50/80 align-middle">
                  <td className="px-3 py-2 min-w-[195px]">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={p.empId}
                        disabled={!canEdit}
                        onChange={(e) => updatePunch(p.id, { empId: e.target.value })}
                        className="w-20 px-1.5 py-0.5 text-[11px] font-mono font-bold text-slate-800 border border-transparent hover:border-slate-200 focus:border-blue-500 rounded bg-transparent focus:bg-white focus:outline-none"
                      />
                      <span className="text-[10px] text-slate-500 truncate">{p.section}</span>
                    </div>
                    <input
                      type="text"
                      value={p.name}
                      disabled={!canEdit}
                      onChange={(e) => updatePunch(p.id, { name: e.target.value })}
                      className="w-full px-1.5 py-0.5 text-xs font-semibold text-slate-900 border border-transparent hover:border-slate-200 focus:border-blue-500 rounded bg-transparent focus:bg-white focus:outline-none"
                    />
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap">
                    <select
                      value={p.status}
                      disabled={!canEdit}
                      onChange={(e) => {
                        const next = e.target.value as EmployeePunchStatus;
                        updatePunch(p.id, {
                          status: next,
                          inTime: next === "Present" && !p.inTime ? policy.shiftStart : p.inTime,
                          outTime: next === "Present" && !p.outTime ? policy.shiftEnd : p.outTime,
                        });
                      }}
                      className="px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded bg-white text-slate-800"
                    >
                      <option value="Present">Present</option>
                      <option value="Absent">Absent</option>
                      <option value="Leave">Leave</option>
                    </select>
                  </td>

                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={p.basicBdt}
                      disabled={!canEdit}
                      onChange={(e) =>
                        updatePunch(p.id, { basicBdt: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-20 px-2 py-1 text-right font-mono tabular-nums text-xs border border-slate-200 rounded bg-white focus:outline-none focus:border-blue-500"
                    />
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap">
                    <input
                      type="time"
                      value={p.inTime}
                      disabled={!canEdit || p.status !== "Present"}
                      onChange={(e) => updatePunch(p.id, { inTime: e.target.value })}
                      className="px-2 py-1 font-mono text-xs border border-slate-200 rounded bg-white disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap">
                    <input
                      type="time"
                      value={p.outTime}
                      disabled={!canEdit || p.status !== "Present"}
                      onChange={(e) => updatePunch(p.id, { outTime: e.target.value })}
                      className="px-2 py-1 font-mono text-xs border border-slate-200 rounded bg-white disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>

                  <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                    {row.netDutyMinutes > 0 ? formatMinutesToHm(row.netDutyMinutes) : "—"}
                    {row.lunchAppliedMinutes > 0 && (
                      <div className="text-[10px] text-slate-400">−{row.lunchAppliedMinutes}m lunch</div>
                    )}
                  </td>

                  <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                    {row.grossOtMinutes > 0 ? formatMinutesToHm(row.grossOtMinutes) : "0m"}
                  </td>

                  <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                    {row.lateMinutes > 0 ? (
                      <div>
                        <span className="font-bold text-rose-700">−{row.deductedFromOtMinutes}m</span>
                        {row.unrecoveredLateMinutes > 0 && (
                          <div className="text-[10px] text-rose-600 font-semibold">
                            +{row.unrecoveredLateMinutes}m unrecov
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">0m</span>
                    )}
                  </td>

                  <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                    <div className="font-bold text-slate-900">
                      {formatMinutesToHm(row.netOtPayableMinutes)}
                    </div>
                    {row.netOtPayableMinutes > 0 && (
                      <div className="text-[10px]">
                        <span className="text-emerald-700 font-semibold">
                          R:{formatMinutesToHm(row.regularOtMinutes)}
                        </span>
                        {row.extraOtMinutes > 0 && (
                          <span className="text-purple-700 font-semibold ml-1">
                            E:{formatMinutesToHm(row.extraOtMinutes)}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                    <div className="font-bold text-blue-900">
                      ৳{row.totalDailyExtraPayBdt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      @৳{row.otHourlyRateBdt.toFixed(2)}/h
                      {row.tiffinPayBdt > 0 ? ` +৳${row.tiffinPayBdt} Tif` : ""}
                    </div>
                  </td>

                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1">
                      {row.flags.map((f) => renderFlagBadge(f))}
                    </div>
                  </td>

                  {canEdit && (
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeEmployeeRow(p.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove row"
                        aria-label={`Remove ${p.empId}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-slate-50 border-t border-slate-200 font-mono text-xs font-bold text-slate-900">
            <tr>
              <td colSpan={6} className="px-3 py-2.5 text-slate-700 font-sans">
                Shift Totals ({summary.presentCount} Present · {summary.lateCount} Late · {summary.earlyOutCount} Early Out)
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {formatMinutesToHm(summary.totalGrossOtMinutes)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">
                −{formatMinutesToHm(summary.totalLateDeductedMinutes)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {formatMinutesToHm(summary.totalNetOtMinutes)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-blue-900">
                ৳{summary.grandTotalExtraPayBdt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td colSpan={canEdit ? 2 : 1} className="px-3 py-2.5 text-right">
                {canEdit && (
                  <button
                    type="button"
                    onClick={addEmployeeRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-sans text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Add Worker</span>
                  </button>
                )}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
