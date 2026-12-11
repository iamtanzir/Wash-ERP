/**
 * Draw.io-Compatible Module Dashboard Diagram & Design-Driven Capacity Engine
 *
 * Planning teams design each ERP module's operational floor/dashboard layout.
 * Production capacities, bottleneck throughput, manpower, and Buyer Revenue
 * potential are calculated directly from the diagram's active production nodes.
 *
 * Compatible with draw.io / drawio-desktop (.drawio mxGraph XML export & import).
 */

export type DiagramUnitKey =
  | "core"
  | "textile"
  | "garments"
  | "print-emb"
  | "wash"
  | "logistics"
  | "shared";

export type DiagramNodeKind =
  | "warehouse"
  | "cutting"
  | "input"
  | "sewing"
  | "inline_qc"
  | "endline_qc"
  | "iot"
  | "manager"
  | "server"
  | "dashboard"
  | "qms"
  | "knitting"
  | "dyeing"
  | "stenter"
  | "printing"
  | "embroidery"
  | "washing"
  | "dryer"
  | "packing"
  | "shipping"
  | "office"
  | "store";

export type DiagramFlowMode = "serial" | "parallel";

export interface DiagramNode {
  id: string;
  label: string;
  subtitle?: string;
  kind: DiagramNodeKind;
  section: string;
  x: number;
  y: number;
  width: number;
  height: number;
  accent: string;
  isCapacityNode: boolean;
  machineCount: number;
  capacityPerUnitHr: number;
  shiftHours: number;
  efficiencyPct: number;
  manpower: number;
  buyerRateUsd: number;
  uom: string;
  sequenceOrder: number;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  style: "solid" | "dashed";
  bidirectional?: boolean;
  color?: string;
}

export interface SectionCapacitySummary {
  section: string;
  nodeCount: number;
  machineCount: number;
  manpower: number;
  hourlyCapacity: number;
  dailyCapacity: number;
  monthlyCapacity: number;
  avgEfficiencyPct: number;
  weightedBuyerRateUsd: number;
  dailyRevenueUsd: number;
  monthlyRevenueUsd: number;
  uom: string;
  isBottleneck: boolean;
  sequenceOrder: number;
}

export interface ComputedDiagramCapacity {
  flowMode: DiagramFlowMode;
  workingDaysPerMonth: number;
  uom: string;
  activeProductionNodes: number;
  controlAndTelemetryNodes: number;
  totalMachines: number;
  totalManpower: number;
  effectiveHourlyCapacity: number;
  effectiveDailyCapacity: number;
  effectiveMonthlyCapacity: number;
  installedDailyCapacity: number;
  balanceEfficiencyPct: number;
  bottleneckSection: string | null;
  bottleneckDailyCapacity: number;
  dailyRevenuePotentialUsd: number;
  monthlyRevenuePotentialUsd: number;
  sections: SectionCapacitySummary[];
}

export interface ModuleDiagramBlueprint {
  id: string;
  unitKey: DiagramUnitKey;
  title: string;
  description: string;
  flowMode: DiagramFlowMode;
  workingDaysPerMonth: number;
  canvasWidth: number;
  canvasHeight: number;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  computedCapacity: ComputedDiagramCapacity;
  updatedAt: string;
  updatedBy: string;
}

export interface UnitDiagramMeta {
  key: DiagramUnitKey;
  name: string;
  shortLabel: string;
  defaultUom: string;
  defaultFlowMode: DiagramFlowMode;
  workingDaysPerMonth: number;
  accentColor: string;
  description: string;
}

export const ALL_DIAGRAM_UNITS: UnitDiagramMeta[] = [
  {
    key: "garments",
    name: "Garments Production & MES",
    shortLabel: "Garments",
    defaultUom: "pcs",
    defaultFlowMode: "serial",
    workingDaysPerMonth: 26,
    accentColor: "#0f766e",
    description: "Warehouse -> Cutting -> Input KANBAN -> Sewing Line <-> IoT/Floor/Server -> In-Line & End-Line QC -> QMS",
  },
  {
    key: "wash",
    name: "Wash & Dry Process Plant",
    shortLabel: "Wash Plant",
    defaultUom: "pcs",
    defaultFlowMode: "serial",
    workingDaysPerMonth: 26,
    accentColor: "#0284c7",
    description: "Wash Store -> Dry Process -> Wet Drum & Ozone -> Hydro/Dryer -> Wash QC & Dispatch",
  },
  {
    key: "textile",
    name: "Textile Mill (Knit, Dye & Finish)",
    shortLabel: "Textile Mill",
    defaultUom: "kg",
    defaultFlowMode: "serial",
    workingDaysPerMonth: 26,
    accentColor: "#4f46e5",
    description: "Yarn Store -> Circular Knitting -> Grey QC -> Reactive Dyeing -> Stenter Finishing -> 4-Point Fabric Store",
  },
  {
    key: "print-emb",
    name: "Printing & Embroidery Unit",
    shortLabel: "Print & Emb",
    defaultUom: "pcs",
    defaultFlowMode: "parallel",
    workingDaysPerMonth: 26,
    accentColor: "#7c3aed",
    description: "Cut Panel Inward -> Screen Print Carousel + Multi-Head Embroidery -> Curing -> Panel QC & Dispatch",
  },
  {
    key: "logistics",
    name: "Supply Chain & Logistics",
    shortLabel: "Logistics",
    defaultUom: "ctn",
    defaultFlowMode: "serial",
    workingDaysPerMonth: 26,
    accentColor: "#d97706",
    description: "Inbound Dock -> Warehouse Putaway -> Trims Kitting -> Final Carton Pack -> Port Export Gate",
  },
  {
    key: "core",
    name: "Core ERP & Merchandising",
    shortLabel: "Core ERP",
    defaultUom: "orders",
    defaultFlowMode: "parallel",
    workingDaysPerMonth: 26,
    accentColor: "#0369a1",
    description: "Buyer Inquiry -> Costing & Techpack -> Sample Room -> Order Booking & TNA -> Commercial LC Desk",
  },
  {
    key: "shared",
    name: "Shared Services, IE & HRD",
    shortLabel: "Shared / HRD",
    defaultUom: "audits",
    defaultFlowMode: "parallel",
    workingDaysPerMonth: 26,
    accentColor: "#475569",
    description: "HRD & Payroll -> IE Capacity Planning -> ETP & Utility Operations -> Compliance & ERP Server Core",
  },
];

export const DIAGRAM_UNIT_MAP: Record<DiagramUnitKey, UnitDiagramMeta> = ALL_DIAGRAM_UNITS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<DiagramUnitKey, UnitDiagramMeta>
);

export function isDiagramUnitKey(val: string): val is DiagramUnitKey {
  return Object.prototype.hasOwnProperty.call(DIAGRAM_UNIT_MAP, val);
}

export interface StencilDefinition {
  kind: DiagramNodeKind;
  label: string;
  defaultSection: string;
  accent: string;
  isCapacityNode: boolean;
  defaultMachines: number;
  defaultCapPerHr: number;
  defaultShiftHours: number;
  defaultEfficiency: number;
  defaultManpower: number;
  defaultBuyerRate: number;
  defaultUom: string;
  category: "production" | "qc" | "control" | "warehouse";
}

export const DIAGRAM_STENCILS: StencilDefinition[] = [
  {
    kind: "warehouse",
    label: "Ware-house",
    defaultSection: "Warehouse",
    accent: "#0ea5e9",
    isCapacityNode: true,
    defaultMachines: 4,
    defaultCapPerHr: 320,
    defaultShiftHours: 8,
    defaultEfficiency: 90,
    defaultManpower: 16,
    defaultBuyerRate: 0.08,
    defaultUom: "pcs",
    category: "warehouse",
  },
  {
    kind: "cutting",
    label: "Cutting",
    defaultSection: "Cutting",
    accent: "#f59e0b",
    isCapacityNode: true,
    defaultMachines: 6,
    defaultCapPerHr: 210,
    defaultShiftHours: 8,
    defaultEfficiency: 85,
    defaultManpower: 36,
    defaultBuyerRate: 0.24,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "input",
    label: "Input Management",
    defaultSection: "Input",
    accent: "#06b6d4",
    isCapacityNode: true,
    defaultMachines: 8,
    defaultCapPerHr: 155,
    defaultShiftHours: 8,
    defaultEfficiency: 88,
    defaultManpower: 24,
    defaultBuyerRate: 0.08,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "sewing",
    label: "Sewing Line",
    defaultSection: "Sewing",
    accent: "#10b981",
    isCapacityNode: true,
    defaultMachines: 10,
    defaultCapPerHr: 140,
    defaultShiftHours: 8,
    defaultEfficiency: 75,
    defaultManpower: 420,
    defaultBuyerRate: 1.65,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "inline_qc",
    label: "In-Line QC",
    defaultSection: "In-Line QC",
    accent: "#14b8a6",
    isCapacityNode: true,
    defaultMachines: 10,
    defaultCapPerHr: 145,
    defaultShiftHours: 8,
    defaultEfficiency: 82,
    defaultManpower: 20,
    defaultBuyerRate: 0.10,
    defaultUom: "pcs",
    category: "qc",
  },
  {
    kind: "endline_qc",
    label: "End-Line QC",
    defaultSection: "End-Line QC",
    accent: "#0d9488",
    isCapacityNode: true,
    defaultMachines: 10,
    defaultCapPerHr: 142,
    defaultShiftHours: 8,
    defaultEfficiency: 80,
    defaultManpower: 30,
    defaultBuyerRate: 0.18,
    defaultUom: "pcs",
    category: "qc",
  },
  {
    kind: "qms",
    label: "QMS Station",
    defaultSection: "QMS",
    accent: "#0284c7",
    isCapacityNode: false,
    defaultMachines: 2,
    defaultCapPerHr: 0,
    defaultShiftHours: 8,
    defaultEfficiency: 95,
    defaultManpower: 6,
    defaultBuyerRate: 0,
    defaultUom: "pcs",
    category: "qc",
  },
  {
    kind: "iot",
    label: "IoT Device",
    defaultSection: "Control & IoT",
    accent: "#6366f1",
    isCapacityNode: false,
    defaultMachines: 48,
    defaultCapPerHr: 0,
    defaultShiftHours: 24,
    defaultEfficiency: 99,
    defaultManpower: 2,
    defaultBuyerRate: 0,
    defaultUom: "pcs",
    category: "control",
  },
  {
    kind: "dashboard",
    label: "Section Dashboard",
    defaultSection: "Control & IoT",
    accent: "#3b82f6",
    isCapacityNode: false,
    defaultMachines: 1,
    defaultCapPerHr: 0,
    defaultShiftHours: 24,
    defaultEfficiency: 100,
    defaultManpower: 1,
    defaultBuyerRate: 0,
    defaultUom: "pcs",
    category: "control",
  },
  {
    kind: "manager",
    label: "Floor Manager",
    defaultSection: "Control & IoT",
    accent: "#8b5cf6",
    isCapacityNode: false,
    defaultMachines: 1,
    defaultCapPerHr: 0,
    defaultShiftHours: 8,
    defaultEfficiency: 100,
    defaultManpower: 4,
    defaultBuyerRate: 0,
    defaultUom: "pcs",
    category: "control",
  },
  {
    kind: "server",
    label: "ERP Server",
    defaultSection: "Control & IoT",
    accent: "#475569",
    isCapacityNode: false,
    defaultMachines: 2,
    defaultCapPerHr: 0,
    defaultShiftHours: 24,
    defaultEfficiency: 99.9,
    defaultManpower: 2,
    defaultBuyerRate: 0,
    defaultUom: "pcs",
    category: "control",
  },
  {
    kind: "knitting",
    label: "Knitting M/C",
    defaultSection: "Knitting",
    accent: "#4f46e5",
    isCapacityNode: true,
    defaultMachines: 28,
    defaultCapPerHr: 18,
    defaultShiftHours: 22,
    defaultEfficiency: 84,
    defaultManpower: 42,
    defaultBuyerRate: 0.92,
    defaultUom: "kg",
    category: "production",
  },
  {
    kind: "dyeing",
    label: "Dyeing Vat",
    defaultSection: "Dyeing",
    accent: "#0891b2",
    isCapacityNode: true,
    defaultMachines: 12,
    defaultCapPerHr: 42,
    defaultShiftHours: 22,
    defaultEfficiency: 82,
    defaultManpower: 36,
    defaultBuyerRate: 1.65,
    defaultUom: "kg",
    category: "production",
  },
  {
    kind: "stenter",
    label: "Stenter & Finish",
    defaultSection: "Finishing",
    accent: "#2563eb",
    isCapacityNode: true,
    defaultMachines: 4,
    defaultCapPerHr: 135,
    defaultShiftHours: 20,
    defaultEfficiency: 86,
    defaultManpower: 20,
    defaultBuyerRate: 0.68,
    defaultUom: "kg",
    category: "production",
  },
  {
    kind: "printing",
    label: "Print Carousel",
    defaultSection: "Screen Printing",
    accent: "#7c3aed",
    isCapacityNode: true,
    defaultMachines: 6,
    defaultCapPerHr: 420,
    defaultShiftHours: 10,
    defaultEfficiency: 82,
    defaultManpower: 48,
    defaultBuyerRate: 0.48,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "embroidery",
    label: "Embroidery Multi-Head",
    defaultSection: "Embroidery",
    accent: "#9333ea",
    isCapacityNode: true,
    defaultMachines: 12,
    defaultCapPerHr: 125,
    defaultShiftHours: 16,
    defaultEfficiency: 80,
    defaultManpower: 36,
    defaultBuyerRate: 0.56,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "washing",
    label: "Wash Drum / Ozone",
    defaultSection: "Wet Wash",
    accent: "#0284c7",
    isCapacityNode: true,
    defaultMachines: 14,
    defaultCapPerHr: 195,
    defaultShiftHours: 16,
    defaultEfficiency: 84,
    defaultManpower: 52,
    defaultBuyerRate: 0.72,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "dryer",
    label: "Tumble Dryer",
    defaultSection: "Hydro & Drying",
    accent: "#ea580c",
    isCapacityNode: true,
    defaultMachines: 16,
    defaultCapPerHr: 175,
    defaultShiftHours: 16,
    defaultEfficiency: 86,
    defaultManpower: 28,
    defaultBuyerRate: 0.24,
    defaultUom: "pcs",
    category: "production",
  },
  {
    kind: "packing",
    label: "Carton Packing",
    defaultSection: "Packing",
    accent: "#d97706",
    isCapacityNode: true,
    defaultMachines: 8,
    defaultCapPerHr: 32,
    defaultShiftHours: 10,
    defaultEfficiency: 88,
    defaultManpower: 40,
    defaultBuyerRate: 1.85,
    defaultUom: "ctn",
    category: "warehouse",
  },
  {
    kind: "shipping",
    label: "Export Gate / Port",
    defaultSection: "Export Dispatch",
    accent: "#b45309",
    isCapacityNode: true,
    defaultMachines: 4,
    defaultCapPerHr: 68,
    defaultShiftHours: 10,
    defaultEfficiency: 90,
    defaultManpower: 16,
    defaultBuyerRate: 3.10,
    defaultUom: "ctn",
    category: "warehouse",
  },
  {
    kind: "office",
    label: "Planning / Desk",
    defaultSection: "Planning Desk",
    accent: "#0369a1",
    isCapacityNode: true,
    defaultMachines: 6,
    defaultCapPerHr: 1.5,
    defaultShiftHours: 8,
    defaultEfficiency: 88,
    defaultManpower: 18,
    defaultBuyerRate: 145,
    defaultUom: "orders",
    category: "control",
  },
  {
    kind: "store",
    label: "Store / Bin",
    defaultSection: "Store",
    accent: "#0f766e",
    isCapacityNode: true,
    defaultMachines: 4,
    defaultCapPerHr: 65,
    defaultShiftHours: 10,
    defaultEfficiency: 90,
    defaultManpower: 18,
    defaultBuyerRate: 0.95,
    defaultUom: "ctn",
    category: "warehouse",
  },
];

export function computeNodeHourlyCapacity(node: DiagramNode): number {
  if (!node.isCapacityNode) return 0;
  const raw =
    Math.max(0, Number(node.machineCount) || 0) *
    Math.max(0, Number(node.capacityPerUnitHr) || 0) *
    (Math.min(100, Math.max(0, Number(node.efficiencyPct) || 0)) / 100);
  return Math.round(raw);
}

export function computeNodeDailyCapacity(node: DiagramNode): number {
  if (!node.isCapacityNode) return 0;
  const raw =
    Math.max(0, Number(node.machineCount) || 0) *
    Math.max(0, Number(node.capacityPerUnitHr) || 0) *
    Math.max(0, Number(node.shiftHours) || 0) *
    (Math.min(100, Math.max(0, Number(node.efficiencyPct) || 0)) / 100);
  return Math.round(raw);
}

export function computeDiagramCapacity(
  nodes: DiagramNode[],
  _edges: DiagramEdge[],
  flowMode: DiagramFlowMode = "serial",
  workingDaysPerMonth = 26,
  defaultUom = "pcs"
): ComputedDiagramCapacity {
  const safeDays = Math.min(31, Math.max(1, Math.round(Number(workingDaysPerMonth) || 26)));

  let activeProductionNodes = 0;
  let controlAndTelemetryNodes = 0;
  let totalMachines = 0;
  let totalManpower = 0;

  const sectionMap = new Map<
    string,
    {
      section: string;
      nodeCount: number;
      machineCount: number;
      manpower: number;
      hourlyCapacity: number;
      dailyCapacity: number;
      effWeightedSum: number;
      rateWeightedSum: number;
      uom: string;
      sequenceOrder: number;
    }
  >();

  for (const node of nodes) {
    const machines = Math.max(0, Number(node.machineCount) || 0);
    const manpower = Math.max(0, Number(node.manpower) || 0);
    totalManpower += manpower;

    if (!node.isCapacityNode) {
      controlAndTelemetryNodes += 1;
      continue;
    }

    activeProductionNodes += 1;
    totalMachines += machines;

    const hourly = computeNodeHourlyCapacity(node);
    const daily = computeNodeDailyCapacity(node);
    const sectionName = (node.section || "General").trim() || "General";
    const rate = Math.max(0, Number(node.buyerRateUsd) || 0);
    const eff = Math.min(100, Math.max(0, Number(node.efficiencyPct) || 0));

    const existing = sectionMap.get(sectionName);
    if (!existing) {
      sectionMap.set(sectionName, {
        section: sectionName,
        nodeCount: 1,
        machineCount: machines,
        manpower,
        hourlyCapacity: hourly,
        dailyCapacity: daily,
        effWeightedSum: eff * Math.max(1, daily),
        rateWeightedSum: rate * Math.max(1, daily),
        uom: node.uom || defaultUom,
        sequenceOrder: Number.isFinite(node.sequenceOrder) ? node.sequenceOrder : 50,
      });
    } else {
      existing.nodeCount += 1;
      existing.machineCount += machines;
      existing.manpower += manpower;
      existing.hourlyCapacity += hourly;
      existing.dailyCapacity += daily;
      existing.effWeightedSum += eff * Math.max(1, daily);
      existing.rateWeightedSum += rate * Math.max(1, daily);
      existing.sequenceOrder = Math.min(
        existing.sequenceOrder,
        Number.isFinite(node.sequenceOrder) ? node.sequenceOrder : 50
      );
    }
  }

  const rawSections = Array.from(sectionMap.values()).sort(
    (a, b) => a.sequenceOrder - b.sequenceOrder || a.section.localeCompare(b.section)
  );

  const positiveSections = rawSections.filter((s) => s.dailyCapacity > 0);
  let bottleneckSection: string | null = null;
  let bottleneckDailyCapacity = 0;

  if (positiveSections.length > 0) {
    const minSec = positiveSections.reduce((min, cur) =>
      cur.dailyCapacity < min.dailyCapacity ? cur : min
    );
    bottleneckSection = minSec.section;
    bottleneckDailyCapacity = minSec.dailyCapacity;
  }

  const sections: SectionCapacitySummary[] = rawSections.map((s) => {
    const denom = Math.max(1, s.dailyCapacity);
    const avgEff = Number((s.effWeightedSum / denom).toFixed(1));
    const weightedRate = Number((s.rateWeightedSum / denom).toFixed(3));
    const dailyRev = Number((s.dailyCapacity * weightedRate).toFixed(2));
    return {
      section: s.section,
      nodeCount: s.nodeCount,
      machineCount: s.machineCount,
      manpower: s.manpower,
      hourlyCapacity: s.hourlyCapacity,
      dailyCapacity: s.dailyCapacity,
      monthlyCapacity: s.dailyCapacity * safeDays,
      avgEfficiencyPct: avgEff,
      weightedBuyerRateUsd: weightedRate,
      dailyRevenueUsd: dailyRev,
      monthlyRevenueUsd: Number((dailyRev * safeDays).toFixed(2)),
      uom: s.uom,
      isBottleneck: flowMode === "serial" && bottleneckSection === s.section && positiveSections.length > 1,
      sequenceOrder: s.sequenceOrder,
    };
  });

  let effectiveDailyCapacity = 0;
  let effectiveHourlyCapacity = 0;
  let installedDailyCapacity = 0;
  let balanceEfficiencyPct = 0;
  let dailyRevenuePotentialUsd = 0;

  if (positiveSections.length > 0) {
    if (flowMode === "serial") {
      // Bottleneck-governed production line throughput
      effectiveDailyCapacity = bottleneckDailyCapacity;
      const minHourly = positiveSections.reduce((min, cur) =>
        cur.hourlyCapacity < min.hourlyCapacity ? cur : min
      );
      effectiveHourlyCapacity = minHourly.hourlyCapacity;
      const maxDaily = Math.max(...positiveSections.map((s) => s.dailyCapacity));
      installedDailyCapacity = maxDaily;
      const avgDaily =
        positiveSections.reduce((sum, s) => sum + s.dailyCapacity, 0) / positiveSections.length;
      balanceEfficiencyPct = avgDaily > 0 ? Number(((effectiveDailyCapacity / avgDaily) * 100).toFixed(1)) : 0;
      // Each sequential stage contributes its buyer value-add rate at the bottleneck throughput
      const cumulativeStageRate = sections.reduce((sum, s) => sum + s.weightedBuyerRateUsd, 0);
      dailyRevenuePotentialUsd = Number((effectiveDailyCapacity * cumulativeStageRate).toFixed(2));
    } else {
      // Parallel independent production streams (additive)
      effectiveDailyCapacity = sections.reduce((sum, s) => sum + s.dailyCapacity, 0);
      effectiveHourlyCapacity = sections.reduce((sum, s) => sum + s.hourlyCapacity, 0);
      installedDailyCapacity = effectiveDailyCapacity;
      balanceEfficiencyPct =
        sections.length > 0
          ? Number(
              (
                sections.reduce((sum, s) => sum + s.avgEfficiencyPct, 0) / sections.length
              ).toFixed(1)
            )
          : 0;
      dailyRevenuePotentialUsd = Number(
        sections.reduce((sum, s) => sum + s.dailyRevenueUsd, 0).toFixed(2)
      );
    }
  }

  return {
    flowMode,
    workingDaysPerMonth: safeDays,
    uom: sections[0]?.uom || defaultUom,
    activeProductionNodes,
    controlAndTelemetryNodes,
    totalMachines,
    totalManpower,
    effectiveHourlyCapacity,
    effectiveDailyCapacity,
    effectiveMonthlyCapacity: effectiveDailyCapacity * safeDays,
    installedDailyCapacity,
    balanceEfficiencyPct,
    bottleneckSection,
    bottleneckDailyCapacity,
    dailyRevenuePotentialUsd,
    monthlyRevenuePotentialUsd: Number((dailyRevenuePotentialUsd * safeDays).toFixed(2)),
    sections,
  };
}

function buildBlueprint(
  unitKey: DiagramUnitKey,
  title: string,
  description: string,
  flowMode: DiagramFlowMode,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  workingDaysPerMonth = 26,
  updatedBy = "Planning Engine"
): ModuleDiagramBlueprint {
  const meta = DIAGRAM_UNIT_MAP[unitKey];
  return {
    id: `diagram_${unitKey}`,
    unitKey,
    title,
    description,
    flowMode,
    workingDaysPerMonth,
    canvasWidth: 1180,
    canvasHeight: 560,
    nodes,
    edges,
    computedCapacity: computeDiagramCapacity(
      nodes,
      edges,
      flowMode,
      workingDaysPerMonth,
      meta.defaultUom
    ),
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
}

/**
 * Default industrial blueprints for all 7 ERP modules.
 * Garments blueprint matches the exact architectural flow from the user's attached reference diagram:
 * Ware-house -> Warehouse Dashboard -> Input Management <-> Input Man (Entry Form)
 * Cutting -> Cutting Dashboard -> Input Management -> Sewing Line <-> IoT Device -> Floor Manager / Server
 * Sewing Line -> In-Line QC -> End-Line QC -> QMS
 */
export function getDefaultBlueprintForUnit(unitKey: DiagramUnitKey): ModuleDiagramBlueprint {
  switch (unitKey) {
    case "garments": {
      const nodes: DiagramNode[] = [
        {
          id: "g_warehouse",
          label: "Ware-house",
          subtitle: "Fabric & Trims Issue",
          kind: "warehouse",
          section: "Warehouse",
          x: 36,
          y: 34,
          width: 156,
          height: 82,
          accent: "#0ea5e9",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 380,
          shiftHours: 8,
          efficiencyPct: 90,
          manpower: 16,
          buyerRateUsd: 0.08,
          uom: "pcs",
          sequenceOrder: 1,
        },
        {
          id: "g_wh_dash",
          label: "Warehouse Dashboard",
          subtitle: "Live Stock & Roll Bin",
          kind: "dashboard",
          section: "Control & IoT",
          x: 244,
          y: 34,
          width: 174,
          height: 82,
          accent: "#3b82f6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 100,
          manpower: 2,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 90,
        },
        {
          id: "g_cutting",
          label: "Cutting",
          subtitle: "CAD Marker & Lay Tables",
          kind: "cutting",
          section: "Cutting",
          x: 36,
          y: 204,
          width: 156,
          height: 82,
          accent: "#f59e0b",
          isCapacityNode: true,
          machineCount: 6,
          capacityPerUnitHr: 230,
          shiftHours: 8,
          efficiencyPct: 86,
          manpower: 42,
          buyerRateUsd: 0.24,
          uom: "pcs",
          sequenceOrder: 2,
        },
        {
          id: "g_cut_dash",
          label: "Cutting Dashboard",
          subtitle: "Bundle QR & Lay Variance",
          kind: "dashboard",
          section: "Control & IoT",
          x: 244,
          y: 204,
          width: 174,
          height: 82,
          accent: "#3b82f6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 100,
          manpower: 2,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 91,
        },
        {
          id: "g_input_mgmt",
          label: "Input Management",
          subtitle: "KANBAN Super-Market",
          kind: "input",
          section: "Input",
          x: 478,
          y: 118,
          width: 176,
          height: 86,
          accent: "#06b6d4",
          isCapacityNode: true,
          machineCount: 8,
          capacityPerUnitHr: 160,
          shiftHours: 8,
          efficiencyPct: 88,
          manpower: 24,
          buyerRateUsd: 0.08,
          uom: "pcs",
          sequenceOrder: 3,
        },
        {
          id: "g_input_man",
          label: "Input Man",
          subtitle: "Digital Entry Form",
          kind: "manager",
          section: "Control & IoT",
          x: 734,
          y: 34,
          width: 164,
          height: 78,
          accent: "#8b5cf6",
          isCapacityNode: false,
          machineCount: 4,
          capacityPerUnitHr: 0,
          shiftHours: 8,
          efficiencyPct: 100,
          manpower: 8,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 92,
        },
        {
          id: "g_sewing",
          label: "Sewing Line",
          subtitle: "10 Modular Production Lines",
          kind: "sewing",
          section: "Sewing",
          x: 478,
          y: 268,
          width: 176,
          height: 92,
          accent: "#10b981",
          isCapacityNode: true,
          machineCount: 10,
          capacityPerUnitHr: 140,
          shiftHours: 8,
          efficiencyPct: 75,
          manpower: 420,
          buyerRateUsd: 1.65,
          uom: "pcs",
          sequenceOrder: 4,
        },
        {
          id: "g_iot",
          label: "IoT Device",
          subtitle: "Needle Counter & Andon",
          kind: "iot",
          section: "Control & IoT",
          x: 734,
          y: 204,
          width: 164,
          height: 82,
          accent: "#6366f1",
          isCapacityNode: false,
          machineCount: 420,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 99,
          manpower: 4,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 93,
        },
        {
          id: "g_floor_mgr",
          label: "Floor Manager",
          subtitle: "Line Balancing & NPT",
          kind: "manager",
          section: "Control & IoT",
          x: 966,
          y: 132,
          width: 168,
          height: 78,
          accent: "#8b5cf6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 8,
          efficiencyPct: 100,
          manpower: 6,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 94,
        },
        {
          id: "g_server",
          label: "ERP Server",
          subtitle: "MES Cloud & Sync Core",
          kind: "server",
          section: "Control & IoT",
          x: 966,
          y: 264,
          width: 168,
          height: 82,
          accent: "#475569",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 99.9,
          manpower: 3,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 95,
        },
        {
          id: "g_inline_qc",
          label: "In-Line QC",
          subtitle: "7-Pc Traffic Light Audit",
          kind: "inline_qc",
          section: "In-Line QC",
          x: 478,
          y: 424,
          width: 176,
          height: 84,
          accent: "#14b8a6",
          isCapacityNode: true,
          machineCount: 10,
          capacityPerUnitHr: 145,
          shiftHours: 8,
          efficiencyPct: 82,
          manpower: 20,
          buyerRateUsd: 0.10,
          uom: "pcs",
          sequenceOrder: 5,
        },
        {
          id: "g_endline_qc",
          label: "End-Line QC",
          subtitle: "Defect Heatmap & DHU",
          kind: "endline_qc",
          section: "End-Line QC",
          x: 734,
          y: 424,
          width: 164,
          height: 84,
          accent: "#0d9488",
          isCapacityNode: true,
          machineCount: 10,
          capacityPerUnitHr: 142,
          shiftHours: 8,
          efficiencyPct: 80,
          manpower: 30,
          buyerRateUsd: 0.18,
          uom: "pcs",
          sequenceOrder: 6,
        },
        {
          id: "g_qms",
          label: "QMS",
          subtitle: "AQL 2.5 Buyer Release",
          kind: "qms",
          section: "Control & IoT",
          x: 966,
          y: 424,
          width: 168,
          height: 84,
          accent: "#0284c7",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 8,
          efficiencyPct: 98,
          manpower: 8,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 96,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "ge_1", source: "g_warehouse", target: "g_wh_dash", style: "dashed", label: "Stock Sync" },
        { id: "ge_2", source: "g_wh_dash", target: "g_input_mgmt", style: "dashed", label: "Fabric/Trim Req" },
        { id: "ge_3", source: "g_cutting", target: "g_cut_dash", style: "dashed", label: "Bundle QR" },
        { id: "ge_4", source: "g_cut_dash", target: "g_input_mgmt", style: "dashed", label: "Cut Panels" },
        { id: "ge_5", source: "g_input_man", target: "g_input_mgmt", style: "dashed", label: "Entry Form" },
        { id: "ge_6", source: "g_input_mgmt", target: "g_sewing", style: "solid", label: "KANBAN Feed" },
        { id: "ge_7", source: "g_sewing", target: "g_iot", style: "dashed", bidirectional: true, label: "Live Telemetry" },
        { id: "ge_8", source: "g_iot", target: "g_floor_mgr", style: "dashed", label: "Andon Alerts" },
        { id: "ge_9", source: "g_iot", target: "g_server", style: "dashed", label: "Hourly Logs" },
        { id: "ge_10", source: "g_floor_mgr", target: "g_server", style: "dashed" },
        { id: "ge_11", source: "g_sewing", target: "g_inline_qc", style: "solid", label: "Roving Check" },
        { id: "ge_12", source: "g_inline_qc", target: "g_endline_qc", style: "solid", label: "Pass Pcs" },
        { id: "ge_13", source: "g_server", target: "g_endline_qc", style: "dashed", label: "QC Rules" },
        { id: "ge_14", source: "g_endline_qc", target: "g_qms", style: "solid", label: "Final QA" },
      ];

      return buildBlueprint(
        "garments",
        "Garments Shop-Floor & MES Capacity Blueprint",
        "End-to-end garments floor architecture from Warehouse & Cutting through KANBAN Input, Sewing Lines, IoT Telemetry, In-Line/End-Line QC, and QMS.",
        "serial",
        nodes,
        edges
      );
    }

    case "wash": {
      const nodes: DiagramNode[] = [
        {
          id: "w_store",
          label: "Wash Receive Store",
          subtitle: "Challan Inward & Batching",
          kind: "warehouse",
          section: "Receive Store",
          x: 44,
          y: 120,
          width: 170,
          height: 84,
          accent: "#0ea5e9",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 680,
          shiftHours: 16,
          efficiencyPct: 90,
          manpower: 18,
          buyerRateUsd: 0.06,
          uom: "pcs",
          sequenceOrder: 1,
        },
        {
          id: "w_dry",
          label: "Dry Process Floor",
          subtitle: "Whisker, PP Spray, Laser",
          kind: "washing",
          section: "Dry Process",
          x: 280,
          y: 120,
          width: 176,
          height: 84,
          accent: "#f59e0b",
          isCapacityNode: true,
          machineCount: 18,
          capacityPerUnitHr: 155,
          shiftHours: 16,
          efficiencyPct: 84,
          manpower: 72,
          buyerRateUsd: 0.34,
          uom: "pcs",
          sequenceOrder: 2,
        },
        {
          id: "w_wet",
          label: "Wet Wash & Ozone",
          subtitle: "Front-Load Drums & Dyeing",
          kind: "washing",
          section: "Wet Wash",
          x: 526,
          y: 120,
          width: 180,
          height: 88,
          accent: "#0284c7",
          isCapacityNode: true,
          machineCount: 14,
          capacityPerUnitHr: 195,
          shiftHours: 16,
          efficiencyPct: 82,
          manpower: 54,
          buyerRateUsd: 0.68,
          uom: "pcs",
          sequenceOrder: 3,
        },
        {
          id: "w_dryer",
          label: "Hydro & Tumble Dryer",
          subtitle: "Steam & Gas Dryers",
          kind: "dryer",
          section: "Hydro & Drying",
          x: 774,
          y: 120,
          width: 174,
          height: 84,
          accent: "#ea580c",
          isCapacityNode: true,
          machineCount: 16,
          capacityPerUnitHr: 175,
          shiftHours: 16,
          efficiencyPct: 86,
          manpower: 28,
          buyerRateUsd: 0.22,
          uom: "pcs",
          sequenceOrder: 4,
        },
        {
          id: "w_qc",
          label: "Wash Shade QC & Dispatch",
          subtitle: "Shade Band & First/Last Log",
          kind: "endline_qc",
          section: "Wash QC",
          x: 774,
          y: 310,
          width: 174,
          height: 84,
          accent: "#0d9488",
          isCapacityNode: true,
          machineCount: 8,
          capacityPerUnitHr: 320,
          shiftHours: 16,
          efficiencyPct: 88,
          manpower: 26,
          buyerRateUsd: 0.14,
          uom: "pcs",
          sequenceOrder: 5,
        },
        {
          id: "w_etp_iot",
          label: "Chemical & ETP IoT",
          subtitle: "Dosing, Steam & Water Flow",
          kind: "iot",
          section: "Control & IoT",
          x: 526,
          y: 310,
          width: 180,
          height: 84,
          accent: "#6366f1",
          isCapacityNode: false,
          machineCount: 24,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 99,
          manpower: 6,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 91,
        },
        {
          id: "w_dash",
          label: "Wash Command Dashboard",
          subtitle: "Recipe, P&L & Delivery Plan",
          kind: "dashboard",
          section: "Control & IoT",
          x: 280,
          y: 310,
          width: 176,
          height: 84,
          accent: "#3b82f6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 100,
          manpower: 4,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 92,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "we_1", source: "w_store", target: "w_dry", style: "solid", label: "Batch Issue" },
        { id: "we_2", source: "w_dry", target: "w_wet", style: "solid", label: "Dry Finished" },
        { id: "we_3", source: "w_wet", target: "w_dryer", style: "solid", label: "Wet Lot" },
        { id: "we_4", source: "w_dryer", target: "w_qc", style: "solid", label: "Dried Lot" },
        { id: "we_5", source: "w_wet", target: "w_etp_iot", style: "dashed", bidirectional: true, label: "Dosing & Temp" },
        { id: "we_6", source: "w_etp_iot", target: "w_dash", style: "dashed", label: "Cost & Utility" },
        { id: "we_7", source: "w_dash", target: "w_store", style: "dashed", label: "Plan Sync" },
      ];

      return buildBlueprint(
        "wash",
        "Wash Plant & Dry Process Capacity Blueprint",
        "Garments washing unit flow covering Receive Store, Dry Process, Wet/Ozone Drums, Hydro/Dryers, Shade QC, and ETP IoT monitoring.",
        "serial",
        nodes,
        edges
      );
    }

    case "textile": {
      const nodes: DiagramNode[] = [
        {
          id: "t_yarn",
          label: "Yarn Warehouse",
          subtitle: "Lot Allocation & Moisture QC",
          kind: "warehouse",
          section: "Yarn Store",
          x: 40,
          y: 110,
          width: 168,
          height: 84,
          accent: "#0ea5e9",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 160,
          shiftHours: 22,
          efficiencyPct: 92,
          manpower: 16,
          buyerRateUsd: 0.14,
          uom: "kg",
          sequenceOrder: 1,
        },
        {
          id: "t_knit",
          label: "Circular Knitting",
          subtitle: "Single Jersey, Fleece, Rib",
          kind: "knitting",
          section: "Knitting",
          x: 274,
          y: 110,
          width: 174,
          height: 84,
          accent: "#4f46e5",
          isCapacityNode: true,
          machineCount: 28,
          capacityPerUnitHr: 18,
          shiftHours: 22,
          efficiencyPct: 84,
          manpower: 44,
          buyerRateUsd: 0.92,
          uom: "kg",
          sequenceOrder: 2,
        },
        {
          id: "t_dye",
          label: "Dyeing & Lab Dip",
          subtitle: "HTHP Soft-Flow Vats",
          kind: "dyeing",
          section: "Dyeing",
          x: 516,
          y: 110,
          width: 174,
          height: 84,
          accent: "#0891b2",
          isCapacityNode: true,
          machineCount: 12,
          capacityPerUnitHr: 42,
          shiftHours: 22,
          efficiencyPct: 82,
          manpower: 38,
          buyerRateUsd: 1.65,
          uom: "kg",
          sequenceOrder: 3,
        },
        {
          id: "t_finish",
          label: "Stenter & Compacting",
          subtitle: "GSM, Dia & Shrinkage Control",
          kind: "stenter",
          section: "Finishing",
          x: 758,
          y: 110,
          width: 176,
          height: 84,
          accent: "#2563eb",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 135,
          shiftHours: 20,
          efficiencyPct: 86,
          manpower: 24,
          buyerRateUsd: 0.68,
          uom: "kg",
          sequenceOrder: 4,
        },
        {
          id: "t_4pt",
          label: "4-Point Fabric QC",
          subtitle: "CPL & Roll Grading",
          kind: "endline_qc",
          section: "Fabric QC",
          x: 758,
          y: 300,
          width: 176,
          height: 84,
          accent: "#0d9488",
          isCapacityNode: true,
          machineCount: 6,
          capacityPerUnitHr: 92,
          shiftHours: 20,
          efficiencyPct: 88,
          manpower: 20,
          buyerRateUsd: 0.21,
          uom: "kg",
          sequenceOrder: 5,
        },
        {
          id: "t_iot",
          label: "Dye-House PLC / IoT",
          subtitle: "Liquor Ratio & Steam Loop",
          kind: "iot",
          section: "Control & IoT",
          x: 516,
          y: 300,
          width: 174,
          height: 84,
          accent: "#6366f1",
          isCapacityNode: false,
          machineCount: 40,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 99,
          manpower: 4,
          buyerRateUsd: 0,
          uom: "kg",
          sequenceOrder: 91,
        },
        {
          id: "t_dash",
          label: "Textile CPL Dashboard",
          subtitle: "Process Loss & Costing",
          kind: "dashboard",
          section: "Control & IoT",
          x: 274,
          y: 300,
          width: 174,
          height: 84,
          accent: "#3b82f6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 100,
          manpower: 3,
          buyerRateUsd: 0,
          uom: "kg",
          sequenceOrder: 92,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "te_1", source: "t_yarn", target: "t_knit", style: "solid", label: "Yarn Issue" },
        { id: "te_2", source: "t_knit", target: "t_dye", style: "solid", label: "Grey Rolls" },
        { id: "te_3", source: "t_dye", target: "t_finish", style: "solid", label: "Dyed Batch" },
        { id: "te_4", source: "t_finish", target: "t_4pt", style: "solid", label: "Finished Rolls" },
        { id: "te_5", source: "t_dye", target: "t_iot", style: "dashed", bidirectional: true, label: "PLC Curve" },
        { id: "te_6", source: "t_iot", target: "t_dash", style: "dashed", label: "Loss & Utility" },
        { id: "te_7", source: "t_4pt", target: "t_dash", style: "dashed", label: "CPL Report" },
      ];

      return buildBlueprint(
        "textile",
        "Textile Mill Knit-Dye-Finish Capacity Blueprint",
        "Integrated fabric mill capacity flow across Yarn Store, Circular Knitting, HTHP Dyeing, Stenter Finishing, and 4-Point Fabric Inspection.",
        "serial",
        nodes,
        edges
      );
    }

    case "print-emb": {
      const nodes: DiagramNode[] = [
        {
          id: "p_in",
          label: "Cut Panel Store",
          subtitle: "Bundle Receive & Sort",
          kind: "store",
          section: "Panel Store",
          x: 48,
          y: 196,
          width: 168,
          height: 84,
          accent: "#0ea5e9",
          isCapacityNode: false,
          machineCount: 4,
          capacityPerUnitHr: 0,
          shiftHours: 10,
          efficiencyPct: 92,
          manpower: 14,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 1,
        },
        {
          id: "p_screen",
          label: "Auto Screen Print",
          subtitle: "12-Station Rotary Carousels",
          kind: "printing",
          section: "Screen Printing",
          x: 310,
          y: 80,
          width: 184,
          height: 88,
          accent: "#7c3aed",
          isCapacityNode: true,
          machineCount: 6,
          capacityPerUnitHr: 420,
          shiftHours: 10,
          efficiencyPct: 82,
          manpower: 48,
          buyerRateUsd: 0.48,
          uom: "pcs",
          sequenceOrder: 2,
        },
        {
          id: "p_hd",
          label: "HD & Discharge Table",
          subtitle: "High-Density / Foil / Puff",
          kind: "printing",
          section: "Specialty Print",
          x: 310,
          y: 224,
          width: 184,
          height: 84,
          accent: "#6d28d9",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 190,
          shiftHours: 10,
          efficiencyPct: 78,
          manpower: 28,
          buyerRateUsd: 0.76,
          uom: "pcs",
          sequenceOrder: 3,
        },
        {
          id: "p_emb",
          label: "Multi-Head Embroidery",
          subtitle: "20-Head Tajima / Barudan",
          kind: "embroidery",
          section: "Embroidery",
          x: 310,
          y: 368,
          width: 184,
          height: 88,
          accent: "#9333ea",
          isCapacityNode: true,
          machineCount: 12,
          capacityPerUnitHr: 125,
          shiftHours: 16,
          efficiencyPct: 80,
          manpower: 36,
          buyerRateUsd: 0.56,
          uom: "pcs",
          sequenceOrder: 4,
        },
        {
          id: "p_curing",
          label: "Curing & Wash-Fastness",
          subtitle: "IR Tunnel & Croaking Check",
          kind: "endline_qc",
          section: "Curing & QC",
          x: 616,
          y: 196,
          width: 180,
          height: 88,
          accent: "#0d9488",
          isCapacityNode: false,
          machineCount: 4,
          capacityPerUnitHr: 0,
          shiftHours: 12,
          efficiencyPct: 92,
          manpower: 22,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 5,
        },
        {
          id: "p_dash",
          label: "Embellishment Dashboard",
          subtitle: "Stitch Count & Ink Cost",
          kind: "dashboard",
          section: "Control & IoT",
          x: 880,
          y: 196,
          width: 176,
          height: 88,
          accent: "#3b82f6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 100,
          manpower: 4,
          buyerRateUsd: 0,
          uom: "pcs",
          sequenceOrder: 90,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "pe_1", source: "p_in", target: "p_screen", style: "solid", label: "Print Bundles" },
        { id: "pe_2", source: "p_in", target: "p_hd", style: "solid", label: "Specialty Lots" },
        { id: "pe_3", source: "p_in", target: "p_emb", style: "solid", label: "Emb Panels" },
        { id: "pe_4", source: "p_screen", target: "p_curing", style: "solid" },
        { id: "pe_5", source: "p_hd", target: "p_curing", style: "solid" },
        { id: "pe_6", source: "p_emb", target: "p_curing", style: "solid" },
        { id: "pe_7", source: "p_curing", target: "p_dash", style: "dashed", label: "QC & Dispatch" },
      ];

      return buildBlueprint(
        "print-emb",
        "Printing & Embroidery Parallel Capacity Blueprint",
        "Parallel embellishment floor combining Rotary Screen Print, Specialty HD Print, and Multi-Head Embroidery with Curing & Quality release.",
        "parallel",
        nodes,
        edges
      );
    }

    case "logistics": {
      const nodes: DiagramNode[] = [
        {
          id: "l_in",
          label: "Inbound Receiving Dock",
          subtitle: "GRN, Weight & Barcode",
          kind: "warehouse",
          section: "Inbound Dock",
          x: 44,
          y: 132,
          width: 174,
          height: 84,
          accent: "#0ea5e9",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 75,
          shiftHours: 10,
          efficiencyPct: 90,
          manpower: 16,
          buyerRateUsd: 0.95,
          uom: "ctn",
          sequenceOrder: 1,
        },
        {
          id: "l_store",
          label: "Trims & Bin Store",
          subtitle: "FIFO Rack & Kitting",
          kind: "store",
          section: "Trims & Store",
          x: 288,
          y: 132,
          width: 174,
          height: 84,
          accent: "#0f766e",
          isCapacityNode: true,
          machineCount: 6,
          capacityPerUnitHr: 48,
          shiftHours: 10,
          efficiencyPct: 88,
          manpower: 22,
          buyerRateUsd: 1.15,
          uom: "ctn",
          sequenceOrder: 2,
        },
        {
          id: "l_pack",
          label: "Final Carton Packing",
          subtitle: "Poly, Assortment & Metal Det.",
          kind: "packing",
          section: "Packing",
          x: 534,
          y: 132,
          width: 178,
          height: 84,
          accent: "#d97706",
          isCapacityNode: true,
          machineCount: 8,
          capacityPerUnitHr: 32,
          shiftHours: 10,
          efficiencyPct: 86,
          manpower: 44,
          buyerRateUsd: 1.85,
          uom: "ctn",
          sequenceOrder: 3,
        },
        {
          id: "l_port",
          label: "Container & Export Gate",
          subtitle: "C&F, BL & Chittagong/Air",
          kind: "shipping",
          section: "Export Dispatch",
          x: 786,
          y: 132,
          width: 184,
          height: 84,
          accent: "#b45309",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 68,
          shiftHours: 10,
          efficiencyPct: 90,
          manpower: 16,
          buyerRateUsd: 3.10,
          uom: "ctn",
          sequenceOrder: 4,
        },
        {
          id: "l_dash",
          label: "SCM & Shipment Control",
          subtitle: "Vessel Cutoff & ETD Tracker",
          kind: "dashboard",
          section: "Control & IoT",
          x: 410,
          y: 316,
          width: 210,
          height: 84,
          accent: "#3b82f6",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 100,
          manpower: 6,
          buyerRateUsd: 0,
          uom: "ctn",
          sequenceOrder: 90,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "le_1", source: "l_in", target: "l_store", style: "solid", label: "Putaway" },
        { id: "le_2", source: "l_store", target: "l_pack", style: "solid", label: "Trims & Cartons" },
        { id: "le_3", source: "l_pack", target: "l_port", style: "solid", label: "Sealed Export Ctns" },
        { id: "le_4", source: "l_store", target: "l_dash", style: "dashed", label: "Inventory" },
        { id: "le_5", source: "l_port", target: "l_dash", style: "dashed", label: "ETD & BL" },
      ];

      return buildBlueprint(
        "logistics",
        "Supply Chain, Warehouse & Export Dispatch Blueprint",
        "Material inward, trims kitting, export carton packing, and port dispatch capacity planning.",
        "serial",
        nodes,
        edges
      );
    }

    case "core": {
      const nodes: DiagramNode[] = [
        {
          id: "c_merch",
          label: "Merchandising & Costing",
          subtitle: "FOB Sheet & Buyer BOM",
          kind: "office",
          section: "Merchandising",
          x: 56,
          y: 120,
          width: 184,
          height: 86,
          accent: "#0369a1",
          isCapacityNode: true,
          machineCount: 8,
          capacityPerUnitHr: 0.45,
          shiftHours: 8,
          efficiencyPct: 90,
          manpower: 24,
          buyerRateUsd: 260,
          uom: "orders",
          sequenceOrder: 1,
        },
        {
          id: "c_sample",
          label: "Sample & Techpack Lab",
          subtitle: "Proto, Fit, PP & Size-Set",
          kind: "sewing",
          section: "Sample Dev",
          x: 320,
          y: 120,
          width: 184,
          height: 86,
          accent: "#0284c7",
          isCapacityNode: true,
          machineCount: 12,
          capacityPerUnitHr: 0.35,
          shiftHours: 8,
          efficiencyPct: 86,
          manpower: 32,
          buyerRateUsd: 190,
          uom: "orders",
          sequenceOrder: 2,
        },
        {
          id: "c_booking",
          label: "Order Booking & TNA",
          subtitle: "Master Plan & Critical Path",
          kind: "office",
          section: "Booking & TNA",
          x: 586,
          y: 120,
          width: 184,
          height: 86,
          accent: "#0f766e",
          isCapacityNode: true,
          machineCount: 6,
          capacityPerUnitHr: 0.5,
          shiftHours: 8,
          efficiencyPct: 92,
          manpower: 14,
          buyerRateUsd: 210,
          uom: "orders",
          sequenceOrder: 3,
        },
        {
          id: "c_lc",
          label: "Commercial & LC Desk",
          subtitle: "Master LC, BTB & Export Docs",
          kind: "office",
          section: "Commercial LC",
          x: 850,
          y: 120,
          width: 184,
          height: 86,
          accent: "#4f46e5",
          isCapacityNode: true,
          machineCount: 5,
          capacityPerUnitHr: 0.48,
          shiftHours: 8,
          efficiencyPct: 94,
          manpower: 12,
          buyerRateUsd: 240,
          uom: "orders",
          sequenceOrder: 4,
        },
        {
          id: "c_server",
          label: "Core ERP Master DB",
          subtitle: "Buyer Data Bank & Sync",
          kind: "server",
          section: "Control & IoT",
          x: 452,
          y: 312,
          width: 196,
          height: 84,
          accent: "#475569",
          isCapacityNode: false,
          machineCount: 2,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 99.9,
          manpower: 4,
          buyerRateUsd: 0,
          uom: "orders",
          sequenceOrder: 90,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "ce_1", source: "c_merch", target: "c_sample", style: "solid", label: "Techpack" },
        { id: "ce_2", source: "c_sample", target: "c_booking", style: "solid", label: "PP Approved" },
        { id: "ce_3", source: "c_booking", target: "c_lc", style: "solid", label: "PO Confirmed" },
        { id: "ce_4", source: "c_merch", target: "c_server", style: "dashed" },
        { id: "ce_5", source: "c_booking", target: "c_server", style: "dashed", label: "TNA Sync" },
        { id: "ce_6", source: "c_lc", target: "c_server", style: "dashed" },
      ];

      return buildBlueprint(
        "core",
        "Core ERP, Merchandising & Commercial Capacity Blueprint",
        "Order lifecycle throughput across Merchandising Costing, Sample Lab, Order Booking/TNA, and Commercial LC processing.",
        "parallel",
        nodes,
        edges
      );
    }

    case "shared":
    default: {
      const nodes: DiagramNode[] = [
        {
          id: "s_hrd",
          label: "HRD & Attendance Payroll",
          subtitle: "8-5 Shift, OT & Compliance",
          kind: "office",
          section: "HRD & Payroll",
          x: 56,
          y: 124,
          width: 186,
          height: 84,
          accent: "#0f766e",
          isCapacityNode: true,
          machineCount: 6,
          capacityPerUnitHr: 3.5,
          shiftHours: 8,
          efficiencyPct: 92,
          manpower: 18,
          buyerRateUsd: 24,
          uom: "audits",
          sequenceOrder: 1,
        },
        {
          id: "s_ie",
          label: "IE & Capacity Planning",
          subtitle: "SMV, GSD & Line Layouts",
          kind: "manager",
          section: "IE & Planning",
          x: 318,
          y: 124,
          width: 186,
          height: 84,
          accent: "#6366f1",
          isCapacityNode: true,
          machineCount: 8,
          capacityPerUnitHr: 2.8,
          shiftHours: 8,
          efficiencyPct: 90,
          manpower: 16,
          buyerRateUsd: 32,
          uom: "audits",
          sequenceOrder: 2,
        },
        {
          id: "s_etp",
          label: "ETP, Boiler & Utility Ops",
          subtitle: "ZDHC, Power & Steam Plant",
          kind: "iot",
          section: "Utility & ETP",
          x: 582,
          y: 124,
          width: 186,
          height: 84,
          accent: "#0284c7",
          isCapacityNode: true,
          machineCount: 10,
          capacityPerUnitHr: 2.5,
          shiftHours: 24,
          efficiencyPct: 94,
          manpower: 24,
          buyerRateUsd: 18,
          uom: "audits",
          sequenceOrder: 3,
        },
        {
          id: "s_comp",
          label: "Compliance & QA Audit",
          subtitle: "BSCI, WRAP, RSC & Buyer ESG",
          kind: "qms",
          section: "Compliance",
          x: 846,
          y: 124,
          width: 186,
          height: 84,
          accent: "#475569",
          isCapacityNode: true,
          machineCount: 4,
          capacityPerUnitHr: 2.2,
          shiftHours: 8,
          efficiencyPct: 95,
          manpower: 10,
          buyerRateUsd: 45,
          uom: "audits",
          sequenceOrder: 4,
        },
        {
          id: "s_server",
          label: "Enterprise ERP Cloud",
          subtitle: "RBAC, Backup & Telemetry",
          kind: "server",
          section: "Control & IoT",
          x: 450,
          y: 312,
          width: 196,
          height: 84,
          accent: "#334155",
          isCapacityNode: false,
          machineCount: 4,
          capacityPerUnitHr: 0,
          shiftHours: 24,
          efficiencyPct: 99.9,
          manpower: 6,
          buyerRateUsd: 0,
          uom: "audits",
          sequenceOrder: 90,
        },
      ];

      const edges: DiagramEdge[] = [
        { id: "se_1", source: "s_hrd", target: "s_server", style: "dashed", label: "Payroll & OT" },
        { id: "se_2", source: "s_ie", target: "s_server", style: "dashed", label: "Capacity Specs" },
        { id: "se_3", source: "s_etp", target: "s_server", style: "dashed", label: "Utility Meter" },
        { id: "se_4", source: "s_comp", target: "s_server", style: "dashed", label: "Audit Score" },
        { id: "se_5", source: "s_ie", target: "s_comp", style: "solid", label: "Standards" },
      ];

      return buildBlueprint(
        "shared",
        "Shared Services, IE, HRD & Compliance Blueprint",
        "Cross-plant operational support capacity covering HRD Payroll, Industrial Engineering, ETP/Utilities, and Buyer Compliance.",
        "parallel",
        nodes,
        edges
      );
    }
  }
}

const VALID_KINDS = new Set<DiagramNodeKind>(DIAGRAM_STENCILS.map((s) => s.kind));

function cleanText(val: unknown, maxLen: number, fallback: string): string {
  const raw = typeof val === "string" ? val : "";
  const stripped = raw.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  return (stripped || fallback).slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanColor(val: unknown, fallback: string): string {
  if (typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

/**
 * Server & client-side strict sanitizer + authoritative capacity recomputation.
 */
export function sanitizeBlueprintInput(
  raw: Partial<ModuleDiagramBlueprint> | null | undefined,
  unitKey: DiagramUnitKey,
  actor: string
): ModuleDiagramBlueprint {
  const fallback = getDefaultBlueprintForUnit(unitKey);
  const meta = DIAGRAM_UNIT_MAP[unitKey];

  const flowMode: DiagramFlowMode =
    raw?.flowMode === "parallel" || raw?.flowMode === "serial"
      ? raw.flowMode
      : fallback.flowMode;
  const workingDaysPerMonth = Math.round(
    clampNum(raw?.workingDaysPerMonth, 1, 31, fallback.workingDaysPerMonth)
  );
  const canvasWidth = Math.round(clampNum(raw?.canvasWidth, 800, 3200, 1180));
  const canvasHeight = Math.round(clampNum(raw?.canvasHeight, 440, 2000, 560));

  const rawNodes = Array.isArray(raw?.nodes) ? raw!.nodes.slice(0, 120) : fallback.nodes;
  const seenNodeIds = new Set<string>();
  const nodes: DiagramNode[] = [];

  for (let i = 0; i < rawNodes.length; i++) {
    const n = rawNodes[i] as Partial<DiagramNode>;
    const rawId = cleanText(n?.id, 64, `node_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    const id = seenNodeIds.has(rawId) ? `${rawId}_${i}` : rawId;
    seenNodeIds.add(id);

    const kind: DiagramNodeKind =
      typeof n?.kind === "string" && VALID_KINDS.has(n.kind as DiagramNodeKind)
        ? (n.kind as DiagramNodeKind)
        : "sewing";

    nodes.push({
      id,
      label: cleanText(n?.label, 64, "Station"),
      subtitle: cleanText(n?.subtitle, 96, ""),
      kind,
      section: cleanText(n?.section, 48, "General"),
      x: Math.round(clampNum(n?.x, 0, canvasWidth - 80, 40 + (i % 5) * 200)),
      y: Math.round(clampNum(n?.y, 0, canvasHeight - 60, 40 + Math.floor(i / 5) * 140)),
      width: Math.round(clampNum(n?.width, 120, 320, 172)),
      height: Math.round(clampNum(n?.height, 64, 180, 84)),
      accent: cleanColor(n?.accent, meta.accentColor),
      isCapacityNode: Boolean(n?.isCapacityNode),
      machineCount: clampNum(n?.machineCount, 0, 10000, 1),
      capacityPerUnitHr: clampNum(n?.capacityPerUnitHr, 0, 100000, 0),
      shiftHours: clampNum(n?.shiftHours, 0, 24, 8),
      efficiencyPct: clampNum(n?.efficiencyPct, 0, 100, 85),
      manpower: Math.round(clampNum(n?.manpower, 0, 50000, 0)),
      buyerRateUsd: Number(clampNum(n?.buyerRateUsd, 0, 100000, 0).toFixed(4)),
      uom: cleanText(n?.uom, 16, meta.defaultUom),
      sequenceOrder: Math.round(clampNum(n?.sequenceOrder, 1, 999, i + 1)),
    });
  }

  const rawEdges = Array.isArray(raw?.edges) ? raw!.edges.slice(0, 250) : fallback.edges;
  const seenEdgeIds = new Set<string>();
  const edges: DiagramEdge[] = [];

  for (let i = 0; i < rawEdges.length; i++) {
    const e = rawEdges[i] as Partial<DiagramEdge>;
    const source = cleanText(e?.source, 64, "");
    const target = cleanText(e?.target, 64, "");
    if (!source || !target || source === target) continue;
    if (!seenNodeIds.has(source) || !seenNodeIds.has(target)) continue;

    const rawId = cleanText(e?.id, 64, `edge_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    const id = seenEdgeIds.has(rawId) ? `${rawId}_${i}` : rawId;
    seenEdgeIds.add(id);

    edges.push({
      id,
      source,
      target,
      label: cleanText(e?.label, 48, ""),
      style: e?.style === "dashed" ? "dashed" : "solid",
      bidirectional: Boolean(e?.bidirectional),
      color: e?.color ? cleanColor(e.color, "#64748b") : undefined,
    });
  }

  return {
    id: `diagram_${unitKey}`,
    unitKey,
    title: cleanText(raw?.title, 120, fallback.title),
    description: cleanText(raw?.description, 260, fallback.description),
    flowMode,
    workingDaysPerMonth,
    canvasWidth,
    canvasHeight,
    nodes,
    edges,
    computedCapacity: computeDiagramCapacity(
      nodes,
      edges,
      flowMode,
      workingDaysPerMonth,
      meta.defaultUom
    ),
    updatedAt: new Date().toISOString(),
    updatedBy: cleanText(actor, 96, "Planning Team"),
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Exports a blueprint to genuine Draw.io (.drawio / mxGraphModel XML) format,
 * openable directly in draw.io web or drawio-desktop, while preserving ERP capacity metadata.
 */
export function exportBlueprintToDrawioXml(blueprint: ModuleDiagramBlueprint): string {
  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<mxfile host="ToolsBD-ERP" modified="${escapeXml(blueprint.updatedAt)}" agent="ToolsBD Planning Studio" version="24.0.0">`,
    `  <diagram id="${escapeXml(blueprint.id)}" name="${escapeXml(blueprint.title)}">`,
    `    <mxGraphModel dx="1200" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${blueprint.canvasWidth}" pageHeight="${blueprint.canvasHeight}">`,
    `      <root>`,
    `        <mxCell id="0"/>`,
    `        <mxCell id="1" parent="0"/>`,
  ];

  for (const node of blueprint.nodes) {
    const style = `rounded=1;whiteSpace=wrap;html=0;fillColor=#ffffff;strokeColor=${node.accent};strokeWidth=2;fontColor=#0f172a;fontStyle=1;`;
    const labelText = node.subtitle ? `${node.label}\n${node.subtitle}` : node.label;
    lines.push(
      `        <object id="${escapeXml(node.id)}" label="${escapeXml(labelText)}" erpKind="${escapeXml(node.kind)}" erpSection="${escapeXml(node.section)}" erpIsCapacity="${node.isCapacityNode ? "1" : "0"}" erpMachines="${node.machineCount}" erpCapHr="${node.capacityPerUnitHr}" erpShift="${node.shiftHours}" erpEff="${node.efficiencyPct}" erpManpower="${node.manpower}" erpRate="${node.buyerRateUsd}" erpUom="${escapeXml(node.uom)}" erpSeq="${node.sequenceOrder}" erpAccent="${escapeXml(node.accent)}">`
    );
    lines.push(`          <mxCell style="${escapeXml(style)}" vertex="1" parent="1">`);
    lines.push(
      `            <mxGeometry x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" as="geometry"/>`
    );
    lines.push(`          </mxCell>`);
    lines.push(`        </object>`);
  }

  for (const edge of blueprint.edges) {
    const dashed = edge.style === "dashed" ? "dashed=1;dashPattern=6 4;" : "";
    const startArrow = edge.bidirectional ? "startArrow=classic;" : "startArrow=none;";
    const edgeColor = edge.color || "#475569";
    const style = `edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=0;${dashed}${startArrow}endArrow=classic;strokeColor=${edgeColor};strokeWidth=1.5;`;
    lines.push(
      `        <mxCell id="${escapeXml(edge.id)}" value="${escapeXml(edge.label || "")}" style="${escapeXml(style)}" edge="1" parent="1" source="${escapeXml(edge.source)}" target="${escapeXml(edge.target)}">`
    );
    lines.push(`          <mxGeometry relative="1" as="geometry"/>`);
    lines.push(`        </mxCell>`);
  }

  lines.push(`      </root>`);
  lines.push(`    </mxGraphModel>`);
  lines.push(`  </diagram>`);
  lines.push(`</mxfile>`);
  return lines.join("\n");
}

function inferKindFromLabel(label: string): DiagramNodeKind {
  const l = label.toLowerCase();
  if (l.includes("ware") || l.includes("store")) return "warehouse";
  if (l.includes("cut")) return "cutting";
  if (l.includes("input") || l.includes("kanban")) return "input";
  if (l.includes("sew")) return "sewing";
  if (l.includes("in-line") || l.includes("inline")) return "inline_qc";
  if (l.includes("end-line") || l.includes("endline") || l.includes("qc")) return "endline_qc";
  if (l.includes("qms")) return "qms";
  if (l.includes("iot") || l.includes("sensor")) return "iot";
  if (l.includes("server") || l.includes("cloud")) return "server";
  if (l.includes("manager") || l.includes("man")) return "manager";
  if (l.includes("dash")) return "dashboard";
  if (l.includes("knit")) return "knitting";
  if (l.includes("dye")) return "dyeing";
  if (l.includes("stenter") || l.includes("finish")) return "stenter";
  if (l.includes("print")) return "printing";
  if (l.includes("emb")) return "embroidery";
  if (l.includes("wash")) return "washing";
  if (l.includes("dry")) return "dryer";
  if (l.includes("pack") || l.includes("carton")) return "packing";
  if (l.includes("port") || l.includes("ship") || l.includes("export")) return "shipping";
  return "office";
}

/**
 * Safely imports a Draw.io (.drawio / mxGraph XML) file in the browser using DOMParser.
 * Never uses innerHTML; strips all HTML tags from labels and caps nodes/edges.
 */
export function importDrawioXmlToBlueprint(
  xmlText: string,
  unitKey: DiagramUnitKey,
  actor = "Planning Team"
): { blueprint?: ModuleDiagramBlueprint; error?: string } {
  if (typeof DOMParser === "undefined") {
    return { error: "XML parser is only available in browser context." };
  }
  if (!xmlText || xmlText.length > 500_000) {
    return { error: "Diagram XML file is empty or exceeds 500 KB limit." };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  if (doc.querySelector("parsererror")) {
    return { error: "Invalid .drawio XML file. Please export uncompressed XML from draw.io." };
  }

  const meta = DIAGRAM_UNIT_MAP[unitKey];
  const diagramEl = doc.querySelector("diagram");
  const title = cleanText(diagramEl?.getAttribute("name"), 120, `${meta.name} Diagram`);

  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  const validNodeIds = new Set<string>();

  const objectEls = Array.from(doc.querySelectorAll("root > object"));
  const cellEls = Array.from(doc.querySelectorAll("root > mxCell"));

  const parseVertex = (
    id: string,
    rawLabel: string,
    cell: Element,
    attrsEl?: Element
  ) => {
    if (nodes.length >= 120) return;
    const geom = cell.querySelector("mxGeometry");
    const x = clampNum(geom?.getAttribute("x"), 0, 2600, 40 + (nodes.length % 5) * 200);
    const y = clampNum(geom?.getAttribute("y"), 0, 1800, 40 + Math.floor(nodes.length / 5) * 130);
    const width = clampNum(geom?.getAttribute("width"), 120, 320, 172);
    const height = clampNum(geom?.getAttribute("height"), 64, 180, 84);

    const stripped = rawLabel.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "").trim();
    const [firstLine, ...rest] = stripped.split("\n").map((s) => s.trim()).filter(Boolean);
    const label = cleanText(firstLine, 64, `Node ${nodes.length + 1}`);
    const subtitle = cleanText(rest.join(" "), 96, "");

    const attrKind = attrsEl?.getAttribute("erpKind");
    const kind: DiagramNodeKind =
      attrKind && VALID_KINDS.has(attrKind as DiagramNodeKind)
        ? (attrKind as DiagramNodeKind)
        : inferKindFromLabel(label);

    const stencil = DIAGRAM_STENCILS.find((s) => s.kind === kind) || DIAGRAM_STENCILS[0];
    const isCapAttr = attrsEl?.getAttribute("erpIsCapacity");
    const isCapacityNode = isCapAttr !== null && isCapAttr !== undefined
      ? isCapAttr === "1" || isCapAttr === "true"
      : stencil.isCapacityNode;

    const cleanId = cleanText(id, 64, `imp_${nodes.length + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    validNodeIds.add(cleanId);

    nodes.push({
      id: cleanId,
      label,
      subtitle,
      kind,
      section: cleanText(attrsEl?.getAttribute("erpSection"), 48, stencil.defaultSection),
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
      accent: cleanColor(attrsEl?.getAttribute("erpAccent"), stencil.accent),
      isCapacityNode,
      machineCount: clampNum(attrsEl?.getAttribute("erpMachines"), 0, 10000, stencil.defaultMachines),
      capacityPerUnitHr: clampNum(attrsEl?.getAttribute("erpCapHr"), 0, 100000, stencil.defaultCapPerHr),
      shiftHours: clampNum(attrsEl?.getAttribute("erpShift"), 0, 24, stencil.defaultShiftHours),
      efficiencyPct: clampNum(attrsEl?.getAttribute("erpEff"), 0, 100, stencil.defaultEfficiency),
      manpower: Math.round(clampNum(attrsEl?.getAttribute("erpManpower"), 0, 50000, stencil.defaultManpower)),
      buyerRateUsd: clampNum(attrsEl?.getAttribute("erpRate"), 0, 100000, stencil.defaultBuyerRate),
      uom: cleanText(attrsEl?.getAttribute("erpUom"), 16, meta.defaultUom),
      sequenceOrder: Math.round(clampNum(attrsEl?.getAttribute("erpSeq"), 1, 999, nodes.length + 1)),
    });
  };

  for (const obj of objectEls) {
    const cell = obj.querySelector("mxCell");
    if (!cell || cell.getAttribute("vertex") !== "1") continue;
    parseVertex(
      obj.getAttribute("id") || `obj_${nodes.length + 1}`,
      obj.getAttribute("label") || "",
      cell,
      obj
    );
  }

  for (const cell of cellEls) {
    const id = cell.getAttribute("id") || "";
    if (id === "0" || id === "1") continue;
    if (cell.getAttribute("vertex") === "1") {
      parseVertex(id, cell.getAttribute("value") || "", cell);
    }
  }

  for (const cell of cellEls) {
    if (edges.length >= 250) break;
    if (cell.getAttribute("edge") !== "1") continue;
    const source = cleanText(cell.getAttribute("source"), 64, "").replace(/[^a-zA-Z0-9_-]/g, "_");
    const target = cleanText(cell.getAttribute("target"), 64, "").replace(/[^a-zA-Z0-9_-]/g, "_");
    if (!validNodeIds.has(source) || !validNodeIds.has(target)) continue;
    const style = cell.getAttribute("style") || "";
    edges.push({
      id: cleanText(cell.getAttribute("id"), 64, `imp_e_${edges.length + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_"),
      source,
      target,
      label: cleanText(cell.getAttribute("value"), 48, ""),
      style: style.includes("dashed=1") ? "dashed" : "solid",
      bidirectional: style.includes("startArrow=classic") || style.includes("startArrow=block"),
    });
  }

  if (nodes.length === 0) {
    return {
      error:
        "No diagram blocks found. Note: draw.io compressed XML must be exported with 'Compressed' unchecked (File -> Export as -> XML).",
    };
  }

  const blueprint = sanitizeBlueprintInput(
    {
      unitKey,
      title,
      flowMode: meta.defaultFlowMode,
      workingDaysPerMonth: meta.workingDaysPerMonth,
      nodes,
      edges,
    },
    unitKey,
    actor
  );
  return { blueprint };
}
