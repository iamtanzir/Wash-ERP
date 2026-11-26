import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  Layers,
  Minus,
  PackageCheck,
  Palette,
  Plus,
  Scissors,
  Trash2,
  WashingMachine,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { PlanningUnitKey } from "../lib/unitPlanningConfig";

export interface PlannerOrderInput {
  id: string;
  orderRef: string;
  buyer: string;
  styleNo: string;
  orderQty: number;
  washType?: string;
  unit?: string;
  shipDate: string;
  status: string;
}

interface ResourceScheduleGanttProps {
  orders: PlannerOrderInput[];
  unitScope?: PlanningUnitKey;
}

type ViewMode = "day" | "week" | "month";

interface ResourceDef {
  id: string;
  code: string;
  subtitle: string;
  group: string;
  unit: Exclude<PlanningUnitKey, "all">;
  dailyCapacityHrs: number;
  icon: "knit" | "cut" | "sew" | "print" | "wash" | "finish";
}

interface ScheduledOperation {
  id: string;
  resourceId: string;
  orderRef: string;
  buyer: string;
  styleNo: string;
  opCode: string;
  opLabel: string;
  startDate: string; // YYYY-MM-DD
  startHour: number; // 8..18
  durationHrs: number; // 1..12
  qtyPcs: number;
  shipDate: string;
  colorIndex: number;
  completed?: boolean;
  isManual?: boolean;
}

const RESOURCES: ResourceDef[] = [
  // TEXTILE / FABRIC UNIT
  { id: "knt-01", code: "KNT-01", subtitle: "Circular Single Jersey 30\"", group: "KNITTING FLOOR", unit: "textile", dailyCapacityHrs: 10, icon: "knit" },
  { id: "knt-02", code: "KNT-02", subtitle: "Rib & Interlock 34\"", group: "KNITTING FLOOR", unit: "textile", dailyCapacityHrs: 10, icon: "knit" },
  { id: "dye-01", code: "DYE-01", subtitle: "HT Jet Dyeing Vessel 600kg", group: "DYEING & FINISHING", unit: "textile", dailyCapacityHrs: 10, icon: "knit" },
  { id: "dye-02", code: "DYE-02", subtitle: "Softflow Vessel 450kg", group: "DYEING & FINISHING", unit: "textile", dailyCapacityHrs: 10, icon: "knit" },
  { id: "stn-01", code: "STN-01", subtitle: "8-Chamber Stenter & Compact", group: "DYEING & FINISHING", unit: "textile", dailyCapacityHrs: 10, icon: "knit" },

  // GARMENTS UNIT (CUTTING, SEWING FLOOR A/B, FINISHING — ZERO WASHING M/C)
  { id: "cut-01", code: "CUT-01", subtitle: "Auto Spreader & CAD Cutter", group: "CUTTING SECTION", unit: "garments", dailyCapacityHrs: 9, icon: "cut" },
  { id: "cut-02", code: "CUT-02", subtitle: "Manual Lay & Bundle Table", group: "CUTTING SECTION", unit: "garments", dailyCapacityHrs: 9, icon: "cut" },
  { id: "sew-01", code: "FLOOR A · L01", subtitle: "Sewing Line 01 · 44 Opr", group: "SEWING FLOOR A", unit: "garments", dailyCapacityHrs: 10, icon: "sew" },
  { id: "sew-02", code: "FLOOR A · L02", subtitle: "Sewing Line 02 · 48 Opr", group: "SEWING FLOOR A", unit: "garments", dailyCapacityHrs: 10, icon: "sew" },
  { id: "sew-03", code: "FLOOR B · L03", subtitle: "Sewing Line 03 · 52 Opr", group: "SEWING FLOOR B", unit: "garments", dailyCapacityHrs: 10, icon: "sew" },
  { id: "sew-04", code: "FLOOR B · L04", subtitle: "Sewing Line 04 · 46 Opr", group: "SEWING FLOOR B", unit: "garments", dailyCapacityHrs: 10, icon: "sew" },
  { id: "fin-01", code: "FIN-01", subtitle: "Ironing, Endline QC & Poly", group: "FINISHING & POLY", unit: "garments", dailyCapacityHrs: 10, icon: "finish" },

  // PRINT & EMB UNIT
  { id: "prt-01", code: "PRT-01", subtitle: "MHM 12-Color Auto Carousel", group: "SCREEN & DIGITAL PRINT", unit: "print-emb", dailyCapacityHrs: 9, icon: "print" },
  { id: "prt-02", code: "PRT-02", subtitle: "Auto 8-Color Screen Carousel", group: "SCREEN & DIGITAL PRINT", unit: "print-emb", dailyCapacityHrs: 9, icon: "print" },
  { id: "dtg-01", code: "DTG-01", subtitle: "Digital / Sublimation Unit", group: "SCREEN & DIGITAL PRINT", unit: "print-emb", dailyCapacityHrs: 9, icon: "print" },
  { id: "emb-01", code: "EMB-01", subtitle: "Tajima 15-Head Embroidery", group: "EMBROIDERY & CURING", unit: "print-emb", dailyCapacityHrs: 9, icon: "print" },
  { id: "cur-01", code: "CUR-01", subtitle: "Conveyor Curing & Fastness QC", group: "EMBROIDERY & CURING", unit: "print-emb", dailyCapacityHrs: 10, icon: "print" },

  // WASH UNIT (ONLY IN WASH PLAN OR ALL-UNITS MASTER VIEW)
  { id: "wsh-01", code: "BW-01", subtitle: "Belly Washer 300kg (Heavy)", group: "GARMENT WASH FLOOR", unit: "wash", dailyCapacityHrs: 10, icon: "wash" },
  { id: "wsh-02", code: "FL-01", subtitle: "Tonello Front Loader 150kg", group: "GARMENT WASH FLOOR", unit: "wash", dailyCapacityHrs: 10, icon: "wash" },
  { id: "ozn-01", code: "OZN-01", subtitle: "Ozone & Laser Eco Wash", group: "GARMENT WASH FLOOR", unit: "wash", dailyCapacityHrs: 10, icon: "wash" },
  { id: "hyd-01", code: "HYD-DRY", subtitle: "Hydro Extractor & Steam Dryer", group: "DRY PROCESS & SHADE QC", unit: "wash", dailyCapacityHrs: 10, icon: "wash" },

  // LOGISTICS & EXPORT UNIT
  { id: "pck-01", code: "PCK-01", subtitle: "Assorted Carton & Scan Line", group: "EXPORT & CONTAINER DISPATCH", unit: "logistics", dailyCapacityHrs: 10, icon: "finish" },
  { id: "cnt-01", code: "CNT-01", subtitle: "Final AQL & 40ft Container Bay", group: "EXPORT & CONTAINER DISPATCH", unit: "logistics", dailyCapacityHrs: 10, icon: "finish" },
];

const OP_PALETTES = [
  { bg: "bg-rose-100/95", border: "border-rose-300", bar: "bg-rose-500", text: "text-rose-950", sub: "text-rose-800" },
  { bg: "bg-amber-100/95", border: "border-amber-300", bar: "bg-amber-500", text: "text-amber-950", sub: "text-amber-800" },
  { bg: "bg-emerald-100/95", border: "border-emerald-300", bar: "bg-emerald-600", text: "text-emerald-950", sub: "text-emerald-800" },
  { bg: "bg-sky-100/95", border: "border-sky-300", bar: "bg-sky-600", text: "text-sky-950", sub: "text-sky-800" },
  { bg: "bg-violet-100/95", border: "border-violet-300", bar: "bg-violet-600", text: "text-violet-950", sub: "text-violet-800" },
];

const STORAGE_OVERRIDES_KEY = "erp_resource_schedule_overrides_v1";

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, delta: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + delta);
  return d;
}

function startOfWeekMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getIsoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function formatDayName(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

function formatShortDay(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function renderResourceIcon(type: ResourceDef["icon"]) {
  switch (type) {
    case "knit":
      return <Layers className="w-4 h-4 text-indigo-600" />;
    case "cut":
      return <Scissors className="w-4 h-4 text-sky-600" />;
    case "sew":
      return <Zap className="w-4 h-4 text-blue-600" />;
    case "print":
      return <Palette className="w-4 h-4 text-violet-600" />;
    case "wash":
      return <WashingMachine className="w-4 h-4 text-cyan-600" />;
    case "finish":
      return <PackageCheck className="w-4 h-4 text-emerald-600" />;
  }
}

function loadSavedOverrides(): {
  moved: Record<string, { resourceId?: string; startDate?: string; startHour?: number; completed?: boolean }>;
  manualOps: ScheduledOperation[];
} {
  if (typeof window === "undefined") return { moved: {}, manualOps: [] };
  try {
    const raw = localStorage.getItem(STORAGE_OVERRIDES_KEY);
    if (!raw) return { moved: {}, manualOps: [] };
    const parsed = JSON.parse(raw);
    return {
      moved: parsed?.moved && typeof parsed.moved === "object" ? parsed.moved : {},
      manualOps: Array.isArray(parsed?.manualOps) ? parsed.manualOps : [],
    };
  } catch {
    return { moved: {}, manualOps: [] };
  }
}

export default function ResourceScheduleGantt({ orders, unitScope = "all" }: ResourceScheduleGanttProps) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const scopedResources = useMemo(
    () => (unitScope === "all" ? RESOURCES : RESOURCES.filter((r) => r.unit === unitScope)),
    [unitScope]
  );
  const scopedResourceIds = useMemo(() => new Set(scopedResources.map((r) => r.id)), [scopedResources]);

  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfWeekMonday(new Date()));
  const [zoomLevel, setZoomLevel] = useState<number>(1); // 0 = compact, 1 = standard, 2 = wide
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [selectedOpId, setSelectedOpId] = useState<string | null>(null);
  const [showAddOp, setShowAddOp] = useState(false);
  const [overrides, setOverrides] = useState(loadSavedOverrides);

  const defaultOpPreset = useMemo(() => {
    if (unitScope === "textile") return { resourceId: "knt-01", opCode: "FAB10", opLabel: "Knitting / Dye Batch" };
    if (unitScope === "print-emb") return { resourceId: "prt-01", opCode: "PRT15", opLabel: "Screen Print Run" };
    if (unitScope === "wash") return { resourceId: "wsh-01", opCode: "WSH30", opLabel: "Wet Wash Batch" };
    if (unitScope === "logistics") return { resourceId: "pck-01", opCode: "EXP40", opLabel: "Carton & Container" };
    return { resourceId: "sew-01", opCode: "SEW20", opLabel: "Sewing Floor Run" };
  }, [unitScope]);

  const [newOpDraft, setNewOpDraft] = useState({
    resourceId: defaultOpPreset.resourceId,
    orderRef: orders[0]?.orderRef || "PO-2026-101",
    buyer: orders[0]?.buyer || "H&M",
    styleNo: orders[0]?.styleNo || "ST-101",
    opCode: defaultOpPreset.opCode,
    opLabel: defaultOpPreset.opLabel,
    startDate: toIsoDate(today),
    startHour: 8,
    durationHrs: 4,
    qtyPcs: 1500,
  });

  React.useEffect(() => {
    setNewOpDraft((prev) => ({
      ...prev,
      resourceId: scopedResourceIds.has(prev.resourceId) ? prev.resourceId : defaultOpPreset.resourceId,
      opCode: defaultOpPreset.opCode,
      opLabel: defaultOpPreset.opLabel,
    }));
    setSelectedOpId(null);
  }, [defaultOpPreset, scopedResourceIds]);

  const persistOverrides = (next: typeof overrides) => {
    setOverrides(next);
    try {
      localStorage.setItem(STORAGE_OVERRIDES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage limits
    }
  };

  // Visible columns depending on Day / Week / Month mode
  const visibleDays = useMemo(() => {
    if (viewMode === "day") {
      return [anchorDate];
    }
    if (viewMode === "week") {
      const start = startOfWeekMonday(anchorDate);
      return Array.from({ length: 6 }, (_, i) => addDays(start, i)); // Mon - Sat factory workweek
    }
    // Month: 14-day rolling planning horizon from anchor
    return Array.from({ length: 14 }, (_, i) => addDays(anchorDate, i));
  }, [anchorDate, viewMode]);

  // Build deterministic, realistic RMG production schedule directly from live ERP orders
  const baseOperations = useMemo<ScheduledOperation[]>(() => {
    const weekStart = startOfWeekMonday(today);
    const activeList: PlannerOrderInput[] =
      orders.length > 0
        ? orders.slice(0, 6)
        : [
            { id: "sample-1", orderRef: "PO-0142", buyer: "H&M", styleNo: "ST-7990", orderQty: 4800, washType: "Enzyme Wash", shipDate: toIsoDate(addDays(today, 9)), status: "Running" },
            { id: "sample-2", orderRef: "PO-0156", buyer: "ZARA", styleNo: "ST-4412", orderQty: 6200, washType: "Silicon Wash", shipDate: toIsoDate(addDays(today, 12)), status: "Running" },
            { id: "sample-3", orderRef: "PO-0167", buyer: "NEXT", styleNo: "ST-2291", orderQty: 3500, washType: "Acid Wash", shipDate: toIsoDate(addDays(today, 6)), status: "Running" },
            { id: "sample-4", orderRef: "PO-0171", buyer: "Bestseller", styleNo: "ST-8820", orderQty: 5400, washType: "Garment Dye", shipDate: toIsoDate(addDays(today, 14)), status: "Pending" },
            { id: "sample-5", orderRef: "PO-0183", buyer: "C&A", styleNo: "ST-3305", orderQty: 2900, washType: "Soft Wash", shipDate: toIsoDate(addDays(today, 10)), status: "Pending" },
          ];

    const ops: ScheduledOperation[] = [];
    const sewLines = ["sew-01", "sew-02", "sew-03", "sew-04"];
    const washMachines = ["wsh-01", "wsh-02", "ozn-01"];
    const cutTables = ["cut-01", "cut-02"];
    const knitMachines = ["knt-01", "knt-02"];
    const dyeVessels = ["dye-01", "dye-02"];
    const printMachines = ["prt-01", "prt-02", "dtg-01"];

    activeList.forEach((ord, idx) => {
      const colorIndex = idx % OP_PALETTES.length;
      const qty = Math.max(500, Number(ord.orderQty || 2000));
      const cutHrs = Math.max(3, Math.min(6, Math.round(qty / 1200)));
      const sewHrs = Math.max(4, Math.min(8, Math.round(qty / 900)));
      const washHrs = Math.max(3, Math.min(6, Math.round(qty / 1100)));
      const finHrs = Math.max(2, Math.min(5, Math.round(qty / 1500)));

      const dayOffset = idx % 3;
      const kntDate = toIsoDate(addDays(weekStart, dayOffset));
      const dyeDate = toIsoDate(addDays(weekStart, Math.min(4, dayOffset + 1)));
      const stnDate = toIsoDate(addDays(weekStart, Math.min(5, dayOffset + 2)));
      const cutDate = toIsoDate(addDays(weekStart, dayOffset));
      const sewDate = toIsoDate(addDays(weekStart, Math.min(4, dayOffset + 1)));
      const prtDate = toIsoDate(addDays(weekStart, Math.min(4, dayOffset + 1)));
      const curDate = toIsoDate(addDays(weekStart, Math.min(5, dayOffset + 2)));
      const washDate = toIsoDate(addDays(weekStart, Math.min(5, dayOffset + 2)));
      const finDate = toIsoDate(addDays(weekStart, Math.min(5, dayOffset + 3)));

      // TEXTILE / FABRIC OPS (Knitting -> Dyeing -> Stenter)
      ops.push({
        id: `${ord.id}-knt`,
        resourceId: knitMachines[idx % knitMachines.length],
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "KNT",
        opLabel: "Knitting Batch",
        startDate: kntDate,
        startHour: idx % 2 === 0 ? 8 : 12,
        durationHrs: 4,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      ops.push({
        id: `${ord.id}-dye`,
        resourceId: dyeVessels[idx % dyeVessels.length],
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "DYE",
        opLabel: "HT Dyeing Lot",
        startDate: dyeDate,
        startHour: idx % 2 === 0 ? 8 : 13,
        durationHrs: 4,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      if (idx < 4) {
        ops.push({
          id: `${ord.id}-stn`,
          resourceId: "stn-01",
          orderRef: ord.orderRef,
          buyer: ord.buyer,
          styleNo: ord.styleNo,
          opCode: "STN",
          opLabel: "Stenter & 4-Pt QC",
          startDate: stnDate,
          startHour: 8 + (idx % 2) * 4,
          durationHrs: 3,
          qtyPcs: qty,
          shipDate: ord.shipDate,
          colorIndex,
        });
      }

      // GARMENTS OPS (Cutting -> Sewing Floor A/B -> Finishing)
      ops.push({
        id: `${ord.id}-cut`,
        resourceId: cutTables[idx % cutTables.length],
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "CUT",
        opLabel: "Cut & Bundle",
        startDate: cutDate,
        startHour: idx % 2 === 0 ? 8 : 12,
        durationHrs: cutHrs,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      ops.push({
        id: `${ord.id}-sew`,
        resourceId: sewLines[idx % sewLines.length],
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "SEW",
        opLabel: idx % 2 === 0 ? "Floor A Sew Run" : "Floor B Sew Run",
        startDate: sewDate,
        startHour: idx < 3 ? 8 : 11,
        durationHrs: sewHrs,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      ops.push({
        id: `${ord.id}-fin`,
        resourceId: "fin-01",
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "FIN",
        opLabel: "Iron, QC & Poly",
        startDate: finDate,
        startHour: 9 + (idx % 2) * 3,
        durationHrs: finHrs,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });

      // PRINT & EMB OPS (Screen/Digital -> Emb -> Curing)
      ops.push({
        id: `${ord.id}-prt`,
        resourceId: printMachines[idx % printMachines.length],
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "PRT",
        opLabel: idx % 3 === 2 ? "Digital Print" : "Screen Carousel",
        startDate: prtDate,
        startHour: idx % 2 === 0 ? 8 : 12,
        durationHrs: 4,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      if (idx % 2 === 0) {
        ops.push({
          id: `${ord.id}-emb`,
          resourceId: "emb-01",
          orderRef: ord.orderRef,
          buyer: ord.buyer,
          styleNo: ord.styleNo,
          opCode: "EMB",
          opLabel: "15-Head Emb Run",
          startDate: prtDate,
          startHour: 9 + (idx % 2) * 3,
          durationHrs: 4,
          qtyPcs: qty,
          shipDate: ord.shipDate,
          colorIndex,
        });
      }
      ops.push({
        id: `${ord.id}-cur`,
        resourceId: "cur-01",
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "CUR",
        opLabel: "Curing & Fastness",
        startDate: curDate,
        startHour: 9 + (idx % 2) * 3,
        durationHrs: 3,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });

      // WASH OPS (Only visible in Wash Plan or All-Units view)
      ops.push({
        id: `${ord.id}-wash`,
        resourceId: washMachines[idx % washMachines.length],
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "WSH",
        opLabel: ord.washType ? ord.washType.slice(0, 14) : "Garment Wash",
        startDate: washDate,
        startHour: idx % 2 === 0 ? 8 : 12,
        durationHrs: washHrs,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      ops.push({
        id: `${ord.id}-hyd`,
        resourceId: "hyd-01",
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "DRY",
        opLabel: "Hydro & Tumble Dry",
        startDate: finDate,
        startHour: 8 + (idx % 2) * 3,
        durationHrs: 3,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });

      // LOGISTICS OPS
      ops.push({
        id: `${ord.id}-pck`,
        resourceId: "pck-01",
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "PCK",
        opLabel: "Carton Packing",
        startDate: washDate,
        startHour: 9 + (idx % 2) * 3,
        durationHrs: 4,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
      ops.push({
        id: `${ord.id}-cnt`,
        resourceId: "cnt-01",
        orderRef: ord.orderRef,
        buyer: ord.buyer,
        styleNo: ord.styleNo,
        opCode: "CNT",
        opLabel: "AQL & Container",
        startDate: finDate,
        startHour: 10 + (idx % 2) * 2,
        durationHrs: 3,
        qtyPcs: qty,
        shipDate: ord.shipDate,
        colorIndex,
      });
    });

    return ops;
  }, [orders, today]);

  // Apply user reschedule overrides + manual operations, strictly filtered by active unitScope
  const operations = useMemo<ScheduledOperation[]>(() => {
    const merged = baseOperations.map((op) => {
      const ov = overrides.moved[op.id];
      if (!ov) return op;
      return {
        ...op,
        resourceId: ov.resourceId ?? op.resourceId,
        startDate: ov.startDate ?? op.startDate,
        startHour: ov.startHour ?? op.startHour,
        completed: ov.completed ?? op.completed,
      };
    });
    return [...merged, ...overrides.manualOps].filter((op) => scopedResourceIds.has(op.resourceId));
  }, [baseOperations, overrides, scopedResourceIds]);

  // Compute per-resource load hours & capacity conflicts (> dailyCapacityHrs or time overlap on same day)
  const { resourceLoadMap, conflictResourceIds, conflictOpIds, kpis } = useMemo(() => {
    const visibleIsoSet = new Set(visibleDays.map(toIsoDate));
    const visibleOps = operations.filter((op) => visibleIsoSet.has(op.startDate));

    const loadByRes = new Map<string, number>();
    const opsByResDay = new Map<string, ScheduledOperation[]>();
    const conflictRes = new Set<string>();
    const conflictOps = new Set<string>();

    for (const op of visibleOps) {
      loadByRes.set(op.resourceId, (loadByRes.get(op.resourceId) || 0) + op.durationHrs);
      const key = `${op.resourceId}::${op.startDate}`;
      const list = opsByResDay.get(key) || [];
      list.push(op);
      opsByResDay.set(key, list);
    }

    const resMap = new Map(RESOURCES.map((r) => [r.id, r]));
    for (const [key, list] of opsByResDay.entries()) {
      const [resId] = key.split("::");
      const cap = resMap.get(resId)?.dailyCapacityHrs || 10;
      const dayHrs = list.reduce((s, o) => s + o.durationHrs, 0);
      if (dayHrs > cap) {
        conflictRes.add(resId);
        list.forEach((o) => conflictOps.add(o.id));
      }
      // Check interval overlap
      const sorted = [...list].sort((a, b) => a.startHour - b.startHour);
      for (let i = 1; i < sorted.length; i++) {
        const prevEnd = sorted[i - 1].startHour + sorted[i - 1].durationHrs;
        if (sorted[i].startHour < prevEnd) {
          conflictRes.add(resId);
          conflictOps.add(sorted[i - 1].id);
          conflictOps.add(sorted[i].id);
        }
      }
    }

    const uniqueOrders = new Set(operations.map((o) => o.orderRef));
    const orderMaxDate = new Map<string, { lastDate: string; shipDate: string }>();
    for (const op of operations) {
      const prev = orderMaxDate.get(op.orderRef);
      if (!prev || op.startDate > prev.lastDate) {
        orderMaxDate.set(op.orderRef, { lastDate: op.startDate, shipDate: op.shipDate });
      }
    }
    let onTimeCount = 0;
    for (const { lastDate, shipDate } of orderMaxDate.values()) {
      if (!shipDate || lastDate <= shipDate) onTimeCount++;
    }

    const totalLoadHrs = visibleOps.reduce((s, o) => s + o.durationHrs, 0);
    const activeResources = Math.max(1, loadByRes.size);
    const totalAvailableHrs = activeResources * Math.max(1, visibleDays.length) * 8;
    const utilizationPct = Math.min(100, Math.round((totalLoadHrs / totalAvailableHrs) * 100));

    // Plan finish label
    let latestOp: ScheduledOperation | null = null;
    for (const op of visibleOps) {
      if (!latestOp || op.startDate > latestOp.startDate || (op.startDate === latestOp.startDate && op.startHour + op.durationHrs > latestOp.startHour + latestOp.durationHrs)) {
        latestOp = op;
      }
    }
    let planFinish = "On Schedule";
    if (latestOp) {
      const d = new Date(`${latestOp.startDate}T00:00:00`);
      const wd = d.toLocaleDateString("en-US", { weekday: "short" });
      const endHr = Math.min(20, latestOp.startHour + latestOp.durationHrs);
      planFinish = `${wd} ${String(endHr).padStart(2, "0")}:00`;
    }

    return {
      resourceLoadMap: loadByRes,
      conflictResourceIds: conflictRes,
      conflictOpIds: conflictOps,
      kpis: {
        ordersScheduled: uniqueOrders.size,
        totalOperations: visibleOps.length,
        onTimeOrders: onTimeCount,
        capacityConflicts: conflictRes.size,
        totalLoadHrs,
        utilizationPct,
        planFinish,
      },
    };
  }, [operations, visibleDays]);

  const groupedResources = useMemo(() => {
    const groups = new Map<string, ResourceDef[]>();
    for (const res of scopedResources) {
      if (onlyConflicts && !conflictResourceIds.has(res.id)) continue;
      const list = groups.get(res.group) || [];
      list.push(res);
      groups.set(res.group, list);
    }
    return Array.from(groups.entries());
  }, [conflictResourceIds, onlyConflicts, scopedResources]);

  const selectedOp = useMemo(
    () => operations.find((o) => o.id === selectedOpId) || null,
    [operations, selectedOpId]
  );

  // Live NOW vertical marker position inside visibleDays
  const nowPositionPct = useMemo(() => {
    const now = new Date();
    const todayIso = toIsoDate(now);
    const idx = visibleDays.findIndex((d) => toIsoDate(d) === todayIso);
    if (idx === -1) return null;
    const hourFrac = Math.max(0.05, Math.min(0.95, (now.getHours() + now.getMinutes() / 60 - 8) / 10));
    return ((idx + hourFrac) / visibleDays.length) * 100;
  }, [visibleDays]);

  const colMinWidth = zoomLevel === 0 ? 130 : zoomLevel === 1 ? 180 : 240;

  const shiftPeriod = (dir: -1 | 1) => {
    const delta = viewMode === "day" ? dir : viewMode === "week" ? dir * 7 : dir * 14;
    setAnchorDate((prev) => addDays(prev, delta));
  };

  const updateSelectedOp = (patch: { resourceId?: string; startDate?: string; startHour?: number; completed?: boolean }) => {
    if (!selectedOp) return;
    if (selectedOp.isManual) {
      persistOverrides({
        ...overrides,
        manualOps: overrides.manualOps.map((m) => (m.id === selectedOp.id ? { ...m, ...patch } : m)),
      });
    } else {
      persistOverrides({
        ...overrides,
        moved: {
          ...overrides.moved,
          [selectedOp.id]: {
            ...(overrides.moved[selectedOp.id] || {}),
            ...patch,
          },
        },
      });
    }
    toast.success("Schedule updated");
  };

  const deleteManualOp = (id: string) => {
    persistOverrides({
      ...overrides,
      manualOps: overrides.manualOps.filter((m) => m.id !== id),
    });
    setSelectedOpId(null);
    toast.success("Scheduled operation removed");
  };

  const handleAddOperation = (e: React.FormEvent) => {
    e.preventDefault();
    const op: ScheduledOperation = {
      id: `manual-op-${Date.now()}`,
      resourceId: newOpDraft.resourceId,
      orderRef: newOpDraft.orderRef.trim() || "PO-NEW",
      buyer: newOpDraft.buyer.trim() || "Buyer",
      styleNo: newOpDraft.styleNo.trim() || "Style",
      opCode: newOpDraft.opCode.trim() || "OP20",
      opLabel: newOpDraft.opLabel.trim() || "Production Run",
      startDate: newOpDraft.startDate,
      startHour: Number(newOpDraft.startHour || 8),
      durationHrs: Math.max(1, Math.min(10, Number(newOpDraft.durationHrs || 4))),
      qtyPcs: Number(newOpDraft.qtyPcs || 1000),
      shipDate: toIsoDate(addDays(new Date(`${newOpDraft.startDate}T00:00:00`), 7)),
      colorIndex: Math.floor(Math.random() * OP_PALETTES.length),
      isManual: true,
    };
    persistOverrides({
      ...overrides,
      manualOps: [...overrides.manualOps, op],
    });
    setShowAddOp(false);
    toast.success(`Scheduled ${op.opCode} ${op.opLabel} on ${op.resourceId.toUpperCase()}`);
  };

  const handleExportCsv = () => {
    const resMap = new Map(RESOURCES.map((r) => [r.id, r]));
    const headers = ["Department", "Resource", "Operation", "Order Ref", "Buyer", "Style", "Date", "Start Hr", "Duration (h)", "Qty (Pcs)", "Status"];
    const rows = operations.map((op) => {
      const r = resMap.get(op.resourceId);
      return [
        r?.group || "",
        r?.code || op.resourceId,
        `${op.opCode} ${op.opLabel}`,
        op.orderRef,
        op.buyer,
        op.styleNo,
        op.startDate,
        `${op.startHour}:00`,
        op.durationHrs,
        op.qtyPcs,
        op.completed ? "Completed" : conflictOpIds.has(op.id) ? "Conflict" : "Scheduled",
      ];
    });
    const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Resource_Schedule_W${getIsoWeekNumber(visibleDays[0])}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* 1. EXECUTIVE 5-CARD KPI STRIP (Matches Production Planning Layout) */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-slate-800">Orders Scheduled</div>
            <div className="text-[11px] text-slate-500 mt-0.5">In current plan</div>
          </div>
          <div className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 mt-4">
            {String(kpis.ordersScheduled).padStart(2, "0")}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-slate-800">Total Operations</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Across resources</div>
          </div>
          <div className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 mt-4">
            {String(kpis.totalOperations).padStart(2, "0")}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-slate-800">On-Time Orders</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Meeting due date</div>
          </div>
          <div className="text-3xl font-extrabold font-mono tabular-nums text-emerald-600 mt-4">
            {String(kpis.onTimeOrders).padStart(2, "0")}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOnlyConflicts((v) => !v)}
          className={`lg:col-span-2 text-left bg-white border rounded-2xl p-4 shadow-xs flex flex-col justify-between transition-colors cursor-pointer ${
            onlyConflicts ? "border-rose-500 ring-2 ring-rose-500/25" : "border-slate-200 hover:border-rose-300"
          }`}
        >
          <div>
            <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span>Capacity Conflicts</span>
              {onlyConflicts && <span className="text-[10px] font-bold text-rose-600">Filtered</span>}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Need attention</div>
          </div>
          <div className="text-3xl font-extrabold font-mono tabular-nums text-rose-600 mt-4">
            {String(kpis.capacityConflicts).padStart(2, "0")}
          </div>
        </button>

        {/* Signature Crimson Plan Performance Card */}
        <div className="col-span-2 lg:col-span-4 bg-[#d81b60] text-white rounded-2xl p-4 shadow-xs flex flex-col justify-between">
          <div className="text-xs font-bold tracking-wide text-white/95">Plan Performance</div>
          <div className="grid grid-cols-3 gap-3 mt-4 pt-2 border-t border-white/15">
            <div>
              <div className="text-[11px] text-rose-100">Total load</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums mt-0.5">
                {kpis.totalLoadHrs}h
              </div>
            </div>
            <div>
              <div className="text-[11px] text-rose-100">Utilization</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums mt-0.5">
                {kpis.utilizationPct}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-rose-100">Plan finish</div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-0.5 whitespace-nowrap">
                {kpis.planFinish}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. RESOURCE SCHEDULE GANTT BOARD */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {/* Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Resource Schedule — Week {getIsoWeekNumber(visibleDays[0])} · {visibleDays[0].getFullYear()}
            </h3>
            <div className="flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={() => shiftPeriod(-1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Previous period"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(startOfWeekMonday(today))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftPeriod(1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Next period"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Day / Week / Month Segmented Switch */}
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              {(["day", "week", "month"] as ViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1 rounded-md text-xs font-bold capitalize transition-colors cursor-pointer ${
                    viewMode === mode
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Zoom - / + */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0, z - 1))}
                disabled={zoomLevel === 0}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                title="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(2, z + 1))}
                disabled={zoomLevel === 2}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                title="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAddOp(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Schedule Op
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
              title="Download CSV schedule"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Gantt Grid */}
        <div className="overflow-x-auto relative">
          <div style={{ minWidth: 240 + visibleDays.length * colMinWidth }}>
            {/* Column Headers */}
            <div
              className="grid border-b border-slate-200 bg-slate-50/90"
              style={{
                gridTemplateColumns: `240px repeat(${visibleDays.length}, minmax(${colMinWidth}px, 1fr))`,
              }}
            >
              <div className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 border-r border-slate-200 sticky left-0 bg-slate-50 z-20">
                Resource
              </div>
              {visibleDays.map((d) => {
                const iso = toIsoDate(d);
                const isToday = iso === toIsoDate(today);
                return (
                  <div
                    key={iso}
                    className={`px-3 py-2.5 text-center border-r border-slate-200 last:border-r-0 ${
                      isToday ? "bg-blue-50/70" : ""
                    }`}
                  >
                    <div className={`text-xs font-extrabold ${isToday ? "text-blue-700" : "text-slate-900"}`}>
                      {formatDayName(d)}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">{formatShortDay(d)}</div>
                  </div>
                );
              })}
            </div>

            {/* Body with live NOW vertical line */}
            <div className="relative">
              {nowPositionPct !== null && (
                <div
                  className="pointer-events-none absolute top-0 bottom-0 z-10"
                  style={{ left: `calc(240px + (100% - 240px) * ${nowPositionPct / 100})` }}
                >
                  <div className="-translate-x-1/2 -mt-2.5 mb-0.5 inline-block px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold tracking-wider">
                    NOW
                  </div>
                  <div className="w-0.5 bg-rose-600 h-full -translate-x-1/2" />
                </div>
              )}

              {groupedResources.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-600">
                  No capacity conflicts detected in this horizon.
                </div>
              ) : (
                groupedResources.map(([groupName, groupItems]) => (
                  <React.Fragment key={groupName}>
                    {/* Department Group Strip */}
                    <div className="px-4 py-1.5 bg-sky-50/60 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-sky-800">
                      {groupName}
                    </div>

                    {/* Resource Rows */}
                    {groupItems.map((res) => {
                      const totalLoad = resourceLoadMap.get(res.id) || 0;
                      const isConflict = conflictResourceIds.has(res.id);

                      return (
                        <div
                          key={res.id}
                          className="grid border-b border-slate-200 last:border-b-0 hover:bg-slate-50/40"
                          style={{
                            gridTemplateColumns: `240px repeat(${visibleDays.length}, minmax(${colMinWidth}px, 1fr))`,
                          }}
                        >
                          {/* Sticky Resource Info Cell */}
                          <div className="px-3.5 py-3 border-r border-slate-200 sticky left-0 bg-white z-10 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                {renderResourceIcon(res.icon)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-900 truncate">
                                  {res.code}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">{res.subtitle}</div>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-mono font-bold shrink-0 px-1.5 py-0.5 rounded ${
                                isConflict
                                  ? "bg-rose-100 text-rose-800"
                                  : totalLoad >= res.dailyCapacityHrs
                                    ? "bg-amber-100 text-amber-900"
                                    : "bg-sky-50 text-sky-800"
                              }`}
                            >
                              {totalLoad}h
                            </span>
                          </div>

                          {/* Day Cells */}
                          {visibleDays.map((d) => {
                            const iso = toIsoDate(d);
                            const cellOps = operations
                              .filter((op) => op.resourceId === res.id && op.startDate === iso)
                              .sort((a, b) => a.startHour - b.startHour);

                            return (
                              <div
                                key={iso}
                                className="px-1.5 py-2 border-r border-slate-200/80 last:border-r-0 flex flex-col gap-1.5 min-h-[60px] justify-center"
                              >
                                {cellOps.map((op) => {
                                  const pal = OP_PALETTES[op.colorIndex % OP_PALETTES.length];
                                  const hasConflict = conflictOpIds.has(op.id);
                                  const isSelected = selectedOpId === op.id;

                                  return (
                                    <button
                                      key={op.id}
                                      type="button"
                                      onClick={() => setSelectedOpId(isSelected ? null : op.id)}
                                      className={`w-full text-left rounded-lg px-2.5 py-1.5 border transition flex items-center gap-2 cursor-pointer ${
                                        pal.bg
                                      } ${hasConflict ? "border-rose-500 ring-1 ring-rose-400" : pal.border} ${
                                        isSelected ? "ring-2 ring-slate-900" : ""
                                      } ${op.completed ? "opacity-60 line-through" : ""}`}
                                    >
                                      <span className={`w-1 self-stretch rounded-full shrink-0 ${pal.bar}`} />
                                      <div className="min-w-0 flex-1">
                                        <div className={`text-[11px] font-extrabold truncate ${pal.text}`}>
                                          {op.opCode} {op.opLabel}
                                        </div>
                                        <div className={`text-[10px] font-mono truncate ${pal.sub}`}>
                                          {op.orderRef} · {op.durationHrs}h
                                        </div>
                                      </div>
                                      {hasConflict && (
                                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. INLINE OPERATION INSPECTOR & QUICK RESCHEDULE BAR */}
      {selectedOp && (
        <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-extrabold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" />
              <span>
                {selectedOp.opCode} {selectedOp.opLabel} · {selectedOp.orderRef} ({selectedOp.buyer})
              </span>
              {conflictOpIds.has(selectedOp.id) && (
                <span className="text-[10px] font-bold text-rose-300">· Capacity Conflict</span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 font-mono">
              Style {selectedOp.styleNo} · {selectedOp.qtyPcs.toLocaleString()} Pcs · {selectedOp.startDate} @ {selectedOp.startHour}:00 ({selectedOp.durationHrs}h) · Ship {selectedOp.shipDate}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={selectedOp.resourceId}
              onChange={(e) => updateSelectedOp({ resourceId: e.target.value })}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-bold text-xs"
            >
              {scopedResources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.subtitle}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                updateSelectedOp({
                  startDate: toIsoDate(addDays(new Date(`${selectedOp.startDate}T00:00:00`), -1)),
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold cursor-pointer"
            >
              -1 Day
            </button>
            <button
              type="button"
              onClick={() =>
                updateSelectedOp({
                  startDate: toIsoDate(addDays(new Date(`${selectedOp.startDate}T00:00:00`), 1)),
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold cursor-pointer"
            >
              +1 Day
            </button>
            <button
              type="button"
              onClick={() => updateSelectedOp({ completed: !selectedOp.completed })}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 font-bold cursor-pointer"
            >
              {selectedOp.completed ? "Reopen" : "Mark Done"}
            </button>
            {selectedOp.isManual && (
              <button
                type="button"
                onClick={() => deleteManualOp(selectedOp.id)}
                className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 cursor-pointer"
                title="Remove operation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedOpId(null)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4. ADD OPERATION MODAL */}
      {showAddOp && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowAddOp(false)}
        >
          <form
            onSubmit={handleAddOperation}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <span className="text-sm font-extrabold flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400" /> Schedule Resource Operation
              </span>
              <button type="button" onClick={() => setShowAddOp(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3 text-xs">
              <label className="col-span-2 space-y-1">
                <span className="font-bold text-slate-700">Machine / Line Resource</span>
                <select
                  value={newOpDraft.resourceId}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, resourceId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                >
                  {scopedResources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.group} · {r.code} ({r.subtitle})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-bold text-slate-700">Order Ref / PO</span>
                <input
                  type="text"
                  value={newOpDraft.orderRef}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, orderRef: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Buyer</span>
                <input
                  type="text"
                  value={newOpDraft.buyer}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, buyer: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Op Code</span>
                <input
                  type="text"
                  value={newOpDraft.opCode}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, opCode: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Operation Name</span>
                <input
                  type="text"
                  value={newOpDraft.opLabel}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, opLabel: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Start Date</span>
                <input
                  type="date"
                  value={newOpDraft.startDate}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, startDate: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                  required
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Duration (Hours)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={newOpDraft.durationHrs}
                  onChange={(e) => setNewOpDraft({ ...newOpDraft, durationHrs: Number(e.target.value || 4) })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                />
              </label>

              <div className="col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddOp(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#d81b60] hover:bg-[#be1553] text-white font-bold cursor-pointer"
                >
                  Add to Schedule
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
