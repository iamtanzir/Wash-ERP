import type {
  ErpAuditEntry,
  ErpSuiteState,
  ErpUnitRecord,
  ErpWorkflowItem,
  HandoffType,
} from "../erp-root/types";

const RECORDS_COL = "erp_suite_records";
const WORKFLOWS_COL = "erp_suite_workflows";
const AUDIT_COL = "erp_suite_audit";

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const DEFAULT_RECORDS: ErpUnitRecord[] = [
  // CORE / SHARED
  {
    id: "rec-core-md-1",
    unit: "core",
    subModule: "core-master-data",
    code: "MD-COMP-01",
    title: "Main Industrial Complex — Gazipur Unit 1 & 2",
    partyOrDept: "Company & Branch Setup",
    quantity: 5,
    unitOfMeasure: "Units",
    amountUsd: 0,
    status: "Active",
    notes: "Integrated Textile, Garments, Print & Emb, Wash, and Export Logistics campus",
    updatedBy: "system",
    updatedAt: "2026-11-20T09:00:00.000Z",
  },
  {
    id: "rec-core-md-2",
    unit: "core",
    subModule: "core-master-data",
    code: "MD-ITEM-30S",
    title: "30/1 Combed Cotton Yarn (BCI Certified)",
    partyOrDept: "Supplier: Square Textiles Ltd.",
    quantity: 12500,
    unitOfMeasure: "Kg",
    amountUsd: 46250,
    status: "Active",
    notes: "Master Item SKU linked to PO & Yarn Store",
    updatedBy: "system",
    updatedAt: "2026-11-20T09:05:00.000Z",
  },
  {
    id: "rec-core-hr-1",
    unit: "core",
    subModule: "core-hr",
    code: "HR-PAY-NOV",
    title: "November Factory Payroll — 5 Business Units",
    partyOrDept: "HR & Compliance (1,480 Staff)",
    quantity: 1480,
    unitOfMeasure: "Employees",
    amountUsd: 184500,
    status: "Verified",
    notes: "BGMEA grade matrix + Shift A/B/C overtime sync",
    updatedBy: "system",
    updatedAt: "2026-11-20T10:00:00.000Z",
  },
  {
    id: "rec-core-fin-1",
    unit: "core",
    subModule: "core-finance",
    code: "FIN-CST-Q4",
    title: "Factory Overhead & Utility Cost Absorption Rate",
    partyOrDept: "Accounts & Finance",
    quantity: 1,
    unitOfMeasure: "Rate Sheet",
    amountUsd: 4.85,
    status: "Active",
    notes: "Standard blended CM + Wash + Print overhead per piece ($4.85/pc) synced to Costing Engine",
    updatedBy: "system",
    updatedAt: "2026-11-20T10:15:00.000Z",
  },
  {
    id: "rec-core-inv-1",
    unit: "core",
    subModule: "core-inventory",
    code: "INV-CEN-01",
    title: "Central Inventory Ledger — Raw Yarn & Greige Buffer",
    partyOrDept: "Central Store Hub",
    quantity: 28400,
    unitOfMeasure: "Kg",
    amountUsd: 112600,
    status: "Synced",
    notes: "Real-time Stock Sync active with Textile Yarn Store, Fabric Store & Finished Goods",
    updatedBy: "system",
    updatedAt: "2026-11-20T10:30:00.000Z",
  },
  {
    id: "rec-core-po-1",
    unit: "core",
    subModule: "core-purchase",
    code: "PO-2026-8841",
    title: "Reactive Dyes & Enzyme Wash Chemicals Bulk PO",
    partyOrDept: "DyStar / Huntsman BD",
    quantity: 4200,
    unitOfMeasure: "Kg",
    amountUsd: 29400,
    status: "Approved",
    notes: "PO linked to Master Data Suppliers & Wash Chemical Store",
    updatedBy: "system",
    updatedAt: "2026-11-20T11:00:00.000Z",
  },
  {
    id: "rec-core-so-1",
    unit: "core",
    subModule: "core-sales",
    code: "SO-HM-9042",
    title: "H&M AW26 Heavyweight Fleece Hoodie Program",
    partyOrDept: "Buyer: H&M Global",
    quantity: 45000,
    unitOfMeasure: "Pcs",
    amountUsd: 382500,
    status: "In Production",
    notes: "Master Sales Order driving Textile -> Garments -> Print -> Wash -> Export",
    updatedBy: "system",
    updatedAt: "2026-11-20T11:15:00.000Z",
  },

  // TEXTILE UNIT
  {
    id: "rec-tex-yarn-1",
    unit: "textile",
    subModule: "textile-yarn-store",
    code: "YRN-LOT-412",
    title: "30/1 Combed + 10/1 Fleece Backing Yarn Lot",
    partyOrDept: "Yarn Store Bay A-04",
    quantity: 14600,
    unitOfMeasure: "Kg",
    amountUsd: 54020,
    status: "Synced",
    notes: "Stock synced from Central Inventory; ready for Knitting Floor",
    updatedBy: "system",
    updatedAt: "2026-11-20T12:00:00.000Z",
  },
  {
    id: "rec-tex-knit-1",
    unit: "textile",
    subModule: "textile-knitting",
    code: "KNT-26-308",
    title: "320 GSM 3-Thread Brushed Fleece (Circular M/C #04-#11)",
    partyOrDept: "Knitting / Weaving Floor",
    quantity: 11200,
    unitOfMeasure: "Kg",
    amountUsd: 61600,
    status: "Running",
    notes: "Grey fabric output targeting 1,850 kg/day",
    updatedBy: "system",
    updatedAt: "2026-11-20T12:20:00.000Z",
  },
  {
    id: "rec-tex-dye-1",
    unit: "textile",
    subModule: "textile-dyeing",
    code: "DYE-BCH-719",
    title: "Jet Dyeing Batch — Carbon Charcoal (Lab Dip #4A)",
    partyOrDept: "Dyeing Floor (Sclavos 1200kg)",
    quantity: 9800,
    unitOfMeasure: "Kg",
    amountUsd: 78400,
    status: "Completed",
    notes: "Delta-E 0.42 Pass; routed to 4-Point Fabric Inspection",
    updatedBy: "system",
    updatedAt: "2026-11-20T12:45:00.000Z",
  },
  {
    id: "rec-tex-insp-1",
    unit: "textile",
    subModule: "textile-inspection",
    code: "INSP-4PT-719",
    title: "4-Point Inspection — Carbon Charcoal 320 GSM",
    partyOrDept: "Fabric QC Lab",
    quantity: 9640,
    unitOfMeasure: "Kg",
    amountUsd: 0,
    status: "Passed",
    notes: "12.4 pts / 100 sq.yd (Buyer limit <= 20 pts); GSM variance +/- 1.8%",
    updatedBy: "system",
    updatedAt: "2026-11-20T13:05:00.000Z",
  },
  {
    id: "rec-tex-fab-1",
    unit: "textile",
    subModule: "textile-fabric-store",
    code: "FAB-STR-719",
    title: "Finished Fleece Roll Lot — H&M SO-HM-9042",
    partyOrDept: "Fabric Store Rack F-12",
    quantity: 9640,
    unitOfMeasure: "Kg",
    amountUsd: 86760,
    status: "Ready for Issue",
    notes: "Stock synced with Central Inventory; click Fabric Issue to send to Cutting",
    updatedBy: "system",
    updatedAt: "2026-11-20T13:20:00.000Z",
  },
  {
    id: "rec-tex-fin-1",
    unit: "textile",
    subModule: "textile-finishing",
    code: "TFIN-STN-204",
    title: "Stenter + Compacting + Enzyme Bio-Polish",
    partyOrDept: "Textile Finishing Section",
    quantity: 8900,
    unitOfMeasure: "Kg",
    amountUsd: 13350,
    status: "Completed",
    notes: "Shrinkage controlled within -2.5% x -2.0%",
    updatedBy: "system",
    updatedAt: "2026-11-20T13:40:00.000Z",
  },

  // GARMENTS UNIT
  {
    id: "rec-grm-cut-1",
    unit: "garments",
    subModule: "garments-cutting",
    code: "CUT-LAY-501",
    title: "CAD Marker & Auto-Spread Lay — SO-HM-9042 (S–XXL)",
    partyOrDept: "Cutting Section Table #02",
    quantity: 22500,
    unitOfMeasure: "Pcs",
    amountUsd: 15750,
    status: "Cut Complete",
    stageRef: "FAB-STR-719",
    notes: "Marker efficiency 87.4%; bundles barcoded for Sewing Lines 1-4",
    updatedBy: "system",
    updatedAt: "2026-11-20T14:00:00.000Z",
  },
  {
    id: "rec-grm-sew-1",
    unit: "garments",
    subModule: "garments-sewing",
    code: "SEW-LN-0104",
    title: "Lines 01–04 Assembly (Hoodie Front/Sleeve/Body)",
    partyOrDept: "Sewing / Production Line",
    quantity: 18400,
    unitOfMeasure: "Pcs",
    amountUsd: 44160,
    status: "Semi-Finished",
    stageRef: "CUT-LAY-501",
    notes: "Line efficiency 64.2%; ready to route Semi-Finished panels to Print & Emb",
    updatedBy: "system",
    updatedAt: "2026-11-20T14:25:00.000Z",
  },
  {
    id: "rec-grm-qc-1",
    unit: "garments",
    subModule: "garments-qc",
    code: "QC-END-882",
    title: "Inline & Endline Traffic-Light Audit — Line 01–04",
    partyOrDept: "Garments Quality Assurance",
    quantity: 17950,
    unitOfMeasure: "Pcs",
    amountUsd: 0,
    status: "Pass",
    stageRef: "SEW-LN-0104",
    notes: "DHU 2.4% (Target < 3.5%); AQL 2.5 Major Pass — Ready for Finishing & Packing",
    updatedBy: "system",
    updatedAt: "2026-11-20T14:50:00.000Z",
  },
  {
    id: "rec-grm-fin-1",
    unit: "garments",
    subModule: "garments-finishing",
    code: "FIN-PK-612",
    title: "Steam Press, Needle Detect, Hangtag & Export Cartons",
    partyOrDept: "Finishing & Packing Floor",
    quantity: 16200,
    unitOfMeasure: "Pcs",
    amountUsd: 137700,
    status: "Packed Ready",
    stageRef: "QC-END-882",
    notes: "675 export cartons (24 pcs/ctn); ready to hand off Finished Goods to Logistics",
    updatedBy: "system",
    updatedAt: "2026-11-20T15:10:00.000Z",
  },
  {
    id: "rec-grm-cst-1",
    unit: "garments",
    subModule: "garments-costing",
    code: "CST-HM-9042",
    title: "Style Cost Sheet — Fleece Hoodie (FOB $8.50 vs Cost $7.12)",
    partyOrDept: "Costing Engine (Finance Synced)",
    quantity: 45000,
    unitOfMeasure: "Pcs",
    amountUsd: 320400,
    status: "Cost Synced",
    stageRef: "FIN-CST-Q4",
    notes: "Fabric $3.85 + Trim $0.68 + CM/Overhead $1.74 + Print/Wash $0.85 = $7.12/pc (16.2% margin)",
    updatedBy: "system",
    updatedAt: "2026-11-20T15:25:00.000Z",
  },

  // PRINT & EMB UNIT
  {
    id: "rec-pe-cad-1",
    unit: "print-emb",
    subModule: "print-cad",
    code: "CAD-ART-311",
    title: "Chest Puff Plastisol + Back High-Density Graphic Separation",
    partyOrDept: "Print Design & CAD Studio",
    quantity: 6,
    unitOfMeasure: "Screens",
    amountUsd: 420,
    status: "Buyer Approved",
    notes: "Pantone 19-4006 TCX + PVC-free waterbase strike-off approved",
    updatedBy: "system",
    updatedAt: "2026-11-20T15:40:00.000Z",
  },
  {
    id: "rec-pe-scr-1",
    unit: "print-emb",
    subModule: "print-screen-digital",
    code: "PRT-RUN-311",
    title: "Auto Oval Screen Print — SO-HM-9042 Chest Panels",
    partyOrDept: "Screen / Digital Print Floor",
    quantity: 17800,
    unitOfMeasure: "Pcs",
    amountUsd: 11570,
    status: "Printed Body Ready",
    stageRef: "SEW-LN-0104",
    notes: "Cured at 165°C for 90s; wash-fastness tested — route Printed Body to Wash Batch",
    updatedBy: "system",
    updatedAt: "2026-11-20T16:00:00.000Z",
  },
  {
    id: "rec-pe-emb-1",
    unit: "print-emb",
    subModule: "print-embroidery",
    code: "EMB-TAJ-19",
    title: "20-Head Tajima Sleeve Crest Embroidery (6,400 stitches)",
    partyOrDept: "Embroidery Machine Bay #03",
    quantity: 12400,
    unitOfMeasure: "Pcs",
    amountUsd: 7440,
    status: "Running",
    notes: "Thread break rate 0.8%; Madeira Polyneon #40",
    updatedBy: "system",
    updatedAt: "2026-11-20T16:15:00.000Z",
  },
  {
    id: "rec-pe-qc-1",
    unit: "print-emb",
    subModule: "print-qc",
    code: "PQC-311",
    title: "Crocking, Stretch & Adhesion QC Inspection",
    partyOrDept: "Print & Emb QC Desk",
    quantity: 17560,
    unitOfMeasure: "Pcs",
    amountUsd: 0,
    status: "Passed",
    notes: "Rejection 1.3% (240 pcs re-screened); cleared for Wash Unit",
    updatedBy: "system",
    updatedAt: "2026-11-20T16:30:00.000Z",
  },

  // WASH UNIT
  {
    id: "rec-wsh-rec-1",
    unit: "wash",
    subModule: "wash-recipe",
    code: "RCP-ENZ-22",
    title: "Silicon + Acid Enzyme Vintage Soft Wash (55°C / 45 min)",
    partyOrDept: "Wash R&D Recipe Lab",
    quantity: 1,
    unitOfMeasure: "Formula",
    amountUsd: 0.42,
    status: "Approved",
    notes: "Liquor ratio 1:7, Neutral Enzyme 1.2 g/L, Cationic Softener 2.0 g/L",
    updatedBy: "system",
    updatedAt: "2026-11-20T16:40:00.000Z",
  },
  {
    id: "rec-wsh-bch-1",
    unit: "wash",
    subModule: "wash-batch",
    code: "WSH-BCH-904",
    title: "Belly Washer #02 & #05 Batch Run — Printed Fleece Hoodies",
    partyOrDept: "Wash Batch Process (Shift A/B)",
    quantity: 16800,
    unitOfMeasure: "Pcs",
    amountUsd: 10920,
    status: "Washed Ready",
    stageRef: "PRT-RUN-311",
    notes: "Hydro-extracted & tumble dried; click Washed -> Finishing & Packing",
    updatedBy: "system",
    updatedAt: "2026-11-20T17:00:00.000Z",
  },
  {
    id: "rec-wsh-chm-1",
    unit: "wash",
    subModule: "wash-chemical-store",
    code: "CHM-ZDHC-09",
    title: "ZDHC Level-3 Neutral Cellulase Enzyme & Micro-Silicone",
    partyOrDept: "Chemical Store (ZDHC Compliant)",
    quantity: 1850,
    unitOfMeasure: "Kg",
    amountUsd: 9620,
    status: "In Stock",
    stageRef: "PO-2026-8841",
    notes: "ETP pH neutral certified; reorder threshold 450 Kg",
    updatedBy: "system",
    updatedAt: "2026-11-20T17:10:00.000Z",
  },
  {
    id: "rec-wsh-qc-1",
    unit: "wash",
    subModule: "wash-qc",
    code: "WQC-904",
    title: "Post-Wash Shade Band, Handfeel & Shrinkage Audit",
    partyOrDept: "Wash QC Inspection",
    quantity: 16650,
    unitOfMeasure: "Pcs",
    amountUsd: 0,
    status: "Passed",
    stageRef: "WSH-BCH-904",
    notes: "After-wash rejection 0.89% (< 1.00% threshold); cleared for Finishing",
    updatedBy: "system",
    updatedAt: "2026-11-20T17:20:00.000Z",
  },

  // LOGISTICS & EXPORT
  {
    id: "rec-log-exp-1",
    unit: "logistics",
    subModule: "logistics-export",
    code: "EXP-CTG-2608",
    title: "Chattogram Port FCL 40'HQ — H&M Hamburg Distribution Center",
    partyOrDept: "Export Shipping Desk",
    quantity: 16200,
    unitOfMeasure: "Pcs",
    amountUsd: 137700,
    status: "Customs Cleared",
    stageRef: "FIN-PK-612",
    notes: "LC #HM-2026-8812 | BL #MSCU-BD-449102 | ETD 26 Nov | Stock synced to Central Inventory",
    updatedBy: "system",
    updatedAt: "2026-11-20T17:45:00.000Z",
  },
];

const RMG_UPGRADE_RECORDS: ErpUnitRecord[] = [
  {
    id: "rec-core-att-1",
    unit: "core",
    subModule: "core-attendance",
    code: "ATT-NOV-26",
    title: "Daily Biometric Attendance & OT Sheet — Shift A/B/C (96.8% Present)",
    partyOrDept: "Attendance & Payroll Desk",
    quantity: 1432,
    unitOfMeasure: "Employees",
    amountUsd: 184500,
    status: "OT Verified",
    stageRef: "HR-PAY-NOV",
    notes: "Present: 1,432 / 1,480 | Absent: 34 | Leave: 14 | Total OT: 2,864 Hrs (BD Labor Law <= 2h/day compliant)",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:00:00.000Z",
  },
  {
    id: "rec-core-gst-1",
    unit: "core",
    subModule: "core-general-store",
    code: "GST-NDL-401",
    title: "Groz-Beckert DBx1 / DCx27 Industrial Needles & Looper Spares",
    partyOrDept: "General Store Rack G-02",
    quantity: 5000,
    unitOfMeasure: "Pcs",
    amountUsd: 1450,
    status: "In Stock",
    notes: "Size 90/14 & 100/16 | Min Stock: 1,500 Pcs | Issued via Maintenance Requisition",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:10:00.000Z",
  },
  {
    id: "rec-core-gst-2",
    unit: "core",
    subModule: "core-general-store",
    code: "GST-OIL-108",
    title: "White Sewing Machine Oil & Boiler Descaling Drums",
    partyOrDept: "Maintenance & Utility Store",
    quantity: 240,
    unitOfMeasure: "Ltr",
    amountUsd: 980,
    status: "Low Stock",
    notes: "Below 300 Ltr safety buffer — trigger Reorder -> Procurement PO",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:15:00.000Z",
  },
  {
    id: "rec-core-crm-1",
    unit: "core",
    subModule: "core-crm",
    code: "CRM-HM-26",
    title: "H&M Global (Dhaka Liaison) — SS27 French Terry & Fleece Inquiry",
    partyOrDept: "H&M Production Office Dhaka",
    quantity: 120000,
    unitOfMeasure: "Pcs",
    amountUsd: 960000,
    status: "Sample Dev",
    notes: "Proto #2 submitted | Target FOB $8.00 | RSC & ZDHC Level-3 Compliance Verified",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:20:00.000Z",
  },
  {
    id: "rec-core-crm-2",
    unit: "core",
    subModule: "core-crm",
    code: "CRM-ZARA-19",
    title: "Inditex / Zara (Sourcing BD) — Heavy Enzyme Wash Denim Program",
    partyOrDept: "Inditex South Asia Desk",
    quantity: 65000,
    unitOfMeasure: "Pcs",
    amountUsd: 682500,
    status: "Costing Sent",
    notes: "FOB $10.50 quoted | Wash lab-dip & shrinkage report shared with buying house",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:25:00.000Z",
  },
  {
    id: "rec-grm-acc-1",
    unit: "garments",
    subModule: "garments-accessories",
    code: "TRM-YKK-9042",
    title: "YKK #5 Metal Zippers, Drawcords & Care Labels — SO-HM-9042",
    partyOrDept: "YKK Bangladesh / Montrims Ltd.",
    quantity: 45900,
    unitOfMeasure: "Pcs",
    amountUsd: 18360,
    status: "In Stock",
    stageRef: "SO-HM-9042",
    notes: "2% wastage allowance included | Bin A-14 | Ready for Sewing Line 01-04 issue",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:30:00.000Z",
  },
  {
    id: "rec-grm-acc-2",
    unit: "garments",
    subModule: "garments-accessories",
    code: "TRM-CTN-9042",
    title: "5-Ply Export Cartons, Polybags & Barcode Stickers — SO-HM-9042",
    partyOrDept: "Uniglory Packaging BD",
    quantity: 1875,
    unitOfMeasure: "Cartons",
    amountUsd: 4125,
    status: "In Stock",
    stageRef: "SO-HM-9042",
    notes: "24 Pcs/Ctn solid size assortment | Ready for Finishing & Packing issue",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:35:00.000Z",
  },
  {
    id: "rec-log-lc-1",
    unit: "logistics",
    subModule: "logistics-commercial-lc",
    code: "LC-EXP-2601",
    title: "Master Export LC #HM-2026-8812 — H&M AW26 Fleece Hoodie",
    partyOrDept: "HSBC Bangladesh (Export Desk)",
    quantity: 45000,
    unitOfMeasure: "Pcs",
    amountUsd: 382500,
    status: "UD/UP Approved",
    stageRef: "SO-HM-9042",
    notes: "BTB LC Limit 70% ($267,750) | EXP #BD-CTG-88412 | UD #BGMEA-26-4410 | Sight 60 Days",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:40:00.000Z",
  },
  {
    id: "rec-log-lc-2",
    unit: "logistics",
    subModule: "logistics-commercial-lc",
    code: "BTB-LC-2614",
    title: "Back-to-Back (BTB) LC — 30/1 Combed Yarn & Trims Import",
    partyOrDept: "Eastern Bank PLC / Square Textiles",
    quantity: 14600,
    unitOfMeasure: "Kg",
    amountUsd: 68400,
    status: "BTB LC Issued",
    stageRef: "LC-EXP-2601",
    notes: "PI #SQ-2026-119 | Maturity 120 Days UPAS | Linked to Master LC #HM-2026-8812",
    updatedBy: "system",
    updatedAt: "2026-11-21T08:45:00.000Z",
  },
];

const DEFAULT_WORKFLOWS: ErpWorkflowItem[] = [
  {
    id: "wf-1",
    title: "Approve Fabric Issue (9,640 Kg) from Textile Fabric Store to Cutting",
    sourceUnit: "Textile Unit",
    targetUnit: "Garments Unit",
    requestedBy: "fabric_store_lead",
    referenceCode: "FAB-STR-719",
    amountOrQty: "9,640 Kg",
    status: "Pending",
    createdAt: "2026-11-21T08:15:00.000Z",
  },
  {
    id: "wf-2",
    title: "Release Reactive Dye & Enzyme PO #PO-2026-8841 to Supplier",
    sourceUnit: "Purchase & Procurement",
    targetUnit: "Accounts & Finance",
    requestedBy: "procurement_mgr",
    referenceCode: "PO-2026-8841",
    amountOrQty: "$29,400",
    status: "Approved",
    createdAt: "2026-11-20T11:05:00.000Z",
    decidedBy: "super_admin",
    decidedAt: "2026-11-20T11:30:00.000Z",
  },
  {
    id: "wf-3",
    title: "Clear Export Container EXP-CTG-2608 Commercial Invoice & Packing List",
    sourceUnit: "Finishing & Packing",
    targetUnit: "Logistics & Export",
    requestedBy: "finishing_incharge",
    referenceCode: "EXP-CTG-2608",
    amountOrQty: "16,200 Pcs / $137,700",
    status: "Pending",
    createdAt: "2026-11-21T09:40:00.000Z",
  },
];

const DEFAULT_AUDIT: ErpAuditEntry[] = [
  {
    id: "aud-1",
    action: "STOCK_SYNC",
    modulePath: "/core/inventory -> /units/textile/yarn-store",
    referenceCode: "YRN-LOT-412",
    actor: "system",
    details: "Central Inventory synchronized 14,600 Kg combed cotton yarn with Textile Yarn Store.",
    timestamp: "2026-11-20T12:00:00.000Z",
  },
  {
    id: "aud-2",
    action: "COST_SYNC",
    modulePath: "/core/finance -> /units/garments/costing",
    referenceCode: "CST-HM-9042",
    actor: "system",
    details: "Accounts & Finance synced Q4 factory overhead ($4.85/pc) into Garments Costing Engine.",
    timestamp: "2026-11-20T15:25:00.000Z",
  },
  {
    id: "aud-3",
    action: "PRINTED_BODY_HANDOFF",
    modulePath: "/units/print-emb -> /units/wash",
    referenceCode: "WSH-BCH-904",
    actor: "system",
    details: "16,800 printed hoodie bodies received into Wash Batch Process from Screen Print Floor.",
    timestamp: "2026-11-20T17:00:00.000Z",
  },
];

export async function ensureIndustrialErpSeeded(db: any): Promise<void> {
  const existing: ErpUnitRecord[] = await db.getDocs(RECORDS_COL).catch(() => []);
  const aud: ErpAuditEntry[] = await db.getDocs(AUDIT_COL).catch(() => []);

  if (!existing || existing.length === 0) {
    for (const rec of [...DEFAULT_RECORDS, ...RMG_UPGRADE_RECORDS]) {
      await db.setDoc(RECORDS_COL, rec.id, rec);
    }
    const upgradeMarker: ErpAuditEntry = {
      id: "aud-rmg-upgrade-v1",
      action: "RMG_SUITE_UPGRADE_SEEDED",
      modulePath: "/core,/units/garments,/units/logistics",
      referenceCode: "RMG-UPGRADE-V1",
      actor: "system",
      details: "Initialized Commercial & LC, Accessories & Trims, General Store, Buyer CRM, and Attendance & Payroll modules.",
      timestamp: nowIso(),
    };
    await db.setDoc(AUDIT_COL, upgradeMarker.id, upgradeMarker);
  } else {
    // One-time non-destructive seed for pre-existing databases so the 5 new RMG modules are populated once
    const alreadyUpgraded = aud.some((a) => a.id === "aud-rmg-upgrade-v1" || a.action === "RMG_SUITE_UPGRADE_SEEDED");
    if (!alreadyUpgraded) {
      const existingSubModules = new Set(existing.map((r) => r.subModule));
      for (const rec of RMG_UPGRADE_RECORDS) {
        if (!existingSubModules.has(rec.subModule)) {
          await db.setDoc(RECORDS_COL, rec.id, rec);
        }
      }
      const upgradeMarker: ErpAuditEntry = {
        id: "aud-rmg-upgrade-v1",
        action: "RMG_SUITE_UPGRADE_SEEDED",
        modulePath: "/core,/units/garments,/units/logistics",
        referenceCode: "RMG-UPGRADE-V1",
        actor: "system",
        details: "Upgraded ERP with Commercial & LC, Accessories & Trims, General Store, Buyer CRM, and Attendance & Payroll.",
        timestamp: nowIso(),
      };
      await db.setDoc(AUDIT_COL, upgradeMarker.id, upgradeMarker);
    }
  }

  const wfs = await db.getDocs(WORKFLOWS_COL).catch(() => []);
  if (!wfs || wfs.length === 0) {
    for (const wf of DEFAULT_WORKFLOWS) {
      await db.setDoc(WORKFLOWS_COL, wf.id, wf);
    }
  }
  if (!aud || aud.length === 0) {
    for (const a of DEFAULT_AUDIT) {
      await db.setDoc(AUDIT_COL, a.id, a);
    }
  }
}

export async function getIndustrialErpState(db: any): Promise<ErpSuiteState> {
  await ensureIndustrialErpSeeded(db);

  const [recordsRaw, workflowsRaw, auditRaw, liveOrders, liveLoads] = await Promise.all([
    db.getDocs(RECORDS_COL).catch(() => []),
    db.getDocs(WORKFLOWS_COL).catch(() => []),
    db.getDocs(AUDIT_COL).catch(() => []),
    db.getDocs("erp_orders").catch(() => []),
    db.getDocs("wash_mc_loads").catch(() => []),
  ]);

  const records: ErpUnitRecord[] = [...recordsRaw].sort((a, b) =>
    String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
  );
  const workflows: ErpWorkflowItem[] = [...workflowsRaw].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const auditLogs: ErpAuditEntry[] = [...auditRaw]
    .sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")))
    .slice(0, 60);

  const centralYarnKg = records
    .filter((r) => r.subModule === "textile-yarn-store")
    .reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
  const centralFabricKg = records
    .filter((r) => r.subModule === "textile-fabric-store")
    .reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
  const centralFinishedPcs = records
    .filter((r) => r.subModule === "garments-finishing" || r.subModule === "logistics-export")
    .reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
  const financeRateRec = records.find((r) => r.subModule === "core-finance");

  return {
    records,
    workflows,
    auditLogs,
    syncSummary: {
      centralYarnKg,
      centralFabricKg,
      centralFinishedPcs,
      financeCostPerPcUsd: Number(financeRateRec?.amountUsd || 4.85),
      activeTransfers: auditLogs.filter((a) => a.action.includes("HANDOFF") || a.action.includes("SYNC")).length,
      pendingApprovals: workflows.filter((w) => w.status === "Pending").length,
      liveOrdersCount: Array.isArray(liveOrders) ? liveOrders.length : 0,
      liveWashLoadsCount: Array.isArray(liveLoads) ? liveLoads.length : 0,
    },
  };
}

export async function createIndustrialErpRecord(
  db: any,
  payload: Partial<ErpUnitRecord>,
  actor: string
): Promise<ErpUnitRecord> {
  await ensureIndustrialErpSeeded(db);
  const id = makeId("rec");
  const code =
    String(payload.code || "").trim() ||
    `${String(payload.unit || "ERP").slice(0, 3).toUpperCase()}-${String(Date.now()).slice(-4)}`;
  const record: ErpUnitRecord = {
    id,
    unit: (payload.unit as ErpUnitRecord["unit"]) || "core",
    subModule: payload.subModule || "core-master-data",
    code,
    title: String(payload.title || "Untitled ERP Record").trim(),
    partyOrDept: String(payload.partyOrDept || "Operations").trim(),
    quantity: Number(payload.quantity) || 0,
    unitOfMeasure: String(payload.unitOfMeasure || "Pcs").trim(),
    amountUsd: Number(payload.amountUsd) || 0,
    status: String(payload.status || "Active").trim(),
    stageRef: payload.stageRef ? String(payload.stageRef).trim() : undefined,
    linkedFromId: payload.linkedFromId ? String(payload.linkedFromId) : undefined,
    notes: payload.notes ? String(payload.notes).trim() : "",
    updatedBy: actor,
    updatedAt: nowIso(),
  };

  await db.setDoc(RECORDS_COL, id, record);

  const audit: ErpAuditEntry = {
    id: makeId("aud"),
    action: "RECORD_CREATED",
    modulePath: `/${record.unit === "core" || record.unit === "shared" ? record.unit : `units/${record.unit}`}/${record.subModule}`,
    referenceCode: record.code,
    actor,
    details: `Created "${record.title}" (${record.quantity.toLocaleString()} ${record.unitOfMeasure})`,
    timestamp: nowIso(),
  };
  await db.setDoc(AUDIT_COL, audit.id, audit);

  return record;
}

export async function updateIndustrialErpRecord(
  db: any,
  id: string,
  patch: Partial<ErpUnitRecord>,
  actor: string
): Promise<ErpUnitRecord> {
  const all = await db.getDocs(RECORDS_COL).catch(() => []);
  const existing = all.find((r: ErpUnitRecord) => r.id === id);
  if (!existing) {
    throw new Error("ERP record not found");
  }
  const updated: ErpUnitRecord = {
    ...existing,
    ...patch,
    id: existing.id,
    quantity: patch.quantity !== undefined ? Number(patch.quantity) : existing.quantity,
    amountUsd: patch.amountUsd !== undefined ? Number(patch.amountUsd) : existing.amountUsd,
    updatedBy: actor,
    updatedAt: nowIso(),
  };
  await db.setDoc(RECORDS_COL, id, updated);

  const audit: ErpAuditEntry = {
    id: makeId("aud"),
    action: "RECORD_UPDATED",
    modulePath: `/${updated.unit}/${updated.subModule}`,
    referenceCode: updated.code,
    actor,
    details: `Updated status to "${updated.status}" (${updated.quantity.toLocaleString()} ${updated.unitOfMeasure})`,
    timestamp: nowIso(),
  };
  await db.setDoc(AUDIT_COL, audit.id, audit);

  return updated;
}

export async function deleteIndustrialErpRecord(
  db: any,
  id: string,
  actor: string
): Promise<void> {
  const all = await db.getDocs(RECORDS_COL).catch(() => []);
  const existing = all.find((r: ErpUnitRecord) => r.id === id);
  await db.deleteDoc(RECORDS_COL, id);

  if (existing) {
    const audit: ErpAuditEntry = {
      id: makeId("aud"),
      action: "RECORD_DELETED",
      modulePath: `/${existing.unit}/${existing.subModule}`,
      referenceCode: existing.code,
      actor,
      details: `Removed record "${existing.title}"`,
      timestamp: nowIso(),
    };
    await db.setDoc(AUDIT_COL, audit.id, audit);
  }
}

export async function executeCrossUnitHandoff(
  db: any,
  sourceRecordId: string,
  handoffType: HandoffType,
  actor: string
): Promise<{ createdRecord: ErpUnitRecord; workflow?: ErpWorkflowItem; audit: ErpAuditEntry }> {
  await ensureIndustrialErpSeeded(db);
  const all: ErpUnitRecord[] = await db.getDocs(RECORDS_COL).catch(() => []);
  const source = all.find((r) => r.id === sourceRecordId);
  if (!source) {
    throw new Error("Source ERP record not found for handoff");
  }

  const ts = String(Date.now()).slice(-4);
  let target: Omit<ErpUnitRecord, "id" | "updatedBy" | "updatedAt">;
  let actionName = "UNIT_HANDOFF";
  let modulePath = "";
  let workflowSpec: Omit<ErpWorkflowItem, "id" | "createdAt"> | null = null;

  switch (handoffType) {
    case "stock-sync-yarn":
      actionName = "STOCK_SYNC";
      modulePath = "/core/inventory -> /units/textile/yarn-store";
      target = {
        unit: "textile",
        subModule: "textile-yarn-store",
        code: `YRN-SYNC-${ts}`,
        title: `Synced Yarn Stock: ${source.title}`,
        partyOrDept: "Yarn Store (Central Stock Sync)",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Kg",
        amountUsd: source.amountUsd,
        status: "Synced",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Synchronized from Central Inventory (${source.code})`,
      };
      break;
    case "stock-sync-fabric":
      actionName = "STOCK_SYNC";
      modulePath = "/core/inventory -> /units/textile/fabric-store";
      target = {
        unit: "textile",
        subModule: "textile-fabric-store",
        code: `FAB-SYNC-${ts}`,
        title: `Synced Fabric Lot: ${source.title}`,
        partyOrDept: "Fabric Store (Central Stock Sync)",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Kg",
        amountUsd: source.amountUsd,
        status: "Ready for Issue",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Synchronized from Central Inventory (${source.code})`,
      };
      break;
    case "fabric-issue-to-cutting":
      actionName = "FABRIC_ISSUE_HANDOFF";
      modulePath = "/units/textile/fabric-store -> /units/garments/cutting";
      target = {
        unit: "garments",
        subModule: "garments-cutting",
        code: `CUT-ISS-${ts}`,
        title: `Cutting Issue from ${source.code}: ${source.title}`,
        partyOrDept: "Cutting Section",
        quantity: Math.round(source.quantity * 2.3),
        unitOfMeasure: "Pcs",
        amountUsd: source.amountUsd,
        status: "Fabric Issued",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Issued ${source.quantity.toLocaleString()} ${source.unitOfMeasure} fabric from Textile Fabric Store`,
      };
      workflowSpec = {
        title: `Verify Fabric Issue (${source.quantity.toLocaleString()} ${source.unitOfMeasure}) to Cutting`,
        sourceUnit: "Textile Unit",
        targetUnit: "Garments Unit",
        requestedBy: actor,
        referenceCode: target.code,
        amountOrQty: `${source.quantity.toLocaleString()} ${source.unitOfMeasure}`,
        status: "Pending",
      };
      break;
    case "semi-finished-to-print":
      actionName = "SEMI_FINISHED_HANDOFF";
      modulePath = "/units/garments/sewing -> /units/print-emb/screen-digital";
      target = {
        unit: "print-emb",
        subModule: "print-screen-digital",
        code: `PRT-SF-${ts}`,
        title: `Semi-Finished Print Job (${source.code})`,
        partyOrDept: "Screen / Digital Print Floor",
        quantity: source.quantity,
        unitOfMeasure: "Pcs",
        amountUsd: Math.round(source.quantity * 0.65),
        status: "Queued for Print",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Received semi-finished panels from Sewing Line (${source.code})`,
      };
      break;
    case "printed-body-to-wash":
      actionName = "PRINTED_BODY_HANDOFF";
      modulePath = "/units/print-emb -> /units/wash/batch-process";
      target = {
        unit: "wash",
        subModule: "wash-batch",
        code: `WSH-PB-${ts}`,
        title: `Wash Batch (Printed Body from ${source.code})`,
        partyOrDept: "Wash Batch Process",
        quantity: source.quantity,
        unitOfMeasure: "Pcs",
        amountUsd: Math.round(source.quantity * 0.55),
        status: "In Wash Queue",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Printed body received from Print & Emb (${source.code}) for Wet/Dry wash batching`,
      };
      break;
    case "washed-to-finishing":
    case "qc-pass-to-finishing":
      actionName = handoffType === "washed-to-finishing" ? "WASHED_HANDOFF" : "QC_PASS_HANDOFF";
      modulePath =
        handoffType === "washed-to-finishing"
          ? "/units/wash/batch-process -> /units/garments/finishing"
          : "/units/garments/qc -> /units/garments/finishing";
      target = {
        unit: "garments",
        subModule: "garments-finishing",
        code: `FIN-IN-${ts}`,
        title: `Finishing & Packing Intake (${source.code})`,
        partyOrDept: "Finishing & Packing Floor",
        quantity: source.quantity,
        unitOfMeasure: "Pcs",
        amountUsd: source.amountUsd,
        status: "Ready for Packing",
        stageRef: source.code,
        linkedFromId: source.id,
        notes:
          handoffType === "washed-to-finishing"
            ? `Washed garments received from Wash Unit (${source.code})`
            : `QC Passed lots received from Inline & Endline QC (${source.code})`,
      };
      break;
    case "finished-goods-to-logistics":
      actionName = "FINISHED_GOODS_HANDOFF";
      modulePath = "/units/garments/finishing -> /units/logistics";
      target = {
        unit: "logistics",
        subModule: "logistics-export",
        code: `EXP-SHP-${ts}`,
        title: `Export Dispatch (${source.code}): ${source.title}`,
        partyOrDept: "Logistics & Export Commercial",
        quantity: source.quantity,
        unitOfMeasure: "Pcs",
        amountUsd: source.amountUsd || Math.round(source.quantity * 8.5),
        status: "Ready for Vessel",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Finished Goods dispatched from Finishing & Packing + synced to Central Inventory`,
      };
      workflowSpec = {
        title: `Approve Export Dispatch & Packing List (${target.code})`,
        sourceUnit: "Finishing & Packing",
        targetUnit: "Logistics & Export",
        requestedBy: actor,
        referenceCode: target.code,
        amountOrQty: `${source.quantity.toLocaleString()} Pcs`,
        status: "Pending",
      };
      break;
    case "trims-issue-to-sewing":
      actionName = "TRIMS_ISSUE_HANDOFF";
      modulePath = "/units/garments/accessories -> /units/garments/sewing";
      target = {
        unit: "garments",
        subModule: "garments-sewing",
        code: `TRM-SEW-${ts}`,
        title: `Trims Issued to Sewing (${source.code}): ${source.title}`,
        partyOrDept: "Sewing / Production Line",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Pcs",
        amountUsd: source.amountUsd,
        status: "Running",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Issued ${source.quantity.toLocaleString()} ${source.unitOfMeasure} accessories/trims from Accessories Store (${source.code})`,
      };
      break;
    case "trims-issue-to-finishing":
      actionName = "PACKING_TRIMS_HANDOFF";
      modulePath = "/units/garments/accessories -> /units/garments/finishing";
      target = {
        unit: "garments",
        subModule: "garments-finishing",
        code: `TRM-FIN-${ts}`,
        title: `Packing Materials Issued (${source.code}): ${source.title}`,
        partyOrDept: "Finishing & Packing Floor",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Cartons",
        amountUsd: source.amountUsd,
        status: "Ready for Packing",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Issued polybags/hangtags/export cartons from Accessories Store (${source.code})`,
      };
      break;
    case "lc-to-shipment-dispatch":
      actionName = "LC_SHIPMENT_RELEASE";
      modulePath = "/units/logistics/commercial-lc -> /units/logistics/shipment";
      target = {
        unit: "logistics",
        subModule: "logistics-export",
        code: `SHP-LC-${ts}`,
        title: `Shipment Authorized under ${source.code}: ${source.title}`,
        partyOrDept: "Export Shipping Desk",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Pcs",
        amountUsd: source.amountUsd,
        status: "Ready for Vessel",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `EXP & Commercial LC cleared from ${source.code}; authorized for Container Stuffing & BL/AWB`,
      };
      workflowSpec = {
        title: `Approve Commercial LC Shipment Release (${target.code})`,
        sourceUnit: "Commercial & LC",
        targetUnit: "Shipment & Container Dispatch",
        requestedBy: actor,
        referenceCode: target.code,
        amountOrQty: `${source.quantity.toLocaleString()} ${source.unitOfMeasure} / $${source.amountUsd.toLocaleString()}`,
        status: "Pending",
      };
      break;
    case "lc-realization-to-finance":
      actionName = "LC_REALIZATION_SYNC";
      modulePath = "/units/logistics/commercial-lc -> /core/finance";
      target = {
        unit: "core",
        subModule: "core-finance",
        code: `FIN-LC-${ts}`,
        title: `Export LC Realization Proceeds (${source.code})`,
        partyOrDept: "Accounts & Finance (Bank Proceeds)",
        quantity: 1,
        unitOfMeasure: "LC Realization",
        amountUsd: source.amountUsd,
        status: "Realized",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Export bill proceeds ($${source.amountUsd.toLocaleString()}) synced from Commercial & LC (${source.code})`,
      };
      break;
    case "general-store-reorder-po":
      actionName = "GENERAL_STORE_REORDER";
      modulePath = "/core/general-store -> /core/purchase";
      target = {
        unit: "core",
        subModule: "core-purchase",
        code: `PO-GST-${ts}`,
        title: `General Store Replenishment PO: ${source.title}`,
        partyOrDept: "Procurement Desk (Spares & Utility)",
        quantity: Math.max(source.quantity, 100),
        unitOfMeasure: source.unitOfMeasure || "Units",
        amountUsd: source.amountUsd,
        status: "Pending Approval",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Auto-generated replenishment PO from General Store (${source.code})`,
      };
      workflowSpec = {
        title: `Approve General Store Reorder PO (${target.code})`,
        sourceUnit: "General Store",
        targetUnit: "Purchase & Procurement",
        requestedBy: actor,
        referenceCode: target.code,
        amountOrQty: `${target.quantity.toLocaleString()} ${target.unitOfMeasure} / $${target.amountUsd.toLocaleString()}`,
        status: "Pending",
      };
      break;
    case "crm-convert-to-sales":
      actionName = "CRM_ORDER_CONVERSION";
      modulePath = "/core/crm -> /core/sales";
      target = {
        unit: "core",
        subModule: "core-sales",
        code: `SO-CRM-${ts}`,
        title: `Confirmed Sales Order (${source.code}): ${source.title}`,
        partyOrDept: source.partyOrDept || "Merchandising & Sales",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Pcs",
        amountUsd: source.amountUsd,
        status: "Booked",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Converted from Buyer CRM pipeline (${source.code}) into confirmed Sales Order`,
      };
      break;
    case "payroll-sync-to-finance":
      actionName = "PAYROLL_FINANCE_SYNC";
      modulePath = "/core/attendance-payroll -> /core/finance";
      target = {
        unit: "core",
        subModule: "core-finance",
        code: `FIN-PAY-${ts}`,
        title: `Factory Payroll & OT Ledger Posting (${source.code})`,
        partyOrDept: "Accounts & Finance (Payroll)",
        quantity: source.quantity,
        unitOfMeasure: source.unitOfMeasure || "Employees",
        amountUsd: source.amountUsd,
        status: "Active",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Monthly salary & OT batch (${source.quantity.toLocaleString()} staff / $${source.amountUsd.toLocaleString()}) synced from Attendance & Payroll`,
      };
      workflowSpec = {
        title: `Approve Monthly Payroll & OT Disbursement (${target.code})`,
        sourceUnit: "Attendance & Payroll",
        targetUnit: "Accounts & Finance",
        requestedBy: actor,
        referenceCode: target.code,
        amountOrQty: `${source.quantity.toLocaleString()} Staff / $${source.amountUsd.toLocaleString()}`,
        status: "Pending",
      };
      break;
    case "cost-sync-to-costing":
      actionName = "COST_SYNC";
      modulePath = "/core/finance -> /units/garments/costing";
      target = {
        unit: "garments",
        subModule: "garments-costing",
        code: `CST-SYNC-${ts}`,
        title: `Finance Cost Sync: ${source.title}`,
        partyOrDept: "Garments Costing Engine",
        quantity: 1,
        unitOfMeasure: "Cost Sheet",
        amountUsd: source.amountUsd,
        status: "Cost Synced",
        stageRef: source.code,
        linkedFromId: source.id,
        notes: `Synced overhead/unit cost rate ($${source.amountUsd}) from Accounts & Finance`,
      };
      break;
    default:
      throw new Error(`Unsupported cross-unit handoff type: ${String(handoffType)}`);
  }

  const createdRecord: ErpUnitRecord = {
    ...target,
    id: makeId("rec"),
    updatedBy: actor,
    updatedAt: nowIso(),
  };
  await db.setDoc(RECORDS_COL, createdRecord.id, createdRecord);

  let createdWorkflow: ErpWorkflowItem | undefined;
  if (workflowSpec) {
    createdWorkflow = {
      ...workflowSpec,
      id: makeId("wf"),
      createdAt: nowIso(),
    };
    await db.setDoc(WORKFLOWS_COL, createdWorkflow.id, createdWorkflow);
  }

  const audit: ErpAuditEntry = {
    id: makeId("aud"),
    action: actionName,
    modulePath,
    referenceCode: `${source.code} -> ${createdRecord.code}`,
    actor,
    details: `${actionName}: Transferred ${createdRecord.quantity.toLocaleString()} ${createdRecord.unitOfMeasure} (${source.title})`,
    timestamp: nowIso(),
  };
  await db.setDoc(AUDIT_COL, audit.id, audit);

  return { createdRecord, workflow: createdWorkflow, audit };
}

export async function decideWorkflowItem(
  db: any,
  workflowId: string,
  decision: "Approved" | "Rejected",
  actor: string
): Promise<ErpWorkflowItem> {
  const all: ErpWorkflowItem[] = await db.getDocs(WORKFLOWS_COL).catch(() => []);
  const item = all.find((w) => w.id === workflowId);
  if (!item) {
    throw new Error("Workflow item not found");
  }
  const updated: ErpWorkflowItem = {
    ...item,
    status: decision,
    decidedBy: actor,
    decidedAt: nowIso(),
  };
  await db.setDoc(WORKFLOWS_COL, workflowId, updated);

  const audit: ErpAuditEntry = {
    id: makeId("aud"),
    action: `WORKFLOW_${decision.toUpperCase()}`,
    modulePath: "/shared/workflow-engine",
    referenceCode: updated.referenceCode,
    actor,
    details: `${decision} workflow: "${updated.title}"`,
    timestamp: nowIso(),
  };
  await db.setDoc(AUDIT_COL, audit.id, audit);

  return updated;
}
