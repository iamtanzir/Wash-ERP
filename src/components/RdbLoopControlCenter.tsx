import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Layers,
  Loader2,
  Lock,
  PackageCheck,
  QrCode,
  RefreshCw,
  RotateCcw,
  Scissors,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import type {
  CuttingFourTabSummary,
  LoopDashboardNode,
  OrderRdbState,
  RdbTransferJob,
  StuckRuleCode,
  TransferLot,
} from "../server/rdbTransferEngine";

interface RdbLoopControlCenterProps {
  orderId: string;
  orderNo: string;
  onMutated?: () => void;
}

type RdbViewFilter =
  | "all"
  | "textile"
  | "textile_to_apparel"
  | "apparel_multi"
  | "subcontract"
  | "reverse"
  | "cutting_4tab";

type CuttingSubTab = "requisition" | "received" | "issued_to_lay" | "balance";

const UNIT_BADGE_STYLE: Record<string, string> = {
  core: "bg-blue-600 text-white",
  textile: "bg-indigo-600 text-white",
  garments: "bg-emerald-600 text-white",
  "print-emb": "bg-violet-600 text-white",
  wash: "bg-cyan-600 text-white",
  logistics: "bg-rose-600 text-white",
};

const UNIT_NODE_RING: Record<string, string> = {
  core: "border-blue-300 bg-blue-50/70",
  textile: "border-indigo-300 bg-indigo-50/70",
  garments: "border-emerald-300 bg-emerald-50/70",
  "print-emb": "border-violet-300 bg-violet-50/70",
  wash: "border-cyan-300 bg-cyan-50/70",
  logistics: "border-rose-300 bg-rose-50/70",
};

const STUCK_RULE_META: Array<{
  code: StuckRuleCode;
  short: string;
  rule: string;
  tone: string;
}> = [
  {
    code: "BLOCKED",
    short: "Blocked",
    rule: "Req > 0, Deliv = 0, TNA ≤ Today",
    tone: "bg-rose-50 text-rose-700 border-rose-300",
  },
  {
    code: "IN_TRANSIT_STUCK",
    short: "In-Transit >24h",
    rule: "Issued > 0, Unreceived > 24h",
    tone: "bg-orange-50 text-orange-700 border-orange-300",
  },
  {
    code: "QUALITY_STUCK",
    short: "Quality Stuck",
    rule: "Reject/Rework % > Threshold",
    tone: "bg-amber-50 text-amber-800 border-amber-300",
  },
  {
    code: "PARTIAL_FLOW_STUCK",
    short: "Partial Stalled",
    rule: "Partial lots stalled > SLA",
    tone: "bg-yellow-50 text-yellow-800 border-yellow-300",
  },
  {
    code: "DOWNSTREAM_IDLE",
    short: "Downstream Idle",
    rule: "Capacity free & Recv = 0",
    tone: "bg-sky-50 text-sky-700 border-sky-300",
  },
  {
    code: "STORE_HOLD",
    short: "Store Hold",
    rule: "Accepted 100%, Not Issued Next",
    tone: "bg-purple-50 text-purple-700 border-purple-300",
  },
  {
    code: "VENDOR_NOT_ACK",
    short: "Vendor Un-Ack",
    rule: "Subcon Sent, No Vendor Ack",
    tone: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-300",
  },
  {
    code: "VENDOR_STUCK",
    short: "Vendor Stuck",
    rule: "Subcon Overdue / Balance Open",
    tone: "bg-red-50 text-red-700 border-red-300",
  },
];

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function statusClass(status: string): string {
  switch (status) {
    case "Closed":
    case "Fully Received":
    case "QC Completed":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Partially Received":
    case "Received - Pending QC":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Stuck":
    case "Rejected-Pending":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "In-Transit":
    case "Vendor Processing":
      return "bg-orange-50 text-orange-700 border-orange-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

function severityChipClass(severity: string): string {
  if (severity === "critical") return "bg-rose-600 text-white";
  if (severity === "high") return "bg-orange-600 text-white";
  if (severity === "medium") return "bg-amber-500 text-slate-950";
  return "bg-sky-600 text-white";
}

export default function RdbLoopControlCenter({
  orderId,
  orderNo,
  onMutated,
}: RdbLoopControlCenterProps) {
  const { user, canEditModule } = useAuth();
  const isSuperAdmin =
    user?.role === "super_admin" ||
    String(user?.username || "").toLowerCase() === "superadmin";
  const currentUsername = String(user?.username || "");

  const [state, setState] = useState<OrderRdbState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [viewFilter, setViewFilter] = useState<RdbViewFilter>("all");
  const [stuckFilter, setStuckFilter] = useState<StuckRuleCode | "ALL">("ALL");
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [cuttingTab, setCuttingTab] = useState<CuttingSubTab>("balance");

  // Upstream Issue Form State
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueForm, setIssueForm] = useState({
    lotNo: "",
    challanNo: "",
    color: "Navy Blue",
    sizeSummary: "S-XL Assorted",
    issuedQty: 0,
    vendorName: "",
  });

  // Inline Lot Action Drawers (Receive / QC / Vendor Ack)
  const [activeLotAction, setActiveLotAction] = useState<{
    lotId: string;
    mode: "receive" | "qc" | "vendor_ack";
  } | null>(null);
  const [receiveDraft, setReceiveDraft] = useState({
    receivedQty: 0,
    scannedQr: "",
    superAdminDualSignoff: false,
  });
  const [qcDraft, setQcDraft] = useState({
    qcAcceptedQty: 0,
    qcRejectedQty: 0,
    reworkQty: 0,
    qcRemarks: "",
  });
  const [vendorAckRef, setVendorAckRef] = useState("");

  // Gate SLA/Flags quick editor
  const [showGateSettings, setShowGateSettings] = useState(false);
  const [gateFlags, setGateFlags] = useState({
    tnaDate: "",
    slaHours: 24,
    rejectThresholdPct: 3,
    requiredQty: 0,
    responsiblePerson: "",
    downstreamCapacityFree: false,
    issuedForwardToNext: false,
  });

  const loadRdbState = useCallback(
    async (silent = false) => {
      if (!orderId) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/rdb/orders/${encodeURIComponent(orderId)}/jobs`, {
          headers: getAuthHeaders(),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load RDB Dependency Loop");
        setState(data as OrderRdbState);
        setSelectedJobId((prev) => {
          if (prev && (data.jobs as RdbTransferJob[]).some((j) => j.id === prev)) return prev;
          const firstStuck = (data.jobs as RdbTransferJob[]).find((j) => j.stuckFlags.length > 0);
          return firstStuck?.id || data.jobs?.[0]?.id || "";
        });
      } catch (err: any) {
        toast.error(err.message || "Could not load RDB Transfer Jobs");
      } finally {
        setLoading(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    loadRdbState();
  }, [loadRdbState]);

  const filteredJobs = useMemo(() => {
    if (!state) return [];
    return state.jobs.filter((j) => {
      if (stuckFilter !== "ALL" && !j.stuckFlags.some((f) => f.code === stuckFilter)) {
        return false;
      }
      switch (viewFilter) {
        case "textile":
          return j.loopGroup === "textile_internal";
        case "textile_to_apparel":
          return j.loopGroup === "textile_to_apparel";
        case "apparel_multi":
          return (
            j.loopGroup === "apparel_internal" ||
            j.loopGroup === "partial_delivery_loop" ||
            j.loopGroup === "finishing_shipment"
          );
        case "subcontract":
          return j.isSubcontract;
        case "reverse":
          return j.isReverseLoop;
        default:
          return true;
      }
    });
  }, [state, viewFilter, stuckFilter]);

  const selectedJob = useMemo(() => {
    if (!state) return null;
    return state.jobs.find((j) => j.id === selectedJobId) || filteredJobs[0] || state.jobs[0] || null;
  }, [state, selectedJobId, filteredJobs]);

  useEffect(() => {
    if (!selectedJob) return;
    setGateFlags({
      tnaDate: selectedJob.tnaDate,
      slaHours: selectedJob.slaHours,
      rejectThresholdPct: selectedJob.rejectThresholdPct,
      requiredQty: selectedJob.requiredQty,
      responsiblePerson: selectedJob.responsiblePerson,
      downstreamCapacityFree: selectedJob.downstreamCapacityFree,
      issuedForwardToNext: selectedJob.issuedForwardToNext,
    });
    const nextLotNum = (selectedJob.lots?.length || 0) + 1;
    setIssueForm({
      lotNo: `LOT-${String(nextLotNum).padStart(2, "0")}-${selectedJob.code.slice(0, 4).toUpperCase()}`,
      challanNo: `${selectedJob.code.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      color: "Navy Blue",
      sizeSummary: selectedJob.uom === "Kg" ? "10 Rolls" : "S-XL Assorted",
      issuedQty: selectedJob.balanceQty > 0 ? Math.min(selectedJob.balanceQty, Math.max(50, Math.round(selectedJob.balanceQty / 2))) : 100,
      vendorName: selectedJob.isSubcontract ? "Apex Subcontract Works" : "",
    });
    setActiveLotAction(null);
  }, [selectedJob?.id]);

  const canIssueSelected = selectedJob
    ? isSuperAdmin || canEditModule(selectedJob.fromUnit) || canEditModule("core")
    : false;
  const canReceiveSelected = selectedJob
    ? isSuperAdmin || canEditModule(selectedJob.toUnit) || canEditModule("core")
    : false;

  const handleIssueLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/rdb/orders/${encodeURIComponent(orderId)}/jobs/${encodeURIComponent(selectedJob.id)}/issue`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(issueForm),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to issue transfer lot");
      setState(data as OrderRdbState);
      setShowIssueForm(false);
      toast.success(`Lot ${issueForm.lotNo} dispatched to In-Transit Bin with QR code.`);
      onMutated?.();
    } catch (err: any) {
      toast.error(err.message || "Issue failed");
    } finally {
      setBusy(false);
    }
  };

  const handleVendorAck = async (lot: TransferLot) => {
    if (!selectedJob) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/rdb/orders/${encodeURIComponent(orderId)}/jobs/${encodeURIComponent(selectedJob.id)}/lots/${encodeURIComponent(lot.lotId)}/vendor-ack`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ vendorBillRef: vendorAckRef }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Vendor acknowledge failed");
      setState(data as OrderRdbState);
      setActiveLotAction(null);
      toast.success(`Vendor acknowledgement recorded for ${lot.lotNo}.`);
      onMutated?.();
    } catch (err: any) {
      toast.error(err.message || "Failed to acknowledge");
    } finally {
      setBusy(false);
    }
  };

  const handleReceiveLot = async (lot: TransferLot) => {
    if (!selectedJob) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/rdb/orders/${encodeURIComponent(orderId)}/jobs/${encodeURIComponent(selectedJob.id)}/lots/${encodeURIComponent(lot.lotId)}/receive`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(receiveDraft),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Receive confirmation blocked");
      setState(data as OrderRdbState);
      setActiveLotAction(null);
      toast.success(`Receive confirmed for ${lot.lotNo} — cleared from In-Transit Bin.`);
      onMutated?.();
    } catch (err: any) {
      toast.error(err.message || "Receive failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordQc = async (lot: TransferLot) => {
    if (!selectedJob) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/rdb/orders/${encodeURIComponent(orderId)}/jobs/${encodeURIComponent(selectedJob.id)}/lots/${encodeURIComponent(lot.lotId)}/qc`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(qcDraft),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "QC entry failed");
      setState(data as OrderRdbState);
      setActiveLotAction(null);
      toast.success(`QC updated for ${lot.lotNo} — RDB Balance recalculated.`);
      onMutated?.();
    } catch (err: any) {
      toast.error(err.message || "QC update failed");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGateFlags = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/rdb/orders/${encodeURIComponent(orderId)}/jobs/${encodeURIComponent(selectedJob.id)}/flags`,
        {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify(gateFlags),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update gate settings");
      setState(data as OrderRdbState);
      setShowGateSettings(false);
      toast.success(`Transfer Gate ${selectedJob.handoffNo} SLA & Waiting flags updated.`);
      onMutated?.();
    } catch (err: any) {
      toast.error(err.message || "Failed to save gate settings");
    } finally {
      setBusy(false);
    }
  };

  const jumpToLoopNode = (node: LoopDashboardNode) => {
    if (!state) return;
    const match = state.jobs.find((j) => j.code === node.primaryJobCode);
    if (match) {
      setViewFilter("all");
      setStuckFilter("ALL");
      setSelectedJobId(match.id);
    }
  };

  if (loading && !state) {
    return (
      <div className="border border-slate-200 rounded-xl p-8 bg-slate-50 flex items-center justify-center gap-2 text-xs font-semibold text-slate-600">
        <Loader2 size={16} className="animate-spin text-blue-600" />
        Loading 15-Gate RDB Dependency Loop &amp; Stuck Point Engine for {orderNo}...
      </div>
    );
  }

  if (!state) return null;

  const totalStuckJobs = state.jobs.filter((j) => j.stuckFlags.length > 0).length;
  const totalInTransitJobs = state.jobs.filter((j) => j.inTransitQty > 0).length;
  const totalSubconOutstanding = state.jobs
    .filter((j) => j.isSubcontract)
    .reduce((s, j) => s + j.vendorOutstandingQty, 0);

  return (
    <div className="space-y-4">
      {/* 1. ORDER-WISE HORIZONTAL LIVE LOOP DASHBOARD */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-sky-500 text-slate-950 font-mono text-[11px] font-extrabold">
              LIVE RDB LOOP
            </span>
            <h4 className="text-sm font-bold">
              Order {state.orderNo} — {state.buyer} ({state.styleNo}) ·{" "}
              <span className="font-mono tabular-nums">{state.orderQty.toLocaleString()} Pcs</span>
            </h4>
            <span className="text-xs font-mono text-emerald-300 font-bold">
              Overall {state.overallCompletionPct}% Complete
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {state.bottleneckNode && (
              <button
                type="button"
                onClick={() => jumpToLoopNode(state.bottleneckNode!)}
                className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle size={12} />
                <span>
                  Bottleneck: {state.bottleneckNode.shortLabel} ({state.bottleneckNode.completionPct}% ·{" "}
                  {state.bottleneckNode.waitingText || "Delayed"})
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => loadRdbState(true)}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
              Sync Loop
            </button>
          </div>
        </div>

        {/* Horizontal 12-Node Dependency Flow */}
        <div className="p-3 overflow-x-auto bg-slate-50/70">
          <div className="flex items-stretch gap-1.5 min-w-[980px]">
            {state.loopNodes.map((node, idx) => {
              const isSelectedNode = selectedJob?.code === node.primaryJobCode;
              const isBottleneck = state.bottleneckNode?.id === node.id;
              const nodeTone =
                node.stuckSeverity === "critical"
                  ? "border-rose-400 bg-rose-50/90"
                  : node.stuckSeverity === "high"
                    ? "border-orange-400 bg-orange-50/90"
                    : node.stuckSeverity === "medium"
                      ? "border-amber-400 bg-amber-50/80"
                      : UNIT_NODE_RING[node.unit] || "border-slate-200 bg-white";
              return (
                <React.Fragment key={node.id}>
                  <button
                    type="button"
                    onClick={() => jumpToLoopNode(node)}
                    className={`flex-1 min-w-[74px] text-left rounded-lg border p-2 transition-all cursor-pointer flex flex-col justify-between gap-1 ${nodeTone} ${
                      isSelectedNode ? "ring-2 ring-slate-900 border-slate-900" : "hover:border-slate-400"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-extrabold text-slate-900 truncate">
                        {node.shortLabel}
                      </span>
                      {isBottleneck && (
                        <AlertTriangle size={11} className="text-rose-600 shrink-0" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums font-bold">
                        <span
                          className={
                            node.completionPct >= 100
                              ? "text-emerald-700"
                              : node.stuckSeverity
                                ? "text-rose-700"
                                : "text-slate-700"
                          }
                        >
                          {node.completionPct}%
                        </span>
                        {node.inTransitQty > 0 && (
                          <span className="text-[10px] text-orange-700" title="In-Transit Bin">
                            T:{node.inTransitQty}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            node.completionPct >= 100
                              ? "bg-emerald-600"
                              : node.stuckSeverity === "critical"
                                ? "bg-rose-600"
                                : node.stuckSeverity === "high"
                                  ? "bg-orange-500"
                                  : "bg-blue-600"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, node.completionPct))}%` }}
                        />
                      </div>
                    </div>
                    <p
                      className={`text-[9px] font-bold truncate ${
                        node.waitingText ? "text-rose-700" : "text-slate-500"
                      }`}
                      title={node.waitingText || `Bal: ${node.balanceQty} ${node.uom}`}
                    >
                      {node.waitingText || (node.balanceQty <= 0 ? "Cleared" : `Bal ${node.balanceQty}`)}
                    </p>
                  </button>
                  {idx < state.loopNodes.length - 1 && (
                    <div className="flex items-center text-slate-400 shrink-0">
                      <ChevronRight size={13} />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white text-xs">
          <div className="px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Active RDB Gates</span>
            <span className="font-mono tabular-nums font-extrabold text-slate-900">
              {state.jobs.length} Gates
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Stuck / Alert Gates</span>
            <span
              className={`font-mono tabular-nums font-extrabold ${
                totalStuckJobs > 0 ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              {totalStuckJobs} Flagged
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Open In-Transit Bins</span>
            <span
              className={`font-mono tabular-nums font-extrabold ${
                totalInTransitJobs > 0 ? "text-orange-600" : "text-slate-800"
              }`}
            >
              {totalInTransitJobs} Bin(s)
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Subcon Vendor Balance</span>
            <span className="font-mono tabular-nums font-extrabold text-violet-700">
              {totalSubconOutstanding.toLocaleString()} Pcs
            </span>
          </div>
        </div>
      </div>

      {/* 2. 6-RULE STUCK POINT DETECTION RADAR BAR */}
      <div className="border border-slate-200 rounded-xl bg-white p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <ShieldAlert size={14} className="text-rose-600" />
            <span>Stuck Point Radar</span>
          </div>
          {stuckFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setStuckFilter("ALL")}
              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              Clear Filter
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
          {STUCK_RULE_META.map((rule) => {
            const count = state.stuckSummary[rule.code] || 0;
            const active = stuckFilter === rule.code;
            return (
              <button
                key={rule.code}
                type="button"
                onClick={() => setStuckFilter(active ? "ALL" : rule.code)}
                title={rule.rule}
                className={`text-left px-2.5 py-2 rounded-lg border transition-all cursor-pointer ${
                  active
                    ? "ring-2 ring-slate-900 border-slate-900 bg-slate-900 text-white"
                    : count > 0
                      ? rule.tone
                      : "bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold truncate">{rule.short}</span>
                  <span className="font-mono tabular-nums text-xs font-extrabold">{count}</span>
                </div>
                <p
                  className={`text-[9px] truncate mt-0.5 ${
                    active ? "text-slate-300" : "opacity-80"
                  }`}
                >
                  {rule.rule}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. LOOP GROUP & CUTTING 4-TAB SWITCHER */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          {(
            [
              { id: "all", label: `All 15 RDB Gates (${state.jobs.length})` },
              { id: "textile", label: "Textile Loop" },
              { id: "textile_to_apparel", label: "Textile → Apparel" },
              { id: "apparel_multi", label: "Apparel & Multi-Lot" },
              { id: "subcontract", label: "Subcontract Ledger (3)" },
              { id: "reverse", label: "Reverse Return Loop" },
              { id: "cutting_4tab", label: "Cutting 4-Tab Fabric View" },
            ] as Array<{ id: RdbViewFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                viewFilter === tab.id
                  ? tab.id === "cutting_4tab"
                    ? "bg-emerald-600 text-white"
                    : tab.id === "subcontract"
                      ? "bg-violet-600 text-white"
                      : "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* CUTTING UNIT 4-TAB FABRIC CONTROL VIEW */}
      {viewFilter === "cutting_4tab" ? (
        <CuttingFourTabPanel
          summary={state.cuttingTabs}
          activeTab={cuttingTab}
          onTabChange={setCuttingTab}
          onJumpToFabricGate={() => {
            const gate = state.jobs.find((j) => j.code === "FABRIC_TO_CUTTING");
            if (gate) {
              setViewFilter("all");
              setSelectedJobId(gate.id);
            }
          }}
        />
      ) : (
        <>
          {/* 4. MASTER 15-GATE RDB TABLE */}
          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Layers size={14} className="text-indigo-600" />
                <span>RDB Handoff Gates</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {filteredJobs.length} / {state.jobs.length} gates
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-[10px] uppercase tracking-wider text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">From → To Unit &amp; Doc</th>
                    <th className="py-2.5 px-2.5 text-right">1. Req</th>
                    <th className="py-2.5 px-2.5 text-right">2. Issued</th>
                    <th className="py-2.5 px-2.5 text-right">3. In-Transit</th>
                    <th className="py-2.5 px-2.5 text-right">4. Recv</th>
                    <th className="py-2.5 px-2.5 text-right">5. QC Acc</th>
                    <th className="py-2.5 px-2.5 text-right">6. Rej/Rew</th>
                    <th className="py-2.5 px-2.5 text-right">7. Balance</th>
                    <th className="py-2.5 px-3">TNA / Time</th>
                    <th className="py-2.5 px-3">Status &amp; Stuck Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredJobs.map((job) => {
                    const isSelected = selectedJob?.id === job.id;
                    return (
                      <tr
                        key={job.id}
                        onClick={() => setSelectedJobId(job.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-blue-50/80"
                            : job.stuckFlags.length > 0
                              ? "bg-rose-50/25 hover:bg-rose-50/50"
                              : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-500">
                          {String(job.handoffNo).padStart(2, "0")}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                UNIT_BADGE_STYLE[job.fromUnit] || "bg-slate-700 text-white"
                              }`}
                            >
                              {job.fromLabel}
                            </span>
                            <ArrowRight size={11} className="text-slate-400 shrink-0" />
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                UNIT_BADGE_STYLE[job.toUnit] || "bg-slate-700 text-white"
                              }`}
                            >
                              {job.toLabel}
                            </span>
                            {job.isSubcontract && (
                              <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[9px] font-bold">
                                SUBCON
                              </span>
                            )}
                            {job.isReverseLoop && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                                REVERSE
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {job.transferDocType} · {job.balanceType} · {job.lots.length} lot(s)
                          </p>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {job.requiredQty.toLocaleString()} <span className="text-[10px] text-slate-400">{job.uom}</span>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                          {job.issuedQty.toLocaleString()}
                        </td>
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-bold ${
                            job.inTransitQty > 0 ? "text-orange-600" : "text-slate-400"
                          }`}
                        >
                          {job.inTransitQty.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-blue-700 font-semibold">
                          {job.receivedQty.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-emerald-700 font-bold">
                          {job.qcAcceptedQty.toLocaleString()}
                        </td>
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-bold ${
                            job.qcRejectedReworkQty > 0 ? "text-amber-700" : "text-slate-400"
                          }`}
                        >
                          {job.qcRejectedReworkQty.toLocaleString()}
                          {job.rejectPct > 0 && (
                            <span className="block text-[9px] font-semibold">({job.rejectPct}%)</span>
                          )}
                        </td>
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-extrabold ${
                            job.balanceQty > 0 ? "text-rose-700" : "text-emerald-700"
                          }`}
                        >
                          {job.balanceQty.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[10px]">
                          <div className="font-bold text-slate-700">{job.tnaDate}</div>
                          <div
                            className={
                              job.daysToTna < 0
                                ? "text-rose-600 font-bold"
                                : job.daysToTna <= 2
                                  ? "text-amber-600 font-bold"
                                  : "text-slate-500"
                            }
                          >
                            {job.daysToTna < 0
                              ? `${Math.abs(job.daysToTna)}d overdue`
                              : `${job.daysToTna}d left`}
                            {job.agingHours > 0 ? ` · ${job.agingHours}h age` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusClass(
                                job.statusFlag
                              )}`}
                            >
                              {job.statusFlag}
                            </span>
                            {job.stuckFlags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {job.stuckFlags.map((flag) => (
                                  <span
                                    key={flag.code}
                                    title={flag.detail}
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${severityChipClass(
                                      flag.severity
                                    )}`}
                                  >
                                    {flag.code}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredJobs.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-xs text-slate-500">
                        No Transfer Gates match the active filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. SELECTED TRANSFER JOB MULTI-LOT WORKBENCH */}
          {selectedJob && (
            <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
              {/* Header */}
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                      Gate #{String(selectedJob.handoffNo).padStart(2, "0")}
                    </span>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      {selectedJob.fromLabel} → {selectedJob.toLabel}
                    </h4>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusClass(
                        selectedJob.statusFlag
                      )}`}
                    >
                      {selectedJob.statusFlag}
                    </span>
                    {selectedJob.isSubcontract && (
                      <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-bold flex items-center gap-1">
                        <Building2 size={11} /> Subcontract Vendor Loop
                      </span>
                    )}
                    {selectedJob.isReverseLoop && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center gap-1">
                        <RotateCcw size={11} /> Reverse Return Loop
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Doc: <strong>{selectedJob.transferDocType}</strong> · Trigger: {selectedJob.tnaTrigger} · Owner:{" "}
                    <strong>{selectedJob.responsiblePerson}</strong> · Waiting Flag:{" "}
                    <span className="text-rose-700 font-semibold">{selectedJob.waitingFlagLabel}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowGateSettings((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sliders size={13} />
                    Gate SLA / Flags
                  </button>
                  <button
                    type="button"
                    disabled={!canIssueSelected}
                    onClick={() => setShowIssueForm((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send size={13} />
                    {selectedJob.isSubcontract ? "Issue Subcontract Lot" : "Issue New Lot → In-Transit"}
                  </button>
                </div>
              </div>

              {/* Active Stuck Alerts for Selected Gate */}
              {selectedJob.stuckFlags.length > 0 && (
                <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 space-y-1">
                  {selectedJob.stuckFlags.map((flag) => (
                    <div key={flag.code} className="flex items-start gap-2 text-xs text-rose-900">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${severityChipClass(
                          flag.severity
                        )}`}
                      >
                        {flag.label}
                      </span>
                      <span>{flag.detail}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* 3-Way Balance + 7 RDB Numbers Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50/40">
                {[
                  { label: "1. Required", val: `${selectedJob.requiredQty.toLocaleString()} ${selectedJob.uom}`, tone: "text-slate-900" },
                  { label: "2. Issued/Deliv", val: `${selectedJob.issuedQty.toLocaleString()}`, tone: "text-slate-800" },
                  { label: "3. In-Transit Bin", val: `${selectedJob.inTransitQty.toLocaleString()}`, tone: selectedJob.inTransitQty > 0 ? "text-orange-600" : "text-slate-500" },
                  { label: "4. Received", val: `${selectedJob.receivedQty.toLocaleString()}`, tone: "text-blue-700" },
                  { label: "5. QC Accepted", val: `${selectedJob.qcAcceptedQty.toLocaleString()}`, tone: "text-emerald-700" },
                  { label: "6. Quality Bal (Rej)", val: `${selectedJob.qcRejectedReworkQty} (${selectedJob.rejectPct}%)`, tone: selectedJob.rejectPct > selectedJob.rejectThresholdPct ? "text-rose-600" : "text-amber-700" },
                  { label: "7. Qty Balance", val: `${selectedJob.balanceQty.toLocaleString()} ${selectedJob.uom}`, tone: selectedJob.balanceQty > 0 ? "text-rose-700" : "text-emerald-700" },
                  {
                    label: selectedJob.isSubcontract ? "Vendor Balance" : "Time Bal (TNA)",
                    val: selectedJob.isSubcontract
                      ? `${selectedJob.vendorOutstandingQty.toLocaleString()} ${selectedJob.uom}`
                      : `${selectedJob.tnaDate} (${selectedJob.daysToTna >= 0 ? `+${selectedJob.daysToTna}d` : `${selectedJob.daysToTna}d`})`,
                    tone: selectedJob.daysToTna < 0 ? "text-rose-700" : "text-slate-800",
                  },
                ].map((m) => (
                  <div key={m.label} className="px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase text-slate-500">{m.label}</p>
                    <p className={`text-xs font-mono tabular-nums font-extrabold mt-0.5 ${m.tone}`}>
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>

              {/* Gate SLA / TNA / Downstream Idle / Store Hold Settings Form */}
              {showGateSettings && (
                <form
                  onSubmit={handleSaveGateFlags}
                  className="p-4 bg-slate-50 border-b border-slate-200 space-y-3"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Required Qty ({selectedJob.uom})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={gateFlags.requiredQty}
                        onChange={(e) =>
                          setGateFlags({ ...gateFlags, requiredQty: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Mandatory TNA Date
                      </label>
                      <input
                        type="date"
                        value={gateFlags.tnaDate}
                        onChange={(e) => setGateFlags({ ...gateFlags, tnaDate: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        SLA Escalation (Hours)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={gateFlags.slaHours}
                        onChange={(e) =>
                          setGateFlags({ ...gateFlags, slaHours: Number(e.target.value) || 24 })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Reject Threshold (%)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0.5}
                        value={gateFlags.rejectThresholdPct}
                        onChange={(e) =>
                          setGateFlags({
                            ...gateFlags,
                            rejectThresholdPct: Number(e.target.value) || 3,
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Responsible Owner
                      </label>
                      <input
                        type="text"
                        value={gateFlags.responsiblePerson}
                        onChange={(e) =>
                          setGateFlags({ ...gateFlags, responsiblePerson: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                    <div className="flex items-center gap-4 flex-wrap text-xs">
                      <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={gateFlags.downstreamCapacityFree}
                          onChange={(e) =>
                            setGateFlags({
                              ...gateFlags,
                              downstreamCapacityFree: e.target.checked,
                            })
                          }
                        />
                        Downstream Capacity Free (triggers DOWNSTREAM_IDLE if Recv = 0)
                      </label>
                      <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={gateFlags.issuedForwardToNext}
                          onChange={(e) =>
                            setGateFlags({ ...gateFlags, issuedForwardToNext: e.target.checked })
                          }
                        />
                        Issued Forward to Next Unit (clears STORE_HOLD)
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowGateSettings(false)}
                        className="px-3 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-bold cursor-pointer"
                      >
                        Save Gate Settings
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Upstream Issue New Partial Lot Form */}
              {showIssueForm && (
                <form
                  onSubmit={handleIssueLot}
                  className="p-4 bg-blue-50/60 border-b border-blue-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-extrabold text-blue-900 flex items-center gap-1.5">
                      <Truck size={14} />
                      Upstream Dispatch — Issue Partial/Full Lot into In-Transit Bin ({selectedJob.fromLabel} →{" "}
                      {selectedJob.toLabel})
                    </h5>
                    <span className="text-[10px] font-mono text-blue-700">
                      Auto-generates Barcode/QR · Requires separate downstream Receive
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Lot / Bundle / Roll No *
                      </label>
                      <input
                        type="text"
                        required
                        value={issueForm.lotNo}
                        onChange={(e) => setIssueForm({ ...issueForm, lotNo: e.target.value })}
                        placeholder="LOT-01"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Challan / Voucher No
                      </label>
                      <input
                        type="text"
                        value={issueForm.challanNo}
                        onChange={(e) => setIssueForm({ ...issueForm, challanNo: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Color
                      </label>
                      <input
                        type="text"
                        value={issueForm.color}
                        onChange={(e) => setIssueForm({ ...issueForm, color: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Size / Roll / Kit Summary
                      </label>
                      <input
                        type="text"
                        value={issueForm.sizeSummary}
                        onChange={(e) => setIssueForm({ ...issueForm, sizeSummary: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                        Issue Qty ({selectedJob.uom}) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        step="any"
                        value={issueForm.issuedQty}
                        onChange={(e) =>
                          setIssueForm({ ...issueForm, issuedQty: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    {selectedJob.isSubcontract && (
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                          Subcontract Vendor
                        </label>
                        <input
                          type="text"
                          value={issueForm.vendorName}
                          onChange={(e) =>
                            setIssueForm({ ...issueForm, vendorName: e.target.value })
                          }
                          placeholder="Vendor Name"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowIssueForm(false)}
                      className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {busy && <Loader2 size={12} className="animate-spin" />}
                      Dispatch to In-Transit Bin
                    </button>
                  </div>
                </form>
              )}

              {/* Multi-Lot Cumulative Ledger */}
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <PackageCheck size={14} className="text-emerald-600" />
                    <span>Transfer Lots</span>
                  </h5>
                  <span className="text-[11px] font-mono text-slate-500">
                    Cumulative Issued: {selectedJob.issuedQty.toLocaleString()} / Required:{" "}
                    {selectedJob.requiredQty.toLocaleString()} {selectedJob.uom}
                  </span>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Lot No &amp; QR Tag</th>
                        <th className="py-2 px-3">Challan / Color</th>
                        <th className="py-2 px-2.5 text-right">Issued (By)</th>
                        <th className="py-2 px-2.5 text-right">In-Transit</th>
                        <th className="py-2 px-2.5 text-right">Received (By)</th>
                        <th className="py-2 px-2.5 text-right">QC Acc / Rej / Rew</th>
                        <th className="py-2 px-3">Lot Status</th>
                        <th className="py-2 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedJob.lots.map((lot) => {
                        const lotInTransit = Math.max(0, lot.issuedQty - lot.receivedQty);
                        const sameUserAsIssuer =
                          lot.issuedBy.trim().toLowerCase() === currentUsername.trim().toLowerCase();
                        const isActionOpen = activeLotAction?.lotId === lot.lotId;
                        return (
                          <React.Fragment key={lot.lotId}>
                            <tr className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3">
                                <div className="font-mono font-bold text-slate-900">{lot.lotNo}</div>
                                <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                                  <QrCode size={10} />
                                  <span>{lot.barcodeQr}</span>
                                  {lot.qrScanned && (
                                    <span className="text-emerald-600 font-bold">✓ QR</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-mono text-[11px] font-semibold text-slate-700">
                                  {lot.challanNo}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {lot.color} · {lot.sizeSummary}
                                  {lot.vendorName ? ` · Vendor: ${lot.vendorName}` : ""}
                                </div>
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono tabular-nums">
                                <div className="font-bold text-slate-900">
                                  {lot.issuedQty.toLocaleString()}
                                </div>
                                <div className="text-[10px] text-slate-500">{lot.issuedBy}</div>
                              </td>
                              <td
                                className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-bold ${
                                  lotInTransit > 0 ? "text-orange-600" : "text-slate-400"
                                }`}
                              >
                                {lotInTransit.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono tabular-nums">
                                <div className="font-bold text-blue-700">
                                  {lot.receivedQty.toLocaleString()}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {lot.receivedBy || "Pending"}
                                </div>
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono tabular-nums">
                                <span className="font-bold text-emerald-700">{lot.qcAcceptedQty}</span>
                                {" / "}
                                <span className="text-rose-600 font-semibold">{lot.qcRejectedQty}</span>
                                {" / "}
                                <span className="text-amber-700 font-semibold">{lot.reworkQty}</span>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusClass(
                                    lot.status
                                  )}`}
                                >
                                  {lot.status}
                                </span>
                                {selectedJob.isSubcontract && !lot.vendorAckAt && (
                                  <div className="text-[10px] text-fuchsia-700 font-bold mt-0.5">
                                    Vendor Not Ack
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                  {selectedJob.isSubcontract && !lot.vendorAckAt && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setVendorAckRef(lot.vendorBillRef || "");
                                        setActiveLotAction({ lotId: lot.lotId, mode: "vendor_ack" });
                                      }}
                                      className="px-2 py-1 rounded bg-violet-600 hover:bg-violet-700 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Vendor Ack
                                    </button>
                                  )}
                                  {lotInTransit > 0 && (
                                    <button
                                      type="button"
                                      disabled={!canReceiveSelected}
                                      onClick={() => {
                                        setReceiveDraft({
                                          receivedQty: lot.issuedQty,
                                          scannedQr: lot.barcodeQr,
                                          superAdminDualSignoff: false,
                                        });
                                        setActiveLotAction({ lotId: lot.lotId, mode: "receive" });
                                      }}
                                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Receive + QR
                                    </button>
                                  )}
                                  {lot.receivedQty > 0 && (
                                    <button
                                      type="button"
                                      disabled={!canReceiveSelected}
                                      onClick={() => {
                                        setQcDraft({
                                          qcAcceptedQty: lot.qcAcceptedQty || lot.receivedQty,
                                          qcRejectedQty: lot.qcRejectedQty || 0,
                                          reworkQty: lot.reworkQty || 0,
                                          qcRemarks: lot.qcRemarks || "",
                                        });
                                        setActiveLotAction({ lotId: lot.lotId, mode: "qc" });
                                      }}
                                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 disabled:opacity-45 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      QC Entry
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {/* Inline Lot Action Drawer */}
                            {isActionOpen && activeLotAction?.mode === "vendor_ack" && (
                              <tr className="bg-violet-50/70">
                                <td colSpan={8} className="p-3">
                                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-between">
                                    <div className="flex items-center gap-2 flex-1">
                                      <span className="text-xs font-bold text-violet-900">
                                        Subcontract Vendor Acknowledgement ({lot.lotNo}):
                                      </span>
                                      <input
                                        type="text"
                                        value={vendorAckRef}
                                        onChange={(e) => setVendorAckRef(e.target.value)}
                                        placeholder="Vendor Challan / Bill Ref"
                                        className="px-2.5 py-1 text-xs font-mono bg-white border border-violet-300 rounded-md w-56"
                                      />
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setActiveLotAction(null)}
                                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleVendorAck(lot)}
                                        className="px-3 py-1 rounded bg-violet-600 text-white text-xs font-bold cursor-pointer"
                                      >
                                        Confirm Vendor Receipt
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}

                            {isActionOpen && activeLotAction?.mode === "receive" && (
                              <tr className="bg-emerald-50/70">
                                <td colSpan={8} className="p-3 space-y-2.5">
                                  <div className="flex items-center justify-between flex-wrap gap-2">
                                    <span className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                                      <QrCode size={14} />
                                      Downstream Receive Confirmation — {lot.lotNo} (Issued: {lot.issuedQty}{" "}
                                      {selectedJob.uom} by {lot.issuedBy})
                                    </span>
                                    <span className="text-[11px] font-mono text-emerald-800">
                                      Expected QR: {lot.barcodeQr}
                                    </span>
                                  </div>

                                  {sameUserAsIssuer && (
                                    <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center justify-between gap-2 flex-wrap">
                                      <div className="flex items-center gap-1.5">
                                        <Lock size={13} className="shrink-0" />
                                        <span>
                                          <strong>Segregation of Duties (SoD):</strong> You ({currentUsername}) issued this lot. Normally a different downstream receiver must confirm receipt.
                                        </span>
                                      </div>
                                      {isSuperAdmin && (
                                        <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={receiveDraft.superAdminDualSignoff}
                                            onChange={(e) =>
                                              setReceiveDraft({
                                                ...receiveDraft,
                                                superAdminDualSignoff: e.target.checked,
                                              })
                                            }
                                          />
                                          Super Admin Audited Dual-Signoff Override
                                        </label>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-end gap-3">
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                        Received Qty ({selectedJob.uom})
                                      </label>
                                      <input
                                        type="number"
                                        step="any"
                                        min={0}
                                        value={receiveDraft.receivedQty}
                                        onChange={(e) =>
                                          setReceiveDraft({
                                            ...receiveDraft,
                                            receivedQty: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md w-36"
                                      />
                                    </div>
                                    <div className="flex-1 min-w-[220px]">
                                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                        Scan / Paste Barcode QR (Auto-verifies lot)
                                      </label>
                                      <input
                                        type="text"
                                        value={receiveDraft.scannedQr}
                                        onChange={(e) =>
                                          setReceiveDraft({ ...receiveDraft, scannedQr: e.target.value })
                                        }
                                        placeholder={lot.barcodeQr}
                                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                      />
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setActiveLotAction(null)}
                                        className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy || (sameUserAsIssuer && !receiveDraft.superAdminDualSignoff)}
                                        onClick={() => handleReceiveLot(lot)}
                                        className="px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                                      >
                                        Confirm Receive &amp; Clear In-Transit
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}

                            {isActionOpen && activeLotAction?.mode === "qc" && (
                              <tr className="bg-slate-100/90">
                                <td colSpan={8} className="p-3 space-y-2">
                                  <div className="text-xs font-extrabold text-slate-900">
                                    Quality Balance Entry — {lot.lotNo} (Received: {lot.receivedQty}{" "}
                                    {selectedJob.uom})
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                        QC Accepted
                                      </label>
                                      <input
                                        type="number"
                                        step="any"
                                        min={0}
                                        value={qcDraft.qcAcceptedQty}
                                        onChange={(e) =>
                                          setQcDraft({
                                            ...qcDraft,
                                            qcAcceptedQty: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                        QC Rejected
                                      </label>
                                      <input
                                        type="number"
                                        step="any"
                                        min={0}
                                        value={qcDraft.qcRejectedQty}
                                        onChange={(e) =>
                                          setQcDraft({
                                            ...qcDraft,
                                            qcRejectedQty: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                        Rework Qty
                                      </label>
                                      <input
                                        type="number"
                                        step="any"
                                        min={0}
                                        value={qcDraft.reworkQty}
                                        onChange={(e) =>
                                          setQcDraft({
                                            ...qcDraft,
                                            reworkQty: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                        QC Remarks
                                      </label>
                                      <input
                                        type="text"
                                        value={qcDraft.qcRemarks}
                                        onChange={(e) =>
                                          setQcDraft({ ...qcDraft, qcRemarks: e.target.value })
                                        }
                                        placeholder="Shade / GSM / Defect notes"
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                      />
                                    </div>
                                    <div className="flex items-center gap-2 justify-end">
                                      <button
                                        type="button"
                                        onClick={() => setActiveLotAction(null)}
                                        className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleRecordQc(lot)}
                                        className="px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-bold cursor-pointer"
                                      >
                                        Save QC
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                      {selectedJob.lots.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-xs text-slate-500">
                            No lots issued for Gate #{selectedJob.handoffNo} yet. Click{" "}
                            <strong>Issue New Lot → In-Transit</strong> to start this handoff.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 6. 10-POINT 100% MISMATCH-PROOF ERP CONFIGURATION CHECKLIST */}
      <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>RDB Controls</span>
          </h5>
          <span className="text-[11px] font-mono text-emerald-700 font-bold">
            10 / 10 Active
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {state.checklistStatus.map((item, idx) => (
            <div
              key={item.id}
              className="px-2.5 py-2 rounded-lg border border-emerald-200 bg-emerald-50/50 flex items-start gap-2"
            >
              <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-800 leading-snug">
                  {idx + 1}. {item.label}
                </p>
                <p className="text-[10px] font-mono text-emerald-700 mt-0.5">{item.metric}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CuttingFourTabPanel({
  summary,
  activeTab,
  onTabChange,
  onJumpToFabricGate,
}: {
  summary: CuttingFourTabSummary;
  activeTab: CuttingSubTab;
  onTabChange: (t: CuttingSubTab) => void;
  onJumpToFabricGate: () => void;
}) {
  return (
    <div className="border border-emerald-200 rounded-xl bg-white overflow-hidden">
      <div className="px-4 py-3 bg-emerald-700 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scissors size={15} />
          <h4 className="text-sm font-bold">Cutting Fabric Gate</h4>
        </div>
        <button
          type="button"
          onClick={onJumpToFabricGate}
          className="px-3 py-1.5 rounded-md bg-white text-emerald-800 text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          Open Fabric Store → Cutting Gate
        </button>
      </div>

      {summary.blockedByTna && (
        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center gap-2 text-xs text-rose-800 font-bold">
          <Clock size={14} className="shrink-0" />
          <span>
            BLOCKED BY TNA: Cutting Fabric Balance ({summary.totalBalanceKg.toLocaleString()} Kg) is still pending past TNA date!
          </span>
        </div>
      )}

      <div className="p-4 space-y-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit flex-wrap">
          {(
            [
              { id: "requisition", label: `1. Requisition (${summary.totalRequisitionKg.toLocaleString()} Kg)` },
              { id: "received", label: `2. Received (${summary.totalReceivedKg.toLocaleString()} Kg)` },
              { id: "issued_to_lay", label: `3. Issued to Lay (${summary.totalIssuedToLayKg.toLocaleString()} Kg)` },
              { id: "balance", label: `4. Balance (${summary.totalBalanceKg.toLocaleString()} Kg)` },
            ] as Array<{ id: CuttingSubTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                activeTab === t.id
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-[10px] uppercase text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Color</th>
                <th className={`py-2.5 px-3 text-right ${activeTab === "requisition" ? "bg-emerald-50 text-emerald-800" : ""}`}>
                  Requisition (Kg)
                </th>
                <th className={`py-2.5 px-3 text-right ${activeTab === "received" ? "bg-emerald-50 text-emerald-800" : ""}`}>
                  Received from Store (Kg)
                </th>
                <th className={`py-2.5 px-3 text-right ${activeTab === "issued_to_lay" ? "bg-emerald-50 text-emerald-800" : ""}`}>
                  Issued to Lay (Kg)
                </th>
                <th className={`py-2.5 px-3 text-right ${activeTab === "balance" ? "bg-rose-50 text-rose-800" : ""}`}>
                  Fabric Balance (Kg)
                </th>
                <th className="py-2.5 px-3">Waiting Gate Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {summary.colorRows.map((row) => (
                <tr key={row.color}>
                  <td className="py-2.5 px-3 font-sans font-bold text-slate-900">{row.color}</td>
                  <td className={`py-2.5 px-3 text-right ${activeTab === "requisition" ? "bg-emerald-50/40 font-extrabold" : ""}`}>
                    {row.requisitionKg.toLocaleString()}
                  </td>
                  <td className={`py-2.5 px-3 text-right text-blue-700 font-semibold ${activeTab === "received" ? "bg-emerald-50/40 font-extrabold" : ""}`}>
                    {row.receivedKg.toLocaleString()}
                  </td>
                  <td className={`py-2.5 px-3 text-right text-emerald-700 font-semibold ${activeTab === "issued_to_lay" ? "bg-emerald-50/40 font-extrabold" : ""}`}>
                    {row.issuedToLayKg.toLocaleString()}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-extrabold ${
                      row.balanceKg > 0 ? "text-rose-700 bg-rose-50/30" : "text-emerald-700"
                    }`}
                  >
                    {row.balanceKg.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 font-sans">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                        row.status === "Full Fabric"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : row.status === "Partial Fabric"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-900 text-white font-bold">
                <td className="py-2.5 px-3 font-sans">TOTAL</td>
                <td className="py-2.5 px-3 text-right">{summary.totalRequisitionKg.toLocaleString()}</td>
                <td className="py-2.5 px-3 text-right">{summary.totalReceivedKg.toLocaleString()}</td>
                <td className="py-2.5 px-3 text-right">{summary.totalIssuedToLayKg.toLocaleString()}</td>
                <td className="py-2.5 px-3 text-right text-rose-300">
                  {summary.totalBalanceKg.toLocaleString()}
                </td>
                <td className="py-2.5 px-3 font-sans text-[11px]">
                  {summary.totalBalanceKg <= 0 ? "Ready for Full Cut" : "Fabric Waiting Gate Open"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
