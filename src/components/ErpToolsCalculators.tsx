import React, { useState, useMemo } from "react";
import { Plus, Trash2, Download, CheckCircle2, AlertTriangle, Calculator, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  AQL_LOT_RANGES,
  AQL_SAMPLE_SIZES,
  AQL_ACCEPT_LIMITS,
  SAM_GARMENT_TEMPLATES,
  SAM_GARMENT_BENCHMARKS,
  SAM_TIMESTUDY_STEPS,
  SAM_COMMON_MISTAKES,
  SAM_SMV_FAQS,
  type AqlLevelKey,
} from "../data/erpToolsData";

// ============================================================================
// 1. SAM / SMV CALCULATOR (Single-Op + Garment Builder & Line Balance + Tables)
// ============================================================================
interface SmvOperation {
  id: string;
  name: string;
  machine: string;
  observedSec: number;
  ratingPct: number;
  allowancePct: number;
  operators: number;
}

function buildOpsFromTemplate(key: keyof typeof SAM_GARMENT_TEMPLATES): SmvOperation[] {
  const tpl = SAM_GARMENT_TEMPLATES[key];
  return tpl.ops.map((item, idx) => {
    // Convert SAM (min) back to equivalent observed seconds at 100% rating and 15% allowance
    const observedSec = Number(((item.sam / 1.15) * 60).toFixed(1));
    return {
      id: `${key}-${idx + 1}`,
      name: item.name,
      machine: item.machine,
      observedSec,
      ratingPct: 100,
      allowancePct: 15,
      operators: item.sam >= 1.05 ? 2 : 1,
    };
  });
}

export function SamSmvCalculator() {
  const [mode, setMode] = useState<"single" | "garment" | "reference">("single");

  // --- Mode 1: Single Operation SAM Calculator ---
  const [obsTime, setObsTime] = useState(0.43);
  const [timeUnit, setTimeUnit] = useState<"min" | "sec">("min");
  const [ratingFactor, setRatingFactor] = useState(110);
  const [allowancePct, setAllowancePct] = useState(15);
  const [shiftMin, setShiftMin] = useState(480);
  const [singleEffPct, setSingleEffPct] = useState(55);
  const [costPerMin, setCostPerMin] = useState(2.2);
  const [currency, setCurrency] = useState<"৳" | "$">("৳");

  // Operator Earned Minutes / Efficiency quick check
  const [completedPcs, setCompletedPcs] = useState(320);
  const [workedMinutes, setWorkedMinutes] = useState(480);

  const singleCalc = useMemo(() => {
    const obsMin = timeUnit === "sec" ? obsTime / 60 : obsTime;
    const basicMin = obsMin * (ratingFactor / 100);
    const samMin = basicMin * (1 + allowancePct / 100);
    const samSec = samMin * 60;
    const pph100 = samMin > 0 ? Math.round(60 / samMin) : 0;
    const pphEff = samMin > 0 ? Math.round((60 * (singleEffPct / 100)) / samMin) : 0;
    const ppsEff = samMin > 0 ? Math.round((shiftMin * (singleEffPct / 100)) / samMin) : 0;
    const laborCostPc = samMin * costPerMin;
    const laborCostDz = laborCostPc * 12;
    const earnedMin = completedPcs * samMin;
    const operatorEff = workedMinutes > 0 ? (earnedMin / workedMinutes) * 100 : 0;
    return {
      obsMin,
      basicMin,
      samMin,
      samSec,
      pph100,
      pphEff,
      ppsEff,
      laborCostPc,
      laborCostDz,
      earnedMin,
      operatorEff,
    };
  }, [obsTime, timeUnit, ratingFactor, allowancePct, shiftMin, singleEffPct, costPerMin, completedPcs, workedMinutes]);

  // --- Mode 2: Full Garment Builder & Line Balancing ---
  const [activeTemplate, setActiveTemplate] = useState<keyof typeof SAM_GARMENT_TEMPLATES>("tshirt");
  const [ops, setOps] = useState<SmvOperation[]>(() => buildOpsFromTemplate("tshirt"));
  const [shiftHours, setShiftHours] = useState(8);
  const [lineEfficiency, setLineEfficiency] = useState(65);
  const [cpmBdt, setCpmBdt] = useState(2.2);
  const [usdRate, setUsdRate] = useState(120);

  const loadTemplate = (key: keyof typeof SAM_GARMENT_TEMPLATES) => {
    setActiveTemplate(key);
    setOps(buildOpsFromTemplate(key));
  };

  const computedOps = useMemo(() => {
    return ops.map((op) => {
      const basicMin = (op.observedSec / 60) * (op.ratingPct / 100);
      const smv = basicMin * (1 + op.allowancePct / 100);
      const target100 = smv > 0 ? 60 / smv : 0;
      const effHourlyPerOp = target100 * (lineEfficiency / 100);
      const stationHourly = effHourlyPerOp * Math.max(1, op.operators);
      const cyclePerStation = smv / Math.max(1, op.operators);
      return { ...op, basicMin, smv, target100, effHourlyPerOp, stationHourly, cyclePerStation };
    });
  }, [ops, lineEfficiency]);

  const summary = useMemo(() => {
    const totalSmv = computedOps.reduce((s, o) => s + o.smv, 0);
    const totalOperators = computedOps.reduce((s, o) => s + Math.max(1, o.operators), 0);
    const bottleneckCycle = computedOps.reduce((m, o) => Math.max(m, o.cyclePerStation), 0);
    const bottleneckOp = computedOps.find((o) => o.cyclePerStation === bottleneckCycle)?.name || "—";
    const pitchTime = totalOperators > 0 ? totalSmv / totalOperators : 0;
    const balanceEff =
      totalOperators > 0 && bottleneckCycle > 0
        ? (totalSmv / (totalOperators * bottleneckCycle)) * 100
        : 0;
    const balancingLoss = Math.max(0, 100 - balanceEff);
    const hourlyTarget =
      totalSmv > 0 ? (totalOperators * 60 * (lineEfficiency / 100)) / totalSmv : 0;
    const dailyTarget = hourlyTarget * shiftHours;
    const cmBdtPerPc = lineEfficiency > 0 ? (totalSmv * cpmBdt) / (lineEfficiency / 100) : 0;
    const cmUsdPerDz = usdRate > 0 ? (cmBdtPerPc * 12) / usdRate : 0;

    return {
      totalSmv,
      totalOperators,
      bottleneckCycle,
      bottleneckOp,
      pitchTime,
      balanceEff,
      balancingLoss,
      hourlyTarget,
      dailyTarget,
      cmBdtPerPc,
      cmUsdPerDz,
    };
  }, [computedOps, lineEfficiency, shiftHours, cpmBdt, usdRate]);

  const addOperation = () => {
    setOps((prev) => [
      ...prev,
      {
        id: `op-${Date.now()}`,
        name: `Operation ${prev.length + 1}`,
        machine: "SNLS",
        observedSec: 25,
        ratingPct: 100,
        allowancePct: 15,
        operators: 1,
      },
    ]);
  };

  const updateOp = (id: string, field: keyof SmvOperation, value: string | number) => {
    setOps((prev) => prev.map((o) => (o.id === id ? { ...o, [field]: value } : o)));
  };

  const removeOp = (id: string) => {
    if (ops.length <= 1) return;
    setOps((prev) => prev.filter((o) => o.id !== id));
  };

  const exportSmvExcel = async () => {
    const XLSX = await import("xlsx");
    const rows = computedOps.map((o, idx) => ({
      SL: idx + 1,
      Operation: o.name,
      Machine: o.machine,
      "Observed (sec)": o.observedSec,
      "Rating (%)": o.ratingPct,
      "Basic Time (min)": Number(o.basicMin.toFixed(3)),
      "Allowance (%)": o.allowancePct,
      "SMV / SAM (min)": Number(o.smv.toFixed(3)),
      Operators: o.operators,
      "Target/Hr @100%": Math.round(o.target100),
      "Station Output/Hr": Math.round(o.stationHourly),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SMV_LineBalance");
    XLSX.writeFile(wb, `Garment_SMV_LineBalance_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Exported SMV & Line Balancing sheet to Excel.");
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 inline-flex flex-wrap gap-1">
        {[
          { id: "single", label: "Single Operation SAM Calculator" },
          { id: "garment", label: "Full Garment SAM Builder & Line Balance" },
          { id: "reference", label: "Garment SAM Reference, 5-Step Study & FAQs" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id as any)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === tab.id
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ==================================================================== */}
      {/* MODE 1: SINGLE OPERATION SAM / SMV CALCULATOR                        */}
      {/* ==================================================================== */}
      {mode === "single" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">Single Operation SAM / SMV Calculator</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Formula: Basic Time = Observed × (Rating ÷ 100) · SAM = Basic Time × (1 + Allowance %)
                </p>
              </div>
              <div className="inline-flex bg-slate-800 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    if (timeUnit === "sec") {
                      setTimeUnit("min");
                      setObsTime(Number((obsTime / 60).toFixed(3)));
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    timeUnit === "min" ? "bg-emerald-600 text-white" : "text-slate-300"
                  }`}
                >
                  Minutes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (timeUnit === "min") {
                      setTimeUnit("sec");
                      setObsTime(Number((obsTime * 60).toFixed(1)));
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    timeUnit === "sec" ? "bg-emerald-600 text-white" : "text-slate-300"
                  }`}
                >
                  Seconds
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Observed Time ({timeUnit})
                </label>
                <input
                  type="number"
                  step={timeUnit === "min" ? 0.01 : 1}
                  min={0.01}
                  value={obsTime}
                  onChange={(e) => setObsTime(Math.max(0.01, Number(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Performance Rating (%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={150}
                  value={ratingFactor}
                  onChange={(e) => setRatingFactor(Math.max(50, Number(e.target.value) || 100))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Total Allowance (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={allowancePct}
                  onChange={(e) => setAllowancePct(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
                <div className="flex gap-1.5 mt-1.5">
                  {[12, 15, 17, 20].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAllowancePct(v)}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border cursor-pointer ${
                        allowancePct === v
                          ? "bg-emerald-600 border-emerald-500 text-white"
                          : "border-slate-700 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Shift Duration (min)
                </label>
                <input
                  type="number"
                  min={60}
                  max={720}
                  value={shiftMin}
                  onChange={(e) => setShiftMin(Math.max(60, Number(e.target.value) || 480))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Expected Line Eff. (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={singleEffPct}
                  onChange={(e) => setSingleEffPct(Math.max(10, Number(e.target.value) || 55))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Cost / Minute ({currency})
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as "৳" | "$")}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-2 text-xs font-mono text-white"
                  >
                    <option value="৳">৳ BDT</option>
                    <option value="$">$ USD</option>
                  </select>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    value={costPerMin}
                    onChange={(e) => setCostPerMin(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-white"
                  />
                </div>
              </div>
            </div>

            {/* Single-Op KPI Output Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-800">
              <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Basic Time</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {singleCalc.basicMin.toFixed(3)} m
                </div>
              </div>
              <div className="bg-emerald-700 border border-emerald-500/60 rounded-xl p-3">
                <div className="text-[11px] text-emerald-100">Final SAM / SMV</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {singleCalc.samMin.toFixed(3)} m
                </div>
                <div className="text-[10px] text-emerald-100 font-mono">
                  ({singleCalc.samSec.toFixed(1)} sec)
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Pcs / Hr @100%</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {singleCalc.pph100}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  {singleCalc.pphEff}/hr @{singleEffPct}%
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Pcs / Shift</div>
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                  {singleCalc.ppsEff}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  {shiftMin}m @{singleEffPct}%
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">Labor Cost / Pc</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {currency}
                  {singleCalc.laborCostPc.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  {currency}
                  {singleCalc.laborCostDz.toFixed(2)}/dz
                </div>
              </div>
            </div>
          </div>

          {/* Right: Operator Productivity & Rating/Allowance Quick Reference */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Operator Productivity &amp; Earned Minutes Check
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Uses the calculated SAM ({singleCalc.samMin.toFixed(3)} min) to verify operator efficiency % against shift worked minutes.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pieces Completed</label>
                  <input
                    type="number"
                    min={0}
                    value={completedPcs}
                    onChange={(e) => setCompletedPcs(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Worked Minutes</label>
                  <input
                    type="number"
                    min={1}
                    value={workedMinutes}
                    onChange={(e) => setWorkedMinutes(Math.max(1, Number(e.target.value) || 480))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="text-[11px] text-slate-500">Earned Minutes</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {singleCalc.earnedMin.toFixed(1)} m
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="text-[11px] text-slate-500">Operator Efficiency</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                    {singleCalc.operatorEff.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
              <div className="font-bold text-slate-900">Standard Rating &amp; Allowance Guide</div>
              <div className="space-y-1.5 text-slate-600">
                <div><strong className="text-slate-900 font-mono">80%</strong> — Slow, hesitant movement, frequent pauses</div>
                <div><strong className="text-slate-900 font-mono">100%</strong> — Normal trained pace sustainable for 8 hours</div>
                <div><strong className="text-slate-900 font-mono">120%</strong> — Fast, brisk skilled pace above standard</div>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1 text-slate-600">
                <div className="font-semibold text-slate-900">Baseline 15% Allowance Split:</div>
                <div>5% Personal (breaks/water) + 5% Fatigue + 5% Machine Delay (bobbin/thread). Use 17–20% in 35–38°C non-AC summer floors.</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODE 2: FULL GARMENT SAM BUILDER & LINE BALANCING                    */}
      {/* ==================================================================== */}
      {mode === "garment" && (
        <div className="space-y-6">
          {/* Top KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-slate-900 text-white rounded-xl p-4">
              <div className="text-xs text-slate-400">Total Garment SMV / SAM</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-400">
                {summary.totalSmv.toFixed(2)} min
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {ops.length} ops · {summary.totalOperators} operators
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Hourly Line Target</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {Math.round(summary.hourlyTarget).toLocaleString()} pcs
              </div>
              <div className="text-xs text-slate-500 mt-1">At {lineEfficiency}% line efficiency</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Daily Output ({shiftHours}h Shift)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                {Math.round(summary.dailyTarget).toLocaleString()} pcs
              </div>
              <div className="text-xs text-slate-500 mt-1">Pitch Time: {summary.pitchTime.toFixed(2)} min</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Line Balance Efficiency</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {summary.balanceEff.toFixed(1)}%
              </div>
              <div className="text-xs text-amber-700 mt-1">
                Loss: {summary.balancingLoss.toFixed(1)}% · Bottleneck: {summary.bottleneckCycle.toFixed(2)}m
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Estimated CM Cost</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                ${summary.cmUsdPerDz.toFixed(2)}/dz
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono">৳{summary.cmBdtPerPc.toFixed(2)} / pc</div>
            </div>
          </div>

          {/* Template Loader + Parameters Row */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Garment SAM Builder &amp; Line Balancing Table
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Load an industry GSD-calibrated garment template or edit stopwatch seconds, rating %, allowances, and operators inline.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={addOperation}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add Operation</span>
                </button>
                <button
                  type="button"
                  onClick={exportSmvExcel}
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
                >
                  <Download size={14} />
                  <span>Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadTemplate(activeTemplate)}
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* 1-Click Garment Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-500 mr-1">Load Garment Template:</span>
              {(Object.keys(SAM_GARMENT_TEMPLATES) as Array<keyof typeof SAM_GARMENT_TEMPLATES>).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => loadTemplate(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    activeTemplate === k
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {SAM_GARMENT_TEMPLATES[k].label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shift Hours / Day</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  step={0.5}
                  value={shiftHours}
                  onChange={(e) => setShiftHours(Math.max(1, Number(e.target.value) || 8))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Line Efficiency (%)</label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={lineEfficiency}
                  onChange={(e) => setLineEfficiency(Math.max(10, Number(e.target.value) || 65))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Factory CPM (BDT/min)</label>
                <input
                  type="number"
                  min={0.5}
                  step={0.1}
                  value={cpmBdt}
                  onChange={(e) => setCpmBdt(Math.max(0.5, Number(e.target.value) || 2.2))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">USD Exchange Rate (৳)</label>
                <input
                  type="number"
                  min={1}
                  value={usdRate}
                  onChange={(e) => setUsdRate(Math.max(1, Number(e.target.value) || 120))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            {/* Operations Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-2.5 py-2.5">#</th>
                    <th className="px-3 py-2.5">Operation</th>
                    <th className="px-2.5 py-2.5">Machine</th>
                    <th className="px-2.5 py-2.5 text-right">Obs (sec)</th>
                    <th className="px-2.5 py-2.5 text-right">Rating %</th>
                    <th className="px-2.5 py-2.5 text-right">Allow %</th>
                    <th className="px-2.5 py-2.5 text-right">Ops</th>
                    <th className="px-2.5 py-2.5 text-right">Basic (m)</th>
                    <th className="px-2.5 py-2.5 text-right">SMV (m)</th>
                    <th className="px-2.5 py-2.5 text-right">Cycle/Op</th>
                    <th className="px-2.5 py-2.5 text-right">Cap/Hr</th>
                    <th className="px-2 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {computedOps.map((o, idx) => {
                    const isBottleneck = o.cyclePerStation === summary.bottleneckCycle && computedOps.length > 1;
                    return (
                      <tr key={o.id} className={isBottleneck ? "bg-amber-50/70" : "hover:bg-slate-50"}>
                        <td className="px-2.5 py-2 font-mono text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={o.name}
                            onChange={(e) => updateOp(o.id, "name", e.target.value)}
                            className="w-48 bg-white border border-slate-200 rounded px-2 py-1 text-xs font-medium text-slate-900"
                          />
                          {isBottleneck && (
                            <div className="text-[11px] font-semibold text-amber-800 mt-0.5">
                              Bottleneck station
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2">
                          <input
                            type="text"
                            value={o.machine}
                            onChange={(e) => updateOp(o.id, "machine", e.target.value)}
                            className="w-24 bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <input
                            type="number"
                            min={1}
                            step={0.5}
                            value={o.observedSec}
                            onChange={(e) => updateOp(o.id, "observedSec", Math.max(1, Number(e.target.value) || 1))}
                            className="w-16 text-right bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <input
                            type="number"
                            min={50}
                            max={150}
                            value={o.ratingPct}
                            onChange={(e) => updateOp(o.id, "ratingPct", Math.max(50, Number(e.target.value) || 100))}
                            className="w-16 text-right bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <input
                            type="number"
                            min={0}
                            max={50}
                            value={o.allowancePct}
                            onChange={(e) => updateOp(o.id, "allowancePct", Math.max(0, Number(e.target.value) || 0))}
                            className="w-16 text-right bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={o.operators}
                            onChange={(e) => updateOp(o.id, "operators", Math.max(1, Number(e.target.value) || 1))}
                            className="w-14 text-right bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-600">
                          {o.basicMin.toFixed(3)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                          {o.smv.toFixed(3)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {o.cyclePerStation.toFixed(2)}m
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                          {Math.round(o.stationHourly)}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeOp(o.id)}
                            disabled={ops.length <= 1}
                            className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1 cursor-pointer"
                            title="Remove operation"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Visual Line Balance Pitch Chart */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Station Workload vs Pitch Time ({summary.pitchTime.toFixed(2)} min)
                </span>
                <span className="text-slate-500">Bottleneck: {summary.bottleneckOp}</span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {computedOps.map((o) => {
                  const pct =
                    summary.bottleneckCycle > 0
                      ? Math.min(100, (o.cyclePerStation / summary.bottleneckCycle) * 100)
                      : 0;
                  const isOverPitch = o.cyclePerStation > summary.pitchTime * 1.05;
                  return (
                    <div key={`bar-${o.id}`} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <div className="col-span-4 sm:col-span-3 truncate text-slate-700 font-medium">{o.name}</div>
                      <div className="col-span-6 sm:col-span-7 bg-slate-100 rounded h-2.5 overflow-hidden">
                        <div
                          className={`h-full rounded transition-all ${isOverPitch ? "bg-amber-600" : "bg-blue-600"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="col-span-2 text-right font-mono tabular-nums text-slate-700">
                        {o.cyclePerStation.toFixed(2)}m ({o.operators})
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODE 3: GARMENT SAM BENCHMARKS, 5-STEP TIME STUDY, MISTAKES & FAQS  */}
      {/* ==================================================================== */}
      {mode === "reference" && (
        <div className="space-y-6">
          {/* 12 Common Garment SAM Benchmarks Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                SAM Reference Table for Common Garment Types
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Standard Allowed Minute ranges and primary construction drivers across 12 export apparel categories.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Garment Type</th>
                    <th className="px-4 py-3 whitespace-nowrap">Typical SAM Range (min)</th>
                    <th className="px-4 py-3">Key Construction Variables</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {SAM_GARMENT_BENCHMARKS.map((row) => (
                    <tr key={row.garment} className="hover:bg-slate-50">
                      <td className="px-5 py-2.5 font-bold text-slate-900 whitespace-nowrap">{row.garment}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {row.rangeMin} min
                      </td>
                      <td className="px-4 py-2.5">{row.variables}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5-Step Time Study + 6 Common SAM Mistakes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Step-by-Step Stopwatch Time Study Procedure
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Standard 30-minute IE protocol for setting accurate floor SAM values.
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {SAM_TIMESTUDY_STEPS.map((s) => (
                  <div key={s.step} className="py-3 flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-slate-900 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {s.step}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{s.title}</div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{s.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  6 Common SAM Calculation Mistakes That Cost Money
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Field pitfalls that distort CMT quotes, piece-rate pay, and daily delivery commitments.
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {SAM_COMMON_MISTAKES.map((m) => (
                  <div key={m.title} className="py-3">
                    <div className="text-xs font-bold text-slate-900">{m.title}</div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{m.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* SAM / SMV FAQs */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">SAM &amp; SMV Engineering FAQs</h3>
            <div className="divide-y divide-slate-100">
              {SAM_SMV_FAQS.map((faq) => (
                <div key={faq.q} className="py-3">
                  <div className="text-xs font-bold text-slate-900">{faq.q}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// ============================================================================
// 2. AQL INSPECTOR & DHU QUALITY CALCULATORS
// ============================================================================
export function AqlAndDhuCalculators() {
  // AQL state
  const [lotSize, setLotSize] = useState(5000);
  const [inspectionLevel, setInspectionLevel] = useState<"level1" | "level2" | "level3">("level2");
  const [majorAql, setMajorAql] = useState<AqlLevelKey>("2.5");
  const [minorAql, setMinorAql] = useState<AqlLevelKey>("4.0");
  const [foundMajor, setFoundMajor] = useState(4);
  const [foundMinor, setFoundMinor] = useState(8);

  const aqlResult = useMemo(() => {
    const qty = Math.max(2, Number(lotSize) || 2);
    const row = AQL_LOT_RANGES.find((r) => qty >= r.min && qty <= r.max) || AQL_LOT_RANGES[AQL_LOT_RANGES.length - 1];
    const codeLetter = row[inspectionLevel];
    const sampleSize = AQL_SAMPLE_SIZES[codeLetter] || 200;
    const majorAc = AQL_ACCEPT_LIMITS[codeLetter]?.[majorAql] ?? 10;
    const minorAc = AQL_ACCEPT_LIMITS[codeLetter]?.[minorAql] ?? 14;
    const majorPass = foundMajor <= majorAc;
    const minorPass = foundMinor <= minorAc;
    const passed = majorPass && minorPass;
    return {
      rangeLabel: row.label,
      codeLetter,
      sampleSize: Math.min(qty, sampleSize),
      majorAc,
      majorRe: majorAc + 1,
      minorAc,
      minorRe: minorAc + 1,
      majorPass,
      minorPass,
      passed,
    };
  }, [lotSize, inspectionLevel, majorAql, minorAql, foundMajor, foundMinor]);

  // DHU state
  const [inspectedPcs, setInspectedPcs] = useState(400);
  const [defectsFound, setDefectsFound] = useState(11);
  const [defectiveGarments, setDefectiveGarments] = useState(9);

  const dhuMetrics = useMemo(() => {
    const pcs = Math.max(1, inspectedPcs);
    const dhu = (defectsFound / pcs) * 100;
    const defectPct = (defectiveGarments / pcs) * 100;
    const band =
      dhu < 2
        ? { label: "World-Class Export Standard", color: "text-emerald-700" }
        : dhu <= 4
        ? { label: "Acceptable RMG Tolerance", color: "text-blue-700" }
        : dhu <= 6.5
        ? { label: "Warning — Inline QC Action Needed", color: "text-amber-700" }
        : { label: "Critical — Stop-Line Audit Required", color: "text-rose-700" };
    return { dhu, defectPct, band };
  }, [inspectedPcs, defectsFound, defectiveGarments]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* AQL Calculator */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            ISO 2859-1 / ANSI Z1.4 AQL Inspector
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Calculate exact sample size, Accept/Reject limits, and pass/fail shipment audit verdicts for H&amp;M, Zara, Next, and global RMG buyers.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Shipment Lot Quantity (pcs)</label>
            <input
              type="number"
              min={2}
              value={lotSize}
              onChange={(e) => setLotSize(Math.max(2, Number(e.target.value) || 2))}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">General Inspection Level</label>
            <select
              value={inspectionLevel}
              onChange={(e) => setInspectionLevel(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs"
            >
              <option value="level1">Level I (Reduced / Trusted)</option>
              <option value="level2">Level II (Standard Garment Export)</option>
              <option value="level3">Level III (Tightened / High Risk)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Major Defects AQL</label>
            <select
              value={majorAql}
              onChange={(e) => setMajorAql(e.target.value as AqlLevelKey)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
            >
              {(["0.65", "1.0", "1.5", "2.5", "4.0", "6.5"] as AqlLevelKey[]).map((v) => (
                <option key={v} value={v}>AQL {v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Minor Defects AQL</label>
            <select
              value={minorAql}
              onChange={(e) => setMinorAql(e.target.value as AqlLevelKey)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
            >
              {(["0.65", "1.0", "1.5", "2.5", "4.0", "6.5"] as AqlLevelKey[]).map((v) => (
                <option key={v} value={v}>AQL {v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Actual Major Defects Found</label>
            <input
              type="number"
              min={0}
              value={foundMajor}
              onChange={(e) => setFoundMajor(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Actual Minor Defects Found</label>
            <input
              type="number"
              min={0}
              value={foundMinor}
              onChange={(e) => setFoundMinor(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-4 grid grid-cols-3 gap-3 text-center">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-[11px] text-slate-500">Code Letter</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">{aqlResult.codeLetter}</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-[11px] text-slate-500">Sample Size</div>
            <div className="text-xl font-bold font-mono text-blue-700 mt-0.5 tabular-nums">
              {aqlResult.sampleSize} pcs
            </div>
          </div>
          <div
            className={`border rounded-lg p-3 ${
              aqlResult.passed
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            <div className="text-[11px]">Audit Verdict</div>
            <div className="text-xl font-bold mt-0.5 flex items-center justify-center gap-1">
              {aqlResult.passed ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
              <span>{aqlResult.passed ? "PASS" : "FAIL"}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="border border-slate-200 rounded-lg p-3 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Major (AQL {majorAql})</span>
            <span className="font-mono tabular-nums">
              Ac <strong className="text-emerald-700">{aqlResult.majorAc}</strong> / Re{" "}
              <strong className="text-rose-700">{aqlResult.majorRe}</strong>
            </span>
          </div>
          <div className="border border-slate-200 rounded-lg p-3 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Minor (AQL {minorAql})</span>
            <span className="font-mono tabular-nums">
              Ac <strong className="text-emerald-700">{aqlResult.minorAc}</strong> / Re{" "}
              <strong className="text-rose-700">{aqlResult.minorRe}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* DHU Quality Calculator */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 flex flex-col justify-between">
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              DHU (Defects Per Hundred Units) Calculator
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Evaluate end-line sewing and post-wash inspection quality against Bangladesh RMG export thresholds.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Garments Inspected (pcs)</label>
              <input
                type="number"
                min={1}
                value={inspectedPcs}
                onChange={(e) => setInspectedPcs(Math.max(1, Number(e.target.value) || 1))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Total Defects Counted</label>
                <input
                  type="number"
                  min={0}
                  value={defectsFound}
                  onChange={(e) => setDefectsFound(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Defective Garments (pcs)</label>
                <input
                  type="number"
                  min={0}
                  value={defectiveGarments}
                  onChange={(e) => setDefectiveGarments(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <div className="bg-slate-900 text-white rounded-xl p-4">
              <div className="text-xs text-slate-400">Calculated DHU</div>
              <div className="text-3xl font-bold font-mono tabular-nums mt-1 text-emerald-400">
                {dhuMetrics.dhu.toFixed(2)}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Formula: ({defectsFound} ÷ {inspectedPcs}) × 100
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Defective Garment Rate</div>
              <div className="text-3xl font-bold font-mono tabular-nums mt-1 text-slate-900">
                {dhuMetrics.defectPct.toFixed(2)}%
              </div>
              <div className={`text-xs font-semibold mt-1 ${dhuMetrics.band.color}`}>
                {dhuMetrics.band.label}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-slate-900">Bangladesh RMG QC Reference Targets</div>
          <div>Inline Sewing DHU Target: &lt; 3.0% · End-Line Finishing DHU: &lt; 2.0% · Wash Stage Rejection: &lt; 1.0%</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. MARKER EFFICIENCY, FABRIC CONSUMPTION & GARMENT COST SHEET BUILDER
// ============================================================================
export function FabricMarkerAndCostCalculators() {
  // Marker Efficiency state
  const [markerLengthYds, setMarkerLengthYds] = useState(6.2);
  const [markerWidthIn, setMarkerWidthIn] = useState(60);
  const [patternAreaSqIn, setPatternAreaSqIn] = useState(11750);
  const [garmentsInMarker, setGarmentsInMarker] = useState(6);
  const [fabricPricePerYd, setFabricPricePerYd] = useState(3.4);

  const markerMetrics = useMemo(() => {
    const markerAreaSqIn = Math.max(1, markerLengthYds * 36 * markerWidthIn);
    const eff = Math.min(100, (patternAreaSqIn / markerAreaSqIn) * 100);
    const waste = Math.max(0, 100 - eff);
    const ydsPerGarment = garmentsInMarker > 0 ? markerLengthYds / garmentsInMarker : 0;
    const wasteCostPer1000 = ydsPerGarment * 1000 * (waste / 100) * fabricPricePerYd;
    return { markerAreaSqIn, eff, waste, ydsPerGarment, wasteCostPer1000 };
  }, [markerLengthYds, markerWidthIn, patternAreaSqIn, garmentsInMarker, fabricPricePerYd]);

  // Fabric Consumption state (Knit GSM)
  const [bodyLenCm, setBodyLenCm] = useState(72);
  const [sleeveLenCm, setSleeveLenCm] = useState(24);
  const [halfChestCm, setHalfChestCm] = useState(54);
  const [seamAllowCm, setSeamAllowCm] = useState(6);
  const [fabricGsm, setFabricGsm] = useState(180);
  const [wastagePct, setWastagePct] = useState(8);
  const [orderQtyPcs, setOrderQtyPcs] = useState(10000);

  const fabricMetrics = useMemo(() => {
    // Knit consumption formula: ((Body + Sleeve + Allow) * (HalfChest + Allow) * 2 * GSM * 12) / 10,000,000 * (1 + wastage)
    const lengthTerm = bodyLenCm + sleeveLenCm + seamAllowCm;
    const widthTerm = halfChestCm + seamAllowCm / 2;
    const rawKgPerDz = (lengthTerm * widthTerm * 2 * fabricGsm * 12) / 10000000;
    const kgPerDz = rawKgPerDz * (1 + wastagePct / 100);
    const kgPerPc = kgPerDz / 12;
    const totalOrderKg = kgPerPc * orderQtyPcs;
    return { kgPerDz, kgPerPc, totalOrderKg };
  }, [bodyLenCm, sleeveLenCm, halfChestCm, seamAllowCm, fabricGsm, wastagePct, orderQtyPcs]);

  // Cost Sheet Template state
  const [styleRef, setStyleRef] = useState("HM-8892-ENZYME-TEE");
  const [buyerRef, setBuyerRef] = useState("H&M");
  const [costSheet, setCostSheet] = useState({
    fabricCostDz: 18.5,
    trimAccessoriesDz: 3.2,
    washProcessDz: 4.8,
    printEmbroideryDz: 1.5,
    cmCostDz: 9.6,
    commercialTestingDz: 1.4,
    overheadPct: 5,
    profitMarginPct: 10,
  });

  const costSummary = useMemo(() => {
    const directDz =
      costSheet.fabricCostDz +
      costSheet.trimAccessoriesDz +
      costSheet.washProcessDz +
      costSheet.printEmbroideryDz +
      costSheet.cmCostDz +
      costSheet.commercialTestingDz;
    const overheadDz = directDz * (costSheet.overheadPct / 100);
    const subtotalDz = directDz + overheadDz;
    const profitDz = subtotalDz * (costSheet.profitMarginPct / 100);
    const fobDz = subtotalDz + profitDz;
    const fobPc = fobDz / 12;
    return { directDz, overheadDz, subtotalDz, profitDz, fobDz, fobPc };
  }, [costSheet]);

  const exportCostSheetExcel = async () => {
    const XLSX = await import("xlsx");
    const rows = [
      { Component: "Style / Buyer", Value: `${styleRef} (${buyerRef})`, "USD / Dozen": "", "USD / Piece": "" },
      { Component: "Fabric Cost", Value: "", "USD / Dozen": costSheet.fabricCostDz, "USD / Piece": Number((costSheet.fabricCostDz / 12).toFixed(3)) },
      { Component: "Trims & Accessories", Value: "", "USD / Dozen": costSheet.trimAccessoriesDz, "USD / Piece": Number((costSheet.trimAccessoriesDz / 12).toFixed(3)) },
      { Component: "Garment Wash (Wet / Dry)", Value: "", "USD / Dozen": costSheet.washProcessDz, "USD / Piece": Number((costSheet.washProcessDz / 12).toFixed(3)) },
      { Component: "Print / Embroidery", Value: "", "USD / Dozen": costSheet.printEmbroideryDz, "USD / Piece": Number((costSheet.printEmbroideryDz / 12).toFixed(3)) },
      { Component: "CM (Cost of Making)", Value: "", "USD / Dozen": costSheet.cmCostDz, "USD / Piece": Number((costSheet.cmCostDz / 12).toFixed(3)) },
      { Component: "Commercial & Lab Testing", Value: "", "USD / Dozen": costSheet.commercialTestingDz, "USD / Piece": Number((costSheet.commercialTestingDz / 12).toFixed(3)) },
      { Component: `Factory Overhead (${costSheet.overheadPct}%)`, Value: "", "USD / Dozen": Number(costSummary.overheadDz.toFixed(2)), "USD / Piece": Number((costSummary.overheadDz / 12).toFixed(3)) },
      { Component: `Profit Margin (${costSheet.profitMarginPct}%)`, Value: "", "USD / Dozen": Number(costSummary.profitDz.toFixed(2)), "USD / Piece": Number((costSummary.profitDz / 12).toFixed(3)) },
      { Component: "TOTAL FOB QUOTE", Value: "", "USD / Dozen": Number(costSummary.fobDz.toFixed(2)), "USD / Piece": Number(costSummary.fobPc.toFixed(3)) },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "FOB_Cost_Sheet");
    XLSX.writeFile(wb, `Garment_Cost_Sheet_${styleRef.replace(/[^a-zA-Z0-9_-]/g, "_")}.xlsx`);
    toast.success("Downloaded Garment FOB Cost Sheet (.xlsx)");
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Marker Efficiency Calculator */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Marker Efficiency Calculator</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Measure CAD cutting marker fabric utilization, waste percentage, and dollar savings per 1,000 garments.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Marker Length (yards)</label>
              <input
                type="number"
                step={0.1}
                min={0.5}
                value={markerLengthYds}
                onChange={(e) => setMarkerLengthYds(Math.max(0.5, Number(e.target.value) || 1))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Usable Width (inches)</label>
              <input
                type="number"
                min={20}
                value={markerWidthIn}
                onChange={(e) => setMarkerWidthIn(Math.max(20, Number(e.target.value) || 60))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Pattern Area (sq. in)</label>
              <input
                type="number"
                min={100}
                value={patternAreaSqIn}
                onChange={(e) => setPatternAreaSqIn(Math.max(100, Number(e.target.value) || 100))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Garments in Marker / Price ($/yd)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={garmentsInMarker}
                  onChange={(e) => setGarmentsInMarker(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono tabular-nums"
                  title="Garments in marker"
                />
                <input
                  type="number"
                  step={0.1}
                  min={0.1}
                  value={fabricPricePerYd}
                  onChange={(e) => setFabricPricePerYd(Math.max(0.1, Number(e.target.value) || 1))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono tabular-nums"
                  title="Fabric price USD/yard"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Fabric Utilization</span>
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                {markerMetrics.eff.toFixed(1)}% Used · {markerMetrics.waste.toFixed(1)}% Waste
              </span>
            </div>
            <div className="w-full h-3 bg-rose-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600" style={{ width: `${markerMetrics.eff}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <div className="text-slate-500">Yds / Garment</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                  {markerMetrics.ydsPerGarment.toFixed(2)} yd
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <div className="text-slate-500">Marker Area</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                  {Math.round(markerMetrics.markerAreaSqIn).toLocaleString()} in²
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <div className="text-slate-500">Waste / 1K Pcs</div>
                <div className="font-mono font-bold text-rose-700 mt-0.5 tabular-nums">
                  ${markerMetrics.wasteCostPer1000.toFixed(0)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Fabric Consumption Calculator */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Fabric Consumption Calculator (Knit GSM)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Estimate Kg per dozen, Kg per garment, and total bulk order fabric booking including cutting &amp; wash shrinkage allowance.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Body Length (cm)</label>
              <input
                type="number"
                value={bodyLenCm}
                onChange={(e) => setBodyLenCm(Math.max(10, Number(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sleeve Length (cm)</label>
              <input
                type="number"
                value={sleeveLenCm}
                onChange={(e) => setSleeveLenCm(Math.max(0, Number(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">1/2 Chest (cm)</label>
              <input
                type="number"
                value={halfChestCm}
                onChange={(e) => setHalfChestCm(Math.max(10, Number(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSM (g/m²)</label>
              <input
                type="number"
                value={fabricGsm}
                onChange={(e) => setFabricGsm(Math.max(60, Number(e.target.value) || 180))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Wastage + Shrink %</label>
              <input
                type="number"
                value={wastagePct}
                onChange={(e) => setWastagePct(Math.max(0, Number(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Order Qty (pcs)</label>
              <input
                type="number"
                value={orderQtyPcs}
                onChange={(e) => setOrderQtyPcs(Math.max(1, Number(e.target.value) || 1))}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200">
            <div className="bg-slate-900 text-white rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">Consumption / Dz</div>
              <div className="text-xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
                {fabricMetrics.kgPerDz.toFixed(2)} kg
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Weight / Garment</div>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                {(fabricMetrics.kgPerPc * 1000).toFixed(0)} g
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Total Order Booking</div>
              <div className="text-xl font-bold font-mono text-blue-700 mt-1 tabular-nums">
                {Math.round(fabricMetrics.totalOrderKg).toLocaleString()} kg
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Garment Cost Sheet Template */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calculator size={16} className="text-blue-600" />
              <span>Garment FOB Cost Sheet Template</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Build buyer-ready FOB quotations combining Fabric, Trims, Garment Washing, CM, Overhead, and Margin — export directly to Excel.
            </p>
          </div>
          <button
            type="button"
            onClick={exportCostSheetExcel}
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
          >
            <Download size={14} />
            <span>Export Cost Sheet (.xlsx)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Style Reference</label>
              <input
                type="text"
                value={styleRef}
                onChange={(e) => setStyleRef(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Buyer</label>
              <input
                type="text"
                value={buyerRef}
                onChange={(e) => setBuyerRef(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fabric ($ / dz)</label>
              <input
                type="number"
                step={0.1}
                value={costSheet.fabricCostDz}
                onChange={(e) => setCostSheet({ ...costSheet, fabricCostDz: Number(e.target.value) || 0 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trims &amp; Acc ($ / dz)</label>
              <input
                type="number"
                step={0.1}
                value={costSheet.trimAccessoriesDz}
                onChange={(e) => setCostSheet({ ...costSheet, trimAccessoriesDz: Number(e.target.value) || 0 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Garment Wash ($ / dz)</label>
              <input
                type="number"
                step={0.1}
                value={costSheet.washProcessDz}
                onChange={(e) => setCostSheet({ ...costSheet, washProcessDz: Number(e.target.value) || 0 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Print / Emb ($ / dz)</label>
              <input
                type="number"
                step={0.1}
                value={costSheet.printEmbroideryDz}
                onChange={(e) => setCostSheet({ ...costSheet, printEmbroideryDz: Number(e.target.value) || 0 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">CM Cost ($ / dz)</label>
              <input
                type="number"
                step={0.1}
                value={costSheet.cmCostDz}
                onChange={(e) => setCostSheet({ ...costSheet, cmCostDz: Number(e.target.value) || 0 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Commercial / Test ($ / dz)</label>
              <input
                type="number"
                step={0.1}
                value={costSheet.commercialTestingDz}
                onChange={(e) => setCostSheet({ ...costSheet, commercialTestingDz: Number(e.target.value) || 0 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Overhead %</label>
                <input
                  type="number"
                  value={costSheet.overheadPct}
                  onChange={(e) => setCostSheet({ ...costSheet, overheadPct: Number(e.target.value) || 0 })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Profit %</label>
                <input
                  type="number"
                  value={costSheet.profitMarginPct}
                  onChange={(e) => setCostSheet({ ...costSheet, profitMarginPct: Number(e.target.value) || 0 })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Live Cost Summary Box */}
          <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5 text-xs">
              <div className="text-slate-400 font-semibold">FOB Quotation Breakdown</div>
              <div className="flex justify-between">
                <span className="text-slate-300">Direct Material &amp; CM / dz</span>
                <span className="font-mono tabular-nums">${costSummary.directDz.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Overhead ({costSheet.overheadPct}%)</span>
                <span className="font-mono tabular-nums">${costSummary.overheadDz.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Profit Margin ({costSheet.profitMarginPct}%)</span>
                <span className="font-mono tabular-nums text-emerald-400">${costSummary.profitDz.toFixed(2)}</span>
              </div>
            </div>
            <div className="border-t border-slate-800 pt-4 grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-slate-400">FOB / Piece</div>
                <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                  ${costSummary.fobPc.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">FOB / Dozen</div>
                <div className="text-2xl font-bold font-mono text-white tabular-nums">
                  ${costSummary.fobDz.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
