import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { PrimaryErpModule } from "../lib/rbac";
import type { MasterStageKey } from "../server/merchandisingOrderEngine";
import type {
  ErpModuleLinkTarget,
  MicroFlowStepDef,
  UnitMicroFlowBlueprint,
} from "../server/unitMicroFlowEngine";

interface SuperAdminMicroFlowStudioProps {
  blueprints: UnitMicroFlowBlueprint[];
  linkTargets: ErpModuleLinkTarget[];
  isSuperAdmin: boolean;
  onBlueprintsUpdated: () => Promise<void>;
}

const MODULE_OPTIONS: Array<{ value: PrimaryErpModule; label: string }> = [
  { value: "core", label: "Core / Merchandising" },
  { value: "textile", label: "Textile Unit" },
  { value: "garments", label: "Garments Unit" },
  { value: "print-emb", label: "Print & Emb Unit" },
  { value: "wash", label: "Wash Unit" },
  { value: "logistics", label: "Logistics & Export" },
  { value: "shared", label: "Shared Engine" },
];

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export default function SuperAdminMicroFlowStudio({
  blueprints,
  linkTargets,
  isSuperAdmin,
  onBlueprintsUpdated,
}: SuperAdminMicroFlowStudioProps) {
  const navigate = useNavigate();
  const [selectedStageKey, setSelectedStageKey] = useState<MasterStageKey>(
    blueprints[0]?.stageKey || "order_booking"
  );
  const [unitName, setUnitName] = useState("");
  const [ownerUnit, setOwnerUnit] = useState<PrimaryErpModule>("core");
  const [coreTransactionType, setCoreTransactionType] = useState("");
  const [subNote, setSubNote] = useState("");
  const [steps, setSteps] = useState<MicroFlowStepDef[]>([]);
  const [applyToActiveOrders, setApplyToActiveOrders] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const selectedBp =
    blueprints.find((b) => b.stageKey === selectedStageKey) || blueprints[0] || null;

  useEffect(() => {
    if (!selectedBp) return;
    setUnitName(selectedBp.unitName);
    setOwnerUnit(selectedBp.ownerUnit);
    setCoreTransactionType(selectedBp.coreTransactionType);
    setSubNote(selectedBp.subNote || "");
    setSteps(selectedBp.steps.map((s) => ({ ...s })));
  }, [selectedBp?.stageKey, selectedBp?.updatedAt]);

  const handleMoveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    setSteps(next.map((s, i) => ({ ...s, stepNo: i + 1 })));
  };

  const handleDeleteStep = (idx: number) => {
    if (steps.length <= 1) {
      toast.error("At least 1 step is required in a unit micro-flow.");
      return;
    }
    setSteps(steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stepNo: i + 1 })));
  };

  const handleAddStep = () => {
    const defaultTarget =
      linkTargets.find((t) => t.module === ownerUnit) || linkTargets[0];
    const nextNo = steps.length + 1;
    setSteps([
      ...steps,
      {
        id: `${selectedStageKey}-custom-${Date.now().toString(36)}`,
        stepNo: nextNo,
        title: `New ${unitName.split(" ")[0]} Step ${nextNo}`,
        txType: "Transaction",
        linkedModule: defaultTarget?.module || ownerUnit,
        linkedSubModule: defaultTarget?.subModule || "core-sales",
        linkedRoute: defaultTarget?.route || "/erp-suite/core",
      },
    ]);
  };

  const handleUpdateStep = (idx: number, patch: Partial<MicroFlowStepDef>) => {
    setSteps((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const handleSelectLinkTarget = (idx: number, targetId: string) => {
    const target = linkTargets.find((t) => t.id === targetId);
    if (!target) return;
    handleUpdateStep(idx, {
      linkedModule: target.module,
      linkedSubModule: target.subModule,
      linkedRoute: target.route,
    });
  };

  const handleSaveBlueprint = async () => {
    if (!selectedBp || !isSuperAdmin) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/merchandising/microflows/${selectedBp.stageKey}`, {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          unitName,
          ownerUnit,
          coreTransactionType,
          subNote,
          steps,
          applyToActiveOrders,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save micro-flow");
      }
      const data = await res.json();
      await onBlueprintsUpdated();
      toast.success(
        `Saved ${unitName} (${steps.length} steps) — synced to ${data?.updatedOrdersCount ?? 0} active order(s)!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Could not save micro-flow blueprint");
    } finally {
      setSaving(false);
    }
  };

  const handleResetBlueprint = async () => {
    if (!selectedBp || !isSuperAdmin) return;
    setResetting(true);
    try {
      const res = await fetch(`/api/merchandising/microflows/${selectedBp.stageKey}/reset`, {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Reset failed");
      }
      await onBlueprintsUpdated();
      toast.success(`Reset ${selectedBp.unitName} back to default ERP micro-flow.`);
    } catch (err: any) {
      toast.error(err?.message || "Could not reset blueprint");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 13-Unit ERP Transaction Mapping Reference Table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              13-Unit ERP Transaction Mapping &amp; Live Module Linkup Directory
            </h4>
            <p className="text-xs text-slate-500">
              Every unit links via the same Order No. for continuous stock, quantity &amp; cost traceability.
            </p>
          </div>
          {isSuperAdmin && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <ShieldCheck size={14} />
              <span>Super Admin Live Micro-Flow Edit Enabled</span>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold">
                <th className="px-4 py-2.5 w-10">#</th>
                <th className="px-4 py-2.5">Unit</th>
                <th className="px-4 py-2.5">Core Transaction Type</th>
                <th className="px-4 py-2.5">Primary Linked Module</th>
                <th className="px-4 py-2.5 text-right">Micro-Steps</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {blueprints.map((bp) => {
                const isSel = bp.stageKey === selectedStageKey;
                return (
                  <tr
                    key={bp.stageKey}
                    onClick={() => setSelectedStageKey(bp.stageKey)}
                    className={`cursor-pointer transition-colors ${
                      isSel ? "bg-blue-50/80" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-500">{bp.unitNumber}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-900">{bp.unitName}</td>
                    <td className="px-4 py-2.5 font-mono text-blue-800 font-semibold">
                      {bp.coreTransactionType}
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase text-[11px] font-bold text-slate-700">
                      {bp.ownerUnit}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                      {bp.steps.length} steps
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedStageKey(bp.stageKey)}
                        className="px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-bold hover:bg-blue-600 cursor-pointer"
                      >
                        {isSuperAdmin ? "Configure Flow" : "Inspect Steps"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Super Admin Live Micro-Flow & Module Linkup Editor */}
      {selectedBp && (
        <div className="border border-blue-200 rounded-xl bg-blue-50/25 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-blue-200/70">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Link2 size={15} className="text-blue-600" />
                <span>
                  Unit {selectedBp.unitNumber}: {selectedBp.unitName} — Micro-Flow &amp; Module Linkup
                </span>
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                {isSuperAdmin
                  ? "Reorder steps, add/remove transactions, or re-link ANY micro-step to ANY ERP module & screen. Changes immediately enforce RBAC and sync records into the newly linked module."
                  : "Read-only micro-flow map. Sign in as Super Admin to modify steps or module linkups."}
              </p>
            </div>
            {isSuperAdmin && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleAddStep}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus size={13} /> Add Micro-Step
                </button>
                <button
                  type="button"
                  onClick={handleResetBlueprint}
                  disabled={resetting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  {resetting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                  Reset Default
                </button>
              </div>
            )}
          </div>

          {/* Unit-level Metadata Controls */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Unit Name</label>
              <input
                disabled={!isSuperAdmin}
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Primary Linked ERP Module
              </label>
              <select
                disabled={!isSuperAdmin}
                value={ownerUnit}
                onChange={(e) => setOwnerUnit(e.target.value as PrimaryErpModule)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-bold"
              >
                {MODULE_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Core Transaction Type
              </label>
              <input
                disabled={!isSuperAdmin}
                value={coreTransactionType}
                onChange={(e) => setCoreTransactionType(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Rule / Sub-Note
              </label>
              <input
                disabled={!isSuperAdmin}
                value={subNote}
                onChange={(e) => setSubNote(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {/* Editable Step List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                  <th className="px-3 py-2 w-12">Step</th>
                  <th className="px-3 py-2">Step Name / Micro-Flow Operation</th>
                  <th className="px-3 py-2 w-40">Transaction Type</th>
                  <th className="px-3 py-2 w-64">Linked ERP Module &amp; Screen</th>
                  <th className="px-3 py-2 w-28 text-right">Route / Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {steps.map((st, idx) => {
                  const matchedTarget = linkTargets.find(
                    (t) =>
                      t.module === st.linkedModule &&
                      t.subModule === st.linkedSubModule &&
                      t.route === st.linkedRoute
                  );
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2">
                        <input
                          disabled={!isSuperAdmin}
                          value={st.title}
                          onChange={(e) => handleUpdateStep(idx, { title: e.target.value })}
                          className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded font-medium"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          disabled={!isSuperAdmin}
                          value={st.txType}
                          onChange={(e) => handleUpdateStep(idx, { txType: e.target.value })}
                          className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          disabled={!isSuperAdmin}
                          value={matchedTarget?.id || ""}
                          onChange={(e) => handleSelectLinkTarget(idx, e.target.value)}
                          className="w-full px-2 py-1 text-xs bg-white border border-blue-200 rounded font-semibold text-slate-800"
                        >
                          {!matchedTarget && (
                            <option value="">
                              {st.linkedModule.toUpperCase()} ({st.linkedRoute})
                            </option>
                          )}
                          {linkTargets.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => navigate(st.linkedRoute)}
                            className="p-1 rounded text-blue-600 hover:bg-blue-50 cursor-pointer"
                            title={`Test link: ${st.linkedRoute}`}
                          >
                            <ExternalLink size={13} />
                          </button>
                          {isSuperAdmin && (
                            <>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveStep(idx, -1)}
                                className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                title="Move Up"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === steps.length - 1}
                                onClick={() => handleMoveStep(idx, 1)}
                                className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                title="Move Down"
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStep(idx)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Remove Step"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {isSuperAdmin && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyToActiveOrders}
                  onChange={(e) => setApplyToActiveOrders(e.target.checked)}
                />
                <span>
                  Propagate updated steps &amp; module linkups to all active orders immediately (preserves logged records)
                </span>
              </label>

              <button
                type="button"
                onClick={handleSaveBlueprint}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>Save Live Micro-Flow &amp; Module Linkups</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
