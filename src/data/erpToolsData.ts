export interface AqlLotRow {
  min: number;
  max: number;
  label: string;
  level1: string;
  level2: string;
  level3: string;
}

export const AQL_LOT_RANGES: AqlLotRow[] = [
  { min: 2, max: 8, label: "2 to 8", level1: "A", level2: "A", level3: "B" },
  { min: 9, max: 15, label: "9 to 15", level1: "A", level2: "B", level3: "C" },
  { min: 16, max: 25, label: "16 to 25", level1: "B", level2: "C", level3: "D" },
  { min: 26, max: 50, label: "26 to 50", level1: "C", level2: "D", level3: "E" },
  { min: 51, max: 90, label: "51 to 90", level1: "C", level2: "E", level3: "F" },
  { min: 91, max: 150, label: "91 to 150", level1: "D", level2: "F", level3: "G" },
  { min: 151, max: 280, label: "151 to 280", level1: "E", level2: "G", level3: "H" },
  { min: 281, max: 500, label: "281 to 500", level1: "F", level2: "H", level3: "J" },
  { min: 501, max: 1200, label: "501 to 1,200", level1: "G", level2: "J", level3: "K" },
  { min: 1201, max: 3200, label: "1,201 to 3,200", level1: "H", level2: "K", level3: "L" },
  { min: 3201, max: 10000, label: "3,201 to 10,000", level1: "J", level2: "L", level3: "M" },
  { min: 10001, max: 35000, label: "10,001 to 35,000", level1: "K", level2: "M", level3: "N" },
  { min: 35001, max: 150000, label: "35,001 to 150,000", level1: "L", level2: "N", level3: "P" },
  { min: 150001, max: 500000, label: "150,001 to 500,000", level1: "M", level2: "P", level3: "Q" },
  { min: 500001, max: 99999999, label: "500,001 and over", level1: "N", level2: "Q", level3: "R" },
];

export type AqlLevelKey = "0.65" | "1.0" | "1.5" | "2.5" | "4.0" | "6.5";

export const AQL_SAMPLE_SIZES: Record<string, number> = {
  A: 2,
  B: 3,
  C: 5,
  D: 8,
  E: 13,
  F: 20,
  G: 32,
  H: 50,
  J: 80,
  K: 125,
  L: 200,
  M: 315,
  N: 500,
  P: 800,
  Q: 1250,
  R: 2000,
};

// ISO 2859-1 Single Sampling Plan for Normal Inspection (Ac = Max Accept, Re = Ac + 1)
export const AQL_ACCEPT_LIMITS: Record<string, Record<AqlLevelKey, number>> = {
  A: { "0.65": 0, "1.0": 0, "1.5": 0, "2.5": 0, "4.0": 0, "6.5": 0 },
  B: { "0.65": 0, "1.0": 0, "1.5": 0, "2.5": 0, "4.0": 0, "6.5": 0 },
  C: { "0.65": 0, "1.0": 0, "1.5": 0, "2.5": 0, "4.0": 0, "6.5": 1 },
  D: { "0.65": 0, "1.0": 0, "1.5": 0, "2.5": 0, "4.0": 1, "6.5": 1 },
  E: { "0.65": 0, "1.0": 0, "1.5": 0, "2.5": 1, "4.0": 1, "6.5": 2 },
  F: { "0.65": 0, "1.0": 0, "1.5": 1, "2.5": 1, "4.0": 2, "6.5": 3 },
  G: { "0.65": 0, "1.0": 1, "1.5": 1, "2.5": 2, "4.0": 3, "6.5": 5 },
  H: { "0.65": 1, "1.0": 1, "1.5": 2, "2.5": 3, "4.0": 5, "6.5": 7 },
  J: { "0.65": 1, "1.0": 2, "1.5": 3, "2.5": 5, "4.0": 7, "6.5": 10 },
  K: { "0.65": 2, "1.0": 3, "1.5": 5, "2.5": 7, "4.0": 10, "6.5": 14 },
  L: { "0.65": 3, "1.0": 5, "1.5": 7, "2.5": 10, "4.0": 14, "6.5": 21 },
  M: { "0.65": 5, "1.0": 7, "1.5": 10, "2.5": 14, "4.0": 21, "6.5": 21 },
  N: { "0.65": 7, "1.0": 10, "1.5": 14, "2.5": 21, "4.0": 21, "6.5": 21 },
  P: { "0.65": 10, "1.0": 14, "1.5": 21, "2.5": 21, "4.0": 21, "6.5": 21 },
  Q: { "0.65": 14, "1.0": 21, "1.5": 21, "2.5": 21, "4.0": 21, "6.5": 21 },
  R: { "0.65": 21, "1.0": 21, "1.5": 21, "2.5": 21, "4.0": 21, "6.5": 21 },
};

export interface CountryRoiProfile {
  code: string;
  name: string;
  currency: string;
  minPieceRate: number;
  maxPieceRate: number;
  defaultPieceRate: number;
  usdRate: number;
  workingDaysPerMonth: number;
}

export const COUNTRY_ROI_PROFILES: CountryRoiProfile[] = [
  {
    code: "BD",
    name: "Bangladesh",
    currency: "৳",
    minPieceRate: 15,
    maxPieceRate: 350,
    defaultPieceRate: 155,
    usdRate: 120,
    workingDaysPerMonth: 26,
  },
  {
    code: "IN",
    name: "India",
    currency: "₹",
    minPieceRate: 20,
    maxPieceRate: 300,
    defaultPieceRate: 115,
    usdRate: 84,
    workingDaysPerMonth: 26,
  },
  {
    code: "VN",
    name: "Vietnam",
    currency: "₫",
    minPieceRate: 8000,
    maxPieceRate: 90000,
    defaultPieceRate: 38000,
    usdRate: 25400,
    workingDaysPerMonth: 26,
  },
  {
    code: "PK",
    name: "Pakistan",
    currency: "Rs",
    minPieceRate: 35,
    maxPieceRate: 700,
    defaultPieceRate: 290,
    usdRate: 278,
    workingDaysPerMonth: 26,
  },
  {
    code: "KH",
    name: "Cambodia",
    currency: "$",
    minPieceRate: 0.25,
    maxPieceRate: 4.5,
    defaultPieceRate: 1.45,
    usdRate: 1,
    workingDaysPerMonth: 26,
  },
  {
    code: "ID",
    name: "Indonesia",
    currency: "Rp",
    minPieceRate: 4000,
    maxPieceRate: 60000,
    defaultPieceRate: 22000,
    usdRate: 15800,
    workingDaysPerMonth: 26,
  },
  {
    code: "TR",
    name: "Turkey",
    currency: "₺",
    minPieceRate: 15,
    maxPieceRate: 220,
    defaultPieceRate: 75,
    usdRate: 34,
    workingDaysPerMonth: 26,
  },
  {
    code: "US",
    name: "Global (USD)",
    currency: "$",
    minPieceRate: 0.2,
    maxPieceRate: 6.0,
    defaultPieceRate: 1.35,
    usdRate: 1,
    workingDaysPerMonth: 26,
  },
];

export interface ComparisonRow {
  capability: string;
  excel: string;
  genericErp: string;
  washErp: string;
  excelSupported: boolean;
  genericPartial?: boolean;
  genericSupported: boolean;
}

export const ERP_COMPARISON_MATRIX: ComparisonRow[] = [
  {
    capability: "QR bundle tracking",
    excel: "No",
    genericErp: "No",
    washErp: "Built-in",
    excelSupported: false,
    genericSupported: false,
  },
  {
    capability: "Piece-rate automation",
    excel: "No",
    genericErp: "No",
    washErp: "Built-in",
    excelSupported: false,
    genericSupported: false,
  },
  {
    capability: "Live WIP dashboard",
    excel: "No",
    genericErp: "Partial",
    washErp: "Built-in",
    excelSupported: false,
    genericPartial: true,
    genericSupported: false,
  },
  {
    capability: "IoT hardware integration",
    excel: "No",
    genericErp: "No",
    washErp: "Built-in",
    excelSupported: false,
    genericSupported: false,
  },
  {
    capability: "Go-live time",
    excel: "Instant",
    genericErp: "3–6 months",
    washErp: "Ready Now",
    excelSupported: true,
    genericSupported: false,
  },
  {
    capability: "Monthly cost",
    excel: '"Free" (hides $3–8k/mo loss)',
    genericErp: "$800–$5,000",
    washErp: "Self-Hosted Free",
    excelSupported: false,
    genericSupported: false,
  },
];

export interface BangladeshClusterStat {
  cluster: string;
  specialty: string;
  typicalLines: string;
  avgLineEff: string;
  avgDhu: string;
  washCapacity: string;
}

export const BANGLADESH_RMG_CLUSTERS: BangladeshClusterStat[] = [
  {
    cluster: "Gazipur & Tongi",
    specialty: "Knitwear, Fleece, Heavy Denim & Industrial Wet Wash",
    typicalLines: "18–60 lines / factory",
    avgLineEff: "58% – 68%",
    avgDhu: "2.4% – 4.2%",
    washCapacity: "25,000 – 80,000 pcs/day",
  },
  {
    cluster: "Ashulia, Savar & DEPZ",
    specialty: "Woven Tops/Bottoms, Outerwear & Sustainable Ozone/Laser Wash",
    typicalLines: "20–55 lines / factory",
    avgLineEff: "60% – 72%",
    avgDhu: "1.8% – 3.5%",
    washCapacity: "30,000 – 95,000 pcs/day",
  },
  {
    cluster: "Narayanganj & Fatullah",
    specialty: "Circular Knit T-Shirts, Polo, Yarn-Dyed & Garment Dyeing",
    typicalLines: "12–40 lines / factory",
    avgLineEff: "55% – 65%",
    avgDhu: "2.8% – 4.8%",
    washCapacity: "15,000 – 45,000 pcs/day",
  },
  {
    cluster: "Chattogram & CEPZ",
    specialty: "Woven Trousers, Denim, Workwear & Direct Port Export",
    typicalLines: "24–70 lines / factory",
    avgLineEff: "62% – 74%",
    avgDhu: "1.6% – 3.1%",
    washCapacity: "35,000 – 110,000 pcs/day",
  },
];

export const BANGLADESH_WAGE_GRADES = [
  { grade: "Grade 1 (Senior Master / Pattern / Wash Tech)", basicBdt: 9300, grossBdt: 15000, otHourlyBdt: 89.42 },
  { grade: "Grade 2 (Senior Sewing / Machine Operator)", basicBdt: 8550, grossBdt: 14200, otHourlyBdt: 82.21 },
  { grade: "Grade 3 (General Operator / Quality Inspector)", basicBdt: 7850, grossBdt: 13550, otHourlyBdt: 75.48 },
  { grade: "Grade 4 (Junior Operator / Hydro / Dryer)", basicBdt: 7200, grossBdt: 13025, otHourlyBdt: 69.23 },
  { grade: "Grade 5 (Helper / Bundle Runner / Loader)", basicBdt: 6700, grossBdt: 12500, otHourlyBdt: 64.42 },
];

export const FREE_ERP_COMPARISON_LIST = [
  {
    name: "ERP SYSTEM (Built-in Suite)",
    stack: "React + Node + SQLite / Cloud / Oracle FreeSQL",
    license: "Self-Hosted Internal",
    bestFor: "Garment washing, cutting-to-wash WIP, buyer TOD, rejection & shift tracking",
    qrBundle: "Yes",
    cost: "0 / month (Self-Hosted)",
  },
  {
    name: "Odoo Community (v18)",
    stack: "Python + PostgreSQL",
    license: "LGPL-3 Open Source",
    bestFor: "General MRP, BOM, purchasing, inventory & accounting",
    qrBundle: "Via custom module",
    cost: "0 / month (CE Self-Hosted)",
  },
  {
    name: "ERPNext / Frappe (v15)",
    stack: "Python + MariaDB + Redis",
    license: "GPL-3.0 Open Source",
    bestFor: "Multi-warehouse textile inventory, job cards & HR payroll",
    qrBundle: "Via Frappe customization",
    cost: "0 / month (Self-Hosted)",
  },
  {
    name: "Dolibarr (v20)",
    stack: "PHP + MariaDB",
    license: "GPL-3.0 Open Source",
    bestFor: "Lightweight SME buyer CRM, POs & invoicing on 512MB RAM",
    qrBundle: "No",
    cost: "0 / month (Self-Hosted)",
  },
];

export interface ErpGuideArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  readTime: string;
  summary: string;
  linkedToolTab?: string;
  formulas: { label: string; expression: string; note: string }[];
  sections: { heading: string; bullets: string[] }[];
}

export const ERP_GUIDE_ARTICLES: ErpGuideArticle[] = [
  {
    id: "smv-guide",
    slug: "sam-smv-calculation",
    category: "Industrial Engineering",
    title: "SAM / SMV Calculation Manual for Garment & Wash Factories",
    readTime: "7 min reference",
    summary:
      "Complete time-study workflow converting observed cycle seconds into Standard Allowed Minutes (SAM/SMV), hourly targets, line manpower, and CM costing.",
    linkedToolTab: "sam-smv",
    formulas: [
      {
        label: "Basic Time (min)",
        expression: "(Observed Time in sec ÷ 60) × (Performance Rating % ÷ 100)",
        note: "100% represents a qualified operator working at standard sustainable pace (BSI scale).",
      },
      {
        label: "SMV / SAM (min)",
        expression: "Basic Time × (1 + Total Allowance % ÷ 100)",
        note: "Standard RMG allowances: 15% Knit (Personal 5% + Fatigue 5% + Machine/Bundle 5%), 18–20% Denim/Heavy Woven.",
      },
      {
        label: "Hourly Target @100%",
        expression: "60 ÷ Operation SMV",
        note: "Multiply by Line Efficiency % to determine realistic shift hourly output.",
      },
      {
        label: "Line Efficiency %",
        expression: "(Total Produced Pcs × Garment SMV) ÷ (Operators × Working Minutes) × 100",
        note: "Bangladesh top-quartile knit lines achieve 62–72%; denim/woven 55–66%.",
      },
    ],
    sections: [
      {
        heading: "Standard Allowance Benchmarks (Bangladesh RMG)",
        bullets: [
          "Single-Needle Lockstitch (SNLS): 15% total (Personal 5%, Basic Fatigue 4%, Bobbin/Thread Change 6%).",
          "3/4/5-Thread Overlock & Flatlock: 17% total (higher looper/needle re-threading allowance).",
          "Heavy Denim Feed-off-the-Arm / Bartack / Kansai: 18%–20% total (heavy handling & thick seam fatigue).",
          "Garment Wet Wash Loading / Unloading & Hydro Extraction: 20%–22% (wet weight handling & cycle transition).",
        ],
      },
      {
        heading: "Step-by-Step Stopwatch Time Study Rules",
        bullets: [
          "Record at least 10 consecutive cycles after the operator has passed the learning curve on that style.",
          "Exclude foreign elements (broken needle, supervisor discussion, machine oil spill) from observed average.",
          "Apply realistic rating (85%–115%) — avoid inflating ratings on slow operators or under-rating skilled operators.",
          "Verify SMV against GSD (General Sewing Data) or historical Buyer Data Bank styles before locking CM cost.",
        ],
      },
    ],
  },
  {
    id: "dhu-guide",
    slug: "dhu-formula",
    category: "Quality Control",
    title: "DHU Formula & Defect Reduction Handbook",
    readTime: "5 min reference",
    summary:
      "How to calculate Defects Per Hundred Units (DHU), distinguish DHU from defective percentage, and hold Before/After Wash rejections under buyer limits.",
    linkedToolTab: "quality",
    formulas: [
      {
        label: "DHU (Defects per 100 Units)",
        expression: "(Total Defects Found ÷ Total Garments Inspected) × 100",
        note: "One garment can contain multiple defects, so DHU can be higher than Defect %.",
      },
      {
        label: "Defective % (Rejection Rate)",
        expression: "(Total Defective Garments ÷ Total Garments Inspected) × 100",
        note: "Counts each rejected/alter garment once regardless of how many spots/holes it has.",
      },
      {
        label: "Wash Rejection %",
        expression: "(Before or After Wash Reject Pcs ÷ ERP Received Qty) × 100",
        note: "Alert threshold in ERP SYSTEM is >= 1.00% per ERP/Colour stage.",
      },
    ],
    sections: [
      {
        heading: "Factory DHU Performance Bands",
        bullets: [
          "World-Class (< 2.0% DHU): Consistent AQL 1.5 / 2.5 first-time pass rate with minimal rework cost.",
          "Acceptable Export Standard (2.0% – 4.0% DHU): Meets major EU/US buyer audit tolerances.",
          "Action Required (4.1% – 6.5% DHU): Immediate inline roving QC intervention and traffic-light check.",
          "Critical (> 6.5% DHU): Stop-line review on needle damage, shade variation, wash chemical dosing, and machine tension.",
        ],
      },
      {
        heading: "Top Wash & Sewing Defect Root Causes",
        bullets: [
          "Shade / Part & Sleeve Shade: Mixing dye-lot rolls in cutting or inconsistent liquor ratio in wash drums.",
          "Body Hole / Needle Cut: Blunt ball-point needles on knit fabric or excessive stone/pumice abrasion time.",
          "Big Spot / Oil Stain: Uncleaned drum seals, excess softener spotting, or sewing needle-bar oil leaks.",
          "Zipper / Seam Slippage: High-temperature enzyme/bleach weakening cotton core thread.",
        ],
      },
    ],
  },
  {
    id: "line-balancing-guide",
    slug: "line-balancing",
    category: "Production IE",
    title: "Sewing & Wash Line Balancing Playbook",
    readTime: "6 min reference",
    summary:
      "Eliminate bottlenecks, calculate Pitch Time and Balancing Loss %, and synchronize sewing output with garment wash machine batch capacities.",
    linkedToolTab: "sam-smv",
    formulas: [
      {
        label: "Takt / Pitch Time (min)",
        expression: "Total Garment SMV ÷ Number of Operators (or Available Min ÷ Target Qty)",
        note: "Every workstation cycle time should stay close to Pitch Time to avoid WIP pile-ups.",
      },
      {
        label: "Line Balancing Efficiency %",
        expression: "Total Garment SMV ÷ (Operators × Bottleneck Cycle Time) × 100",
        note: "Target >= 85% balancing efficiency; Balancing Loss % = 100% − Balancing Efficiency %.",
      },
      {
        label: "Theoretical Manpower per Op",
        expression: "Operation SMV ÷ Pitch Time",
        note: "Assign 2 operators or combine adjacent short operations when ratio exceeds 1.15.",
      },
    ],
    sections: [
      {
        heading: "5 Practical Techniques to Clear Bottlenecks",
        bullets: [
          "Float multi-skilled operators to operations whose cycle time exceeds Pitch Time by >15%.",
          "Split high-SMV operations (e.g., collar attach or pocket welting) across two balanced workstations.",
          "Use folder/guide attachments and auto-trimmer machines to shave 15–25% off bottleneck SMV.",
          "Keep buffer WIP capped at 1–2 bundles between stations so defects are caught before 200 pcs are ruined.",
          "Align sewing bundle sizes (20–30 pcs) with wash drum kg batch loads so Wash Floor never runs half-empty.",
        ],
      },
    ],
  },
  {
    id: "garment-erp-guide",
    slug: "garment-erp-guide",
    category: "Digital Transformation",
    title: "Garment ERP & MES Rollout Blueprint (Excel to Live Floor)",
    readTime: "6 min reference",
    summary:
      "Step-by-step roadmap for transitioning an RMG and Garment Washing unit from fragmented spreadsheets to real-time QR bundle WIP, TOD risk control, and automated reporting.",
    linkedToolTab: "roi-compare",
    formulas: [
      {
        label: "Hidden Spreadsheet Leakage",
        expression: "3%–8% Payroll Over-Reporting + 1.5%–3% Unbilled Rewash/Shortage",
        note: "Manual tally sheets typically lose $3,000–$8,000/month in a mid-size 1,000-operator plant.",
      },
      {
        label: "WIP Days",
        expression: "Current Floor WIP Pcs ÷ Average Daily Delivered Pcs",
        note: "Healthy garment wash WIP turnaround is 1.5–2.5 days from Sewing Recv to Final Delivery.",
      },
    ],
    sections: [
      {
        heading: "4-Phase Zero-Disruption Rollout",
        bullets: [
          "Phase 1 (Days 1–3): Import active Buyer POs & ERP/File plans (Next ERP Plan) with duplicate protection and TOD dates.",
          "Phase 2 (Days 4–7): Log live First Receive & Last Delivery daily transactions plus Wash Machine Load Plans (Kg/Pcs).",
          "Phase 3 (Week 2): Activate QR Bundle Tracking on Cutting -> Sewing -> Wash -> Finishing stations & Before/After Wash Rejection QC.",
          "Phase 4 (Week 3+): Turn on Shift A/B/C Production Analytics, Wash Floor Live TV displays, and automated Buyer Data Bank archiving.",
        ],
      },
    ],
  },
];

export const OPERATOR_LEADERBOARD_SEED = [
  { id: "OP-101", name: "Md. Rashedul Islam", line: "Line 04", operation: "Inseam & Side Seam", smv: 1.45, pcsToday: 342, workMin: 480, pieceRateBdt: 4.8 },
  { id: "OP-102", name: "Mst. Fatema Akter", line: "Line 02", operation: "Collar Attach & Topstitch", smv: 1.85, pcsToday: 256, workMin: 480, pieceRateBdt: 6.2 },
  { id: "OP-103", name: "Md. Kamrul Hasan", line: "Wash Unit A", operation: "Enzyme Batch Loader", smv: 0.92, pcsToday: 510, workMin: 480, pieceRateBdt: 3.1 },
  { id: "OP-104", name: "Mst. Nasrin Sultana", line: "Line 07", operation: "Pocket Welt & Bartack", smv: 1.62, pcsToday: 274, workMin: 480, pieceRateBdt: 5.5 },
  { id: "OP-105", name: "Md. Jahangir Alam", line: "Line 01", operation: "Waistband Kansai", smv: 1.28, pcsToday: 338, workMin: 480, pieceRateBdt: 4.4 },
  { id: "OP-106", name: "Mst. Rozina Begum", line: "Line 05", operation: "Sleeve Hem Flatlock", smv: 0.95, pcsToday: 445, workMin: 480, pieceRateBdt: 3.4 },
  { id: "OP-107", name: "Md. Sohel Mia", line: "Wash Unit B", operation: "PP Spray & Whiskering", smv: 1.35, pcsToday: 312, workMin: 480, pieceRateBdt: 5.0 },
  { id: "OP-108", name: "Mst. Sharmin Nahar", line: "Line 03", operation: "Zipper Fly J-Stitch", smv: 1.72, pcsToday: 242, workMin: 480, pieceRateBdt: 5.8 },
];

export const EFFICIENCY_PILLARS = [
  {
    id: "bundle",
    label: "QR / Barcode Bundle Tracking",
    detail: "Real-time visibility of every cutting & wash bundle across floors",
    defaultScore: 70,
  },
  {
    id: "smv",
    label: "SMV & Line Balancing Discipline",
    detail: "Standardized stopwatch/GSD SMVs and bottleneck pitch tracking",
    defaultScore: 65,
  },
  {
    id: "wash",
    label: "Wash Machine Load & Recipe Optimization",
    detail: "Batch kg utilization, liquor ratio accuracy, and rewash control",
    defaultScore: 75,
  },
  {
    id: "quality",
    label: "Inline QC, DHU & Rejection Alerts",
    detail: "Traffic-light inline audits and Before/After wash rejection < 1%",
    defaultScore: 60,
  },
  {
    id: "fabric",
    label: "Marker Efficiency & Fabric Wastage Control",
    detail: "CAD marker utilization >= 86% and CPL shrinkage variance tracking",
    defaultScore: 68,
  },
  {
    id: "payroll",
    label: "Piece-Rate & Shift Production Automation",
    detail: "Automated operator tallying, shift A/B/C logs, and zero manual disputes",
    defaultScore: 55,
  },
];

// ============================================================================
// BANGLADESH RMG 2026 & POST-LDC COMPLETE DATASET
// ============================================================================
export const BANGLADESH_RMG_MACRO_KPIS = [
  { label: "Annual RMG Export Value (2026)", value: "$47B+", note: "World's 2nd largest apparel exporter" },
  { label: "BGMEA Member Factories", value: "4,000+", note: "Active export-oriented RMG plants" },
  { label: "RMG Workforce Employed", value: "4M+", note: "Direct sewing, cutting, wash & finishing" },
  { label: "Share of National Exports", value: "85%", note: "Core driver of Bangladesh trade balance" },
];

export const BANGLADESH_CMT_PRICING_2026 = [
  { garment: "Basic T-Shirt (Crew Neck)", samMin: "8.5", cmtUsd: "$0.30 – $0.50", cmtBdt: "৳33 – ৳55" },
  { garment: "Polo Shirt", samMin: "10.4", cmtUsd: "$0.50 – $0.80", cmtBdt: "৳55 – ৳88" },
  { garment: "Formal Full-Sleeve Shirt", samMin: "22.3", cmtUsd: "$1.20 – $2.00", cmtBdt: "৳132 – ৳220" },
  { garment: "5-Pocket Denim Jeans", samMin: "11.65", cmtUsd: "$0.80 – $1.40", cmtBdt: "৳88 – ৳154" },
  { garment: "Structured Jacket / Outerwear", samMin: "85+", cmtUsd: "$4.00 – $7.00", cmtBdt: "৳440 – ৳770" },
];

export const BANGLADESH_RMG_HUBS_SHARE = [
  { hub: "Dhaka & Gazipur (Savar, Ashulia EPZ, Tongi, Mirpur)", sharePct: 60, focus: "Full-spectrum Knit, Woven, Denim & Industrial Wash" },
  { hub: "Chattogram (CEPZ & KEPZ)", sharePct: 20, focus: "Direct port export, Woven Trousers, Jackets & Heavy Wash" },
  { hub: "Narayanganj & Fatullah", sharePct: 15, focus: "Circular Knit, Denim, Woven Specialty & Garment Dyeing" },
  { hub: "Cumilla & Bogra (Emerging Hubs)", sharePct: 5, focus: "Growing EPZ clusters & cost-competitive CMT units" },
];

export const BANGLADESH_FLOOR_CHALLENGES = [
  {
    title: "Frequent Power & Internet Outages (3–5/day)",
    challenge: "Factory internet drops multiple times daily across Gazipur, Ashulia, and Narayanganj industrial zones.",
    solution: "Deploy local Raspberry Pi / LAN cache node on factory WiFi — QR scans keep recording offline and sync automatically when internet returns.",
  },
  {
    title: "Budget Android Devices (৳3,000–৳6,000)",
    challenge: "Dedicated industrial barcode guns cost $400–$800 per station and break down quickly on busy lines.",
    solution: "Browser-based 3-decoder QR engine (jsQR + BarcodeDetector + ZXing) achieves 95–99% accuracy on entry-level Chrome Android phones with ৳0 hardware capex.",
  },
  {
    title: "ZKTeco Biometric Attendance Integration",
    challenge: "Most BGMEA factories run ZKTeco fingerprint terminals and manually reconcile CSV attendance against production sheets.",
    solution: "Native ADMS protocol push links operator check-in directly with shift line efficiency and overtime calculation.",
  },
  {
    title: "WhatsApp Supervisor Floor Culture",
    challenge: "Line chiefs and merchandisers coordinate lot status, attendance, and urgent TOD alerts primarily on WhatsApp.",
    solution: "Structured alert commands surface live stock, WIP lot status, attendance counts, and hourly line output without manual evening spreadsheet compilation.",
  },
  {
    title: "Post-LDC Buyer Audit Traceability",
    challenge: "Post-LDC export compliance requires verifiable piece-level traceability, wage transparency, and zero piece-count disputes.",
    solution: "Every QR bundle scan writes an immutable timestamped record (operator, operation, bundle, quantity) ready for buyer compliance audits.",
  },
  {
    title: "Legacy System Migration (6–8 Week Parallel Run)",
    challenge: "Factories migrating from Protracker, goRMG, WFX Smart Factory, or Excel + paper registers fear mid-shipment disruption.",
    solution: "Run 1 pilot line in parallel for 2 weeks using standard Excel/CSV PO import, validate BDT piece-rate totals, then roll out floor-wide in 6–8 weeks.",
  },
];

export const BANGLADESH_BUYER_COMPLIANCE_LIST = [
  "Walmart",
  "Target",
  "H&M",
  "Zara (Inditex)",
  "Primark",
  "Marks & Spencer",
  "Gap",
  "Levi's",
];

export const BANGLADESH_RMG_FAQS = [
  {
    q: "Can floor QR tracking handle large Bangladesh factories with 500+ operators?",
    a: "Yes. Deploying an optional local LAN server (such as a compact Raspberry Pi node) on your factory WiFi handles hundreds of simultaneous bundle scans across 200–600+ operators with zero internet latency.",
  },
  {
    q: "Does piece-rate payroll calculation work natively in Bangladeshi Taka (BDT)?",
    a: "Yes. Operation rates are configured in BDT per piece, every verified bundle scan increments the operator ledger automatically, and month-end earnings reconcile with zero manual register disputes.",
  },
  {
    q: "How does bundle QR scanning support Post-LDC & buyer audit compliance?",
    a: "Every scan captures a timestamped audit trail linking operator ID, operation, bundle number, style/colour, and exact piece count — satisfying traceability checks for H&M, Zara, Walmart, Target, Primark, M&S, Gap, and Levi's.",
  },
  {
    q: "Does it work on budget ৳3,000–৳6,000 Android phones without installing an app?",
    a: "Yes. Browser-based scanning via Chrome uses a 3-decoder fallback stack (jsQR + BarcodeDetector + ZXing), delivering 95–99% scan accuracy on low-cost factory Android phones with zero dedicated scanner cost.",
  },
  {
    q: "What happens during factory power or broadband outages?",
    a: "Local LAN caching queues all bundle scans on the factory network and automatically reconciles with the central ERP database once broadband connectivity is restored.",
  },
];

// ============================================================================
// SAM / SMV COMPLETE GARMENT TEMPLATES, BENCHMARKS, STUDY STEPS & FAQS
// ============================================================================
export interface SamTemplateOp {
  name: string;
  machine: string;
  sam: number;
}

export const SAM_GARMENT_TEMPLATES: Record<
  "tshirt" | "shirt" | "trouser" | "wash",
  { label: string; totalSam: number; ops: SamTemplateOp[] }
> = {
  tshirt: {
    label: "Basic T-Shirt (14 Ops · 8.50m)",
    totalSam: 8.5,
    ops: [
      { name: "Shoulder join (left + right)", machine: "5T O/L", sam: 0.55 },
      { name: "Neck rib preparation & cut", machine: "Manual", sam: 0.35 },
      { name: "Neck rib attach", machine: "Flatlock / O/L", sam: 0.90 },
      { name: "Neck tape / binding", machine: "SNLS", sam: 0.70 },
      { name: "Back neck label attach", machine: "SNLS", sam: 0.40 },
      { name: "Sleeve attach left", machine: "5T O/L", sam: 0.75 },
      { name: "Sleeve attach right", machine: "5T O/L", sam: 0.75 },
      { name: "Side seam (left + right)", machine: "5T O/L", sam: 1.10 },
      { name: "Sleeve hem left", machine: "2N Flatlock", sam: 0.55 },
      { name: "Sleeve hem right", machine: "2N Flatlock", sam: 0.55 },
      { name: "Bottom hem", machine: "2N Flatlock", sam: 0.65 },
      { name: "Care label attach (side seam)", machine: "SNLS", sam: 0.35 },
      { name: "Thread trimming & inspection", machine: "Manual", sam: 0.50 },
      { name: "Final pressing", machine: "Steam Iron", sam: 0.40 },
    ],
  },
  shirt: {
    label: "Formal Shirt (31 Ops · 22.50m)",
    totalSam: 22.5,
    ops: [
      { name: "Collar run stitch (top + bottom)", machine: "SNLS", sam: 0.80 },
      { name: "Collar turn & press", machine: "Manual + Iron", sam: 0.55 },
      { name: "Collar topstitch", machine: "SNLS", sam: 0.70 },
      { name: "Collar band attach to collar", machine: "SNLS", sam: 0.85 },
      { name: "Collar band close & topstitch", machine: "SNLS", sam: 0.75 },
      { name: "Front placket fold & press", machine: "Manual + Iron", sam: 0.45 },
      { name: "Front placket stitch", machine: "SNLS", sam: 0.65 },
      { name: "Back yoke join", machine: "SNLS", sam: 0.70 },
      { name: "Back yoke topstitch", machine: "SNLS", sam: 0.50 },
      { name: "Back pleat formation", machine: "SNLS", sam: 0.40 },
      { name: "Shoulder join (left + right)", machine: "SNLS", sam: 0.60 },
      { name: "Collar attach to body", machine: "SNLS", sam: 1.10 },
      { name: "Collar close & finish", machine: "SNLS", sam: 0.65 },
      { name: "Pocket hem fold", machine: "SNLS", sam: 0.30 },
      { name: "Pocket crease press", machine: "Manual + Iron", sam: 0.30 },
      { name: "Pocket attach to body", machine: "SNLS", sam: 0.85 },
      { name: "Sleeve attach left", machine: "SNLS", sam: 0.80 },
      { name: "Sleeve attach right", machine: "SNLS", sam: 0.80 },
      { name: "Side seam (left + right)", machine: "5T O/L", sam: 1.20 },
      { name: "Sleeve placket slit attach left", machine: "SNLS", sam: 0.90 },
      { name: "Sleeve placket slit attach right", machine: "SNLS", sam: 0.90 },
      { name: "Cuff construction left", machine: "SNLS", sam: 0.60 },
      { name: "Cuff construction right", machine: "SNLS", sam: 0.60 },
      { name: "Cuff attach left", machine: "SNLS", sam: 0.75 },
      { name: "Cuff attach right", machine: "SNLS", sam: 0.75 },
      { name: "Bottom hem", machine: "SNLS", sam: 0.55 },
      { name: "Buttonhole (7 holes)", machine: "B/H M/C", sam: 1.10 },
      { name: "Button attach (7 buttons)", machine: "B/A M/C", sam: 1.00 },
      { name: "Label attach (main + care)", machine: "SNLS", sam: 0.50 },
      { name: "Thread trimming & inspection", machine: "Manual", sam: 0.70 },
      { name: "Final pressing", machine: "Steam Press", sam: 1.20 },
    ],
  },
  trouser: {
    label: "Basic Trouser (23 Ops · 16.70m)",
    totalSam: 16.7,
    ops: [
      { name: "Front pocket bag attach (L+R)", machine: "SNLS", sam: 0.90 },
      { name: "Front pocket facing stitch", machine: "SNLS", sam: 0.55 },
      { name: "Front pocket bag close & tack", machine: "O/L + SNLS", sam: 0.80 },
      { name: "Fly zip attach", machine: "SNLS", sam: 0.75 },
      { name: "Fly construction & J-stitch", machine: "SNLS", sam: 0.85 },
      { name: "Fly shield attach", machine: "Overlock", sam: 0.40 },
      { name: "Front rise seam", machine: "5T O/L", sam: 0.55 },
      { name: "Back rise seam", machine: "5T O/L", sam: 0.60 },
      { name: "Back pocket hem & crease", machine: "SNLS + Iron", sam: 0.55 },
      { name: "Back pocket attach (L+R)", machine: "SNLS", sam: 1.20 },
      { name: "Side seam (left + right)", machine: "5T O/L", sam: 1.30 },
      { name: "Inseam (left + right)", machine: "5T O/L", sam: 1.40 },
      { name: "Waistband preparation & press", machine: "Manual + Iron", sam: 0.50 },
      { name: "Waistband attach", machine: "SNLS", sam: 1.10 },
      { name: "Waistband topstitch & close ends", machine: "SNLS", sam: 0.70 },
      { name: "Belt loop make & attach (5 loops)", machine: "SNLS", sam: 1.10 },
      { name: "Bottom hem (left + right)", machine: "SNLS / Flatlock", sam: 0.70 },
      { name: "Buttonhole (waistband)", machine: "B/H M/C", sam: 0.20 },
      { name: "Button attach (waistband)", machine: "B/A M/C", sam: 0.20 },
      { name: "Hook & bar / clasp attach", machine: "SNLS", sam: 0.30 },
      { name: "Label attach (main + care)", machine: "SNLS", sam: 0.45 },
      { name: "Thread trimming & inspection", machine: "Manual", sam: 0.60 },
      { name: "Final pressing", machine: "Steam Press", sam: 1.00 },
    ],
  },
  wash: {
    label: "Wash Floor & Knit Line (6 Ops)",
    totalSam: 3.76,
    ops: [
      { name: "Shoulder Join (4T Overlock)", machine: "4T O/L", sam: 0.43 },
      { name: "Neck Rib Attach", machine: "4T O/L", sam: 0.63 },
      { name: "Sleeve Attach", machine: "4T O/L", sam: 0.74 },
      { name: "Side Seam Close", machine: "4T O/L", sam: 0.82 },
      { name: "Bottom & Sleeve Hem", machine: "Flatlock", sam: 0.60 },
      { name: "Garment Wash Load & Unload", machine: "Wash M/C", sam: 0.56 },
    ],
  },
};

export const SAM_GARMENT_BENCHMARKS = [
  { garment: "Basic T-shirt (crew neck)", rangeMin: "6 – 10", variables: "Print placement, rib type, fabric weight" },
  { garment: "Polo shirt", rangeMin: "12 – 16", variables: "Collar construction, placket style, pocket" },
  { garment: "Men's formal shirt", rangeMin: "20 – 28", variables: "Collar type, cuff style, number of pockets" },
  { garment: "Ladies' blouse", rangeMin: "15 – 22", variables: "Darts, closures, neckline complexity" },
  { garment: "Basic trouser", rangeMin: "14 – 20", variables: "Pocket count, fly type, waistband style" },
  { garment: "Jeans (5-pocket)", rangeMin: "18 – 28", variables: "Denim weight, rivets, bartacks, wash effect" },
  { garment: "Jacket / Blazer", rangeMin: "35 – 60", variables: "Lining, pockets, lapel, canvas, padding" },
  { garment: "Hoodie", rangeMin: "18 – 25", variables: "Kangaroo pocket, zip vs. pullover, hood lining" },
  { garment: "Shorts", rangeMin: "10 – 14", variables: "Cargo pockets, elastic vs. button waist" },
  { garment: "Skirt", rangeMin: "8 – 14", variables: "Lining, zipper type, pleats, slit" },
  { garment: "Dress (basic)", rangeMin: "18 – 30", variables: "Bodice construction, closures, lining" },
  { garment: "Sweatpants / Joggers", rangeMin: "12 – 18", variables: "Elastic cuffs, pocket style, waistband type" },
];

export const SAM_TIMESTUDY_STEPS = [
  { step: 1, title: "Observe 10–15 consecutive cycles", detail: "Time 10–15 uninterrupted cycles on bulk production using a 0.01-min stopwatch. Exclude foreign interruptions." },
  { step: 2, title: "Compute Average Observed Time", detail: "Sum all valid cycle readings and divide by cycle count to obtain Average Cycle Time (ACT) in minutes." },
  { step: 3, title: "Apply Performance Rating (%)", detail: "Normalize speed vs standard 100% pace (80% slow/hesitant, 100% steady trained pace, 110–120% brisk skilled pace)." },
  { step: 4, title: "Calculate Basic Time", detail: "Basic Time = Average Observed Time × (Performance Rating ÷ 100). Removes operator speed bias." },
  { step: 5, title: "Add Factory Allowances (12%–20%)", detail: "Standard 15% = 5% personal + 5% fatigue + 5% machine delay. Use 17–20% in 35–38°C summer floors or older machines." },
];

export const SAM_COMMON_MISTAKES = [
  { title: "1. Timing Your Fastest Operator", detail: "Timing a 130% operator and rating at 100% makes SAM 23% too low — underquoting CMT cost and breaking delivery promises." },
  { title: "2. Forgetting Bundle Handling Time", detail: "Untying, ticket checks, and stacking take 15–30s per bundle (1.5–3s/pc) — hiding 12–25 minutes/day across 500 pieces." },
  { title: "3. Ignoring Size Variation", detail: "Formal shirt SAM rises 8–12% from Size S to XXL. Export orders skewed toward L/XL require weighted SAM." },
  { title: "4. Wrong Allowances for Floor Heat", detail: "Textbook 15% assumes AC floors. In 36–38°C non-AC summer floors or older machines, fatigue & delay demand 17–20%." },
  { title: "5. Measuring on Samples Instead of Bulk", detail: "Sample operators lack bulk rhythm, bobbin changes, and bundle handling. Always time after half a day of bulk run." },
  { title: "6. Not Updating SAM After Style Revisions", detail: "Adding a pocket, contrast stitch, or wash step changes SAM immediately — lock updated SMV before running piece-rate." },
];

export const SAM_SMV_FAQS = [
  {
    q: "How do SAM and SMV measure operator productivity?",
    a: "Efficiency % = (Earned Minutes ÷ Worked Minutes) × 100, where Earned Minutes = Pieces Completed × Operation SAM. Example: 300 pcs × 0.54 SAM = 162 earned min ÷ 480 shift min = 33.75%.",
  },
  {
    q: "What is a typical SAM value for a basic T-shirt vs Polo vs Shirt?",
    a: "Basic crew-neck T-shirt: 6–10 min (8.5 min standard breakdown); Polo shirt: 12–16 min; Formal woven shirt: 20–28 min (22.5 min breakdown); 5-pocket Jeans: 18–28 min.",
  },
  {
    q: "What allowance percentage should I apply?",
    a: "15% is the garment baseline (5% personal, 5% fatigue, 5% machine delay). Use 12% for simple reliable machines, and 17–20% for hot summer factory floors (35–38°C) or heavy denim/wash handling.",
  },
  {
    q: "How many operations does a standard garment contain?",
    a: "Basic T-shirt: 12–18 ops; Polo shirt: 18–25 ops; Basic trouser: 18–25 ops; Formal woven shirt: 30–45 ops; Structured jacket: 50–80 ops.",
  },
  {
    q: "What is the worked example of Basic Time to SAM?",
    a: "Observed Time = 0.43 min (avg of 10 cycles), Rating = 110%, Allowance = 15% → Basic Time = 0.43 × 1.10 = 0.473 min → Final SAM = 0.473 × 1.15 = 0.544 min (~33 sec).",
  },
];

