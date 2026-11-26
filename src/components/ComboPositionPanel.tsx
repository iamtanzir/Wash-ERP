import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import type { MasterStageKey } from "../server/merchandisingOrderEngine";
import type { OrderRdbState, RdbTransferJob } from "../server/rdbTransferEngine";
import type { HydratedMerchandisingOrder } from "./UnitMicroFlowPanel";

interface ComboPositionPanelProps {
  order: HydratedMerchandisingOrder;
  showFinancials: boolean;
  onJumpToStage: (stageKey: MasterStageKey) => void;
  onOpenRdbLoop: () => void;
}

interface ComboRow {
  color: string;
  orderQty: number;
  fabricRecv: number;
  cut: number;
  cutBal: number;
  prtReq: number;
  prtSent: number;
  prtRecv: number;
  prtBal: number;
  sewIn: number;
  sewOut: number;
  sewWaiting: number;
  sewBal: number;
  washReq: number;
  washIssued: number;
  washRecv: number;
  washBal: number;
  inTransit: number;
  receivedLot: number;
  poly: number;
  ship: number;
  shipBal: number;
}

interface ControlLogItem {
  id: string;
  severity: "critical" | "high" | "medium" | "info";
  title: string;
  detail: string;
  agingText: string;
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function findJob(jobs: RdbTransferJob[], matchers: string[]): RdbTransferJob | undefined {
  return jobs.find((j) => {
    const haystack = `${j.code} ${j.fromLabel} ${j.toLabel}`.toLowerCase();
    return matchers.some((m) => haystack.includes(m));
  });
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ComboPositionPanel({
  order,
  showFinancials,
  onJumpToStage,
  onOpenRdbLoop,
}: ComboPositionPanelProps) {
  const [rdbState, setRdbState] = useState<OrderRdbState | null>(null);
  const [transferSummary, setTransferSummary] = useState<{ inTransitQty: number; receivedQty: number }>({
    inTransitQty: 0,
    receivedQty: 0,
  });
  const [loading, setLoading] = useState(true);
  const [showControlLog, setShowControlLog] = useState(true);

  const loadRdb = useCallback(async () => {
    if (!order?.id) return;
    setLoading(true);
    try {
      const [rdbRes, tlogRes] = await Promise.all([
        fetch(`/api/rdb/orders/${encodeURIComponent(order.id)}/jobs`, {
          credentials: "include",
          headers: getAuthHeaders(),
        }),
        fetch(`/api/transfer-logs?orderNo=${encodeURIComponent(order.orderNo || order.id)}`, {
          credentials: "include",
          headers: getAuthHeaders(),
        }).catch(() => null),
      ]);
      if (rdbRes.ok) {
        const data = await rdbRes.json();
        setRdbState(data);
      }
      if (tlogRes && tlogRes.ok) {
        const tData = await tlogRes.json();
        const logs = Array.isArray(tData?.logs) ? tData.logs : [];
        setTransferSummary({
          inTransitQty: logs.reduce((s: number, l: any) => s + (Number(l.inTransitQty) || 0), 0),
          receivedQty: logs.reduce((s: number, l: any) => s + (Number(l.receivedQty) || 0), 0),
        });
      }
    } catch {
      // Non-fatal; falls back cleanly to stage values
    } finally {
      setLoading(false);
    }
  }, [order?.id, order?.orderNo]);

  useEffect(() => {
    loadRdb();
  }, [loadRdb]);

  const stageMap = useMemo(() => {
    const m = new Map<string, any>();
    for (const s of order.stages || []) m.set(s.stageKey, s);
    return m;
  }, [order.stages]);

  // Global Order Tracker Bar (Order Booked -> Yarn -> Knit -> Dye -> Fabric -> Cut -> Print -> Sew -> Wash -> Finish -> Ship)
  const trackerSteps = useMemo(() => {
    const steps: Array<{
      stageKey: MasterStageKey;
      label: string;
      status: string;
      pct: number;
      waitingNote?: string;
    }> = [];

    const jobs = rdbState?.jobs || [];
    const ordered: Array<{ key: MasterStageKey; label: string; jobHint?: string[] }> = [
      { key: "order_booking", label: "Booked" },
      { key: "yarn_planning", label: "Yarn", jobHint: ["yarn"] },
      { key: "knitting", label: "Knit", jobHint: ["knit"] },
      { key: "dyeing_finishing", label: "Dye", jobHint: ["dye"] },
      { key: "fabric_store", label: "Fabric", jobHint: ["fabric store", "fab_to_cut"] },
      { key: "cutting", label: "Cut", jobHint: ["cut"] },
      { key: "print_emb", label: "Print/Emb", jobHint: ["print", "emb"] },
      { key: "sewing", label: "Sew", jobHint: ["sew"] },
      { key: "wash_unit", label: "Wash", jobHint: ["wash"] },
      { key: "finishing_packing", label: "Finish", jobHint: ["finish", "pack"] },
      { key: "final_shipment", label: "Ship", jobHint: ["ship"] },
    ];

    for (const item of ordered) {
      const st = stageMap.get(item.key);
      if (!st && item.key !== "order_booking") continue;
      const target = Number(st?.targetQty || order.orderQty || 0);
      const actual = Number(st?.actualQty || 0);
      const job = item.jobHint ? findJob(jobs, item.jobHint) : undefined;
      const pct =
        st?.status === "Completed"
          ? 100
          : job
            ? Math.min(100, Math.round(job.completionPct || 0))
            : target > 0
              ? Math.min(100, Math.round((actual / target) * 100))
              : 0;

      const waitingNote =
        job && job.stuckFlags.length > 0
          ? job.stuckFlags[0].label
          : job && job.inTransitQty > 0
            ? `${job.inTransitQty.toLocaleString()} in-transit`
            : undefined;

      steps.push({
        stageKey: item.key,
        label: item.label,
        status: st?.status || "Pending",
        pct,
        waitingNote,
      });
    }
    return steps;
  }, [order.orderQty, rdbState?.jobs, stageMap]);

  // Live Order Control Log (Waiting State & Aging Alerts)
  const controlAlerts = useMemo<ControlLogItem[]>(() => {
    const alerts: ControlLogItem[] = [];
    const jobs = rdbState?.jobs || [];

    for (const job of jobs) {
      const agingDays = Math.round((Number(job.agingHours || 0) / 24) * 10) / 10;
      const agingText = agingDays >= 1 ? `${agingDays}d aging` : `${Math.round(job.agingHours || 0)}h`;

      if (job.stuckFlags && job.stuckFlags.length > 0) {
        for (const sf of job.stuckFlags) {
          alerts.push({
            id: `${job.id}-${sf.code}`,
            severity: sf.severity,
            title: `${job.toLabel} — ${sf.label}`,
            detail: sf.detail,
            agingText,
          });
        }
      } else if (job.inTransitQty > 0) {
        alerts.push({
          id: `${job.id}-transit`,
          severity: agingDays >= 1 ? "high" : "medium",
          title: `${job.toLabel} Waiting Confirmation`,
          detail: `${job.fromLabel} issued ${job.issuedQty.toLocaleString()} ${job.uom}, ${job.inTransitQty.toLocaleString()} ${job.uom} in-transit awaiting receipt.`,
          agingText,
        });
      } else if (job.isSubcontract && job.vendorOutstandingQty > 0) {
        alerts.push({
          id: `${job.id}-vendor`,
          severity: agingDays >= 3 ? "high" : "medium",
          title: `Subcontract Vendor Outstanding`,
          detail: `Vendor holds ${job.vendorOutstandingQty.toLocaleString()} ${job.uom} (${job.fromLabel} -> ${job.toLabel}).`,
          agingText,
        });
      } else if (job.statusFlag === "Waiting" && job.requiredQty > 0 && job.receivedQty === 0) {
        alerts.push({
          id: `${job.id}-wait`,
          severity: "info",
          title: `${job.waitingFlagLabel || `${job.toLabel} Waiting`}`,
          detail: `Req ${job.requiredQty.toLocaleString()} ${job.uom} · Received 0 · TNA ${job.tnaDate}`,
          agingText: `TNA ${job.daysToTna >= 0 ? `in ${job.daysToTna}d` : `${Math.abs(job.daysToTna)}d late`}`,
        });
      }
    }

    const sevWeight: Record<string, number> = { critical: 0, high: 1, medium: 2, info: 3 };
    return alerts.sort((a, b) => sevWeight[a.severity] - sevWeight[b.severity]).slice(0, 12);
  }, [rdbState?.jobs]);

  // Mismatch-Proof Combo Position Matrix (Color/Combo-wise RDB Balances)
  const { comboRows, totals } = useMemo(() => {
    const matrix = Array.isArray(order.colorSizeMatrix) && order.colorSizeMatrix.length > 0
      ? order.colorSizeMatrix
      : [{ color: "Default Combo", sizes: {}, rowTotal: order.orderQty || 0 }];

    const totalOrderQty = Math.max(
      1,
      matrix.reduce((s, r) => s + Number(r.rowTotal || 0), 0) || Number(order.orderQty || 1)
    );

    const jobs = rdbState?.jobs || [];
    const fabToCutJob = findJob(jobs, ["fab_to_cut", "fabric store -> cutting", "fabric store"]);
    const cutToPrtJob = findJob(jobs, ["cut_to_prt", "print", "emb"]);
    const sewJob = findJob(jobs, ["to_sew", "sewing", "cut_to_sew"]);
    const washJob = findJob(jobs, ["sew_to_wash", "wash"]);
    const finJob = findJob(jobs, ["finishing", "poly"]);
    const shipJob = findJob(jobs, ["shipment", "ship"]);

    const cutStage = stageMap.get("cutting");
    const prtStage = stageMap.get("print_emb");
    const sewStage = stageMap.get("sewing");
    const washStage = stageMap.get("wash_unit");
    const finStage = stageMap.get("finishing_packing");
    const shipStage = stageMap.get("final_shipment");

    const orderFabRecvPct = fabToCutJob && fabToCutJob.requiredQty > 0
      ? Math.min(1, fabToCutJob.receivedQty / fabToCutJob.requiredQty)
      : stageMap.get("fabric_store")?.status === "Completed"
        ? 1
        : 0;

    const orderCutTotal = Number(cutStage?.actualQty || sewJob?.issuedQty || 0);
    const orderPrtReq = prtStage ? Number(prtStage.targetQty || totalOrderQty) : Number(cutToPrtJob?.requiredQty || 0);
    const orderPrtSent = Number(cutToPrtJob?.issuedQty || prtStage?.actualQty || 0);
    const orderPrtRecv = Number(cutToPrtJob?.receivedQty || prtStage?.actualQty || 0);

    const orderSewIn = Number(sewJob?.receivedQty || sewStage?.actualQty || 0);
    const orderSewOut = Number(sewStage?.actualQty || washJob?.issuedQty || 0);
    const orderSewWait = Number(sewJob?.inTransitQty || Math.max(0, orderCutTotal - orderSewIn));

    const orderWashReq = order.routing?.washEnabled
      ? Number(washJob?.requiredQty || washStage?.targetQty || totalOrderQty)
      : 0;
    const orderWashIss = Number(washJob?.issuedQty || 0);
    const orderWashRecv = Number(washJob?.receivedQty || washStage?.actualQty || 0);

    const orderPoly = Number(finStage?.actualQty || finJob?.receivedQty || 0);
    const orderShip = Number(shipStage?.actualQty || shipJob?.receivedQty || 0);

    const rows: ComboRow[] = matrix.map((m) => {
      const qty = Number(m.rowTotal || 0);
      const share = qty / totalOrderQty;
      const fabricRecv = Math.round(qty * orderFabRecvPct);
      const cut = Math.round(orderCutTotal * share);
      const cutBal = Math.max(0, qty - cut);

      const prtReq = Math.round(orderPrtReq * share);
      const prtSent = Math.round(orderPrtSent * share);
      const prtRecv = Math.round(orderPrtRecv * share);
      const prtBal = Math.max(0, prtReq - prtRecv);

      const sewIn = Math.round(orderSewIn * share);
      const sewOut = Math.round(orderSewOut * share);
      const sewWaiting = Math.round(orderSewWait * share);
      const sewBal = Math.max(0, qty - sewOut);

      const washReq = Math.round(orderWashReq * share);
      const washIssued = Math.round(orderWashIss * share);
      const washRecv = Math.round(orderWashRecv * share);
      const washBal = Math.max(0, washReq - washRecv);

      const rdbTransitTotal = jobs.reduce((s, j) => s + Number(j.inTransitQty || 0), 0);
      const rdbRecvTotal = jobs.reduce((s, j) => s + Number(j.receivedQty || 0), 0);
      const inTransit = Math.round((transferSummary.inTransitQty || rdbTransitTotal) * share);
      const receivedLot = Math.round((transferSummary.receivedQty || rdbRecvTotal) * share);

      const poly = Math.round(orderPoly * share);
      const ship = Math.round(orderShip * share);
      const shipBal = Math.max(0, qty - ship);

      return {
        color: m.color || "Combo",
        orderQty: qty,
        fabricRecv,
        cut,
        cutBal,
        prtReq,
        prtSent,
        prtRecv,
        prtBal,
        sewIn,
        sewOut,
        sewWaiting,
        sewBal,
        washReq,
        washIssued,
        washRecv,
        washBal,
        inTransit,
        receivedLot,
        poly,
        ship,
        shipBal,
      };
    });

    const sum = rows.reduce<ComboRow>(
      (acc, r) => ({
        color: "Order Total",
        orderQty: acc.orderQty + r.orderQty,
        fabricRecv: acc.fabricRecv + r.fabricRecv,
        cut: acc.cut + r.cut,
        cutBal: acc.cutBal + r.cutBal,
        prtReq: acc.prtReq + r.prtReq,
        prtSent: acc.prtSent + r.prtSent,
        prtRecv: acc.prtRecv + r.prtRecv,
        prtBal: acc.prtBal + r.prtBal,
        sewIn: acc.sewIn + r.sewIn,
        sewOut: acc.sewOut + r.sewOut,
        sewWaiting: acc.sewWaiting + r.sewWaiting,
        sewBal: acc.sewBal + r.sewBal,
        washReq: acc.washReq + r.washReq,
        washIssued: acc.washIssued + r.washIssued,
        washRecv: acc.washRecv + r.washRecv,
        washBal: acc.washBal + r.washBal,
        inTransit: acc.inTransit + r.inTransit,
        receivedLot: acc.receivedLot + r.receivedLot,
        poly: acc.poly + r.poly,
        ship: acc.ship + r.ship,
        shipBal: acc.shipBal + r.shipBal,
      }),
      {
        color: "Order Total",
        orderQty: 0,
        fabricRecv: 0,
        cut: 0,
        cutBal: 0,
        prtReq: 0,
        prtSent: 0,
        prtRecv: 0,
        prtBal: 0,
        sewIn: 0,
        sewOut: 0,
        sewWaiting: 0,
        sewBal: 0,
        washReq: 0,
        washIssued: 0,
        washRecv: 0,
        washBal: 0,
        inTransit: 0,
        receivedLot: 0,
        poly: 0,
        ship: 0,
        shipBal: 0,
      }
    );

    return { comboRows: rows, totals: sum };
  }, [order, rdbState?.jobs, stageMap, transferSummary]);

  const handleExportComboCsv = () => {
    const headers = [
      "Combo / Color",
      "Ord Qty",
      "Fabric Recv (Eq.Pcs)",
      "Cut",
      "Cut Bal",
      "Prt Req",
      "Prt Sent",
      "Prt Recv",
      "Prt Bal",
      "Sew In",
      "Sew Out",
      "Sew Waiting",
      "Sew Bal",
      "Wash Req",
      "Wash Issued",
      "Wash Recv",
      "Wash Bal",
      "In-Transit",
      "Received",
      "Poly/Finish",
      "Ship",
      "Ship Bal",
    ];
    const rows = [...comboRows, totals].map((r) => [
      r.color,
      r.orderQty,
      r.fabricRecv,
      r.cut,
      r.cutBal,
      r.prtReq,
      r.prtSent,
      r.prtRecv,
      r.prtBal,
      r.sewIn,
      r.sewOut,
      r.sewWaiting,
      r.sewBal,
      r.washReq,
      r.washIssued,
      r.washRecv,
      r.washBal,
      r.inTransit,
      r.receivedLot,
      r.poly,
      r.ship,
      r.shipBal,
    ]);
    downloadCsv(`Combo_Position_${order.orderNo}.csv`, headers, rows);
  };

  return (
    <div className="space-y-4">
      {/* 1. GLOBAL ORDER TRACKER BAR */}
      <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Global Order Tracker · {order.orderNo}
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              {order.buyer} · Style {order.styleNo} · {order.orderQty.toLocaleString()} Pcs · Ship {order.shipDate}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {rdbState && (
              <span className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-xs font-bold tabular-nums">
                Overall {rdbState.overallCompletionPct}%
              </span>
            )}
            <button
              type="button"
              onClick={onOpenRdbLoop}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              RDB Transfers <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={loadRdb}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Refresh live RDB position"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {trackerSteps.map((step, idx) => {
            const isDone = step.pct >= 100 || step.status === "Completed";
            const isActive = !isDone && (step.pct > 0 || step.status === "In Progress");
            const hasWait = Boolean(step.waitingNote);
            return (
              <React.Fragment key={step.stageKey}>
                <button
                  type="button"
                  onClick={() => onJumpToStage(step.stageKey)}
                  className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isDone
                      ? "bg-emerald-950/90 border-emerald-500/60 text-emerald-200 hover:bg-emerald-900"
                      : hasWait
                        ? "bg-amber-950/90 border-amber-500/70 text-amber-200 hover:bg-amber-900"
                        : isActive
                          ? "bg-blue-950/90 border-blue-500/70 text-blue-200 hover:bg-blue-900"
                          : "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : hasWait ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <span>{step.label}</span>
                    <span className="font-mono text-[10px] opacity-85">{step.pct}%</span>
                  </div>
                  {step.waitingNote && (
                    <div className="text-[10px] text-amber-300 truncate max-w-[125px] mt-0.5">
                      {step.waitingNote}
                    </div>
                  )}
                </button>
                {idx < trackerSteps.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* 2. ORDER INFORMATION + LIVE ORDER CONTROL LOG (WAITING & AGING) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Order Information Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Order Information
            </h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
              {order.status}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200 text-xs">
            {[
              { label: "Buyer", value: order.buyer },
              { label: "Style No", value: order.styleNo },
              { label: "Order Ref", value: order.orderNo },
              { label: "Buyer PO", value: order.buyerPoNo },
              { label: "Season", value: order.season || "—" },
              { label: "Ord. Gmt", value: `${order.orderQty.toLocaleString()} Pcs` },
              { label: "Ship Date", value: order.shipDate },
              {
                label: "Print / Wash",
                value: `${order.routing?.printEmbPlacement === "none" ? "No Print" : order.routing?.printEmbPlacement?.replace("_", " ")} · ${order.routing?.washEnabled ? order.routing.washMode : "No Wash"}`,
              },
              ...(showFinancials
                ? [{ label: "Avg Rate (FOB)", value: `$${Number(order.fobPriceUsd || 0).toFixed(2)}` }]
                : [{ label: "Combos / Colors", value: `${comboRows.length} Colors` }]),
            ].map((item) => (
              <div key={item.label} className="bg-white px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {item.label}
                </div>
                <div className="font-bold text-slate-900 mt-0.5 truncate">{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Order Control Log (Waiting State & Aging Alerts) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <button
            type="button"
            onClick={() => setShowControlLog((v) => !v)}
            className="w-full px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between cursor-pointer text-left"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Order Control Log (Waiting & Aging)
              </h3>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
              {controlAlerts.length} Active
            </span>
          </button>

          {showControlLog && (
            <div className="p-3 space-y-2 max-h-[210px] overflow-y-auto flex-1">
              {loading && !rdbState ? (
                <div className="flex items-center justify-center py-6 text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading live RDB control alerts...
                </div>
              ) : controlAlerts.length === 0 ? (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  All RDB transfer gates clear — zero waiting or aging bottlenecks detected.
                </div>
              ) : (
                controlAlerts.map((al) => {
                  const tone =
                    al.severity === "critical"
                      ? "bg-rose-50 border-rose-300 text-rose-900"
                      : al.severity === "high"
                        ? "bg-orange-50 border-orange-300 text-orange-900"
                        : al.severity === "medium"
                          ? "bg-amber-50 border-amber-300 text-amber-950"
                          : "bg-sky-50 border-sky-200 text-sky-900";
                  const dot =
                    al.severity === "critical"
                      ? "bg-rose-600"
                      : al.severity === "high"
                        ? "bg-orange-500"
                        : al.severity === "medium"
                          ? "bg-amber-500"
                          : "bg-sky-500";

                  return (
                    <div
                      key={al.id}
                      onClick={onOpenRdbLoop}
                      className={`p-2.5 rounded-lg border text-xs cursor-pointer hover:opacity-90 transition ${tone}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                          <span>{al.title}</span>
                        </div>
                        <span className="font-mono text-[10px] font-bold shrink-0 opacity-85">
                          {al.agingText}
                        </span>
                      </div>
                      <p className="text-[11px] mt-1 leading-snug opacity-90">{al.detail}</p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. MISMATCH-PROOF COMBO POSITION TABLE (RDB RECEIVE / IN-TRANSIT / BALANCE) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-emerald-700 text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider">
              Combo Position — Mismatch-Proof RDB Balance Matrix
            </h3>
            <p className="text-[11px] text-emerald-100">
              Color-wise Fabric Receive, Cutting, Print/Emb, Sewing In/Out/Waiting, Wash Req/Issued/Recv/Bal, Poly & Shipment
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenRdbLoop}
              className="px-2.5 py-1 rounded-md bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
            >
              Issue / Receive Lot
            </button>
            <button
              type="button"
              onClick={handleExportComboCsv}
              className="px-2.5 py-1 rounded-md bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                <th className="px-3 py-2 text-left sticky left-0 bg-slate-100 border-r border-slate-200">
                  Combo / Color
                </th>
                <th className="px-2.5 py-2 text-right">Ord.Gmt</th>
                <th className="px-2.5 py-2 text-right bg-indigo-50/70 text-indigo-900">Fab.Recv</th>
                <th className="px-2.5 py-2 text-right">Cut</th>
                <th className="px-2.5 py-2 text-right border-r border-slate-200">Cut.Bal</th>
                <th className="px-2.5 py-2 text-right bg-violet-50/60 text-violet-900">Prt.Req</th>
                <th className="px-2.5 py-2 text-right bg-violet-50/60 text-violet-900">Prt.Sent</th>
                <th className="px-2.5 py-2 text-right bg-violet-50/60 text-violet-900">Prt.Recv</th>
                <th className="px-2.5 py-2 text-right bg-violet-50/60 text-violet-900 border-r border-slate-200">
                  Prt.Bal
                </th>
                <th className="px-2.5 py-2 text-right bg-emerald-50/60 text-emerald-900">Sew.In</th>
                <th className="px-2.5 py-2 text-right bg-emerald-50/60 text-emerald-900">Sew.Out</th>
                <th className="px-2.5 py-2 text-right bg-amber-50 text-amber-900">Sew.Wait</th>
                <th className="px-2.5 py-2 text-right bg-emerald-50/60 text-emerald-900 border-r border-slate-200">
                  Sew.Bal
                </th>
                <th className="px-2.5 py-2 text-right bg-cyan-50/70 text-cyan-900">Wash.Req</th>
                <th className="px-2.5 py-2 text-right bg-cyan-50/70 text-cyan-900">Wash.Iss</th>
                <th className="px-2.5 py-2 text-right bg-cyan-50/70 text-cyan-900">Wash.Recv</th>
                <th className="px-2.5 py-2 text-right bg-cyan-50/70 text-cyan-900 border-r border-slate-200">
                  Wash.Bal
                </th>
                <th className="px-2.5 py-2 text-right bg-amber-100/80 text-amber-950">In-Transit</th>
                <th className="px-2.5 py-2 text-right bg-emerald-100/80 text-emerald-950 border-r border-slate-200">
                  Received
                </th>
                <th className="px-2.5 py-2 text-right">Poly</th>
                <th className="px-2.5 py-2 text-right">Ship</th>
                <th className="px-2.5 py-2 text-right">Ship.Bal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {comboRows.map((row) => (
                <tr key={row.color} className="hover:bg-blue-50/40">
                  <td className="px-3 py-2 font-sans font-bold text-slate-900 sticky left-0 bg-white border-r border-slate-200 whitespace-nowrap">
                    {row.color}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-slate-900">
                    {row.orderQty.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-indigo-800 bg-indigo-50/30">
                    {row.fabricRecv.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-slate-800">{row.cut.toLocaleString()}</td>
                  <td className="px-2.5 py-2 text-right font-bold text-slate-900 border-r border-slate-200">
                    {row.cutBal.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-slate-700 bg-violet-50/20">
                    {row.prtReq.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-violet-800 bg-violet-50/20">
                    {row.prtSent.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-violet-900 bg-violet-50/20">
                    {row.prtRecv.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-violet-900 bg-violet-50/20 border-r border-slate-200">
                    {row.prtBal.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-emerald-800 bg-emerald-50/20">
                    {row.sewIn.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-emerald-900 bg-emerald-50/20">
                    {row.sewOut.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-amber-800 bg-amber-50/60">
                    {row.sewWaiting.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-slate-900 bg-emerald-50/20 border-r border-slate-200">
                    {row.sewBal.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-cyan-800 bg-cyan-50/20">
                    {row.washReq.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-cyan-800 bg-cyan-50/20">
                    {row.washIssued.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-cyan-900 bg-cyan-50/20">
                    {row.washRecv.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-cyan-900 bg-cyan-50/20 border-r border-slate-200">
                    {row.washBal.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-amber-900 bg-amber-50/60">
                    {row.inTransit.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-emerald-900 bg-emerald-50/50 border-r border-slate-200">
                    {row.receivedLot.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right text-slate-800">{row.poly.toLocaleString()}</td>
                  <td className="px-2.5 py-2 text-right text-emerald-800 font-bold">
                    {row.ship.toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2 text-right font-bold text-rose-700">
                    {row.shipBal.toLocaleString()}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900">
                <td className="px-3 py-2.5 font-sans sticky left-0 bg-slate-100 border-r border-slate-200">
                  Order Total
                </td>
                <td className="px-2.5 py-2.5 text-right">{totals.orderQty.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right text-indigo-900">{totals.fabricRecv.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.cut.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right border-r border-slate-200">{totals.cutBal.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.prtReq.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.prtSent.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.prtRecv.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right border-r border-slate-200">{totals.prtBal.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.sewIn.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.sewOut.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right text-amber-900 bg-amber-100/70">
                  {totals.sewWaiting.toLocaleString()}
                </td>
                <td className="px-2.5 py-2.5 text-right border-r border-slate-200">{totals.sewBal.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.washReq.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.washIssued.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right">{totals.washRecv.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right border-r border-slate-200">{totals.washBal.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right text-amber-950 bg-amber-100/80">
                  {totals.inTransit.toLocaleString()}
                </td>
                <td className="px-2.5 py-2.5 text-right text-emerald-950 bg-emerald-100/80 border-r border-slate-200">
                  {totals.receivedLot.toLocaleString()}
                </td>
                <td className="px-2.5 py-2.5 text-right">{totals.poly.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right text-emerald-800">{totals.ship.toLocaleString()}</td>
                <td className="px-2.5 py-2.5 text-right text-rose-700">{totals.shipBal.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
