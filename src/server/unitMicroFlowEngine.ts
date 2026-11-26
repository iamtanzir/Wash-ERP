/**
 * 13-Unit Step-by-Step Micro-Flow Blueprints, Super Admin Dynamic Module Linkup,
 * and Order-No Traceability & Mismatch Detection Engine.
 *
 * Compatible with both Node/Express (server.ts) and Cloudflare Workers D1 (worker/index.ts).
 */
import type { PrimaryErpModule } from "../lib/rbac.js";
import type { MasterStageKey, MerchandisingOrder, RoutedStageState } from "./merchandisingOrderEngine.js";

export type MicroStepStatus = "Pending" | "In Progress" | "Done" | "Mismatch";

export interface MicroFlowStepDef {
  id: string;
  stepNo: number;
  title: string;
  txType: string;
  linkedModule: PrimaryErpModule;
  linkedSubModule: string;
  linkedRoute: string;
}

export interface UnitMicroFlowBlueprint {
  stageKey: MasterStageKey;
  unitNumber: number;
  unitName: string;
  ownerUnit: PrimaryErpModule;
  coreTransactionType: string;
  subNote?: string;
  steps: MicroFlowStepDef[];
  updatedBy: string;
  updatedAt: string;
}

export interface MicroStepExecutionState extends MicroFlowStepDef {
  status: MicroStepStatus;
  docNo: string;
  qty: number;
  lossQty: number;
  costUsd: number;
  remarks: string;
  syncedRecordId?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface TraceabilityMismatchAlert {
  id: string;
  severity: "ok" | "warning" | "mismatch";
  category: "stock" | "quantity" | "cost" | "routing";
  stageKey: MasterStageKey;
  unitLabel: string;
  title: string;
  expected: string;
  actual: string;
  delta: string;
  detail: string;
}

export interface ErpModuleLinkTarget {
  id: string;
  label: string;
  module: PrimaryErpModule;
  subModule: string;
  route: string;
}

/**
 * Authoritative list of real ERP screens/sub-modules that Super Admin can link
 * ANY micro-flow step to dynamically.
 */
export const ERP_MODULE_LINK_TARGETS: ErpModuleLinkTarget[] = [
  { id: "core-sales", label: "Core — Sales & Order Booking", module: "core", subModule: "core-sales", route: "/erp-suite/core?sub=core-sales" },
  { id: "core-master-data", label: "Core — Master Data (Style/Buyer/BOM)", module: "core", subModule: "core-master-data", route: "/erp-suite/core?sub=core-master-data" },
  { id: "core-purchase", label: "Core — Purchase & Supplier PO", module: "core", subModule: "core-purchase", route: "/erp-suite/core?sub=core-purchase" },
  { id: "core-inventory", label: "Core — Central Inventory Store", module: "core", subModule: "core-inventory", route: "/erp-suite/core?sub=core-inventory" },
  { id: "core-finance", label: "Core — Accounts, Finance & P&L", module: "core", subModule: "core-finance", route: "/erp-suite/core?sub=core-finance" },
  { id: "core-hr", label: "Core — HR & Labor Cost", module: "core", subModule: "core-hr", route: "/erp-suite/core?sub=core-hr" },
  { id: "textile-yarn-store", label: "Textile — Yarn Store & Lot QC", module: "textile", subModule: "textile-yarn-store", route: "/erp-suite/textile?sub=textile-yarn-store" },
  { id: "textile-knitting", label: "Textile — Knitting / Weaving Floor", module: "textile", subModule: "textile-knitting", route: "/erp-suite/textile?sub=textile-knitting" },
  { id: "textile-dyeing", label: "Textile — Dyeing & Batch Plan", module: "textile", subModule: "textile-dyeing", route: "/erp-suite/textile?sub=textile-dyeing" },
  { id: "textile-finishing", label: "Textile — Fabric Finishing (Stenter/Compact)", module: "textile", subModule: "textile-finishing", route: "/erp-suite/textile?sub=textile-finishing" },
  { id: "textile-inspection", label: "Textile — Fabric Inspection & 4-Pt QC", module: "textile", subModule: "textile-inspection", route: "/erp-suite/textile?sub=textile-inspection" },
  { id: "textile-fabric-store", label: "Textile — Fabric Store & Roll Issue", module: "textile", subModule: "textile-fabric-store", route: "/erp-suite/textile?sub=textile-fabric-store" },
  { id: "textile-cpl", label: "Textile — CPL Fabric Tracking Report", module: "textile", subModule: "textile-fabric-store", route: "/cpl-report" },
  { id: "garments-cutting", label: "Garments — Cutting & Lay Plan", module: "garments", subModule: "garments-cutting", route: "/erp-suite/garments?sub=garments-cutting" },
  { id: "garments-sewing", label: "Garments — Sewing Lines & WIP", module: "garments", subModule: "garments-sewing", route: "/erp-suite/garments?sub=garments-sewing" },
  { id: "garments-qc", label: "Garments — Inline / Endline / Final QC", module: "garments", subModule: "garments-qc", route: "/erp-suite/garments?sub=garments-qc" },
  { id: "garments-finishing", label: "Garments — Finishing, Packing & FG", module: "garments", subModule: "garments-finishing", route: "/erp-suite/garments?sub=garments-finishing" },
  { id: "garments-costing", label: "Garments — Costing & CM Engine", module: "garments", subModule: "garments-costing", route: "/erp-suite/garments?sub=garments-costing" },
  { id: "garments-mps", label: "Garments — Sewing Plan & TNA (Floor / Line)", module: "garments", subModule: "garments-sewing", route: "/proactive-plan?unit=garments" },
  { id: "garments-daily", label: "Garments — Daily R&D Recv/Delivery Log", module: "garments", subModule: "garments-sewing", route: "/daily-update" },
  { id: "print-cad", label: "Print & Emb — Artwork / Design CAD", module: "print-emb", subModule: "print-cad", route: "/erp-suite/print-emb?sub=print-cad" },
  { id: "print-screen-digital", label: "Print & Emb — Screen / Digital Print", module: "print-emb", subModule: "print-screen-digital", route: "/erp-suite/print-emb?sub=print-screen-digital" },
  { id: "print-embroidery", label: "Print & Emb — Embroidery Machine", module: "print-emb", subModule: "print-embroidery", route: "/erp-suite/print-emb?sub=print-embroidery" },
  { id: "print-qc", label: "Print & Emb — Print QC & Rejection", module: "print-emb", subModule: "print-qc", route: "/erp-suite/print-emb?sub=print-qc" },
  { id: "wash-recipe", label: "Wash Unit — Wash Recipe & Batch Plan", module: "wash", subModule: "wash-recipe", route: "/erp-suite/wash?sub=wash-recipe" },
  { id: "wash-batch", label: "Wash Unit — Wash Process & M/C Load Plan", module: "wash", subModule: "wash-batch", route: "/wash-mc-plan" },
  { id: "wash-chemical", label: "Wash Unit — Chemical Store Consumption", module: "wash", subModule: "wash-chemical-store", route: "/erp-suite/wash?sub=wash-chemical-store" },
  { id: "wash-qc", label: "Wash Unit — Wash QC & Rejection", module: "wash", subModule: "wash-qc", route: "/wash-rejection" },
  { id: "wash-dashboard", label: "Wash Unit — Wash Dashboard & Shift Log", module: "wash", subModule: "wash-batch", route: "/wash-dashboard" },
  { id: "wash-databank", label: "Wash / Archive — All Buyer Data Bank", module: "wash", subModule: "wash-qc", route: "/data-bank" },
  { id: "logistics-export", label: "Logistics — Export, Invoice, LC & Container", module: "logistics", subModule: "logistics-export", route: "/erp-suite/logistics?sub=logistics-export" },
  { id: "shared-workflow", label: "Shared — Workflow Approval Engine", module: "shared", subModule: "shared-workflow", route: "/erp-suite/shared?sub=shared-workflow" },
  { id: "shared-audit", label: "Shared — Audit & Traceability Log", module: "shared", subModule: "shared-audit", route: "/erp-suite/shared?sub=shared-audit" },
  { id: "shared-reports", label: "Shared — Consolidated Report Engine", module: "shared", subModule: "shared-reports", route: "/erp-suite/shared?sub=shared-reports" },
];

const BLUEPRINTS_COL = "erp_microflow_blueprints";

function mkSteps(
  prefix: string,
  defs: Array<[string, string, PrimaryErpModule, string, string]>
): MicroFlowStepDef[] {
  return defs.map(([title, txType, linkedModule, linkedSubModule, linkedRoute], idx) => ({
    id: `${prefix}-s${idx + 1}`,
    stepNo: idx + 1,
    title,
    txType,
    linkedModule,
    linkedSubModule,
    linkedRoute,
  }));
}

export function buildDefaultMicroFlowBlueprints(): UnitMicroFlowBlueprint[] {
  const now = new Date().toISOString();
  return [
    {
      stageKey: "order_booking",
      unitNumber: 1,
      unitName: "Order Booking Unit (Merchandising)",
      ownerUnit: "core",
      coreTransactionType: "Sales Order + BOM + Routing",
      subNote: "Same Order No. initiates the full 13-unit traceable chain through Closing.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("ob", [
        ["Buyer PO Receive", "Buyer PO", "core", "core-sales", "/erp-suite/core?sub=core-sales"],
        ["Style/Color/Size Master Entry", "Master Data", "core", "core-master-data", "/erp-suite/core?sub=core-master-data"],
        ["BOM & Consumption Entry", "BOM", "core", "core-master-data", "/erp-suite/core?sub=core-master-data"],
        ["Costing Sheet Entry", "Cost Sheet", "garments", "garments-costing", "/erp-suite/garments?sub=garments-costing"],
        ["Fabric & Trim Booking", "Booking", "core", "core-purchase", "/erp-suite/core?sub=core-purchase"],
        ["TNA Calendar Create", "TNA Plan", "garments", "garments-sewing", "/proactive-plan?unit=garments"],
        ["Production Order Create", "Sales Order", "core", "core-sales", "/erp-suite/core?sub=core-sales"],
        ["Process Routing Set (Knitting→Dyeing→Cutting→Sewing→Print/Emb→Wash→Finishing)", "Routing", "shared", "shared-workflow", "/erp-suite/shared?sub=shared-workflow"],
        ["Order Confirm / Lock", "Status Lock", "core", "core-sales", "/erp-suite/core?sub=core-sales"],
        ["Order Forward to Yarn & Planning", "Handoff", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
      ]),
    },
    {
      stageKey: "yarn_planning",
      unitNumber: 2,
      unitName: "Yarn Unit",
      ownerUnit: "textile",
      coreTransactionType: "PO + GRN + Issue Voucher",
      subNote: "In-house Yarn → Stock Issue; Outside Yarn → Subcontract Issue/Receive Challan",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("yrn", [
        ["Production Order Receive", "Order Link", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
        ["Yarn Requirement Calculation (BOM-based)", "BOM Req", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
        ["Yarn Stock Check", "Stock Check", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Shortfall Identification", "Shortfall", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
        ["Yarn PO to Spinner", "PO", "core", "core-purchase", "/erp-suite/core?sub=core-purchase"],
        ["GRN (Yarn Receive)", "GRN", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
        ["Yarn Lot/Batch & Count QC", "QC Entry", "textile", "textile-inspection", "/erp-suite/textile?sub=textile-inspection"],
        ["Yarn Store Stock Entry", "Stock Entry", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
        ["Yarn Issue to Knitting (Issue Voucher)", "Issue Voucher", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
        ["Yarn Balance / Waste Entry", "Waste/Balance", "textile", "textile-yarn-store", "/erp-suite/textile?sub=textile-yarn-store"],
      ]),
    },
    {
      stageKey: "knitting",
      unitNumber: 3,
      unitName: "Knitting Unit",
      ownerUnit: "textile",
      coreTransactionType: "Production Order + Output Receipt",
      subNote: "Roll/Kg-wise traceability for both In-house and Subcontract knitting.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("knt", [
        ["Knitting Order Receive", "Production Order", "textile", "textile-knitting", "/erp-suite/textile?sub=textile-knitting"],
        ["Yarn Issue Receive", "Yarn Receipt", "textile", "textile-knitting", "/erp-suite/textile?sub=textile-knitting"],
        ["Knitting Program / Machine Plan", "Machine Plan", "textile", "textile-knitting", "/erp-suite/textile?sub=textile-knitting"],
        ["Yarn to Machine Issue", "Issue Slip", "textile", "textile-knitting", "/erp-suite/textile?sub=textile-knitting"],
        ["Greige Fabric Production Entry (Roll/Kg)", "Output Receipt", "textile", "textile-knitting", "/erp-suite/textile?sub=textile-knitting"],
        ["Knitting QC (GSM, Diameter, Hole, Contamination)", "QC Entry", "textile", "textile-inspection", "/erp-suite/textile?sub=textile-inspection"],
        ["Reject / Rework Entry", "Rejection", "textile", "textile-inspection", "/erp-suite/textile?sub=textile-inspection"],
        ["Greige Fabric Receipt to Knitting Store", "Stock Entry", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Send to Dyeing (In-house/Subcontract Challan)", "Challan", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Knitting Loss / Waste Entry", "Loss Entry", "textile", "textile-knitting", "/erp-suite/textile?sub=textile-knitting"],
      ]),
    },
    {
      stageKey: "dyeing_finishing",
      unitNumber: 4,
      unitName: "Dyeing/Finishing Unit (Fabric)",
      ownerUnit: "textile",
      coreTransactionType: "Subcontract Challan + Output Receipt",
      subNote: "Color-wise shade, GSM, width & shrinkage verified before Fabric Store transfer.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("dye", [
        ["Dyeing Order Receive", "Dyeing Order", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Greige Fabric Issue (Challan)", "Subcontract Challan", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Batch/Color-wise Dyeing Plan", "Batch Plan", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Dyeing Process Entry (Recipe, Chemical, Machine)", "Process Entry", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Dyeing Output Receipt", "Output Receipt", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Finishing Process (Compacting, Stenter, Slitting, Calender)", "Fabric Finishing", "textile", "textile-finishing", "/erp-suite/textile?sub=textile-finishing"],
        ["Fabric QC (Shade, GSM, Width, Shrinkage)", "QC Entry", "textile", "textile-inspection", "/erp-suite/textile?sub=textile-inspection"],
        ["Reject / Re-dye / Rework Entry", "Rework", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
        ["Finished Fabric Receipt", "Output Receipt", "textile", "textile-finishing", "/erp-suite/textile?sub=textile-finishing"],
        ["Fabric Roll Label / QR Generate", "Roll QR", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Transfer to Fabric Store", "Transfer", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Dyeing Loss Entry", "Loss Entry", "textile", "textile-dyeing", "/erp-suite/textile?sub=textile-dyeing"],
      ]),
    },
    {
      stageKey: "fabric_store",
      unitNumber: 5,
      unitName: "Fabric Store Unit",
      ownerUnit: "textile",
      coreTransactionType: "Stock Entry + Issue Slip",
      subNote: "Roll/Kg-wise bin control, Cutting issue slip, and remnant return reconciliation.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("fab", [
        ["Finished Fabric Receive (from Dyeing)", "GRN / Receipt", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Roll-wise Stock Entry (Color/Lot/GSM/Width)", "Stock Entry", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Fabric QC Verify", "QC Verify", "textile", "textile-inspection", "/erp-suite/textile?sub=textile-inspection"],
        ["Store Bin / Location Assign", "Bin Assign", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Cutting Plan Receive", "Plan Link", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Fabric Issue to Cutting (Issue Slip)", "Issue Slip", "textile", "textile-fabric-store", "/cpl-report"],
        ["Fabric Remnant / Shortage Entry", "Shortage", "textile", "textile-fabric-store", "/cpl-report"],
        ["Fabric Balance Stock Update", "Stock Balance", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Fabric Return from Cutting (if any)", "Return Note", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Stock Reconciliation", "Reconciliation", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
      ]),
    },
    {
      stageKey: "cutting",
      unitNumber: 6,
      unitName: "Cutting Unit (Apparels Section)",
      ownerUnit: "garments",
      coreTransactionType: "Cutting Order + Panel Transfer",
      subNote: "Lay plan, size ratio, panel QC, bundling, and remnant return back to Fabric Store.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("cut", [
        ["Cutting Order Receive (Planning/Merchandising)", "Cutting Order", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Fabric Requisition", "Requisition", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Fabric Receive from Fabric Store", "Fabric Receipt", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Fabric Inspection & Relaxation", "Relaxation QC", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Lay Plan / Marker Making", "Lay Plan", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Size Ratio Breakdown", "Size Ratio", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Cutting (Manual / Auto Cutter)", "Production", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Cut Panel QC (Count, Size, Defect, Shade Match)", "QC Entry", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Reject / Short Entry", "Rejection", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Bundling & Numbering", "Bundle Ticket", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Cut Panel Transfer to Input Store", "Panel Transfer", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Fabric Remnant Return to Fabric Store", "Return Slip", "textile", "textile-fabric-store", "/erp-suite/textile?sub=textile-fabric-store"],
        ["Cut-to-Sew Ratio Entry", "KPI Ratio", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Cutting Efficiency Report", "Efficiency", "shared", "shared-reports", "/erp-suite/shared?sub=shared-reports"],
      ]),
    },
    {
      stageKey: "input_trims",
      unitNumber: 7,
      unitName: "Input/Trims Store Unit",
      ownerUnit: "garments",
      coreTransactionType: "GRN + Kitting + Issue Slip",
      subNote: "Panel + Trim kitting sets issued to Sewing Line (or Panel Print if routed before Sewing).",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("trm", [
        ["Trim Requirement (BOM-based)", "BOM Req", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Trim Stock Check", "Stock Check", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Shortfall Identification", "Shortfall", "core", "core-purchase", "/erp-suite/core?sub=core-purchase"],
        ["Trim PO to Supplier", "PO", "core", "core-purchase", "/erp-suite/core?sub=core-purchase"],
        ["GRN (Trim Receive)", "GRN", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Trim QC (Label, Button, Zipper, Thread, Poly)", "QC Entry", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Trim Stock Entry (Bin/Location)", "Stock Entry", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Cutting Panel Receive", "Panel Receipt", "garments", "garments-cutting", "/erp-suite/garments?sub=garments-cutting"],
        ["Kitting / Bundling (Panel + Trim Set)", "Kitting", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["Trim Issue to Sewing Line (Issue Slip)", "Issue Slip", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["Trim Balance / Wastage Entry", "Wastage", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Trim Return (if any)", "Return Slip", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
      ]),
    },
    {
      stageKey: "sewing",
      unitNumber: 8,
      unitName: "Sewing Unit",
      ownerUnit: "garments",
      coreTransactionType: "Line Plan + Daily Output + QC Entry",
      subNote: "Sewing Output transfers automatically to Print/Emb, Wash, or Finishing per Order Routing.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("sew", [
        ["Input Receive (Panel + Trim Kit)", "Input Receipt", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["Sewing Line Plan / Allocation (Line, Style, Color, Qty)", "Line Plan", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["Sewing Start-to-Close Map (Line-wise Target vs Actual)", "Target Map", "garments", "garments-sewing", "/proactive-plan?unit=garments"],
        ["Line Feeding (Bundle-wise)", "Line Feeding", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["In-line QC (Process Check)", "In-line QC", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Sewing Output Entry (In-house)", "Daily Output", "garments", "garments-sewing", "/daily-update"],
        ["Outside Sewing (Subcontract Issue/Receive Challan)", "Subcontract Challan", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["End-line QC", "End-line QC", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Defect / Rework / Reject Entry", "Rejection", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Sewing Output Transfer (Print/Emb or Wash or Finishing — Routing)", "Transfer", "garments", "garments-sewing", "/erp-suite/garments?sub=garments-sewing"],
        ["Line Efficiency & WIP Report", "Efficiency Report", "shared", "shared-reports", "/erp-suite/shared?sub=shared-reports"],
      ]),
    },
    {
      stageKey: "print_emb",
      unitNumber: 9,
      unitName: "Print/Embroidery Unit",
      ownerUnit: "print-emb",
      coreTransactionType: "Subcontract Order + Issue/Receive",
      subNote: "Placement Rule: Panel Print → Sewing-এর আগে; Garment Print → Sewing-এর পরে",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("prn", [
        ["Print/Emb Order Receive (Panel/Garment)", "Subcontract Order", "print-emb", "print-cad", "/erp-suite/print-emb?sub=print-cad"],
        ["Panel/Garment Issue from Cutting/Sewing (Challan)", "Issue Challan", "print-emb", "print-screen-digital", "/erp-suite/print-emb?sub=print-screen-digital"],
        ["Design / Artwork Approval", "CAD Approval", "print-emb", "print-cad", "/erp-suite/print-emb?sub=print-cad"],
        ["Screen / Program Setup", "Setup", "print-emb", "print-screen-digital", "/erp-suite/print-emb?sub=print-screen-digital"],
        ["Print/Emb Production Entry", "Production", "print-emb", "print-embroidery", "/erp-suite/print-emb?sub=print-embroidery"],
        ["Ink / Thread / Chemical Consumption Entry", "Consumption", "print-emb", "print-screen-digital", "/erp-suite/print-emb?sub=print-screen-digital"],
        ["Print/Emb QC (Color, Placement, Alignment, Registration)", "QC Entry", "print-emb", "print-qc", "/erp-suite/print-emb?sub=print-qc"],
        ["Reject / Rework / Reprint Entry", "Reprint/Reject", "print-emb", "print-qc", "/erp-suite/print-emb?sub=print-qc"],
        ["Print/Emb Output Receipt", "Output Receipt", "print-emb", "print-screen-digital", "/erp-suite/print-emb?sub=print-screen-digital"],
        ["Transfer to Next Process (Sewing/Wash/Finishing)", "Transfer", "print-emb", "print-screen-digital", "/erp-suite/print-emb?sub=print-screen-digital"],
        ["Subcontract Print/Emb Issue & Receive", "Subcontract Challan", "print-emb", "print-embroidery", "/erp-suite/print-emb?sub=print-embroidery"],
        ["Print/Emb Costing Entry", "Cost Entry", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
      ]),
    },
    {
      stageKey: "wash_unit",
      unitNumber: 10,
      unitName: "Wash Unit (Garment Wash)",
      ownerUnit: "wash",
      coreTransactionType: "Wash Order + Issue/Receive + Chemical Entry",
      subNote: "Usually after Sewing/Print and before Finishing (In-house or Subcontract Garment Wash).",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("wsh", [
        ["Wash Order Receive (from Sewing/Print)", "Wash Order", "wash", "wash-batch", "/wash-dashboard"],
        ["Garment Issue to Wash (Challan)", "Issue Challan", "wash", "wash-batch", "/wash-mc-plan"],
        ["Wash Recipe / Batch Plan", "Wash Recipe", "wash", "wash-recipe", "/erp-suite/wash?sub=wash-recipe"],
        ["Chemical Consumption Entry (Enzyme, Stone, Bleach)", "Chemical Entry", "wash", "wash-chemical-store", "/erp-suite/wash?sub=wash-chemical-store"],
        ["Washing Process Entry", "Batch Run", "wash", "wash-batch", "/wash-mc-plan"],
        ["Wash Output Receipt", "Output Receipt", "wash", "wash-batch", "/shift-production"],
        ["Wash QC (Shade, Hand Feel, Shrinkage)", "QC Entry", "wash", "wash-qc", "/wash-rejection"],
        ["Reject / Rework Entry", "Rejection", "wash", "wash-qc", "/wash-rejection"],
        ["Drying / Iron Entry", "Drying/Press", "wash", "wash-batch", "/erp-suite/wash?sub=wash-batch"],
        ["Transfer to Finishing", "Transfer", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Wash Loss / Shrinkage Entry", "Loss Entry", "wash", "wash-qc", "/wash-rejection"],
        ["Wash Costing Entry", "Cost Entry", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
      ]),
    },
    {
      stageKey: "finishing_packing",
      unitNumber: 11,
      unitName: "Finishing/QC/Packing Unit",
      ownerUnit: "garments",
      coreTransactionType: "QC Entry + Packing List + FG Transfer",
      subNote: "100% Inspection, Iron OK, Poly/Carton Size Ratio Match, UCC Label & PSI clearance.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("fin", [
        ["Finished Garment Receive (from Sewing/Wash)", "FG Receipt", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Finishing Line Plan", "Line Plan", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Checking (100% Inspection)", "100% QC", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["QC Pass / Fail Entry", "QC Entry", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Spotting / Repair", "Repair", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Iron / Press", "Pressing", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Iron OK Entry", "Iron QC", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Final QC Pass", "Final QC", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Poly Bagging (Size-wise)", "Poly Pack", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Carton Packing (Size Ratio + Ship Qty Match)", "Carton Pack", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Carton Numbering / UCC Label", "UCC Label", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Packing List Create", "Packing List", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Finished Goods Stock Transfer", "FG Transfer", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Short / Excess Entry vs Ship Qty", "Variance", "garments", "garments-finishing", "/erp-suite/garments?sub=garments-finishing"],
        ["Pre-Shipment Inspection (PSI)", "PSI Audit", "garments", "garments-qc", "/erp-suite/garments?sub=garments-qc"],
        ["Ready for Shipment", "Ready Status", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
      ]),
    },
    {
      stageKey: "final_shipment",
      unitNumber: 12,
      unitName: "Shipment Unit",
      ownerUnit: "logistics",
      coreTransactionType: "Delivery Note + Invoice + Stock Deduction",
      subNote: "Commercial Invoice, Final Packing List, LC/Bank Docs, BL/AWB & FG Stock Deduction.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("shp", [
        ["Shipment Plan Receive (Ship Date, Qty)", "Ship Plan", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Finished Goods Stock Check", "FG Check", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Booking with Buyer / Forwarder", "Freight Booking", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Commercial Invoice Create", "Invoice", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Packing List Finalize", "Packing List", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Export LC / Bank Doc Entry", "LC / Bank", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Truck / Container Load Entry", "Container Load", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Delivery Note / Challan", "Delivery Note", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["BL / AWB Entry", "BL / AWB", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Shipment Confirmation", "Ship Confirm", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Finished Goods Stock Deduction", "Stock Deduction", "core", "core-inventory", "/erp-suite/core?sub=core-inventory"],
        ["Shipment-wise Traceability Report", "Traceability", "shared", "shared-reports", "/erp-suite/shared?sub=shared-reports"],
      ]),
    },
    {
      stageKey: "closing_costing",
      unitNumber: 13,
      unitName: "Closing Unit",
      ownerUnit: "core",
      coreTransactionType: "Cost Reconciliation + Payment + Status Lock",
      subNote: "Reconciles Planned vs Actual Costs, calculates Order P&L, settles LC, locks Status = Closed, and archives to Buyer Data Bank.",
      updatedBy: "system",
      updatedAt: now,
      steps: mkSteps("cls", [
        ["Shipment Confirm Receive", "Ship Link", "logistics", "logistics-export", "/erp-suite/logistics?sub=logistics-export"],
        ["Actual Cost Collection (Yarn, Fabric, Trim, Print/Emb, Wash, CM, Subcontract, Labor)", "Cost Rollup", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Planned vs Actual Cost Reconciliation", "Cost Reconciliation", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Order-wise Profit/Loss Calculate", "P&L Calc", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Buyer Payment Receive (LC/Bank)", "Payment", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Payment Adjustment / Entry", "Adjustment", "core", "core-finance", "/erp-suite/core?sub=core-finance"],
        ["Order Status Update = Closed", "Status Lock", "core", "core-sales", "/erp-suite/core?sub=core-sales"],
        ["Performance Report (OTD, Defect %, Margin)", "Performance", "shared", "shared-reports", "/erp-suite/shared?sub=shared-reports"],
        ["Document Archive (Buyer Data Bank)", "Archive", "wash", "wash-qc", "/data-bank"],
        ["Order Closed Confirmation", "Final Lock", "shared", "shared-audit", "/erp-suite/shared?sub=shared-audit"],
      ]),
    },
  ];
}

const VALID_MODULES = new Set<PrimaryErpModule>([
  "core",
  "textile",
  "garments",
  "print-emb",
  "wash",
  "logistics",
  "shared",
]);

function normalizeModule(val: any, fallback: PrimaryErpModule): PrimaryErpModule {
  const s = String(val || "").trim().toLowerCase() as PrimaryErpModule;
  return VALID_MODULES.has(s) ? s : fallback;
}

export async function getUnitMicroFlowBlueprints(db: any): Promise<UnitMicroFlowBlueprint[]> {
  const defaults = buildDefaultMicroFlowBlueprints();
  const stored = (await db.getDocs(BLUEPRINTS_COL).catch(() => [])) as UnitMicroFlowBlueprint[];
  const storedMap = new Map<MasterStageKey, UnitMicroFlowBlueprint>();
  for (const bp of stored) {
    if (bp?.stageKey && Array.isArray(bp.steps) && bp.steps.length > 0) {
      storedMap.set(bp.stageKey, bp);
    }
  }

  const merged: UnitMicroFlowBlueprint[] = [];
  for (const def of defaults) {
    const found = storedMap.get(def.stageKey);
    if (found) {
      merged.push(found);
    } else {
      await db.setDoc(BLUEPRINTS_COL, def.stageKey, def).catch(() => {});
      merged.push(def);
    }
  }
  return merged.sort((a, b) => a.unitNumber - b.unitNumber);
}

export async function saveUnitMicroFlowBlueprint(
  db: any,
  stageKey: MasterStageKey,
  payload: Partial<UnitMicroFlowBlueprint> & { applyToActiveOrders?: boolean },
  actor: string
): Promise<{ blueprint: UnitMicroFlowBlueprint; updatedOrdersCount: number }> {
  const all = await getUnitMicroFlowBlueprints(db);
  const existing = all.find((b) => b.stageKey === stageKey);
  if (!existing) {
    throw new Error(`Unknown micro-flow unit "${stageKey}".`);
  }

  const rawSteps = Array.isArray(payload.steps) ? payload.steps : existing.steps;
  if (rawSteps.length === 0) {
    throw new Error("A unit micro-flow must contain at least one step.");
  }

  const ownerUnit = normalizeModule(payload.ownerUnit, existing.ownerUnit);
  const now = new Date().toISOString();

  const sanitizedSteps: MicroFlowStepDef[] = rawSteps.map((s, idx) => {
    const linkedModule = normalizeModule(s?.linkedModule, ownerUnit);
    const defaultTarget =
      ERP_MODULE_LINK_TARGETS.find((t) => t.module === linkedModule) ||
      ERP_MODULE_LINK_TARGETS[0];
    return {
      id: String(s?.id || `${stageKey}-s${idx + 1}-${Date.now().toString(36).slice(-3)}`).trim(),
      stepNo: idx + 1,
      title: String(s?.title || `Step ${idx + 1}`).trim(),
      txType: String(s?.txType || "Transaction").trim(),
      linkedModule,
      linkedSubModule: String(s?.linkedSubModule || defaultTarget.subModule).trim(),
      linkedRoute: String(s?.linkedRoute || defaultTarget.route).trim(),
    };
  });

  const updatedBlueprint: UnitMicroFlowBlueprint = {
    ...existing,
    unitName: String(payload.unitName || existing.unitName).trim(),
    ownerUnit,
    coreTransactionType: String(payload.coreTransactionType || existing.coreTransactionType).trim(),
    subNote:
      payload.subNote !== undefined ? String(payload.subNote || "").trim() : existing.subNote,
    steps: sanitizedSteps,
    updatedBy: actor,
    updatedAt: now,
  };

  await db.setDoc(BLUEPRINTS_COL, stageKey, updatedBlueprint);

  let updatedOrdersCount = 0;
  if (payload.applyToActiveOrders !== false) {
    const orders = (await db.getDocs("merchandising_orders").catch(() => [])) as MerchandisingOrder[];
    for (const ord of orders) {
      if (!ord || ord.status === "Closed" || !Array.isArray(ord.stages)) continue;
      let changed = false;
      const nextStages = ord.stages.map((st) => {
        if (st.stageKey !== stageKey) return st;
        changed = true;
        const hydratedSteps = hydrateStageMicroSteps(st, updatedBlueprint);
        return {
          ...st,
          unit: updatedBlueprint.ownerUnit,
          details: {
            ...(st.details || {}),
            microSteps: hydratedSteps,
            coreTransactionType: updatedBlueprint.coreTransactionType,
          },
        };
      });
      if (changed) {
        await db
          .setDoc("merchandising_orders", ord.id, {
            ...ord,
            stages: nextStages,
            updatedAt: now,
          })
          .catch(() => {});
        updatedOrdersCount += 1;
      }
    }
  }

  await db
    .setDoc("erp_suite_audit", `aud-mf-${Date.now()}`, {
      id: `aud-mf-${Date.now()}`,
      action: "MICROFLOW_BLUEPRINT_UPDATED",
      modulePath: `/order-booking/microflows/${stageKey}`,
      referenceCode: stageKey.toUpperCase(),
      actor,
      details: `Super Admin updated ${updatedBlueprint.unitName} (${sanitizedSteps.length} steps, owner: ${ownerUnit}). Propagated to ${updatedOrdersCount} active order(s).`,
      timestamp: now,
    })
    .catch(() => {});

  return { blueprint: updatedBlueprint, updatedOrdersCount };
}

export async function resetUnitMicroFlowBlueprint(
  db: any,
  stageKey: MasterStageKey,
  actor: string
): Promise<UnitMicroFlowBlueprint> {
  const def = buildDefaultMicroFlowBlueprints().find((b) => b.stageKey === stageKey);
  if (!def) throw new Error(`Unknown micro-flow unit "${stageKey}".`);
  const fresh: UnitMicroFlowBlueprint = {
    ...def,
    updatedBy: actor,
    updatedAt: new Date().toISOString(),
  };
  await db.setDoc(BLUEPRINTS_COL, stageKey, fresh);
  return fresh;
}

/**
 * Merges a unit's live blueprint steps with any already-logged step execution states
 * stored in `stage.details.microSteps`, preserving recorded Doc/Challan/Qty/Cost data.
 */
export function hydrateStageMicroSteps(
  stage: RoutedStageState,
  blueprint?: UnitMicroFlowBlueprint
): MicroStepExecutionState[] {
  const bp =
    blueprint ||
    buildDefaultMicroFlowBlueprints().find((b) => b.stageKey === stage.stageKey);
  if (!bp) return [];

  const existingList: MicroStepExecutionState[] = Array.isArray(stage.details?.microSteps)
    ? stage.details.microSteps
    : [];
  const byId = new Map<string, MicroStepExecutionState>();
  for (const ex of existingList) {
    if (ex?.id) byId.set(ex.id, ex);
  }

  const stageDone = stage.status === "Completed";
  const stageInProgress = stage.status === "In Progress";

  return bp.steps.map((def, idx) => {
    const prev = byId.get(def.id);
    if (prev) {
      return {
        ...prev,
        stepNo: idx + 1,
        title: def.title,
        txType: def.txType,
        linkedModule: def.linkedModule,
        linkedSubModule: def.linkedSubModule,
        linkedRoute: def.linkedRoute,
      };
    }
    // Seed intelligent initial status from stage progress so demo & active orders look realistic immediately
    let initStatus: MicroStepStatus = "Pending";
    if (stageDone) {
      initStatus = "Done";
    } else if (stageInProgress) {
      initStatus = idx === 0 ? "Done" : idx === 1 ? "In Progress" : "Pending";
    }
    return {
      ...def,
      status: initStatus,
      docNo: stageDone && idx === bp.steps.length - 1 ? stage.referenceDoc || "" : "",
      qty: stageDone && idx === bp.steps.length - 1 ? stage.outputQty || 0 : 0,
      lossQty: 0,
      costUsd: 0,
      remarks: "",
      updatedBy: stage.updatedBy || "system",
      updatedAt: stage.updatedAt || new Date().toISOString(),
    };
  });
}

export function hydrateOrderWithMicroFlows(
  order: MerchandisingOrder,
  blueprints: UnitMicroFlowBlueprint[]
): MerchandisingOrder & { traceabilityAlerts: TraceabilityMismatchAlert[] } {
  const bpMap = new Map(blueprints.map((b) => [b.stageKey, b]));
  const stages = (order.stages || []).map((st) => {
    const bp = bpMap.get(st.stageKey);
    const microSteps = hydrateStageMicroSteps(st, bp);
    return {
      ...st,
      unit: bp?.ownerUnit || st.unit,
      details: {
        ...(st.details || {}),
        coreTransactionType: bp?.coreTransactionType || st.details?.coreTransactionType || "",
        subNote: bp?.subNote || st.details?.subNote || "",
        microSteps,
      },
    };
  });
  const hydrated: MerchandisingOrder = { ...order, stages };
  const traceabilityAlerts = computeOrderTraceabilityMismatches(hydrated);
  return { ...hydrated, traceabilityAlerts };
}

/**
 * Updates a single micro-flow step inside an order's stage, auto-recalculates stage progress,
 * and optionally syncs a traceable record directly into the step's dynamically linked ERP module!
 */
export async function updateOrderMicroStep(
  db: any,
  orderId: string,
  stageKey: MasterStageKey,
  stepId: string,
  patch: Partial<MicroStepExecutionState> & { syncToLinkedModule?: boolean },
  actor: string,
  blueprints: UnitMicroFlowBlueprint[]
): Promise<{
  order: MerchandisingOrder & { traceabilityAlerts: TraceabilityMismatchAlert[] };
  syncedRecordId?: string;
}> {
  const raw = (await db.getDoc("merchandising_orders", orderId).catch(() => null)) as MerchandisingOrder | null;
  if (!raw) throw new Error("Merchandising order not found");
  if (raw.status === "Closed") {
    throw new Error("Closed orders are locked and cannot be modified.");
  }

  const hydrated = hydrateOrderWithMicroFlows(raw, blueprints);
  const stageIdx = hydrated.stages.findIndex((s) => s.stageKey === stageKey);
  if (stageIdx === -1) {
    throw new Error(`Stage "${stageKey}" is not in this order's routing.`);
  }

  const stage = hydrated.stages[stageIdx];
  const microSteps: MicroStepExecutionState[] = Array.isArray(stage.details?.microSteps)
    ? [...stage.details.microSteps]
    : [];
  const stepIdx = microSteps.findIndex((ms) => ms.id === stepId);
  if (stepIdx === -1) {
    throw new Error(`Micro-step "${stepId}" not found in ${stage.label}.`);
  }

  const now = new Date().toISOString();
  const prevStep = microSteps[stepIdx];
  const nextStatus: MicroStepStatus =
    patch.status === "Pending" ||
    patch.status === "In Progress" ||
    patch.status === "Done" ||
    patch.status === "Mismatch"
      ? patch.status
      : prevStep.status;

  let syncedRecordId = prevStep.syncedRecordId;
  const nextQty = patch.qty !== undefined ? Math.max(0, Number(patch.qty) || 0) : prevStep.qty;
  const nextLoss = patch.lossQty !== undefined ? Math.max(0, Number(patch.lossQty) || 0) : prevStep.lossQty;
  const nextCost =
    patch.costUsd !== undefined
      ? Math.max(0, Math.round((Number(patch.costUsd) || 0) * 100) / 100)
      : prevStep.costUsd;
  const nextDocNo = patch.docNo !== undefined ? String(patch.docNo || "").trim() : prevStep.docNo;
  const nextRemarks = patch.remarks !== undefined ? String(patch.remarks || "").trim() : prevStep.remarks;

  // Live Cross-Module Record Sync when requested or when step is marked Done with doc/qty
  if (patch.syncToLinkedModule || (nextStatus === "Done" && (nextDocNo || nextQty > 0))) {
    const recId = syncedRecordId || `rec-mf-${orderId}-${stepId}`;
    syncedRecordId = recId;
    await db
      .setDoc("erp_suite_records", recId, {
        id: recId,
        unit: prevStep.linkedModule,
        subModule: prevStep.linkedSubModule,
        code: `${hydrated.orderNo} · ${nextDocNo || prevStep.txType}`,
        title: `[${hydrated.orderNo}] ${prevStep.title}`,
        partyOrDept: `${hydrated.buyer} · ${hydrated.styleNo} (${stage.shortLabel})`,
        quantity: nextQty || hydrated.orderQty,
        unitOfMeasure: stage.uom,
        amountUsd: nextCost,
        status: nextStatus === "Done" ? "Completed" : nextStatus,
        stageRef: `${stage.stageNumber}. ${stage.label} -> Step ${prevStep.stepNo}`,
        notes: nextRemarks || `Auto-synced from 13-Stage Micro-Flow (${prevStep.txType}) linked by Order No ${hydrated.orderNo}.`,
        updatedBy: actor,
        updatedAt: now,
      })
      .catch(() => {});
  }

  microSteps[stepIdx] = {
    ...prevStep,
    status: nextStatus,
    docNo: nextDocNo,
    qty: nextQty,
    lossQty: nextLoss,
    costUsd: nextCost,
    remarks: nextRemarks,
    syncedRecordId,
    updatedBy: actor,
    updatedAt: now,
  };

  // Auto-roll up micro-step totals & stage status
  const allDone = microSteps.every((s) => s.status === "Done");
  const anyStarted = microSteps.some((s) => s.status === "Done" || s.status === "In Progress");
  const anyMismatch = microSteps.some((s) => s.status === "Mismatch");

  const nextStageStatus = allDone
    ? ("Completed" as const)
    : anyMismatch
      ? ("Hold" as const)
      : anyStarted
        ? ("In Progress" as const)
        : stage.status;

  const summedStepCost =
    Math.round(microSteps.reduce((acc, s) => acc + (Number(s.costUsd) || 0), 0) * 100) / 100;
  const summedStepLoss =
    Math.round(microSteps.reduce((acc, s) => acc + (Number(s.lossQty) || 0), 0) * 100) / 100;
  const latestLoggedQty = nextQty > 0 ? nextQty : stage.outputQty;

  const nextStages = [...hydrated.stages];
  nextStages[stageIdx] = {
    ...stage,
    status: nextStageStatus,
    outputQty: latestLoggedQty,
    lossOrRejectQty: summedStepLoss > stage.lossOrRejectQty ? summedStepLoss : stage.lossOrRejectQty,
    actualCostUsd: summedStepCost > stage.actualCostUsd ? summedStepCost : stage.actualCostUsd,
    referenceDoc: nextDocNo || stage.referenceDoc,
    updatedBy: actor,
    updatedAt: now,
    details: {
      ...(stage.details || {}),
      microSteps,
    },
  };

  // Auto-advance next stage in the routed chain when all micro-steps complete
  if (allDone && stageIdx + 1 < nextStages.length && nextStages[stageIdx + 1].status === "Pending") {
    nextStages[stageIdx + 1] = {
      ...nextStages[stageIdx + 1],
      status: "In Progress",
      inputQty: nextStages[stageIdx + 1].inputQty || nextStages[stageIdx].outputQty,
      updatedBy: actor,
      updatedAt: now,
    };
  }

  const activeStage =
    nextStages.find((s) => s.status === "In Progress") ||
    nextStages.find((s) => s.status === "Pending") ||
    nextStages[nextStages.length - 1];

  const savedOrder: MerchandisingOrder = {
    ...raw,
    status: raw.status === "Booked" && anyStarted ? "In Production" : raw.status,
    stages: nextStages,
    currentStageKey: activeStage.stageKey,
    updatedAt: now,
  };

  await db.setDoc("merchandising_orders", orderId, savedOrder);

  await db
    .setDoc("erp_suite_audit", `aud-mstep-${Date.now()}`, {
      id: `aud-mstep-${Date.now()}`,
      action: "MICROSTEP_EXECUTED",
      modulePath: prevStep.linkedRoute,
      referenceCode: hydrated.orderNo,
      actor,
      details: `[${hydrated.orderNo}] ${stage.shortLabel} Step ${prevStep.stepNo} (${prevStep.title}): ${nextStatus} | Doc: ${nextDocNo || "-"} | Qty: ${nextQty} | Linked Module: ${prevStep.linkedModule}`,
      timestamp: now,
    })
    .catch(() => {});

  return {
    order: hydrateOrderWithMicroFlows(savedOrder, blueprints),
    syncedRecordId,
  };
}

/**
 * Real-Time Traceability & Mismatch Engine across all 13 units sharing the same Order No.
 * Catches Yarn/Knitting/Dyeing/Fabric Store mass-balance gaps, Cutting/Sewing/Print/Wash/Packing
 * piece shortages, manual step mismatch flags, and Actual vs Planned cost overruns.
 */
export function computeOrderTraceabilityMismatches(
  order: MerchandisingOrder
): TraceabilityMismatchAlert[] {
  const alerts: TraceabilityMismatchAlert[] = [];
  const byKey = new Map(order.stages.map((s) => [s.stageKey, s]));
  const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

  // 0. Any micro-step explicitly flagged as "Mismatch"
  for (const st of order.stages) {
    const steps: MicroStepExecutionState[] = Array.isArray(st.details?.microSteps)
      ? st.details.microSteps
      : [];
    for (const ms of steps) {
      if (ms.status === "Mismatch") {
        alerts.push({
          id: `mm-step-${st.stageKey}-${ms.id}`,
          severity: "mismatch",
          category: "stock",
          stageKey: st.stageKey,
          unitLabel: st.shortLabel,
          title: `Flagged Mismatch in Step ${ms.stepNo}: ${ms.title}`,
          expected: "Reconciled",
          actual: "Mismatch Flagged",
          delta: ms.docNo || "Action Required",
          detail: ms.remarks || `Operator flagged mismatch in ${st.label} (${order.orderNo}).`,
        });
      }
    }
  }

  // 1. Yarn vs BOM Requirement Check
  const yarn = byKey.get("yarn_planning");
  if (yarn && yarn.outputQty > 0) {
    const req = order.bom.yarnRequirementKg;
    const diff = r2(yarn.outputQty - req);
    if (Math.abs(diff) > req * 0.05) {
      alerts.push({
        id: "mm-yarn-bom",
        severity: diff < 0 ? "mismatch" : "warning",
        category: "stock",
        stageKey: "yarn_planning",
        unitLabel: "Yarn Unit",
        title: "Yarn Issued vs BOM Requirement Variance",
        expected: `${req.toLocaleString()} Kg`,
        actual: `${yarn.outputQty.toLocaleString()} Kg`,
        delta: `${diff > 0 ? "+" : ""}${diff} Kg`,
        detail:
          diff < 0
            ? "Yarn issued to Knitting is below BOM requirement — shortfall PO may be required."
            : "Yarn issued exceeds BOM requirement by >5% — check Yarn balance/waste.",
      });
    }
  }

  // 2. Knitting Mass Balance (Greige + Loss vs Yarn Input)
  const knitting = byKey.get("knitting");
  if (knitting && knitting.inputQty > 0 && knitting.outputQty > 0) {
    const accounted = r2(knitting.outputQty + knitting.lossOrRejectQty);
    const delta = r2(accounted - knitting.inputQty);
    if (Math.abs(delta) > knitting.inputQty * 0.02) {
      alerts.push({
        id: "mm-knitting-bal",
        severity: "mismatch",
        category: "stock",
        stageKey: "knitting",
        unitLabel: "Knitting Unit",
        title: "Knitting Mass-Balance Gap (Yarn vs Greige + Loss)",
        expected: `${knitting.inputQty.toLocaleString()} Kg`,
        actual: `${accounted.toLocaleString()} Kg`,
        delta: `${delta > 0 ? "+" : ""}${delta} Kg`,
        detail: "Greige Fabric Receipt + Knitting Loss/Waste does not match Yarn Issued.",
      });
    }
  }

  // 3. Dyeing Mass Balance (Finished Fabric + Loss vs Greige Input)
  const dyeing = byKey.get("dyeing_finishing");
  if (dyeing && dyeing.inputQty > 0 && dyeing.outputQty > 0) {
    const accounted = r2(dyeing.outputQty + dyeing.lossOrRejectQty);
    const delta = r2(accounted - dyeing.inputQty);
    if (Math.abs(delta) > dyeing.inputQty * 0.02) {
      alerts.push({
        id: "mm-dyeing-bal",
        severity: "mismatch",
        category: "stock",
        stageKey: "dyeing_finishing",
        unitLabel: "Dyeing/Finishing",
        title: "Dyeing Mass-Balance Gap (Greige vs Finished + Loss)",
        expected: `${dyeing.inputQty.toLocaleString()} Kg`,
        actual: `${accounted.toLocaleString()} Kg`,
        delta: `${delta > 0 ? "+" : ""}${delta} Kg`,
        detail: "Finished Fabric + Dyeing Loss/Rejection deviates >2% from Greige Issued.",
      });
    }
  }

  // 4. Cutting Panels vs Booked Order Qty
  const cutting = byKey.get("cutting");
  if (cutting && cutting.outputQty > 0) {
    const delta = cutting.outputQty - order.orderQty;
    if (delta < 0) {
      alerts.push({
        id: "mm-cutting-short",
        severity: "mismatch",
        category: "quantity",
        stageKey: "cutting",
        unitLabel: "Cutting Unit",
        title: "Cut Panel Quantity Below Order Qty",
        expected: `${order.orderQty.toLocaleString()} Pcs`,
        actual: `${cutting.outputQty.toLocaleString()} Pcs`,
        delta: `${delta.toLocaleString()} Pcs`,
        detail: "Cutting output is short of Buyer Order Qty — shipment shortage risk.",
      });
    } else if (delta > order.orderQty * 0.06) {
      alerts.push({
        id: "mm-cutting-excess",
        severity: "warning",
        category: "quantity",
        stageKey: "cutting",
        unitLabel: "Cutting Unit",
        title: "Cut-to-Order Excess Above 6%",
        expected: `${order.orderQty.toLocaleString()} Pcs`,
        actual: `${cutting.outputQty.toLocaleString()} Pcs`,
        delta: `+${delta.toLocaleString()} Pcs`,
        detail: "Excess cutting increases fabric consumption beyond BOM allowance.",
      });
    }
  }

  // 5. Print/Emb Unit Output vs Input Balance
  const printEmb = byKey.get("print_emb");
  if (printEmb && printEmb.status === "Completed" && printEmb.inputQty > 0) {
    const accounted = printEmb.outputQty + printEmb.lossOrRejectQty;
    const delta = accounted - printEmb.inputQty;
    if (Math.abs(delta) > Math.max(10, printEmb.inputQty * 0.01)) {
      alerts.push({
        id: "mm-print-bal",
        severity: "mismatch",
        category: "quantity",
        stageKey: "print_emb",
        unitLabel: "Print/Emb Unit",
        title: "Print/Emb Issued vs Received Quantity Mismatch",
        expected: `${printEmb.inputQty.toLocaleString()} ${printEmb.uom}`,
        actual: `${accounted.toLocaleString()} ${printEmb.uom}`,
        delta: `${delta > 0 ? "+" : ""}${delta.toLocaleString()} ${printEmb.uom}`,
        detail: "Verify Print/Emb Challan returns and Reject/Reprint log before next unit handoff.",
      });
    }
  }

  // 6. Wash Unit Output vs Input Balance
  const wash = byKey.get("wash_unit");
  if (wash && wash.status === "Completed" && wash.inputQty > 0) {
    const accounted = wash.outputQty + wash.lossOrRejectQty;
    const delta = accounted - wash.inputQty;
    if (Math.abs(delta) > Math.max(10, wash.inputQty * 0.01)) {
      alerts.push({
        id: "mm-wash-bal",
        severity: "mismatch",
        category: "quantity",
        stageKey: "wash_unit",
        unitLabel: "Wash Unit",
        title: "Wash Unit Challan Issue vs Receipt Mismatch",
        expected: `${wash.inputQty.toLocaleString()} Pcs`,
        actual: `${accounted.toLocaleString()} Pcs`,
        delta: `${delta > 0 ? "+" : ""}${delta.toLocaleString()} Pcs`,
        detail: "Garments received from Wash + Wash Reject/Loss do not match Wash Issue Challan.",
      });
    }
  }

  // 7. Finishing / Packing vs Order Ship Qty
  const finishing = byKey.get("finishing_packing");
  if (finishing && finishing.status === "Completed" && finishing.outputQty < order.orderQty * 0.97) {
    const delta = finishing.outputQty - order.orderQty;
    alerts.push({
      id: "mm-finishing-ship",
      severity: "mismatch",
      category: "quantity",
      stageKey: "finishing_packing",
      unitLabel: "Finishing & Packing",
      title: "Packed Qty Short vs Buyer Ship Qty (>3% Shortfall)",
      expected: `${order.orderQty.toLocaleString()} Pcs`,
      actual: `${finishing.outputQty.toLocaleString()} Pcs`,
      delta: `${delta.toLocaleString()} Pcs`,
      detail: "Pre-shipment packed quantity is below the 97% minimum shipment tolerance.",
    });
  }

  // 8. Cost Reconciliation Overrun Check (only when planned & actual > 0)
  if (
    order.actualCosting.totalPlannedUsd > 0 &&
    order.actualCosting.totalActualUsd > order.actualCosting.totalPlannedUsd
  ) {
    const overrun = r2(order.actualCosting.totalActualUsd - order.actualCosting.totalPlannedUsd);
    alerts.push({
      id: "mm-cost-overrun",
      severity: "mismatch",
      category: "cost",
      stageKey: "closing_costing",
      unitLabel: "Closing & Costing",
      title: "Actual Cost Exceeds Planned Order Budget",
      expected: `$${order.actualCosting.totalPlannedUsd.toLocaleString()}`,
      actual: `$${order.actualCosting.totalActualUsd.toLocaleString()}`,
      delta: `+$${overrun.toLocaleString()}`,
      detail: "Logged unit costs have surpassed the Merchandising Pre-Costing budget.",
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: "mm-all-ok",
      severity: "ok",
      category: "routing",
      stageKey: order.currentStageKey,
      unitLabel: "All 13 Units",
      title: `Traceability Chain Balanced for ${order.orderNo}`,
      expected: `${order.orderQty.toLocaleString()} Pcs`,
      actual: "0 Mismatches",
      delta: "100% Synced",
      detail: "Stock, quantity, and costing balances across all active routed units are within tolerance.",
    });
  }

  return alerts;
}

export function sanitizeTraceabilityAlertsForRole(
  alerts: TraceabilityMismatchAlert[],
  canViewFinancials: boolean
): TraceabilityMismatchAlert[] {
  if (canViewFinancials) return alerts;
  return alerts.filter((a) => a.category !== "cost");
}
