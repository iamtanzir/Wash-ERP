/**
 * RDB (Receive - Delivery - Balance) Dependency Loop, Waiting Gate,
 * Multi-Lot Transfer Job, Subcontract Vendor Ledger & 6-Rule Stuck Point Engine.
 *
 * Key invariant: "Issued" and "Received" are NEVER a single entry.
 * Every handoff passes through an explicit In-Transit Bin with mandatory Lot/Bundle No,
 * Segregation of Duties (issuer !== receiver), 3-Way Balance (Qty / Time-TNA / Quality),
 * Reverse Return Loops, and Subcontract Vendor Outstanding tracking.
 *
 * Pure TypeScript — runs identically on Node/Express (server.ts) and Cloudflare Workers D1 (worker/index.ts).
 */
import type { PrimaryErpModule } from "../lib/rbac.js";
import type { MerchandisingOrder } from "./merchandisingOrderEngine.js";

export type RdbLoopGroup =
  | "textile_internal"
  | "textile_to_apparel"
  | "apparel_internal"
  | "partial_delivery_loop"
  | "finishing_shipment"
  | "subcontract_loop"
  | "reverse_return";

export type RdbJobStatusFlag =
  | "Waiting"
  | "Partially Received"
  | "Fully Received"
  | "Rejected-Pending"
  | "Stuck"
  | "Closed";

export type StuckRuleCode =
  | "BLOCKED"
  | "IN_TRANSIT_STUCK"
  | "QUALITY_STUCK"
  | "PARTIAL_FLOW_STUCK"
  | "DOWNSTREAM_IDLE"
  | "STORE_HOLD"
  | "VENDOR_NOT_ACK"
  | "VENDOR_STUCK";

export interface StuckAlertFlag {
  code: StuckRuleCode;
  label: string;
  severity: "critical" | "high" | "medium" | "info";
  detail: string;
}

export type TransferLotStatus =
  | "In-Transit"
  | "Vendor Processing"
  | "Received - Pending QC"
  | "QC Completed"
  | "Rejected-Pending"
  | "Closed";

export interface TransferLot {
  lotId: string;
  lotNo: string;
  barcodeQr: string;
  challanNo: string;
  color: string;
  sizeSummary: string;
  issuedQty: number;
  issuedBy: string;
  issuedAt: string;
  vendorName?: string;
  vendorAckAt?: string;
  vendorAckBy?: string;
  vendorBillRef?: string;
  receivedQty: number;
  receivedBy?: string;
  receivedAt?: string;
  qrScanned?: boolean;
  dualSignoffOverride?: boolean;
  qcAcceptedQty: number;
  qcRejectedQty: number;
  reworkQty: number;
  qcBy?: string;
  qcAt?: string;
  qcRemarks?: string;
  status: TransferLotStatus;
}

export interface RdbTransferJob {
  id: string;
  orderId: string;
  orderNo: string;
  handoffNo: number;
  code: string;
  fromLabel: string;
  toLabel: string;
  fromUnit: PrimaryErpModule;
  toUnit: PrimaryErpModule;
  loopGroup: RdbLoopGroup;
  transferDocType: string;
  balanceType: string;
  waitingFlagLabel: string;
  tnaTrigger: string;
  tnaDate: string;
  uom: string;
  isSubcontract: boolean;
  isReverseLoop: boolean;
  supportsMultiLot: boolean;
  responsiblePerson: string;
  slaHours: number;
  rejectThresholdPct: number;
  downstreamCapacityFree: boolean;
  issuedForwardToNext: boolean;

  // 7 Core RDB Quantities
  requiredQty: number;
  issuedQty: number;
  inTransitQty: number;
  receivedQty: number;
  qcAcceptedQty: number;
  qcRejectedReworkQty: number;
  balanceQty: number;

  // Subcontract Extra Balance
  vendorOutstandingQty: number;

  // 3-Way Balances (Qty / Time-TNA / Quality)
  daysToTna: number;
  agingHours: number;
  rejectPct: number;
  completionPct: number;

  statusFlag: RdbJobStatusFlag;
  stuckFlags: StuckAlertFlag[];
  lots: TransferLot[];
  updatedAt: string;
}

export interface LoopDashboardNode {
  id: string;
  shortLabel: string;
  unit: PrimaryErpModule;
  completionPct: number;
  requiredQty: number;
  issuedQty: number;
  inTransitQty: number;
  receivedQty: number;
  rejectedQty: number;
  balanceQty: number;
  uom: string;
  tnaDate: string;
  agingDays: number;
  responsiblePerson: string;
  waitingText?: string;
  stuckSeverity?: "critical" | "high" | "medium" | "info";
  primaryJobCode: string;
}

export interface CuttingFourTabSummary {
  colorRows: Array<{
    color: string;
    requisitionKg: number;
    receivedKg: number;
    issuedToLayKg: number;
    balanceKg: number;
    status: "Full Fabric" | "Partial Fabric" | "Fabric Waiting";
  }>;
  totalRequisitionKg: number;
  totalReceivedKg: number;
  totalIssuedToLayKg: number;
  totalBalanceKg: number;
  blockedByTna: boolean;
}

export interface OrderRdbState {
  orderId: string;
  orderNo: string;
  buyer: string;
  styleNo: string;
  orderQty: number;
  shipDate: string;
  overallCompletionPct: number;
  bottleneckNode: LoopDashboardNode | null;
  loopNodes: LoopDashboardNode[];
  jobs: RdbTransferJob[];
  cuttingTabs: CuttingFourTabSummary;
  stuckSummary: Record<StuckRuleCode, number>;
  checklistStatus: Array<{
    id: string;
    label: string;
    active: boolean;
    metric: string;
  }>;
}

const RDB_COL = "rdb_transfer_jobs";

function r2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function addDays(baseIso: string, days: number): string {
  const d = new Date(baseIso);
  if (Number.isNaN(d.getTime())) {
    return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  }
  return new Date(d.getTime() + days * 86400000).toISOString().slice(0, 10);
}

function hoursSince(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.round(((Date.now() - t) / 3600000) * 10) / 10);
}

function daysBetweenTodayAnd(isoDate: string): number {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return 0;
  const today = new Date();
  const todayMidnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const targetMidnight = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  return Math.round((targetMidnight - todayMidnight) / 86400000);
}

/**
 * Authoritatively recalculates all 7 RDB numbers, 3-Way Balances, Vendor Outstanding,
 * Status Flag, and the 6-Rule ERP Stuck Point Detection flags for a Transfer Job.
 */
export function evaluateRdbTransferJob(job: RdbTransferJob): RdbTransferJob {
  const lots = Array.isArray(job.lots) ? job.lots : [];
  const issuedQty = r2(lots.reduce((s, l) => s + (Number(l.issuedQty) || 0), 0));
  const receivedQty = r2(lots.reduce((s, l) => s + (Number(l.receivedQty) || 0), 0));
  const inTransitQty = r2(Math.max(0, issuedQty - receivedQty));
  const qcAcceptedQty = r2(lots.reduce((s, l) => s + (Number(l.qcAcceptedQty) || 0), 0));
  const qcRejectedReworkQty = r2(
    lots.reduce((s, l) => s + (Number(l.qcRejectedQty) || 0) + (Number(l.reworkQty) || 0), 0)
  );
  const balanceQty = r2(Math.max(0, (Number(job.requiredQty) || 0) - qcAcceptedQty));

  const vendorOutstandingQty = job.isSubcontract
    ? r2(
        lots.reduce(
          (s, l) => s + Math.max(0, (Number(l.issuedQty) || 0) - (Number(l.receivedQty) || 0)),
          0
        )
      )
    : 0;

  const daysToTna = daysBetweenTodayAnd(job.tnaDate);
  const rejectPct = receivedQty > 0 ? r2((qcRejectedReworkQty / receivedQty) * 100) : 0;
  const completionPct =
    job.requiredQty > 0 ? Math.min(100, Math.round((qcAcceptedQty / job.requiredQty) * 100)) : 0;

  // Aging hours: oldest unreceived in-transit lot, or time since last dispatched lot
  const unreceivedLots = lots.filter((l) => (Number(l.issuedQty) || 0) > (Number(l.receivedQty) || 0));
  const oldestInTransitHours =
    unreceivedLots.length > 0
      ? Math.max(...unreceivedLots.map((l) => hoursSince(l.issuedAt)))
      : 0;
  const latestLotHours =
    lots.length > 0 ? Math.min(...lots.map((l) => hoursSince(l.issuedAt))) : 0;
  const agingHours = oldestInTransitHours > 0 ? oldestInTransitHours : latestLotHours;

  const stuckFlags: StuckAlertFlag[] = [];

  // Rule 1: BLOCKED — Requirement exists, Delivery = 0, TNA Date - Today <= 0
  if (job.requiredQty > 0 && issuedQty === 0 && daysToTna <= 0) {
    stuckFlags.push({
      code: "BLOCKED",
      label: "BLOCKED (Upstream Not Delivered)",
      severity: "critical",
      detail: `TNA (${job.tnaDate}) reached/passed with 0 issued from ${job.fromLabel}.`,
    });
  }

  // Rule 2: IN-TRANSIT STUCK — Delivery > 0, In-Transit > 0, >24h unconfirmed
  if (issuedQty > 0 && inTransitQty > 0 && oldestInTransitHours >= 24) {
    stuckFlags.push({
      code: "IN_TRANSIT_STUCK",
      label: "IN-TRANSIT STUCK (>24h Unconfirmed)",
      severity: "high",
      detail: `${inTransitQty.toLocaleString()} ${job.uom} sitting in In-Transit Bin for ${Math.round(oldestInTransitHours)}h without receiver confirmation.`,
    });
  }

  // Rule 3: QUALITY STUCK — Received > 0, Accepted < Received, Reject % > Threshold
  const threshold = Number(job.rejectThresholdPct) || 3;
  if (receivedQty > 0 && qcAcceptedQty < receivedQty && rejectPct > threshold) {
    stuckFlags.push({
      code: "QUALITY_STUCK",
      label: `QUALITY STUCK (${rejectPct}% > ${threshold}%)`,
      severity: "high",
      detail: `${qcRejectedReworkQty.toLocaleString()} ${job.uom} held in Reject/Rework (${rejectPct}% exceeds ${threshold}% limit).`,
    });
  }

  // Rule 4: PARTIAL FLOW STUCK — Delivered < Required, partial lots running, gap > SLA
  const slaHours = Number(job.slaHours) || 24;
  if (issuedQty > 0 && issuedQty < job.requiredQty && latestLotHours >= slaHours) {
    stuckFlags.push({
      code: "PARTIAL_FLOW_STUCK",
      label: `PARTIAL FLOW STUCK (Gap > ${slaHours}h SLA)`,
      severity: "medium",
      detail: `Only ${issuedQty.toLocaleString()} / ${job.requiredQty.toLocaleString()} ${job.uom} dispatched; ${Math.round(latestLotHours)}h since last lot.`,
    });
  }

  // Rule 5: DOWNSTREAM IDLE — Downstream capacity free but Receive = 0
  if (job.downstreamCapacityFree && receivedQty === 0 && job.requiredQty > 0) {
    stuckFlags.push({
      code: "DOWNSTREAM_IDLE",
      label: `DOWNSTREAM IDLE (${job.waitingFlagLabel})`,
      severity: "info",
      detail: `${job.toLabel} capacity/machines are idle waiting for input from ${job.fromLabel}.`,
    });
  }

  // Rule 6: STORE HOLD — All accepted (>= required) but not issued forward
  if (job.requiredQty > 0 && qcAcceptedQty >= job.requiredQty && !job.issuedForwardToNext) {
    stuckFlags.push({
      code: "STORE_HOLD",
      label: "STORE HOLD (Accepted, Not Issued Forward)",
      severity: "medium",
      detail: `${qcAcceptedQty.toLocaleString()} ${job.uom} QC-accepted in ${job.toLabel} but not yet released downstream.`,
    });
  }

  // Subcontract Extra Rules
  if (job.isSubcontract && unreceivedLots.length > 0) {
    const unacked = unreceivedLots.filter((l) => !l.vendorAckAt);
    if (unacked.length > 0) {
      stuckFlags.push({
        code: "VENDOR_NOT_ACK",
        label: "Vendor Not Acknowledged",
        severity: "high",
        detail: `${unacked.length} subcontract challan(s) not yet acknowledged by vendor.`,
      });
    }
    if (oldestInTransitHours >= slaHours * 2) {
      stuckFlags.push({
        code: "VENDOR_STUCK",
        label: "Vendor Stuck (Overdue Delivery)",
        severity: "critical",
        detail: `${vendorOutstandingQty.toLocaleString()} ${job.uom} still outstanding with vendor after ${Math.round(oldestInTransitHours)}h.`,
      });
    }
  }

  // Determine overall Status Flag
  let statusFlag: RdbJobStatusFlag = "Waiting";
  if (job.requiredQty > 0 && qcAcceptedQty >= job.requiredQty && job.issuedForwardToNext) {
    statusFlag = "Closed";
  } else if (stuckFlags.some((f) => f.severity === "critical" || f.severity === "high")) {
    statusFlag = "Stuck";
  } else if (qcRejectedReworkQty > 0 && qcAcceptedQty < receivedQty) {
    statusFlag = "Rejected-Pending";
  } else if (job.requiredQty > 0 && receivedQty >= job.requiredQty) {
    statusFlag = "Fully Received";
  } else if (issuedQty > 0 || receivedQty > 0) {
    statusFlag = "Partially Received";
  }

  return {
    ...job,
    issuedQty,
    inTransitQty,
    receivedQty,
    qcAcceptedQty,
    qcRejectedReworkQty,
    balanceQty,
    vendorOutstandingQty,
    daysToTna,
    agingHours,
    rejectPct,
    completionPct,
    statusFlag,
    stuckFlags,
  };
}

/**
 * Generates the authoritative 15-point Master RDB Handoff Table for any Merchandising Order,
 * seeded with realistic multi-lot activity for active orders so Stuck Points, In-Transit Bins,
 * and 3-Way Balances work immediately out of the box.
 */
function buildDefaultJobsForOrder(order: MerchandisingOrder): RdbTransferJob[] {
  const now = new Date().toISOString();
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
  const ship = order.shipDate || addDays(now.slice(0, 10), 30);
  const yarnKg = order.bom?.yarnRequirementKg || Math.round(order.orderQty * 0.45);
  const fabKg = order.bom?.fabricRequirementKg || Math.round(order.orderQty * 0.4);
  const qty = order.orderQty || 10000;
  const color1 = order.colorSizeMatrix?.[0]?.color || "Jet Black";
  const color2 = order.colorSizeMatrix?.[1]?.color || color1;
  const isProdActive = order.status === "In Production" || order.id === "mord-hm-9042";

  const makeJob = (
    handoffNo: number,
    code: string,
    fromLabel: string,
    toLabel: string,
    fromUnit: PrimaryErpModule,
    toUnit: PrimaryErpModule,
    loopGroup: RdbLoopGroup,
    transferDocType: string,
    balanceType: string,
    waitingFlagLabel: string,
    tnaTrigger: string,
    tnaOffsetDays: number,
    uom: string,
    requiredQty: number,
    responsiblePerson: string,
    opts: Partial<RdbTransferJob> = {}
  ): RdbTransferJob =>
    evaluateRdbTransferJob({
      id: `rdb-${order.id}-${code}`,
      orderId: order.id,
      orderNo: order.orderNo,
      handoffNo,
      code,
      fromLabel,
      toLabel,
      fromUnit,
      toUnit,
      loopGroup,
      transferDocType,
      balanceType,
      waitingFlagLabel,
      tnaTrigger,
      tnaDate: addDays(ship, tnaOffsetDays),
      uom,
      isSubcontract: Boolean(opts.isSubcontract),
      isReverseLoop: Boolean(opts.isReverseLoop),
      supportsMultiLot: opts.supportsMultiLot !== false,
      responsiblePerson,
      slaHours: opts.slaHours ?? 24,
      rejectThresholdPct: opts.rejectThresholdPct ?? 3,
      downstreamCapacityFree: Boolean(opts.downstreamCapacityFree),
      issuedForwardToNext: Boolean(opts.issuedForwardToNext),
      requiredQty,
      issuedQty: 0,
      inTransitQty: 0,
      receivedQty: 0,
      qcAcceptedQty: 0,
      qcRejectedReworkQty: 0,
      balanceQty: requiredQty,
      vendorOutstandingQty: 0,
      daysToTna: 0,
      agingHours: 0,
      rejectPct: 0,
      completionPct: 0,
      statusFlag: "Waiting",
      stuckFlags: [],
      lots: opts.lots || [],
      updatedAt: now,
    });

  const jobs: RdbTransferJob[] = [
    // 1. Yarn Store -> Knitting
    makeJob(
      1,
      "yarn_to_knitting",
      "Yarn Store",
      "Knitting",
      "textile",
      "textile",
      "textile_internal",
      "Yarn Issue Voucher",
      "Count/Batch",
      "Yarn Waiting",
      "Knitting Start",
      -40,
      "Kg",
      yarnKg,
      "Yarn Store In-Charge",
      isProdActive
        ? {
            issuedForwardToNext: true,
            lots: [
              {
                lotId: "lot-yrn-1",
                lotNo: "LOT-30S-91",
                barcodeQr: `QR-${order.orderNo}-YRN01`,
                challanNo: "YIV-2026-412",
                color: "Raw Ecru",
                sizeSummary: "30/1 Combed",
                issuedQty: yarnKg,
                issuedBy: "yarn_store_op",
                issuedAt: hoursAgo(240),
                receivedQty: yarnKg,
                receivedBy: "knitting_sup",
                receivedAt: hoursAgo(236),
                qrScanned: true,
                qcAcceptedQty: yarnKg,
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "textile_qc",
                qcAt: hoursAgo(235),
                status: "Closed",
              },
            ],
          }
        : { downstreamCapacityFree: true }
    ),

    // 2. Knitting -> Dyeing
    makeJob(
      2,
      "knitting_to_dyeing",
      "Knitting",
      "Dyeing",
      "textile",
      "textile",
      "textile_internal",
      "Greige Challan",
      "Roll/Kg",
      "Greige Waiting",
      "Dyeing Start",
      -34,
      "Kg",
      fabKg,
      "Knitting Floor Manager",
      isProdActive
        ? {
            issuedForwardToNext: true,
            lots: [
              {
                lotId: "lot-knt-1",
                lotNo: "KNT-ROLL-01-458",
                barcodeQr: `QR-${order.orderNo}-KNT01`,
                challanNo: "GRG-CH-308",
                color: "Greige",
                sizeSummary: "458 Rolls",
                issuedQty: fabKg,
                issuedBy: "knitting_sup",
                issuedAt: hoursAgo(200),
                receivedQty: fabKg,
                receivedBy: "dyeing_store_op",
                receivedAt: hoursAgo(195),
                qrScanned: true,
                qcAcceptedQty: fabKg,
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "dyeing_qc",
                qcAt: hoursAgo(193),
                status: "Closed",
              },
            ],
          }
        : {}
    ),

    // 3. Dyeing -> Fabric Store
    makeJob(
      3,
      "dyeing_to_fabric_store",
      "Dyeing",
      "Fabric Store",
      "textile",
      "textile",
      "textile_internal",
      "Fabric Challan",
      "Color-wise",
      "Fabric Awaiting",
      "Cutting Start",
      -28,
      "Kg",
      fabKg,
      "Dyeing Batch Master",
      isProdActive
        ? {
            issuedForwardToNext: true,
            lots: [
              {
                lotId: "lot-dye-1",
                lotNo: "DYE-LOT-774-BLK",
                barcodeQr: `QR-${order.orderNo}-DYE01`,
                challanNo: "FAB-CH-774A",
                color: color1,
                sizeSummary: "260 Rolls",
                issuedQty: r2(fabKg * 0.6),
                issuedBy: "dyeing_master",
                issuedAt: hoursAgo(160),
                receivedQty: r2(fabKg * 0.6),
                receivedBy: "fab_store_keeper",
                receivedAt: hoursAgo(156),
                qrScanned: true,
                qcAcceptedQty: r2(fabKg * 0.6),
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "fab_qc_4pt",
                qcAt: hoursAgo(154),
                status: "Closed",
              },
              {
                lotId: "lot-dye-2",
                lotNo: "DYE-LOT-774-GRY",
                barcodeQr: `QR-${order.orderNo}-DYE02`,
                challanNo: "FAB-CH-774B",
                color: color2,
                sizeSummary: "180 Rolls",
                issuedQty: r2(fabKg * 0.4),
                issuedBy: "dyeing_master",
                issuedAt: hoursAgo(150),
                receivedQty: r2(fabKg * 0.4),
                receivedBy: "fab_store_keeper",
                receivedAt: hoursAgo(147),
                qrScanned: true,
                qcAcceptedQty: r2(fabKg * 0.4),
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "fab_qc_4pt",
                qcAt: hoursAgo(145),
                status: "Closed",
              },
            ],
          }
        : {}
    ),

    // 4. Fabric Store -> Cutting (Critical Textile -> Apparel Gate)
    makeJob(
      4,
      "fabric_store_to_cutting",
      "Fabric Store",
      "Cutting (Apparel)",
      "textile",
      "garments",
      "textile_to_apparel",
      "Fabric Issue Slip",
      "Color/Roll",
      "Fabric Waiting",
      "Cutting Start",
      -24,
      "Kg",
      fabKg,
      "Cutting Manager",
      isProdActive
        ? {
            issuedForwardToNext: true,
            lots: [
              {
                lotId: "lot-f2c-1",
                lotNo: "FISS-BLK-01",
                barcodeQr: `QR-${order.orderNo}-F2C01`,
                challanNo: "FIS-904A",
                color: color1,
                sizeSummary: "260 Rolls",
                issuedQty: r2(fabKg * 0.6),
                issuedBy: "fab_store_keeper",
                issuedAt: hoursAgo(132),
                receivedQty: r2(fabKg * 0.6),
                receivedBy: "cutting_incharge",
                receivedAt: hoursAgo(130),
                qrScanned: true,
                qcAcceptedQty: r2(fabKg * 0.6),
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "cutting_qc",
                qcAt: hoursAgo(129),
                status: "Closed",
              },
              {
                lotId: "lot-f2c-2",
                lotNo: "FISS-GRY-02",
                barcodeQr: `QR-${order.orderNo}-F2C02`,
                challanNo: "FIS-904B",
                color: color2,
                sizeSummary: "180 Rolls",
                issuedQty: r2(fabKg * 0.4),
                issuedBy: "fab_store_keeper",
                issuedAt: hoursAgo(126),
                receivedQty: r2(fabKg * 0.4),
                receivedBy: "cutting_incharge",
                receivedAt: hoursAgo(124),
                qrScanned: true,
                qcAcceptedQty: r2(fabKg * 0.4),
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "cutting_qc",
                qcAt: hoursAgo(123),
                status: "Closed",
              },
            ],
          }
        : { downstreamCapacityFree: true }
    ),

    // 5. Cutting -> Input Store
    makeJob(
      5,
      "cutting_to_input",
      "Cutting",
      "Input Store",
      "garments",
      "garments",
      "apparel_internal",
      "Panel Transfer",
      "Bundle/Size",
      "Panel Waiting",
      "Sewing Start",
      -20,
      "Pcs",
      qty,
      "Input Store In-Charge",
      isProdActive
        ? {
            issuedForwardToNext: true,
            lots: [
              {
                lotId: "lot-c2i-1",
                lotNo: "BND-001-240",
                barcodeQr: `QR-${order.orderNo}-C2I01`,
                challanNo: "PNL-TR-119",
                color: `${color1} / ${color2}`,
                sizeSummary: "XS-XXL Full Ratio",
                issuedQty: qty,
                issuedBy: "cutting_incharge",
                issuedAt: hoursAgo(110),
                receivedQty: qty,
                receivedBy: "input_store_op",
                receivedAt: hoursAgo(108),
                qrScanned: true,
                qcAcceptedQty: qty,
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "panel_qc",
                qcAt: hoursAgo(107),
                status: "Closed",
              },
            ],
          }
        : {}
    ),

    // 6. Input Store -> Sewing
    makeJob(
      6,
      "input_to_sewing",
      "Input Store",
      "Sewing Line",
      "garments",
      "garments",
      "apparel_internal",
      "Kit Issue",
      "Kit-wise",
      "Kit Waiting",
      "Sewing Start",
      -18,
      "Sets",
      qty,
      "Sewing PM",
      isProdActive
        ? {
            issuedForwardToNext: true,
            lots: [
              {
                lotId: "lot-i2s-1",
                lotNo: "KIT-L01-04",
                barcodeQr: `QR-${order.orderNo}-I2S01`,
                challanNo: "KIT-ISS-512",
                color: color1,
                sizeSummary: "Panel + Trim Set",
                issuedQty: Math.round(qty * 0.78),
                issuedBy: "input_store_op",
                issuedAt: hoursAgo(90),
                receivedQty: Math.round(qty * 0.78),
                receivedBy: "sewing_line_sup",
                receivedAt: hoursAgo(88),
                qrScanned: true,
                qcAcceptedQty: Math.round(qty * 0.78),
                qcRejectedQty: 0,
                reworkQty: 0,
                qcBy: "line_feeder",
                qcAt: hoursAgo(87),
                status: "QC Completed",
              },
            ],
          }
        : {}
    ),

    // 7. Sewing -> Print/Emb (Multi-Lot Partial Delivery Loop)
    makeJob(
      7,
      "sewing_to_print",
      order.routing.printEmbPlacement === "panel_print" ? "Cutting / Input" : "Sewing",
      "Print/Emb Unit",
      "garments",
      "print-emb",
      "partial_delivery_loop",
      "Lot Challan (multi)",
      "Lot/Cumulative",
      "Sewing Output Waiting",
      "Print TNA",
      -14,
      "Pcs",
      order.routing.printEmbPlacement === "none" ? 0 : qty,
      "Print/Emb In-Charge",
      isProdActive && order.routing.printEmbPlacement !== "none"
        ? {
            slaHours: 24,
            lots: [
              {
                lotId: "lot-prn-1",
                lotNo: "LOT-PRN-01",
                barcodeQr: `QR-${order.orderNo}-PRN01`,
                challanNo: "PRN-CH-884A",
                color: color1,
                sizeSummary: "XS-XXL",
                issuedQty: Math.round(qty * 0.45),
                issuedBy: "sewing_line_sup",
                issuedAt: hoursAgo(60),
                receivedQty: Math.round(qty * 0.45),
                receivedBy: "print_store_op",
                receivedAt: hoursAgo(58),
                qrScanned: true,
                qcAcceptedQty: Math.round(qty * 0.44),
                qcRejectedQty: Math.round(qty * 0.006),
                reworkQty: Math.round(qty * 0.004),
                qcBy: "print_qc",
                qcAt: hoursAgo(50),
                qcRemarks: "Minor registration rework on 0.4%",
                status: "QC Completed",
              },
              {
                lotId: "lot-prn-2",
                lotNo: "LOT-PRN-02",
                barcodeQr: `QR-${order.orderNo}-PRN02`,
                challanNo: "PRN-CH-884B",
                color: color2,
                sizeSummary: "M-XL",
                issuedQty: Math.round(qty * 0.25),
                issuedBy: "sewing_line_sup",
                issuedAt: hoursAgo(28),
                receivedQty: 0,
                qcAcceptedQty: 0,
                qcRejectedQty: 0,
                reworkQty: 0,
                status: "In-Transit",
              },
            ],
          }
        : {}
    ),

    // 8. Print/Emb -> Sewing (Back) — Reverse Return Loop
    makeJob(
      8,
      "print_to_sewing_return",
      "Print/Emb Unit",
      "Sewing (Back Return)",
      "print-emb",
      "garments",
      "reverse_return",
      "Return Job",
      "Panel",
      "Return Waiting",
      "Sewing Re-start",
      -12,
      "Pcs",
      order.routing.printEmbPlacement === "panel_print" ? qty : 0,
      "Sewing Line Feeder",
      {
        isReverseLoop: true,
        lots:
          isProdActive && order.routing.printEmbPlacement === "panel_print"
            ? [
                {
                  lotId: "lot-ret-1",
                  lotNo: "RET-PNL-01",
                  barcodeQr: `QR-${order.orderNo}-RET01`,
                  challanNo: "PRN-RET-211",
                  color: color1,
                  sizeSummary: "Printed Chest Panels",
                  issuedQty: Math.round(qty * 0.44),
                  issuedBy: "print_store_op",
                  issuedAt: hoursAgo(44),
                  receivedQty: Math.round(qty * 0.44),
                  receivedBy: "sewing_line_sup",
                  receivedAt: hoursAgo(42),
                  qrScanned: true,
                  qcAcceptedQty: Math.round(qty * 0.44),
                  qcRejectedQty: 0,
                  reworkQty: 0,
                  qcBy: "sewing_input_qc",
                  qcAt: hoursAgo(41),
                  status: "QC Completed",
                },
              ]
            : [],
      }
    ),

    // 9. Sewing / Print -> Wash Unit (Multi-Lot)
    makeJob(
      9,
      "sewing_print_to_wash",
      "Sewing / Print",
      "Wash Unit",
      "garments",
      "wash",
      "partial_delivery_loop",
      "Lot Challan",
      "Lot/Cumulative",
      "Wash Waiting",
      "Wash TNA",
      -9,
      "Pcs",
      order.routing.washEnabled ? qty : 0,
      "Wash Floor Manager",
      isProdActive && order.routing.washEnabled
        ? {
            slaHours: 24,
            downstreamCapacityFree: false,
            lots: [
              {
                lotId: "lot-wsh-1",
                lotNo: "WSH-LOT-01",
                barcodeQr: `QR-${order.orderNo}-WSH01`,
                challanNo: "WSH-CH-310A",
                color: color1,
                sizeSummary: "Batch 1-6",
                issuedQty: Math.round(qty * 0.5),
                issuedBy: "sewing_dispatch",
                issuedAt: hoursAgo(38),
                receivedQty: Math.round(qty * 0.5),
                receivedBy: "wash_recv_op",
                receivedAt: hoursAgo(36),
                qrScanned: true,
                qcAcceptedQty: Math.round(qty * 0.48),
                qcRejectedQty: Math.round(qty * 0.012),
                reworkQty: Math.round(qty * 0.008),
                qcBy: "wash_qc",
                qcAt: hoursAgo(26),
                status: "QC Completed",
              },
            ],
          }
        : { downstreamCapacityFree: order.routing.washEnabled }
    ),

    // 10. Wash -> Finishing
    makeJob(
      10,
      "wash_to_finishing",
      "Wash Unit",
      "Finishing & Packing",
      "wash",
      "garments",
      "finishing_shipment",
      "Wash Output",
      "Lot",
      "Finishing Waiting",
      "Finishing Start",
      -6,
      "Pcs",
      qty,
      "Finishing In-Charge",
      isProdActive
        ? {
            downstreamCapacityFree: true,
            lots: [],
          }
        : {}
    ),

    // 11. Finishing -> FG Store
    makeJob(
      11,
      "finishing_to_fg",
      "Finishing & Packing",
      "FG Store",
      "garments",
      "core",
      "finishing_shipment",
      "FG Transfer",
      "Size/Carton",
      "Packing Balance",
      "Ship Date",
      -3,
      "Pcs",
      qty,
      "FG Store Keeper",
      {}
    ),

    // 12. FG Store -> Shipment
    makeJob(
      12,
      "fg_to_shipment",
      "FG Store",
      "Shipment Unit",
      "core",
      "logistics",
      "finishing_shipment",
      "Delivery Note",
      "Ship Qty",
      "Short Shipment",
      "Ship Date",
      0,
      "Pcs",
      qty,
      "Commercial Export Lead",
      {}
    ),

    // 13. Outside Sewing (Subcontract Loop)
    makeJob(
      13,
      "outside_sewing",
      "Garments Subcontract Desk",
      "Outside Sewing Vendor",
      "garments",
      "garments",
      "subcontract_loop",
      "Subcontract Challan",
      "Vendor",
      "Vendor Stuck",
      "Line TNA",
      -15,
      "Pcs",
      0,
      "Subcontract Coordinator",
      { isSubcontract: true, slaHours: 48 }
    ),

    // 14. Outside Print/Emb (Subcontract Loop)
    makeJob(
      14,
      "outside_print",
      "Print/Emb Subcontract Desk",
      "Outside Print Vendor",
      "print-emb",
      "print-emb",
      "subcontract_loop",
      "Subcontract Challan",
      "Vendor",
      "Vendor Stuck",
      "Print TNA",
      -13,
      "Pcs",
      order.routing.printEmbMode === "subcontract" && order.routing.printEmbPlacement !== "none"
        ? qty
        : 0,
      "Print Subcontract Officer",
      { isSubcontract: true, slaHours: 48 }
    ),

    // 15. Outside Wash (Subcontract Loop)
    makeJob(
      15,
      "outside_wash",
      "Wash Subcontract Desk",
      "Outside Wash Plant",
      "wash",
      "wash",
      "subcontract_loop",
      "Subcontract Challan",
      "Vendor",
      "Vendor Stuck",
      "Wash TNA",
      -8,
      "Pcs",
      order.routing.washMode === "subcontract" && order.routing.washEnabled ? qty : 0,
      "Wash Subcontract Officer",
      { isSubcontract: true, slaHours: 48 }
    ),
  ];

  return jobs;
}

export async function getOrderRdbState(
  db: any,
  order: MerchandisingOrder
): Promise<OrderRdbState> {
  const allDocs = (await db.getDocs(RDB_COL).catch(() => [])) as RdbTransferJob[];
  let jobs = allDocs
    .filter((j) => j && j.orderId === order.id)
    .map((j) => evaluateRdbTransferJob(j))
    .sort((a, b) => a.handoffNo - b.handoffNo);

  if (jobs.length === 0) {
    jobs = buildDefaultJobsForOrder(order);
    for (const j of jobs) {
      await db.setDoc(RDB_COL, j.id, j).catch(() => {});
    }
  }

  const byCode = new Map(jobs.map((j) => [j.code, j]));

  // Build 12-Node Horizontal Live Loop Dashboard
  const nodeDefs: Array<{ id: string; shortLabel: string; unit: PrimaryErpModule; jobCode: string }> = [
    { id: "yarn", shortLabel: "Yarn", unit: "textile", jobCode: "yarn_to_knitting" },
    { id: "knit", shortLabel: "Knit", unit: "textile", jobCode: "knitting_to_dyeing" },
    { id: "dye", shortLabel: "Dye", unit: "textile", jobCode: "dyeing_to_fabric_store" },
    { id: "fabstore", shortLabel: "FabStore", unit: "textile", jobCode: "fabric_store_to_cutting" },
    { id: "cut", shortLabel: "Cut", unit: "garments", jobCode: "cutting_to_input" },
    { id: "input", shortLabel: "Input", unit: "garments", jobCode: "input_to_sewing" },
    { id: "sew", shortLabel: "Sew", unit: "garments", jobCode: "sewing_to_print" },
    { id: "print", shortLabel: "Print/Emb", unit: "print-emb", jobCode: "sewing_to_print" },
    { id: "wash", shortLabel: "Wash", unit: "wash", jobCode: "sewing_print_to_wash" },
    { id: "finish", shortLabel: "Finish", unit: "garments", jobCode: "wash_to_finishing" },
    { id: "fg", shortLabel: "FG", unit: "core", jobCode: "finishing_to_fg" },
    { id: "ship", shortLabel: "Ship", unit: "logistics", jobCode: "fg_to_shipment" },
  ];

  const loopNodes: LoopDashboardNode[] = nodeDefs.map((nd) => {
    const j = byCode.get(nd.jobCode);
    const topStuck = j?.stuckFlags?.[0];
    return {
      id: nd.id,
      shortLabel: nd.shortLabel,
      unit: nd.unit,
      completionPct: j ? j.completionPct : 0,
      requiredQty: j ? j.requiredQty : 0,
      issuedQty: j ? j.issuedQty : 0,
      inTransitQty: j ? j.inTransitQty : 0,
      receivedQty: j ? j.receivedQty : 0,
      rejectedQty: j ? j.qcRejectedReworkQty : 0,
      balanceQty: j ? j.balanceQty : 0,
      uom: j ? j.uom : "Pcs",
      tnaDate: j ? j.tnaDate : order.shipDate,
      agingDays: j ? r2(j.agingHours / 24) : 0,
      responsiblePerson: j ? j.responsiblePerson : "Unit Lead",
      waitingText:
        topStuck?.label ||
        (j && j.requiredQty > 0 && j.receivedQty < j.requiredQty ? j.waitingFlagLabel : undefined),
      stuckSeverity: topStuck?.severity,
      primaryJobCode: nd.jobCode,
    };
  });

  const activeLoopNodes = loopNodes.filter((n) => n.requiredQty > 0);
  const overallCompletionPct =
    activeLoopNodes.length > 0
      ? Math.round(
          activeLoopNodes.reduce((s, n) => s + n.completionPct, 0) / activeLoopNodes.length
        )
      : 0;

  const bottleneckNode =
    activeLoopNodes
      .filter((n) => n.completionPct < 100)
      .sort((a, b) => a.completionPct - b.completionPct)[0] || null;

  // Stuck Rule Counters
  const stuckSummary: Record<StuckRuleCode, number> = {
    BLOCKED: 0,
    IN_TRANSIT_STUCK: 0,
    QUALITY_STUCK: 0,
    PARTIAL_FLOW_STUCK: 0,
    DOWNSTREAM_IDLE: 0,
    STORE_HOLD: 0,
    VENDOR_NOT_ACK: 0,
    VENDOR_STUCK: 0,
  };
  for (const j of jobs) {
    for (const f of j.stuckFlags) {
      stuckSummary[f.code] = (stuckSummary[f.code] || 0) + 1;
    }
  }

  // Cutting Unit 4-Tab View: Requisition | Received | Issued to Lay | Balance (Color-wise)
  const f2c = byCode.get("fabric_store_to_cutting");
  const c2i = byCode.get("cutting_to_input");
  const totalMatrixQty = Math.max(
    1,
    (order.colorSizeMatrix || []).reduce((s, r) => s + (r.rowTotal || 0), 0)
  );
  const fabReqTotal = f2c?.requiredQty || order.bom?.fabricRequirementKg || 0;
  const colorRows = (order.colorSizeMatrix || []).map((row) => {
    const share = (row.rowTotal || 0) / totalMatrixQty;
    const requisitionKg = r2(fabReqTotal * share);
    const matchingLots = (f2c?.lots || []).filter((l) =>
      l.color.toLowerCase().includes(row.color.toLowerCase())
    );
    const receivedKg =
      matchingLots.length > 0
        ? r2(matchingLots.reduce((s, l) => s + (l.receivedQty || 0), 0))
        : r2((f2c?.receivedQty || 0) * share);
    const cutShare =
      order.orderQty > 0 ? Math.min(1, (c2i?.issuedQty || 0) / order.orderQty) : 0;
    const issuedToLayKg = r2(Math.min(receivedKg, requisitionKg * cutShare));
    const balanceKg = r2(Math.max(0, requisitionKg - receivedKg));
    const status: "Full Fabric" | "Partial Fabric" | "Fabric Waiting" =
      receivedKg >= requisitionKg * 0.99
        ? "Full Fabric"
        : receivedKg > 0
          ? "Partial Fabric"
          : "Fabric Waiting";
    return { color: row.color, requisitionKg, receivedKg, issuedToLayKg, balanceKg, status };
  });

  const cuttingTabs: CuttingFourTabSummary = {
    colorRows,
    totalRequisitionKg: r2(colorRows.reduce((s, r) => s + r.requisitionKg, 0)),
    totalReceivedKg: r2(colorRows.reduce((s, r) => s + r.receivedKg, 0)),
    totalIssuedToLayKg: r2(colorRows.reduce((s, r) => s + r.issuedToLayKg, 0)),
    totalBalanceKg: r2(colorRows.reduce((s, r) => s + r.balanceKg, 0)),
    blockedByTna: Boolean(f2c && f2c.daysToTna <= 0 && f2c.receivedQty < f2c.requiredQty),
  };

  const totalLots = jobs.reduce((s, j) => s + j.lots.length, 0);
  const qrLots = jobs.reduce((s, j) => s + j.lots.filter((l) => Boolean(l.barcodeQr)).length, 0);
  const inTransitCount = jobs.filter((j) => j.inTransitQty > 0).length;

  const checklistStatus = [
    { id: "sod", label: "Separate Issue & Receive (SoD Enforced)", active: true, metric: "Server-Locked" },
    { id: "intransit", label: "In-Transit Bin Active per Unit", active: true, metric: `${inTransitCount} active bin(s)` },
    { id: "lot", label: "Mandatory Lot / Bundle / Roll No", active: true, metric: `${totalLots} tracked lot(s)` },
    { id: "cumul", label: "Order-Level + Lot-Level Cumulative Balance", active: true, metric: `${jobs.length} gates` },
    { id: "reject", label: "Dedicated Reject / Rework Sub-Balance", active: true, metric: "3-Way Balance" },
    { id: "tna", label: "Mandatory TNA Date on Every Transfer Job", active: true, metric: "15/15 TNA Set" },
    { id: "aging", label: "Aging & SLA 6-Rule Stuck Point Escalation", active: true, metric: "Live Rule Engine" },
    { id: "reverse", label: "Reverse Return Loop Support (Print→Sew / Return)", active: true, metric: "Active" },
    { id: "subcon", label: "Subcontract Vendor Outstanding Ledger", active: true, metric: "3 Vendor Loops" },
    { id: "qr", label: "Barcode / QR Scan Receive Verification", active: true, metric: `${qrLots}/${totalLots} QR Tagged` },
  ];

  return {
    orderId: order.id,
    orderNo: order.orderNo,
    buyer: order.buyer,
    styleNo: order.styleNo,
    orderQty: order.orderQty,
    shipDate: order.shipDate,
    overallCompletionPct,
    bottleneckNode,
    loopNodes,
    jobs,
    cuttingTabs,
    stuckSummary,
    checklistStatus,
  };
}

/**
 * Upstream Issue / Partial Lot Dispatch -> moves goods into In-Transit Bin.
 */
export async function issueRdbTransferLot(
  db: any,
  jobId: string,
  payload: {
    lotNo: string;
    challanNo?: string;
    color?: string;
    sizeSummary?: string;
    issuedQty: number;
    vendorName?: string;
  },
  actor: string
): Promise<RdbTransferJob> {
  const job = (await db.getDoc(RDB_COL, jobId).catch(() => null)) as RdbTransferJob | null;
  if (!job) throw new Error("Transfer Job not found");

  const lotNo = String(payload.lotNo || "").trim();
  const qty = r2(Number(payload.issuedQty) || 0);
  if (!lotNo) throw new Error("Mandatory Lot / Bundle / Roll No is required for mismatch-proof dispatch.");
  if (qty <= 0) throw new Error("Issued quantity must be greater than 0.");

  const now = new Date().toISOString();
  const lotId = `lot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const challanNo =
    String(payload.challanNo || "").trim() ||
    `${job.code.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-5)}`;
  const barcodeQr = `QR-${job.orderNo}-${lotNo.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}`;

  const newLot: TransferLot = {
    lotId,
    lotNo,
    barcodeQr,
    challanNo,
    color: String(payload.color || "Standard").trim(),
    sizeSummary: String(payload.sizeSummary || "Assorted").trim(),
    issuedQty: qty,
    issuedBy: actor,
    issuedAt: now,
    vendorName: job.isSubcontract ? String(payload.vendorName || "Approved Subcontract Vendor").trim() : undefined,
    receivedQty: 0,
    qcAcceptedQty: 0,
    qcRejectedQty: 0,
    reworkQty: 0,
    status: job.isSubcontract ? "Vendor Processing" : "In-Transit",
  };

  const updated = evaluateRdbTransferJob({
    ...job,
    requiredQty: job.requiredQty > 0 ? job.requiredQty : qty,
    lots: [...(job.lots || []), newLot],
    updatedAt: now,
  });

  await db.setDoc(RDB_COL, job.id, updated);
  await db
    .setDoc("erp_suite_audit", `aud-rdb-iss-${Date.now()}`, {
      id: `aud-rdb-iss-${Date.now()}`,
      action: "RDB_LOT_ISSUED",
      modulePath: `/rdb/${job.code}`,
      referenceCode: `${job.orderNo} / ${challanNo}`,
      actor,
      details: `Issued ${qty} ${job.uom} (Lot: ${lotNo}, QR: ${barcodeQr}) from ${job.fromLabel} -> ${job.toLabel} [In-Transit Bin].`,
      timestamp: now,
    })
    .catch(() => {});

  return updated;
}

/**
 * Subcontract Vendor Acknowledge Receipt
 */
export async function acknowledgeSubcontractLot(
  db: any,
  jobId: string,
  lotId: string,
  vendorBillRef: string,
  actor: string
): Promise<RdbTransferJob> {
  const job = (await db.getDoc(RDB_COL, jobId).catch(() => null)) as RdbTransferJob | null;
  if (!job) throw new Error("Transfer Job not found");
  const now = new Date().toISOString();
  const nextLots = (job.lots || []).map((l) =>
    l.lotId === lotId
      ? {
          ...l,
          vendorAckAt: now,
          vendorAckBy: actor,
          vendorBillRef: String(vendorBillRef || l.vendorBillRef || "").trim(),
          status: "Vendor Processing" as TransferLotStatus,
        }
      : l
  );
  const updated = evaluateRdbTransferJob({ ...job, lots: nextLots, updatedAt: now });
  await db.setDoc(RDB_COL, job.id, updated);
  return updated;
}

/**
 * Downstream Receive Confirmation (with Segregation of Duties & optional Barcode/QR verification).
 * Moves lot OUT of In-Transit Bin into Received!
 */
export async function receiveRdbTransferLot(
  db: any,
  jobId: string,
  lotId: string,
  payload: {
    receivedQty: number;
    scannedQr?: string;
    superAdminDualSignoff?: boolean;
  },
  actor: string,
  isSuperAdmin: boolean
): Promise<RdbTransferJob> {
  const job = (await db.getDoc(RDB_COL, jobId).catch(() => null)) as RdbTransferJob | null;
  if (!job) throw new Error("Transfer Job not found");

  const target = (job.lots || []).find((l) => l.lotId === lotId);
  if (!target) throw new Error("Transfer Lot not found");

  // Segregation of Duties: Issuer and Receiver cannot be the same user!
  const sameUser = String(target.issuedBy || "").trim().toLowerCase() === String(actor || "").trim().toLowerCase();
  if (sameUser && !(isSuperAdmin && payload.superAdminDualSignoff)) {
    throw new Error(
      `Segregation of Duties (SoD): Lot "${target.lotNo}" was issued by "${target.issuedBy}". A different downstream receiver must confirm receipt.`
    );
  }

  const recvQty = r2(Number(payload.receivedQty) || 0);
  if (recvQty <= 0) throw new Error("Received quantity must be greater than 0.");

  const qrScanned = Boolean(
    payload.scannedQr &&
      payload.scannedQr.trim().toUpperCase() === target.barcodeQr.toUpperCase()
  );
  const now = new Date().toISOString();

  const nextLots = (job.lots || []).map((l) =>
    l.lotId === lotId
      ? {
          ...l,
          receivedQty: recvQty,
          receivedBy: actor,
          receivedAt: now,
          qrScanned: qrScanned || l.qrScanned,
          dualSignoffOverride: sameUser && isSuperAdmin && Boolean(payload.superAdminDualSignoff),
          status: "Received - Pending QC" as TransferLotStatus,
        }
      : l
  );

  const updated = evaluateRdbTransferJob({ ...job, lots: nextLots, updatedAt: now });
  await db.setDoc(RDB_COL, job.id, updated);

  await db
    .setDoc("erp_suite_audit", `aud-rdb-rcv-${Date.now()}`, {
      id: `aud-rdb-rcv-${Date.now()}`,
      action: "RDB_LOT_RECEIVED",
      modulePath: `/rdb/${job.code}`,
      referenceCode: `${job.orderNo} / ${target.challanNo}`,
      actor,
      details: `Received ${recvQty} ${job.uom} (Lot: ${target.lotNo}, QR Scanned: ${qrScanned ? "YES" : "Manual"}) at ${job.toLabel}.${sameUser ? " [Super Admin Dual-Signoff Audited]" : ""}`,
      timestamp: now,
    })
    .catch(() => {});

  return updated;
}

/**
 * Downstream QC Entry (Accepted / Rejected / Rework) — computes Quality Balance & triggers QUALITY_STUCK if needed.
 */
export async function recordRdbLotQc(
  db: any,
  jobId: string,
  lotId: string,
  payload: {
    qcAcceptedQty: number;
    qcRejectedQty?: number;
    reworkQty?: number;
    qcRemarks?: string;
  },
  actor: string
): Promise<RdbTransferJob> {
  const job = (await db.getDoc(RDB_COL, jobId).catch(() => null)) as RdbTransferJob | null;
  if (!job) throw new Error("Transfer Job not found");

  const target = (job.lots || []).find((l) => l.lotId === lotId);
  if (!target) throw new Error("Transfer Lot not found");
  if (target.receivedQty <= 0) {
    throw new Error("Receive confirmation must be completed before QC entry.");
  }

  const acc = Math.max(0, r2(Number(payload.qcAcceptedQty) || 0));
  const rej = Math.max(0, r2(Number(payload.qcRejectedQty) || 0));
  const rew = Math.max(0, r2(Number(payload.reworkQty) || 0));
  const now = new Date().toISOString();

  const lotStatus: TransferLotStatus =
    rej + rew > 0 && acc < target.receivedQty ? "Rejected-Pending" : "QC Completed";

  const nextLots = (job.lots || []).map((l) =>
    l.lotId === lotId
      ? {
          ...l,
          qcAcceptedQty: acc,
          qcRejectedQty: rej,
          reworkQty: rew,
          qcBy: actor,
          qcAt: now,
          qcRemarks: String(payload.qcRemarks || "").trim(),
          status: lotStatus,
        }
      : l
  );

  const updated = evaluateRdbTransferJob({ ...job, lots: nextLots, updatedAt: now });
  await db.setDoc(RDB_COL, job.id, updated);
  return updated;
}

/**
 * Update Transfer Job Gate Settings (TNA Date, SLA Hours, Downstream Idle Flag, Store Hold Release, Required Qty)
 */
export async function updateRdbJobFlags(
  db: any,
  jobId: string,
  patch: Partial<
    Pick<
      RdbTransferJob,
      | "tnaDate"
      | "slaHours"
      | "rejectThresholdPct"
      | "downstreamCapacityFree"
      | "issuedForwardToNext"
      | "requiredQty"
      | "responsiblePerson"
    >
  >
): Promise<RdbTransferJob> {
  const job = (await db.getDoc(RDB_COL, jobId).catch(() => null)) as RdbTransferJob | null;
  if (!job) throw new Error("Transfer Job not found");

  const updated = evaluateRdbTransferJob({
    ...job,
    tnaDate: patch.tnaDate ? String(patch.tnaDate).trim() : job.tnaDate,
    slaHours: patch.slaHours !== undefined ? Math.max(1, Number(patch.slaHours) || 24) : job.slaHours,
    rejectThresholdPct:
      patch.rejectThresholdPct !== undefined
        ? Math.max(0.5, Number(patch.rejectThresholdPct) || 3)
        : job.rejectThresholdPct,
    downstreamCapacityFree:
      patch.downstreamCapacityFree !== undefined
        ? Boolean(patch.downstreamCapacityFree)
        : job.downstreamCapacityFree,
    issuedForwardToNext:
      patch.issuedForwardToNext !== undefined
        ? Boolean(patch.issuedForwardToNext)
        : job.issuedForwardToNext,
    requiredQty:
      patch.requiredQty !== undefined ? Math.max(0, r2(Number(patch.requiredQty) || 0)) : job.requiredQty,
    responsiblePerson:
      patch.responsiblePerson !== undefined
        ? String(patch.responsiblePerson || "").trim()
        : job.responsiblePerson,
    updatedAt: new Date().toISOString(),
  });

  await db.setDoc(RDB_COL, job.id, updated);
  return updated;
}
