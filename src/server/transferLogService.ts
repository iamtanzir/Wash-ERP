/**
 * Transfer_Log Service & Global Order Tracker Engine
 * Pure TypeScript (compatible with both Node/Express and Cloudflare Workers D1).
 *
 * Tracks Lot-wise handoffs between RMG production stages:
 *   Yarn -> Knit -> Dye -> Fabric -> Cut -> Print -> Sew -> Wash -> Finish -> Ship
 * Computes live In-Transit vs Received quantities per order/combo and generates
 * Waiting State bottleneck alerts (Fabric delay, Print delay, In-Transit aging, Wash hold).
 */

export type TransferStageKey =
  | "yarn"
  | "knit"
  | "dye"
  | "fabric"
  | "cut"
  | "print"
  | "sew"
  | "wash"
  | "finish"
  | "ship";

export type TransferLotStatus = "In-Transit" | "Partial" | "Received" | "Delayed";

export interface TransferStageMeta {
  key: TransferStageKey;
  label: string;
  shortLabel: string;
  defaultUom: "Kg" | "Pcs";
  sequence: number;
}

export const TRANSFER_STAGES: TransferStageMeta[] = [
  { key: "yarn", label: "Yarn Store", shortLabel: "Yarn", defaultUom: "Kg", sequence: 1 },
  { key: "knit", label: "Knitting", shortLabel: "Knit", defaultUom: "Kg", sequence: 2 },
  { key: "dye", label: "Dyeing", shortLabel: "Dye", defaultUom: "Kg", sequence: 3 },
  { key: "fabric", label: "Fabric Store", shortLabel: "Fabric", defaultUom: "Kg", sequence: 4 },
  { key: "cut", label: "Cutting", shortLabel: "Cut", defaultUom: "Pcs", sequence: 5 },
  { key: "print", label: "Print / Emb", shortLabel: "Print", defaultUom: "Pcs", sequence: 6 },
  { key: "sew", label: "Sewing", shortLabel: "Sew", defaultUom: "Pcs", sequence: 7 },
  { key: "wash", label: "Wash Unit", shortLabel: "Wash", defaultUom: "Pcs", sequence: 8 },
  { key: "finish", label: "Finishing & Poly", shortLabel: "Finish", defaultUom: "Pcs", sequence: 9 },
  { key: "ship", label: "Shipment", shortLabel: "Ship", defaultUom: "Pcs", sequence: 10 },
];

export const STAGE_LABEL_MAP: Record<TransferStageKey, string> = TRANSFER_STAGES.reduce(
  (acc, s) => {
    acc[s.key] = s.label;
    return acc;
  },
  {} as Record<TransferStageKey, string>
);

export const ALLOWED_TRANSFER_STAGES = new Set<string>(TRANSFER_STAGES.map((s) => s.key));

export interface TransferLogRecord {
  id: string;
  orderId: string;
  orderNo: string;
  buyer: string;
  style: string;
  colorCombo: string;
  lotNo: string;
  challanNo: string;
  fromStage: TransferStageKey;
  toStage: TransferStageKey;
  sentQty: number;
  receivedQty: number;
  rejectQty: number;
  inTransitQty: number;
  uom: "Pcs" | "Kg";
  status: TransferLotStatus;
  isSubFactory: boolean;
  vendorName?: string;
  sentBy: string;
  sentAt: string;
  receivedBy?: string;
  receivedAt?: string;
  remarks?: string;
  agingHours?: number;
}

export interface TransferLogSummary {
  totalLots: number;
  inTransitLots: number;
  partialLots: number;
  receivedLots: number;
  delayedLots: number;
  totalSentQty: number;
  totalReceivedQty: number;
  totalInTransitQty: number;
  byOrder: Record<
    string,
    {
      sentQty: number;
      receivedQty: number;
      inTransitQty: number;
      rejectQty: number;
      lotCount: number;
      openLots: number;
      delayedLots: number;
    }
  >;
}

export type GanttStageKey = "yarn" | "knit" | "dye" | "cut" | "sew" | "finish" | "ship";

export interface GanttStageProgress {
  key: GanttStageKey;
  label: string;
  pct: number;
  status: "Completed" | "In Progress" | "Waiting" | "Delayed" | "Pending";
  inTransitQty: number;
  receivedQty: number;
  waitingReason?: string;
}

export interface WaitingStateAlert {
  id: string;
  category: "fabric_delay" | "print_delay" | "transit_delay" | "wash_hold" | "stage_bottleneck";
  severity: "critical" | "high" | "medium";
  label: string;
  detail: string;
  stage: GanttStageKey;
  agingHours: number;
}

export interface GlobalOrderTrackerRow {
  orderId: string;
  orderNo: string;
  buyer: string;
  style: string;
  color: string;
  orderQty: number;
  shipDate: string;
  overallPct: number;
  inTransitQty: number;
  receivedLotQty: number;
  openLotCount: number;
  stages: GanttStageProgress[];
  waitingAlerts: WaitingStateAlert[];
  hasBottleneck: boolean;
}

export function normalizeStageKey(raw: string): TransferStageKey {
  const key = String(raw || "").trim().toLowerCase();
  if (ALLOWED_TRANSFER_STAGES.has(key)) return key as TransferStageKey;
  if (key.includes("yarn")) return "yarn";
  if (key.includes("knit")) return "knit";
  if (key.includes("dye")) return "dye";
  if (key.includes("fab")) return "fabric";
  if (key.includes("cut")) return "cut";
  if (key.includes("print") || key.includes("emb")) return "print";
  if (key.includes("sew")) return "sew";
  if (key.includes("wash")) return "wash";
  if (key.includes("fin") || key.includes("pack") || key.includes("poly")) return "finish";
  if (key.includes("ship")) return "ship";
  throw new Error(`Invalid production stage "${raw}"`);
}

export function enrichTransferLogAging(log: TransferLogRecord, nowMs = Date.now()): TransferLogRecord {
  const sentQty = Math.max(0, Number(log.sentQty) || 0);
  const receivedQty = Math.max(0, Number(log.receivedQty) || 0);
  const rejectQty = Math.max(0, Number(log.rejectQty) || 0);
  const inTransitQty = Math.max(0, sentQty - receivedQty - rejectQty);
  const sentMs = log.sentAt ? new Date(log.sentAt).getTime() : nowMs;
  const agingHours =
    inTransitQty > 0 && Number.isFinite(sentMs)
      ? Math.max(0, Math.round(((nowMs - sentMs) / 3600000) * 10) / 10)
      : 0;

  let status: TransferLotStatus = "Received";
  if (inTransitQty > 0) {
    if (agingHours >= 24) {
      status = "Delayed";
    } else if (receivedQty > 0) {
      status = "Partial";
    } else {
      status = "In-Transit";
    }
  }

  return {
    ...log,
    sentQty,
    receivedQty,
    rejectQty,
    inTransitQty,
    status,
    agingHours,
  };
}

export function createTransferLogEntry(
  input: {
    orderId: string;
    orderNo: string;
    buyer?: string;
    style?: string;
    colorCombo?: string;
    lotNo?: string;
    challanNo?: string;
    fromStage: string;
    toStage: string;
    sentQty: number;
    uom?: string;
    isSubFactory?: boolean;
    vendorName?: string;
    remarks?: string;
  },
  existingLogs: TransferLogRecord[],
  actor: string
): TransferLogRecord {
  const fromStage = normalizeStageKey(input.fromStage);
  const toStage = normalizeStageKey(input.toStage);
  if (fromStage === toStage) {
    throw new Error("Source stage and destination stage must be different.");
  }

  const sentQty = Math.round(Number(input.sentQty) || 0);
  if (sentQty <= 0) {
    throw new Error("Sent quantity must be greater than zero.");
  }

  const orderId = String(input.orderId || input.orderNo || "").trim();
  const orderNo = String(input.orderNo || input.orderId || "").trim();
  if (!orderId || !orderNo) {
    throw new Error("Order ID / Order No is required for Transfer_Log.");
  }

  const sameOrderCount = existingLogs.filter(
    (l) => l.orderId === orderId || l.orderNo.toLowerCase() === orderNo.toLowerCase()
  ).length;
  const nextSeq = String(sameOrderCount + 1).padStart(3, "0");
  const nowIso = new Date().toISOString();
  const stageMeta = TRANSFER_STAGES.find((s) => s.key === toStage);
  const uom: "Pcs" | "Kg" =
    input.uom === "Kg" || input.uom === "Pcs" ? input.uom : stageMeta?.defaultUom || "Pcs";

  const id = `tlog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    orderId,
    orderNo,
    buyer: String(input.buyer || "Unknown Buyer").trim(),
    style: String(input.style || "-").trim(),
    colorCombo: String(input.colorCombo || "All Colors").trim(),
    lotNo: String(input.lotNo || `LOT-${nextSeq}`).trim(),
    challanNo: String(input.challanNo || `CH-${orderNo.replace(/[^a-zA-Z0-9]/g, "").slice(-6)}-${nextSeq}`).trim(),
    fromStage,
    toStage,
    sentQty,
    receivedQty: 0,
    rejectQty: 0,
    inTransitQty: sentQty,
    uom,
    status: "In-Transit",
    isSubFactory: Boolean(input.isSubFactory),
    vendorName: input.vendorName ? String(input.vendorName).trim() : undefined,
    sentBy: actor || "operator",
    sentAt: nowIso,
    remarks: input.remarks ? String(input.remarks).trim() : "",
    agingHours: 0,
  };
}

export function receiveTransferLogEntry(
  existing: TransferLogRecord,
  input: {
    receiveQty: number;
    rejectQty?: number;
    remarks?: string;
  },
  actor: string
): TransferLogRecord {
  const current = enrichTransferLogAging(existing);
  const addRecv = Math.max(0, Math.round(Number(input.receiveQty) || 0));
  const addRej = Math.max(0, Math.round(Number(input.rejectQty) || 0));

  if (addRecv <= 0 && addRej <= 0) {
    throw new Error("Enter a received quantity or reject quantity greater than zero.");
  }
  if (addRecv + addRej > current.inTransitQty) {
    throw new Error(
      `Cannot receive ${addRecv + addRej} ${current.uom}; only ${current.inTransitQty} ${current.uom} currently In-Transit.`
    );
  }

  const nextReceived = current.receivedQty + addRecv;
  const nextReject = current.rejectQty + addRej;
  const nextInTransit = Math.max(0, current.sentQty - nextReceived - nextReject);
  const nowIso = new Date().toISOString();

  const nextStatus: TransferLotStatus =
    nextInTransit === 0 ? "Received" : nextReceived > 0 ? "Partial" : "In-Transit";

  const combinedRemarks = input.remarks
    ? [current.remarks, String(input.remarks).trim()].filter(Boolean).join(" | ")
    : current.remarks;

  return {
    ...current,
    receivedQty: nextReceived,
    rejectQty: nextReject,
    inTransitQty: nextInTransit,
    status: nextStatus,
    receivedBy: actor || "operator",
    receivedAt: nowIso,
    remarks: combinedRemarks,
    agingHours: nextInTransit === 0 ? 0 : current.agingHours,
  };
}

export function computeTransferLogSummary(rawLogs: TransferLogRecord[]): {
  logs: TransferLogRecord[];
  summary: TransferLogSummary;
} {
  const nowMs = Date.now();
  const logs = rawLogs
    .map((l) => enrichTransferLogAging(l, nowMs))
    .sort((a, b) => String(b.sentAt || "").localeCompare(String(a.sentAt || "")));

  const summary: TransferLogSummary = {
    totalLots: logs.length,
    inTransitLots: 0,
    partialLots: 0,
    receivedLots: 0,
    delayedLots: 0,
    totalSentQty: 0,
    totalReceivedQty: 0,
    totalInTransitQty: 0,
    byOrder: {},
  };

  for (const log of logs) {
    summary.totalSentQty += log.sentQty;
    summary.totalReceivedQty += log.receivedQty;
    summary.totalInTransitQty += log.inTransitQty;

    if (log.status === "Delayed") summary.delayedLots++;
    else if (log.status === "In-Transit") summary.inTransitLots++;
    else if (log.status === "Partial") summary.partialLots++;
    else summary.receivedLots++;

    const keys = Array.from(new Set([log.orderId, log.orderNo].filter(Boolean)));
    for (const k of keys) {
      if (!summary.byOrder[k]) {
        summary.byOrder[k] = {
          sentQty: 0,
          receivedQty: 0,
          inTransitQty: 0,
          rejectQty: 0,
          lotCount: 0,
          openLots: 0,
          delayedLots: 0,
        };
      }
      const bucket = summary.byOrder[k];
      bucket.sentQty += log.sentQty;
      bucket.receivedQty += log.receivedQty;
      bucket.inTransitQty += log.inTransitQty;
      bucket.rejectQty += log.rejectQty;
      bucket.lotCount++;
      if (log.inTransitQty > 0) bucket.openLots++;
      if (log.status === "Delayed") bucket.delayedLots++;
    }
  }

  return { logs, summary };
}

const GANTT_PIPELINE: Array<{
  key: GanttStageKey;
  label: string;
  masterKeys: string[];
  transferTargets: TransferStageKey[];
}> = [
  { key: "yarn", label: "Yarn", masterKeys: ["yarn_planning"], transferTargets: ["yarn"] },
  { key: "knit", label: "Knit", masterKeys: ["knitting"], transferTargets: ["knit"] },
  { key: "dye", label: "Dye", masterKeys: ["dyeing_finishing", "fabric_store"], transferTargets: ["dye", "fabric"] },
  { key: "cut", label: "Cut", masterKeys: ["cutting", "print_emb"], transferTargets: ["cut", "print"] },
  { key: "sew", label: "Sew", masterKeys: ["sewing", "wash_unit"], transferTargets: ["sew", "wash"] },
  { key: "finish", label: "Finish", masterKeys: ["finishing_packing"], transferTargets: ["finish"] },
  { key: "ship", label: "Ship", masterKeys: ["final_shipment"], transferTargets: ["ship"] },
];

export function buildGlobalOrderTracker(
  erpOrders: any[],
  masterOrders: any[],
  rawTransferLogs: TransferLogRecord[],
  dailyLogs: any[] = []
): {
  orders: GlobalOrderTrackerRow[];
  summary: {
    totalOrders: number;
    bottleneckOrders: number;
    fabricDelays: number;
    printDelays: number;
    transitDelays: number;
    totalInTransitQty: number;
    totalReceivedLotQty: number;
    avgProgressPct: number;
  };
} {
  const nowMs = Date.now();
  const logs = rawTransferLogs.map((l) => enrichTransferLogAging(l, nowMs));

  // Index daily wash logs by order id
  const dailyByOrder = new Map<string, { rcv: number; del: number; ready: number }>();
  for (const dl of dailyLogs || []) {
    const key = String(dl.erp_order || "");
    if (!key) continue;
    const prev = dailyByOrder.get(key) || { rcv: 0, del: 0, ready: 0 };
    prev.rcv += Number(dl.received_qty || 0);
    prev.del += Number(dl.delivered_qty || 0);
    prev.ready = Math.max(prev.ready, Number(dl.ready_for_delivery_qty || 0));
    dailyByOrder.set(key, prev);
  }

  // Merge active erp_orders and master_erp_orders by normalized order number
  const mergedMap = new Map<
    string,
    {
      orderId: string;
      orderNo: string;
      buyer: string;
      style: string;
      color: string;
      orderQty: number;
      shipDate: string;
      master?: any;
      erp?: any;
    }
  >();

  for (const m of masterOrders || []) {
    if (String(m.status || "").toLowerCase() === "closed") continue;
    const orderNo = String(m.orderNo || m.order_no || m.id || "").trim();
    if (!orderNo) continue;
    mergedMap.set(orderNo.toLowerCase(), {
      orderId: String(m.id || orderNo),
      orderNo,
      buyer: String(m.buyer || "Unknown"),
      style: String(m.styleNo || m.style || "-"),
      color: String(m.color || m.colorSizeMatrix?.[0]?.color || "Combo"),
      orderQty: Math.max(1, Number(m.orderQty || m.order_qty || 0)),
      shipDate: String(m.shipDate || m.ship_date || ""),
      master: m,
    });
  }

  for (const o of erpOrders || []) {
    if (String(o.status || "").toLowerCase() === "closed") continue;
    const orderNo = String(o.file_no || o.id || "").trim();
    if (!orderNo) continue;
    const key = orderNo.toLowerCase();
    const existing = mergedMap.get(key);
    if (existing) {
      existing.erp = o;
      if (!existing.orderQty && o.order_qty) existing.orderQty = Number(o.order_qty);
      if ((!existing.color || existing.color === "Combo") && o.color) existing.color = String(o.color);
    } else {
      mergedMap.set(key, {
        orderId: String(o.id || orderNo),
        orderNo,
        buyer: String(o.buyer || "Unknown"),
        style: String(o.style_no || "-"),
        color: String(o.color || "-"),
        orderQty: Math.max(1, Number(o.order_qty || 0)),
        shipDate: String(o.erp_date || ""),
        erp: o,
      });
    }
  }

  const rows: GlobalOrderTrackerRow[] = [];
  let fabricDelays = 0;
  let printDelays = 0;
  let transitDelays = 0;
  let totalInTransitQty = 0;
  let totalReceivedLotQty = 0;

  for (const item of mergedMap.values()) {
    const orderLogs = logs.filter(
      (l) =>
        l.orderId === item.orderId ||
        l.orderId === item.erp?.id ||
        l.orderNo.toLowerCase() === item.orderNo.toLowerCase()
    );

    const washStat = item.erp?.id ? dailyByOrder.get(item.erp.id) : undefined;
    const masterStages = new Map<string, any>();
    for (const s of item.master?.stages || []) {
      masterStages.set(s.stageKey, s);
    }

    const orderInTransit = orderLogs.reduce((s, l) => s + l.inTransitQty, 0);
    const orderReceivedLots = orderLogs.reduce((s, l) => s + l.receivedQty, 0);
    const openLotCount = orderLogs.filter((l) => l.inTransitQty > 0).length;

    totalInTransitQty += orderInTransit;
    totalReceivedLotQty += orderReceivedLots;

    const waitingAlerts: WaitingStateAlert[] = [];

    const stageProgressList: GanttStageProgress[] = GANTT_PIPELINE.map((pipe) => {
      const stageLogs = orderLogs.filter((l) => pipe.transferTargets.includes(l.toStage));
      const inTransit = stageLogs.reduce((s, l) => s + l.inTransitQty, 0);
      const received = stageLogs.reduce((s, l) => s + l.receivedQty, 0);
      const delayedLot = stageLogs.find((l) => l.status === "Delayed");

      // Derive completion percentage from master stage records, transfer logs, or wash daily logs
      let pct = 0;
      let hasMasterCompleted = false;
      let hasMasterActive = false;

      for (const mk of pipe.masterKeys) {
        const ms = masterStages.get(mk);
        if (!ms) continue;
        if (ms.status === "Completed") hasMasterCompleted = true;
        if (ms.status === "In Progress") hasMasterActive = true;
        const target = Math.max(1, Number(ms.targetQty || item.orderQty));
        const actual = Number(ms.actualQty || 0);
        if (actual > 0) {
          pct = Math.max(pct, Math.min(100, Math.round((actual / target) * 100)));
        }
      }

      if (hasMasterCompleted) pct = 100;

      if (received > 0) {
        const lotPct = Math.min(100, Math.round((received / Math.max(1, item.orderQty)) * 100));
        pct = Math.max(pct, lotPct);
      }

      // Wash daily logs enrich Sew/Wash -> Finish -> Ship progress for wash-unit orders
      if (washStat && item.orderQty > 0) {
        if (pipe.key === "sew") {
          const sewPct = Math.min(100, Math.round((washStat.rcv / item.orderQty) * 100));
          pct = Math.max(pct, sewPct);
          if (washStat.rcv > 0 && pct > 0) {
            // Upstream yarn/knit/dye/cut are implied active when garments reach wash floor
          }
        }
        if (pipe.key === "finish" && washStat.del > 0) {
          pct = Math.max(pct, Math.min(100, Math.round((washStat.del / item.orderQty) * 100)));
        }
      }

      let status: GanttStageProgress["status"] = "Pending";
      let waitingReason: string | undefined;

      if (pct >= 100) {
        status = "Completed";
      } else if (delayedLot) {
        status = "Delayed";
        waitingReason = `${delayedLot.lotNo}: ${delayedLot.inTransitQty.toLocaleString()} ${delayedLot.uom} delayed ${delayedLot.agingHours}h`;
      } else if (inTransit > 0) {
        status = "Waiting";
        waitingReason = `${inTransit.toLocaleString()} in-transit awaiting receipt`;
      } else if (pct > 0 || hasMasterActive) {
        status = "In Progress";
      }

      return {
        key: pipe.key,
        label: pipe.label,
        pct,
        status,
        inTransitQty: inTransit,
        receivedQty: received,
        waitingReason,
      };
    });

    // If garments already reached Sew/Wash from Wash Unit logs, mark Yarn/Knit/Dye/Cut as progressed if still 0
    const sewStage = stageProgressList.find((s) => s.key === "sew")!;
    if (sewStage.pct > 0 && !item.master) {
      for (const upstreamKey of ["yarn", "knit", "dye", "cut"] as GanttStageKey[]) {
        const st = stageProgressList.find((s) => s.key === upstreamKey)!;
        if (st.pct === 0 && st.inTransitQty === 0) {
          st.pct = Math.min(100, Math.max(sewStage.pct, 100));
          st.status = "Completed";
        }
      }
    }

    // Generate Waiting State bottleneck alerts
    // 1. Delayed / Aging Transfer_Log lots (> 24h in transit)
    for (const log of orderLogs) {
      if (log.inTransitQty > 0 && (log.agingHours || 0) >= 24) {
        transitDelays++;
        const isPrint = log.fromStage === "print" || log.toStage === "print";
        const isFabric = log.fromStage === "fabric" || log.toStage === "fabric" || log.fromStage === "dye";
        const targetGantt: GanttStageKey =
          log.toStage === "fabric"
            ? "dye"
            : log.toStage === "print"
              ? "cut"
              : log.toStage === "wash"
                ? "sew"
                : (log.toStage as GanttStageKey);

        if (isFabric) fabricDelays++;
        if (isPrint) printDelays++;

        waitingAlerts.push({
          id: `alert_${log.id}`,
          category: isFabric ? "fabric_delay" : isPrint ? "print_delay" : "transit_delay",
          severity: (log.agingHours || 0) >= 48 ? "critical" : "high",
          label: isFabric
            ? "Waiting: Fabric Delay"
            : isPrint
              ? "Waiting: Print Delay"
              : `In-Transit Hold (${STAGE_LABEL_MAP[log.fromStage]} → ${STAGE_LABEL_MAP[log.toStage]})`,
          detail: `${log.lotNo} (${log.inTransitQty.toLocaleString()} ${log.uom}) stuck in-transit for ${log.agingHours}h`,
          stage: targetGantt,
          agingHours: log.agingHours || 24,
        });
      }
    }

    // 2. Fabric Delay bottleneck: Dye/Fabric incomplete while Cut is waiting (0%) or Ship Date within 14 days
    const dyeStage = stageProgressList.find((s) => s.key === "dye")!;
    const cutStage = stageProgressList.find((s) => s.key === "cut")!;
    const shipDateMs = item.shipDate ? new Date(item.shipDate).getTime() : NaN;
    const daysToShip = Number.isFinite(shipDateMs) ? Math.ceil((shipDateMs - nowMs) / 86400000) : null;

    if (dyeStage.pct < 100 && cutStage.pct === 0 && (dyeStage.pct > 0 || (daysToShip !== null && daysToShip <= 20))) {
      fabricDelays++;
      cutStage.status = "Waiting";
      cutStage.waitingReason = cutStage.waitingReason || "Waiting for Dyeing / Fabric Store release";
      waitingAlerts.push({
        id: `fab_wait_${item.orderId}`,
        category: "fabric_delay",
        severity: daysToShip !== null && daysToShip <= 10 ? "critical" : "high",
        label: "Waiting: Fabric Release",
        detail: `Dye/Fabric at ${dyeStage.pct}% — Cutting blocked (0% cut)${daysToShip !== null ? ` · Ship in ${daysToShip}d` : ""}`,
        stage: "cut",
        agingHours: 24,
      });
    }

    // 3. Print Delay bottleneck: Print transfer open or Cut > 25% while Sew is stuck behind Print
    const printLogs = orderLogs.filter((l) => l.fromStage === "print" || l.toStage === "print");
    const openPrintTransit = printLogs.reduce((s, l) => s + l.inTransitQty, 0);
    const printStageMaster = masterStages.get("print_emb");
    if (
      openPrintTransit > 0 ||
      (printStageMaster && printStageMaster.status !== "Completed" && cutStage.pct >= 25 && sewStage.pct < cutStage.pct - 20)
    ) {
      if (!waitingAlerts.some((a) => a.category === "print_delay")) {
        printDelays++;
        sewStage.status = "Waiting";
        sewStage.waitingReason =
          openPrintTransit > 0
            ? `Waiting for Print (${openPrintTransit.toLocaleString()} pcs in-transit)`
            : "Waiting for Print / Embroidery clearance";
        waitingAlerts.push({
          id: `prt_wait_${item.orderId}`,
          category: "print_delay",
          severity: "high",
          label: "Waiting: Print Delay",
          detail:
            openPrintTransit > 0
              ? `${openPrintTransit.toLocaleString()} pcs in Print/Emb transit before Sewing`
              : `Cut at ${cutStage.pct}% while Sewing lags at ${sewStage.pct}% pending Print`,
          stage: "sew",
          agingHours: 18,
        });
      }
    }

    // 4. Wash / Sewing handoff hold
    const openWashLots = orderLogs.filter((l) => l.toStage === "wash" && l.inTransitQty > 0);
    if (openWashLots.length > 0 && !waitingAlerts.some((a) => a.stage === "sew")) {
      const washTransit = openWashLots.reduce((s, l) => s + l.inTransitQty, 0);
      waitingAlerts.push({
        id: `wash_wait_${item.orderId}`,
        category: "wash_hold",
        severity: "medium",
        label: "Wash Lot In-Transit",
        detail: `${washTransit.toLocaleString()} pcs sent from Sewing awaiting Wash Unit receipt`,
        stage: "sew",
        agingHours: Math.max(...openWashLots.map((l) => l.agingHours || 0)),
      });
    }

    const overallPct = Math.round(
      stageProgressList.reduce((sum, s) => sum + s.pct, 0) / stageProgressList.length
    );

    rows.push({
      orderId: item.orderId,
      orderNo: item.orderNo,
      buyer: item.buyer,
      style: item.style,
      color: item.color,
      orderQty: item.orderQty,
      shipDate: item.shipDate,
      overallPct,
      inTransitQty: orderInTransit,
      receivedLotQty: orderReceivedLots,
      openLotCount,
      stages: stageProgressList,
      waitingAlerts,
      hasBottleneck: waitingAlerts.length > 0,
    });
  }

  // Sort bottlenecks first, then highest active progress
  rows.sort((a, b) => {
    if (a.hasBottleneck !== b.hasBottleneck) return a.hasBottleneck ? -1 : 1;
    if (b.inTransitQty !== a.inTransitQty) return b.inTransitQty - a.inTransitQty;
    return b.overallPct - a.overallPct;
  });

  const avgProgressPct =
    rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.overallPct, 0) / rows.length) : 0;

  return {
    orders: rows,
    summary: {
      totalOrders: rows.length,
      bottleneckOrders: rows.filter((r) => r.hasBottleneck).length,
      fabricDelays,
      printDelays,
      transitDelays,
      totalInTransitQty,
      totalReceivedLotQty,
      avgProgressPct,
    },
  };
}
