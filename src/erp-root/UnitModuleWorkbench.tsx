import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  GitBranch,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  BusinessUnitKey,
  ErpSubModuleKey,
  ErpSuiteState,
  ErpUnitRecord,
  HandoffType,
} from "./types";
import { getSubModulesForUnit, getUnitByKey } from "./moduleRegistry";
import HrdAttendanceOtEngine from "./HrdAttendanceOtEngine";
import ModuleDiagramDesigner from "../components/ModuleDiagramDesigner";
import ModuleRevenueBar from "../components/ModuleRevenueBar";
import type { ModuleDiagramBlueprint } from "../lib/diagramCapacityEngine";

interface UnitModuleWorkbenchProps {
  unit: Exclude<BusinessUnitKey, "all">;
  activeSubModule: ErpSubModuleKey;
  onSelectSubModule: (sub: ErpSubModuleKey) => void;
  state: ErpSuiteState;
  canEdit: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  onRefresh: () => Promise<void>;
  onJumpToUnit: (unit: Exclude<BusinessUnitKey, "all">, sub?: ErpSubModuleKey) => void;
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

interface QuickEntryPreset {
  label: string;
  codePrefix: string;
  titlePlaceholder: string;
  party: string;
  uom: string;
  status: string;
  notes: string;
}

const RMG_QUICK_PRESETS: Partial<Record<ErpSubModuleKey, QuickEntryPreset[]>> = {
  "logistics-commercial-lc": [
    {
      label: "+ Master Export LC",
      codePrefix: "LC-EXP-",
      titlePlaceholder: "Master Export LC # — Buyer Style Program",
      party: "Export Bank Desk (HSBC / EBL / Prime)",
      uom: "Pcs",
      status: "Master LC Open",
      notes: "BTB Limit 70% | EXP # | UD #BGMEA- | Sight 60 Days",
    },
    {
      label: "+ Back-to-Back (BTB) LC",
      codePrefix: "BTB-LC-",
      titlePlaceholder: "Back-to-Back LC — Yarn / Fabric / Trims Import",
      party: "Local/Foreign Supplier & Issuing Bank",
      uom: "Kg",
      status: "BTB LC Issued",
      notes: "PI # | Maturity 120 Days UPAS | Linked to Master LC",
    },
    {
      label: "+ UD / EXP Clearance",
      codePrefix: "EXP-BD-",
      titlePlaceholder: "BGMEA UD & Bangladesh Bank EXP Form",
      party: "Commercial & Customs Compliance",
      uom: "LC Docs",
      status: "EXP Issued",
      notes: "UD Ref # | EXP Reg # | Ready for Port Customs",
    },
  ],
  "garments-accessories": [
    {
      label: "+ Sewing Trims (Zipper/Button/Label)",
      codePrefix: "TRM-SEW-",
      titlePlaceholder: "Zippers, Buttons, Thread & Main/Care Labels",
      party: "Trims Supplier (YKK / Montrims / Coat)",
      uom: "Pcs",
      status: "In Stock",
      notes: "2% wastage included | Rack/Bin # | PO-wise allocation",
    },
    {
      label: "+ Packing Trims (Poly/Carton)",
      codePrefix: "TRM-PK-",
      titlePlaceholder: "5-Ply Export Cartons, Polybags & Hangtags",
      party: "Packaging Supplier",
      uom: "Cartons",
      status: "In Stock",
      notes: "Assortment ratio | Ready for Finishing & Packing issue",
    },
  ],
  "core-general-store": [
    {
      label: "+ Machine Spares & Needles",
      codePrefix: "GST-SPR-",
      titlePlaceholder: "Industrial Needles, Loopers, Belts & Spares",
      party: "General Store & Maintenance",
      uom: "Pcs",
      status: "In Stock",
      notes: "Min stock alert level | Maintenance requisition ref",
    },
    {
      label: "+ Utility / Oil / Consumables",
      codePrefix: "GST-UTL-",
      titlePlaceholder: "Machine Oil, Boiler Chemicals & Factory Supplies",
      party: "Utility & Engineering Desk",
      uom: "Ltr",
      status: "Requisitioned",
      notes: "Floor consumption log | Reorder buffer check",
    },
  ],
  "core-crm": [
    {
      label: "+ Buyer Inquiry / Costing",
      codePrefix: "CRM-INQ-",
      titlePlaceholder: "Buyer Season Style Program Inquiry",
      party: "Buyer / Buying House Liaison Office",
      uom: "Pcs",
      status: "Inquiry",
      notes: "Target FOB $ | Fabric GSM | Delivery Window | Compliance",
    },
    {
      label: "+ Sample Development Follow-Up",
      codePrefix: "CRM-SMP-",
      titlePlaceholder: "Proto / Fit / PP Sample Submission",
      party: "Buyer QA & Merchandising",
      uom: "Pcs",
      status: "Sample Dev",
      notes: "Sample stage | Tech-pack rev | Buyer feedback status",
    },
  ],
  "core-attendance": [
    {
      label: "+ Daily Shift Attendance & OT",
      codePrefix: "ATT-DAY-",
      titlePlaceholder: "Daily Biometric Attendance & OT Sheet (Shift A/B/C)",
      party: "All Production Floors",
      uom: "Employees",
      status: "Attendance Synced",
      notes: "Present / Absent / Leave | Total OT Hrs (BD Labor Law <= 2h/day)",
    },
    {
      label: "+ Monthly Salary & OT Batch",
      codePrefix: "PAY-MON-",
      titlePlaceholder: "Monthly BGMEA Grade Payroll & Overtime Sheet",
      party: "Attendance & Payroll Desk",
      uom: "Employees",
      status: "Payroll Draft",
      notes: "Basic + House Rent + Medical + Food + Attendance Bonus + OT",
    },
  ],
};

export default function UnitModuleWorkbench({
  unit,
  activeSubModule,
  onSelectSubModule,
  state,
  canEdit,
  canDelete,
  canApprove,
  onRefresh,
  onJumpToUnit,
}: UnitModuleWorkbenchProps) {
  const unitDef = getUnitByKey(unit);
  const subModules = useMemo(() => getSubModulesForUnit(unit), [unit]);
  const currentSub =
    subModules.find((s) => s.key === activeSubModule) || subModules[0];

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Add Record form state
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [partyOrDept, setPartyOrDept] = useState("");
  const [quantity, setQuantity] = useState("1000");
  const [unitOfMeasure, setUnitOfMeasure] = useState("");
  const [amountUsd, setAmountUsd] = useState("0");
  const [status, setStatus] = useState("");
  const [stageRef, setStageRef] = useState("");
  const [notes, setNotes] = useState("");

  const openAddModal = (preset?: QuickEntryPreset) => {
    const suffix = String(Date.now()).slice(-4);
    setCode(preset ? `${preset.codePrefix}${suffix}` : "");
    setTitle(preset ? preset.titlePlaceholder : "");
    setPartyOrDept(preset ? preset.party : currentSub.defaultParty);
    setQuantity(preset?.uom === "Employees" ? "1400" : preset?.uom === "LC Docs" ? "1" : "1000");
    setUnitOfMeasure(preset ? preset.uom : currentSub.defaultUom);
    setAmountUsd("0");
    setStatus(preset ? preset.status : currentSub.statuses[0] || "Active");
    setStageRef("");
    setNotes(preset ? preset.notes : "");
    setShowAddForm(true);
  };

  const activePresets = RMG_QUICK_PRESETS[currentSub.key] || [];
  const allSubRecords = useMemo(
    () => state.records.filter((r) => r.subModule === currentSub.key),
    [state.records, currentSub.key]
  );

  const filteredRecords = useMemo(() => {
    return state.records.filter((r) => {
      if (r.subModule !== currentSub.key) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.partyOrDept.toLowerCase().includes(q) ||
          (r.notes || "").toLowerCase().includes(q) ||
          (r.stageRef || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.records, currentSub.key, statusFilter, searchQuery]);

  const totalQty = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0),
    [filteredRecords]
  );
  const totalUsd = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + (Number(r.amountUsd) || 0), 0),
    [filteredRecords]
  );

  const handleCreateRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Record title is required");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/erp-suite/records", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          unit,
          subModule: currentSub.key,
          code: code.trim(),
          title: title.trim(),
          partyOrDept: partyOrDept.trim() || currentSub.defaultParty,
          quantity: Number(quantity) || 0,
          unitOfMeasure: unitOfMeasure.trim() || currentSub.defaultUom,
          amountUsd: Number(amountUsd) || 0,
          status: status || currentSub.statuses[0] || "Active",
          stageRef: stageRef.trim() || undefined,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save record");
      toast.success(`Saved ${data.code} in ${currentSub.label}`);
      setShowAddForm(false);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to save record");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostHrdAttendanceBatch = async (payload: {
    code: string;
    title: string;
    partyOrDept: string;
    quantity: number;
    unitOfMeasure: string;
    amountUsd: number;
    status: string;
    stageRef: string;
    notes: string;
  }) => {
    try {
      const res = await fetch("/api/erp-suite/records", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          unit,
          subModule: "core-attendance",
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post HRD attendance batch");
      toast.success(`Posted ${data.code} to Attendance & Payroll Ledger (ready for Finance sync)`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to post HRD attendance batch");
      throw err;
    }
  };

  const handleStatusChange = async (rec: ErpUnitRecord, nextStatus: string) => {
    setBusyId(rec.id);
    try {
      const res = await fetch(`/api/erp-suite/records/${rec.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      toast.success(`${rec.code} updated to ${nextStatus}`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rec: ErpUnitRecord) => {
    setBusyId(rec.id);
    try {
      const res = await fetch(`/api/erp-suite/records/${rec.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Delete failed");
      }
      toast.success(`Deleted ${rec.code}`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleHandoff = async (rec: ErpUnitRecord, handoffType: HandoffType, targetLabel: string) => {
    setBusyId(`${rec.id}-${handoffType}`);
    try {
      const res = await fetch("/api/erp-suite/handoff", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ sourceRecordId: rec.id, handoffType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Handoff failed");
      toast.success(`Transferred ${rec.code} → ${targetLabel} (${data.createdRecord?.code || "Synced"})`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Handoff failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleWorkflowDecision = async (workflowId: string, decision: "Approved" | "Rejected") => {
    setBusyId(workflowId);
    try {
      const res = await fetch(`/api/erp-suite/workflow/${workflowId}/decide`, {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Workflow action failed");
      toast.success(`Workflow ${decision}`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err.message || "Workflow update failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Unit",
      "SubModule",
      "Code",
      "Title",
      "PartyOrDept",
      "Quantity",
      "UOM",
      "AmountUSD",
      "Status",
      "StageRef",
      "UpdatedAt",
    ];
    const rows = state.records.map((r) =>
      [
        r.unit,
        r.subModule,
        r.code,
        `"${(r.title || "").replace(/"/g, '""')}"`,
        `"${(r.partyOrDept || "").replace(/"/g, '""')}"`,
        r.quantity,
        r.unitOfMeasure,
        r.amountUsd,
        r.status,
        r.stageRef || "",
        r.updatedAt,
      ].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `erp-system-all-units-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported consolidated multi-unit CSV report");
  };

  // Dedicated Shared Engine Views (Workflow, Audit, Report Engine)
  const isSharedWorkflow = currentSub.key === "shared-workflow";
  const isSharedAudit = currentSub.key === "shared-audit";
  const isSharedReports = currentSub.key === "shared-reports";
  const [showDiagramStudio, setShowDiagramStudio] = useState(false);
  const [unitDiagramBlueprint, setUnitDiagramBlueprint] = useState<ModuleDiagramBlueprint | null>(null);

  return (
    <div className="space-y-5">
      {/* Unit Header & Sub-Module Segmented Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <span>{unitDef.folderPath}</span>
              <span aria-hidden="true">·</span>
              <span>{currentSub.folderPath}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {unitDef.label} — {currentSub.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{currentSub.shortDesc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDiagramStudio((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                showDiagramStudio
                  ? "bg-teal-600 border-teal-600 text-white"
                  : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700"
              }`}
            >
              <GitBranch size={13} />
              <span>{showDiagramStudio ? "Hide Floor Diagram" : "Floor Diagram & Capacity"}</span>
            </button>
            <Link
              to={`/diagram-studio/${unit}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
            >
              <span>Full Studio</span>
              <ExternalLink size={13} />
            </Link>
            {currentSub.externalRoute && (
              <Link
                to={currentSub.externalRoute.to}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
              >
                <span>{currentSub.externalRoute.label}</span>
                <ExternalLink size={13} />
              </Link>
            )}
            {unit === "wash" && (
              <Link
                to="/wash-floor-live"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors"
              >
                <span>Open Wash Floor Live TV</span>
                <ExternalLink size={13} />
              </Link>
            )}
            {!isSharedWorkflow && !isSharedAudit && !isSharedReports && canEdit && (
              <button
                type="button"
                onClick={() => openAddModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Entry</span>
              </button>
            )}
            {isSharedReports && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <Download size={14} />
                <span>Download CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-module interactive tab strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-slate-100">
          {subModules.map((sub) => {
            const active = sub.key === currentSub.key;
            const count =
              sub.key === "shared-workflow"
                ? state.workflows.length
                : sub.key === "shared-audit"
                  ? state.auditLogs.length
                  : sub.key === "shared-reports"
                    ? state.records.length
                    : state.records.filter((r) => r.subModule === sub.key).length;
            return (
              <button
                key={sub.key}
                type="button"
                onClick={() => {
                  onSelectSubModule(sub.key);
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-2 ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                <span>{sub.label}</span>
                <span className={`font-mono tabular-nums text-[11px] ${active ? "text-slate-300" : "text-slate-500"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bangladesh RMG Domain Quick-Template & Live Metrics Bar */}
        {activePresets.length > 0 && (
          <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                <span className="text-slate-500">Active Entries: </span>
                <strong className="font-mono tabular-nums text-slate-900">{allSubRecords.length}</strong>
              </div>
              <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-3 py-1.5">
                <span className="text-blue-700">Tracked Value: </span>
                <strong className="font-mono tabular-nums text-blue-950">
                  ${allSubRecords.reduce((s, r) => s + (Number(r.amountUsd) || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </strong>
              </div>
              {currentSub.key === "logistics-commercial-lc" && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-3 py-1.5">
                  <span className="text-emerald-700">UD/EXP Cleared: </span>
                  <strong className="font-mono tabular-nums text-emerald-950">
                    {allSubRecords.filter((r) => ["UD/UP Approved", "EXP Issued", "Docs Negotiated", "Realized"].includes(r.status)).length}
                  </strong>
                </div>
              )}
              {(currentSub.key === "garments-accessories" || currentSub.key === "core-general-store") && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-1.5">
                  <span className="text-amber-700">Low Stock Alerts: </span>
                  <strong className="font-mono tabular-nums text-amber-950">
                    {allSubRecords.filter((r) => r.status === "Low Stock" || r.status === "Reorder PO").length}
                  </strong>
                </div>
              )}
              {currentSub.key === "core-crm" && (
                <div className="bg-pink-50/70 border border-pink-200 rounded-lg px-3 py-1.5">
                  <span className="text-pink-700">Sample / Confirmed: </span>
                  <strong className="font-mono tabular-nums text-pink-950">
                    {allSubRecords.filter((r) => r.status === "Sample Dev" || r.status === "Order Confirmed").length}
                  </strong>
                </div>
              )}
              {currentSub.key === "core-attendance" && (
                <div className="bg-sky-50/70 border border-sky-200 rounded-lg px-3 py-1.5">
                  <span className="text-sky-700">OT / Payroll Verified: </span>
                  <strong className="font-mono tabular-nums text-sky-950">
                    {allSubRecords.filter((r) => ["OT Verified", "Approved", "Disbursed"].includes(r.status)).length}
                  </strong>
                </div>
              )}
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activePresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => openAddModal(preset)}
                    className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-600 text-blue-800 hover:text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Draw.io-Style Module Dashboard Diagram & Design-Driven Capacity Designer (toggleable inside every module) */}
      {showDiagramStudio && (
        <ModuleDiagramDesigner
          unitKey={unit}
          compact
          onCapacityChange={setUnitDiagramBlueprint}
        />
      )}

      {/* Universal Module-Wise Buyer Budget & Revenue P&L Bar (synced live with this module's diagram capacity) */}
      <ModuleRevenueBar
        unit={unit}
        diagramBlueprintOverride={unitDiagramBlueprint}
      />

      {/* Add Record Drawer / Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateRecord}
          className="bg-white border border-blue-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              New Record — {currentSub.label}
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close form"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reference Code (optional)
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Auto-generated if blank"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Record Title / Description *
              </label>
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`e.g. Batch / Order / Lot for ${currentSub.label}`}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department / Party / Buyer
              </label>
              <input
                type="text"
                value={partyOrDept}
                onChange={(e) => setPartyOrDept(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UOM
                </label>
                <input
                  type="text"
                  value={unitOfMeasure}
                  onChange={(e) => setUnitOfMeasure(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Value / Rate (USD)
                </label>
                <input
                  type="number"
                  step="any"
                  value={amountUsd}
                  onChange={(e) => setAmountUsd(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
                >
                  {currentSub.statuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Upstream Stage Ref (optional)
              </label>
              <input
                type="text"
                value={stageRef}
                onChange={(e) => setStageRef(e.target.value)}
                placeholder="e.g. SO-HM-9042 or FAB-STR-719"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Operational Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Specifications, machine number, QC remarks, LC/BL reference..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Saving..." : "Save Record"}
            </button>
          </div>
        </form>
      )}

      {/* SHARED: WORKFLOW ENGINE */}
      {isSharedWorkflow && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Cross-Unit Workflow Approvals</h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {state.workflows.filter((w) => w.status === "Pending").length} Pending
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Approval Request</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3 text-right">Qty / Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.workflows.map((wf) => (
                  <tr key={wf.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {wf.referenceCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{wf.title}</p>
                      <p className="text-[11px] text-slate-500">
                        Requested by {wf.requestedBy} · {new Date(wf.createdAt).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {wf.sourceUnit} → {wf.targetUnit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                      {wf.amountOrQty}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          wf.status === "Approved"
                            ? "text-emerald-700"
                            : wf.status === "Rejected"
                              ? "text-rose-700"
                              : "text-amber-700"
                        }`}
                      >
                        {wf.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {wf.status === "Pending" && (canApprove ?? canEdit) ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === wf.id}
                            onClick={() => handleWorkflowDecision(wf.id, "Approved")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Check size={12} />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === wf.id}
                            onClick={() => handleWorkflowDecision(wf.id, "Rejected")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {wf.decidedBy ? `By ${wf.decidedBy}` : "Read-only"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SHARED: AUDIT & NOTIFICATION LOG */}
      {isSharedAudit && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">Notification &amp; Immutable Audit Log</h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {state.auditLogs.length} events
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Pipeline / Module Path</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-blue-700 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {log.modulePath}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {log.referenceCode}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{log.details}</td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{log.actor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SHARED: CONSOLIDATED REPORT ENGINE */}
      {isSharedReports && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Multi-Unit Consolidated Rollup Report</h3>
            <span className="text-xs text-slate-500">Click any unit row to inspect records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-3">Business Domain</th>
                  <th className="px-4 py-3">Module Path</th>
                  <th className="px-4 py-3 text-right">Records</th>
                  <th className="px-4 py-3 text-right">Total Volume</th>
                  <th className="px-4 py-3 text-right">Tracked Value (USD)</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(["core", "textile", "garments", "print-emb", "wash", "logistics"] as const).map((uKey) => {
                  const uDef = getUnitByKey(uKey);
                  const recs = state.records.filter((r) => r.unit === uKey);
                  const qty = recs.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
                  const val = recs.reduce((s, r) => s + (Number(r.amountUsd) || 0), 0);
                  return (
                    <tr key={uKey} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{uDef.label}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">{uDef.folderPath}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{recs.length}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{qty.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        ${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onJumpToUnit(uKey)}
                          className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                        >
                          Open →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DEDICATED HRD ATTENDANCE, LATE-TO-OT DEDUCTION & SEC 108 PAYROLL ENGINE */}
      {currentSub.key === "core-attendance" && (
        <HrdAttendanceOtEngine
          canEdit={canEdit}
          onPostBatchToErp={handlePostHrdAttendanceBatch}
        />
      )}

      {/* STANDARD OPERATIONAL LEDGER TABLE (CORE & BUSINESS UNITS) */}
      {!isSharedWorkflow && !isSharedAudit && !isSharedReports && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Toolbar: Search, Status Filter, Totals */}
          <div className="px-4 py-3 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${currentSub.label}...`}
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500"
              >
                <option value="ALL">All Statuses</option>
                {currentSub.statuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-600 font-mono tabular-nums shrink-0">
              <span>
                Volume: <strong className="text-slate-900">{totalQty.toLocaleString()} {currentSub.defaultUom}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Value: <strong className="text-slate-900">${totalUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
              </span>
            </div>
          </div>

          {/* Data Grid */}
          <div className="overflow-x-auto">
            {filteredRecords.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">
                  No records in {currentSub.label} yet
                </p>
                <p className="text-xs text-slate-500">
                  Add a new entry or trigger an upstream cross-unit handoff to populate this stage.
                </p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openAddModal()}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Log First Entry</span>
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Description &amp; Notes</th>
                    <th className="px-4 py-3">Party / Section</th>
                    <th className="px-4 py-3 text-right">Quantity</th>
                    <th className="px-4 py-3 text-right">Value (USD)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Cross-Unit Handoff / Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        <div>{rec.code}</div>
                        {rec.stageRef && (
                          <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                            Ref: {rec.stageRef}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 min-w-[220px]">
                        <p className="font-semibold text-slate-900">{rec.title}</p>
                        {rec.notes && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{rec.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {rec.partyOrDept}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {rec.quantity.toLocaleString()} {rec.unitOfMeasure}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {rec.amountUsd > 0
                          ? `$${rec.amountUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {canEdit ? (
                          <select
                            value={rec.status}
                            disabled={busyId === rec.id}
                            onChange={(e) => handleStatusChange(rec, e.target.value)}
                            className="px-2 py-1 text-xs font-semibold border border-slate-200 rounded-md bg-white text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                          >
                            {Array.from(new Set([rec.status, ...currentSub.statuses])).map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-semibold text-slate-700">{rec.status}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {canEdit &&
                            currentSub.handoffs?.map((h) => (
                              <button
                                key={h.type}
                                type="button"
                                disabled={busyId === `${rec.id}-${h.type}`}
                                onClick={() => handleHandoff(rec, h.type, h.targetLabel)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 hover:border-blue-600 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                title={`Execute ${h.label}`}
                              >
                                <span>{h.label}</span>
                                <ArrowRight size={11} />
                              </button>
                            ))}
                          {(canDelete ?? canEdit) && (
                            <button
                              type="button"
                              disabled={busyId === rec.id}
                              onClick={() => handleDelete(rec)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete entry"
                              aria-label={`Delete ${rec.code}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
