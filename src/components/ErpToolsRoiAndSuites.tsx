import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  TrendingUp,
  Clock,
  ArrowUpRight,
  Check,
  X,
  Trophy,
  Cpu,
  Factory,
  Layers,
  BookOpen,
  Plus,
  Search,
} from "lucide-react";
import {
  COUNTRY_ROI_PROFILES,
  ERP_COMPARISON_MATRIX,
  BANGLADESH_RMG_CLUSTERS,
  BANGLADESH_WAGE_GRADES,
  BANGLADESH_RMG_MACRO_KPIS,
  BANGLADESH_CMT_PRICING_2026,
  BANGLADESH_RMG_HUBS_SHARE,
  BANGLADESH_FLOOR_CHALLENGES,
  BANGLADESH_BUYER_COMPLIANCE_LIST,
  BANGLADESH_RMG_FAQS,
  FREE_ERP_COMPARISON_LIST,
  ERP_GUIDE_ARTICLES,
  OPERATOR_LEADERBOARD_SEED,
  EFFICIENCY_PILLARS,
  type ErpGuideArticle,
} from "../data/erpToolsData";
import { ERP_BLOG_CATALOG } from "../data/erpBlogCatalog";

function formatCompactCurrency(symbol: string, value: number): string {
  if (value >= 1_000_000_000) return `${symbol}${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${symbol}${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${symbol}${(value / 1_000).toFixed(1)}K`;
  return `${symbol}${value.toFixed(0)}`;
}

// ============================================================================
// 1. FACTORY ROI CALCULATOR (Country + Sliders -> Monthly/Annual Savings)
// ============================================================================
export function FactoryRoiCalculator() {
  const [countryCode, setCountryCode] = useState("BD");
  const [operators, setOperators] = useState(3290);
  const [piecesPerDay, setPiecesPerDay] = useState(3000);
  const [avgPieceRate, setAvgPieceRate] = useState(155);
  const [productivityGainPct, setProductivityGainPct] = useState(8);

  const profile = useMemo(
    () => COUNTRY_ROI_PROFILES.find((c) => c.code === countryCode) || COUNTRY_ROI_PROFILES[0],
    [countryCode]
  );

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    const next = COUNTRY_ROI_PROFILES.find((c) => c.code === code);
    if (next) setAvgPieceRate(next.defaultPieceRate);
  };

  const metrics = useMemo(() => {
    // Monthly labor value = pieces/day * avgPieceRate * 26 working days
    // Productivity gain + leakage recovery drives monthly savings
    const monthlyOutputValue = piecesPerDay * avgPieceRate * profile.workingDaysPerMonth;
    const gainSavings = monthlyOutputValue * (productivityGainPct / 100) * 0.30;
    const leakageSaved = operators * (avgPieceRate * 0.042);
    const monthlySavings = gainSavings + leakageSaved;
    const annualSavings = monthlySavings * 12;
    // Benchmark against traditional deployment baseline for payback/ROI multiple
    const baselineSystemCostAnnual = Math.max(1, operators * 0.35 * profile.usdRate * 12 * 0.10);
    const roiMultiple = Math.min(25, Math.max(1.2, annualSavings / baselineSystemCostAnnual));
    const paybackMonths = Math.max(0.5, 12 / roiMultiple);
    return {
      monthlySavings,
      annualSavings,
      paybackMonths,
      roiMultiple,
    };
  }, [operators, piecesPerDay, avgPieceRate, productivityGainPct, profile]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            What&apos;s ERP worth to your factory?
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Pick your country, adjust the sliders. See your monthly savings, annual returns, and payback period.
          </p>
        </div>
      </div>

      <div className="bg-slate-950 text-white rounded-2xl p-6 md:p-8 border border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Interactive Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Factory Country
              </label>
              <select
                value={countryCode}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="w-full bg-white text-slate-900 font-semibold text-sm rounded-lg px-3.5 py-2.5 focus:outline-none"
              >
                {COUNTRY_ROI_PROFILES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.currency})
                  </option>
                ))}
              </select>
            </div>

            {/* Operators Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-300">Operators</span>
                <span className="font-mono font-bold text-emerald-400 text-sm tabular-nums">
                  {operators.toLocaleString()}
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={5000}
                step={10}
                value={operators}
                onChange={(e) => setOperators(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>10</span>
                <span>5,000</span>
              </div>
            </div>

            {/* Pieces per day Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-300">Pieces per Day (Total)</span>
                <span className="font-mono font-bold text-emerald-400 text-sm tabular-nums">
                  {piecesPerDay.toLocaleString()}
                </span>
              </div>
              <input
                type="range"
                min={200}
                max={100000}
                step={200}
                value={piecesPerDay}
                onChange={(e) => setPiecesPerDay(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>200</span>
                <span>100,000</span>
              </div>
            </div>

            {/* Avg Piece Rate Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-300">Avg Piece Rate</span>
                <span className="font-mono font-bold text-emerald-400 text-sm tabular-nums">
                  {profile.currency}
                  {avgPieceRate.toLocaleString()}
                </span>
              </div>
              <input
                type="range"
                min={profile.minPieceRate}
                max={profile.maxPieceRate}
                step={profile.maxPieceRate > 1000 ? 500 : profile.maxPieceRate <= 10 ? 0.05 : 1}
                value={avgPieceRate}
                onChange={(e) => setAvgPieceRate(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>
                  {profile.currency}
                  {profile.minPieceRate}
                </span>
                <span>
                  {profile.currency}
                  {profile.maxPieceRate.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Productivity Gain Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-300">Productivity Gain</span>
                <span className="font-mono font-bold text-emerald-400 text-sm tabular-nums">
                  {productivityGainPct}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={15}
                step={1}
                value={productivityGainPct}
                onChange={(e) => setProductivityGainPct(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>5%</span>
                <span>15%</span>
              </div>
            </div>
          </div>

          {/* Right: 4 KPI Result Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <Briefcase size={18} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Monthly Savings
              </div>
              <div className="text-3xl font-extrabold font-mono tabular-nums text-white">
                {formatCompactCurrency(profile.currency, metrics.monthlySavings)}
              </div>
            </div>

            <div className="bg-emerald-700 border border-emerald-500/60 rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-white/15 text-white flex items-center justify-center">
                <TrendingUp size={18} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                Annual Savings
              </div>
              <div className="text-3xl font-extrabold font-mono tabular-nums text-white">
                {formatCompactCurrency(profile.currency, metrics.annualSavings)}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <Clock size={18} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Payback Period
              </div>
              <div className="text-3xl font-extrabold font-mono tabular-nums text-white">
                {metrics.paybackMonths.toFixed(1)} mo
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <ArrowUpRight size={18} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Estimated Efficiency ROI
              </div>
              <div className="text-3xl font-extrabold font-mono tabular-nums text-white">
                {metrics.roiMultiple.toFixed(1)}×
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. EXCEL vs GENERIC ERP vs ERP SYSTEM COMPARISON & FREE ERP STACKS
// ============================================================================
export function ErpComparisonMatrixSection() {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Excel vs Generic ERP vs ERP SYSTEM
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct comparison of floor tracking speed, bundle automation, hardware telemetry, and total ownership cost.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-3.5 text-left text-slate-500 bg-slate-50">Capability</th>
                <th className="px-6 py-3.5 text-center text-slate-600 bg-slate-50">Excel</th>
                <th className="px-6 py-3.5 text-center text-slate-600 bg-slate-50">Generic ERP</th>
                <th className="px-6 py-3.5 text-center text-emerald-800 bg-emerald-50">ERP SYSTEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ERP_COMPARISON_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="px-6 py-4 font-semibold text-slate-900">{row.capability}</td>
                  <td className="px-6 py-4 text-center text-slate-700">
                    {row.excel === "No" ? (
                      <X size={16} className="inline text-slate-500" />
                    ) : (
                      <span className="text-xs font-medium">{row.excel}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center text-slate-700">
                    {row.genericErp === "No" ? (
                      <X size={16} className="inline text-slate-500" />
                    ) : row.genericPartial ? (
                      <span className="italic text-slate-600 text-xs">Partial</span>
                    ) : (
                      <span className="text-xs font-medium">{row.genericErp}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center bg-emerald-50/70">
                    <span className="inline-flex items-center justify-center gap-1.5 text-emerald-700 font-bold text-xs">
                      <Check size={16} strokeWidth={2.5} />
                      <span>{row.washErp}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Free & Open-Source Garment ERP Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Free &amp; Open-Source Garment ERP Ecosystem
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Zero-license ERP architectures ready to run alongside your ERP SYSTEM database or self-hosted Docker stack.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">ERP System</th>
                <th className="px-4 py-3">Architecture</th>
                <th className="px-4 py-3">License</th>
                <th className="px-4 py-3">Best RMG Use Case</th>
                <th className="px-4 py-3">QR Bundle</th>
                <th className="px-4 py-3">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {FREE_ERP_COMPARISON_LIST.map((erp) => (
                <tr key={erp.name} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-bold text-slate-900 whitespace-nowrap">{erp.name}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{erp.stack}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{erp.license}</td>
                  <td className="px-4 py-3">{erp.bestFor}</td>
                  <td className="px-4 py-3 font-semibold whitespace-nowrap">{erp.qrBundle}</td>
                  <td className="px-4 py-3 font-mono text-emerald-700 font-semibold whitespace-nowrap">{erp.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. BANGLADESH RMG HUB, OPERATOR LEADERBOARD, EFFICIENCY ANALYZER & MES
// ============================================================================
export function BangladeshRmgAndMesSection() {
  const [operators, setOperators] = useState(OPERATOR_LEADERBOARD_SEED);
  const [newOpName, setNewOpName] = useState("");
  const [newOpLine, setNewOpLine] = useState("Line 06");
  const [newOpTask, setNewOpTask] = useState("Back Pocket Attach");
  const [newOpSmv, setNewOpSmv] = useState(1.4);
  const [newOpPcs, setNewOpPcs] = useState(310);

  const [pillarScores, setPillarScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(EFFICIENCY_PILLARS.map((p) => [p.id, p.defaultScore]))
  );

  const rankedOperators = useMemo(() => {
    return [...operators]
      .map((op) => {
        const efficiency = op.workMin > 0 ? ((op.pcsToday * op.smv) / op.workMin) * 100 : 0;
        const earnedBdt = op.pcsToday * op.pieceRateBdt;
        return { ...op, efficiency, earnedBdt };
      })
      .sort((a, b) => b.efficiency - a.efficiency);
  }, [operators]);

  const handleAddOperator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOpName.trim()) return;
    setOperators((prev) => [
      ...prev,
      {
        id: `OP-${101 + prev.length}`,
        name: newOpName.trim(),
        line: newOpLine.trim() || "Line 01",
        operation: newOpTask.trim() || "General Sewing",
        smv: Math.max(0.2, newOpSmv),
        pcsToday: Math.max(1, newOpPcs),
        workMin: 480,
        pieceRateBdt: Number((newOpSmv * 3.3).toFixed(2)),
      },
    ]);
    setNewOpName("");
  };

  const overallEfficiencyIndex = useMemo(() => {
    const vals = Object.values(pillarScores) as number[];
    return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
  }, [pillarScores]);

  const weakestPillar = useMemo(() => {
    return EFFICIENCY_PILLARS.reduce((minP, p) =>
      (pillarScores[p.id] ?? 0) < (pillarScores[minP.id] ?? 0) ? p : minP
    );
  }, [pillarScores]);

  return (
    <div className="space-y-6">
      {/* Bangladesh RMG 2026 Macro KPI Strip & Post-LDC Productivity Gap */}
      <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-400">
              Bangladesh RMG Post-LDC Compliance &amp; 2026 Sector Intelligence
            </p>
            <h3 className="text-xl font-bold text-white mt-1 tracking-tight">
              Garment Production Tracking Built for the World&apos;s 2nd Largest Exporter
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
              ILO benchmark data shows Bangladesh sewing line efficiency averages <strong className="text-white">40%–60%</strong> vs <strong className="text-emerald-300">75%–85%</strong> in Vietnam and China — a 25–30 percentage point gap driven by manual registers, hidden bottlenecks, and piece-count disputes.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shrink-0">
            <div className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2">
              <div className="text-slate-400">QR Accuracy</div>
              <div className="font-mono font-bold text-emerald-400 text-sm">95–99%</div>
            </div>
            <div className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2">
              <div className="text-slate-400">Hardware Capex</div>
              <div className="font-mono font-bold text-white text-sm">৳0 Start</div>
            </div>
            <div className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2">
              <div className="text-slate-400">Typical CPM</div>
              <div className="font-mono font-bold text-white text-sm">৳1.50–2.50</div>
            </div>
            <div className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2">
              <div className="text-slate-400">Pilot Go-Live</div>
              <div className="font-mono font-bold text-emerald-400 text-sm">2 Weeks</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {BANGLADESH_RMG_MACRO_KPIS.map((kpi) => (
            <div key={kpi.label} className="bg-slate-900 border border-slate-700/80 rounded-xl p-4">
              <div className="text-[11px] text-slate-400">{kpi.label}</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-400 mt-1">
                {kpi.value}
              </div>
              <div className="text-[11px] text-slate-300 mt-1">{kpi.note}</div>
            </div>
          ))}
        </div>

        {/* Buyer Compliance Strip */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <span className="font-bold text-slate-300">Audit-Ready Buyer Traceability:</span>
          {BANGLADESH_BUYER_COMPLIANCE_LIST.map((buyer) => (
            <span key={buyer} className="text-slate-200 font-medium">
              {buyer}
            </span>
          ))}
        </div>
      </div>

      {/* 2026 Bangladesh CMT Rates Table + 4 RMG Hubs Share */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Bangladesh CMT Rates Context (2026 Reference)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Benchmark Cut-Make-Trim rates across standard apparel categories (Typical BD CPM: ৳1.50–৳2.50/min).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Garment Type</th>
                  <th className="px-4 py-3 text-right">SAM (min)</th>
                  <th className="px-4 py-3 text-right">Bangladesh CMT (USD)</th>
                  <th className="px-5 py-3 text-right">CMT in BDT (৳)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-mono tabular-nums">
                {BANGLADESH_CMT_PRICING_2026.map((row) => (
                  <tr key={row.garment} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-sans font-bold text-slate-900">{row.garment}</td>
                    <td className="px-4 py-3 text-right font-semibold text-blue-700">{row.samMin}</td>
                    <td className="px-4 py-3 text-right">{row.cmtUsd}</td>
                    <td className="px-5 py-3 text-right font-semibold text-emerald-700">{row.cmtBdt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Bangladesh RMG Factory Distribution (4 Main Hubs)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Geographic concentration of BGMEA export plants with local LAN sync readiness.
            </p>
          </div>
          <div className="space-y-3.5">
            {BANGLADESH_RMG_HUBS_SHARE.map((h) => (
              <div key={h.hub} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-bold text-slate-900">{h.hub}</span>
                  <span className="font-mono font-bold text-blue-700 shrink-0">~{h.sharePct}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded h-2 overflow-hidden">
                  <div className="h-full bg-blue-600 rounded" style={{ width: `${h.sharePct}%` }} />
                </div>
                <div className="text-[11px] text-slate-500">{h.focus}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bangladesh RMG Cluster Benchmarks & Wage Law Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Bangladesh RMG Manufacturing Clusters &amp; Wash Benchmarks
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Industrial efficiency, DHU quality bands, and daily wet-wash capacities across major Bangladesh apparel hubs.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Cluster</th>
                  <th className="px-4 py-3">Primary Specialty</th>
                  <th className="px-4 py-3">Line Eff.</th>
                  <th className="px-4 py-3">Avg DHU</th>
                  <th className="px-4 py-3">Wash Output/Day</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {BANGLADESH_RMG_CLUSTERS.map((c) => (
                  <tr key={c.cluster} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">{c.cluster}</td>
                    <td className="px-4 py-3">{c.specialty}</td>
                    <td className="px-4 py-3 font-mono text-emerald-700 font-semibold whitespace-nowrap">{c.avgLineEff}</td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">{c.avgDhu}</td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">{c.washCapacity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Bangladesh RMG Wage &amp; Overtime Reference
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              BD Labor Act statutory OT formula: <code className="font-mono">(Basic ÷ 208) × 2</code> per hour.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Grade</th>
                  <th className="px-3 py-2.5 text-right">Basic (৳)</th>
                  <th className="px-3 py-2.5 text-right">Gross (৳)</th>
                  <th className="px-4 py-2.5 text-right">OT / Hr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-700">
                {BANGLADESH_WAGE_GRADES.map((w) => (
                  <tr key={w.grade} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-sans font-medium text-slate-900">{w.grade}</td>
                    <td className="px-3 py-2.5 text-right">{w.basicBdt.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right font-semibold">{w.grossBdt.toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-right text-blue-700 font-semibold">৳{w.otHourlyBdt.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Operator Efficiency Leaderboard */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Trophy size={16} className="text-amber-600" />
              <span>Operator Efficiency &amp; Piece-Rate Leaderboard</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live operator ranking calculated from SMV × Produced Pcs ÷ 480 Shift Minutes, with automated BDT piece-rate tally.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddOperator} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-1">
          <input
            type="text"
            value={newOpName}
            onChange={(e) => setNewOpName(e.target.value)}
            placeholder="Operator Name"
            className="col-span-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={newOpLine}
            onChange={(e) => setNewOpLine(e.target.value)}
            placeholder="Line / Unit"
            className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs"
          />
          <input
            type="number"
            step={0.05}
            value={newOpSmv}
            onChange={(e) => setNewOpSmv(Number(e.target.value))}
            placeholder="SMV"
            className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
            title="Operation SMV"
          />
          <input
            type="number"
            value={newOpPcs}
            onChange={(e) => setNewOpPcs(Number(e.target.value))}
            placeholder="Pcs Today"
            className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono"
            title="Produced Pcs Today"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
          >
            <Plus size={14} />
            <span>Add</span>
          </button>
        </form>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Rank</th>
                <th className="px-4 py-2.5">Operator</th>
                <th className="px-4 py-2.5">Line / Unit</th>
                <th className="px-4 py-2.5">Operation</th>
                <th className="px-3 py-2.5 text-right">SMV</th>
                <th className="px-3 py-2.5 text-right">Pcs Today</th>
                <th className="px-4 py-2.5 text-right">Efficiency %</th>
                <th className="px-4 py-2.5 text-right">Piece-Rate Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedOperators.map((op, idx) => (
                <tr key={op.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-bold text-slate-900">#{idx + 1}</td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">{op.name}</td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{op.line}</td>
                  <td className="px-4 py-2.5 text-slate-600">{op.operation}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{op.smv.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">{op.pcsToday}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700">
                    {op.efficiency.toFixed(1)}%
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    ৳{Math.round(op.earnedBdt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Factory Efficiency Analyzer + MES & Automation Capabilities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">Factory Efficiency Diagnostic</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rate each operational pillar from 0–100 to pinpoint your highest-leverage productivity upgrade.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Composite Readiness</div>
              <div className="text-2xl font-bold font-mono text-blue-700 tabular-nums">
                {overallEfficiencyIndex} / 100
              </div>
            </div>
          </div>

          <div className="space-y-3.5 pt-2">
            {EFFICIENCY_PILLARS.map((p) => (
              <div key={p.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{p.label}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-500">{p.detail}</span>
                  </div>
                  <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0 ml-2">
                    {pillarScores[p.id]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={pillarScores[p.id]}
                  onChange={(e) => setPillarScores((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700">
            <strong className="text-slate-900">Priority Bottleneck:</strong> {weakestPillar.label} (
            {pillarScores[weakestPillar.id]}%) — improving this pillar typically adds +4% to +8% net floor efficiency.
          </div>
        </div>

        {/* Production Management, Garment MES & Factory Automation Modules */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Production MES &amp; Factory Automation Suite
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jump directly into the live ERP SYSTEM operational modules powering your garment floor.
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {[
              {
                icon: Factory,
                title: "Production Management Software",
                desc: "3-Shift A/B/C output tracking, active ERP plans, and live TOD risk matrix.",
                to: "/shift-production",
                cta: "Open Shift Report",
              },
              {
                icon: Layers,
                title: "Garment MES Software",
                desc: "Real-time Washing Machine Load Plan (Kg/Pcs), wet process recipes, and WIP logs.",
                to: "/wash-mc-plan",
                cta: "Open M/C Load Plan",
              },
              {
                icon: Cpu,
                title: "Factory Automation & IoT",
                desc: "OpenRemote machine sensors, automated bundle scans, and threshold alerts.",
                to: "/iot-tracking",
                cta: "Open IoT Tracking",
              },
              {
                icon: ArrowUpRight,
                title: "Live Floor Demo Display",
                desc: "Full-screen Wash Floor Live TV board for real-time shift targets and operator visibility.",
                to: "/wash-floor-live",
                cta: "Launch Floor TV",
              },
            ].map((mod) => (
              <div key={mod.title} className="py-3.5 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <mod.icon size={14} className="text-blue-600 shrink-0" />
                    <span>{mod.title}</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">{mod.desc}</p>
                </div>
                <Link
                  to={mod.to}
                  className="shrink-0 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap"
                >
                  {mod.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Country-Specific Bangladesh RMG Floor Challenges & Solutions */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Bangladesh RMG Floor Challenges &amp; Proven Engineering Solutions
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Purpose-built architecture for power/internet outages, budget Android phones, ZKTeco ADMS biometrics, and zero-downtime migration from Protracker, goRMG, WFX, or Excel.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BANGLADESH_FLOOR_CHALLENGES.map((item) => (
            <div key={item.title} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-slate-900">{item.title}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{item.challenge}</p>
              <div className="pt-2 border-t border-slate-200 text-xs text-emerald-800 leading-relaxed">
                <strong className="font-semibold">Solution:</strong> {item.solution}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bangladesh RMG Factory FAQ */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            FAQ — Bangladesh RMG Factory Operations
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Key technical answers for BGMEA factory owners, IE heads, and wash floor managers.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {BANGLADESH_RMG_FAQS.map((faq) => (
            <div key={faq.q} className="py-3">
              <div className="text-xs font-bold text-slate-900">{faq.q}</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. INDUSTRIAL ENGINEERING GUIDES & RAW FORMULAS LIBRARY
// ============================================================================
export function GuidesLibrarySection({
  selectedGuideId,
  onSelectGuide,
  onJumpToTool,
}: {
  selectedGuideId: string;
  onSelectGuide: (id: string) => void;
  onJumpToTool: (tab: string) => void;
}) {
  const [viewMode, setViewMode] = useState<"manuals" | "blog">("manuals");
  const [search, setSearch] = useState("");
  const [blogSearch, setBlogSearch] = useState("");
  const [blogCategory, setBlogCategory] = useState("All");

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ERP_GUIDE_ARTICLES;
    return ERP_GUIDE_ARTICLES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q)
    );
  }, [search]);

  const activeGuide: ErpGuideArticle =
    filteredGuides.find((g) => g.id === selectedGuideId) || filteredGuides[0] || ERP_GUIDE_ARTICLES[0];

  const blogCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of ERP_BLOG_CATALOG) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return [
      { name: "All", count: ERP_BLOG_CATALOG.length },
      ...Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => ({ name, count })),
    ];
  }, []);

  const filteredBlogs = useMemo(() => {
    const q = blogSearch.trim().toLowerCase();
    return ERP_BLOG_CATALOG.filter((p) => {
      if (blogCategory !== "All" && p.category !== blogCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [blogSearch, blogCategory]);

  const toolTabLabel: Record<string, string> = {
    "sam-smv": "Open SAM / SMV Tool",
    quality: "Open AQL & DHU Tool",
    "fabric-cost": "Open Fabric & Cost Tool",
    "roi-compare": "Open ROI & ERP Compare",
    "bangladesh-mes": "Open Bangladesh RMG Hub",
  };

  return (
    <div className="space-y-5">
      {/* Sub-Mode Switcher: Deep Formula Manuals vs Complete 126-Article Raw Blog Archive */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 inline-flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setViewMode("manuals")}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === "manuals"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          Interactive Formula Manuals ({ERP_GUIDE_ARTICLES.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode("blog")}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === "blog"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          Complete Garment Engineering Blog Raw Data ({ERP_BLOG_CATALOG.length} Articles)
        </button>
      </div>

      {viewMode === "manuals" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Guide Index */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3 h-fit">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search DHU, SMV, Line Balance..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="divide-y divide-slate-100">
              {filteredGuides.map((g) => {
                const active = g.id === activeGuide.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGuide(g.id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors cursor-pointer ${
                      active ? "bg-blue-50 text-slate-900" : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="text-[11px] text-slate-500">
                      {g.category} · {g.readTime}
                    </div>
                    <div className="text-xs font-bold mt-0.5 leading-snug">{g.title}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Guide Content */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <BookOpen size={13} className="text-blue-600" />
                  <span>{activeGuide.category}</span>
                  <span>·</span>
                  <span>{activeGuide.readTime}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{activeGuide.title}</h3>
                <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">{activeGuide.summary}</p>
              </div>
              {activeGuide.linkedToolTab && (
                <button
                  type="button"
                  onClick={() => onJumpToTool(activeGuide.linkedToolTab!)}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer shrink-0"
                >
                  <span>Open Live Calculator</span>
                  <ArrowUpRight size={13} />
                </button>
              )}
            </div>

            {/* Formula Cards */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Standard Formulas</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeGuide.formulas.map((f) => (
                  <div key={f.label} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                    <div className="text-xs font-bold text-slate-900">{f.label}</div>
                    <div className="bg-slate-900 text-emerald-300 font-mono text-[11px] rounded px-2.5 py-2">
                      {f.expression}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{f.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reference Sections */}
            <div className="space-y-4">
              {activeGuide.sections.map((sec) => (
                <div key={sec.heading} className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">{sec.heading}</h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5 leading-relaxed">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Complete 126-Article Raw Garment Blog Archive */
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Garment Manufacturing Engineering Archive ({filteredBlogs.length} of {ERP_BLOG_CATALOG.length} entries)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Full searchable catalog covering Bangladesh RMG wages, IE formulas, SAM/SMV, line balancing, DHU/AQL quality, cutting room, costing, payroll, and ERP migrations.
              </p>
            </div>
            <div className="relative w-full md:w-80">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={blogSearch}
                onChange={(e) => setBlogSearch(e.target.value)}
                placeholder="Search 126 guides (SMV, TNA, DHU, BDT, ZKTeco...)"
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Category Filter Bar */}
          <div className="flex flex-wrap gap-1.5">
            {blogCategories.slice(0, 18).map((cat) => {
              const active = blogCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setBlogCategory(cat.name)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {cat.name} ({cat.count})
                </button>
              );
            })}
          </div>

          {/* Raw Blog Data Table / Cards */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 w-10">#</th>
                  <th className="px-4 py-3 whitespace-nowrap">Category</th>
                  <th className="px-4 py-3">Guide Title &amp; Raw Summary</th>
                  <th className="px-4 py-3 whitespace-nowrap text-right">Read Time</th>
                  <th className="px-4 py-3 whitespace-nowrap text-right">Linked Tool</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBlogs.map((post, idx) => (
                  <tr key={post.id} className="hover:bg-slate-50 align-top">
                    <td className="px-4 py-3 font-mono text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-3 font-semibold text-blue-700 whitespace-nowrap">
                      {post.category}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <div className="font-bold text-slate-900 leading-snug">{post.title}</div>
                      <div className="text-slate-600 leading-relaxed">{post.summary}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-500 whitespace-nowrap">
                      {post.readTime}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onJumpToTool(post.linkedToolTab)}
                        className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-lg cursor-pointer"
                      >
                        <span>{toolTabLabel[post.linkedToolTab] || "Open Tool"}</span>
                        <ArrowUpRight size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredBlogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No engineering articles matched &ldquo;{blogSearch}&rdquo;. Try clearing filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
