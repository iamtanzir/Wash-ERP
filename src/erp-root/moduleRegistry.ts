import type { BusinessUnitKey, ErpSubModuleKey, HandoffType } from "./types";

export interface HandoffActionDef {
  type: HandoffType;
  label: string;
  targetLabel: string;
}

export interface SubModuleDefinition {
  key: ErpSubModuleKey;
  unit: Exclude<BusinessUnitKey, "all">;
  folderPath: string;
  label: string;
  shortDesc: string;
  defaultUom: string;
  defaultParty: string;
  statuses: string[];
  handoffs?: HandoffActionDef[];
  externalRoute?: { label: string; to: string };
}

export interface BusinessUnitDefinition {
  key: Exclude<BusinessUnitKey, "all">;
  label: string;
  shortLabel: string;
  folderPath: string;
  routePath: string;
  summary: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
}

export const BUSINESS_UNITS: BusinessUnitDefinition[] = [
  {
    key: "core",
    label: "Core / Shared Modules",
    shortLabel: "Core Modules",
    folderPath: "/erp-root/core",
    routePath: "/erp-suite/core",
    summary: "Auth & RBAC, Master Data, HRM, Attendance & Payroll, Finance, Central & General Store, Procurement, CRM & Sales.",
    accentText: "text-blue-700",
    accentBorder: "border-blue-200",
    accentBg: "bg-blue-50",
  },
  {
    key: "textile",
    label: "Textile Unit",
    shortLabel: "Textile Unit",
    folderPath: "/erp-root/units/textile",
    routePath: "/erp-suite/textile",
    summary: "Yarn Store, Knitting/Weaving, Dyeing, 4-Point Inspection, Fabric Store & Textile Finishing.",
    accentText: "text-indigo-700",
    accentBorder: "border-indigo-200",
    accentBg: "bg-indigo-50",
  },
  {
    key: "garments",
    label: "Garments Unit",
    shortLabel: "Garments Unit",
    folderPath: "/erp-root/units/garments",
    routePath: "/erp-suite/garments",
    summary: "Accessories & Trims Store, Cutting Section, Sewing Lines, Inline/Endline QC, Finishing & Costing.",
    accentText: "text-emerald-700",
    accentBorder: "border-emerald-200",
    accentBg: "bg-emerald-50",
  },
  {
    key: "print-emb",
    label: "Print & Emb Unit",
    shortLabel: "Print & Emb",
    folderPath: "/erp-root/units/print-emb",
    routePath: "/erp-suite/print-emb",
    summary: "Print Design & CAD, Screen/Digital Print, Multi-Head Embroidery & Rejection QC.",
    accentText: "text-violet-700",
    accentBorder: "border-violet-200",
    accentBg: "bg-violet-50",
  },
  {
    key: "wash",
    label: "Wash Unit",
    shortLabel: "Wash Unit",
    folderPath: "/erp-root/units/wash",
    routePath: "/erp-suite/wash",
    summary: "Wash Recipe Lab, Wash Batch Process, ZDHC Chemical Store, Wash QC & Live Floor Operations.",
    accentText: "text-cyan-700",
    accentBorder: "border-cyan-200",
    accentBg: "bg-cyan-50",
  },
  {
    key: "logistics",
    label: "Logistics & Export",
    shortLabel: "Logistics",
    folderPath: "/erp-root/units/logistics",
    routePath: "/erp-suite/logistics",
    summary: "Commercial & LC Management (Master/BTB LC, UD/UP, EXP), Packing Manifest & Container Shipment.",
    accentText: "text-rose-700",
    accentBorder: "border-rose-200",
    accentBg: "bg-rose-50",
  },
  {
    key: "shared",
    label: "Shared Engine",
    shortLabel: "Shared Engine",
    folderPath: "/erp-root/shared",
    routePath: "/erp-suite/shared",
    summary: "Cross-unit Workflow Approvals, Notification Feed, Immutable Audit Log & Report Engine.",
    accentText: "text-purple-700",
    accentBorder: "border-purple-200",
    accentBg: "bg-purple-50",
  },
];

export const SUB_MODULES: SubModuleDefinition[] = [
  // CORE
  {
    key: "core-auth",
    unit: "core",
    folderPath: "/core/auth",
    label: "User & Role Management",
    shortDesc: "RBAC policies, unit access scopes, and super-user provisioning.",
    defaultUom: "Users",
    defaultParty: "Security & Access Control",
    statuses: ["Active", "Locked", "Pending Review"],
    externalRoute: { label: "Open Full RBAC & Host Admin", to: "/admin" },
  },
  {
    key: "core-master-data",
    unit: "core",
    folderPath: "/core/master-data",
    label: "Company, Branch & Master Data",
    shortDesc: "Company/Branch setup plus unified Item, Supplier & Customer registry.",
    defaultUom: "SKU",
    defaultParty: "Master Data Registry",
    statuses: ["Active", "Draft", "Archived"],
  },
  {
    key: "core-hr",
    unit: "core",
    folderPath: "/core/hr",
    label: "HR Management",
    shortDesc: "Employee master, BGMEA worker grades, recruitment, leave & factory compliance.",
    defaultUom: "Employees",
    defaultParty: "HR & Compliance",
    statuses: ["Verified", "Active", "Audit Review"],
  },
  {
    key: "core-attendance",
    unit: "core",
    folderPath: "/core/attendance-payroll",
    label: "Attendance & Payroll",
    shortDesc: "Daily shift attendance (A/B/C), biometric OT hours, salary sheets & Finance disbursement.",
    defaultUom: "Employees",
    defaultParty: "Attendance & Payroll Desk",
    statuses: ["Attendance Synced", "OT Verified", "Payroll Draft", "Approved", "Disbursed"],
    handoffs: [
      {
        type: "payroll-sync-to-finance",
        label: "Sync Payroll -> Finance",
        targetLabel: "Accounts & Finance",
      },
    ],
  },
  {
    key: "core-finance",
    unit: "core",
    folderPath: "/core/finance",
    label: "Accounts & Finance",
    shortDesc: "General ledger, factory overhead absorption, LC proceeds & real-time Cost Sync.",
    defaultUom: "Rate Sheet",
    defaultParty: "Accounts & Finance",
    statuses: ["Active", "Audited", "Realized", "Closed"],
    handoffs: [
      {
        type: "cost-sync-to-costing",
        label: "Cost Sync -> Costing Engine",
        targetLabel: "Garments Costing Engine",
      },
    ],
  },
  {
    key: "core-inventory",
    unit: "core",
    folderPath: "/core/inventory",
    label: "Inventory — Central",
    shortDesc: "Central warehouse ledger synchronized with Yarn, Fabric & Finished Goods.",
    defaultUom: "Kg",
    defaultParty: "Central Store Hub",
    statuses: ["Synced", "Reconciling", "Low Stock"],
    handoffs: [
      {
        type: "stock-sync-yarn",
        label: "Stock Sync -> Yarn Store",
        targetLabel: "Textile Yarn Store",
      },
      {
        type: "stock-sync-fabric",
        label: "Stock Sync -> Fabric Store",
        targetLabel: "Textile Fabric Store",
      },
    ],
  },
  {
    key: "core-general-store",
    unit: "core",
    folderPath: "/core/general-store",
    label: "General Store",
    shortDesc: "Machine spare parts, needles, sewing oil, utility consumables & floor requisitions.",
    defaultUom: "Units",
    defaultParty: "General Store & Maintenance",
    statuses: ["In Stock", "Requisitioned", "Issued to Floor", "Low Stock", "Reorder PO"],
    handoffs: [
      {
        type: "general-store-reorder-po",
        label: "Reorder -> Procurement PO",
        targetLabel: "Purchase & Procurement",
      },
    ],
  },
  {
    key: "core-purchase",
    unit: "core",
    folderPath: "/core/purchase",
    label: "Purchase & Procurement",
    shortDesc: "Supplier POs for yarn, greige, dyes, chemicals, trims & general store spares.",
    defaultUom: "Kg",
    defaultParty: "Procurement Desk",
    statuses: ["Approved", "PO Issued", "Received", "Pending Approval"],
  },
  {
    key: "core-crm",
    unit: "core",
    folderPath: "/core/crm",
    label: "Customer Relation (CRM)",
    shortDesc: "Buyer & buying house accounts, inquiry costing pipeline, sample tracking & claims.",
    defaultUom: "Pcs",
    defaultParty: "Buyer CRM & Marketing",
    statuses: ["Inquiry", "Costing Sent", "Sample Dev", "Order Confirmed", "Active Account", "Claim Open"],
    handoffs: [
      {
        type: "crm-convert-to-sales",
        label: "Convert -> Sales Order",
        targetLabel: "Sales & Order Management",
      },
    ],
  },
  {
    key: "core-sales",
    unit: "core",
    folderPath: "/core/sales",
    label: "Sales & Order Management",
    shortDesc: "Buyer export contracts, style allocations & master order tracking.",
    defaultUom: "Pcs",
    defaultParty: "Merchandising & Sales",
    statuses: ["In Production", "Booked", "Shipped"],
    externalRoute: { label: "Open Order Booking", to: "/order-booking" },
  },

  // TEXTILE UNIT
  {
    key: "textile-yarn-store",
    unit: "textile",
    folderPath: "/units/textile/yarn-store",
    label: "Yarn Store",
    shortDesc: "Lot-wise cotton/poly yarn inventory synced with Central Inventory.",
    defaultUom: "Kg",
    defaultParty: "Yarn Store",
    statuses: ["Synced", "In Stock", "Issued to Knitting"],
  },
  {
    key: "textile-knitting",
    unit: "textile",
    folderPath: "/units/textile/knitting",
    label: "Knitting / Weaving",
    shortDesc: "Circular/flat-bed machine runs, GSM control, and greige roll logs.",
    defaultUom: "Kg",
    defaultParty: "Knitting Floor",
    statuses: ["Running", "Completed", "Hold"],
  },
  {
    key: "textile-dyeing",
    unit: "textile",
    folderPath: "/units/textile/dyeing",
    label: "Dyeing",
    shortDesc: "Jet/winch dye batches, lab-dip approvals, and Delta-E shade checks.",
    defaultUom: "Kg",
    defaultParty: "Dyeing Floor",
    statuses: ["Completed", "In Vessel", "Re-Dye"],
  },
  {
    key: "textile-inspection",
    unit: "textile",
    folderPath: "/units/textile/inspection",
    label: "Fabric Inspection",
    shortDesc: "4-point defect scoring, GSM verification, and shrinkage lab sign-off.",
    defaultUom: "Kg",
    defaultParty: "Fabric QC Lab",
    statuses: ["Passed", "Pending Lab", "Rejected"],
  },
  {
    key: "textile-fabric-store",
    unit: "textile",
    folderPath: "/units/textile/fabric-store",
    label: "Fabric Store",
    shortDesc: "Finished fabric racks synced with Central Inventory; issues rolls to Cutting.",
    defaultUom: "Kg",
    defaultParty: "Fabric Store",
    statuses: ["Ready for Issue", "Synced", "Issued"],
    handoffs: [
      {
        type: "fabric-issue-to-cutting",
        label: "Fabric Issue -> Cutting Section",
        targetLabel: "Garments Cutting Section",
      },
    ],
    externalRoute: { label: "Open CPL Fabric Report", to: "/cpl-report" },
  },
  {
    key: "textile-finishing",
    unit: "textile",
    folderPath: "/units/textile/finishing",
    label: "Finishing Section",
    shortDesc: "Stenter, compacting, peach/brush, and shrinkage stabilization.",
    defaultUom: "Kg",
    defaultParty: "Textile Finishing",
    statuses: ["Completed", "Running", "Queued"],
  },

  // GARMENTS UNIT
  {
    key: "garments-accessories",
    unit: "garments",
    folderPath: "/units/garments/accessories",
    label: "Accessories & Trims Store",
    shortDesc: "PO-wise buttons, zippers, labels, sewing thread, polybags & export cartons inventory.",
    defaultUom: "Pcs",
    defaultParty: "Accessories & Trims Store",
    statuses: ["In Stock", "Partial Recv", "Issued to Sewing", "Issued to Finishing", "Low Stock"],
    handoffs: [
      {
        type: "trims-issue-to-sewing",
        label: "Issue Trims -> Sewing Line",
        targetLabel: "Sewing / Production Line",
      },
      {
        type: "trims-issue-to-finishing",
        label: "Issue Packing -> Finishing",
        targetLabel: "Finishing & Packing",
      },
    ],
  },
  {
    key: "garments-cutting",
    unit: "garments",
    folderPath: "/units/garments/cutting",
    label: "Cutting Section",
    shortDesc: "Fabric issue intake, CAD marker efficiency, laying, and bundle ticketing.",
    defaultUom: "Pcs",
    defaultParty: "Cutting Section",
    statuses: ["Fabric Issued", "Cut Complete", "Bundled"],
    externalRoute: { label: "Open MES Cut & Bundles", to: "/mes/cut" },
  },
  {
    key: "garments-sewing",
    unit: "garments",
    folderPath: "/units/garments/sewing",
    label: "Sewing / Production Line",
    shortDesc: "Hourly line output, SMV balancing & semi-finished transfer to Print/Emb.",
    defaultUom: "Pcs",
    defaultParty: "Sewing Lines",
    statuses: ["Semi-Finished", "Running", "Line Balanced"],
    handoffs: [
      {
        type: "semi-finished-to-print",
        label: "Semi-Finished -> Print & Emb",
        targetLabel: "Print & Emb Unit",
      },
    ],
    externalRoute: { label: "Open Shop-Floor MES", to: "/mes/inline" },
  },
  {
    key: "garments-qc",
    unit: "garments",
    folderPath: "/units/garments/qc",
    label: "Inline & Endline QC",
    shortDesc: "Traffic-light inline checks, DHU % tracking, and AQL pass handoff.",
    defaultUom: "Pcs",
    defaultParty: "Garments QA",
    statuses: ["Pass", "Rework", "Audit Hold"],
    handoffs: [
      {
        type: "qc-pass-to-finishing",
        label: "QC Pass -> Finishing & Packing",
        targetLabel: "Finishing & Packing",
      },
    ],
    externalRoute: { label: "Open MES End-Line QC Heatmap", to: "/mes/endline" },
  },
  {
    key: "garments-finishing",
    unit: "garments",
    folderPath: "/units/garments/finishing",
    label: "Finishing & Packing",
    shortDesc: "Ironing, needle detection, assortment carton packing & Stock Sync.",
    defaultUom: "Pcs",
    defaultParty: "Finishing & Packing",
    statuses: ["Packed Ready", "Ready for Packing", "Dispatched"],
    handoffs: [
      {
        type: "finished-goods-to-logistics",
        label: "Finished Goods -> Logistics & Export",
        targetLabel: "Logistics & Export",
      },
    ],
    externalRoute: { label: "Open MES Finishing", to: "/mes/finishing" },
  },
  {
    key: "garments-costing",
    unit: "garments",
    folderPath: "/units/garments/costing",
    label: "Costing Engine",
    shortDesc: "Style FOB/CM costing synchronized live with Accounts & Finance overhead.",
    defaultUom: "Pcs",
    defaultParty: "IE & Costing",
    statuses: ["Cost Synced", "Draft", "Approved"],
    externalRoute: { label: "Open SAM/SMV & Cost Sheet Tools", to: "/erp-tools" },
  },

  // PRINT & EMB UNIT
  {
    key: "print-cad",
    unit: "print-emb",
    folderPath: "/units/print-emb/cad",
    label: "Print Design & CAD",
    shortDesc: "Color separations, screen mesh prep, and buyer strike-off approvals.",
    defaultUom: "Screens",
    defaultParty: "CAD Art Studio",
    statuses: ["Buyer Approved", "Strike-Off", "In Design"],
  },
  {
    key: "print-screen-digital",
    unit: "print-emb",
    folderPath: "/units/print-emb/screen-digital",
    label: "Screen / Digital Print",
    shortDesc: "Auto oval/carousel print runs sending Printed Body batches to Wash.",
    defaultUom: "Pcs",
    defaultParty: "Print Production Floor",
    statuses: ["Printed Body Ready", "Queued for Print", "Curing"],
    handoffs: [
      {
        type: "printed-body-to-wash",
        label: "Printed Body -> Wash Batch",
        targetLabel: "Wash Batch Process",
      },
    ],
  },
  {
    key: "print-embroidery",
    unit: "print-emb",
    folderPath: "/units/print-emb/embroidery",
    label: "Embroidery Machine",
    shortDesc: "Multi-head Tajima/Barudan stitch counts, thread logs & frame efficiency.",
    defaultUom: "Pcs",
    defaultParty: "Embroidery Bay",
    statuses: ["Running", "Completed", "Sampling"],
  },
  {
    key: "print-qc",
    unit: "print-emb",
    folderPath: "/units/print-emb/qc",
    label: "QC & Rejection",
    shortDesc: "Rub/crocking fastness, cure check, and rejection rework tracking.",
    defaultUom: "Pcs",
    defaultParty: "Print & Emb QC",
    statuses: ["Passed", "Re-Screen", "Rejected"],
  },

  // WASH UNIT
  {
    key: "wash-recipe",
    unit: "wash",
    folderPath: "/units/wash/recipe",
    label: "Wash Recipe",
    shortDesc: "Enzyme, stone, acid, bleach & softener recipes with liquor ratios.",
    defaultUom: "Formula",
    defaultParty: "Wash R&D Lab",
    statuses: ["Approved", "Trial", "Revision"],
    externalRoute: { label: "Open Wash M/C Load Plan", to: "/wash-mc-plan" },
  },
  {
    key: "wash-batch",
    unit: "wash",
    folderPath: "/units/wash/batch-process",
    label: "Wash Batch Process",
    shortDesc: "Receives Printed Body & sewn lots; passes Washed goods to Finishing.",
    defaultUom: "Pcs",
    defaultParty: "Wash Floor (Shift A/B/C)",
    statuses: ["Washed Ready", "In Wash Queue", "Drying"],
    handoffs: [
      {
        type: "washed-to-finishing",
        label: "Washed -> Finishing & Packing",
        targetLabel: "Finishing & Packing",
      },
    ],
    externalRoute: { label: "Open Shift Report (A/B/C)", to: "/shift-production" },
  },
  {
    key: "wash-chemical-store",
    unit: "wash",
    folderPath: "/units/wash/chemical-store",
    label: "Chemical Store",
    shortDesc: "ZDHC-compliant chemical stock, drum issues, and ETP dosage safety.",
    defaultUom: "Kg",
    defaultParty: "Chemical Store",
    statuses: ["In Stock", "Low Stock", "Issued"],
  },
  {
    key: "wash-qc",
    unit: "wash",
    folderPath: "/units/wash/qc",
    label: "Wash QC",
    shortDesc: "Before/After wash shade continuity, handfeel & rejection rate checks.",
    defaultUom: "Pcs",
    defaultParty: "Wash QA",
    statuses: ["Passed", "Re-Wash", "Rejected"],
    externalRoute: { label: "Open Wash Rejection DB", to: "/wash-rejection" },
  },

  // LOGISTICS & EXPORT
  {
    key: "logistics-commercial-lc",
    unit: "logistics",
    folderPath: "/units/logistics/commercial-lc",
    label: "Commercial & LC Management",
    shortDesc: "Master Export LC, Back-to-Back (BTB) LC, UD/UP, EXP Form, PI & Bank Realization.",
    defaultUom: "Pcs",
    defaultParty: "Commercial & Banking Desk",
    statuses: ["Master LC Open", "BTB LC Issued", "UD/UP Approved", "EXP Issued", "Docs Negotiated", "Realized"],
    handoffs: [
      {
        type: "lc-to-shipment-dispatch",
        label: "Release LC -> Shipment",
        targetLabel: "Shipment Management",
      },
      {
        type: "lc-realization-to-finance",
        label: "LC Proceeds -> Finance",
        targetLabel: "Accounts & Finance",
      },
    ],
  },
  {
    key: "logistics-export",
    unit: "logistics",
    folderPath: "/units/logistics/shipment",
    label: "Shipment & Container Dispatch",
    shortDesc: "Finished Goods intake, Packing Lists, Ex-Factory, BL/AWB, Customs & FCL Containers.",
    defaultUom: "Pcs",
    defaultParty: "Export Shipping Desk",
    statuses: ["Ready for Vessel", "Customs Cleared", "Shipped"],
    externalRoute: { label: "Open All Buyer Data Bank", to: "/data-bank" },
  },

  // SHARED
  {
    key: "shared-workflow",
    unit: "shared",
    folderPath: "/shared/workflow-engine",
    label: "Workflow Engine",
    shortDesc: "Cross-unit approval queue for Fabric Issues, POs & Export Dispatches.",
    defaultUom: "Approvals",
    defaultParty: "Workflow Engine",
    statuses: ["Pending", "Approved", "Rejected"],
  },
  {
    key: "shared-audit",
    unit: "shared",
    folderPath: "/shared/audit",
    label: "Notification & Audit Log",
    shortDesc: "Chronological event trail of every Stock Sync, Cost Sync & Unit Handoff.",
    defaultUom: "Events",
    defaultParty: "Audit Engine",
    statuses: ["Logged"],
  },
  {
    key: "shared-reports",
    unit: "shared",
    folderPath: "/shared/report-engine",
    label: "Report Engine",
    shortDesc: "Consolidated multi-unit KPI rollup and CSV export.",
    defaultUom: "Reports",
    defaultParty: "BI & Reporting",
    statuses: ["Ready"],
  },
];

export function getUnitByKey(key: Exclude<BusinessUnitKey, "all">): BusinessUnitDefinition {
  return BUSINESS_UNITS.find((u) => u.key === key) || BUSINESS_UNITS[0];
}

export function getSubModulesForUnit(unit: Exclude<BusinessUnitKey, "all">): SubModuleDefinition[] {
  return SUB_MODULES.filter((m) => m.unit === unit);
}
