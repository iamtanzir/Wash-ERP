import {
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ClipboardList,
  Clock,
  DollarSign,
  FolderTree,
  GitBranch,
  Handshake,
  Layers,
  PackageCheck,
  Palette,
  RefreshCw,
  Scissors,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  WashingMachine,
  Workflow,
  Wrench,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import type { BusinessUnitKey, ErpSuiteState, ErpSubModuleKey } from "./types";
import { BUSINESS_UNITS, SUB_MODULES } from "./moduleRegistry";
import ModuleRevenueBar from "../components/ModuleRevenueBar";

interface ArchitectureMapProps {
  state: ErpSuiteState;
  userRoleLabel: string;
  onSelectUnit: (unit: Exclude<BusinessUnitKey, "all">, subModule?: ErpSubModuleKey) => void;
}

interface SectionColorTheme {
  cardSurface: string;
  headerBg: string;
  headerBorder: string;
  iconBox: string;
  titleText: string;
  subText: string;
  countText: string;
  rowHover: string;
  buttonCls: string;
}

const CORE_MODULE_THEMES: Record<
  string,
  {
    icon: typeof ShieldCheck;
    cardCls: string;
    iconBoxCls: string;
    titleCls: string;
    countCls: string;
    pathCls: string;
  }
> = {
  "core-auth": {
    icon: ShieldCheck,
    cardCls: "bg-blue-50/70 border-blue-200 hover:bg-blue-50 hover:border-blue-400",
    iconBoxCls: "bg-blue-600 text-white",
    titleCls: "text-blue-950 group-hover:text-blue-700",
    countCls: "text-blue-700",
    pathCls: "text-blue-700/75",
  },
  "core-master-data": {
    icon: Building2,
    cardCls: "bg-indigo-50/70 border-indigo-200 hover:bg-indigo-50 hover:border-indigo-400",
    iconBoxCls: "bg-indigo-600 text-white",
    titleCls: "text-indigo-950 group-hover:text-indigo-700",
    countCls: "text-indigo-700",
    pathCls: "text-indigo-700/75",
  },
  "core-hr": {
    icon: Users,
    cardCls: "bg-violet-50/70 border-violet-200 hover:bg-violet-50 hover:border-violet-400",
    iconBoxCls: "bg-violet-600 text-white",
    titleCls: "text-violet-950 group-hover:text-violet-700",
    countCls: "text-violet-700",
    pathCls: "text-violet-700/75",
  },
  "core-attendance": {
    icon: Clock,
    cardCls: "bg-sky-50/70 border-sky-200 hover:bg-sky-50 hover:border-sky-400",
    iconBoxCls: "bg-sky-600 text-white",
    titleCls: "text-sky-950 group-hover:text-sky-700",
    countCls: "text-sky-700",
    pathCls: "text-sky-700/75",
  },
  "core-finance": {
    icon: DollarSign,
    cardCls: "bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50 hover:border-emerald-400",
    iconBoxCls: "bg-emerald-600 text-white",
    titleCls: "text-emerald-950 group-hover:text-emerald-700",
    countCls: "text-emerald-700",
    pathCls: "text-emerald-700/75",
  },
  "core-inventory": {
    icon: Boxes,
    cardCls: "bg-cyan-50/70 border-cyan-200 hover:bg-cyan-50 hover:border-cyan-400",
    iconBoxCls: "bg-cyan-600 text-white",
    titleCls: "text-cyan-950 group-hover:text-cyan-700",
    countCls: "text-cyan-700",
    pathCls: "text-cyan-700/75",
  },
  "core-general-store": {
    icon: Wrench,
    cardCls: "bg-orange-50/70 border-orange-200 hover:bg-orange-50 hover:border-orange-400",
    iconBoxCls: "bg-orange-600 text-white",
    titleCls: "text-orange-950 group-hover:text-orange-700",
    countCls: "text-orange-700",
    pathCls: "text-orange-700/75",
  },
  "core-purchase": {
    icon: ShoppingCart,
    cardCls: "bg-amber-50/70 border-amber-200 hover:bg-amber-50 hover:border-amber-400",
    iconBoxCls: "bg-amber-600 text-white",
    titleCls: "text-amber-950 group-hover:text-amber-700",
    countCls: "text-amber-700",
    pathCls: "text-amber-700/75",
  },
  "core-crm": {
    icon: Handshake,
    cardCls: "bg-pink-50/70 border-pink-200 hover:bg-pink-50 hover:border-pink-400",
    iconBoxCls: "bg-pink-600 text-white",
    titleCls: "text-pink-950 group-hover:text-pink-700",
    countCls: "text-pink-700",
    pathCls: "text-pink-700/75",
  },
  "core-sales": {
    icon: TrendingUp,
    cardCls: "bg-rose-50/70 border-rose-200 hover:bg-rose-50 hover:border-rose-400",
    iconBoxCls: "bg-rose-600 text-white",
    titleCls: "text-rose-950 group-hover:text-rose-700",
    countCls: "text-rose-700",
    pathCls: "text-rose-700/75",
  },
  "shared-workflow": {
    icon: GitBranch,
    cardCls: "bg-purple-50/70 border-purple-200 hover:bg-purple-50 hover:border-purple-400",
    iconBoxCls: "bg-purple-600 text-white",
    titleCls: "text-purple-950 group-hover:text-purple-700",
    countCls: "text-purple-700",
    pathCls: "text-purple-700/75",
  },
  "shared-audit": {
    icon: Bell,
    cardCls: "bg-teal-50/70 border-teal-200 hover:bg-teal-50 hover:border-teal-400",
    iconBoxCls: "bg-teal-600 text-white",
    titleCls: "text-teal-950 group-hover:text-teal-700",
    countCls: "text-teal-700",
    pathCls: "text-teal-700/75",
  },
  "shared-reports": {
    icon: BarChart3,
    cardCls: "bg-sky-50/70 border-sky-200 hover:bg-sky-50 hover:border-sky-400",
    iconBoxCls: "bg-sky-600 text-white",
    titleCls: "text-sky-950 group-hover:text-sky-700",
    countCls: "text-sky-700",
    pathCls: "text-sky-700/75",
  },
};

const DEFAULT_CORE_THEME = {
  icon: ClipboardList,
  cardCls: "bg-blue-50/70 border-blue-200 hover:bg-blue-50 hover:border-blue-400",
  iconBoxCls: "bg-blue-600 text-white",
  titleCls: "text-slate-900 group-hover:text-blue-700",
  countCls: "text-blue-700",
  pathCls: "text-slate-500",
};

const FLOW_STAGES: Array<{
  unit: Exclude<BusinessUnitKey, "all">;
  title: string;
  handoffLabel: string;
  nodes: Array<{ label: string; subKey: ErpSubModuleKey }>;
  icon: typeof Layers;
  theme: SectionColorTheme;
}> = [
  {
    unit: "textile",
    title: "Textile Unit",
    handoffLabel: "Fabric Issue",
    icon: Layers,
    theme: {
      cardSurface: "bg-white border-indigo-200 hover:border-indigo-400",
      headerBg: "bg-indigo-50/85",
      headerBorder: "border-indigo-200/80",
      iconBox: "bg-indigo-600 text-white",
      titleText: "text-indigo-950 group-hover:text-indigo-700",
      subText: "text-indigo-700",
      countText: "text-indigo-700",
      rowHover: "hover:bg-indigo-50/75 hover:text-indigo-800",
      buttonCls:
        "bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-600 hover:text-white hover:border-indigo-600",
    },
    nodes: [
      { label: "Yarn Store", subKey: "textile-yarn-store" },
      { label: "Knitting / Weaving", subKey: "textile-knitting" },
      { label: "Dyeing", subKey: "textile-dyeing" },
      { label: "Fabric Inspection", subKey: "textile-inspection" },
      { label: "Fabric Store", subKey: "textile-fabric-store" },
      { label: "Finishing Section", subKey: "textile-finishing" },
    ],
  },
  {
    unit: "garments",
    title: "Garments Unit",
    handoffLabel: "Semi-Finished",
    icon: Scissors,
    theme: {
      cardSurface: "bg-white border-emerald-200 hover:border-emerald-400",
      headerBg: "bg-emerald-50/85",
      headerBorder: "border-emerald-200/80",
      iconBox: "bg-emerald-600 text-white",
      titleText: "text-emerald-950 group-hover:text-emerald-700",
      subText: "text-emerald-700",
      countText: "text-emerald-700",
      rowHover: "hover:bg-emerald-50/75 hover:text-emerald-800",
      buttonCls:
        "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-600 hover:text-white hover:border-emerald-600",
    },
    nodes: [
      { label: "Accessories & Trims Store", subKey: "garments-accessories" },
      { label: "Cutting Section", subKey: "garments-cutting" },
      { label: "Sewing / Production Line", subKey: "garments-sewing" },
      { label: "Costing Engine", subKey: "garments-costing" },
      { label: "Inline & Endline QC", subKey: "garments-qc" },
    ],
  },
  {
    unit: "print-emb",
    title: "Print & Emb Unit",
    handoffLabel: "Printed Body",
    icon: Palette,
    theme: {
      cardSurface: "bg-white border-violet-200 hover:border-violet-400",
      headerBg: "bg-violet-50/85",
      headerBorder: "border-violet-200/80",
      iconBox: "bg-violet-600 text-white",
      titleText: "text-violet-950 group-hover:text-violet-700",
      subText: "text-violet-700",
      countText: "text-violet-700",
      rowHover: "hover:bg-violet-50/75 hover:text-violet-800",
      buttonCls:
        "bg-violet-50 border-violet-200 text-violet-800 hover:bg-violet-600 hover:text-white hover:border-violet-600",
    },
    nodes: [
      { label: "Print Design & CAD", subKey: "print-cad" },
      { label: "Screen / Digital Print", subKey: "print-screen-digital" },
      { label: "Embroidery Machine", subKey: "print-embroidery" },
      { label: "QC & Rejection", subKey: "print-qc" },
    ],
  },
  {
    unit: "wash",
    title: "Wash Unit",
    handoffLabel: "Washed",
    icon: WashingMachine,
    theme: {
      cardSurface: "bg-white border-cyan-200 hover:border-cyan-400",
      headerBg: "bg-cyan-50/85",
      headerBorder: "border-cyan-200/80",
      iconBox: "bg-cyan-600 text-white",
      titleText: "text-cyan-950 group-hover:text-cyan-700",
      subText: "text-cyan-700",
      countText: "text-cyan-700",
      rowHover: "hover:bg-cyan-50/75 hover:text-cyan-800",
      buttonCls:
        "bg-cyan-50 border-cyan-200 text-cyan-800 hover:bg-cyan-600 hover:text-white hover:border-cyan-600",
    },
    nodes: [
      { label: "Wash Recipe", subKey: "wash-recipe" },
      { label: "Wash Batch Process", subKey: "wash-batch" },
      { label: "Chemical Store", subKey: "wash-chemical-store" },
      { label: "Wash QC", subKey: "wash-qc" },
    ],
  },
  {
    unit: "garments",
    title: "Finishing & Packing",
    handoffLabel: "Finished Goods",
    icon: PackageCheck,
    theme: {
      cardSurface: "bg-white border-amber-200 hover:border-amber-400",
      headerBg: "bg-amber-50/85",
      headerBorder: "border-amber-200/80",
      iconBox: "bg-amber-600 text-white",
      titleText: "text-amber-950 group-hover:text-amber-700",
      subText: "text-amber-700",
      countText: "text-amber-700",
      rowHover: "hover:bg-amber-50/75 hover:text-amber-800",
      buttonCls:
        "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-600 hover:text-white hover:border-amber-600",
    },
    nodes: [{ label: "Finishing & Packing", subKey: "garments-finishing" }],
  },
  {
    unit: "logistics",
    title: "Logistics & Export",
    handoffLabel: "Export Dispatch",
    icon: Truck,
    theme: {
      cardSurface: "bg-white border-rose-200 hover:border-rose-400",
      headerBg: "bg-rose-50/85",
      headerBorder: "border-rose-200/80",
      iconBox: "bg-rose-600 text-white",
      titleText: "text-rose-950 group-hover:text-rose-700",
      subText: "text-rose-700",
      countText: "text-rose-700",
      rowHover: "hover:bg-rose-50/75 hover:text-rose-800",
      buttonCls:
        "bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-600 hover:text-white hover:border-rose-600",
    },
    nodes: [
      { label: "Commercial & LC Management", subKey: "logistics-commercial-lc" },
      { label: "Shipment & Container Dispatch", subKey: "logistics-export" },
    ],
  },
];

export default function ArchitectureMap({ state, userRoleLabel, onSelectUnit }: ArchitectureMapProps) {
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();
  const countBySub = (subKey: ErpSubModuleKey) =>
    state.records.filter((r) => r.subModule === subKey).length;

  const countByUnit = (unit: Exclude<BusinessUnitKey, "all">) => {
    if (unit === "shared") return state.workflows.length + state.auditLogs.length;
    return state.records.filter((r) => r.unit === unit).length;
  };

  return (
    <div className="space-y-5 w-full min-w-0">
      {/* Top KPI Strip (Single Elevation, Section-Coded, Tabular Figures) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-indigo-700">Central Yarn &amp; Fabric Sync</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {(state.syncSummary.centralYarnKg + state.syncSummary.centralFabricKg).toLocaleString()} Kg
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Yarn {state.syncSummary.centralYarnKg.toLocaleString()} Kg · Fabric {state.syncSummary.centralFabricKg.toLocaleString()} Kg
          </p>
        </div>

        <div className="bg-cyan-50/60 border border-cyan-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-cyan-700">Finished Goods &amp; Export</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {state.syncSummary.centralFinishedPcs.toLocaleString()} Pcs
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Live ERP Orders: {state.syncSummary.liveOrdersCount} · Wash Loads: {state.syncSummary.liveWashLoadsCount}
          </p>
        </div>

        <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-emerald-700">Finance Cost Sync Rate</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ${state.syncSummary.financeCostPerPcUsd.toFixed(2)} / pc
          </p>
          <p className="text-xs text-slate-600 mt-1">
            Accounts &amp; Finance → Garments Costing Engine
          </p>
        </div>

        <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-amber-700">Workflow Approvals &amp; Syncs</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {state.syncSummary.pendingApprovals} Pending
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {state.syncSummary.activeTransfers} cross-unit handoffs logged
          </p>
        </div>
      </div>

      {/* Consolidated All-Module Buyer Budget & Revenue P&L Rollup */}
      <ModuleRevenueBar unit="all" />

      {/* Interactive Auth -> Role/Unit Select -> Core & Business Units Flow Map */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 lg:p-6 space-y-5 w-full min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 whitespace-nowrap">
            ERP System - Flow
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => navigate("/dynamic-routing")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Workflow size={14} className="text-sky-400" />
                <span>Routing Studio</span>
              </button>
            )}
            <div className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
              Role: <span className="font-semibold text-slate-900">{userRoleLabel}</span>
            </div>
          </div>
        </div>

        {/* Gateway Header Row */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 py-1">
          <button
            type="button"
            onClick={() => onSelectUnit("core", "core-auth")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck size={14} className="text-sky-400" />
            <span>Login / Auth</span>
          </button>
          <ArrowRight size={15} className="text-slate-400 shrink-0" />
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold whitespace-nowrap">
            <Building2 size={14} className="text-blue-600" />
            <span>Role &amp; Units ({BUSINESS_UNITS.length})</span>
          </div>
        </div>

        {/* Core / Shared Modules Bar */}
        <div className="border border-blue-200/80 rounded-xl p-4 bg-slate-50/70 space-y-3.5 w-full min-w-0">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
            <h3 className="text-sm font-bold text-slate-900">Core Modules</h3>
            <button
              type="button"
              onClick={() => onSelectUnit("core")}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Core →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3">
            {SUB_MODULES.filter((m) => m.unit === "core" || m.unit === "shared").map((mod) => {
              const theme = CORE_MODULE_THEMES[mod.key] || DEFAULT_CORE_THEME;
              const ModIcon = theme.icon;
              const recCount =
                mod.key === "shared-workflow"
                  ? state.workflows.length
                  : mod.key === "shared-audit"
                    ? state.auditLogs.length
                    : countBySub(mod.key);
              return (
                <button
                  key={mod.key}
                  type="button"
                  onClick={() => onSelectUnit(mod.unit, mod.key)}
                  className={`text-left border rounded-xl p-3.5 transition-all duration-150 cursor-pointer group flex flex-col justify-between gap-2 min-w-0 ${theme.cardCls}`}
                >
                  <div className="flex items-start justify-between gap-2.5 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBoxCls}`}
                      >
                        <ModIcon size={14} />
                      </span>
                      <span className={`text-xs font-bold leading-snug truncate ${theme.titleCls}`}>
                        {mod.label}
                      </span>
                    </div>
                    <span className={`text-xs font-mono font-bold tabular-nums shrink-0 ${theme.countCls}`}>
                      {recCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pl-9 min-w-0">
                    <p className={`text-[11px] font-mono truncate ${theme.pathCls}`}>{mod.folderPath}</p>
                    <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                      {mod.unit === "shared" ? "Shared" : "Core"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pluggable Business Units Production Pipeline — Section-Wise Colour-Coded */}
        <div className="space-y-3.5 w-full min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Business Units</h3>
            <span className="text-xs text-slate-500 flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <RefreshCw size={12} className="text-emerald-600" />
              Live Sync
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {FLOW_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const t = stage.theme;
              return (
                <div
                  key={`${stage.title}-${idx}`}
                  className={`border rounded-xl overflow-hidden flex flex-col justify-between transition-colors duration-150 min-w-0 ${t.cardSurface}`}
                >
                  <div className="flex flex-col flex-1">
                    {/* Section-Colored Unit Header Strip */}
                    <div
                      className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${t.headerBg} ${t.headerBorder}`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectUnit(stage.unit, stage.nodes[0]?.subKey)}
                        className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${t.iconBox}`}
                        >
                          <Icon size={15} />
                        </span>
                        <span className={`text-sm font-bold truncate ${t.titleText}`}>
                          {idx + 1}. {stage.title}
                        </span>
                      </button>
                      <span className={`text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${t.subText}`}>
                        → {stage.handoffLabel}
                      </span>
                    </div>

                    {/* Sub-Module Interactive Rows */}
                    <div className="p-3 space-y-1 flex-1">
                      {stage.nodes.map((node) => (
                        <button
                          key={node.subKey}
                          type="button"
                          onClick={() => onSelectUnit(stage.unit, node.subKey)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-slate-700 transition-colors cursor-pointer ${t.rowHover}`}
                        >
                          <span className="truncate font-medium">{node.label}</span>
                          <span className={`font-mono font-semibold tabular-nums text-[11px] shrink-0 ${t.countText}`}>
                            {countBySub(node.subKey)} recs
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Section-Colored Footer Action */}
                  <div className="px-3.5 pb-3.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectUnit(stage.unit, stage.nodes[0]?.subKey)}
                      className={`w-full text-center py-2 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${t.buttonCls}`}
                    >
                      Manage {stage.title}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive /erp-root Folder Structure Explorer */}
      <section className="bg-slate-900 text-slate-100 rounded-xl p-5 md:p-6 border border-slate-800 w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderTree size={16} className="text-sky-400 shrink-0" />
            <h3 className="text-sm font-bold text-white">System Topology</h3>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            {state.records.length} Active Records · {BUSINESS_UNITS.length} Domains
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 font-mono text-xs">
          {/* /core */}
          <div className="space-y-1.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectUnit("core")}
              className="text-sky-400 font-bold hover:underline cursor-pointer"
            >
              /erp-root/core ({countByUnit("core")})
            </button>
            <div className="pl-3 border-l border-slate-700 space-y-1 text-slate-300">
              {SUB_MODULES.filter((m) => m.unit === "core").map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onSelectUnit("core", m.key)}
                  className="block w-full text-left hover:text-white transition-colors cursor-pointer truncate"
                >
                  ├── {m.folderPath.replace("/core/", "/")} ({countBySub(m.key)})
                </button>
              ))}
            </div>
          </div>

          {/* /units */}
          <div className="space-y-1.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectUnit("textile")}
              className="text-emerald-400 font-bold hover:underline cursor-pointer"
            >
              /erp-root/units (Pluggable Units)
            </button>
            <div className="pl-3 border-l border-slate-700 space-y-1 text-slate-300">
              {(["textile", "garments", "print-emb", "wash", "logistics"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onSelectUnit(u)}
                  className="block w-full text-left hover:text-white transition-colors cursor-pointer truncate"
                >
                  ├── /{u}/ ({countByUnit(u)} records)
                </button>
              ))}
            </div>
          </div>

          {/* /shared + /admin-ui + /api-gateway */}
          <div className="space-y-1.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectUnit("shared")}
              className="text-amber-300 font-bold hover:underline cursor-pointer"
            >
              /erp-root/shared &amp; Platform
            </button>
            <div className="pl-3 border-l border-slate-700 space-y-1 text-slate-300">
              <button
                type="button"
                onClick={() => onSelectUnit("shared", "shared-workflow")}
                className="block w-full text-left hover:text-white cursor-pointer truncate"
              >
                ├── /shared/workflow-engine ({state.workflows.length})
              </button>
              <button
                type="button"
                onClick={() => onSelectUnit("shared", "shared-audit")}
                className="block w-full text-left hover:text-white cursor-pointer truncate"
              >
                ├── /shared/audit &amp; notification ({state.auditLogs.length})
              </button>
              <button
                type="button"
                onClick={() => onSelectUnit("shared", "shared-reports")}
                className="block w-full text-left hover:text-white cursor-pointer truncate"
              >
                ├── /shared/report-engine (CSV Export)
              </button>
              <div className="text-slate-400 truncate">├── /admin-ui (React Admin Workspace)</div>
              <div className="text-slate-400 truncate">└── /api-gateway (/api/erp-suite/*)</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
