import {
  ArrowRight,
  Building2,
  FolderTree,
  Layers,
  PackageCheck,
  Palette,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Truck,
  WashingMachine,
  Workflow,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import type { BusinessUnitKey, ErpSuiteState, ErpSubModuleKey } from "./types";
import { BUSINESS_UNITS, SUB_MODULES } from "./moduleRegistry";

interface ArchitectureMapProps {
  state: ErpSuiteState;
  userRoleLabel: string;
  onSelectUnit: (unit: Exclude<BusinessUnitKey, "all">, subModule?: ErpSubModuleKey) => void;
}

const FLOW_STAGES: Array<{
  unit: Exclude<BusinessUnitKey, "all">;
  title: string;
  handoffLabel: string;
  nodes: Array<{ label: string; subKey: ErpSubModuleKey }>;
  icon: typeof Layers;
}> = [
  {
    unit: "textile",
    title: "Textile Unit",
    handoffLabel: "Fabric Issue",
    icon: Layers,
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
    nodes: [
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
    nodes: [{ label: "Finishing & Packing", subKey: "garments-finishing" }],
  },
  {
    unit: "logistics",
    title: "Logistics & Export",
    handoffLabel: "Export Dispatch",
    icon: Truck,
    nodes: [{ label: "Export & Container Dispatch", subKey: "logistics-export" }],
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
    <div className="space-y-6">
      {/* Top KPI Strip (Single Elevation, Tabular Figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Central Yarn &amp; Fabric Sync</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {(state.syncSummary.centralYarnKg + state.syncSummary.centralFabricKg).toLocaleString()} Kg
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Yarn {state.syncSummary.centralYarnKg.toLocaleString()} Kg · Fabric {state.syncSummary.centralFabricKg.toLocaleString()} Kg
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Finished Goods &amp; Export</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {state.syncSummary.centralFinishedPcs.toLocaleString()} Pcs
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Live ERP Orders: {state.syncSummary.liveOrdersCount} · Wash Loads: {state.syncSummary.liveWashLoadsCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Finance Cost Sync Rate</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ${state.syncSummary.financeCostPerPcUsd.toFixed(2)} / pc
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Accounts &amp; Finance → Garments Costing Engine
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Workflow Approvals &amp; Syncs</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {state.syncSummary.pendingApprovals} Pending
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {state.syncSummary.activeTransfers} cross-unit handoffs logged
          </p>
        </div>
      </div>

      {/* Interactive Auth -> Role/Unit Select -> Core & Business Units Flow Map */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Industrial ERP System — End-to-End Flow Architecture
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any Core Module or Business Unit stage to open its live operational ledger and cross-unit handoffs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => navigate("/dynamic-routing")}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Workflow size={14} className="text-sky-400" />
                <span>Open DrawDB Dynamic Routing Studio</span>
              </button>
            )}
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              Active Role: <span className="font-semibold text-slate-900">{userRoleLabel}</span>
            </div>
          </div>
        </div>

        {/* Gateway Header Row: ERP Login/Auth -> Role & Unit Select */}
        <div className="flex flex-wrap items-center justify-center gap-3 py-2">
          <button
            type="button"
            onClick={() => onSelectUnit("core", "core-auth")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ShieldCheck size={15} />
            <span>ERP Login / Auth</span>
          </button>
          <ArrowRight size={16} className="text-slate-400 shrink-0" />
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold">
            <Building2 size={15} className="text-blue-600" />
            <span>User Role &amp; Unit Select ({BUSINESS_UNITS.length} Domains)</span>
          </div>
        </div>

        {/* Core / Shared Modules Bar */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Core / Shared Modules</h3>
              <p className="text-xs text-slate-500">
                Central Inventory Stock Sync (Yarn, Fabric, Finished Goods) · PO → Master Data · Accounts Cost Sync → Costing Engine
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectUnit("core")}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Core Workspace →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {SUB_MODULES.filter((m) => m.unit === "core" || m.unit === "shared").map((mod) => (
              <button
                key={mod.key}
                type="button"
                onClick={() => onSelectUnit(mod.unit, mod.key)}
                className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-lg p-3 transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 truncate">
                    {mod.label}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                    {mod.key === "shared-workflow"
                      ? state.workflows.length
                      : mod.key === "shared-audit"
                        ? state.auditLogs.length
                        : countBySub(mod.key)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{mod.folderPath}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Pluggable Business Units Production Pipeline */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Pluggable Business Units Pipeline (Textile → Garments → Print &amp; Emb → Wash → Finishing → Logistics)
            </h3>
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <RefreshCw size={12} />
              Live DB Synced
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {FLOW_STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              return (
                <div
                  key={`${stage.title}-${idx}`}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <button
                        type="button"
                        onClick={() => onSelectUnit(stage.unit, stage.nodes[0]?.subKey)}
                        className="flex items-center gap-2 text-left group cursor-pointer"
                      >
                        <Icon size={16} className="text-blue-600 shrink-0" />
                        <span className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
                          {idx + 1}. {stage.title}
                        </span>
                      </button>
                      <span className="text-[11px] text-slate-500 font-mono">
                        → {stage.handoffLabel}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      {stage.nodes.map((node) => (
                        <button
                          key={node.subKey}
                          type="button"
                          onClick={() => onSelectUnit(stage.unit, node.subKey)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-slate-700 hover:bg-slate-50 hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          <span className="truncate font-medium">{node.label}</span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500">
                            {countBySub(node.subKey)} recs
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectUnit(stage.unit, stage.nodes[0]?.subKey)}
                    className="w-full text-center py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors cursor-pointer"
                  >
                    Manage {stage.title}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive /erp-root Folder Structure Explorer */}
      <section className="bg-slate-900 text-slate-100 rounded-xl p-5 md:p-6 border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <FolderTree size={18} className="text-[#4da2ff]" />
            <div>
              <h3 className="text-sm font-bold text-white">Modular Repository Topology (/erp-root)</h3>
              <p className="text-xs text-slate-400">
                Every node below maps to a live database-backed module inside this ERP SYSTEM.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {state.records.length} Active Records · {BUSINESS_UNITS.length} Domains
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 font-mono text-xs">
          {/* /core */}
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectUnit("core")}
              className="text-[#4da2ff] font-bold hover:underline cursor-pointer"
            >
              /erp-root/core ({countByUnit("core")})
            </button>
            <div className="pl-3 border-l border-slate-700 space-y-1 text-slate-300">
              {SUB_MODULES.filter((m) => m.unit === "core").map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onSelectUnit("core", m.key)}
                  className="block w-full text-left hover:text-white transition-colors cursor-pointer"
                >
                  ├── {m.folderPath.replace("/core/", "/")} ({countBySub(m.key)})
                </button>
              ))}
            </div>
          </div>

          {/* /units */}
          <div className="space-y-1.5">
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
                  className="block w-full text-left hover:text-white transition-colors cursor-pointer"
                >
                  ├── /{u}/ ({countByUnit(u)} records)
                </button>
              ))}
            </div>
          </div>

          {/* /shared + /admin-ui + /api-gateway */}
          <div className="space-y-1.5">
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
                className="block w-full text-left hover:text-white cursor-pointer"
              >
                ├── /shared/workflow-engine ({state.workflows.length})
              </button>
              <button
                type="button"
                onClick={() => onSelectUnit("shared", "shared-audit")}
                className="block w-full text-left hover:text-white cursor-pointer"
              >
                ├── /shared/audit &amp; notification ({state.auditLogs.length})
              </button>
              <button
                type="button"
                onClick={() => onSelectUnit("shared", "shared-reports")}
                className="block w-full text-left hover:text-white cursor-pointer"
              >
                ├── /shared/report-engine (CSV Export)
              </button>
              <div className="text-slate-400">├── /admin-ui (React Admin Workspace)</div>
              <div className="text-slate-400">└── /api-gateway (/api/erp-suite/*)</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
