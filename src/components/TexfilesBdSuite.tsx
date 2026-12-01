import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  Box,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Droplets,
  GitBranch,
  Layers,
  Scissors,
  Search,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  BD_YARN_FABRIC_REFERENCE,
  calculateCartonCbmAndContainers,
  calculateFourPointScore,
  calculateKnitDozConsumption,
  calculateWovenDozConsumption,
  convertYarnCount,
  DENIM_WASH_PROCESSES,
  REACTIVE_DYEING_SHADE_GUIDE,
  STITCH_THREAD_FACTORS,
  TEXFILES_MASTER_FORMULAS,
  TEXFILES_PROCESS_BLUEPRINTS,
} from "../data/texfilesBdKnowledge";

type SubSection =
  | "calculators"
  | "dyeing-wash"
  | "testing-cbm"
  | "process-flows"
  | "formulas";

export default function TexfilesBdSuite() {
  const [section, setSection] = useState<SubSection>("calculators");

  // 1. Yarn Count Converter State
  const [yarnInput, setYarnInput] = useState("30");
  const [yarnSystem, setYarnSystem] = useState<"Ne" | "Tex" | "Denier" | "Nm">("Ne");

  // 2. Knit & Woven Consumption State
  const [knitUnit, setKnitUnit] = useState<"cm" | "inch">("cm");
  const [bodyLen, setBodyLen] = useState("72");
  const [sleeveLen, setSleeveLen] = useState("22");
  const [lenAllow, setLenAllow] = useState("4");
  const [halfChest, setHalfChest] = useState("52");
  const [widAllow, setWidAllow] = useState("2");
  const [knitGsm, setKnitGsm] = useState("160");
  const [knitWaste, setKnitWaste] = useState("10");
  const [trimKg, setTrimKg] = useState("0.15");
  const [fabricPriceKg, setFabricPriceKg] = useState("5.80");

  const [wovenArea, setWovenArea] = useState("2650");
  const [wovenWidth, setWovenWidth] = useState("58");
  const [wovenWaste, setWovenWaste] = useState("7");
  const [wovenPriceYd, setWovenPriceYd] = useState("2.45");

  // 3. Sewing Thread Consumption State
  const [stitchIdx, setStitchIdx] = useState(3); // Class 514 4-Thread Overlock
  const [seamLenCm, setSeamLenCm] = useState("380");
  const [threadWaste, setThreadWaste] = useState("15");
  const [orderQtyPcs, setOrderQtyPcs] = useState("10000");
  const [coneLengthM, setConeLengthM] = useState("4000");
  const [useChain401Math, setUseChain401Math] = useState(false);
  const [seamThicknessIn, setSeamThicknessIn] = useState("0.08");
  const [seamSpi, setSeamSpi] = useState("10");

  // 4. Reactive Dyeing Recipe State
  const [dyeFabricKg, setDyeFabricKg] = useState("250");
  const [liquorRatio, setLiquorRatio] = useState("8");
  const [shadePct, setShadePct] = useState("2.4");
  const [stockPct, setStockPct] = useState("100");
  const [saltGL, setSaltGL] = useState("60");
  const [sodaAshGL, setSodaAshGL] = useState("15");
  const [causticGL, setCausticGL] = useState("0.5");
  const [auxGL, setAuxGL] = useState("2.0");

  // 5. Textile Testing Lab State (4-Point, Shrinkage, Spirality)
  const [pt1, setPt1] = useState("6");
  const [pt2, setPt2] = useState("3");
  const [pt3, setPt3] = useState("2");
  const [pt4, setPt4] = useState("1");
  const [rollLenYds, setRollLenYds] = useState("110");
  const [rollWidthIn, setRollWidthIn] = useState("62");

  const [lenBefore, setLenBefore] = useState("35");
  const [lenAfter, setLenAfter] = useState("33.8");
  const [widBefore, setWidBefore] = useState("35");
  const [widAfter, setWidAfter] = useState("34.1");
  const [spiralDisp, setSpiralDisp] = useState("1.5");
  const [spiralSeam, setSpiralSeam] = useState("50");

  // 6. Export Carton CBM State
  const [cbmUnit, setCbmUnit] = useState<"cm" | "inch">("cm");
  const [ctnL, setCtnL] = useState("60");
  const [ctnW, setCtnW] = useState("40");
  const [ctnH, setCtnH] = useState("40");
  const [totalCtns, setTotalCtns] = useState("300");

  // 7. Process Flow & Formula Filter
  const [activeSectorId, setActiveSectorId] = useState(TEXFILES_PROCESS_BLUEPRINTS[0].id);
  const [formulaSearch, setFormulaSearch] = useState("");

  // Computed outputs
  const yarnResult = useMemo(
    () => convertYarnCount(Number(yarnInput) || 30, yarnSystem),
    [yarnInput, yarnSystem]
  );

  const knitResult = useMemo(
    () =>
      calculateKnitDozConsumption({
        unit: knitUnit,
        bodyLength: Number(bodyLen) || 0,
        sleeveLength: Number(sleeveLen) || 0,
        lengthAllowance: Number(lenAllow) || 0,
        halfChest: Number(halfChest) || 0,
        widthAllowance: Number(widAllow) || 0,
        gsm: Number(knitGsm) || 0,
        wastagePct: Number(knitWaste) || 0,
        trimFabricKgPerDoz: Number(trimKg) || 0,
      }),
    [knitUnit, bodyLen, sleeveLen, lenAllow, halfChest, widAllow, knitGsm, knitWaste, trimKg]
  );

  const wovenResult = useMemo(
    () =>
      calculateWovenDozConsumption({
        panelAreaSqIn: Number(wovenArea) || 0,
        fabricWidthIn: Number(wovenWidth) || 58,
        wastagePct: Number(wovenWaste) || 0,
      }),
    [wovenArea, wovenWidth, wovenWaste]
  );

  const threadResult = useMemo(() => {
    const selectedStitch = STITCH_THREAD_FACTORS[stitchIdx] || STITCH_THREAD_FACTORS[0];
    const factor = useChain401Math
      ? 4 + 2 * (Number(seamThicknessIn) || 0.08) * (Number(seamSpi) || 10)
      : selectedStitch.defaultFactor;
    const seamM = (Number(seamLenCm) || 0) / 100;
    const netMetersPerPc = seamM * factor;
    const grossMetersPerPc = netMetersPerPc * (1 + (Number(threadWaste) || 0) / 100);
    const totalOrderMeters = grossMetersPerPc * (Number(orderQtyPcs) || 0);
    const conesNeeded = Math.ceil(totalOrderMeters / Math.max(100, Number(coneLengthM) || 4000));
    return {
      factor: Number(factor.toFixed(2)),
      netMetersPerPc: Number(netMetersPerPc.toFixed(2)),
      grossMetersPerPc: Number(grossMetersPerPc.toFixed(2)),
      totalOrderMeters: Math.round(totalOrderMeters),
      conesNeeded,
    };
  }, [stitchIdx, useChain401Math, seamThicknessIn, seamSpi, seamLenCm, threadWaste, orderQtyPcs, coneLengthM]);

  const dyeResult = useMemo(() => {
    const wtKg = Math.max(0, Number(dyeFabricKg) || 0);
    const ml = Math.max(1, Number(liquorRatio) || 8);
    const waterLiters = wtKg * ml;
    const stock = Math.max(0.1, Number(stockPct) || 100);
    const dyePowderKg = (wtKg * (Number(shadePct) || 0)) / 100;
    const dyeStockDoseKgOrL = (wtKg * 1000 * (Number(shadePct) || 0)) / stock / 1000;
    const saltKg = (waterLiters * (Number(saltGL) || 0)) / 1000;
    const sodaKg = (waterLiters * (Number(sodaAshGL) || 0)) / 1000;
    const causticKg = (waterLiters * (Number(causticGL) || 0)) / 1000;
    const auxKg = (waterLiters * (Number(auxGL) || 0)) / 1000;
    return {
      waterLiters: Math.round(waterLiters),
      dyePowderKg: Number(dyePowderKg.toFixed(3)),
      dyeStockDoseKgOrL: Number(dyeStockDoseKgOrL.toFixed(3)),
      saltKg: Number(saltKg.toFixed(2)),
      sodaKg: Number(sodaKg.toFixed(2)),
      causticKg: Number(causticKg.toFixed(2)),
      auxKg: Number(auxKg.toFixed(2)),
    };
  }, [dyeFabricKg, liquorRatio, shadePct, stockPct, saltGL, sodaAshGL, causticGL, auxGL]);

  const fourPointResult = useMemo(() => {
    const totalPts =
      (Number(pt1) || 0) * 1 +
      (Number(pt2) || 0) * 2 +
      (Number(pt3) || 0) * 3 +
      (Number(pt4) || 0) * 4;
    return {
      totalPts,
      ...calculateFourPointScore(totalPts, Number(rollLenYds) || 1, Number(rollWidthIn) || 60),
    };
  }, [pt1, pt2, pt3, pt4, rollLenYds, rollWidthIn]);

  const dimStability = useMemo(() => {
    const lb = Math.max(0.1, Number(lenBefore) || 35);
    const la = Number(lenAfter) || 0;
    const wb = Math.max(0.1, Number(widBefore) || 35);
    const wa = Number(widAfter) || 0;
    const lenShrink = Number((((la - lb) / lb) * 100).toFixed(2));
    const widShrink = Number((((wa - wb) / wb) * 100).toFixed(2));
    const sp = Number(
      (((Number(spiralDisp) || 0) / Math.max(0.1, Number(spiralSeam) || 50)) * 100).toFixed(2)
    );
    return {
      lenShrink,
      widShrink,
      spirality: sp,
      lenPass: Math.abs(lenShrink) <= 5,
      widPass: Math.abs(widShrink) <= 5,
      spiralPass: sp <= 5,
    };
  }, [lenBefore, lenAfter, widBefore, widAfter, spiralDisp, spiralSeam]);

  const cbmResult = useMemo(
    () =>
      calculateCartonCbmAndContainers({
        unit: cbmUnit,
        length: Number(ctnL) || 0,
        width: Number(ctnW) || 0,
        height: Number(ctnH) || 0,
        totalCartons: Number(totalCtns) || 0,
      }),
    [cbmUnit, ctnL, ctnW, ctnH, totalCtns]
  );

  const filteredFormulas = useMemo(() => {
    const q = formulaSearch.trim().toLowerCase();
    if (!q) return TEXFILES_MASTER_FORMULAS;
    return TEXFILES_MASTER_FORMULAS.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.sector.toLowerCase().includes(q) ||
        f.formulaText.toLowerCase().includes(q) ||
        f.rowZeroSyntax.toLowerCase().includes(q)
    );
  }, [formulaSearch]);

  const activeBlueprint =
    TEXFILES_PROCESS_BLUEPRINTS.find((b) => b.id === activeSectorId) ||
    TEXFILES_PROCESS_BLUEPRINTS[0];

  const copyFormula = (formula: string) => {
    navigator.clipboard?.writeText(formula).catch(() => undefined);
    toast.success(`Copied RowZero formula: ${formula}`);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <BookOpen size={17} className="text-blue-600 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900">
              Tools BD — Complete Textile &amp; RMG Engineering Suite
            </h2>
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700">
              6 Sectors · 12 Live RowZero Formulas · BD Factory Standards
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-3xl">
            Unified Bangladesh textile &amp; apparel calculations and SOPs covering Spinning Yarn Count, Knit/Woven Fabric Consumption, Sewing Thread, Reactive Dyeing Recipes, Denim Wash, 4-Point Inspection, Shrinkage/Spirality, Export Carton CBM, and End-to-End Merchandising &amp; LC Processes.
          </p>
        </div>

        <Link
          to="/report-register?view=rowzero"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <span>Use Formulas in RowZero Studio</span>
          <ArrowUpRight size={13} />
        </Link>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 sm:grid-cols-5 gap-1">
        {[
          { id: "calculators" as SubSection, label: "Yarn, Fabric & Thread", icon: Scissors },
          { id: "dyeing-wash" as SubSection, label: "Dyeing & Denim Wash", icon: Droplets },
          { id: "testing-cbm" as SubSection, label: "4-Point, Lab & CBM", icon: ClipboardCheck },
          { id: "process-flows" as SubSection, label: "6-Sector Process Flow", icon: GitBranch },
          { id: "formulas" as SubSection, label: "Master Formula Sheet", icon: Calculator },
        ].map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <tab.icon size={14} className={active ? "text-blue-600" : "text-slate-500"} />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: YARN COUNT + KNIT/WOVEN CONSUMPTION + SEWING THREAD */}
      {section === "calculators" && (
        <div className="space-y-6">
          {/* Yarn Count Converter */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Layers size={15} className="text-blue-600" />
                  Yarn Count System Converter (Ne ↔ Tex ↔ Denier ↔ Nm)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tex = 590.5 ÷ Ne · Denier = 5315 ÷ Ne (= Tex × 9) · Nm = Ne × 1.693
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  value={yarnInput}
                  onChange={(e) => setYarnInput(e.target.value)}
                  className="w-24 px-3 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
                <select
                  value={yarnSystem}
                  onChange={(e) => setYarnSystem(e.target.value as "Ne" | "Tex" | "Denier" | "Nm")}
                  className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Ne">Ne (Cotton Count)</option>
                  <option value="Tex">Tex (g / 1,000m)</option>
                  <option value="Denier">Denier (g / 9,000m)</option>
                  <option value="Nm">Nm (Metric Count)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: "Cotton Count (Ne)", val: `${yarnResult.ne} Ne`, sub: "Indirect · 840 yd/lb" },
                { label: "Tex", val: `${yarnResult.tex} Tex`, sub: "Direct · g/1,000m" },
                { label: "Denier (D)", val: `${yarnResult.denier} D`, sub: "Direct · g/9,000m" },
                { label: "Metric (Nm)", val: `${yarnResult.nm} Nm`, sub: "Indirect · 1,000m/kg" },
                { label: "Decitex (dtex)", val: `${yarnResult.dtex} dtex`, sub: "Direct · g/10,000m" },
              ].map((item) => (
                <div key={item.label} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {item.val}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{item.sub}</p>
                </div>
              ))}
            </div>

            {/* BD Fabric-to-Yarn Reference Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-3 py-2">BD RMG Fabric Type</th>
                    <th className="px-3 py-2">GSM Range</th>
                    <th className="px-3 py-2">Recommended Yarn Count (Ne)</th>
                    <th className="px-3 py-2">Approx. Tex</th>
                    <th className="px-3 py-2">Machine / Gauge</th>
                    <th className="px-3 py-2">Typical Garment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {BD_YARN_FABRIC_REFERENCE.map((r) => (
                    <tr key={r.fabricType} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-semibold text-slate-900">{r.fabricType}</td>
                      <td className="px-3 py-2 font-mono text-slate-700">{r.gsmRange}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-blue-700">{r.typicalCountNe}</td>
                      <td className="px-3 py-2 font-mono text-slate-600">{r.texApprox}</td>
                      <td className="px-3 py-2 text-slate-600">{r.machineGauge}</td>
                      <td className="px-3 py-2 text-slate-600">{r.endUse}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Knit (CM/Inch) & Woven Fabric Consumption Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Knit Consumption */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Knit Garment Consumption (T-Shirt / Polo / Fleece)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tools BD Exact CM (÷10,000,000) &amp; Inch (÷1,550,000) Formula
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setKnitUnit("cm")}
                    className={`px-2.5 py-1 cursor-pointer ${
                      knitUnit === "cm" ? "bg-slate-900 text-white" : "bg-white text-slate-600"
                    }`}
                  >
                    CM
                  </button>
                  <button
                    type="button"
                    onClick={() => setKnitUnit("inch")}
                    className={`px-2.5 py-1 cursor-pointer ${
                      knitUnit === "inch" ? "bg-slate-900 text-white" : "bg-white text-slate-600"
                    }`}
                  >
                    Inch
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                {[
                  { label: `Body Length (${knitUnit})`, val: bodyLen, set: setBodyLen },
                  { label: `Sleeve Len (${knitUnit})`, val: sleeveLen, set: setSleeveLen },
                  { label: `Len Allow (${knitUnit})`, val: lenAllow, set: setLenAllow },
                  { label: `½ Chest (${knitUnit})`, val: halfChest, set: setHalfChest },
                  { label: `Width Allow (${knitUnit})`, val: widAllow, set: setWidAllow },
                  { label: "Fabric GSM", val: knitGsm, set: setKnitGsm },
                  { label: "Wastage (%)", val: knitWaste, set: setKnitWaste },
                  { label: "Trim Rib (kg/Dz)", val: trimKg, set: setTrimKg },
                  { label: "Fabric ($/kg)", val: fabricPriceKg, set: setFabricPriceKg },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
                <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3">
                  <p className="text-[10px] font-semibold text-blue-700">Total (Kg / Doz)</p>
                  <p className="text-lg font-bold font-mono text-blue-950">{knitResult.totalKgPerDoz} kg</p>
                  <p className="text-[10px] text-slate-500">Net: {knitResult.netKgPerDoz} kg</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <p className="text-[10px] font-semibold text-slate-600">Kg / Piece</p>
                  <p className="text-lg font-bold font-mono text-slate-900">{knitResult.kgPerPiece} kg</p>
                  <p className="text-[10px] text-slate-500">{(knitResult.kgPerPiece * 1000).toFixed(0)} g/pc</p>
                </div>
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3">
                  <p className="text-[10px] font-semibold text-emerald-700">Fabric Cost / Dz</p>
                  <p className="text-lg font-bold font-mono text-emerald-950">
                    ${(knitResult.totalKgPerDoz * (Number(fabricPriceKg) || 0)).toFixed(2)}
                  </p>
                  <p className="text-[10px] text-emerald-700">
                    ${((knitResult.totalKgPerDoz * (Number(fabricPriceKg) || 0)) / 12).toFixed(2)} / pc
                  </p>
                </div>
              </div>
            </div>

            {/* Woven Consumption + Sewing Thread */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              {/* Woven */}
              <div className="space-y-3">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Woven Garment Consumption (Shirt / Pant / Jacket)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Yds/Doz = (Total Panel Area sq.in × 12) ÷ (Fabric Width in × 36) + Waste%
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Panel Area (sq.in)
                    </label>
                    <input
                      type="number"
                      value={wovenArea}
                      onChange={(e) => setWovenArea(e.target.value)}
                      className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Fabric Width (in)
                    </label>
                    <input
                      type="number"
                      value={wovenWidth}
                      onChange={(e) => setWovenWidth(e.target.value)}
                      className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Wastage (%)
                    </label>
                    <input
                      type="number"
                      value={wovenWaste}
                      onChange={(e) => setWovenWaste(e.target.value)}
                      className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Price ($/Yd)
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      value={wovenPriceYd}
                      onChange={(e) => setWovenPriceYd(e.target.value)}
                      className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                    <p className="text-[10px] text-slate-500 font-semibold">Yds / Doz</p>
                    <p className="text-base font-bold font-mono text-slate-900">{wovenResult.totalYdsPerDoz} yds</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                    <p className="text-[10px] text-slate-500 font-semibold">Per Piece</p>
                    <p className="text-base font-bold font-mono text-slate-900">
                      {wovenResult.ydsPerPiece} yd / {wovenResult.metersPerPiece}m
                    </p>
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-2.5">
                    <p className="text-[10px] text-emerald-700 font-semibold">Cost / Piece</p>
                    <p className="text-base font-bold font-mono text-emerald-950">
                      ${(wovenResult.ydsPerPiece * (Number(wovenPriceYd) || 0)).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Sewing Thread Calculator */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Sewing Thread Consumption &amp; Cone Planner
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Ratio Method (Class 301–605) or Exact Chainstitch Formula C = 4 + 2ts
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useChain401Math}
                      onChange={(e) => setUseChain401Math(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Use 401 (C=4+2ts)</span>
                  </label>
                </div>

                {useChain401Math ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Thickness (in)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={seamThicknessIn}
                        onChange={(e) => setSeamThicknessIn(e.target.value)}
                        className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">SPI</label>
                      <input
                        type="number"
                        value={seamSpi}
                        onChange={(e) => setSeamSpi(e.target.value)}
                        className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Seam (cm)</label>
                      <input
                        type="number"
                        value={seamLenCm}
                        onChange={(e) => setSeamLenCm(e.target.value)}
                        className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Waste (%)</label>
                      <input
                        type="number"
                        value={threadWaste}
                        onChange={(e) => setThreadWaste(e.target.value)}
                        className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Stitch Class</label>
                      <select
                        value={stitchIdx}
                        onChange={(e) => setStitchIdx(Number(e.target.value))}
                        className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-medium"
                      >
                        {STITCH_THREAD_FACTORS.map((s, idx) => (
                          <option key={s.stitchClass} value={idx}>
                            {s.stitchClass} — {s.machineName} ({s.defaultFactor}×)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Seam (cm)</label>
                      <input
                        type="number"
                        value={seamLenCm}
                        onChange={(e) => setSeamLenCm(e.target.value)}
                        className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-1">Waste (%)</label>
                      <input
                        type="number"
                        value={threadWaste}
                        onChange={(e) => setThreadWaste(e.target.value)}
                        className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Order Qty (pcs)</label>
                    <input
                      type="number"
                      value={orderQtyPcs}
                      onChange={(e) => setOrderQtyPcs(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Cone Len (m)</label>
                    <input
                      type="number"
                      value={coneLengthM}
                      onChange={(e) => setConeLengthM(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-2">
                    <p className="text-[10px] text-blue-700 font-semibold">Meters / Garment</p>
                    <p className="text-sm font-bold font-mono text-blue-950">
                      {threadResult.grossMetersPerPc} m ({threadResult.factor}×)
                    </p>
                  </div>
                  <div className="bg-slate-900 text-white rounded-lg p-2">
                    <p className="text-[10px] text-slate-300 font-semibold">Cones Needed</p>
                    <p className="text-sm font-bold font-mono">
                      {threadResult.conesNeeded.toLocaleString()} cones
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: REACTIVE DYEING RECIPE & DENIM WASH LIBRARY */}
      {section === "dyeing-wash" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Droplets size={15} className="text-blue-600" />
                Reactive Dyeing Batch Recipe &amp; Chemical Dosing Calculator
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Required Dye = (Shade % × Fabric Weight) ÷ Stock % · Salt/Alkali/Aux (kg) = (Water Liters × g/L) ÷ 1,000
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
              {[
                { label: "Fabric Wt (kg)", val: dyeFabricKg, set: setDyeFabricKg },
                { label: "Liquor Ratio (1:X)", val: liquorRatio, set: setLiquorRatio },
                { label: "Shade (%)", val: shadePct, set: setShadePct },
                { label: "Stock Sol (%)", val: stockPct, set: setStockPct },
                { label: "Glauber Salt (g/L)", val: saltGL, set: setSaltGL },
                { label: "Soda Ash (g/L)", val: sodaAshGL, set: setSodaAshGL },
                { label: "Caustic (g/L)", val: causticGL, set: setCausticGL },
                { label: "Aux/Level (g/L)", val: auxGL, set: setAuxGL },
              ].map((item) => (
                <div key={item.label}>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                    {item.label}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={item.val}
                    onChange={(e) => item.set(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
              <div className="bg-sky-50/70 border border-sky-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-sky-700">Total Bath Water</p>
                <p className="text-base font-bold font-mono text-sky-950">{dyeResult.waterLiters.toLocaleString()} L</p>
              </div>
              <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-blue-700">Dye Powder / Stock</p>
                <p className="text-base font-bold font-mono text-blue-950">{dyeResult.dyeStockDoseKgOrL} kg/L</p>
                <p className="text-[10px] text-slate-500">Pure: {dyeResult.dyePowderKg} kg</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-slate-600">Glauber Salt</p>
                <p className="text-base font-bold font-mono text-slate-900">{dyeResult.saltKg} kg</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-slate-600">Soda Ash</p>
                <p className="text-base font-bold font-mono text-slate-900">{dyeResult.sodaKg} kg</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-slate-600">Caustic Soda</p>
                <p className="text-base font-bold font-mono text-slate-900">{dyeResult.causticKg} kg</p>
              </div>
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-emerald-700">Level/Wetting Aux</p>
                <p className="text-base font-bold font-mono text-emerald-950">{dyeResult.auxKg} kg</p>
              </div>
            </div>

            {/* Shade Dosing Matrix */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-3 py-2">Shade Depth</th>
                    <th className="px-3 py-2">Shade %</th>
                    <th className="px-3 py-2">Liquor Ratio</th>
                    <th className="px-3 py-2">Glauber Salt</th>
                    <th className="px-3 py-2">Soda Ash</th>
                    <th className="px-3 py-2">Caustic Soda</th>
                    <th className="px-3 py-2">Soap-Off Spec</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {REACTIVE_DYEING_SHADE_GUIDE.map((row) => (
                    <tr key={row.shadeBand} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-semibold text-slate-900">{row.shadeBand}</td>
                      <td className="px-3 py-2 font-mono text-blue-700 font-semibold">{row.shadePctRange}</td>
                      <td className="px-3 py-2 font-mono">{row.liquorRatio}</td>
                      <td className="px-3 py-2 font-mono">{row.glauberSaltGL}</td>
                      <td className="px-3 py-2 font-mono">{row.sodaAshGL}</td>
                      <td className="px-3 py-2 font-mono">{row.causticGL}</td>
                      <td className="px-3 py-2 text-slate-600">{row.soapingTempC}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Denim Wet & Dry Wash SOP Matrix */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Denim &amp; Garment Wash Wet/Dry Process Reference (Tools BD Standard)
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-3 py-2">Process</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Chemicals / Equipment</th>
                    <th className="px-3 py-2">Temp &amp; Cycle</th>
                    <th className="px-3 py-2">Target Surface Effect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {DENIM_WASH_PROCESSES.map((w) => (
                    <tr key={w.processName} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">{w.processName}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            w.category === "Wet Process"
                              ? "bg-blue-50 border-blue-200 text-blue-700"
                              : "bg-amber-50 border-amber-200 text-amber-800"
                          }`}
                        >
                          {w.category}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{w.keyChemicalsOrTools}</td>
                      <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">{w.tempAndTime}</td>
                      <td className="px-3 py-2 text-slate-600">{w.visualEffect}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: 4-POINT INSPECTION + SHRINKAGE/SPIRALITY + EXPORT CARTON CBM */}
      {section === "testing-cbm" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 4-Point Inspection & Dimensional Stability */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    4-Point Fabric Roll Inspection Grader
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Points/100 yd² = (Total Points × 3,600) ÷ (Length yds × Width inches) · Pass ≤ 40
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border ${
                    fourPointResult.verdict === "PASS"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                      : "bg-rose-50 border-rose-300 text-rose-800"
                  }`}
                >
                  {fourPointResult.verdict === "PASS" ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <AlertTriangle size={13} />
                  )}
                  {fourPointResult.verdict} ({fourPointResult.score} pts)
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs">
                {[
                  { label: "≤3\" (1pt)", val: pt1, set: setPt1 },
                  { label: "3–6\" (2pt)", val: pt2, set: setPt2 },
                  { label: "6–9\" (3pt)", val: pt3, set: setPt3 },
                  { label: ">9\"/Hole (4pt)", val: pt4, set: setPt4 },
                  { label: "Roll Len (yd)", val: rollLenYds, set: setRollLenYds },
                  { label: "Width (in)", val: rollWidthIn, set: setRollWidthIn },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">{f.label}</label>
                    <input
                      type="number"
                      min={0}
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-600 font-mono">
                Total Penalty Points: <strong className="text-slate-900">{fourPointResult.totalPts}</strong> → Score:{" "}
                <strong className="text-blue-700">{fourPointResult.score} points / 100 sq. yds</strong>
              </p>
            </div>

            {/* Shrinkage & Spirality Lab */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Dimensional Shrinkage % &amp; Knit Spirality (Torque) Lab
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Length Before (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={lenBefore}
                    onChange={(e) => setLenBefore(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Length After (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={lenAfter}
                    onChange={(e) => setLenAfter(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div className={`rounded-lg p-2 border ${dimStability.lenPass ? "bg-emerald-50/70 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
                  <p className="text-[10px] font-semibold text-slate-600">Length Shrinkage</p>
                  <p className="text-sm font-bold font-mono text-slate-900">
                    {dimStability.lenShrink}% ({dimStability.lenPass ? "PASS" : "FAIL"})
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Width Before (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={widBefore}
                    onChange={(e) => setWidBefore(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Width After (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={widAfter}
                    onChange={(e) => setWidAfter(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div className={`rounded-lg p-2 border ${dimStability.widPass ? "bg-emerald-50/70 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
                  <p className="text-[10px] font-semibold text-slate-600">Width Shrinkage</p>
                  <p className="text-sm font-bold font-mono text-slate-900">
                    {dimStability.widShrink}% ({dimStability.widPass ? "PASS" : "FAIL"})
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Seam Twist (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={spiralDisp}
                    onChange={(e) => setSpiralDisp(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Seam Length (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={spiralSeam}
                    onChange={(e) => setSpiralSeam(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div className={`rounded-lg p-2 border ${dimStability.spiralPass ? "bg-emerald-50/70 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
                  <p className="text-[10px] font-semibold text-slate-600">Spirality (≤5%)</p>
                  <p className="text-sm font-bold font-mono text-slate-900">
                    {dimStability.spirality}% ({dimStability.spiralPass ? "PASS" : "FAIL"})
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Export Carton CBM & Container Load Planner */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Box size={15} className="text-blue-600" />
                  Export Carton CBM &amp; FCL Container Load Planner
                </h3>
                <p className="text-[11px] text-slate-500">
                  CM: (L × W × H) ÷ 1,000,000 · Inch: (L × W × H) ÷ 61,024
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setCbmUnit("cm")}
                  className={`px-2.5 py-1 cursor-pointer ${
                    cbmUnit === "cm" ? "bg-slate-900 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  CM
                </button>
                <button
                  type="button"
                  onClick={() => setCbmUnit("inch")}
                  className={`px-2.5 py-1 cursor-pointer ${
                    cbmUnit === "inch" ? "bg-slate-900 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  Inch
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">Length ({cbmUnit})</label>
                <input
                  type="number"
                  value={ctnL}
                  onChange={(e) => setCtnL(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">Width ({cbmUnit})</label>
                <input
                  type="number"
                  value={ctnW}
                  onChange={(e) => setCtnW(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">Height ({cbmUnit})</label>
                <input
                  type="number"
                  value={ctnH}
                  onChange={(e) => setCtnH(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">Total Cartons</label>
                <input
                  type="number"
                  value={totalCtns}
                  onChange={(e) => setTotalCtns(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-blue-700">CBM per Carton</p>
                <p className="text-lg font-bold font-mono text-blue-950">{cbmResult.cbmPerCarton} m³</p>
              </div>
              <div className="bg-slate-900 text-white rounded-lg p-3">
                <p className="text-[10px] font-semibold text-slate-300">Total Shipment CBM</p>
                <p className="text-lg font-bold font-mono">{cbmResult.totalCbm} m³</p>
              </div>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3">
              <p className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wide">
                Recommended Container Booking
              </p>
              <p className="text-sm font-bold text-emerald-950 mt-0.5">{cbmResult.recommendedContainer}</p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <p className="text-[10px] font-bold text-slate-500">20ft GP (29 CBM)</p>
                <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {cbmResult.fit20GP.toLocaleString()} ctns
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <p className="text-[10px] font-bold text-slate-500">40ft GP (59 CBM)</p>
                <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {cbmResult.fit40GP.toLocaleString()} ctns
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <p className="text-[10px] font-bold text-slate-500">40ft HC (68 CBM)</p>
                <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {cbmResult.fit40HC.toLocaleString()} ctns
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: 6-SECTOR END-TO-END PROCESS FLOW BLUEPRINTS */}
      {section === "process-flows" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2">
            {TEXFILES_PROCESS_BLUEPRINTS.map((bp) => {
              const active = bp.id === activeBlueprint.id;
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => setActiveSectorId(bp.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-bold">{bp.sector}</p>
                  <p className={`text-[11px] mt-0.5 ${active ? "text-slate-300" : "text-slate-500"}`}>
                    {bp.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">{activeBlueprint.sector}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{activeBlueprint.subtitle}</p>
            </div>

            <div className="space-y-3">
              {activeBlueprint.steps.map((st) => (
                <div
                  key={st.step}
                  className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 flex flex-col sm:flex-row sm:items-start gap-3"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                    {st.step}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-900">{st.stage}</h4>
                      {st.erpRoute && (
                        <Link
                          to={st.erpRoute}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800"
                        >
                          <span>Open ERP Module</span>
                          <ArrowUpRight size={12} />
                        </Link>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{st.keyAction}</p>
                    <p className="text-[11px] font-mono text-emerald-700 font-semibold">
                      Control KPI: {st.controlKpi}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: MASTER FORMULA SHEET (ROWZERO-READY) */}
      {section === "formulas" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Tools BD Master Formula Reference (RowZero Studio Compatible)
              </h3>
              <p className="text-xs text-slate-500">
                Every RowZero formula below runs natively inside Report Register → RowZero Studio
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={formulaSearch}
                onChange={(e) => setFormulaSearch(e.target.value)}
                placeholder="Filter formulas or sectors..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Sector &amp; Formula</th>
                  <th className="px-4 py-2.5">Engineering Formula</th>
                  <th className="px-4 py-2.5">RowZero Live Syntax</th>
                  <th className="px-4 py-2.5">BD Factory Benchmark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFormulas.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {f.sector}
                      </span>
                      <p className="font-bold text-slate-900 mt-1">{f.title}</p>
                    </td>
                    <td className="px-4 py-3 min-w-[260px]">
                      <p className="font-mono text-[11px] text-slate-800">{f.formulaText}</p>
                      <p className="text-[11px] text-slate-500 mt-1">{f.example}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => copyFormula(f.rowZeroSyntax)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 font-mono text-[11px] font-semibold text-blue-800 cursor-pointer"
                        title="Copy formula for RowZero Studio"
                      >
                        <span>{f.rowZeroSyntax}</span>
                        <Copy size={11} />
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                      {f.targetBenchmark}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
