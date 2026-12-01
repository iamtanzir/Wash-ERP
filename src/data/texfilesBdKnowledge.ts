/**
 * TexFilesBD Textile & RMG Knowledge Base, Formulas & End-to-End Process Blueprints
 * Source reference: texfilesbd.com (Bangladesh Spinning, Weaving, Knitting, Dyeing,
 * Garments, Textile Testing, Merchandising, Commercial LC & Export Logistics).
 */

export interface YarnFabricReference {
  fabricType: string;
  gsmRange: string;
  typicalCountNe: string;
  texApprox: string;
  machineGauge: string;
  endUse: string;
}

export interface StitchThreadFactor {
  stitchClass: string;
  machineName: string;
  factorMin: number;
  factorMax: number;
  defaultFactor: number;
  needleCount: number;
  typicalUse: string;
}

export interface DyeingShadeGuide {
  shadeBand: string;
  shadePctRange: string;
  liquorRatio: string;
  glauberSaltGL: string;
  sodaAshGL: string;
  causticGL: string;
  soapingTempC: string;
}

export interface DenimWashProcess {
  processName: string;
  category: "Wet Process" | "Dry Process";
  keyChemicalsOrTools: string;
  tempAndTime: string;
  visualEffect: string;
}

export interface ProcessStageStep {
  step: number;
  stage: string;
  erpRoute?: string;
  keyAction: string;
  controlKpi: string;
}

export interface SectorProcessBlueprint {
  id: string;
  sector: string;
  subtitle: string;
  steps: ProcessStageStep[];
}

export interface MasterFormulaDoc {
  id: string;
  sector: string;
  title: string;
  formulaText: string;
  rowZeroSyntax: string;
  example: string;
  targetBenchmark: string;
}

export const BD_YARN_FABRIC_REFERENCE: YarnFabricReference[] = [
  {
    fabricType: "Single Jersey (Light Summer)",
    gsmRange: "130 – 155 GSM",
    typicalCountNe: "34/1 – 40/1 Combed",
    texApprox: "14.8 – 17.4 Tex",
    machineGauge: "24G – 28G",
    endUse: "Basic Tee, Ladies Top",
  },
  {
    fabricType: "Single Jersey (Standard Tee)",
    gsmRange: "160 – 180 GSM",
    typicalCountNe: "28/1 – 30/1 Combed",
    texApprox: "19.7 – 21.1 Tex",
    machineGauge: "24G",
    endUse: "Crew Neck T-Shirt",
  },
  {
    fabricType: "Heavy Single Jersey",
    gsmRange: "190 – 220 GSM",
    typicalCountNe: "20/1 – 24/1 Carded/Combed",
    texApprox: "24.6 – 29.5 Tex",
    machineGauge: "20G – 24G",
    endUse: "Oversized Tee, Streetwear",
  },
  {
    fabricType: "Polo Pique (Lacoste / PK)",
    gsmRange: "200 – 240 GSM",
    typicalCountNe: "22/1 – 26/1 Combed",
    texApprox: "22.7 – 26.8 Tex",
    machineGauge: "24G",
    endUse: "Export Polo Shirt",
  },
  {
    fabricType: "1x1 / 2x2 Rib (Neck & Cuff)",
    gsmRange: "210 – 260 GSM",
    typicalCountNe: "30/1 + 20D/40D Lycra",
    texApprox: "19.7 Tex + Elastane",
    machineGauge: "18G",
    endUse: "Collar Trim, Waistband, Fitted Top",
  },
  {
    fabricType: "3-Thread Fleece / French Terry",
    gsmRange: "280 – 360 GSM",
    typicalCountNe: "30/1 Face + 30/1 Binder + 10/1 Loop",
    texApprox: "19.7 / 19.7 / 59.1 Tex",
    machineGauge: "20G",
    endUse: "Hoodie, Sweatshirt, Jogger",
  },
  {
    fabricType: "Woven Poplin / Twill Shirt",
    gsmRange: "110 – 150 GSM",
    typicalCountNe: "40/1 × 40/1 or 50/1 × 50/1",
    texApprox: "11.8 – 14.8 Tex",
    machineGauge: "Air-Jet Loom",
    endUse: "Formal & Casual Woven Shirt",
  },
  {
    fabricType: "Rigid / Stretch Denim",
    gsmRange: "300 – 440 GSM (9–13 oz)",
    typicalCountNe: "7/1 – 12/1 Open-End / Ring Slub",
    texApprox: "49.2 – 84.4 Tex",
    machineGauge: "Rapier / Air-Jet",
    endUse: "5-Pocket Jeans, Denim Jacket",
  },
];

export const STITCH_THREAD_FACTORS: StitchThreadFactor[] = [
  {
    stitchClass: "Class 301",
    machineName: "Single Needle Lockstitch (SNLS)",
    factorMin: 2.5,
    factorMax: 3.0,
    defaultFactor: 2.8,
    needleCount: 1,
    typicalUse: "Topstitch, collar, placket, pocket attach, woven seams",
  },
  {
    stitchClass: "Class 401",
    machineName: "2-Thread Chainstitch (DNCS)",
    factorMin: 4.0,
    factorMax: 5.5,
    defaultFactor: 4.5,
    needleCount: 1,
    typicalUse: "Denim waistband, inseam, back-rise, elastic attach",
  },
  {
    stitchClass: "Class 504",
    machineName: "3-Thread Overlock (Serger)",
    factorMin: 14.0,
    factorMax: 16.0,
    defaultFactor: 15.0,
    needleCount: 1,
    typicalUse: "Edge neatening, woven panel overlock, pocket bag",
  },
  {
    stitchClass: "Class 514",
    machineName: "4-Thread Overlock",
    factorMin: 18.0,
    factorMax: 20.0,
    defaultFactor: 19.0,
    needleCount: 2,
    typicalUse: "Knit T-shirt side seam, shoulder join, sleeve attach",
  },
  {
    stitchClass: "Class 516",
    machineName: "5-Thread Safety Stitch",
    factorMin: 20.0,
    factorMax: 23.0,
    defaultFactor: 21.5,
    needleCount: 2,
    typicalUse: "Woven trousers & denim side seam / inseam reinforcement",
  },
  {
    stitchClass: "Class 602 / 605",
    machineName: "Flatlock / Coverstitch (2N/3N)",
    factorMin: 25.0,
    factorMax: 32.0,
    defaultFactor: 28.0,
    needleCount: 3,
    typicalUse: "T-shirt bottom hem, sleeve hem, sportswear active seams",
  },
];

export const REACTIVE_DYEING_SHADE_GUIDE: DyeingShadeGuide[] = [
  {
    shadeBand: "White / Pastel / Very Light",
    shadePctRange: "0.05% – 0.50%",
    liquorRatio: "1 : 8",
    glauberSaltGL: "10 – 25 g/L",
    sodaAshGL: "5 – 8 g/L",
    causticGL: "0 g/L",
    soapingTempC: "80°C (15 min)",
  },
  {
    shadeBand: "Light Shade",
    shadePctRange: "0.51% – 1.50%",
    liquorRatio: "1 : 8",
    glauberSaltGL: "30 – 45 g/L",
    sodaAshGL: "10 – 12 g/L",
    causticGL: "0 – 0.5 g/L",
    soapingTempC: "85°C (15 min)",
  },
  {
    shadeBand: "Medium Shade",
    shadePctRange: "1.51% – 3.50%",
    liquorRatio: "1 : 7 – 1 : 8",
    glauberSaltGL: "50 – 70 g/L",
    sodaAshGL: "15 – 18 g/L",
    causticGL: "0.5 – 1.0 g/L",
    soapingTempC: "90°C (20 min)",
  },
  {
    shadeBand: "Dark / Navy / Black / Red",
    shadePctRange: "3.51% – 8.00%",
    liquorRatio: "1 : 6 – 1 : 7",
    glauberSaltGL: "80 – 100 g/L",
    sodaAshGL: "20 g/L",
    causticGL: "1.5 – 2.0 g/L",
    soapingTempC: "95°C × 2 cycles",
  },
];

export const DENIM_WASH_PROCESSES: DenimWashProcess[] = [
  {
    processName: "Desizing",
    category: "Wet Process",
    keyChemicalsOrTools: "Alpha-Amylase enzyme (0.5–1.5 g/L), Wetting agent",
    tempAndTime: "55–65°C · 15–20 min (pH 6.0–6.5)",
    visualEffect: "Removes warp starch sizing for clean, uniform dye/enzyme pickup",
  },
  {
    processName: "Enzyme / Bio-Wash",
    category: "Wet Process",
    keyChemicalsOrTools: "Neutral / Acid Cellulase (0.8–2.0% OWG), Anti-backstaining agent",
    tempAndTime: "50–55°C · 30–45 min (pH 4.5–5.5 / 6.5)",
    visualEffect: "Bio-polishes hairiness, softens hand-feel, creates natural worn-in fade",
  },
  {
    processName: "Stone & Acid Wash",
    category: "Wet Process",
    keyChemicalsOrTools: "Pumice stones (0.5–1.5× dry wt) + KMnO4 / Hypochlorite soak",
    tempAndTime: "Ambient – 45°C · 20–40 min + Sodium Metabisulphite neutralization",
    visualEffect: "High-contrast vintage abrasion / snow-wash frosted marble texture",
  },
  {
    processName: "Bleach Wash",
    category: "Wet Process",
    keyChemicalsOrTools: "Sodium Hypochlorite / Chlorine (2–8 g/L) + Neutralizer",
    tempAndTime: "40–50°C · 15–25 min",
    visualEffect: "Lightens indigo shade cleanly to sky-blue or ice-wash tone",
  },
  {
    processName: "Whiskering & Hand-Scraping",
    category: "Dry Process",
    keyChemicalsOrTools: "Emery sandpaper (220–400 grit), rubber whisker templates, inflatable dummies",
    tempAndTime: "Manual dry station (2–4 min/pc)",
    visualEffect: "Natural hip/thigh fade lines and localized high-wear highlights",
  },
  {
    processName: "PP Spray & Laser Destruction",
    category: "Dry Process",
    keyChemicalsOrTools: "Potassium Permanganate spray booth or CNC CO2 Laser (Eco-friendly)",
    tempAndTime: "30–90 sec/pc (Laser eliminates water & KMnO4 chemical risk)",
    visualEffect: "Sharp localized fading, whiskers, and distressed tearing patterns",
  },
  {
    processName: "3D Crinkle / Resin Curing",
    category: "Dry Process",
    keyChemicalsOrTools: "Formaldehyde-free DMDHEU resin + Catalyst + Curing Oven",
    tempAndTime: "Oven bake 145–155°C · 12–18 min",
    visualEffect: "Permanent 3D crease/crinkle retention at knee and pocket areas",
  },
];

export const TEXFILES_PROCESS_BLUEPRINTS: SectorProcessBlueprint[] = [
  {
    id: "spinning",
    sector: "1. Spinning Mill Process",
    subtitle: "Raw Cotton Bale Management to Coned Ring/Combed Yarn",
    steps: [
      {
        step: 1,
        stage: "Bale Management & Unifloc (Blowroom)",
        erpRoute: "/erp-suite/textile?sub=textile-yarn-store",
        keyAction: "USTER HVI fiber grading (Micronaire, UHML, Strength, Rd/+b), bale laydown mixing, opening & trash cleaning.",
        controlKpi: "Trash removal > 75% · Mixing CV% < 3%",
      },
      {
        step: 2,
        stage: "Carding & Drawing (Breaker / Finisher)",
        keyAction: "Individualize fibers, remove neps/short fibers, blend and double slivers for even linear density.",
        controlKpi: "Sliver U% < 3.5% · Nep Removal Efficiency > 80%",
      },
      {
        step: 3,
        stage: "Combing (For Combed Yarn)",
        keyAction: "Extract 12–18% short fiber noil to achieve lustrous, low-hairiness export knit yarn.",
        controlKpi: "Noil % 14–16% · IPI reduction > 60%",
      },
      {
        step: 4,
        stage: "Simplex (Roving) & Ring Frame",
        keyAction: "Draft roving to target Ne count (20/1, 24/1, 30/1, 40/1), insert twist (TM 3.6–4.2), wind onto cops.",
        controlKpi: "End breakage < 12 / 1000 spindle-hrs · Count CV% < 1.5%",
      },
      {
        step: 5,
        stage: "Autoconer Winding & USTER Lab QC",
        keyAction: "Electronic yarn clearing (thick/thin/slub), waxing for knitting, conditioning & packing in export bags.",
        controlKpi: "CSP > 2200 (Combed 30/1) · Moisture regain 7.5–8.5%",
      },
    ],
  },
  {
    id: "knitting-weaving",
    sector: "2. Knitting & Weaving Process",
    subtitle: "Yarn to Greige Fabric Formation & Parameter Control",
    steps: [
      {
        step: 1,
        stage: "Yarn Lot Receipt & Conditioning",
        erpRoute: "/erp-suite/textile?sub=textile-yarn-store",
        keyAction: "Verify count (Ne/Tex), lot consistency (never mix lots in same batch), and wax content before floor issue.",
        controlKpi: "Zero cross-lot mixing · Wax friction μ < 0.16",
      },
      {
        step: 2,
        stage: "Circular Knitting / Loom Weaving",
        erpRoute: "/erp-suite/textile?sub=textile-knitting",
        keyAction: "Set stitch/loop length (S/L e.g. 2.65–2.85 mm), machine gauge (24G/28G), feeder tension, or warp/weft EPI×PPI.",
        controlKpi: "Greige GSM tolerance ±3% · RPM efficiency > 82%",
      },
      {
        step: 3,
        stage: "Greige 4-Point Inspection & Roll Tagging",
        erpRoute: "/erp-suite/textile?sub=textile-inspection",
        keyAction: "Inspect rolls for holes, lycra miss, oil lines, needle lines, barre; score points per 100 sq. yards.",
        controlKpi: "≤ 40 points / 100 sq. yds (Knit/Woven export grade)",
      },
    ],
  },
  {
    id: "dyeing-finishing",
    sector: "3. Dyeing, Wet Processing & Finishing",
    subtitle: "Pretreatment, Reactive Dyeing, Soap-Off & Shrinkage Compaction",
    steps: [
      {
        step: 1,
        stage: "Batching & Pretreatment (Scouring + Bleaching)",
        erpRoute: "/erp-suite/textile?sub=textile-dyeing",
        keyAction: "Load jet dyeing vessel at target M:L ratio (1:6–1:8); treat with Caustic Soda, H2O2, Stabilizer, Sequestering & Wetting agent.",
        controlKpi: "Absorbency < 1 sec · Residual peroxide = 0 (Enzyme kill)",
      },
      {
        step: 2,
        stage: "Reactive Dyeing & Fixation",
        erpRoute: "/erp-suite/textile?sub=textile-dyeing",
        keyAction: "Dose dyes by shade % × fabric wt, exhaust with Glauber Salt (10–100 g/L), fix with Soda Ash / Caustic at 60–80°C.",
        controlKpi: "Spectrophotometer Delta-E (CMC 2:1) ≤ 0.8–1.0",
      },
      {
        step: 3,
        stage: "Rinse, Neutralization & 85–95°C Soaping",
        keyAction: "Cold/hot overflow rinse, neutralize pH to 6.5–7.0 with Acetic Acid, hot soap-off unfixed dye, optional enzyme bio-polish.",
        controlKpi: "Wash/Rub Fastness Grade ≥ 4.0 · Fabric pH 6.5–7.2",
      },
      {
        step: 4,
        stage: "Hydro-Extraction, Slitting, Stenter & Compactor",
        erpRoute: "/erp-suite/textile?sub=textile-finishing",
        keyAction: "Apply silicone/cationic softener, dry & heat-set width/GSM on Stenter, mechanically compact loops to lock residual shrinkage.",
        controlKpi: "Shrinkage within ±3% to ±5% · Spirality ≤ 5%",
      },
    ],
  },
  {
    id: "garments",
    sector: "4. Garments Manufacturing & Wash Flow",
    subtitle: "Fabric Relaxation to Cutting, Sewing, Garment Wash & Packing",
    steps: [
      {
        step: 1,
        stage: "Fabric Relaxation & CAD Marker Planning",
        erpRoute: "/erp-suite/garments?sub=garments-cutting",
        keyAction: "Relax knit/lycra rolls 24h; generate high-efficiency CAD marker with shrinkage allowance & shade-band grouping.",
        controlKpi: "Marker Efficiency ≥ 84–88% · Cut wastage ≤ 2–3%",
      },
      {
        step: 2,
        stage: "Spreading, Cutting, Numbering & Bundling",
        erpRoute: "/erp-suite/garments?sub=garments-cutting",
        keyAction: "Spread ply-by-ply tension-free, cut panels, inspect 100% cut panels, sticker-number & bundle by size/shade.",
        controlKpi: "Zero shade mix · 100% panel QC before sewing input",
      },
      {
        step: 3,
        stage: "Print / Embroidery & Sewing Line Balancing",
        erpRoute: "/erp-suite/garments?sub=garments-sewing",
        keyAction: "Balance SMV across operators (301/401/504/514/605 machines), enforce traffic-light inline & endline QC.",
        controlKpi: "Line Efficiency ≥ 60–72% · Endline DHU ≤ 3–5%",
      },
      {
        step: 4,
        stage: "Garment Wash (Denim / Knit Wet & Dry)",
        erpRoute: "/erp-suite/wash",
        keyAction: "Execute recipe (Desize, Enzyme, Stone/Bleach, Whisker/Laser, Softener), hydro, tumble dry & shade-band sort.",
        controlKpi: "Wash Rejection ≤ 1.5% · First Recv & Last Delivery logged",
      },
      {
        step: 5,
        stage: "Finishing, Metal Detection & Carton Packing",
        erpRoute: "/erp-suite/garments?sub=garments-finishing",
        keyAction: "Thread trim, steam press, measurement audit, needle-detector pass (1.0 mm Fe), polybag & assortment carton packing.",
        controlKpi: "Final AQL 2.5 Major / 4.0 Minor Pass · 0 Metal Alerts",
      },
    ],
  },
  {
    id: "testing",
    sector: "5. Textile Testing & Quality Lab",
    subtitle: "Physical, Dimensional & Colorfastness Buyer Standards",
    steps: [
      {
        step: 1,
        stage: "GSM & Fabric Width / Structure Check",
        keyAction: "Cut 100 cm² circular GSM swatch, weigh × 100; verify CPI/WPI (knit) or EPI/PPI (woven) & usable cuttable width.",
        controlKpi: "GSM tolerance ±5% · Cuttable width ≥ booking spec",
      },
      {
        step: 2,
        stage: "4-Point Roll Inspection System",
        erpRoute: "/erp-suite/textile?sub=textile-inspection",
        keyAction: "Grade defects (≤3\"=1pt, 3–6\"=2pt, 6–9\"=3pt, >9\" or hole=4pt); compute points per 100 sq. yds.",
        controlKpi: "Individual Roll ≤ 40 pts · Lot Avg ≤ 28–32 pts",
      },
      {
        step: 3,
        stage: "Dimensional Stability (Shrinkage & Spirality)",
        keyAction: "Mark 35×35 cm template (AATCC 135 / ISO 6330), wash & tumble/line dry, measure L/W shrinkage % and side-seam torque %.",
        controlKpi: "Knit Shrinkage ±5% · Woven ±3% · Spirality ≤ 5%",
      },
      {
        step: 4,
        stage: "Colorfastness, Pilling & Seam Strength",
        keyAction: "Test ISO 105-C06 (Wash), X12 (Dry/Wet Rubbing), E04 (Perspiration), Martindale/ICI Pilling, Seam Slippage & Tear.",
        controlKpi: "Dry Rub ≥ 4.0 · Wet Rub ≥ 3.0–3.5 · Pilling ≥ 3–4",
      },
    ],
  },
  {
    id: "merchandising-export",
    sector: "6. Merchandising, Commercial LC & Export",
    subtitle: "Buyer Inquiry, BOM/Costing, TNA, Master/BTB LC to Realization",
    steps: [
      {
        step: 1,
        stage: "Inquiry, Tech Pack & Sample Development",
        erpRoute: "/order-booking",
        keyAction: "Analyze tech pack & measurement spec; execute Proto, Fit, Salesman & Size-Set samples.",
        controlKpi: "First-time sample approval ≥ 85%",
      },
      {
        step: 2,
        stage: "BOM, Consumption & CM/FOB Costing",
        erpRoute: "/erp-tools",
        keyAction: "Compute knit (kg/doz) or woven (yds/doz) consumption, thread/trims BOM, CM (SMV × CPM ÷ Eff%), Wash & FOB.",
        controlKpi: "Target Gross Margin ≥ 12–18% · Zero BOM omissions",
      },
      {
        step: 3,
        stage: "PO Confirmation, TNA Calendar & Master/BTB LC",
        erpRoute: "/proactive-plan?unit=all",
        keyAction: "Lock 30–60d TNA milestones; receive Buyer Master LC/SC, open Back-to-Back (BTB) LCs & UD/UP for raw materials.",
        controlKpi: "BTB LC limit ≤ 70–75% of Master LC · On-time TNA ≥ 95%",
      },
      {
        step: 4,
        stage: "Lab Dips, PP Sample & PP Meeting",
        keyAction: "Secure buyer sign-off on lab dips, strike-offs, trim cards & bulk-fabric PP sample; conduct factory PP meeting.",
        controlKpi: "PP Approval ≥ 10 days before bulk cutting",
      },
      {
        step: 5,
        stage: "Carton CBM, Final AQL, Shipping Docs & Realization",
        erpRoute: "/erp-suite/logistics",
        keyAction: "Calculate Carton CBM (20GP/40GP/40HC), pass Final AQL, submit Invoice, Packing List, EXP, BL/AWB, CO & negotiate LC.",
        controlKpi: "On-time Ex-Factory 100% · Zero bank discrepancy",
      },
    ],
  },
];

export const TEXFILES_MASTER_FORMULAS: MasterFormulaDoc[] = [
  {
    id: "knit-cm",
    sector: "Merchandising",
    title: "Knit T-Shirt Consumption (CM)",
    formulaText: "[((Body + Sleeve + Allow) × (½Chest + Allow) × 2 × GSM) ÷ 10,000,000] × 12 × (1 + Waste%) + Trim(kg)",
    rowZeroSyntax: "=KNIT_DOZ(74, 24, 54, 160, 10, 0.15)",
    example: "74cm body, 24cm sleeve, 54cm ½chest, 160 GSM, 10% waste, 0.15kg rib ≈ 2.38 kg/Doz",
    targetBenchmark: "Basic Tee: 2.1 – 2.7 kg/Doz",
  },
  {
    id: "woven-doz",
    sector: "Merchandising",
    title: "Woven Garment Consumption (Yds/Doz)",
    formulaText: "[(Total Panel Area sq.in × 12) ÷ (Usable Fabric Width in × 36)] × (1 + Waste%)",
    rowZeroSyntax: "=WOVEN_DOZ(2650, 58, 7)",
    example: "2,650 sq.in panels, 58\" width, 7% waste ≈ 16.30 Yds/Doz (1.36 Yds/pc)",
    targetBenchmark: "Woven Shirt: 1.3 – 1.7 Yds/pc",
  },
  {
    id: "thread-ratio",
    sector: "Garments / IE",
    title: "Sewing Thread Consumption (Ratio)",
    formulaText: "(Seam Length cm ÷ 100) × Stitch Class Factor × (1 + Waste%)",
    rowZeroSyntax: "=THREAD_CONS(380, 19, 15)",
    example: "380cm 4-thread overlock (19×), 15% waste = 83.03 meters/garment",
    targetBenchmark: "T-Shirt total: 110 – 150 m/pc",
  },
  {
    id: "thread-401",
    sector: "Garments / IE",
    title: "Chainstitch (401) Exact Factor",
    formulaText: "C = 4 + (2 × Seam Thickness in × SPI)",
    rowZeroSyntax: "=4 + (2 * 0.08 * 10)",
    example: "Thickness 0.08\", 10 SPI → C = 5.60× seam length",
    targetBenchmark: "Class 401: 4.0 – 5.8×",
  },
  {
    id: "yarn-tex",
    sector: "Spinning / Knitting",
    title: "Yarn Count: Ne ↔ Tex / Denier / Nm",
    formulaText: "Tex = 590.5 ÷ Ne | Denier = 5315 ÷ Ne (= Tex × 9) | Nm = Ne × 1.693",
    rowZeroSyntax: "=NE_TO_TEX(30)",
    example: "30/1 Ne = 19.68 Tex = 177.17 Denier = 50.79 Nm",
    targetBenchmark: "30/1 Combed → 160 GSM SJ",
  },
  {
    id: "dye-recipe",
    sector: "Dyeing / Wet Process",
    title: "Reactive Dye Stock / Weight Dose",
    formulaText: "Dye Weight (g) = (Shade% × Fabric Wt g) ÷ Stock%  |  Aux (kg) = (Fabric Kg × M:L × g/L) ÷ 1000",
    rowZeroSyntax: "=DYE_DOSE(250, 2.5, 100)",
    example: "250 kg fabric, 2.5% shade (100% powder) = 6.25 kg dye",
    targetBenchmark: "Delta-E ≤ 1.0 · M:L 1:6–1:8",
  },
  {
    id: "four-point",
    sector: "Textile Testing",
    title: "4-Point Fabric Inspection Score",
    formulaText: "Points / 100 sq. yds = (Total Penalty Points × 3,600) ÷ (Inspected Length yds × Width inches)",
    rowZeroSyntax: "=FOUR_POINT(24, 100, 60)",
    example: "24 pts in 100 yds × 60\" width = 14.40 pts/100 yd² (PASS)",
    targetBenchmark: "Pass ≤ 40 pts/100 sq. yds",
  },
  {
    id: "shrinkage",
    sector: "Textile Testing",
    title: "Fabric Shrinkage %",
    formulaText: "Shrinkage % = ((After Wash Length − Before Wash Length) ÷ Before Wash Length) × 100",
    rowZeroSyntax: "=SHRINKAGE(35, 33.8)",
    example: "35.0 cm → 33.8 cm = −3.43% (PASS within ±5%)",
    targetBenchmark: "Knit ±5% · Woven ±3%",
  },
  {
    id: "spirality",
    sector: "Textile Testing",
    title: "Knit Fabric Spirality (Torque) %",
    formulaText: "Spirality % = (Side Seam Displacement cm ÷ Original Seam Length cm) × 100",
    rowZeroSyntax: "=SPIRALITY(1.6, 50)",
    example: "1.6 cm twist over 50 cm seam = 3.20% (PASS ≤ 5%)",
    targetBenchmark: "Buyer Tolerance ≤ 5%",
  },
  {
    id: "carton-cbm",
    sector: "Logistics & Export",
    title: "Export Carton CBM & Container Load",
    formulaText: "CBM/Ctn = (L × W × H cm) ÷ 1,000,000  |  Inches: (L × W × H in) ÷ 61,024",
    rowZeroSyntax: "=CARTON_CBM(60, 40, 40, 300)",
    example: "60×40×40 cm × 300 ctns = 28.80 CBM (1 × 20GP FCL)",
    targetBenchmark: "20GP 28–30 | 40GP 58–61 | 40HC 68–72 CBM",
  },
  {
    id: "ie-eff",
    sector: "Garments / IE",
    title: "Sewing Efficiency % & DHU",
    formulaText: "Eff% = (Output × SMV) ÷ (Operators × Mins) × 100  |  DHU = (Defects × 100) ÷ Inspected",
    rowZeroSyntax: "=EFF(1250, 8.5, 32, 480)",
    example: "1,250 pcs × 8.5 SMV ÷ (32 × 480) = 69.17% Efficiency",
    targetBenchmark: "Knit ≥ 65% · DHU ≤ 4%",
  },
  {
    id: "bd-ot",
    sector: "HRD & Compliance",
    title: "BD Labour Act Sec 108 Overtime",
    formulaText: "OT Rate (BDT/hr) = (Basic ÷ 208) × 2  |  Net OT = max(0, Gross OT − Late)",
    rowZeroSyntax: "=BDOT(8200, 2)",
    example: "Basic ৳8,200 → ৳78.85/hr → 2h OT = ৳157.69",
    targetBenchmark: "8h Duty + 1h Lunch · Reg OT ≤ 2h/day",
  },
];

// ============================================================================
// Pure Calculation Helpers
// ============================================================================

export function convertYarnCount(value: number, from: "Ne" | "Tex" | "Denier" | "Nm") {
  const v = Math.max(0.0001, Number(value) || 0.0001);
  let ne = 30;
  if (from === "Ne") ne = v;
  else if (from === "Tex") ne = 590.5 / v;
  else if (from === "Denier") ne = 5315 / v;
  else if (from === "Nm") ne = v / 1.693;

  const tex = 590.5 / ne;
  const denier = tex * 9;
  const nm = ne * 1.693;
  const dtex = tex * 10;

  return {
    ne: Number(ne.toFixed(2)),
    tex: Number(tex.toFixed(2)),
    denier: Number(denier.toFixed(2)),
    nm: Number(nm.toFixed(2)),
    dtex: Number(dtex.toFixed(2)),
  };
}

export function calculateKnitDozConsumption(params: {
  unit: "cm" | "inch";
  bodyLength: number;
  sleeveLength: number;
  lengthAllowance: number;
  halfChest: number;
  widthAllowance: number;
  gsm: number;
  wastagePct: number;
  trimFabricKgPerDoz: number;
}) {
  const divisor = params.unit === "cm" ? 10_000_000 : 1_550_000;
  const netKgPerDoz =
    (((params.bodyLength + params.sleeveLength + params.lengthAllowance) *
      (params.halfChest + params.widthAllowance) *
      2 *
      params.gsm) /
      divisor) *
    12;
  const withWaste = netKgPerDoz * (1 + params.wastagePct / 100);
  const totalKgPerDoz = withWaste + params.trimFabricKgPerDoz;
  return {
    netKgPerDoz: Number(netKgPerDoz.toFixed(3)),
    totalKgPerDoz: Number(totalKgPerDoz.toFixed(3)),
    kgPerPiece: Number((totalKgPerDoz / 12).toFixed(4)),
  };
}

export function calculateWovenDozConsumption(params: {
  panelAreaSqIn: number;
  fabricWidthIn: number;
  wastagePct: number;
}) {
  const width = Math.max(1, params.fabricWidthIn);
  const netYdsPerDoz = (params.panelAreaSqIn * 12) / (width * 36);
  const totalYdsPerDoz = netYdsPerDoz * (1 + params.wastagePct / 100);
  return {
    netYdsPerDoz: Number(netYdsPerDoz.toFixed(3)),
    totalYdsPerDoz: Number(totalYdsPerDoz.toFixed(3)),
    ydsPerPiece: Number((totalYdsPerDoz / 12).toFixed(3)),
    metersPerPiece: Number(((totalYdsPerDoz / 12) * 0.9144).toFixed(3)),
  };
}

export function calculateFourPointScore(totalPoints: number, lengthYds: number, widthIn: number) {
  const denom = Math.max(1, lengthYds * widthIn);
  const score = (Math.max(0, totalPoints) * 3600) / denom;
  return {
    score: Number(score.toFixed(2)),
    verdict: score <= 40 ? ("PASS" as const) : ("FAIL" as const),
  };
}

export function calculateCartonCbmAndContainers(params: {
  unit: "cm" | "inch";
  length: number;
  width: number;
  height: number;
  totalCartons: number;
}) {
  const divisor = params.unit === "cm" ? 1_000_000 : 61_024;
  const cbmPerCarton = (params.length * params.width * params.height) / divisor;
  const totalCbm = cbmPerCarton * Math.max(0, params.totalCartons);

  let recommendedContainer = "LCL Consolidation";
  if (totalCbm >= 18 && totalCbm <= 30) recommendedContainer = "1 × 20ft GP (28–30 CBM)";
  else if (totalCbm > 30 && totalCbm <= 61) recommendedContainer = "1 × 40ft GP (58–61 CBM)";
  else if (totalCbm > 61 && totalCbm <= 72) recommendedContainer = "1 × 40ft HC (68–72 CBM)";
  else if (totalCbm > 72) {
    const hcCount = Math.ceil(totalCbm / 68);
    recommendedContainer = `${hcCount} × 40ft HC (~${(totalCbm / hcCount).toFixed(1)} CBM/cntr)`;
  }

  return {
    cbmPerCarton: Number(cbmPerCarton.toFixed(4)),
    totalCbm: Number(totalCbm.toFixed(2)),
    fit20GP: cbmPerCarton > 0 ? Math.floor(29 / cbmPerCarton) : 0,
    fit40GP: cbmPerCarton > 0 ? Math.floor(59 / cbmPerCarton) : 0,
    fit40HC: cbmPerCarton > 0 ? Math.floor(68 / cbmPerCarton) : 0,
    recommendedContainer,
  };
}
