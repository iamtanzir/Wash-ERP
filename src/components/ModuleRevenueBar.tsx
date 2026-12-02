import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  GitBranch,
  Plus,
  RefreshCw,
  Save,
  Table2,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  ALL_DIAGRAM_UNITS,
  DIAGRAM_UNIT_MAP,
  getDefaultBlueprintForUnit,
  type ComputedDiagramCapacity,
  type DiagramUnitKey,
  type ModuleDiagramBlueprint,
  type SectionCapacitySummary,
} from "../lib/diagramCapacityEngine";
import {
  computeConsolidatedRevenue,
  computeModuleRevenue,
  getDefaultModuleRevenueConfig,
  type ModuleRevenueCategory,
  type ModuleRevenueConfig,
} from "../lib/moduleRevenueEngine";
import {
  DIAGRAM_UPDATED_EVENT,
  fetchAllModuleDiagrams,
  fetchAllModuleRevenues,
  fetchModuleDiagram,
  fetchModuleRevenueConfig,
  REVENUE_UPDATED_EVENT,
  saveModuleRevenueConfig,
} from "../lib/diagramRevenueApi";
import { useAuth } from "../contexts/AuthContext";

interface ModuleRevenueBarProps {
  unit: DiagramUnitKey | "all";
  defaultCollapsed?: boolean;
  diagramBlueprintOverride?: ModuleDiagramBlueprint | null;
}

type CurrencyMode = "USD" | "BDT";
type TabMode = "chart" | "table" | "costs";

function fmtMoney(usd: number, currency: CurrencyMode, bdtRate: number, compact = false): string {
  const value = currency === "BDT" ? usd * bdtRate : usd;
  const symbol = currency === "BDT" ? "৳" : "$";
  if (compact) {
    const abs = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}K`;
  }
  return `${value < 0 ? "-" : ""}${symbol}${Math.round(Math.abs(value)).toLocaleString()}`;
}

export const ModuleRevenueBar: React.FC<ModuleRevenueBarProps> = ({
  unit,
  defaultCollapsed = false,
  diagramBlueprintOverride = null,
}) => {
  const { user } = useAuth();
  const canEdit = user?.role !== "viewer";
  const isAll = unit === "all";

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [currency, setCurrency] = useState<CurrencyMode>("USD");
  const [activeTab, setActiveTab] = useState<TabMode>("chart");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Single-unit state
  const [config, setConfig] = useState<ModuleRevenueConfig>(() =>
    getDefaultModuleRevenueConfig(isAll ? "garments" : unit)
  );
  const [diagramCap, setDiagramCap] = useState<ComputedDiagramCapacity | null>(
    diagramBlueprintOverride?.computedCapacity || null
  );

  // Consolidated multi-unit state (when unit === "all")
  const [allConfigs, setAllConfigs] = useState<ModuleRevenueConfig[]>([]);
  const [allDiagramCaps, setAllDiagramCaps] = useState<
    Partial<Record<DiagramUnitKey, ComputedDiagramCapacity>>
  >({});

  // Inline budget editor drawer (single-unit only)
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ModuleRevenueConfig | null>(null);

  useEffect(() => {
    if (diagramBlueprintOverride && !isAll && diagramBlueprintOverride.unitKey === unit) {
      setDiagramCap(diagramBlueprintOverride.computedCapacity);
    }
  }, [diagramBlueprintOverride, isAll, unit]);

  // Fetch initial data
  useEffect(() => {
    let active = true;
    setLoading(true);
    setEditing(false);

    if (isAll) {
      Promise.all([
        fetchAllModuleRevenues().catch(() =>
          ALL_DIAGRAM_UNITS.map((u) => getDefaultModuleRevenueConfig(u.key))
        ),
        fetchAllModuleDiagrams().catch(() =>
          ALL_DIAGRAM_UNITS.map((u) => getDefaultBlueprintForUnit(u.key))
        ),
      ])
        .then(([revs, diags]) => {
          if (!active) return;
          setAllConfigs(revs);
          const capMap: Partial<Record<DiagramUnitKey, ComputedDiagramCapacity>> = {};
          for (const d of diags) {
            capMap[d.unitKey] = d.computedCapacity;
          }
          setAllDiagramCaps(capMap);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      Promise.all([
        fetchModuleRevenueConfig(unit).catch(() => getDefaultModuleRevenueConfig(unit)),
        diagramBlueprintOverride
          ? Promise.resolve(diagramBlueprintOverride)
          : fetchModuleDiagram(unit).catch(() => getDefaultBlueprintForUnit(unit)),
      ])
        .then(([rev, diag]) => {
          if (!active) return;
          setConfig(rev);
          setDiagramCap(diag.computedCapacity);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [unit, isAll]);

  // Subscribe to live Diagram & Revenue updates across the app
  useEffect(() => {
    const onDiagramUpdate = (ev: Event) => {
      const bp = (ev as CustomEvent<ModuleDiagramBlueprint>).detail;
      if (!bp) return;
      if (isAll) {
        setAllDiagramCaps((prev) => ({ ...prev, [bp.unitKey]: bp.computedCapacity }));
      } else if (bp.unitKey === unit) {
        setDiagramCap(bp.computedCapacity);
      }
    };

    const onRevenueUpdate = (ev: Event) => {
      const rev = (ev as CustomEvent<ModuleRevenueConfig>).detail;
      if (!rev) return;
      if (isAll) {
        setAllConfigs((prev) => {
          const exists = prev.some((c) => c.unitKey === rev.unitKey);
          return exists
            ? prev.map((c) => (c.unitKey === rev.unitKey ? rev : c))
            : [...prev, rev];
        });
      } else if (rev.unitKey === unit) {
        setConfig(rev);
      }
    };

    window.addEventListener(DIAGRAM_UPDATED_EVENT, onDiagramUpdate);
    window.addEventListener(REVENUE_UPDATED_EVENT, onRevenueUpdate);
    return () => {
      window.removeEventListener(DIAGRAM_UPDATED_EVENT, onDiagramUpdate);
      window.removeEventListener(REVENUE_UPDATED_EVENT, onRevenueUpdate);
    };
  }, [unit, isAll]);

  const singleComputed = useMemo(
    () => (isAll ? null : computeModuleRevenue(config, diagramCap)),
    [isAll, config, diagramCap]
  );

  const consolidatedComputed = useMemo(
    () => (isAll ? computeConsolidatedRevenue(allConfigs, allDiagramCaps) : null),
    [isAll, allConfigs, allDiagramCaps]
  );

  const bdtRate = isAll ? consolidatedComputed?.bdtPerUsd || 122 : config.bdtPerUsd || 122;

  const summary = useMemo(() => {
    if (isAll && consolidatedComputed) {
      return {
        title: "Enterprise All-Module Buyer Budget & Revenue P&L",
        subtitle: `Consolidated Buyer Budgets & Earned Revenue across ${consolidatedComputed.units.length} ERP Units`,
        buyerBudgetUsd: consolidatedComputed.totalBuyerBudgetUsd,
        actualRevenueUsd: consolidatedComputed.totalActualRevenueUsd,
        operatingCostUsd: consolidatedComputed.totalOperatingCostUsd,
        netProfitUsd: consolidatedComputed.totalNetProfitUsd,
        marginPct: consolidatedComputed.netMarginPct,
        budgetUtilizationPct: consolidatedComputed.budgetUtilizationPct,
        diagramCeilingUsd: consolidatedComputed.totalDiagramCapacityCeilingUsd,
      };
    }
    const sc = singleComputed!;
    return {
      title: `${DIAGRAM_UNIT_MAP[unit as DiagramUnitKey].shortLabel} Buyer Budget & Revenue P&L`,
      subtitle: sc.periodLabel,
      buyerBudgetUsd: sc.totalBuyerBudgetUsd,
      actualRevenueUsd: sc.totalActualRevenueUsd,
      operatingCostUsd: sc.totalOperatingCostUsd,
      netProfitUsd: sc.totalNetProfitUsd,
      marginPct: sc.netMarginPct,
      budgetUtilizationPct: sc.budgetUtilizationPct,
      diagramCeilingUsd: sc.diagramMonthlyCapacityCeilingUsd || 0,
    };
  }, [isAll, consolidatedComputed, singleComputed, unit]);

  const chartData = useMemo(() => {
    const mult = currency === "BDT" ? bdtRate : 1;
    if (isAll && consolidatedComputed) {
      return consolidatedComputed.units.map((u) => ({
        name: u.shortLabel,
        BuyerBudget: Math.round(u.buyerBudgetUsd * mult),
        ActualRevenue: Math.round(u.actualRevenueUsd * mult),
        OperatingCost: Math.round(u.operatingCostUsd * mult),
        NetProfit: Math.round(u.netProfitUsd * mult),
        MarginPct: u.marginPct,
      }));
    }
    if (!singleComputed) return [];
    return singleComputed.rows.map((r) => ({
      name: r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name,
      BuyerBudget: Math.round(r.buyerBudgetUsd * mult),
      ActualRevenue: Math.round(r.actualRevenueUsd * mult),
      OperatingCost: Math.round(r.totalCostUsd * mult),
      NetProfit: Math.round(r.netProfitUsd * mult),
      MarginPct: r.marginPct,
    }));
  }, [isAll, consolidatedComputed, singleComputed, currency, bdtRate]);

  const startEditing = () => {
    if (isAll || !canEdit) return;
    setDraft(structuredClone(config));
    setEditing(true);
    setCollapsed(false);
  };

  const syncDraftToDiagramCapacity = () => {
    if (!draft || !diagramCap) {
      toast.error("No diagram capacity loaded for this module yet.");
      return;
    }
    const secMap = new Map<string, SectionCapacitySummary>(
      diagramCap.sections.map((s) => [s.section.toLowerCase(), s])
    );
    const updatedCats = draft.categories.map((cat) => {
      const matched = secMap.get(cat.section.toLowerCase());
      const targetVol = matched
        ? matched.monthlyCapacity
        : diagramCap.effectiveMonthlyCapacity;
      const targetRate = matched && matched.weightedBuyerRateUsd > 0
        ? matched.weightedBuyerRateUsd
        : cat.buyerBudgetRateUsd;
      return {
        ...cat,
        buyerBudgetVolume: targetVol > 0 ? targetVol : cat.buyerBudgetVolume,
        buyerBudgetRateUsd: targetRate,
      };
    });
    setDraft({ ...draft, categories: updatedCats });
    toast.success("Synced Buyer Budget volumes & rates from module Draw.io diagram capacity");
  };

  const handleSaveBudget = async () => {
    if (!draft || isAll) return;
    setSaving(true);
    try {
      const saved = await saveModuleRevenueConfig(unit, draft);
      setConfig(saved);
      setEditing(false);
      setDraft(null);
      toast.success(`${DIAGRAM_UNIT_MAP[unit].shortLabel} Buyer Budget & Revenue saved`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Buyer Budget");
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const mult = currency === "BDT" ? bdtRate : 1;
    const header = isAll
      ? ["Module", `Buyer Budget (${currency})`, `Actual Revenue (${currency})`, `Operating Cost (${currency})`, `Net Profit (${currency})`, "Margin %", "Budget Utilization %", `Diagram Capacity Ceiling (${currency})`]
      : ["Budget Line", "Section", "UOM", "Budget Vol", "Actual Vol", `Buyer Budget (${currency})`, `Actual Revenue (${currency})`, `Total Cost (${currency})`, `Net Profit (${currency})`, "Margin %"];

    const bodyRows = isAll && consolidatedComputed
      ? consolidatedComputed.units.map((u) => [
          u.unitTitle,
          Math.round(u.buyerBudgetUsd * mult),
          Math.round(u.actualRevenueUsd * mult),
          Math.round(u.operatingCostUsd * mult),
          Math.round(u.netProfitUsd * mult),
          `${u.marginPct}%`,
          `${u.budgetUtilizationPct}%`,
          Math.round(u.diagramCapacityCeilingUsd * mult),
        ])
      : (singleComputed?.rows || []).map((r) => [
          r.name,
          r.section,
          r.uom,
          r.buyerBudgetVolume,
          r.actualVolume,
          Math.round(r.buyerBudgetUsd * mult),
          Math.round(r.actualRevenueUsd * mult),
          Math.round(r.totalCostUsd * mult),
          Math.round(r.netProfitUsd * mult),
          `${r.marginPct}%`,
        ]);

    const csv = [header, ...bodyRows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `toolsbd-${unit}-buyer-budget-revenue.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const capacityUtilPct =
    summary.diagramCeilingUsd > 0
      ? Number(((summary.actualRevenueUsd / summary.diagramCeilingUsd) * 100).toFixed(1))
      : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {summary.title}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {summary.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Currency Switcher */}
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setCurrency("USD")}
              className={`px-2.5 py-1 ${
                currency === "USD"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              USD $
            </button>
            <button
              type="button"
              onClick={() => setCurrency("BDT")}
              className={`px-2.5 py-1 ${
                currency === "BDT"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              BDT ৳
            </button>
          </div>

          <Link
            to={isAll ? "/diagram-studio" : `/diagram-studio/${unit}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Open Draw.io Diagram & Capacity Studio for this module"
          >
            <GitBranch className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Capacity Diagram
          </Link>

          {!isAll && canEdit && (
            <button
              type="button"
              onClick={editing ? () => setEditing(false) : startEditing}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border ${
                editing
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editing ? "Close Editor" : "Edit Buyer Budget"}
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Export Revenue P&L CSV"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={collapsed ? "Expand revenue details" : "Collapse revenue details"}
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 5-Metric Buyer Budget & Revenue KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Buyer Budget Allocated
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {loading ? "..." : fmtMoney(summary.buyerBudgetUsd, currency, bdtRate, true)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {fmtMoney(summary.buyerBudgetUsd, currency, bdtRate, false)} total
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Actual Earned Revenue
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {loading ? "..." : fmtMoney(summary.actualRevenueUsd, currency, bdtRate, true)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {summary.budgetUtilizationPct}% of Buyer Budget
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Operating Cost
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {loading ? "..." : fmtMoney(summary.operatingCostUsd, currency, bdtRate, true)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Mat / Chem / Utility / OH
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Net Profit & Margin
          </div>
          <div
            className={`mt-1 text-lg font-bold font-mono tabular-nums ${
              summary.netProfitUsd >= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {loading ? "..." : fmtMoney(summary.netProfitUsd, currency, bdtRate, true)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
            {summary.marginPct}% Net Margin
          </div>
        </div>

        <div className="px-4 py-3 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Diagram Capacity Ceiling
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {loading ? "..." : fmtMoney(summary.diagramCeilingUsd, currency, bdtRate, true)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {capacityUtilPct !== null ? `${capacityUtilPct}% capacity utilized` : "Linked to Blueprint"}
          </div>
        </div>
      </div>

      {/* Collapsible Detail Body */}
      {!collapsed && (
        <div className="p-4 space-y-4">
          {/* Inline Buyer Budget Editor Drawer */}
          {editing && draft && !isAll && (
            <div className="p-3.5 rounded-lg border border-teal-300 dark:border-teal-800 bg-slate-50 dark:bg-slate-950 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Buyer Budget & Rate Configuration ({DIAGRAM_UNIT_MAP[unit].shortLabel})
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Set buyer-allocated volume, approved budget rate, actual output, and unit operating costs.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={syncDraftToDiagramCapacity}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-teal-600 text-teal-700 dark:text-teal-300 bg-white dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-teal-950"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Sync Volume from Diagram Capacity
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const newCat: ModuleRevenueCategory = {
                        id: `${unit}_cat_${Date.now().toString(36)}`,
                        name: "New Buyer Budget Line",
                        section: diagramCap?.sections[0]?.section || "General",
                        uom: DIAGRAM_UNIT_MAP[unit].defaultUom,
                        buyerBudgetVolume: 10000,
                        actualVolume: 9200,
                        buyerBudgetRateUsd: 0.5,
                        actualRateUsd: 0.5,
                        directMaterialCostPerUnitUsd: 0.12,
                        utilityCostPerUnitUsd: 0.05,
                        laborOverheadPerUnitUsd: 0.18,
                        color: DIAGRAM_UNIT_MAP[unit].accentColor,
                      };
                      setDraft({ ...draft, categories: [...draft.categories, newCat] });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Line
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Budget Cycle Label
                  </label>
                  <input
                    type="text"
                    value={draft.periodLabel}
                    onChange={(e) => setDraft({ ...draft, periodLabel: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    USD to BDT Exchange Rate
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={300}
                    step="0.5"
                    value={draft.bdtPerUsd}
                    onChange={(e) =>
                      setDraft({ ...draft, bdtPerUsd: Number(e.target.value) || 122 })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase">
                      <th className="text-left py-1.5 pr-2">Budget Line</th>
                      <th className="text-left py-1.5 px-1.5">Section</th>
                      <th className="text-right py-1.5 px-1.5">Budget Vol</th>
                      <th className="text-right py-1.5 px-1.5">Actual Vol</th>
                      <th className="text-right py-1.5 px-1.5">Budget $/U</th>
                      <th className="text-right py-1.5 px-1.5">Actual $/U</th>
                      <th className="text-right py-1.5 px-1.5">Mat $/U</th>
                      <th className="text-right py-1.5 px-1.5">Util $/U</th>
                      <th className="text-right py-1.5 px-1.5">Labor $/U</th>
                      <th className="py-1.5 pl-1"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {draft.categories.map((cat, idx) => (
                      <tr key={cat.id}>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            value={cat.name}
                            onChange={(e) => {
                              const next = [...draft.categories];
                              next[idx] = { ...cat, name: e.target.value };
                              setDraft({ ...draft, categories: next });
                            }}
                            className="w-44 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={cat.section}
                            onChange={(e) => {
                              const next = [...draft.categories];
                              next[idx] = { ...cat, section: e.target.value };
                              setDraft({ ...draft, categories: next });
                            }}
                            className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                        </td>
                        {(
                          [
                            "buyerBudgetVolume",
                            "actualVolume",
                            "buyerBudgetRateUsd",
                            "actualRateUsd",
                            "directMaterialCostPerUnitUsd",
                            "utilityCostPerUnitUsd",
                            "laborOverheadPerUnitUsd",
                          ] as const
                        ).map((field) => (
                          <td key={field} className="py-1.5 px-1">
                            <input
                              type="number"
                              min={0}
                              step={field.includes("Volume") ? "100" : "0.01"}
                              value={cat[field]}
                              onChange={(e) => {
                                const next = [...draft.categories];
                                next[idx] = {
                                  ...cat,
                                  [field]: Math.max(0, Number(e.target.value) || 0),
                                };
                                setDraft({ ...draft, categories: next });
                              }}
                              className="w-20 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-right text-xs"
                            />
                          </td>
                        ))}
                        <td className="py-1.5 pl-1 text-right">
                          {draft.categories.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  categories: draft.categories.filter((c) => c.id !== cat.id),
                                })
                              }
                              className="p-1 text-red-500 hover:text-red-700"
                              title="Remove line"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveBudget}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? "Saving..." : "Save Buyer Budget"}
                </button>
              </div>
            </div>
          )}

          {/* View Tabs */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab("chart")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md ${
                  activeTab === "chart"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Revenue & Budget Chart
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("table")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md ${
                  activeTab === "table"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                {isAll ? "Unit P&L Breakdown" : "Buyer Budget P&L Table"}
              </button>
              {!isAll && (
                <button
                  type="button"
                  onClick={() => setActiveTab("costs")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md ${
                    activeTab === "costs"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Cost Structure
                </button>
              )}
            </div>

            {!isAll && singleComputed && (
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Budget Variance:{" "}
                <span
                  className={
                    singleComputed.budgetVarianceUsd >= 0
                      ? "font-bold text-emerald-600 dark:text-emerald-400"
                      : "font-bold text-amber-600 dark:text-amber-400"
                  }
                >
                  {singleComputed.budgetVarianceUsd >= 0 ? "+" : ""}
                  {fmtMoney(singleComputed.budgetVarianceUsd, currency, bdtRate, false)}
                </span>
              </div>
            )}
          </div>

          {/* Tab Content */}
          {activeTab === "chart" && (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) =>
                      `${currency === "BDT" ? "৳" : "$"}${
                        Math.abs(v) >= 1_000_000
                          ? `${(v / 1_000_000).toFixed(1)}M`
                          : Math.abs(v) >= 1_000
                          ? `${(v / 1_000).toFixed(0)}k`
                          : v
                      }`
                    }
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    formatter={(value: any, name: string) => {
                      if (name === "Margin %") return [`${value}%`, name];
                      return [`${currency === "BDT" ? "৳" : "$"}${Number(value).toLocaleString()}`, name];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar yAxisId="left" dataKey="BuyerBudget" name="Buyer Budget" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                  <Bar yAxisId="left" dataKey="ActualRevenue" name="Actual Revenue" fill="#0284c7" radius={[3, 3, 0, 0]} />
                  <Bar yAxisId="left" dataKey="OperatingCost" name="Operating Cost" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                  <Bar yAxisId="left" dataKey="NetProfit" name="Net Profit" fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="MarginPct"
                    name="Margin %"
                    stroke="#0f766e"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {activeTab === "table" && (
            <div className="overflow-x-auto">
              {isAll && consolidatedComputed ? (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                      <th className="text-left py-2 pr-3">ERP Module</th>
                      <th className="text-right py-2 px-2">Buyer Budget</th>
                      <th className="text-right py-2 px-2">Actual Revenue</th>
                      <th className="text-right py-2 px-2">Operating Cost</th>
                      <th className="text-right py-2 px-2">Net Profit</th>
                      <th className="text-right py-2 px-2">Margin %</th>
                      <th className="text-right py-2 px-2">Diagram Ceiling</th>
                      <th className="text-right py-2 pl-2">Studio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                    {consolidatedComputed.units.map((u) => (
                      <tr key={u.unitKey} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 pr-3 font-sans font-semibold text-slate-900 dark:text-slate-100">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-sm mr-2 align-middle"
                            style={{ backgroundColor: u.color }}
                          />
                          {u.unitTitle}
                        </td>
                        <td className="py-2 px-2 text-right">{fmtMoney(u.buyerBudgetUsd, currency, bdtRate)}</td>
                        <td className="py-2 px-2 text-right font-semibold text-blue-700 dark:text-blue-400">
                          {fmtMoney(u.actualRevenueUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 px-2 text-right text-amber-700 dark:text-amber-400">
                          {fmtMoney(u.operatingCostUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                          {fmtMoney(u.netProfitUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 px-2 text-right">{u.marginPct}%</td>
                        <td className="py-2 px-2 text-right text-teal-700 dark:text-teal-400">
                          {fmtMoney(u.diagramCapacityCeilingUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 pl-2 text-right font-sans">
                          <Link
                            to={`/diagram-studio/${u.unitKey}`}
                            className="text-teal-700 dark:text-teal-400 hover:underline font-semibold"
                          >
                            Design →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                      <th className="text-left py-2 pr-3">Buyer Budget Line</th>
                      <th className="text-left py-2 px-2">Section</th>
                      <th className="text-right py-2 px-2">Budget Vol</th>
                      <th className="text-right py-2 px-2">Actual Vol</th>
                      <th className="text-right py-2 px-2">Buyer Budget</th>
                      <th className="text-right py-2 px-2">Actual Rev</th>
                      <th className="text-right py-2 px-2">Total Cost</th>
                      <th className="text-right py-2 px-2">Net Profit</th>
                      <th className="text-right py-2 pl-2">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                    {(singleComputed?.rows || []).map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 pr-3 font-sans font-semibold text-slate-900 dark:text-slate-100">
                          {r.name}
                        </td>
                        <td className="py-2 px-2 font-sans text-slate-500 dark:text-slate-400">
                          {r.section}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {r.buyerBudgetVolume.toLocaleString()} {r.uom}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {r.actualVolume.toLocaleString()} {r.uom}
                        </td>
                        <td className="py-2 px-2 text-right">{fmtMoney(r.buyerBudgetUsd, currency, bdtRate)}</td>
                        <td className="py-2 px-2 text-right font-semibold text-blue-700 dark:text-blue-400">
                          {fmtMoney(r.actualRevenueUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 px-2 text-right text-amber-700 dark:text-amber-400">
                          {fmtMoney(r.totalCostUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                          {fmtMoney(r.netProfitUsd, currency, bdtRate)}
                        </td>
                        <td className="py-2 pl-2 text-right font-semibold">{r.marginPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "costs" && !isAll && singleComputed && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  label: "Direct Material / Chemicals / Freight",
                  usd: singleComputed.totalMaterialCostUsd,
                  color: "#0284c7",
                },
                {
                  label: "Utility, Steam, Power & ETP",
                  usd: singleComputed.totalUtilityCostUsd,
                  color: "#f59e0b",
                },
                {
                  label: "Manpower & Factory Overhead",
                  usd: singleComputed.totalLaborCostUsd,
                  color: "#6366f1",
                },
              ].map((item) => {
                const share =
                  singleComputed.totalOperatingCostUsd > 0
                    ? Number(((item.usd / singleComputed.totalOperatingCostUsd) * 100).toFixed(1))
                    : 0;
                return (
                  <div
                    key={item.label}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60"
                  >
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {item.label}
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                      <span className="text-base font-bold text-slate-900 dark:text-white">
                        {fmtMoney(item.usd, currency, bdtRate)}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">{share}% of cost</span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, share)}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ModuleRevenueBar;
