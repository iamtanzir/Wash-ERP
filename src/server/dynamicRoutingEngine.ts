import type {
  DiagramBlueprint,
  DiagramPresetId,
  DynamicRouteCase,
  DynamicRoutingState,
  EmbType,
  JobWorkMode,
  PrintType,
  RouteResolutionResult,
  RouteStepDef,
  SequenceMode,
  WashType,
} from "../erp-root/routingTypes";

const DIAGRAMS_COL = "routing_engine_diagrams";
const CASES_COL = "routing_engine_cases";

function nowIso() {
  return new Date().toISOString();
}

export function buildStepsForAttributes(params: {
  sequenceMode: SequenceMode;
  printType: PrintType;
  embType: EmbType;
  washType: WashType;
}): RouteStepDef[] {
  const hasPrint = params.printType !== "none";
  const hasEmb = params.embType !== "none";
  const hasWash = params.washType !== "none";

  const printEmbStage = (): RouteStepDef => {
    if (hasPrint && hasEmb) {
      return {
        stepOrder: params.sequenceMode === "pre_wash" ? 30 : 40,
        stageKey: "PRINT_EMB",
        label: "Print+Emb",
        skipped: false,
        diagramNodeIds: ["U3", "P2", "P3", "P4"],
      };
    }
    if (hasPrint) {
      return {
        stepOrder: params.sequenceMode === "pre_wash" ? 30 : 40,
        stageKey: "PRINT",
        label: "Print",
        skipped: false,
        diagramNodeIds: ["U3", "P2", "P4"],
      };
    }
    if (hasEmb) {
      return {
        stepOrder: params.sequenceMode === "pre_wash" ? 30 : 40,
        stageKey: "EMB",
        label: "Emb",
        skipped: false,
        diagramNodeIds: ["U3", "P3", "P4"],
      };
    }
    return {
      stepOrder: params.sequenceMode === "pre_wash" ? 30 : 40,
      stageKey: "PRINT",
      label: "(Skip Print)",
      skipped: true,
      skipReason: "print_type=none & emb_type=none",
      diagramNodeIds: [],
    };
  };

  const washStage = (): RouteStepDef => {
    if (hasWash) {
      return {
        stepOrder: params.sequenceMode === "pre_wash" ? 40 : 30,
        stageKey: "WASH",
        label: "Wash",
        skipped: false,
        diagramNodeIds: ["U4", "W1", "W2", "W4"],
      };
    }
    return {
      stepOrder: params.sequenceMode === "pre_wash" ? 40 : 30,
      stageKey: "WASH",
      label: "(Skip Wash)",
      skipped: true,
      skipReason: "wash_type=none",
      diagramNodeIds: [],
    };
  };

  const middle =
    params.sequenceMode === "pre_wash"
      ? [printEmbStage(), washStage()]
      : [washStage(), printEmbStage()];

  return [
    {
      stepOrder: 10,
      stageKey: "CUT",
      label: "Cut",
      skipped: false,
      diagramNodeIds: ["U1", "T5", "U2", "G1"],
    },
    {
      stepOrder: 20,
      stageKey: "SEW",
      label: "Sew",
      skipped: false,
      diagramNodeIds: ["G2", "G3"],
    },
    ...middle,
    {
      stepOrder: 50,
      stageKey: "FINISH",
      label: "Finish",
      skipped: false,
      diagramNodeIds: ["U5", "U6"],
    },
  ];
}

export function getDefaultRouteCases(): DynamicRouteCase[] {
  const ts = nowIso();
  const defs: Array<{
    caseNumber: number;
    routeName: string;
    sequenceMode: SequenceMode;
    printType: PrintType;
    embType: EmbType;
    washType: WashType;
    jobWorkMode: JobWorkMode;
    notes: string;
  }> = [
    {
      caseNumber: 1,
      routeName: "Solid Basic",
      sequenceMode: "pre_wash",
      printType: "none",
      embType: "none",
      washType: "none",
      jobWorkMode: "inhouse",
      notes: "Direct Cut → Sew → Finish. Print & Wash auto-skipped.",
    },
    {
      caseNumber: 2,
      routeName: "Printed Tee",
      sequenceMode: "pre_wash",
      printType: "screen",
      embType: "none",
      washType: "none",
      jobWorkMode: "inhouse",
      notes: "Cut → Sew → Screen Print → Finish. Wash auto-skipped.",
    },
    {
      caseNumber: 3,
      routeName: "Embroidered Polo",
      sequenceMode: "pre_wash",
      printType: "none",
      embType: "flat",
      washType: "none",
      jobWorkMode: "inhouse",
      notes: "Cut → Sew → Embroidery → Finish. Wash auto-skipped.",
    },
    {
      caseNumber: 4,
      routeName: "Full Denim (Pre-Wash)",
      sequenceMode: "pre_wash",
      printType: "screen",
      embType: "none",
      washType: "enzyme",
      jobWorkMode: "inhouse",
      notes: "Classic Pre-Wash Print sequence: Cut → Sew → Print → Wash → Finish.",
    },
    {
      caseNumber: 5,
      routeName: "Wash Only (Enzyme/Garment Dye)",
      sequenceMode: "pre_wash",
      printType: "none",
      embType: "none",
      washType: "garment-dye",
      jobWorkMode: "inhouse",
      notes: "Cut → Sew → Direct Handover to Wash → Finish.",
    },
    {
      caseNumber: 6,
      routeName: "Pre-Wash Emb + Wash",
      sequenceMode: "pre_wash",
      printType: "none",
      embType: "3d-puff",
      washType: "stone",
      jobWorkMode: "inhouse",
      notes: "Cut → Sew → Embroidery → Stone Wash → Finish.",
    },
    {
      caseNumber: 7,
      routeName: "Pre-Wash P+E (No Wash)",
      sequenceMode: "pre_wash",
      printType: "digital",
      embType: "flat",
      washType: "none",
      jobWorkMode: "inhouse",
      notes: "Cut → Sew → Print+Emb → Finish.",
    },
    {
      caseNumber: 8,
      routeName: "Full P+E + Wash (Pre-Wash)",
      sequenceMode: "pre_wash",
      printType: "puff",
      embType: "applique",
      washType: "enzyme",
      jobWorkMode: "inhouse",
      notes: "Full 5-stage pre-wash sequence: Cut → Sew → Print+Emb → Wash → Finish.",
    },
    {
      caseNumber: 9,
      routeName: "After Wash Print",
      sequenceMode: "post_wash",
      printType: "screen",
      embType: "none",
      washType: "acid",
      jobWorkMode: "inhouse",
      notes: "Post-Wash Print (prevents cracking): Cut → Sew → Wash → Print → Finish.",
    },
    {
      caseNumber: 10,
      routeName: "After Wash Emb",
      sequenceMode: "post_wash",
      printType: "none",
      embType: "flat",
      washType: "enzyme",
      jobWorkMode: "inhouse",
      notes: "Post-Wash Embroidery (protects metallic/satin thread): Cut → Sew → Wash → Emb → Finish.",
    },
    {
      caseNumber: 11,
      routeName: "After Wash P+E",
      sequenceMode: "post_wash",
      printType: "puff",
      embType: "3d-puff",
      washType: "stone",
      jobWorkMode: "outsource",
      notes: "Heavy wash first, then Print+Emb: Cut → Sew → Wash → Print+Emb → Finish.",
    },
    {
      caseNumber: 12,
      routeName: "After Wash P (No E)",
      sequenceMode: "post_wash",
      printType: "digital",
      embType: "none",
      washType: "rinse",
      jobWorkMode: "inhouse",
      notes: "Post-Wash DTG/Screen Print only (no embroidery).",
    },
    {
      caseNumber: 13,
      routeName: "After Wash E (No P)",
      sequenceMode: "post_wash",
      printType: "none",
      embType: "applique",
      washType: "rinse",
      jobWorkMode: "inhouse",
      notes: "Post-Wash Applique/Embroidery only (no print).",
    },
  ];

  return defs.map((d) => ({
    id: `route-case-${d.caseNumber}`,
    caseNumber: d.caseNumber,
    routeName: d.routeName,
    sequenceMode: d.sequenceMode,
    printType: d.printType,
    embType: d.embType,
    washType: d.washType,
    jobWorkMode: d.jobWorkMode,
    steps: buildStepsForAttributes(d),
    active: true,
    notes: d.notes,
    updatedAt: ts,
  }));
}

export function getDefaultDiagram(presetId: DiagramPresetId): DiagramBlueprint {
  const ts = nowIso();

  if (presetId === "universal-process") {
    return {
      id: "universal-process",
      name: "Core Layer & Universal Process (Job Work Flow)",
      description:
        "TrueERP-inspired Core Layer synced to Pluggable Units, Universal 5-Step Process & Inhouse/Outsource Job Work router.",
      updatedAt: ts,
      updatedBy: "super_admin",
      nodes: [
        {
          id: "A",
          code: "AUTH",
          label: "ERP LOGIN / AUTH",
          category: "auth",
          x: 560,
          y: 30,
          width: 230,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "jwt_session", type: "UUID", key: "PK" },
            { name: "rbac_scope", type: "SUPER_ADMIN" },
          ],
        },
        {
          id: "B",
          code: "ROLE",
          label: "User Role & Unit Select",
          category: "decision",
          x: 560,
          y: 165,
          width: 230,
          shape: "diamond",
          fields: [
            { name: "active_role", type: "ENUM", key: "FK" },
            { name: "unit_scope", type: "MULTI_UNIT" },
          ],
        },
        {
          id: "CL_PO",
          code: "CORE-PO",
          label: "Purchase: Indent → PO → GRN → Bill",
          category: "core",
          x: 40,
          y: 310,
          width: 245,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "indent_no", type: "VARCHAR", key: "PK" },
            { name: "po_grn_link", type: "SYNC", key: "SYNC" },
          ],
        },
        {
          id: "CL_GST",
          code: "CORE-TAX",
          label: "GST / Tax: E-Invoice, E-Way Bill",
          category: "core",
          x: 310,
          y: 310,
          width: 240,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "eway_bill_id", type: "VARCHAR", key: "PK" },
            { name: "invoice_sync", type: "DECIMAL", key: "SYNC" },
          ],
        },
        {
          id: "CL_INV",
          code: "CORE-INV",
          label: "Inventory: Godown Stock & Ledger",
          category: "core",
          x: 40,
          y: 475,
          width: 245,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "godown_id", type: "VARCHAR", key: "PK" },
            { name: "stock_kg_pcs", type: "NUMERIC", key: "SYNC" },
          ],
        },
        {
          id: "CL_SAL",
          code: "CORE-SO",
          label: "Sales: Order → Invoice → Collection",
          category: "core",
          x: 310,
          y: 475,
          width: 240,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "order_no", type: "VARCHAR", key: "PK" },
            { name: "order_status", type: "ENUM", key: "SYNC" },
          ],
        },
        {
          id: "CL_HR",
          code: "CORE-HR",
          label: "HR: Attendance, Duty, Manpower",
          category: "core",
          x: 40,
          y: 635,
          width: 245,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "shift_roster", type: "A/B/C", key: "PK" },
            { name: "manpower_cnt", type: "INT", key: "SYNC" },
          ],
        },
        {
          id: "CL_BOM",
          code: "CORE-BOM",
          label: "Master Data: Item, Supplier, BOM",
          category: "core",
          x: 310,
          y: 635,
          width: 240,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "bom_id", type: "VARCHAR", key: "PK" },
            { name: "route_steps_fk", type: "INT", key: "FK" },
          ],
        },
        {
          id: "CL_ACC",
          code: "CORE-ACC",
          label: "Accounts: Voucher → Ledger → BS",
          category: "core",
          x: 175,
          y: 795,
          width: 260,
          unitRoute: "/erp-suite/core",
          fields: [
            { name: "voucher_id", type: "UUID", key: "PK" },
            { name: "cost_absorption", type: "USD", key: "SYNC" },
          ],
        },
        {
          id: "PU_HUB",
          code: "UNITS",
          label: "PLUGGABLE UNITS (4 CORE PLANTS)",
          category: "unit",
          x: 700,
          y: 310,
          width: 270,
          unitRoute: "/erp-suite",
          fields: [
            { name: "unit_1", type: "TEXTILE", key: "FK" },
            { name: "unit_2", type: "GARMENTS", key: "FK" },
            { name: "unit_3", type: "PRINT & EMB", key: "FK" },
            { name: "unit_4", type: "WASH", key: "FK" },
          ],
        },
        {
          id: "UP_ALL",
          code: "UNIV-PROC",
          label: "UNIVERSAL PROCESS PIPELINE",
          category: "process",
          x: 660,
          y: 525,
          width: 340,
          fields: [
            { name: "step_1", type: "Material In / Issue" },
            { name: "step_2", type: "Production / Process" },
            { name: "step_3", type: "Quality Test: Pre & Post" },
            { name: "step_4", type: "Material Out / Receipt" },
            { name: "step_5", type: "Cost & Report", key: "SYNC" },
          ],
        },
        {
          id: "JW_DEC",
          code: "JOB-WORK",
          label: "Job Work? (Inhouse vs Outsource)",
          category: "decision",
          x: 715,
          y: 735,
          width: 240,
          shape: "diamond",
          fields: [{ name: "routing_mode", type: "INHOUSE | SUBCON" }],
        },
        {
          id: "JW_IN",
          code: "INHOUSE",
          label: "Inhouse Floor Execution",
          category: "garments",
          x: 560,
          y: 880,
          width: 240,
          fields: [
            { name: "flow", type: "Receipt → QC Pre → Process" },
            { name: "exit", type: "QC Post → Delivery" },
          ],
        },
        {
          id: "JW_OUT",
          code: "OUTSOURCE",
          label: "Outsource / Sub-Factory",
          category: "print-emb",
          x: 860,
          y: 880,
          width: 250,
          fields: [
            { name: "flow", type: "Issue → Contractor Process" },
            { name: "exit", type: "Challan Receipt → QC" },
          ],
        },
      ],
      edges: [
        { id: "ue-1", source: "A", target: "B", style: "solid" },
        { id: "ue-2", source: "B", target: "CL_PO", label: "Core Layer", style: "solid" },
        { id: "ue-3", source: "B", target: "PU_HUB", label: "Business Unit", style: "solid" },
        { id: "ue-4", source: "CL_PO", target: "CL_INV", label: "PO & GRN", style: "dashed" },
        { id: "ue-5", source: "CL_GST", target: "CL_SAL", label: "Invoice Data", style: "dashed" },
        { id: "ue-6", source: "PU_HUB", target: "UP_ALL", label: "Active Unit", style: "solid" },
        { id: "ue-7", source: "CL_INV", target: "UP_ALL", label: "Stock Sync", style: "dashed" },
        { id: "ue-8", source: "CL_SAL", target: "UP_ALL", label: "Order Status", style: "dashed" },
        { id: "ue-9", source: "CL_HR", target: "UP_ALL", label: "Manpower", style: "dashed" },
        { id: "ue-10", source: "CL_BOM", target: "UP_ALL", label: "BOM & Process", style: "dashed" },
        { id: "ue-11", source: "UP_ALL", target: "CL_ACC", label: "Costing", style: "dashed" },
        { id: "ue-12", source: "UP_ALL", target: "JW_DEC", style: "solid" },
        { id: "ue-13", source: "JW_DEC", target: "JW_IN", label: "Inhouse", style: "solid" },
        { id: "ue-14", source: "JW_DEC", target: "JW_OUT", label: "Outsource", style: "solid" },
      ],
    };
  }

  if (presetId === "routing-sequence") {
    return {
      id: "routing-sequence",
      name: "Dynamic Routing Engine (Pre-Wash 1–8 vs Post-Wash 9–13)",
      description:
        "DrawDB visual topology for the Dynamic Routing Engine resolving PO overrides, skip rules, and Pre/Post-Wash branches.",
      updatedAt: ts,
      updatedBy: "super_admin",
      nodes: [
        {
          id: "R_BUYER",
          code: "BUYER",
          label: "Buyer & Merch PO Intake",
          category: "auth",
          x: 40,
          y: 70,
          width: 230,
          fields: [
            { name: "po_number", type: "VARCHAR", key: "PK" },
            { name: "print_type", type: "ENUM" },
            { name: "emb_type", type: "ENUM" },
            { name: "wash_type", type: "ENUM" },
          ],
        },
        {
          id: "R_ENGINE",
          code: "DRE-01",
          label: "Dynamic Routing Engine",
          category: "decision",
          x: 340,
          y: 60,
          width: 260,
          fields: [
            { name: "route_steps", type: "TABLE", key: "PK" },
            { name: "step_order", type: "10..50", key: "FK" },
            { name: "skip_rules", type: "AUTO_EVAL", key: "SYNC" },
          ],
        },
        {
          id: "U1",
          code: "TEXTILE",
          label: "Textile (Knit → Dye → Store)",
          category: "textile",
          x: 680,
          y: 70,
          width: 240,
          unitRoute: "/erp-suite/textile",
          fields: [
            { name: "fabric_req", type: "KG", key: "PK" },
            { name: "fabric_issue", type: "ROLL_LOT", key: "SYNC" },
          ],
        },
        {
          id: "G1",
          code: "STEP-10",
          label: "Garments: Cutting (Step 10)",
          category: "garments",
          x: 120,
          y: 300,
          width: 230,
          unitRoute: "/erp-suite/garments",
          fields: [
            { name: "step_order", type: "10", key: "PK" },
            { name: "bundle_qty", type: "PCS" },
          ],
        },
        {
          id: "G2",
          code: "STEP-20",
          label: "Garments: Sewing & QC (Step 20)",
          category: "garments",
          x: 420,
          y: 300,
          width: 240,
          unitRoute: "/erp-suite/garments",
          fields: [
            { name: "step_order", type: "20", key: "PK" },
            { name: "inline_qc", type: "PASS" },
          ],
        },
        {
          id: "P2",
          code: "STEP-30/40",
          label: "Print / Emb Floor",
          category: "print-emb",
          x: 760,
          y: 250,
          width: 230,
          unitRoute: "/erp-suite/print-emb",
          fields: [
            { name: "pre_wash_order", type: "STEP 30" },
            { name: "post_wash_order", type: "STEP 40" },
            { name: "skip_if", type: "none", key: "SYNC" },
          ],
        },
        {
          id: "W2",
          code: "STEP-40/30",
          label: "Wash Batch Process & QC",
          category: "wash",
          x: 760,
          y: 445,
          width: 230,
          unitRoute: "/erp-suite/wash",
          fields: [
            { name: "pre_wash_order", type: "STEP 40" },
            { name: "post_wash_order", type: "STEP 30" },
            { name: "skip_if", type: "wash_type=none", key: "SYNC" },
          ],
        },
        {
          id: "U5",
          code: "STEP-50",
          label: "Finishing & Packing (Step 50)",
          category: "finishing",
          x: 420,
          y: 540,
          width: 240,
          unitRoute: "/erp-suite/garments",
          fields: [
            { name: "step_order", type: "50", key: "PK" },
            { name: "iron_pack_qc", type: "FINAL_QC" },
          ],
        },
        {
          id: "U6",
          code: "EXPORT",
          label: "Logistics & Export Shipment",
          category: "logistics",
          x: 120,
          y: 540,
          width: 230,
          unitRoute: "/erp-suite/logistics",
          fields: [
            { name: "shipment_docs", type: "LC / BL", key: "PK" },
            { name: "finished_goods", type: "FCL_CTN" },
          ],
        },
      ],
      edges: [
        { id: "re-1", source: "R_BUYER", target: "R_ENGINE", label: "Resolve Route", style: "solid" },
        { id: "re-2", source: "R_ENGINE", target: "U1", label: "Fabric Req", style: "solid" },
        { id: "re-3", source: "U1", target: "G1", label: "Fabric Issue", style: "solid" },
        { id: "re-4", source: "G1", target: "G2", label: "Cut → Sew", style: "solid" },
        { id: "re-5", source: "G2", target: "P2", label: "Pre-Wash Print/Emb", style: "solid" },
        { id: "re-6", source: "P2", target: "W2", label: "Handover (Seq 1–8)", style: "solid" },
        { id: "re-7", source: "G2", target: "W2", label: "Post-Wash / Wash Only", style: "dashed" },
        { id: "re-8", source: "W2", target: "P2", label: "After Wash P/E (Seq 9–13)", style: "dashed" },
        { id: "re-9", source: "W2", target: "U5", label: "Washed → Finish", style: "solid" },
        { id: "re-10", source: "P2", target: "U5", label: "Print → Finish", style: "dashed" },
        { id: "re-11", source: "G2", target: "U5", label: "Direct (Case 1 Solid)", style: "dashed" },
        { id: "re-12", source: "U5", target: "U6", label: "Finished Goods", style: "solid" },
      ],
    };
  }

  // DEFAULT: "master-erp" — Exact Mermaid flowchart provided by the user!
  return {
    id: "master-erp",
    name: "Master ERP Flowchart (Core + 6 Business Units + Syncs)",
    description:
      "Complete DrawDB interactive map of Auth, Core/Shared Modules (C1–C9), Textile (T1–T5), Garments (G1–G4), Print & Emb (P1–P4), Wash (W1–W4), Finishing & Logistics.",
    updatedAt: ts,
    updatedBy: "super_admin",
    nodes: [
      // Level 0 & 1: Auth & Selector
      {
        id: "A",
        code: "A",
        label: "ERP LOGIN / AUTH",
        category: "auth",
        x: 680,
        y: 25,
        width: 220,
        unitRoute: "/admin",
        fields: [
          { name: "user_id", type: "UUID", key: "PK" },
          { name: "jwt_rbac", type: "TOKEN" },
        ],
      },
      {
        id: "B",
        code: "B",
        label: "User Role & Unit Select",
        category: "decision",
        x: 675,
        y: 145,
        width: 230,
        shape: "diamond",
        fields: [{ name: "role_unit_map", type: "RBAC_GATE", key: "FK" }],
      },

      // Level 2: Core & Business Unit Roots
      {
        id: "C",
        code: "C",
        label: "CORE / SHARED MODULES",
        category: "core",
        x: 240,
        y: 270,
        width: 235,
        unitRoute: "/erp-suite/core",
        fields: [
          { name: "domain", type: "/erp-root/core", key: "PK" },
          { name: "modules", type: "C1..C9" },
        ],
      },
      {
        id: "D",
        code: "D",
        label: "BUSINESS UNIT SELECT",
        category: "unit",
        x: 1090,
        y: 270,
        width: 235,
        unitRoute: "/erp-suite",
        fields: [
          { name: "domain", type: "/erp-root/units", key: "PK" },
          { name: "units", type: "U1..U6" },
        ],
      },

      // CORE MODULES (C1–C9)
      {
        id: "C1",
        code: "C1",
        label: "User & Role Management",
        category: "core",
        x: 20,
        y: 410,
        width: 195,
        unitRoute: "/erp-suite/core",
        fields: [{ name: "rbac_roles", type: "TABLE", key: "PK" }],
      },
      {
        id: "C2",
        code: "C2",
        label: "Company & Branch Setup",
        category: "core",
        x: 230,
        y: 410,
        width: 195,
        unitRoute: "/erp-suite/core",
        fields: [{ name: "branch_id", type: "VARCHAR", key: "PK" }],
      },
      {
        id: "C4",
        code: "C4",
        label: "HR & Payroll",
        category: "core",
        x: 440,
        y: 410,
        width: 185,
        unitRoute: "/erp-suite/core",
        fields: [{ name: "payroll_run", type: "USD", key: "PK" }],
      },
      {
        id: "C7",
        code: "C7",
        label: "Purchase & Procurement",
        category: "core",
        x: 20,
        y: 525,
        width: 195,
        unitRoute: "/erp-suite/core",
        fields: [{ name: "po_number", type: "VARCHAR", key: "PK" }],
      },
      {
        id: "C3",
        code: "C3",
        label: "Master Data: Item/Supplier/Customer",
        category: "core",
        x: 20,
        y: 650,
        width: 220,
        unitRoute: "/erp-suite/core",
        fields: [
          { name: "sku_id", type: "VARCHAR", key: "PK" },
          { name: "supplier_fk", type: "UUID", key: "FK" },
        ],
      },
      {
        id: "C6",
        code: "C6",
        label: "Inventory - Central",
        category: "core",
        x: 265,
        y: 525,
        width: 195,
        unitRoute: "/erp-suite/core",
        fields: [
          { name: "ledger_id", type: "UUID", key: "PK" },
          { name: "stock_sync", type: "REALTIME", key: "SYNC" },
        ],
      },
      {
        id: "C8",
        code: "C8",
        label: "Sales & Order Management",
        category: "core",
        x: 475,
        y: 525,
        width: 205,
        unitRoute: "/erp-suite/core",
        fields: [{ name: "sales_order", type: "SO_NO", key: "PK" }],
      },
      {
        id: "C5",
        code: "C5",
        label: "Accounts & Finance",
        category: "core",
        x: 265,
        y: 650,
        width: 195,
        unitRoute: "/erp-suite/core",
        fields: [
          { name: "gl_account", type: "USD", key: "PK" },
          { name: "cost_sync", type: "RATE", key: "SYNC" },
        ],
      },
      {
        id: "CORE_COST",
        code: "COST",
        label: "Costing Engine",
        category: "garments",
        x: 265,
        y: 785,
        width: 195,
        unitRoute: "/erp-suite/garments",
        fields: [{ name: "fob_cm_rate", type: "USD/PC", key: "SYNC" }],
      },
      {
        id: "C9",
        code: "C9",
        label: "Notification & Audit Log",
        category: "core",
        x: 475,
        y: 650,
        width: 205,
        unitRoute: "/erp-suite/shared",
        fields: [{ name: "audit_event", type: "LOG", key: "PK" }],
      },

      // UNITS (U1..U6)
      {
        id: "U1",
        code: "U1",
        label: "TEXTILE UNIT",
        category: "textile",
        x: 740,
        y: 410,
        width: 195,
        unitRoute: "/erp-suite/textile",
        fields: [{ name: "sub_modules", type: "T1..T5", key: "PK" }],
      },
      {
        id: "U2",
        code: "U2",
        label: "GARMENTS UNIT",
        category: "garments",
        x: 970,
        y: 410,
        width: 195,
        unitRoute: "/erp-suite/garments",
        fields: [{ name: "sub_modules", type: "G1..G4", key: "PK" }],
      },
      {
        id: "U3",
        code: "U3",
        label: "PRINT & EMB UNIT",
        category: "print-emb",
        x: 1200,
        y: 410,
        width: 195,
        unitRoute: "/erp-suite/print-emb",
        fields: [{ name: "sub_modules", type: "P1..P4", key: "PK" }],
      },
      {
        id: "U4",
        code: "U4",
        label: "WASH UNIT",
        category: "wash",
        x: 1430,
        y: 410,
        width: 195,
        unitRoute: "/erp-suite/wash",
        fields: [{ name: "sub_modules", type: "W1..W4", key: "PK" }],
      },

      // TEXTILE SUB (T1..T5)
      {
        id: "T1",
        code: "T1",
        label: "Yarn Store",
        category: "textile",
        x: 740,
        y: 530,
        width: 185,
        unitRoute: "/erp-suite/textile",
        fields: [{ name: "yarn_lot_kg", type: "KG", key: "SYNC" }],
      },
      {
        id: "T2",
        code: "T2",
        label: "Knitting / Weaving",
        category: "textile",
        x: 740,
        y: 625,
        width: 185,
        unitRoute: "/erp-suite/textile",
        fields: [{ name: "greige_gsm", type: "KG" }],
      },
      {
        id: "T3",
        code: "T3",
        label: "Dyeing",
        category: "textile",
        x: 740,
        y: 720,
        width: 185,
        unitRoute: "/erp-suite/textile",
        fields: [{ name: "dye_batch", type: "DELTA_E" }],
      },
      {
        id: "T4",
        code: "T4",
        label: "Fabric Inspection",
        category: "textile",
        x: 740,
        y: 815,
        width: 185,
        unitRoute: "/erp-suite/textile",
        fields: [{ name: "four_point_qc", type: "PASS" }],
      },
      {
        id: "T5",
        code: "T5",
        label: "Fabric Store",
        category: "textile",
        x: 740,
        y: 910,
        width: 185,
        unitRoute: "/erp-suite/textile",
        fields: [{ name: "fabric_issue", type: "KG", key: "SYNC" }],
      },

      // GARMENTS SUB (G1..G4)
      {
        id: "G1",
        code: "G1",
        label: "Cutting Section",
        category: "garments",
        x: 970,
        y: 530,
        width: 195,
        unitRoute: "/erp-suite/garments",
        fields: [{ name: "marker_lay", type: "PCS", key: "FK" }],
      },
      {
        id: "G2",
        code: "G2",
        label: "Sewing / Production Line",
        category: "garments",
        x: 970,
        y: 645,
        width: 195,
        unitRoute: "/erp-suite/garments",
        fields: [{ name: "semi_finished", type: "PCS" }],
      },
      {
        id: "G3",
        code: "G3",
        label: "Inline & Endline QC",
        category: "garments",
        x: 970,
        y: 765,
        width: 195,
        unitRoute: "/erp-suite/garments",
        fields: [{ name: "dhu_aql_pass", type: "PASS" }],
      },
      {
        id: "G4",
        code: "G4",
        label: "Finishing Section",
        category: "garments",
        x: 970,
        y: 885,
        width: 195,
        unitRoute: "/erp-suite/garments",
        fields: [{ name: "stock_sync", type: "PCS", key: "SYNC" }],
      },

      // PRINT & EMB SUB (P1..P4)
      {
        id: "P1",
        code: "P1",
        label: "Print Design & Cad",
        category: "print-emb",
        x: 1200,
        y: 530,
        width: 195,
        unitRoute: "/erp-suite/print-emb",
        fields: [{ name: "screen_cad", type: "ARTWORK" }],
      },
      {
        id: "P2",
        code: "P2",
        label: "Screen / Digital Print",
        category: "print-emb",
        x: 1200,
        y: 645,
        width: 195,
        unitRoute: "/erp-suite/print-emb",
        fields: [{ name: "printed_body", type: "PCS" }],
      },
      {
        id: "P3",
        code: "P3",
        label: "Embroidery Machine",
        category: "print-emb",
        x: 1200,
        y: 765,
        width: 195,
        unitRoute: "/erp-suite/print-emb",
        fields: [{ name: "stitch_count", type: "INT" }],
      },
      {
        id: "P4",
        code: "P4",
        label: "QC & Rejection",
        category: "print-emb",
        x: 1200,
        y: 885,
        width: 195,
        unitRoute: "/erp-suite/print-emb",
        fields: [{ name: "fastness_qc", type: "PCT" }],
      },

      // WASH SUB (W1..W4)
      {
        id: "W1",
        code: "W1",
        label: "Wash Recipe",
        category: "wash",
        x: 1430,
        y: 530,
        width: 195,
        unitRoute: "/erp-suite/wash",
        fields: [{ name: "formula_id", type: "RECIPE" }],
      },
      {
        id: "W2",
        code: "W2",
        label: "Wash Batch Process",
        category: "wash",
        x: 1430,
        y: 645,
        width: 195,
        unitRoute: "/erp-suite/wash",
        fields: [{ name: "washed_batch", type: "PCS" }],
      },
      {
        id: "W3",
        code: "W3",
        label: "Chemical Store",
        category: "wash",
        x: 1430,
        y: 765,
        width: 195,
        unitRoute: "/erp-suite/wash",
        fields: [{ name: "zdhc_stock", type: "KG" }],
      },
      {
        id: "W4",
        code: "W4",
        label: "Wash QC",
        category: "wash",
        x: 1430,
        y: 885,
        width: 195,
        unitRoute: "/erp-suite/wash",
        fields: [{ name: "shade_rej_pct", type: "PCT" }],
      },

      // U5 & U6: FINISHING & PACKING -> LOGISTICS & EXPORT
      {
        id: "U5",
        code: "U5",
        label: "FINISHING & PACKING",
        category: "finishing",
        x: 1185,
        y: 1040,
        width: 225,
        unitRoute: "/erp-suite/garments",
        fields: [
          { name: "carton_pack", type: "CTN", key: "PK" },
          { name: "stock_sync", type: "PCS", key: "SYNC" },
        ],
      },
      {
        id: "U6",
        code: "U6",
        label: "LOGISTICS & EXPORT",
        category: "logistics",
        x: 1455,
        y: 1040,
        width: 215,
        unitRoute: "/erp-suite/logistics",
        fields: [
          { name: "lc_bl_no", type: "VARCHAR", key: "PK" },
          { name: "fcl_vessel", type: "EXPORT" },
        ],
      },
    ],
    edges: [
      { id: "e-ab", source: "A", target: "B", style: "solid" },
      { id: "e-bc", source: "B", target: "C", style: "solid" },
      { id: "e-bd", source: "B", target: "D", style: "solid" },

      // Core tree
      { id: "e-c1", source: "C", target: "C1", style: "solid" },
      { id: "e-c2", source: "C", target: "C2", style: "solid" },
      { id: "e-c3", source: "C", target: "C3", style: "solid" },
      { id: "e-c4", source: "C", target: "C4", style: "solid" },
      { id: "e-c5", source: "C", target: "C5", style: "solid" },
      { id: "e-c6", source: "C", target: "C6", style: "solid" },
      { id: "e-c7", source: "C", target: "C7", style: "solid" },
      { id: "e-c8", source: "C", target: "C8", style: "solid" },
      { id: "e-c9", source: "C", target: "C9", style: "solid" },

      // Units tree
      { id: "e-u1", source: "D", target: "U1", style: "solid" },
      { id: "e-u2", source: "D", target: "U2", style: "solid" },
      { id: "e-u3", source: "D", target: "U3", style: "solid" },
      { id: "e-u4", source: "D", target: "U4", style: "solid" },
      { id: "e-u5", source: "D", target: "U5", style: "solid" },
      { id: "e-u6", source: "D", target: "U6", style: "solid" },

      // Sub units
      { id: "e-t1", source: "U1", target: "T1", style: "solid" },
      { id: "e-t2", source: "U1", target: "T2", style: "solid" },
      { id: "e-t3", source: "U1", target: "T3", style: "solid" },
      { id: "e-t4", source: "U1", target: "T4", style: "solid" },
      { id: "e-t5", source: "U1", target: "T5", style: "solid" },

      { id: "e-g1", source: "U2", target: "G1", style: "solid" },
      { id: "e-g2", source: "U2", target: "G2", style: "solid" },
      { id: "e-g3", source: "U2", target: "G3", style: "solid" },
      { id: "e-g4", source: "U2", target: "G4", style: "solid" },

      { id: "e-p1", source: "U3", target: "P1", style: "solid" },
      { id: "e-p2", source: "U3", target: "P2", style: "solid" },
      { id: "e-p3", source: "U3", target: "P3", style: "solid" },
      { id: "e-p4", source: "U3", target: "P4", style: "solid" },

      { id: "e-w1", source: "U4", target: "W1", style: "solid" },
      { id: "e-w2", source: "U4", target: "W2", style: "solid" },
      { id: "e-w3", source: "U4", target: "W3", style: "solid" },
      { id: "e-w4", source: "U4", target: "W4", style: "solid" },

      // FLOW BETWEEN UNITS (exact Mermaid arrows)
      { id: "f-fab", source: "T5", target: "G1", label: "Fabric Issue", style: "solid" },
      { id: "f-sf", source: "G2", target: "P2", label: "Semi-Finished", style: "solid" },
      { id: "f-pb", source: "P2", target: "W2", label: "Printed Body", style: "solid" },
      { id: "f-pass", source: "G3", target: "U5", label: "Pass", style: "solid" },
      { id: "f-wash", source: "W2", target: "U5", label: "Washed", style: "solid" },
      { id: "f-fg", source: "U5", target: "U6", label: "Finished Goods", style: "solid" },

      // CORE SYNC (exact dashed Mermaid arrows)
      { id: "s-t1", source: "C6", target: "T1", label: "Stock Sync", style: "dashed" },
      { id: "s-t5", source: "C6", target: "T5", label: "Stock Sync", style: "dashed" },
      { id: "s-g4", source: "C6", target: "G4", label: "Stock Sync", style: "dashed" },
      { id: "s-u5", source: "C6", target: "U5", label: "Stock Sync", style: "dashed" },
      { id: "s-cost", source: "C5", target: "CORE_COST", label: "Cost Sync", style: "dashed" },
      { id: "s-po", source: "C7", target: "C3", label: "PO", style: "dashed" },
    ],
  };
}

export async function ensureDynamicRoutingSeeded(db: any): Promise<void> {
  const existingDiagrams = await db.getDocs(DIAGRAMS_COL).catch(() => []);
  const presets: DiagramPresetId[] = ["master-erp", "universal-process", "routing-sequence"];
  for (const preset of presets) {
    if (!existingDiagrams.some((d: any) => d.id === preset)) {
      await db.setDoc(DIAGRAMS_COL, preset, getDefaultDiagram(preset));
    }
  }

  const existingCases = await db.getDocs(CASES_COL).catch(() => []);
  if (!existingCases || existingCases.length === 0) {
    for (const c of getDefaultRouteCases()) {
      await db.setDoc(CASES_COL, c.id, c);
    }
  }
}

export async function getDynamicRoutingState(db: any): Promise<DynamicRoutingState> {
  await ensureDynamicRoutingSeeded(db);
  const [diagList, casesList] = await Promise.all([
    db.getDocs(DIAGRAMS_COL).catch(() => []),
    db.getDocs(CASES_COL).catch(() => []),
  ]);

  const diagrams: Record<DiagramPresetId, DiagramBlueprint> = {
    "master-erp": diagList.find((d: any) => d.id === "master-erp") || getDefaultDiagram("master-erp"),
    "universal-process":
      diagList.find((d: any) => d.id === "universal-process") || getDefaultDiagram("universal-process"),
    "routing-sequence":
      diagList.find((d: any) => d.id === "routing-sequence") || getDefaultDiagram("routing-sequence"),
  };

  const routeCases: DynamicRouteCase[] = [...casesList].sort(
    (a: DynamicRouteCase, b: DynamicRouteCase) => (a.caseNumber || 0) - (b.caseNumber || 0)
  );

  return {
    diagrams,
    routeCases,
    lastUpdated: nowIso(),
  };
}

export async function saveDiagramBlueprint(
  db: any,
  presetId: DiagramPresetId,
  payload: Partial<DiagramBlueprint>,
  actor: string
): Promise<DiagramBlueprint> {
  await ensureDynamicRoutingSeeded(db);
  const base = getDefaultDiagram(presetId);
  const blueprint: DiagramBlueprint = {
    id: presetId,
    name: String(payload.name || base.name),
    description: String(payload.description || base.description),
    nodes: Array.isArray(payload.nodes) ? payload.nodes : base.nodes,
    edges: Array.isArray(payload.edges) ? payload.edges : base.edges,
    updatedAt: nowIso(),
    updatedBy: actor,
  };
  await db.setDoc(DIAGRAMS_COL, presetId, blueprint);
  return blueprint;
}

export async function resetDiagramBlueprint(
  db: any,
  presetId: DiagramPresetId,
  actor: string
): Promise<DiagramBlueprint> {
  const fresh = { ...getDefaultDiagram(presetId), updatedAt: nowIso(), updatedBy: actor };
  await db.setDoc(DIAGRAMS_COL, presetId, fresh);
  return fresh;
}

export async function upsertRouteCase(
  db: any,
  payload: Partial<DynamicRouteCase>
): Promise<DynamicRouteCase> {
  await ensureDynamicRoutingSeeded(db);
  const all: DynamicRouteCase[] = await db.getDocs(CASES_COL).catch(() => []);
  const maxNum = all.reduce((m, c) => Math.max(m, Number(c.caseNumber) || 0), 0);
  const caseNumber = Number(payload.caseNumber) || maxNum + 1;
  const id = payload.id ? String(payload.id) : `route-case-${caseNumber}-${Date.now().toString(36).slice(-3)}`;

  const sequenceMode: SequenceMode = payload.sequenceMode === "post_wash" ? "post_wash" : "pre_wash";
  const printType: PrintType = payload.printType || "none";
  const embType: EmbType = payload.embType || "none";
  const washType: WashType = payload.washType || "none";
  const jobWorkMode: JobWorkMode = payload.jobWorkMode === "outsource" ? "outsource" : "inhouse";

  const steps =
    Array.isArray(payload.steps) && payload.steps.length > 0
      ? payload.steps
      : buildStepsForAttributes({ sequenceMode, printType, embType, washType });

  const item: DynamicRouteCase = {
    id,
    caseNumber,
    routeName: String(payload.routeName || `Custom Route #${caseNumber}`).trim(),
    sequenceMode,
    printType,
    embType,
    washType,
    jobWorkMode,
    steps,
    active: payload.active !== false,
    notes: payload.notes ? String(payload.notes).trim() : "",
    updatedAt: nowIso(),
  };

  await db.setDoc(CASES_COL, id, item);
  return item;
}

export async function deleteRouteCase(db: any, id: string): Promise<void> {
  await db.deleteDoc(CASES_COL, id);
}

export function resolveDynamicRoute(
  cases: DynamicRouteCase[],
  input: {
    sequenceMode: SequenceMode;
    printType: PrintType;
    embType: EmbType;
    washType: WashType;
    jobWorkMode: JobWorkMode;
    poRef?: string;
  }
): RouteResolutionResult {
  const steps = buildStepsForAttributes(input);
  const activeSteps = steps.filter((s) => !s.skipped);
  const skippedSteps = steps.filter((s) => s.skipped);

  const hasPrint = input.printType !== "none";
  const hasEmb = input.embType !== "none";
  const hasWash = input.washType !== "none";

  const matched = cases.find(
    (c) =>
      c.sequenceMode === input.sequenceMode &&
      (c.printType !== "none") === hasPrint &&
      (c.embType !== "none") === hasEmb &&
      (c.washType !== "none") === hasWash
  );

  const highlightedNodeIds = new Set<string>(["A", "B", "D", "R_BUYER", "R_ENGINE", "U1", "T5", "U2", "G1", "G2", "G3", "U5", "U6"]);
  for (const s of activeSteps) {
    for (const nid of s.diagramNodeIds) highlightedNodeIds.add(nid);
  }
  if (input.jobWorkMode === "inhouse") highlightedNodeIds.add("JW_IN");
  else highlightedNodeIds.add("JW_OUT");
  highlightedNodeIds.add("PU_HUB");
  highlightedNodeIds.add("UP_ALL");
  highlightedNodeIds.add("JW_DEC");

  const highlightedEdgeIds: string[] = [
    "e-ab",
    "e-bd",
    "f-fab",
    "f-fg",
    "re-1",
    "re-2",
    "re-3",
    "re-4",
    "re-12",
    "ue-1",
    "ue-3",
    "ue-6",
    "ue-12",
    input.jobWorkMode === "inhouse" ? "ue-13" : "ue-14",
  ];

  const hasPE = hasPrint || hasEmb;
  if (!hasPE && !hasWash) {
    highlightedEdgeIds.push("f-pass", "re-11");
  } else if (input.sequenceMode === "pre_wash") {
    if (hasPE && hasWash) highlightedEdgeIds.push("f-sf", "f-pb", "f-wash", "re-5", "re-6", "re-9");
    else if (hasPE) highlightedEdgeIds.push("f-sf", "f-pass", "re-5", "re-10");
    else if (hasWash) highlightedEdgeIds.push("f-wash", "re-7", "re-9");
  } else {
    if (hasWash && hasPE) highlightedEdgeIds.push("re-7", "re-8", "re-10", "f-wash", "f-sf");
    else if (hasWash) highlightedEdgeIds.push("re-7", "re-9", "f-wash");
    else if (hasPE) highlightedEdgeIds.push("re-5", "re-10", "f-sf");
  }

  const routeName = matched?.routeName || `Dynamic ${input.sequenceMode === "post_wash" ? "Post-Wash" : "Pre-Wash"} Route`;
  const poLabel = input.poRef ? ` -- PO Override: ${input.poRef}` : "";
  const sqlLines = [
    `-- route_steps resolved by Dynamic Routing Engine${poLabel}`,
    `-- Attributes: print_type='${input.printType}', emb_type='${input.embType}', wash_type='${input.washType}', mode='${input.sequenceMode}', job_work='${input.jobWorkMode}'`,
    ...activeSteps.map(
      (s) =>
        `INSERT INTO route_steps (route_name, step_order, stage_key, stage_label, job_work) VALUES ('${routeName.replace(/'/g, "''")}', ${s.stepOrder}, '${s.stageKey}', '${s.label}', '${input.jobWorkMode}');`
    ),
  ];

  return {
    matchedCaseNumber: matched?.caseNumber ?? null,
    routeName,
    sequenceMode: input.sequenceMode,
    jobWorkMode: input.jobWorkMode,
    activeSteps,
    skippedSteps,
    highlightedNodeIds: Array.from(highlightedNodeIds),
    highlightedEdgeIds,
    sqlPreview: sqlLines.join("\n"),
  };
}
