/**
 * Merchandising Order Booking & 13-Stage Configurable Process Routing Engine
 *
 * Full traceable chain from Order Booking -> Closing & Costing:
 *  1. Order Booking (Merchandising)
 *  2. Yarn Planning & Store
 *  3. Knitting
 *  4. Dyeing / Finishing (Fabric)
 *  [Optional: Fabric Print -> Print/Emb Unit before Fabric Store]
 *  5. Fabric Store
 *  6. Cutting
 *  7. Input / Trims Store
 *  [Optional: Panel Print/Emb -> Print/Emb Unit BEFORE Sewing]
 *  8. Sewing
 *  [Optional: Garment Print/Emb -> Print/Emb Unit AFTER Sewing]
 *  [Optional: Wash Unit -> Garment Wash AFTER Sewing / Print]
 *  11. Finishing, QC & Packing
 *  12. Final Shipment
 *  13. Closing & Costing
 */
import type { PrimaryErpModule } from "../lib/rbac.js";

export type PrintEmbPlacement = "none" | "fabric_print" | "panel_print" | "garment_print";
export type ProcessExecutionMode = "in-house" | "subcontract";
export type StageStatus = "Pending" | "In Progress" | "Completed" | "Hold";
export type OrderLifecycleStatus =
  | "Booked"
  | "In Production"
  | "Ready for Shipment"
  | "Shipped"
  | "Closed";

export type MasterStageKey =
  | "order_booking"
  | "yarn_planning"
  | "knitting"
  | "dyeing_finishing"
  | "fabric_store"
  | "cutting"
  | "input_trims"
  | "sewing"
  | "print_emb"
  | "wash_unit"
  | "finishing_packing"
  | "final_shipment"
  | "closing_costing";

export interface OrderProcessRouting {
  printEmbPlacement: PrintEmbPlacement;
  printEmbType: string;
  washEnabled: boolean;
  washType: string;
  knittingMode: ProcessExecutionMode;
  dyeingMode: ProcessExecutionMode;
  printEmbMode: ProcessExecutionMode;
  washMode: ProcessExecutionMode;
}

export interface ColorSizeBreakdownRow {
  color: string;
  sizes: Record<string, number>;
  rowTotal: number;
}

export interface OrderPlannedCosting {
  fabricPerPc: number;
  trimPerPc: number;
  cmPerPc: number;
  printEmbPerPc: number;
  washPerPc: number;
  overheadPerPc: number;
  marginPerPc: number;
  totalCostPerPc: number;
  fobPerPc: number;
  marginPct: number;
}

export interface OrderActualCosting {
  yarnUsd: number;
  fabricUsd: number;
  trimUsd: number;
  printEmbUsd: number;
  washUsd: number;
  sewingCmUsd: number;
  subcontractUsd: number;
  laborOverheadUsd: number;
  totalActualUsd: number;
  totalPlannedUsd: number;
  varianceUsd: number;
  revenueUsd: number;
  netProfitUsd: number;
  actualMarginPct: number;
}

export interface TrimBomItem {
  id: string;
  name: string;
  uom: string;
  consPerPc: number;
  totalReq: number;
  bookedQty: number;
  receivedQty: number;
  supplier: string;
}

export interface OrderBom {
  fabricType: string;
  fabricGsm: number;
  fabricConsKgPerDoz: number;
  processLossPct: number;
  fabricRequirementKg: number;
  yarnRequirementKg: number;
  trims: TrimBomItem[];
}

export interface TnaMilestone {
  id: string;
  stageKey: MasterStageKey;
  milestone: string;
  plannedDate: string;
  actualDate?: string;
  ownerUnit: PrimaryErpModule;
  status: "Pending" | "In Progress" | "Done" | "Delayed";
}

export interface RoutedStageState {
  stageKey: MasterStageKey;
  stageNumber: number;
  label: string;
  shortLabel: string;
  unit: PrimaryErpModule;
  placementNote?: string;
  executionMode?: ProcessExecutionMode;
  status: StageStatus;
  inputQty: number;
  outputQty: number;
  lossOrRejectQty: number;
  reworkQty: number;
  uom: string;
  actualCostUsd: number;
  referenceDoc: string;
  updatedBy: string;
  updatedAt: string;
  details: Record<string, any>;
}

export interface MerchandisingOrder {
  id: string;
  orderNo: string;
  buyerPoNo: string;
  buyer: string;
  styleNo: string;
  season: string;
  orderQty: number;
  shipDate: string;
  fobPriceUsd: number;
  status: OrderLifecycleStatus;
  sizeColumns: string[];
  colorSizeMatrix: ColorSizeBreakdownRow[];
  routing: OrderProcessRouting;
  plannedCosting: OrderPlannedCosting;
  actualCosting: OrderActualCosting;
  bom: OrderBom;
  tna: TnaMilestone[];
  stages: RoutedStageState[];
  currentStageKey: MasterStageKey;
  closingSummary?: {
    lcSettled: boolean;
    lcRef: string;
    onTimeDelivery: boolean;
    defectPct: number;
    archivedToDataBank: boolean;
    closedAt: string;
    closedBy: string;
    reviewNotes: string;
  };
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

const ORDERS_COL = "merchandising_orders";

function nowIso(): string {
  return new Date().toISOString();
}

function addDays(baseIsoDate: string, offsetDays: number): string {
  const base = new Date(baseIsoDate);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date(Date.now() + offsetDays * 86400000);
    return fallback.toISOString().slice(0, 10);
  }
  const next = new Date(base.getTime() + offsetDays * 86400000);
  return next.toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function computePlannedCosting(raw: Partial<OrderPlannedCosting>, fobOverride?: number): OrderPlannedCosting {
  const fabricPerPc = Math.max(0, round2(Number(raw.fabricPerPc) || 0));
  const trimPerPc = Math.max(0, round2(Number(raw.trimPerPc) || 0));
  const cmPerPc = Math.max(0, round2(Number(raw.cmPerPc) || 0));
  const printEmbPerPc = Math.max(0, round2(Number(raw.printEmbPerPc) || 0));
  const washPerPc = Math.max(0, round2(Number(raw.washPerPc) || 0));
  const overheadPerPc = Math.max(0, round2(Number(raw.overheadPerPc) || 0));
  const totalCostPerPc = round2(
    fabricPerPc + trimPerPc + cmPerPc + printEmbPerPc + washPerPc + overheadPerPc
  );

  let marginPerPc = round2(Number(raw.marginPerPc) || 0);
  let fobPerPc = round2(Number(fobOverride ?? raw.fobPerPc) || 0);
  if (fobPerPc > 0) {
    marginPerPc = round2(fobPerPc - totalCostPerPc);
  } else {
    fobPerPc = round2(totalCostPerPc + marginPerPc);
  }
  const marginPct = fobPerPc > 0 ? round2((marginPerPc / fobPerPc) * 100) : 0;

  return {
    fabricPerPc,
    trimPerPc,
    cmPerPc,
    printEmbPerPc,
    washPerPc,
    overheadPerPc,
    marginPerPc,
    totalCostPerPc,
    fobPerPc,
    marginPct,
  };
}

export function computeBom(
  orderQty: number,
  rawBom?: Partial<OrderBom>
): OrderBom {
  const fabricType = String(rawBom?.fabricType || "100% Cotton Single Jersey").trim();
  const fabricGsm = Math.max(80, Number(rawBom?.fabricGsm) || 220);
  const fabricConsKgPerDoz = Math.max(0.5, round2(Number(rawBom?.fabricConsKgPerDoz) || 2.8));
  const processLossPct = Math.max(0, Math.min(30, round2(Number(rawBom?.processLossPct) || 8)));
  const fabricRequirementKg = round2((orderQty / 12) * fabricConsKgPerDoz);
  const yarnRequirementKg = round2(fabricRequirementKg * (1 + processLossPct / 100));

  const defaultTrims: TrimBomItem[] = [
    { id: "trm-label", name: "Main & Care Label", uom: "Pcs", consPerPc: 2, totalReq: orderQty * 2, bookedQty: orderQty * 2, receivedQty: 0, supplier: "Avery Dennison BD" },
    { id: "trm-thread", name: "Sewing Thread (40/2 Spun Poly)", uom: "Cones", consPerPc: 0.04, totalReq: Math.ceil(orderQty * 0.04), bookedQty: Math.ceil(orderQty * 0.04), receivedQty: 0, supplier: "Coats Bangladesh" },
    { id: "trm-poly", name: "Individual Poly Bag", uom: "Pcs", consPerPc: 1.02, totalReq: Math.ceil(orderQty * 1.02), bookedQty: Math.ceil(orderQty * 1.02), receivedQty: 0, supplier: "Bengal Poly & Pack" },
    { id: "trm-carton", name: "Export Master Carton (24 Pcs/Ctn)", uom: "Ctns", consPerPc: 1 / 24, totalReq: Math.ceil(orderQty / 24), bookedQty: Math.ceil(orderQty / 24), receivedQty: 0, supplier: "KDS Packaging" },
  ];

  const trims =
    Array.isArray(rawBom?.trims) && rawBom.trims.length > 0
      ? rawBom.trims.map((t, idx) => {
          const consPerPc = Math.max(0, Number(t.consPerPc) || 1);
          const totalReq = Math.ceil(Number(t.totalReq) || orderQty * consPerPc);
          return {
            id: String(t.id || `trm-${idx + 1}`),
            name: String(t.name || `Trim ${idx + 1}`).trim(),
            uom: String(t.uom || "Pcs").trim(),
            consPerPc,
            totalReq,
            bookedQty: Number(t.bookedQty ?? totalReq) || 0,
            receivedQty: Number(t.receivedQty) || 0,
            supplier: String(t.supplier || "Approved Trim Vendor").trim(),
          };
        })
      : defaultTrims;

  return {
    fabricType,
    fabricGsm,
    fabricConsKgPerDoz,
    processLossPct,
    fabricRequirementKg,
    yarnRequirementKg,
    trims,
  };
}

/**
 * Dynamically builds the ordered 13-stage Master Flow Chain based on the order's
 * Print/Emb placement (Fabric Print / Panel Print Pre-Sewing / Garment Print Post-Sewing / None)
 * and Garment Wash enablement.
 */
export function buildRoutedStages(
  orderQty: number,
  bom: OrderBom,
  routing: OrderProcessRouting,
  planned: OrderPlannedCosting,
  actor: string,
  existingStages?: RoutedStageState[]
): RoutedStageState[] {
  const existingMap = new Map<MasterStageKey, RoutedStageState>();
  for (const s of existingStages || []) {
    existingMap.set(s.stageKey, s);
  }

  const now = nowIso();
  const makeStage = (
    stageKey: MasterStageKey,
    label: string,
    shortLabel: string,
    unit: PrimaryErpModule,
    uom: string,
    defaults: Partial<RoutedStageState> = {}
  ): RoutedStageState => {
    const prev = existingMap.get(stageKey);
    if (prev) {
      return {
        ...prev,
        label,
        shortLabel,
        unit,
        placementNote: defaults.placementNote ?? prev.placementNote,
        executionMode: defaults.executionMode ?? prev.executionMode,
      };
    }
    return {
      stageKey,
      stageNumber: 0,
      label,
      shortLabel,
      unit,
      placementNote: defaults.placementNote,
      executionMode: defaults.executionMode,
      status: defaults.status || "Pending",
      inputQty: defaults.inputQty ?? 0,
      outputQty: defaults.outputQty ?? 0,
      lossOrRejectQty: defaults.lossOrRejectQty ?? 0,
      reworkQty: defaults.reworkQty ?? 0,
      uom,
      actualCostUsd: defaults.actualCostUsd ?? 0,
      referenceDoc: defaults.referenceDoc || "",
      updatedBy: actor,
      updatedAt: now,
      details: defaults.details || {},
    };
  };

  const chain: RoutedStageState[] = [];

  // 1. Order Booking (Merchandising)
  chain.push(
    makeStage("order_booking", "Order Booking (Merchandising)", "Order Booking", "core", "Pcs", {
      status: "Completed",
      inputQty: orderQty,
      outputQty: orderQty,
      referenceDoc: "Buyer PO Confirmed",
      details: {
        bomBooked: true,
        tnaLocked: true,
        routingConfigured: true,
      },
    })
  );

  // 2. Yarn Planning & Store
  chain.push(
    makeStage("yarn_planning", "Yarn Planning & Store", "Yarn Store", "textile", "Kg", {
      status: "In Progress",
      inputQty: bom.yarnRequirementKg,
      outputQty: 0,
      details: {
        requiredKg: bom.yarnRequirementKg,
        spinnerPoNo: "",
        grnReceivedKg: 0,
        lotBatchNo: "",
        issuedToKnittingKg: 0,
      },
    })
  );

  // 3. Knitting
  chain.push(
    makeStage("knitting", "Knitting", "Knitting", "textile", "Kg", {
      executionMode: routing.knittingMode,
      details: {
        knittingOrderNo: "",
        yarnIssuedKg: 0,
        greigeReceivedKg: 0,
        lossWasteKg: 0,
        rollCount: 0,
      },
    })
  );

  // 4. Dyeing / Finishing (Fabric)
  chain.push(
    makeStage("dyeing_finishing", "Dyeing / Fabric Finishing", "Dyeing & Finish", "textile", "Kg", {
      executionMode: routing.dyeingMode,
      details: {
        dyeingOrderNo: "",
        colorIssuedKg: 0,
        finishedReceivedKg: 0,
        dyeLossKg: 0,
        rejectionKg: 0,
        reworkKg: 0,
      },
    })
  );

  // Optional Placement A: Fabric Print (Before Fabric Store)
  if (routing.printEmbPlacement === "fabric_print") {
    chain.push(
      makeStage("print_emb", "Print / Embroidery Unit (Fabric Print)", "Fabric Print", "print-emb", "Kg", {
        placementNote: "Fabric Print — Before Fabric Store",
        executionMode: routing.printEmbMode,
        details: {
          placement: "fabric_print",
          printType: routing.printEmbType || "All-Over Print (AOP)",
          challanNo: "",
          inkThreadChemCostUsd: 0,
          chargePerPcUsd: planned.printEmbPerPc,
          reprintQty: 0,
        },
      })
    );
  }

  // 5. Fabric Store
  chain.push(
    makeStage("fabric_store", "Fabric Store", "Fabric Store", "textile", "Kg", {
      details: {
        stockRolls: 0,
        stockKg: 0,
        issuedToCuttingKg: 0,
        remnantShortageKg: 0,
      },
    })
  );

  // 6. Cutting
  chain.push(
    makeStage("cutting", "Cutting", "Cutting", "garments", "Pcs", {
      details: {
        layPlanNo: "",
        fabricIssuedKg: 0,
        cutPanelsPcs: 0,
        cutToSewRatioPct: 100,
        issuedToInputPcs: 0,
      },
    })
  );

  // 7. Input / Trims Store
  chain.push(
    makeStage("input_trims", "Input / Trims Store", "Input & Trims", "garments", "Sets", {
      details: {
        trimPoRef: "",
        grnStatus: "Pending",
        kittedSetsPcs: 0,
        shortageRemarks: "None",
      },
    })
  );

  // Optional Placement B: Panel Print / Embroidery (After Cutting/Input, BEFORE Sewing)
  if (routing.printEmbPlacement === "panel_print") {
    chain.push(
      makeStage("print_emb", "Print / Embroidery Unit (Panel)", "Panel Print/Emb", "print-emb", "Pcs", {
        placementNote: "Panel Print/Emb — After Cutting, Before Sewing",
        executionMode: routing.printEmbMode,
        details: {
          placement: "panel_print",
          printType: routing.printEmbType || "Chest Panel Screen Print / Embroidery",
          challanNo: "",
          inkThreadChemCostUsd: 0,
          chargePerPcUsd: planned.printEmbPerPc,
          reprintQty: 0,
        },
      })
    );
  }

  // 8. Sewing
  const nextAfterSewing =
    routing.printEmbPlacement === "garment_print"
      ? "Print/Emb Unit (Garment)"
      : routing.washEnabled
        ? "Wash Unit"
        : "Finishing, QC & Packing";

  chain.push(
    makeStage("sewing", "Sewing", "Sewing", "garments", "Pcs", {
      details: {
        lineNo: "Line 01-04",
        dailyInputPcs: 0,
        outputPcs: 0,
        defectPcs: 0,
        wipPcs: 0,
        efficiencyPct: 0,
        nextTarget: nextAfterSewing,
      },
    })
  );

  // Optional Placement C: Garment Print / Embroidery (AFTER Sewing, BEFORE Wash/Finishing)
  if (routing.printEmbPlacement === "garment_print") {
    chain.push(
      makeStage("print_emb", "Print / Embroidery Unit (Garment)", "Garment Print/Emb", "print-emb", "Pcs", {
        placementNote: "Garment Print/Emb — After Sewing, Before Wash/Finishing",
        executionMode: routing.printEmbMode,
        details: {
          placement: "garment_print",
          printType: routing.printEmbType || "Garment Chest Print / Embroidery",
          challanNo: "",
          inkThreadChemCostUsd: 0,
          chargePerPcUsd: planned.printEmbPerPc,
          reprintQty: 0,
        },
      })
    );
  }

  // 10. Wash Unit (Garment Wash — After Sewing / Print, Before Finishing)
  if (routing.washEnabled) {
    chain.push(
      makeStage("wash_unit", "Wash Unit (Garment Wash)", "Wash Unit", "wash", "Pcs", {
        placementNote: "Garment Wash — After Sewing, Before Finishing",
        executionMode: routing.washMode,
        details: {
          washOrderNo: "",
          washType: routing.washType || "Enzyme + Silicon Softener",
          recipeRef: "",
          chemicalCostUsd: 0,
          shrinkagePct: 0,
          washChargePerPcUsd: planned.washPerPc,
        },
      })
    );
  }

  // 11. Finishing, QC & Packing
  chain.push(
    makeStage("finishing_packing", "Finishing, QC & Packing", "Finishing & Pack", "garments", "Pcs", {
      details: {
        checkedPcs: 0,
        qcPassPcs: 0,
        qcFailPcs: 0,
        cartonCount: 0,
        uccLabelRange: "",
        fgStockTransferPcs: 0,
      },
    })
  );

  // 12. Final Shipment
  chain.push(
    makeStage("final_shipment", "Final Shipment", "Final Shipment", "logistics", "Pcs", {
      details: {
        commercialInvoiceNo: "",
        packingListNo: "",
        blAwbNo: "",
        lcRef: "",
        shipmentDate: "",
        fgStockDeducted: false,
      },
    })
  );

  // 13. Closing & Costing
  chain.push(
    makeStage("closing_costing", "Closing & Costing", "Closing & Costing", "core", "USD", {
      details: {
        lcSettled: false,
        onTimeDelivery: true,
        defectPct: 0,
        archivedToDataBank: false,
      },
    })
  );

  return chain.map((stage, index) => ({
    ...stage,
    stageNumber: index + 1,
  }));
}

export function buildAutoTna(shipDate: string, stages: RoutedStageState[]): TnaMilestone[] {
  const total = stages.length;
  return stages.map((st, idx) => {
    // Space milestones evenly from -45 days before shipDate up to +3 days (closing)
    const offset =
      st.stageKey === "closing_costing"
        ? 3
        : st.stageKey === "final_shipment"
          ? 0
          : -Math.max(2, Math.round(((total - 2 - idx) / Math.max(1, total - 2)) * 45));
    return {
      id: `tna-${st.stageKey}`,
      stageKey: st.stageKey,
      milestone: `${idx + 1}. ${st.label}`,
      plannedDate: addDays(shipDate, offset),
      ownerUnit: st.unit,
      status: st.status === "Completed" ? "Done" : st.status === "In Progress" ? "In Progress" : "Pending",
    };
  });
}

export function recomputeActualCosting(
  orderQty: number,
  planned: OrderPlannedCosting,
  stages: RoutedStageState[]
): OrderActualCosting {
  const byKey = new Map(stages.map((s) => [s.stageKey, s]));
  const yarnUsd = round2(byKey.get("yarn_planning")?.actualCostUsd || 0);
  const fabricUsd = round2(
    (byKey.get("knitting")?.actualCostUsd || 0) +
      (byKey.get("dyeing_finishing")?.actualCostUsd || 0) +
      (byKey.get("fabric_store")?.actualCostUsd || 0)
  );
  const trimUsd = round2(byKey.get("input_trims")?.actualCostUsd || 0);
  const printEmbUsd = round2(byKey.get("print_emb")?.actualCostUsd || 0);
  const washUsd = round2(byKey.get("wash_unit")?.actualCostUsd || 0);
  const sewingCmUsd = round2(
    (byKey.get("cutting")?.actualCostUsd || 0) +
      (byKey.get("sewing")?.actualCostUsd || 0) +
      (byKey.get("finishing_packing")?.actualCostUsd || 0)
  );
  const subcontractUsd = round2(
    stages
      .filter((s) => s.executionMode === "subcontract")
      .reduce((acc, s) => acc + (Number(s.details?.subcontractExtraUsd) || 0), 0)
  );
  const laborOverheadUsd = round2(
    (byKey.get("final_shipment")?.actualCostUsd || 0) +
      (byKey.get("closing_costing")?.actualCostUsd || 0)
  );

  const totalActualUsd = round2(
    yarnUsd +
      fabricUsd +
      trimUsd +
      printEmbUsd +
      washUsd +
      sewingCmUsd +
      subcontractUsd +
      laborOverheadUsd
  );
  const totalPlannedUsd = round2(planned.totalCostPerPc * orderQty);
  const revenueUsd = round2(planned.fobPerPc * orderQty);
  const varianceUsd = round2(totalActualUsd - totalPlannedUsd);
  const effectiveCost = totalActualUsd > 0 ? totalActualUsd : totalPlannedUsd;
  const netProfitUsd = round2(revenueUsd - effectiveCost);
  const actualMarginPct = revenueUsd > 0 ? round2((netProfitUsd / revenueUsd) * 100) : 0;

  return {
    yarnUsd,
    fabricUsd,
    trimUsd,
    printEmbUsd,
    washUsd,
    sewingCmUsd,
    subcontractUsd,
    laborOverheadUsd,
    totalActualUsd,
    totalPlannedUsd,
    varianceUsd,
    revenueUsd,
    netProfitUsd,
    actualMarginPct,
  };
}

function buildSeedOrders(): MerchandisingOrder[] {
  // Seed 1: Panel Print BEFORE Sewing + Garment Wash AFTER Sewing (H&M Heavyweight Hoodie)
  const routing1: OrderProcessRouting = {
    printEmbPlacement: "panel_print",
    printEmbType: "Chest Panel High-Density Print + Embroidery",
    washEnabled: true,
    washType: "Enzyme + Silicon Softener Wash",
    knittingMode: "in-house",
    dyeingMode: "in-house",
    printEmbMode: "in-house",
    washMode: "in-house",
  };
  const planned1 = computePlannedCosting({
    fabricPerPc: 3.15,
    trimPerPc: 0.72,
    cmPerPc: 1.45,
    printEmbPerPc: 0.65,
    washPerPc: 0.55,
    overheadPerPc: 0.48,
    fobPerPc: 8.5,
  });
  const qty1 = 24000;
  const bom1 = computeBom(qty1, {
    fabricType: "320 GSM 3-Thread Brushed Cotton Fleece",
    fabricGsm: 320,
    fabricConsKgPerDoz: 5.4,
    processLossPct: 7.5,
  });
  const stages1 = buildRoutedStages(qty1, bom1, routing1, planned1, "system").map((st) => {
    if (st.stageKey === "yarn_planning") {
      return {
        ...st,
        status: "Completed" as StageStatus,
        outputQty: bom1.yarnRequirementKg,
        actualCostUsd: 42800,
        referenceDoc: "YPO-2026-412 / GRN-882",
        details: {
          requiredKg: bom1.yarnRequirementKg,
          spinnerPoNo: "YPO-2026-412",
          grnReceivedKg: bom1.yarnRequirementKg,
          lotBatchNo: "LOT-SQ-30S-91",
          issuedToKnittingKg: bom1.yarnRequirementKg,
        },
      };
    }
    if (st.stageKey === "knitting") {
      return {
        ...st,
        status: "Completed" as StageStatus,
        inputQty: bom1.yarnRequirementKg,
        outputQty: 11240,
        lossOrRejectQty: 370,
        actualCostUsd: 11400,
        referenceDoc: "KNT-26-308 (458 Rolls)",
        details: { knittingOrderNo: "KNT-26-308", yarnIssuedKg: bom1.yarnRequirementKg, greigeReceivedKg: 11240, lossWasteKg: 370, rollCount: 458 },
      };
    }
    if (st.stageKey === "dyeing_finishing") {
      return {
        ...st,
        status: "Completed" as StageStatus,
        inputQty: 11240,
        outputQty: 10850,
        lossOrRejectQty: 390,
        reworkQty: 110,
        actualCostUsd: 20400,
        referenceDoc: "DYE-LOT-774 (Jet Black / Heather Grey)",
        details: { dyeingOrderNo: "DYE-LOT-774", colorIssuedKg: 11240, finishedReceivedKg: 10850, dyeLossKg: 390, rejectionKg: 0, reworkKg: 110 },
      };
    }
    if (st.stageKey === "fabric_store") {
      return {
        ...st,
        status: "Completed" as StageStatus,
        inputQty: 10850,
        outputQty: 10720,
        lossOrRejectQty: 130,
        actualCostUsd: 0,
        referenceDoc: "FAB-ISS-904",
        details: { stockRolls: 440, stockKg: 10850, issuedToCuttingKg: 10720, remnantShortageKg: 130 },
      };
    }
    if (st.stageKey === "cutting") {
      return {
        ...st,
        status: "Completed" as StageStatus,
        inputQty: 10720,
        outputQty: 24360,
        lossOrRejectQty: 120,
        actualCostUsd: 4800,
        referenceDoc: "CUT-LAY-26-119",
        details: { layPlanNo: "CUT-LAY-26-119", fabricIssuedKg: 10720, cutPanelsPcs: 24360, cutToSewRatioPct: 101.5, issuedToInputPcs: 24240 },
      };
    }
    if (st.stageKey === "input_trims") {
      return {
        ...st,
        status: "Completed" as StageStatus,
        inputQty: 24000,
        outputQty: 24000,
        actualCostUsd: 16950,
        referenceDoc: "TRM-KIT-512",
        details: { trimPoRef: "TPO-2026-512", grnStatus: "100% Received", kittedSetsPcs: 24000, shortageRemarks: "None" },
      };
    }
    if (st.stageKey === "print_emb") {
      return {
        ...st,
        status: "In Progress" as StageStatus,
        inputQty: 24240,
        outputQty: 18600,
        lossOrRejectQty: 145,
        reworkQty: 90,
        actualCostUsd: 13200,
        referenceDoc: "PRN-CH-884 (Panel Print Pre-Sewing)",
        details: {
          placement: "panel_print",
          printType: "Chest Panel High-Density Print + Embroidery",
          challanNo: "PRN-CH-884",
          inkThreadChemCostUsd: 2650,
          chargePerPcUsd: 0.65,
          reprintQty: 90,
        },
      };
    }
    if (st.stageKey === "sewing") {
      return {
        ...st,
        status: "In Progress" as StageStatus,
        inputQty: 18600,
        outputQty: 14200,
        lossOrRejectQty: 160,
        actualCostUsd: 21500,
        referenceDoc: "SEW-L01-L04",
        details: { lineNo: "Line 01–04", dailyInputPcs: 2200, outputPcs: 14200, defectPcs: 160, wipPcs: 4240, efficiencyPct: 74.5, nextTarget: "Wash Unit" },
      };
    }
    if (st.stageKey === "wash_unit") {
      return {
        ...st,
        status: "In Progress" as StageStatus,
        inputQty: 14200,
        outputQty: 11800,
        lossOrRejectQty: 95,
        reworkQty: 140,
        actualCostUsd: 6850,
        referenceDoc: "WSH-ORD-2026-310",
        details: {
          washOrderNo: "WSH-ORD-2026-310",
          washType: "Enzyme + Silicon Softener Wash",
          recipeRef: "RCP-ENZ-320F",
          chemicalCostUsd: 1920,
          shrinkagePct: 1.8,
          washChargePerPcUsd: 0.55,
        },
      };
    }
    return st;
  });

  const order1: MerchandisingOrder = {
    id: "mord-hm-9042",
    orderNo: "MO-2026-9042",
    buyerPoNo: "HM-AW26-77410",
    buyer: "H&M Global",
    styleNo: "HM-HD-320F",
    season: "AW26",
    orderQty: qty1,
    shipDate: "2026-12-22",
    fobPriceUsd: 8.5,
    status: "In Production",
    sizeColumns: ["XS", "S", "M", "L", "XL", "XXL"],
    colorSizeMatrix: [
      { color: "Jet Black", sizes: { XS: 1200, S: 2400, M: 3600, L: 3600, XL: 2400, XXL: 1200 }, rowTotal: 14400 },
      { color: "Heather Grey", sizes: { XS: 800, S: 1600, M: 2400, L: 2400, XL: 1600, XXL: 800 }, rowTotal: 9600 },
    ],
    routing: routing1,
    plannedCosting: planned1,
    actualCosting: recomputeActualCosting(qty1, planned1, stages1),
    bom: bom1,
    tna: buildAutoTna("2026-12-22", stages1),
    stages: stages1,
    currentStageKey: "wash_unit",
    notes: "Panel print routed AFTER Cutting and BEFORE Sewing; Garment Wash routed AFTER Sewing before Finishing.",
    createdBy: "system",
    createdAt: "2026-11-10T08:30:00.000Z",
    updatedAt: "2026-11-24T12:00:00.000Z",
  };

  // Seed 2: Garment Print AFTER Sewing + Denim Garment Wash (Zara Denim Jacket)
  const routing2: OrderProcessRouting = {
    printEmbPlacement: "garment_print",
    printEmbType: "Back Garment Pigment Print",
    washEnabled: true,
    washType: "Heavy Stone + Laser Whisker + Acid Wash",
    knittingMode: "subcontract",
    dyeingMode: "subcontract",
    printEmbMode: "in-house",
    washMode: "in-house",
  };
  const planned2 = computePlannedCosting({
    fabricPerPc: 4.4,
    trimPerPc: 1.15,
    cmPerPc: 2.35,
    printEmbPerPc: 0.85,
    washPerPc: 1.25,
    overheadPerPc: 0.65,
    fobPerPc: 12.9,
  });
  const qty2 = 15000;
  const bom2 = computeBom(qty2, {
    fabricType: "12.5 Oz Rigid Indigo Twill Denim",
    fabricGsm: 420,
    fabricConsKgPerDoz: 7.2,
    processLossPct: 6.5,
  });
  const stages2 = buildRoutedStages(qty2, bom2, routing2, planned2, "system");
  const order2: MerchandisingOrder = {
    id: "mord-zara-5180",
    orderNo: "MO-2026-5180",
    buyerPoNo: "INDITEX-51809",
    buyer: "Zara / Inditex",
    styleNo: "ZR-DNM-JKT88",
    season: "SS27",
    orderQty: qty2,
    shipDate: "2027-01-18",
    fobPriceUsd: 12.9,
    status: "Booked",
    sizeColumns: ["XS", "S", "M", "L", "XL", "XXL"],
    colorSizeMatrix: [
      { color: "Vintage Indigo", sizes: { XS: 750, S: 1800, M: 2700, L: 2700, XL: 1500, XXL: 550 }, rowTotal: 10000 },
      { color: "Washed Charcoal", sizes: { XS: 350, S: 900, M: 1350, L: 1350, XL: 750, XXL: 300 }, rowTotal: 5000 },
    ],
    routing: routing2,
    plannedCosting: planned2,
    actualCosting: recomputeActualCosting(qty2, planned2, stages2),
    bom: bom2,
    tna: buildAutoTna("2027-01-18", stages2),
    stages: stages2,
    currentStageKey: "yarn_planning",
    notes: "Garment Print placed AFTER Sewing and BEFORE Heavy Stone/Acid Wash Unit.",
    createdBy: "system",
    createdAt: "2026-11-22T10:15:00.000Z",
    updatedAt: "2026-11-24T12:10:00.000Z",
  };

  return [order1, order2];
}

export async function ensureMerchandisingOrdersSeeded(db: any): Promise<MerchandisingOrder[]> {
  const existing = (await db.getDocs(ORDERS_COL).catch(() => [])) as MerchandisingOrder[];
  if (existing.length > 0) {
    return existing.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  }
  const seeds = buildSeedOrders();
  for (const ord of seeds) {
    await db.setDoc(ORDERS_COL, ord.id, ord).catch(() => {});
  }
  return seeds;
}

export async function createMerchandisingOrder(
  db: any,
  input: any,
  actor: string
): Promise<MerchandisingOrder> {
  const now = nowIso();
  const buyer = String(input?.buyer || "").trim();
  const styleNo = String(input?.styleNo || "").trim();
  if (!buyer || !styleNo) {
    throw new Error("Buyer and Style No are required to book an order.");
  }

  const sizeColumns: string[] =
    Array.isArray(input?.sizeColumns) && input.sizeColumns.length > 0
      ? input.sizeColumns.map((s: any) => String(s || "").trim()).filter(Boolean)
      : ["XS", "S", "M", "L", "XL", "XXL"];

  const rawMatrix: any[] = Array.isArray(input?.colorSizeMatrix) ? input.colorSizeMatrix : [];
  const colorSizeMatrix: ColorSizeBreakdownRow[] =
    rawMatrix.length > 0
      ? rawMatrix
          .map((row: any) => {
            const color = String(row?.color || "Standard").trim() || "Standard";
            const sizes: Record<string, number> = {};
            let rowTotal = 0;
            for (const sz of sizeColumns) {
              const qty = Math.max(0, Math.round(Number(row?.sizes?.[sz]) || 0));
              sizes[sz] = qty;
              rowTotal += qty;
            }
            return { color, sizes, rowTotal };
          })
          .filter((r) => r.rowTotal > 0 || r.color)
      : [
          {
            color: String(input?.color || "Standard").trim() || "Standard",
            sizes: { M: Math.max(1, Math.round(Number(input?.orderQty) || 1000)) },
            rowTotal: Math.max(1, Math.round(Number(input?.orderQty) || 1000)),
          },
        ];

  const matrixQty = colorSizeMatrix.reduce((sum, r) => sum + r.rowTotal, 0);
  const orderQty = Math.max(1, matrixQty > 0 ? matrixQty : Math.round(Number(input?.orderQty) || 0));
  const shipDate = String(input?.shipDate || addDays(now.slice(0, 10), 45)).trim();

  const rawPlacement = String(input?.routing?.printEmbPlacement || "panel_print").trim();
  const printEmbPlacement: PrintEmbPlacement =
    rawPlacement === "none" ||
    rawPlacement === "fabric_print" ||
    rawPlacement === "panel_print" ||
    rawPlacement === "garment_print"
      ? rawPlacement
      : "panel_print";

  const routing: OrderProcessRouting = {
    printEmbPlacement,
    printEmbType: String(input?.routing?.printEmbType || "Screen Print / Embroidery").trim(),
    washEnabled: input?.routing?.washEnabled !== false,
    washType: String(input?.routing?.washType || "Enzyme Wash").trim(),
    knittingMode: input?.routing?.knittingMode === "subcontract" ? "subcontract" : "in-house",
    dyeingMode: input?.routing?.dyeingMode === "subcontract" ? "subcontract" : "in-house",
    printEmbMode: input?.routing?.printEmbMode === "subcontract" ? "subcontract" : "in-house",
    washMode: input?.routing?.washMode === "subcontract" ? "subcontract" : "in-house",
  };

  const plannedCosting = computePlannedCosting(input?.plannedCosting || {}, input?.fobPriceUsd);
  const bom = computeBom(orderQty, input?.bom);
  const stages = buildRoutedStages(orderQty, bom, routing, plannedCosting, actor);
  const tna = buildAutoTna(shipDate, stages);
  const actualCosting = recomputeActualCosting(orderQty, plannedCosting, stages);

  const existing = await ensureMerchandisingOrdersSeeded(db);
  const seq = existing.length + 101;
  const orderNo = String(input?.orderNo || `MO-${new Date().getFullYear()}-${seq}`).trim();
  const buyerPoNo = String(input?.buyerPoNo || `PO-${buyer.slice(0, 3).toUpperCase()}-${seq}`).trim();
  const id = `mord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const order: MerchandisingOrder = {
    id,
    orderNo,
    buyerPoNo,
    buyer,
    styleNo,
    season: String(input?.season || "AW26").trim(),
    orderQty,
    shipDate,
    fobPriceUsd: plannedCosting.fobPerPc,
    status: "Booked",
    sizeColumns,
    colorSizeMatrix,
    routing,
    plannedCosting,
    actualCosting,
    bom,
    tna,
    stages,
    currentStageKey: "yarn_planning",
    notes: String(input?.notes || "").trim(),
    createdBy: actor,
    createdAt: now,
    updatedAt: now,
  };

  await db.setDoc(ORDERS_COL, id, order);

  // Sync automatically to Core Sales Order + Live ERP Orders so Wash/Textile/Garments dashboards see it immediately!
  const primaryColor = colorSizeMatrix.map((c) => c.color).join(", ");
  await db
    .setDoc("erp_orders", `erp-${id}`, {
      id: `erp-${id}`,
      merchandising_order_id: id,
      buyer,
      file_no: orderNo,
      style_no: styleNo,
      color: primaryColor,
      item: `${bom.fabricType} (${bom.fabricGsm} GSM)`,
      order_qty: orderQty,
      cpl_qty_kg: bom.fabricRequirementKg,
      erp_ship_date: shipDate,
      erp_date: shipDate,
      wash_type: routing.washEnabled ? routing.washType : "No Wash",
      print_emb:
        routing.printEmbPlacement === "none"
          ? "None"
          : `${routing.printEmbPlacement.replace("_", " ").toUpperCase()} (${routing.printEmbType})`,
      status: "Running",
      plan: `Booked via Merchandising (${buyerPoNo})`,
      remarks: `Routing: ${stages.map((s) => s.shortLabel).join(" -> ")}`,
      created_at: now,
      updated_at: now,
    })
    .catch(() => {});

  // Create linked Sales Order & Yarn Planning entries in Industrial ERP Suite ledger
  await db
    .setDoc("erp_suite_records", `rec-so-${id}`, {
      id: `rec-so-${id}`,
      unit: "core",
      subModule: "core-sales",
      code: orderNo,
      title: `${buyer} — ${styleNo} (${order.season})`,
      partyOrDept: `Buyer PO: ${buyerPoNo}`,
      quantity: orderQty,
      unitOfMeasure: "Pcs",
      amountUsd: round2(orderQty * plannedCosting.fobPerPc),
      status: "Booked",
      stageRef: "1. Order Booking (Merchandising)",
      notes: `Auto-synced from Merchandising Order Booking. Yarn Req: ${bom.yarnRequirementKg} Kg.`,
      updatedBy: actor,
      updatedAt: now,
    })
    .catch(() => {});

  await db
    .setDoc("erp_suite_records", `rec-yarn-${id}`, {
      id: `rec-yarn-${id}`,
      unit: "textile",
      subModule: "textile-yarn-store",
      code: `YRN-${orderNo}`,
      title: `Yarn Requirement — ${styleNo} (${bom.fabricType})`,
      partyOrDept: `Linked Order: ${orderNo}`,
      quantity: bom.yarnRequirementKg,
      unitOfMeasure: "Kg",
      amountUsd: round2(orderQty * plannedCosting.fabricPerPc * 0.55),
      status: "Pending PO",
      stageRef: "2. Yarn Planning & Store",
      linkedFromId: `rec-so-${id}`,
      notes: `Auto-generated from BOM (${bom.fabricConsKgPerDoz} kg/doz + ${bom.processLossPct}% loss).`,
      updatedBy: actor,
      updatedAt: now,
    })
    .catch(() => {});

  await db
    .setDoc("erp_suite_audit", `aud-mord-${Date.now()}`, {
      id: `aud-mord-${Date.now()}`,
      action: "ORDER_BOOKED",
      modulePath: "/core/sales",
      referenceCode: orderNo,
      actor,
      details: `Booked ${orderQty.toLocaleString()} pcs for ${buyer} (${styleNo}) with ${stages.length}-stage traceable routing.`,
      timestamp: now,
    })
    .catch(() => {});

  return order;
}

export async function updateMerchandisingOrderStage(
  db: any,
  orderId: string,
  stageKey: MasterStageKey,
  patch: any,
  actor: string
): Promise<MerchandisingOrder> {
  const order = (await db.getDoc(ORDERS_COL, orderId).catch(() => null)) as MerchandisingOrder | null;
  if (!order) {
    throw new Error("Merchandising order not found");
  }

  const idx = order.stages.findIndex((s) => s.stageKey === stageKey);
  if (idx === -1) {
    throw new Error(`Stage "${stageKey}" is not part of this order's configured routing.`);
  }

  const now = nowIso();
  const nextStages = [...order.stages];
  const prev = nextStages[idx];
  const nextStatus: StageStatus =
    patch?.status === "Pending" ||
    patch?.status === "In Progress" ||
    patch?.status === "Completed" ||
    patch?.status === "Hold"
      ? patch.status
      : prev.status;

  nextStages[idx] = {
    ...prev,
    status: nextStatus,
    executionMode:
      patch?.executionMode === "in-house" || patch?.executionMode === "subcontract"
        ? patch.executionMode
        : prev.executionMode,
    inputQty: patch?.inputQty !== undefined ? Math.max(0, Number(patch.inputQty) || 0) : prev.inputQty,
    outputQty: patch?.outputQty !== undefined ? Math.max(0, Number(patch.outputQty) || 0) : prev.outputQty,
    lossOrRejectQty:
      patch?.lossOrRejectQty !== undefined
        ? Math.max(0, Number(patch.lossOrRejectQty) || 0)
        : prev.lossOrRejectQty,
    reworkQty: patch?.reworkQty !== undefined ? Math.max(0, Number(patch.reworkQty) || 0) : prev.reworkQty,
    actualCostUsd:
      patch?.actualCostUsd !== undefined
        ? Math.max(0, round2(Number(patch.actualCostUsd) || 0))
        : prev.actualCostUsd,
    referenceDoc:
      patch?.referenceDoc !== undefined ? String(patch.referenceDoc || "").trim() : prev.referenceDoc,
    details: {
      ...(prev.details || {}),
      ...(patch?.details && typeof patch.details === "object" ? patch.details : {}),
    },
    updatedBy: actor,
    updatedAt: now,
  };

  // Auto-advance next stage in the routed chain when current stage completes
  if (nextStatus === "Completed" && idx + 1 < nextStages.length) {
    const nextStage = nextStages[idx + 1];
    if (nextStage.status === "Pending") {
      nextStages[idx + 1] = {
        ...nextStage,
        status: "In Progress",
        inputQty: nextStage.inputQty || nextStages[idx].outputQty,
        updatedBy: actor,
        updatedAt: now,
      };
    }
  }

  // Sync TNA status with stage status
  const nextTna = (order.tna || []).map((t) => {
    const matched = nextStages.find((s) => s.stageKey === t.stageKey);
    if (!matched) return t;
    return {
      ...t,
      status:
        matched.status === "Completed"
          ? ("Done" as const)
          : matched.status === "In Progress"
            ? ("In Progress" as const)
            : ("Pending" as const),
      actualDate: matched.status === "Completed" ? t.actualDate || now.slice(0, 10) : t.actualDate,
    };
  });

  const activeStage =
    nextStages.find((s) => s.status === "In Progress") ||
    nextStages.find((s) => s.status === "Pending") ||
    nextStages[nextStages.length - 1];

  let nextOrderStatus: OrderLifecycleStatus = order.status;
  if (stageKey === "final_shipment" && nextStatus === "Completed") {
    nextOrderStatus = "Shipped";
  } else if (stageKey === "finishing_packing" && nextStatus === "Completed") {
    nextOrderStatus = "Ready for Shipment";
  } else if (order.status === "Booked" && (nextStatus === "In Progress" || nextStatus === "Completed")) {
    nextOrderStatus = "In Production";
  }

  const updatedOrder: MerchandisingOrder = {
    ...order,
    status: nextOrderStatus,
    stages: nextStages,
    tna: nextTna,
    currentStageKey: activeStage.stageKey,
    actualCosting: recomputeActualCosting(order.orderQty, order.plannedCosting, nextStages),
    updatedAt: now,
  };

  await db.setDoc(ORDERS_COL, orderId, updatedOrder);

  await db
    .setDoc("erp_suite_audit", `aud-stg-${Date.now()}`, {
      id: `aud-stg-${Date.now()}`,
      action: "STAGE_UPDATED",
      modulePath: `/units/${nextStages[idx].unit}/${stageKey}`,
      referenceCode: order.orderNo,
      actor,
      details: `${nextStages[idx].label}: ${nextStatus} (Out: ${nextStages[idx].outputQty} ${nextStages[idx].uom}, Loss/Rej: ${nextStages[idx].lossOrRejectQty})`,
      timestamp: now,
    })
    .catch(() => {});

  return updatedOrder;
}

export async function updateMerchandisingOrderRouting(
  db: any,
  orderId: string,
  newRouting: Partial<OrderProcessRouting>,
  actor: string
): Promise<MerchandisingOrder> {
  const order = (await db.getDoc(ORDERS_COL, orderId).catch(() => null)) as MerchandisingOrder | null;
  if (!order) throw new Error("Merchandising order not found");
  if (order.status === "Closed") {
    throw new Error("Closed orders cannot have their process routing modified.");
  }

  const mergedRouting: OrderProcessRouting = {
    ...order.routing,
    ...(newRouting || {}),
  };
  const rebuiltStages = buildRoutedStages(
    order.orderQty,
    order.bom,
    mergedRouting,
    order.plannedCosting,
    actor,
    order.stages
  );
  const rebuiltTna = buildAutoTna(order.shipDate, rebuiltStages);
  const updated: MerchandisingOrder = {
    ...order,
    routing: mergedRouting,
    stages: rebuiltStages,
    tna: rebuiltTna,
    actualCosting: recomputeActualCosting(order.orderQty, order.plannedCosting, rebuiltStages),
    updatedAt: nowIso(),
  };
  await db.setDoc(ORDERS_COL, orderId, updated);
  return updated;
}

/**
 * Stage 13: Closing & Costing Reconciliation
 * Archives full order + actual-vs-planned P&L snapshot into `buyer_data_bank`
 * (never deletes operational records, preserving ERP archival policy).
 */
export async function closeMerchandisingOrder(
  db: any,
  orderId: string,
  payload: {
    lcSettled?: boolean;
    lcRef?: string;
    onTimeDelivery?: boolean;
    reviewNotes?: string;
  },
  actor: string
): Promise<MerchandisingOrder> {
  const order = (await db.getDoc(ORDERS_COL, orderId).catch(() => null)) as MerchandisingOrder | null;
  if (!order) throw new Error("Merchandising order not found");

  const now = nowIso();
  const totalDefects = order.stages.reduce((s, st) => s + (Number(st.lossOrRejectQty) || 0), 0);
  const defectPct = order.orderQty > 0 ? round2((totalDefects / order.orderQty) * 100) : 0;

  const nextStages = order.stages.map((st) =>
    st.stageKey === "closing_costing"
      ? {
          ...st,
          status: "Completed" as StageStatus,
          outputQty: order.orderQty,
          referenceDoc: payload.lcRef || st.referenceDoc || `CLOSED-${order.orderNo}`,
          updatedBy: actor,
          updatedAt: now,
          details: {
            ...(st.details || {}),
            lcSettled: Boolean(payload.lcSettled),
            lcRef: String(payload.lcRef || "").trim(),
            onTimeDelivery: payload.onTimeDelivery !== false,
            defectPct,
            archivedToDataBank: true,
          },
        }
      : st
  );

  const actualCosting = recomputeActualCosting(order.orderQty, order.plannedCosting, nextStages);
  const closedOrder: MerchandisingOrder = {
    ...order,
    status: "Closed",
    stages: nextStages,
    currentStageKey: "closing_costing",
    actualCosting,
    closingSummary: {
      lcSettled: Boolean(payload.lcSettled),
      lcRef: String(payload.lcRef || "").trim(),
      onTimeDelivery: payload.onTimeDelivery !== false,
      defectPct,
      archivedToDataBank: true,
      closedAt: now,
      closedBy: actor,
      reviewNotes: String(payload.reviewNotes || "").trim(),
    },
    updatedAt: now,
  };

  await db.setDoc(ORDERS_COL, orderId, closedOrder);

  // Archive closed order snapshot into Buyer Data Bank (preserves historical archive!)
  await db
    .setDoc("buyer_data_bank", `arch-${orderId}`, {
      id: `arch-${orderId}`,
      order_no: order.orderNo,
      buyer_po_no: order.buyerPoNo,
      buyer: order.buyer,
      style_no: order.styleNo,
      season: order.season,
      file_no: order.orderNo,
      color: order.colorSizeMatrix.map((c) => c.color).join(", "),
      order_qty: order.orderQty,
      ship_date: order.shipDate,
      fob_price_usd: order.fobPriceUsd,
      planned_cost_usd: actualCosting.totalPlannedUsd,
      actual_cost_usd: actualCosting.totalActualUsd,
      net_profit_usd: actualCosting.netProfitUsd,
      actual_margin_pct: actualCosting.actualMarginPct,
      defect_pct: defectPct,
      lc_settled: Boolean(payload.lcSettled),
      on_time_delivery: payload.onTimeDelivery !== false,
      closed_by: actor,
      closed_at: now,
      status: "Closed",
      source: "merchandising_13_stage_closing",
    })
    .catch(() => {});

  return closedOrder;
}

/** Redacts sensitive costing/margin figures when the signed-in role lacks Financial Clearance */
export function sanitizeMerchandisingOrderForRole(
  order: MerchandisingOrder,
  canViewFinancials: boolean
): MerchandisingOrder {
  if (canViewFinancials) return order;
  return {
    ...order,
    fobPriceUsd: 0,
    plannedCosting: {
      fabricPerPc: 0,
      trimPerPc: 0,
      cmPerPc: 0,
      printEmbPerPc: 0,
      washPerPc: 0,
      overheadPerPc: 0,
      marginPerPc: 0,
      totalCostPerPc: 0,
      fobPerPc: 0,
      marginPct: 0,
    },
    actualCosting: {
      yarnUsd: 0,
      fabricUsd: 0,
      trimUsd: 0,
      printEmbUsd: 0,
      washUsd: 0,
      sewingCmUsd: 0,
      subcontractUsd: 0,
      laborOverheadUsd: 0,
      totalActualUsd: 0,
      totalPlannedUsd: 0,
      varianceUsd: 0,
      revenueUsd: 0,
      netProfitUsd: 0,
      actualMarginPct: 0,
    },
    stages: order.stages.map((s) => ({ ...s, actualCostUsd: 0 })),
  };
}
