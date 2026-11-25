import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  Save,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import type { MasterStageKey, MerchandisingOrder, RoutedStageState } from "../server/merchandisingOrderEngine";
import type {
  MicroStepExecutionState,
  MicroStepStatus,
  TraceabilityMismatchAlert,
} from "../server/unitMicroFlowEngine";

export type HydratedMerchandisingOrder = MerchandisingOrder & {
  traceabilityAlerts?: TraceabilityMismatchAlert[];
};

const MODULE_COLOR: Record<string, string> = {
  core: "bg-blue-50 text-blue-800 border-blue-200",
  textile: "bg-indigo-50 text-indigo-800 border-indigo-200",
  garments: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "print-emb": "bg-violet-50 text-violet-800 border-violet-200",
  wash: "bg-cyan-50 text-cyan-800 border-cyan-200",
  logistics: "bg-rose-50 text-rose-800 border-rose-200",
  shared: "bg-amber-50 text-amber-800 border-amber-200",
};

function stepStatusCls(status: MicroStepStatus): string {
  if (status === "Done") return "bg-emerald-100 text-emerald-950 border-emerald-400 hover:bg-emerald-200";
  if (status === "In Progress") return "bg-blue-100 text-blue-950 border-blue-400 hover:bg-blue-200";
  if (status === "Mismatch") return "bg-rose-100 text-rose-950 border-rose-500 hover:bg-rose-200";
  return "bg-slate-200 text-slate-900 border-slate-400 hover:bg-slate-300";
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function TraceabilityMismatchStrip({
  orderNo,
  alerts,
  onJumpToStage,
}: {
  orderNo: string;
  alerts: TraceabilityMismatchAlert[];
  onJumpToStage: (stageKey: MasterStageKey) => void;
}) {
  const mismatches = alerts.filter((a) => a.severity === "mismatch");
  const warnings = alerts.filter((a) => a.severity === "warning");

  if (mismatches.length === 0 && warnings.length === 0) {
    const okItem = alerts[0];
    return (
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>
            Order <span className="font-mono">{orderNo}</span> — Traceability Chain 100% Balanced (0 Stock / Qty / Cost Mismatches)
          </span>
        </div>
        {okItem && (
          <span className="text-[11px] font-mono text-emerald-700">{okItem.expected} · {okItem.delta}</span>
        )}
      </div>
    );
  }

  return (
    <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
          <ShieldAlert size={15} className="text-rose-600 shrink-0" />
          <span>
            Order <span className="font-mono">{orderNo}</span> — Real-Time Traceability Guard Detected{" "}
            {mismatches.length} Mismatch(es) &amp; {warnings.length} Warning(s)
          </span>
        </div>
        <span className="text-[11px] text-rose-700 font-semibold">
          Click any alert to open its Unit Micro-Flow
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
        {alerts
          .filter((a) => a.severity !== "ok")
          .map((al) => (
            <button
              key={al.id}
              type="button"
              onClick={() => onJumpToStage(al.stageKey)}
              className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                al.severity === "mismatch"
                  ? "bg-white border-rose-300 hover:bg-rose-50"
                  : "bg-white border-amber-300 hover:bg-amber-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-900 truncate flex items-center gap-1.5">
                  <AlertTriangle
                    size={12}
                    className={al.severity === "mismatch" ? "text-rose-600 shrink-0" : "text-amber-600 shrink-0"}
                  />
                  <span className="truncate">{al.title}</span>
                </span>
                <span
                  className={`text-[10px] font-mono font-bold shrink-0 ${
                    al.severity === "mismatch" ? "text-rose-700" : "text-amber-700"
                  }`}
                >
                  {al.delta}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{al.detail}</p>
              <div className="text-[10px] font-mono text-slate-500 mt-1 flex items-center justify-between">
                <span>{al.unitLabel}</span>
                <span>
                  Exp: {al.expected} · Act: {al.actual}
                </span>
              </div>
            </button>
          ))}
      </div>
    </div>
  );
}

interface UnitMicroFlowPanelProps {
  order: HydratedMerchandisingOrder;
  stage: RoutedStageState;
  showFinancials: boolean;
  onOrderUpdated: (updated: HydratedMerchandisingOrder) => void;
}

export default function UnitMicroFlowPanel({
  order,
  stage,
  showFinancials,
  onOrderUpdated,
}: UnitMicroFlowPanelProps) {
  const navigate = useNavigate();
  const { isSuperAdmin, isEditor, canAccessUnit } = useAuth();

  const microSteps: MicroStepExecutionState[] = useMemo(
    () => (Array.isArray(stage.details?.microSteps) ? stage.details.microSteps : []),
    [stage.details?.microSteps]
  );

  const [selectedStepId, setSelectedStepId] = useState<string>("");
  const activeStep = useMemo(
    () => microSteps.find((s) => s.id === selectedStepId) || microSteps[0] || null,
    [microSteps, selectedStepId]
  );

  const [draft, setDraft] = useState<{
    stepId: string;
    status: MicroStepStatus;
    docNo: string;
    qty: number;
    lossQty: number;
    costUsd: number;
    remarks: string;
    syncToLinkedModule: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const currentDraft = useMemo(() => {
    if (!activeStep) return null;
    if (draft && draft.stepId === activeStep.id) return draft;
    return {
      stepId: activeStep.id,
      status: activeStep.status,
      docNo: activeStep.docNo || "",
      qty: activeStep.qty || 0,
      lossQty: activeStep.lossQty || 0,
      costUsd: activeStep.costUsd || 0,
      remarks: activeStep.remarks || "",
      syncToLinkedModule: true,
    };
  }, [activeStep, draft]);

  const canEditStep = (step: MicroStepExecutionState | null): boolean => {
    if (!step || order.status === "Closed") return false;
    if (isSuperAdmin) return true;
    if (!isEditor) return false;
    return canAccessUnit(step.linkedModule) || canAccessUnit(stage.unit) || canAccessUnit("core");
  };

  const doneCount = microSteps.filter((s) => s.status === "Done").length;
  const pct = microSteps.length > 0 ? Math.round((doneCount / microSteps.length) * 100) : 0;

  const handleSaveStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStep || !currentDraft) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/merchandising/orders/${order.id}/stage/${stage.stageKey}/micro-step/${activeStep.id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            status: currentDraft.status,
            docNo: currentDraft.docNo,
            qty: currentDraft.qty,
            lossQty: currentDraft.lossQty,
            costUsd: currentDraft.costUsd,
            remarks: currentDraft.remarks,
            syncToLinkedModule: currentDraft.syncToLinkedModule,
          }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save micro-step");
      }
      const data = await res.json();
      if (data?.order) {
        onOrderUpdated(data.order);
      }
      setDraft(null);
      toast.success(
        `Saved Step ${activeStep.stepNo} (${activeStep.title})${
          data?.syncedRecordId ? ` & synced to ${activeStep.linkedModule.toUpperCase()} module` : ""
        }`
      );
    } catch (err: any) {
      toast.error(err?.message || "Could not update micro-step");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickMarkDone = async (step: MicroStepExecutionState) => {
    if (!canEditStep(step)) {
      toast.error(`Requires write access to ${step.linkedModule.toUpperCase()} or Core module.`);
      return;
    }
    setSaving(true);
    try {
      const nextStatus: MicroStepStatus = step.status === "Done" ? "Pending" : "Done";
      const res = await fetch(
        `/api/merchandising/orders/${order.id}/stage/${stage.stageKey}/micro-step/${step.id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            status: nextStatus,
            syncToLinkedModule: nextStatus === "Done",
          }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Update failed");
      }
      const data = await res.json();
      if (data?.order) onOrderUpdated(data.order);
      setDraft(null);
      toast.success(`Step ${step.stepNo}: ${nextStatus}`);
    } catch (err: any) {
      toast.error(err?.message || "Step update failed");
    } finally {
      setSaving(false);
    }
  };

  if (microSteps.length === 0) return null;

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Micro-Flow Header */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-bold text-slate-900">
              Unit Micro-Flow Chain — {stage.label}
            </h4>
            {stage.details?.coreTransactionType && (
              <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-mono font-bold">
                {stage.details.coreTransactionType}
              </span>
            )}
          </div>
          {stage.details?.subNote && (
            <p className="text-xs text-slate-600 mt-0.5">{stage.details.subNote}</p>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="text-[11px] font-mono font-bold tabular-nums text-slate-800">
              {doneCount} / {microSteps.length} Steps Done ({pct}%)
            </p>
            <div className="w-32 h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
              <div className="h-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Step > Step > Step Flow Strip */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-100/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {microSteps.map((step, idx) => {
            const isSelected = activeStep?.id === step.id;
            return (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStepId(step.id);
                    setDraft(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-400/60 shadow-sm"
                      : stepStatusCls(step.status)
                  }`}
                  title={`Step ${step.stepNo}: ${step.title} (Linked: ${step.linkedModule})`}
                >
                  <span className="font-mono font-extrabold">{step.stepNo}.</span>
                  <span className="max-w-[190px] truncate">{step.title}</span>
                </button>
                {idx < microSteps.length - 1 && (
                  <ArrowRight size={13} className="text-slate-600 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Split Layout: Step Ledger Table + Selected Step Transaction Executor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200">
        {/* Left: Compact Step Table */}
        <div className="xl:col-span-7 overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
              <tr>
                <th className="px-3 py-2 w-10">#</th>
                <th className="px-3 py-2">Micro-Flow Transaction Step</th>
                <th className="px-3 py-2">Tx Type</th>
                <th className="px-3 py-2">Linked Module</th>
                <th className="px-3 py-2">Doc / Qty</th>
                <th className="px-3 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {microSteps.map((st) => {
                const isSelected = activeStep?.id === st.id;
                const modCls = MODULE_COLOR[st.linkedModule] || MODULE_COLOR.core;
                return (
                  <tr
                    key={st.id}
                    onClick={() => {
                      setSelectedStepId(st.id);
                      setDraft(null);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-blue-100 ring-1 ring-inset ring-blue-500"
                        : "bg-white even:bg-slate-50 hover:bg-blue-50/70"
                    }`}
                  >
                    <td className="px-3 py-2 font-mono font-bold">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-[11px] font-extrabold ${
                          isSelected
                            ? "bg-blue-700 text-white"
                            : "bg-slate-200 text-slate-800"
                        }`}
                      >
                        {st.stepNo}
                      </span>
                    </td>
                    <td className={`px-3 py-2 ${isSelected ? "font-extrabold text-blue-950" : "font-semibold text-slate-900"}`}>
                      {st.title}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-700 font-medium whitespace-nowrap">
                      {st.txType}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(st.linkedRoute);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase cursor-pointer hover:opacity-85 ${modCls}`}
                        title={`Open linked screen: ${st.linkedRoute}`}
                      >
                        <Link2 size={10} />
                        <span>{st.linkedModule}</span>
                        <ExternalLink size={9} />
                      </button>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                      {st.docNo || st.qty > 0
                        ? `${st.docNo || "—"} ${st.qty > 0 ? `(${st.qty.toLocaleString()})` : ""}`
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={saving || !canEditStep(st)}
                        onClick={() => handleQuickMarkDone(st)}
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer disabled:opacity-60 ${stepStatusCls(
                          st.status
                        )}`}
                        title="Click to toggle Done/Pending"
                      >
                        {st.status}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Right: Active Step Transaction Form */}
        {activeStep && currentDraft && (
          <form onSubmit={handleSaveStep} className="xl:col-span-5 p-4 bg-slate-50/40 space-y-3">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="min-w-0">
                <span className="text-[10px] font-mono font-bold uppercase text-blue-700">
                  Order {order.orderNo} · Step {activeStep.stepNo} ({activeStep.txType})
                </span>
                <h5 className="text-sm font-bold text-slate-900 mt-0.5">{activeStep.title}</h5>
              </div>
              <button
                type="button"
                onClick={() => navigate(activeStep.linkedRoute)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 text-[11px] font-bold text-blue-700 shrink-0 cursor-pointer"
              >
                <span>Open {activeStep.linkedModule}</span>
                <ExternalLink size={11} />
              </button>
            </div>

            {!canEditStep(activeStep) && order.status !== "Closed" && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                <Lock size={13} className="shrink-0" />
                <span>
                  Read-only: Step is linked to <strong className="uppercase">{activeStep.linkedModule}</strong> module.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Step Status</label>
                <select
                  disabled={!canEditStep(activeStep)}
                  value={currentDraft.status}
                  onChange={(e) =>
                    setDraft({ ...currentDraft, status: e.target.value as MicroStepStatus })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Done">Done (Completed)</option>
                  <option value="Mismatch">Mismatch (Flag Alert)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Voucher / Challan / GRN No
                </label>
                <input
                  disabled={!canEditStep(activeStep)}
                  value={currentDraft.docNo}
                  onChange={(e) => setDraft({ ...currentDraft, docNo: e.target.value })}
                  placeholder={`${activeStep.txType} Ref`}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Transaction Qty ({stage.uom})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  disabled={!canEditStep(activeStep)}
                  value={currentDraft.qty}
                  onChange={(e) =>
                    setDraft({ ...currentDraft, qty: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Loss / Reject ({stage.uom})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  disabled={!canEditStep(activeStep)}
                  value={currentDraft.lossQty}
                  onChange={(e) =>
                    setDraft({ ...currentDraft, lossQty: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                />
              </div>
              {showFinancials && (
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                    Step Transaction Cost (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={!canEditStep(activeStep)}
                    value={currentDraft.costUsd}
                    onChange={(e) =>
                      setDraft({ ...currentDraft, costUsd: Number(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-emerald-200 rounded-lg"
                  />
                </div>
              )}
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  QC / Traceability Remarks
                </label>
                <input
                  disabled={!canEditStep(activeStep)}
                  value={currentDraft.remarks}
                  onChange={(e) => setDraft({ ...currentDraft, remarks: e.target.value })}
                  placeholder="Shade, GSM, Bin location, Subcontract vendor, mismatch note..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {canEditStep(activeStep) && (
              <div className="space-y-2.5 pt-1">
                <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentDraft.syncToLinkedModule}
                    onChange={(e) =>
                      setDraft({ ...currentDraft, syncToLinkedModule: e.target.checked })
                    }
                  />
                  <span>
                    Auto-sync transaction into <strong className="uppercase">{activeStep.linkedModule}</strong> ERP ledger ({activeStep.linkedSubModule})
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Save Step {activeStep.stepNo} &amp; Sync Linked Module</span>
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
