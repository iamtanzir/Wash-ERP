import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Filter,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Send,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { cn, formatNumber } from "../lib/utils";
import type {
  GlobalOrderTrackerRow,
  TransferLogRecord,
  TransferStageKey,
} from "../server/transferLogService";

const GANTT_STAGE_HEADERS = [
  { key: "yarn", label: "Yarn" },
  { key: "knit", label: "Knit" },
  { key: "dye", label: "Dye" },
  { key: "cut", label: "Cut" },
  { key: "sew", label: "Sew" },
  { key: "finish", label: "Finish" },
  { key: "ship", label: "Ship" },
] as const;

const TRANSFER_STAGE_OPTIONS: Array<{ value: TransferStageKey; label: string }> = [
  { value: "yarn", label: "Yarn Store" },
  { value: "knit", label: "Knitting" },
  { value: "dye", label: "Dyeing" },
  { value: "fabric", label: "Fabric Store" },
  { value: "cut", label: "Cutting" },
  { value: "print", label: "Print / Emb" },
  { value: "sew", label: "Sewing" },
  { value: "wash", label: "Wash Unit" },
  { value: "finish", label: "Finishing & Poly" },
  { value: "ship", label: "Shipment" },
];

const QUICK_ROUTES: Array<{ label: string; from: TransferStageKey; to: TransferStageKey }> = [
  { label: "Sewing → Wash", from: "sew", to: "wash" },
  { label: "Print → Sewing", from: "print", to: "sew" },
  { label: "Cut → Print", from: "cut", to: "print" },
  { label: "Fabric → Cut", from: "fabric", to: "cut" },
  { label: "Wash → Finish", from: "wash", to: "finish" },
  { label: "Finish → Ship", from: "finish", to: "ship" },
];

interface Props {
  onTransferChanged?: () => void;
}

export default function GlobalOrderTracker({ onTransferChanged }: Props) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [buyerFilter, setBuyerFilter] = useState("ALL");
  const [filterMode, setFilterMode] = useState<"all" | "bottlenecks" | "in-transit">("all");
  const [activeDrawer, setActiveDrawer] = useState<"none" | "issue" | "lots">("none");

  // Issue new Lot form state
  const [issueForm, setIssueForm] = useState({
    orderId: "",
    orderNo: "",
    buyer: "",
    style: "",
    colorCombo: "",
    fromStage: "sew" as TransferStageKey,
    toStage: "wash" as TransferStageKey,
    sentQty: 500,
    lotNo: "",
    challanNo: "",
    isSubFactory: false,
    vendorName: "",
    remarks: "",
  });
  const [submittingIssue, setSubmittingIssue] = useState(false);

  // Receive Lot inline state
  const [receivingLotId, setReceivingLotId] = useState<string | null>(null);
  const [receiveQtyMap, setReceiveQtyMap] = useState<Record<string, string>>({});
  const [rejectQtyMap, setRejectQtyMap] = useState<Record<string, string>>({});

  const {
    data: trackerData,
    isLoading: loadingTracker,
    isFetching: fetchingTracker,
    refetch: refetchTracker,
  } = useQuery({
    queryKey: ["globalOrderTracker"],
    queryFn: () => api.getGlobalOrderTracker(),
    refetchInterval: 60 * 1000,
  });

  const {
    data: transferData,
    refetch: refetchTransfers,
  } = useQuery({
    queryKey: ["transferLogs"],
    queryFn: () => api.getTransferLogs(),
    refetchInterval: 60 * 1000,
  });

  const orders: GlobalOrderTrackerRow[] = trackerData?.orders || [];
  const summary = trackerData?.summary || {
    totalOrders: 0,
    bottleneckOrders: 0,
    fabricDelays: 0,
    printDelays: 0,
    transitDelays: 0,
    totalInTransitQty: 0,
    totalReceivedLotQty: 0,
    avgProgressPct: 0,
  };
  const transferLogs: TransferLogRecord[] = transferData?.logs || [];

  const buyers = useMemo(
    () => Array.from(new Set(orders.map((o) => o.buyer).filter(Boolean))).sort(),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((row) => {
      if (buyerFilter !== "ALL" && row.buyer !== buyerFilter) return false;
      if (filterMode === "bottlenecks" && !row.hasBottleneck) return false;
      if (filterMode === "in-transit" && row.inTransitQty <= 0) return false;
      if (!q) return true;
      return (
        row.orderNo.toLowerCase().includes(q) ||
        row.buyer.toLowerCase().includes(q) ||
        row.style.toLowerCase().includes(q) ||
        row.color.toLowerCase().includes(q)
      );
    });
  }, [orders, buyerFilter, filterMode, search]);

  const openIssueForOrder = (row?: GlobalOrderTrackerRow) => {
    if (row) {
      setIssueForm((prev) => ({
        ...prev,
        orderId: row.orderId,
        orderNo: row.orderNo,
        buyer: row.buyer,
        style: row.style,
        colorCombo: row.color || "All Colors",
      }));
    } else if (orders[0] && !issueForm.orderNo) {
      const first = orders[0];
      setIssueForm((prev) => ({
        ...prev,
        orderId: first.orderId,
        orderNo: first.orderNo,
        buyer: first.buyer,
        style: first.style,
        colorCombo: first.color || "All Colors",
      }));
    }
    setActiveDrawer("issue");
  };

  const refreshAll = async () => {
    await Promise.all([
      refetchTracker(),
      refetchTransfers(),
      queryClient.invalidateQueries({ queryKey: ["transferLogs"] }),
      queryClient.invalidateQueries({ queryKey: ["globalOrderTracker"] }),
    ]);
    onTransferChanged?.();
  };

  const handleIssueLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.orderNo.trim()) {
      return toast.error("Select or enter an Order / File No.");
    }
    if (issueForm.fromStage === issueForm.toStage) {
      return toast.error("Source and destination production stages must be different.");
    }
    if (Number(issueForm.sentQty) <= 0) {
      return toast.error("Enter a valid lot quantity greater than 0.");
    }
    setSubmittingIssue(true);
    try {
      const res = await api.createTransferLog({
        orderId: issueForm.orderId || issueForm.orderNo.trim(),
        orderNo: issueForm.orderNo.trim(),
        buyer: issueForm.buyer.trim() || "Buyer",
        style: issueForm.style.trim() || "-",
        colorCombo: issueForm.colorCombo.trim() || "All Colors",
        fromStage: issueForm.fromStage,
        toStage: issueForm.toStage,
        sentQty: Number(issueForm.sentQty),
        lotNo: issueForm.lotNo.trim() || undefined,
        challanNo: issueForm.challanNo.trim() || undefined,
        isSubFactory: issueForm.isSubFactory,
        vendorName: issueForm.isSubFactory ? issueForm.vendorName.trim() : undefined,
        remarks: issueForm.remarks.trim() || undefined,
      });
      toast.success(res?.message || "Transfer lot issued (In-Transit).");
      setIssueForm((prev) => ({ ...prev, lotNo: "", challanNo: "", remarks: "" }));
      setActiveDrawer("lots");
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to issue transfer lot");
    } finally {
      setSubmittingIssue(false);
    }
  };

  const handleReceiveLot = async (log: TransferLogRecord) => {
    const qtyVal = Number(receiveQtyMap[log.id] ?? log.inTransitQty);
    const rejVal = Number(rejectQtyMap[log.id] ?? 0);
    if (qtyVal <= 0 && rejVal <= 0) {
      return toast.error("Enter received quantity > 0.");
    }
    setReceivingLotId(log.id);
    try {
      const res = await api.receiveTransferLog(log.id, {
        receiveQty: qtyVal,
        rejectQty: rejVal,
      });
      toast.success(res?.message || `Received ${qtyVal} ${log.uom} for ${log.lotNo}`);
      setReceiveQtyMap((prev) => {
        const next = { ...prev };
        delete next[log.id];
        return next;
      });
      setRejectQtyMap((prev) => {
        const next = { ...prev };
        delete next[log.id];
        return next;
      });
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to receive transfer lot");
    } finally {
      setReceivingLotId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header Bar */}
      <div className="px-6 py-4 bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ArrowRightLeft size={16} className="text-sky-400 shrink-0" />
            <h3 className="text-sm font-black uppercase tracking-wider">
              Global Order Tracker &amp; Lot-Wise Transfer_Log
            </h3>
          </div>
          <p className="text-xs text-slate-300 mt-0.5">
            Gantt pipeline (Yarn → Knit → Dye → Cut → Sew → Finish → Ship) with live Waiting State alerts &amp; In-Transit lot handoffs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openIssueForOrder()}
            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Issue Transfer Lot</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer((prev) => (prev === "lots" ? "none" : "lots"))}
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg border transition-colors cursor-pointer",
              activeDrawer === "lots"
                ? "bg-amber-500 text-slate-950 border-amber-400"
                : "bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700"
            )}
          >
            <Truck size={14} />
            <span>
              Transfer_Log ({transferLogs.filter((l) => l.inTransitQty > 0).length} Open)
            </span>
          </button>
          <button
            type="button"
            onClick={refreshAll}
            disabled={fetchingTracker}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            title="Refresh Global Order Tracker"
          >
            <RefreshCw size={14} className={fetchingTracker ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50">
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tracked Orders</div>
          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">{summary.totalOrders}</div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Avg Progress</div>
          <div className="text-lg font-black text-blue-700 tabular-nums mt-0.5">{summary.avgProgressPct}%</div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">In-Transit Qty</div>
          <div className="text-lg font-black text-amber-700 tabular-nums mt-0.5">
            {formatNumber(summary.totalInTransitQty)}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Received Lots Qty</div>
          <div className="text-lg font-black text-emerald-700 tabular-nums mt-0.5">
            {formatNumber(summary.totalReceivedLotQty)}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Fabric / Print Delays</div>
          <div className="text-lg font-black text-rose-700 tabular-nums mt-0.5">
            {summary.fabricDelays} / {summary.printDelays}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Waiting State Alerts</div>
          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">{summary.bottleneckOrders}</div>
        </div>
      </div>

      {/* Inline Drawer: Issue New Transfer Lot */}
      {activeDrawer === "issue" && (
        <form onSubmit={handleIssueLot} className="p-5 bg-blue-50/60 border-b border-blue-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                Issue New Lot-Wise Stage Handoff (Transfer_Log)
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Quantity moves into <strong className="text-amber-800">In-Transit</strong> until the receiving department confirms receipt.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer("none")}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Quick route presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-600 mr-1">Quick Handoff:</span>
            {QUICK_ROUTES.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setIssueForm((prev) => ({ ...prev, fromStage: r.from, toStage: r.to }))}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer",
                  issueForm.fromStage === r.from && issueForm.toStage === r.to
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Order / ERP File No</label>
              <select
                value={issueForm.orderNo}
                onChange={(e) => {
                  const sel = orders.find((o) => o.orderNo === e.target.value);
                  if (sel) {
                    setIssueForm((prev) => ({
                      ...prev,
                      orderId: sel.orderId,
                      orderNo: sel.orderNo,
                      buyer: sel.buyer,
                      style: sel.style,
                      colorCombo: sel.color || "All Colors",
                    }));
                  } else {
                    setIssueForm((prev) => ({ ...prev, orderNo: e.target.value, orderId: e.target.value }));
                  }
                }}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900"
                required
              >
                <option value="">-- Select Active Order --</option>
                {orders.map((o) => (
                  <option key={o.orderId} value={o.orderNo}>
                    {o.orderNo} · {o.buyer} ({formatNumber(o.orderQty)} pcs)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">From Stage</label>
              <select
                value={issueForm.fromStage}
                onChange={(e) => setIssueForm((prev) => ({ ...prev, fromStage: e.target.value as TransferStageKey }))}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900"
              >
                {TRANSFER_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">To Stage</label>
              <select
                value={issueForm.toStage}
                onChange={(e) => setIssueForm((prev) => ({ ...prev, toStage: e.target.value as TransferStageKey }))}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900"
              >
                {TRANSFER_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Lot Qty (Pcs/Kg)</label>
              <input
                type="number"
                min={1}
                required
                value={issueForm.sentQty}
                onChange={(e) => setIssueForm((prev) => ({ ...prev, sentQty: Number(e.target.value) }))}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Lot No / Challan</label>
              <input
                type="text"
                value={issueForm.lotNo}
                onChange={(e) => setIssueForm((prev) => ({ ...prev, lotNo: e.target.value }))}
                placeholder="Auto (LOT-001)"
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={issueForm.isSubFactory}
                  onChange={(e) => setIssueForm((prev) => ({ ...prev, isSubFactory: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                <span>Sub-Factory / External Vendor Handoff</span>
              </label>
              {issueForm.isSubFactory && (
                <input
                  type="text"
                  value={issueForm.vendorName}
                  onChange={(e) => setIssueForm((prev) => ({ ...prev, vendorName: e.target.value }))}
                  placeholder="Sub-Factory / Print / Wash Vendor Name"
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 w-64"
                />
              )}
              <input
                type="text"
                value={issueForm.remarks}
                onChange={(e) => setIssueForm((prev) => ({ ...prev, remarks: e.target.value }))}
                placeholder="Remarks / shade / batch note..."
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 w-60"
              />
            </div>

            <button
              type="submit"
              disabled={submittingIssue}
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold px-4 py-2 rounded-lg cursor-pointer"
            >
              <Send size={13} />
              <span>{submittingIssue ? "Issuing Lot..." : "Confirm & Dispatch Lot"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Inline Drawer: Active Transfer_Log Lots (Receive / Confirm Partial or Full) */}
      {activeDrawer === "lots" && (
        <div className="p-5 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                Lot-Wise Transfer_Log Ledger ({transferLogs.length} Lots)
              </h4>
              <p className="text-[11px] text-slate-600">
                Confirm full or partial receipts to move quantities from <strong>In-Transit</strong> to <strong>Received</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer("none")}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {transferLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 bg-white border border-dashed border-slate-300 rounded-lg">
              No transfer lots logged yet. Click <strong>Issue Transfer Lot</strong> to record a stage-to-stage handoff.
            </div>
          ) : (
            <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Lot / Challan</th>
                    <th className="px-3 py-2">Order · Buyer</th>
                    <th className="px-3 py-2">Stage Handoff</th>
                    <th className="px-3 py-2 text-right">Sent</th>
                    <th className="px-3 py-2 text-right text-amber-800">In-Transit</th>
                    <th className="px-3 py-2 text-right text-emerald-800">Received</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Receive Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {transferLogs.slice(0, 20).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="font-bold text-slate-900">{log.lotNo}</div>
                        <div className="text-[10px] text-slate-500">{log.challanNo}</div>
                      </td>
                      <td className="px-3 py-2 font-sans">
                        <div className="font-bold text-slate-900">{log.orderNo}</div>
                        <div className="text-[11px] text-slate-600">
                          {log.buyer} · {log.colorCombo}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-sans">
                        <span className="font-bold text-slate-800 uppercase text-[11px]">
                          {log.fromStage} → {log.toStage}
                        </span>
                        {log.isSubFactory && (
                          <div className="text-[10px] text-indigo-700 font-semibold">
                            Sub-Factory: {log.vendorName || "External"}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-slate-800">
                        {formatNumber(log.sentQty)}
                      </td>
                      <td className="px-3 py-2 text-right font-black text-amber-700 bg-amber-50/50">
                        {formatNumber(log.inTransitQty)}
                      </td>
                      <td className="px-3 py-2 text-right font-black text-emerald-700 bg-emerald-50/40">
                        {formatNumber(log.receivedQty)}
                      </td>
                      <td className="px-3 py-2 font-sans">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                            log.status === "Received"
                              ? "bg-emerald-100 text-emerald-800"
                              : log.status === "Delayed"
                                ? "bg-rose-100 text-rose-800"
                                : log.status === "Partial"
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-amber-100 text-amber-900"
                          )}
                        >
                          {log.status}
                          {log.inTransitQty > 0 && log.agingHours ? ` · ${log.agingHours}h` : ""}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {log.inTransitQty > 0 ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              max={log.inTransitQty}
                              value={receiveQtyMap[log.id] ?? String(log.inTransitQty)}
                              onChange={(e) =>
                                setReceiveQtyMap((prev) => ({ ...prev, [log.id]: e.target.value }))
                              }
                              className="w-16 bg-white border border-slate-300 rounded px-1.5 py-1 text-right text-xs text-slate-900"
                              title="Receive Qty"
                            />
                            <button
                              type="button"
                              disabled={receivingLotId === log.id}
                              onClick={() => handleReceiveLot(log)}
                              className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-[11px] font-sans font-bold px-2.5 py-1 rounded cursor-pointer"
                            >
                              <PackageCheck size={12} />
                              <span>{receivingLotId === log.id ? "..." : "Receive"}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-sans font-semibold text-emerald-700">
                            Closed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
            <Search size={13} className="text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter order / style / color..."
              className="text-xs text-slate-900 bg-transparent focus:outline-none w-44"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5">
            <Filter size={13} className="text-slate-500" />
            <select
              value={buyerFilter}
              onChange={(e) => setBuyerFilter(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-none"
            >
              <option value="ALL">All Buyers</option>
              {buyers.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          {(
            [
              { id: "all", label: `All (${orders.length})` },
              { id: "bottlenecks", label: `Waiting Alerts (${summary.bottleneckOrders})` },
              {
                id: "in-transit",
                label: `In-Transit (${orders.filter((o) => o.inTransitQty > 0).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={cn(
                "px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer",
                filterMode === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gantt Progress Board */}
      <div className="overflow-x-auto">
        {loadingTracker ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Loading Global Order Tracker &amp; Transfer_Log status...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No matching orders in this filter view.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                <th className="px-4 py-2.5 w-[220px]">Order / Buyer / Style</th>
                {GANTT_STAGE_HEADERS.map((st) => (
                  <th key={st.key} className="px-2 py-2.5 text-center w-[92px]">
                    {st.label}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right w-[90px] bg-amber-50 text-amber-900">In-Transit</th>
                <th className="px-3 py-2.5 text-right w-[90px] bg-emerald-50 text-emerald-900">Received</th>
                <th className="px-4 py-2.5 w-[210px]">Waiting State / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredOrders.slice(0, 25).map((row) => (
                <tr key={row.orderId} className="hover:bg-slate-50/80 transition-colors">
                  {/* Order Identity */}
                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-black text-slate-900">{row.orderNo}</span>
                      <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                        {row.overallPct}%
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                      {row.buyer} · {row.style}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                      Qty {formatNumber(row.orderQty)} pcs {row.color && row.color !== "-" ? `· ${row.color}` : ""}
                    </div>
                  </td>

                  {/* 7-Stage Gantt Progress Cells */}
                  {row.stages.map((st) => {
                    const isDone = st.status === "Completed" || st.pct >= 100;
                    const isDelayed = st.status === "Delayed";
                    const isWaiting = st.status === "Waiting";
                    const barColor = isDone
                      ? "bg-emerald-600"
                      : isDelayed
                        ? "bg-rose-600"
                        : isWaiting
                          ? "bg-amber-500"
                          : st.pct > 0
                            ? "bg-blue-600"
                            : "bg-slate-200";

                    return (
                      <td key={st.key} className="px-1.5 py-3 align-middle">
                        <div
                          className={cn(
                            "rounded-lg border p-1.5 transition-colors",
                            isDone
                              ? "bg-emerald-50/60 border-emerald-200"
                              : isDelayed
                                ? "bg-rose-50 border-rose-300"
                                : isWaiting
                                  ? "bg-amber-50 border-amber-300"
                                  : "bg-slate-50/70 border-slate-200"
                          )}
                          title={
                            st.waitingReason ||
                            `${st.label}: ${st.pct}% (${formatNumber(st.receivedQty)} received, ${formatNumber(st.inTransitQty)} in-transit)`
                          }
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-1">
                            <span
                              className={cn(
                                isDone
                                  ? "text-emerald-800"
                                  : isDelayed
                                    ? "text-rose-800"
                                    : isWaiting
                                      ? "text-amber-900"
                                      : "text-slate-700"
                              )}
                            >
                              {st.pct}%
                            </span>
                            {isDone ? (
                              <CheckCircle2 size={11} className="text-emerald-600" />
                            ) : isDelayed || isWaiting ? (
                              <AlertTriangle size={11} className={isDelayed ? "text-rose-600" : "text-amber-600"} />
                            ) : (
                              <Clock size={10} className="text-slate-400" />
                            )}
                          </div>
                          <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                            <div
                              className={cn("h-full rounded-full transition-all", barColor)}
                              style={{ width: `${Math.max(st.inTransitQty > 0 ? 18 : 0, st.pct)}%` }}
                            />
                          </div>
                          {st.inTransitQty > 0 && (
                            <div className="text-[9px] font-mono font-bold text-amber-800 mt-1 truncate">
                              +{formatNumber(st.inTransitQty)} tr
                            </div>
                          )}
                        </div>
                      </td>
                    );
                  })}

                  {/* In-Transit & Received Columns */}
                  <td className="px-3 py-3 text-right font-mono font-black tabular-nums bg-amber-50/40 text-amber-800">
                    {formatNumber(row.inTransitQty)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-black tabular-nums bg-emerald-50/30 text-emerald-800">
                    {formatNumber(row.receivedLotQty)}
                  </td>

                  {/* Waiting State Alerts + Quick Handoff */}
                  <td className="px-4 py-3 align-middle">
                    <div className="space-y-1.5">
                      {row.waitingAlerts.length > 0 ? (
                        row.waitingAlerts.slice(0, 2).map((alert) => (
                          <div
                            key={alert.id}
                            className={cn(
                              "px-2 py-1 rounded-md border text-[10px] leading-snug",
                              alert.severity === "critical"
                                ? "bg-rose-50 border-rose-300 text-rose-900"
                                : alert.severity === "high"
                                  ? "bg-amber-50 border-amber-300 text-amber-900"
                                  : "bg-sky-50 border-sky-200 text-sky-900"
                            )}
                          >
                            <div className="font-extrabold flex items-center gap-1">
                              <AlertTriangle size={10} className="shrink-0" />
                              <span>{alert.label}</span>
                            </div>
                            <div className="opacity-90 truncate" title={alert.detail}>
                              {alert.detail}
                            </div>
                          </div>
                        ))
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 size={12} />
                          <span>Flow Clear</span>
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => openIssueForOrder(row)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        <Plus size={11} />
                        <span>Issue Lot</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
