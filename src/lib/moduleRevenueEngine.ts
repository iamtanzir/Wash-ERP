/**
 * Universal Cross-Module Buyer Budget & Revenue P&L Engine
 *
 * Every ERP module (Core, Textile, Garments, Print & Emb, Wash, Logistics, Shared)
 * has buyer-allocated budgets, earned revenue, direct costs, net profit/margin,
 * and live linkage to that module's Draw.io Diagram-Driven Production Capacity.
 */

import {
  ALL_DIAGRAM_UNITS,
  DIAGRAM_UNIT_MAP,
  type ComputedDiagramCapacity,
  type DiagramUnitKey,
} from "./diagramCapacityEngine.js";

export interface ModuleRevenueCategory {
  id: string;
  name: string;
  section: string;
  uom: string;
  buyerBudgetVolume: number;
  actualVolume: number;
  buyerBudgetRateUsd: number;
  actualRateUsd: number;
  directMaterialCostPerUnitUsd: number;
  utilityCostPerUnitUsd: number;
  laborOverheadPerUnitUsd: number;
  color: string;
}

export interface ModuleRevenueConfig {
  id: string;
  unitKey: DiagramUnitKey;
  unitTitle: string;
  periodLabel: string;
  bdtPerUsd: number;
  notes: string;
  categories: ModuleRevenueCategory[];
  updatedAt: string;
  updatedBy: string;
}

export interface ComputedRevenueRow {
  id: string;
  name: string;
  section: string;
  uom: string;
  buyerBudgetVolume: number;
  actualVolume: number;
  buyerBudgetRateUsd: number;
  actualRateUsd: number;
  buyerBudgetUsd: number;
  actualRevenueUsd: number;
  materialCostUsd: number;
  utilityCostUsd: number;
  laborCostUsd: number;
  totalCostUsd: number;
  netProfitUsd: number;
  marginPct: number;
  budgetUtilizationPct: number;
  budgetVarianceUsd: number;
  color: string;
}

export interface ComputedModuleRevenue {
  unitKey: DiagramUnitKey;
  unitTitle: string;
  periodLabel: string;
  bdtPerUsd: number;
  rows: ComputedRevenueRow[];
  totalBuyerBudgetUsd: number;
  totalActualRevenueUsd: number;
  totalMaterialCostUsd: number;
  totalUtilityCostUsd: number;
  totalLaborCostUsd: number;
  totalOperatingCostUsd: number;
  totalNetProfitUsd: number;
  netMarginPct: number;
  budgetUtilizationPct: number;
  budgetVarianceUsd: number;
  totalBudgetVolume: number;
  totalActualVolume: number;
  primaryUom: string;
  diagramMonthlyCapacityCeilingUsd: number | null;
  diagramMonthlyVolumeCeiling: number | null;
  capacityUtilizationPct: number | null;
}

export interface ConsolidatedUnitSummary {
  unitKey: DiagramUnitKey;
  unitTitle: string;
  shortLabel: string;
  color: string;
  buyerBudgetUsd: number;
  actualRevenueUsd: number;
  operatingCostUsd: number;
  netProfitUsd: number;
  marginPct: number;
  budgetUtilizationPct: number;
  diagramCapacityCeilingUsd: number;
}

export interface ConsolidatedRevenueRollup {
  bdtPerUsd: number;
  units: ConsolidatedUnitSummary[];
  totalBuyerBudgetUsd: number;
  totalActualRevenueUsd: number;
  totalOperatingCostUsd: number;
  totalNetProfitUsd: number;
  netMarginPct: number;
  budgetUtilizationPct: number;
  totalDiagramCapacityCeilingUsd: number;
}

export function getDefaultModuleRevenueConfig(unitKey: DiagramUnitKey): ModuleRevenueConfig {
  const meta = DIAGRAM_UNIT_MAP[unitKey];
  const now = new Date().toISOString();

  const configs: Record<DiagramUnitKey, ModuleRevenueCategory[]> = {
    garments: [
      {
        id: "g_cat_cut",
        name: "Cutting & CAD Marker Budget",
        section: "Cutting",
        uom: "pcs",
        buyerBudgetVolume: 218400,
        actualVolume: 204600,
        buyerBudgetRateUsd: 0.24,
        actualRateUsd: 0.24,
        directMaterialCostPerUnitUsd: 0.04,
        utilityCostPerUnitUsd: 0.02,
        laborOverheadPerUnitUsd: 0.11,
        color: "#f59e0b",
      },
      {
        id: "g_cat_sew_basic",
        name: "Knit / Basic Sewing CM",
        section: "Sewing",
        uom: "pcs",
        buyerBudgetVolume: 138000,
        actualVolume: 129500,
        buyerBudgetRateUsd: 1.48,
        actualRateUsd: 1.45,
        directMaterialCostPerUnitUsd: 0.14,
        utilityCostPerUnitUsd: 0.09,
        laborOverheadPerUnitUsd: 0.86,
        color: "#10b981",
      },
      {
        id: "g_cat_sew_denim",
        name: "Denim / Outerwear Sewing CM",
        section: "Sewing",
        uom: "pcs",
        buyerBudgetVolume: 80400,
        actualVolume: 75100,
        buyerBudgetRateUsd: 2.15,
        actualRateUsd: 2.12,
        directMaterialCostPerUnitUsd: 0.21,
        utilityCostPerUnitUsd: 0.13,
        laborOverheadPerUnitUsd: 1.24,
        color: "#0f766e",
      },
      {
        id: "g_cat_qc",
        name: "In-Line & End-Line QMS Budget",
        section: "End-Line QC",
        uom: "pcs",
        buyerBudgetVolume: 218400,
        actualVolume: 204600,
        buyerBudgetRateUsd: 0.28,
        actualRateUsd: 0.28,
        directMaterialCostPerUnitUsd: 0.03,
        utilityCostPerUnitUsd: 0.02,
        laborOverheadPerUnitUsd: 0.15,
        color: "#0d9488",
      },
    ],
    wash: [
      {
        id: "w_cat_enzyme",
        name: "Enzyme & Stone Denim Wash",
        section: "Wet Wash",
        uom: "pcs",
        buyerBudgetVolume: 360000,
        actualVolume: 338400,
        buyerBudgetRateUsd: 0.72,
        actualRateUsd: 0.71,
        directMaterialCostPerUnitUsd: 0.21,
        utilityCostPerUnitUsd: 0.13,
        laborOverheadPerUnitUsd: 0.14,
        color: "#0284c7",
      },
      {
        id: "w_cat_dry",
        name: "Dry Process (Whisker / Laser / PP)",
        section: "Dry Process",
        uom: "pcs",
        buyerBudgetVolume: 320000,
        actualVolume: 298000,
        buyerBudgetRateUsd: 0.36,
        actualRateUsd: 0.35,
        directMaterialCostPerUnitUsd: 0.06,
        utilityCostPerUnitUsd: 0.04,
        laborOverheadPerUnitUsd: 0.13,
        color: "#f59e0b",
      },
      {
        id: "w_cat_dye",
        name: "Garment Reactive / Pigment Dye",
        section: "Wet Wash",
        uom: "pcs",
        buyerBudgetVolume: 165000,
        actualVolume: 152500,
        buyerBudgetRateUsd: 0.94,
        actualRateUsd: 0.92,
        directMaterialCostPerUnitUsd: 0.31,
        utilityCostPerUnitUsd: 0.17,
        laborOverheadPerUnitUsd: 0.16,
        color: "#0ea5e9",
      },
      {
        id: "w_cat_finish",
        name: "Hydro, Drying & Shade QC",
        section: "Hydro & Drying",
        uom: "pcs",
        buyerBudgetVolume: 525000,
        actualVolume: 490900,
        buyerBudgetRateUsd: 0.24,
        actualRateUsd: 0.24,
        directMaterialCostPerUnitUsd: 0.03,
        utilityCostPerUnitUsd: 0.08,
        laborOverheadPerUnitUsd: 0.06,
        color: "#0d9488",
      },
    ],
    textile: [
      {
        id: "t_cat_knit",
        name: "Circular Knitting (SJ / Fleece / Rib)",
        section: "Knitting",
        uom: "kg",
        buyerBudgetVolume: 242000,
        actualVolume: 229000,
        buyerBudgetRateUsd: 0.92,
        actualRateUsd: 0.90,
        directMaterialCostPerUnitUsd: 0.16,
        utilityCostPerUnitUsd: 0.18,
        laborOverheadPerUnitUsd: 0.26,
        color: "#4f46e5",
      },
      {
        id: "t_cat_dye",
        name: "HTHP Reactive & Vat Dyeing",
        section: "Dyeing",
        uom: "kg",
        buyerBudgetVolume: 235000,
        actualVolume: 221500,
        buyerBudgetRateUsd: 1.65,
        actualRateUsd: 1.62,
        directMaterialCostPerUnitUsd: 0.58,
        utilityCostPerUnitUsd: 0.36,
        laborOverheadPerUnitUsd: 0.28,
        color: "#0891b2",
      },
      {
        id: "t_cat_fin",
        name: "Stenter, Compacting & Peach Finish",
        section: "Finishing",
        uom: "kg",
        buyerBudgetVolume: 230000,
        actualVolume: 218000,
        buyerBudgetRateUsd: 0.68,
        actualRateUsd: 0.67,
        directMaterialCostPerUnitUsd: 0.12,
        utilityCostPerUnitUsd: 0.21,
        laborOverheadPerUnitUsd: 0.14,
        color: "#2563eb",
      },
      {
        id: "t_cat_qc",
        name: "4-Point Inspection & Lab Testing",
        section: "Fabric QC",
        uom: "kg",
        buyerBudgetVolume: 230000,
        actualVolume: 218000,
        buyerBudgetRateUsd: 0.21,
        actualRateUsd: 0.21,
        directMaterialCostPerUnitUsd: 0.03,
        utilityCostPerUnitUsd: 0.02,
        laborOverheadPerUnitUsd: 0.09,
        color: "#0d9488",
      },
    ],
    "print-emb": [
      {
        id: "p_cat_screen",
        name: "Rotary Pigment & Rubber Print",
        section: "Screen Printing",
        uom: "pcs",
        buyerBudgetVolume: 535000,
        actualVolume: 498000,
        buyerBudgetRateUsd: 0.48,
        actualRateUsd: 0.47,
        directMaterialCostPerUnitUsd: 0.14,
        utilityCostPerUnitUsd: 0.05,
        laborOverheadPerUnitUsd: 0.13,
        color: "#7c3aed",
      },
      {
        id: "p_cat_hd",
        name: "High-Density / Discharge / Foil",
        section: "Specialty Print",
        uom: "pcs",
        buyerBudgetVolume: 154000,
        actualVolume: 141200,
        buyerBudgetRateUsd: 0.76,
        actualRateUsd: 0.74,
        directMaterialCostPerUnitUsd: 0.24,
        utilityCostPerUnitUsd: 0.07,
        laborOverheadPerUnitUsd: 0.20,
        color: "#6d28d9",
      },
      {
        id: "p_cat_emb",
        name: "Multi-Head Flat & 3D Embroidery",
        section: "Embroidery",
        uom: "pcs",
        buyerBudgetVolume: 499000,
        actualVolume: 468500,
        buyerBudgetRateUsd: 0.56,
        actualRateUsd: 0.55,
        directMaterialCostPerUnitUsd: 0.13,
        utilityCostPerUnitUsd: 0.06,
        laborOverheadPerUnitUsd: 0.17,
        color: "#9333ea",
      },
    ],
    logistics: [
      {
        id: "l_cat_in",
        name: "Inbound Fabric/Yarn Handling",
        section: "Inbound Dock",
        uom: "ctn",
        buyerBudgetVolume: 57200,
        actualVolume: 54100,
        buyerBudgetRateUsd: 0.95,
        actualRateUsd: 0.94,
        directMaterialCostPerUnitUsd: 0.12,
        utilityCostPerUnitUsd: 0.11,
        laborOverheadPerUnitUsd: 0.36,
        color: "#0ea5e9",
      },
      {
        id: "l_cat_kit",
        name: "Trims Store & Accessories Kitting",
        section: "Trims & Store",
        uom: "ctn",
        buyerBudgetVolume: 57200,
        actualVolume: 54100,
        buyerBudgetRateUsd: 1.15,
        actualRateUsd: 1.14,
        directMaterialCostPerUnitUsd: 0.26,
        utilityCostPerUnitUsd: 0.09,
        laborOverheadPerUnitUsd: 0.42,
        color: "#0f766e",
      },
      {
        id: "l_cat_pack",
        name: "Export Carton Packing & Metal Det.",
        section: "Packing",
        uom: "ctn",
        buyerBudgetVolume: 57200,
        actualVolume: 54100,
        buyerBudgetRateUsd: 1.85,
        actualRateUsd: 1.82,
        directMaterialCostPerUnitUsd: 0.68,
        utilityCostPerUnitUsd: 0.11,
        laborOverheadPerUnitUsd: 0.48,
        color: "#d97706",
      },
      {
        id: "l_cat_port",
        name: "Port Freight, C&F & Container Gate",
        section: "Export Dispatch",
        uom: "ctn",
        buyerBudgetVolume: 57200,
        actualVolume: 54100,
        buyerBudgetRateUsd: 3.10,
        actualRateUsd: 3.05,
        directMaterialCostPerUnitUsd: 1.65,
        utilityCostPerUnitUsd: 0.24,
        laborOverheadPerUnitUsd: 0.46,
        color: "#b45309",
      },
    ],
    core: [
      {
        id: "c_cat_merch",
        name: "Buyer FOB Merchandising Margin",
        section: "Merchandising",
        uom: "orders",
        buyerBudgetVolume: 680,
        actualVolume: 642,
        buyerBudgetRateUsd: 260,
        actualRateUsd: 256,
        directMaterialCostPerUnitUsd: 24,
        utilityCostPerUnitUsd: 14,
        laborOverheadPerUnitUsd: 112,
        color: "#0369a1",
      },
      {
        id: "c_cat_sample",
        name: "Buyer Sample & Techpack Recovery",
        section: "Sample Dev",
        uom: "orders",
        buyerBudgetVolume: 760,
        actualVolume: 715,
        buyerBudgetRateUsd: 190,
        actualRateUsd: 186,
        directMaterialCostPerUnitUsd: 52,
        utilityCostPerUnitUsd: 12,
        laborOverheadPerUnitUsd: 78,
        color: "#0284c7",
      },
      {
        id: "c_cat_book",
        name: "Order Booking & TNA Coordination",
        section: "Booking & TNA",
        uom: "orders",
        buyerBudgetVolume: 575,
        actualVolume: 548,
        buyerBudgetRateUsd: 210,
        actualRateUsd: 208,
        directMaterialCostPerUnitUsd: 16,
        utilityCostPerUnitUsd: 12,
        laborOverheadPerUnitUsd: 92,
        color: "#0f766e",
      },
      {
        id: "c_cat_lc",
        name: "Commercial LC & Banking Recovery",
        section: "Commercial LC",
        uom: "orders",
        buyerBudgetVolume: 470,
        actualVolume: 452,
        buyerBudgetRateUsd: 240,
        actualRateUsd: 238,
        directMaterialCostPerUnitUsd: 38,
        utilityCostPerUnitUsd: 10,
        laborOverheadPerUnitUsd: 88,
        color: "#4f46e5",
      },
    ],
    shared: [
      {
        id: "s_cat_hrd",
        name: "HRD Compliance & Training Budget",
        section: "HRD & Payroll",
        uom: "audits",
        buyerBudgetVolume: 4000,
        actualVolume: 3840,
        buyerBudgetRateUsd: 24,
        actualRateUsd: 24,
        directMaterialCostPerUnitUsd: 3.5,
        utilityCostPerUnitUsd: 2.0,
        laborOverheadPerUnitUsd: 12.5,
        color: "#0f766e",
      },
      {
        id: "s_cat_ie",
        name: "IE Method Study & Capacity Ops",
        section: "IE & Planning",
        uom: "audits",
        buyerBudgetVolume: 4200,
        actualVolume: 3980,
        buyerBudgetRateUsd: 32,
        actualRateUsd: 31.5,
        directMaterialCostPerUnitUsd: 3.0,
        utilityCostPerUnitUsd: 2.5,
        laborOverheadPerUnitUsd: 16.5,
        color: "#6366f1",
      },
      {
        id: "s_cat_etp",
        name: "ETP, Boiler & ZDHC Sustainability",
        section: "Utility & ETP",
        uom: "audits",
        buyerBudgetVolume: 14600,
        actualVolume: 14120,
        buyerBudgetRateUsd: 18,
        actualRateUsd: 17.8,
        directMaterialCostPerUnitUsd: 6.2,
        utilityCostPerUnitUsd: 4.8,
        laborOverheadPerUnitUsd: 3.6,
        color: "#0284c7",
      },
      {
        id: "s_cat_comp",
        name: "Buyer ESG / BSCI / RSC Audit Allocation",
        section: "Compliance",
        uom: "audits",
        buyerBudgetVolume: 1740,
        actualVolume: 1680,
        buyerBudgetRateUsd: 45,
        actualRateUsd: 44.5,
        directMaterialCostPerUnitUsd: 8.5,
        utilityCostPerUnitUsd: 3.0,
        laborOverheadPerUnitUsd: 21.0,
        color: "#475569",
      },
    ],
  };

  return {
    id: `revenue_${unitKey}`,
    unitKey,
    unitTitle: meta.name,
    periodLabel: `Monthly Buyer Budget Cycle (${meta.workingDaysPerMonth} Working Days)`,
    bdtPerUsd: 122,
    notes: `Buyer-allocated departmental budget and earned revenue P&L for ${meta.name}.`,
    categories: configs[unitKey],
    updatedAt: now,
    updatedBy: "Finance & Planning",
  };
}

export function computeModuleRevenue(
  config: ModuleRevenueConfig,
  diagramCapacity?: ComputedDiagramCapacity | null
): ComputedModuleRevenue {
  let totalBuyerBudgetUsd = 0;
  let totalActualRevenueUsd = 0;
  let totalMaterialCostUsd = 0;
  let totalUtilityCostUsd = 0;
  let totalLaborCostUsd = 0;
  let totalBudgetVolume = 0;
  let totalActualVolume = 0;

  const rows: ComputedRevenueRow[] = config.categories.map((cat) => {
    const budgetVol = Math.max(0, Number(cat.buyerBudgetVolume) || 0);
    const actualVol = Math.max(0, Number(cat.actualVolume) || 0);
    const budgetRate = Math.max(0, Number(cat.buyerBudgetRateUsd) || 0);
    const actualRate = Math.max(0, Number(cat.actualRateUsd) || 0);

    const buyerBudgetUsd = Number((budgetVol * budgetRate).toFixed(2));
    const actualRevenueUsd = Number((actualVol * actualRate).toFixed(2));
    const materialCostUsd = Number((actualVol * Math.max(0, Number(cat.directMaterialCostPerUnitUsd) || 0)).toFixed(2));
    const utilityCostUsd = Number((actualVol * Math.max(0, Number(cat.utilityCostPerUnitUsd) || 0)).toFixed(2));
    const laborCostUsd = Number((actualVol * Math.max(0, Number(cat.laborOverheadPerUnitUsd) || 0)).toFixed(2));
    const totalCostUsd = Number((materialCostUsd + utilityCostUsd + laborCostUsd).toFixed(2));
    const netProfitUsd = Number((actualRevenueUsd - totalCostUsd).toFixed(2));
    const marginPct = actualRevenueUsd > 0 ? Number(((netProfitUsd / actualRevenueUsd) * 100).toFixed(1)) : 0;
    const budgetUtilizationPct =
      buyerBudgetUsd > 0 ? Number(((actualRevenueUsd / buyerBudgetUsd) * 100).toFixed(1)) : 0;
    const budgetVarianceUsd = Number((actualRevenueUsd - buyerBudgetUsd).toFixed(2));

    totalBuyerBudgetUsd += buyerBudgetUsd;
    totalActualRevenueUsd += actualRevenueUsd;
    totalMaterialCostUsd += materialCostUsd;
    totalUtilityCostUsd += utilityCostUsd;
    totalLaborCostUsd += laborCostUsd;
    totalBudgetVolume += budgetVol;
    totalActualVolume += actualVol;

    return {
      id: cat.id,
      name: cat.name,
      section: cat.section,
      uom: cat.uom,
      buyerBudgetVolume: budgetVol,
      actualVolume: actualVol,
      buyerBudgetRateUsd: budgetRate,
      actualRateUsd: actualRate,
      buyerBudgetUsd,
      actualRevenueUsd,
      materialCostUsd,
      utilityCostUsd,
      laborCostUsd,
      totalCostUsd,
      netProfitUsd,
      marginPct,
      budgetUtilizationPct,
      budgetVarianceUsd,
      color: cat.color,
    };
  });

  const totalOperatingCostUsd = Number(
    (totalMaterialCostUsd + totalUtilityCostUsd + totalLaborCostUsd).toFixed(2)
  );
  const totalNetProfitUsd = Number((totalActualRevenueUsd - totalOperatingCostUsd).toFixed(2));
  const netMarginPct =
    totalActualRevenueUsd > 0
      ? Number(((totalNetProfitUsd / totalActualRevenueUsd) * 100).toFixed(1))
      : 0;
  const budgetUtilizationPct =
    totalBuyerBudgetUsd > 0
      ? Number(((totalActualRevenueUsd / totalBuyerBudgetUsd) * 100).toFixed(1))
      : 0;
  const budgetVarianceUsd = Number((totalActualRevenueUsd - totalBuyerBudgetUsd).toFixed(2));

  const diagramCeilingUsd =
    diagramCapacity && diagramCapacity.monthlyRevenuePotentialUsd > 0
      ? diagramCapacity.monthlyRevenuePotentialUsd
      : null;
  const diagramVolCeiling =
    diagramCapacity && diagramCapacity.effectiveMonthlyCapacity > 0
      ? diagramCapacity.effectiveMonthlyCapacity
      : null;
  const capacityUtilizationPct =
    diagramCeilingUsd && diagramCeilingUsd > 0
      ? Number(((totalActualRevenueUsd / diagramCeilingUsd) * 100).toFixed(1))
      : null;

  return {
    unitKey: config.unitKey,
    unitTitle: config.unitTitle,
    periodLabel: config.periodLabel,
    bdtPerUsd: config.bdtPerUsd,
    rows,
    totalBuyerBudgetUsd: Number(totalBuyerBudgetUsd.toFixed(2)),
    totalActualRevenueUsd: Number(totalActualRevenueUsd.toFixed(2)),
    totalMaterialCostUsd: Number(totalMaterialCostUsd.toFixed(2)),
    totalUtilityCostUsd: Number(totalUtilityCostUsd.toFixed(2)),
    totalLaborCostUsd: Number(totalLaborCostUsd.toFixed(2)),
    totalOperatingCostUsd,
    totalNetProfitUsd,
    netMarginPct,
    budgetUtilizationPct,
    budgetVarianceUsd,
    totalBudgetVolume,
    totalActualVolume,
    primaryUom: config.categories[0]?.uom || DIAGRAM_UNIT_MAP[config.unitKey].defaultUom,
    diagramMonthlyCapacityCeilingUsd: diagramCeilingUsd,
    diagramMonthlyVolumeCeiling: diagramVolCeiling,
    capacityUtilizationPct,
  };
}

export function computeConsolidatedRevenue(
  configs: ModuleRevenueConfig[],
  diagramCapacitiesByUnit: Partial<Record<DiagramUnitKey, ComputedDiagramCapacity>>
): ConsolidatedRevenueRollup {
  const bdtPerUsd = configs[0]?.bdtPerUsd || 122;
  let totalBuyerBudgetUsd = 0;
  let totalActualRevenueUsd = 0;
  let totalOperatingCostUsd = 0;
  let totalDiagramCapacityCeilingUsd = 0;

  const configMap = new Map(configs.map((c) => [c.unitKey, c]));
  const units: ConsolidatedUnitSummary[] = [];

  for (const meta of ALL_DIAGRAM_UNITS) {
    const cfg = configMap.get(meta.key);
    if (!cfg) continue;
    const cap = diagramCapacitiesByUnit[meta.key] || null;
    const computed = computeModuleRevenue(cfg, cap);

    totalBuyerBudgetUsd += computed.totalBuyerBudgetUsd;
    totalActualRevenueUsd += computed.totalActualRevenueUsd;
    totalOperatingCostUsd += computed.totalOperatingCostUsd;
    totalDiagramCapacityCeilingUsd += computed.diagramMonthlyCapacityCeilingUsd || 0;

    units.push({
      unitKey: meta.key,
      unitTitle: meta.name,
      shortLabel: meta.shortLabel,
      color: meta.accentColor,
      buyerBudgetUsd: computed.totalBuyerBudgetUsd,
      actualRevenueUsd: computed.totalActualRevenueUsd,
      operatingCostUsd: computed.totalOperatingCostUsd,
      netProfitUsd: computed.totalNetProfitUsd,
      marginPct: computed.netMarginPct,
      budgetUtilizationPct: computed.budgetUtilizationPct,
      diagramCapacityCeilingUsd: computed.diagramMonthlyCapacityCeilingUsd || 0,
    });
  }

  const totalNetProfitUsd = Number((totalActualRevenueUsd - totalOperatingCostUsd).toFixed(2));
  const netMarginPct =
    totalActualRevenueUsd > 0
      ? Number(((totalNetProfitUsd / totalActualRevenueUsd) * 100).toFixed(1))
      : 0;
  const budgetUtilizationPct =
    totalBuyerBudgetUsd > 0
      ? Number(((totalActualRevenueUsd / totalBuyerBudgetUsd) * 100).toFixed(1))
      : 0;

  return {
    bdtPerUsd,
    units,
    totalBuyerBudgetUsd: Number(totalBuyerBudgetUsd.toFixed(2)),
    totalActualRevenueUsd: Number(totalActualRevenueUsd.toFixed(2)),
    totalOperatingCostUsd: Number(totalOperatingCostUsd.toFixed(2)),
    totalNetProfitUsd,
    netMarginPct,
    budgetUtilizationPct,
    totalDiagramCapacityCeilingUsd: Number(totalDiagramCapacityCeilingUsd.toFixed(2)),
  };
}

function cleanStr(val: unknown, maxLen: number, fallback: string): string {
  const s = typeof val === "string" ? val.replace(/<[^>]*>/g, "").trim() : "";
  return (s || fallback).slice(0, maxLen);
}

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanHex(val: unknown, fallback: string): string {
  if (typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val.trim())) return val.trim();
  return fallback;
}

export function sanitizeModuleRevenueInput(
  raw: Partial<ModuleRevenueConfig> | null | undefined,
  unitKey: DiagramUnitKey,
  actor: string
): ModuleRevenueConfig {
  const fallback = getDefaultModuleRevenueConfig(unitKey);
  const meta = DIAGRAM_UNIT_MAP[unitKey];

  const rawCats = Array.isArray(raw?.categories) && raw!.categories.length > 0
    ? raw!.categories.slice(0, 24)
    : fallback.categories;

  const categories: ModuleRevenueCategory[] = rawCats.map((c, idx) => ({
    id: cleanStr(c?.id, 48, `${unitKey}_cat_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_"),
    name: cleanStr(c?.name, 80, `Budget Line ${idx + 1}`),
    section: cleanStr(c?.section, 48, "General"),
    uom: cleanStr(c?.uom, 16, meta.defaultUom),
    buyerBudgetVolume: Math.round(clamp(c?.buyerBudgetVolume, 0, 50_000_000, 0)),
    actualVolume: Math.round(clamp(c?.actualVolume, 0, 50_000_000, 0)),
    buyerBudgetRateUsd: Number(clamp(c?.buyerBudgetRateUsd, 0, 100_000, 0).toFixed(4)),
    actualRateUsd: Number(clamp(c?.actualRateUsd, 0, 100_000, 0).toFixed(4)),
    directMaterialCostPerUnitUsd: Number(clamp(c?.directMaterialCostPerUnitUsd, 0, 100_000, 0).toFixed(4)),
    utilityCostPerUnitUsd: Number(clamp(c?.utilityCostPerUnitUsd, 0, 100_000, 0).toFixed(4)),
    laborOverheadPerUnitUsd: Number(clamp(c?.laborOverheadPerUnitUsd, 0, 100_000, 0).toFixed(4)),
    color: cleanHex(c?.color, meta.accentColor),
  }));

  return {
    id: `revenue_${unitKey}`,
    unitKey,
    unitTitle: cleanStr(raw?.unitTitle, 96, fallback.unitTitle),
    periodLabel: cleanStr(raw?.periodLabel, 96, fallback.periodLabel),
    bdtPerUsd: Number(clamp(raw?.bdtPerUsd, 50, 300, fallback.bdtPerUsd).toFixed(2)),
    notes: cleanStr(raw?.notes, 280, fallback.notes),
    categories,
    updatedAt: new Date().toISOString(),
    updatedBy: cleanStr(actor, 96, "Finance & Planning"),
  };
}
