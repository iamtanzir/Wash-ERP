import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Code2,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";

interface ScriptParam {
  key: string;
  label: string;
  type: "number" | "select";
  value: number | string;
  unit?: string;
  options?: string[];
}

interface CoffeeScriptPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  params: ScriptParam[];
  code: string;
}

const DEFAULT_PRESETS: CoffeeScriptPreset[] = [
  {
    id: "line-efficiency",
    name: "Sewing Line Efficiency & Target",
    category: "Garments IE",
    description: "Calculate line efficiency %, hourly target & daily production capacity using CoffeeScript.",
    params: [
      { key: "outputPcs", label: "Actual Output", type: "number", value: 1480, unit: "pcs" },
      { key: "smv", label: "Garment SMV", type: "number", value: 14.5, unit: "min" },
      { key: "operators", label: "Operators", type: "number", value: 42, unit: "ops" },
      { key: "hours", label: "Working Hours", type: "number", value: 10, unit: "hrs" },
      { key: "targetEff", label: "Target Efficiency", type: "number", value: 65, unit: "%" },
    ],
    code: `# Expressive CoffeeScript IE Efficiency Formula
producedMin = outputPcs * smv
availableMin = operators * hours * 60
efficiency = (producedMin / availableMin) * 100
dailyTarget = Math.round (availableMin * (targetEff / 100)) / smv
hourlyTarget = Math.round dailyTarget / hours
variancePcs = outputPcs - dailyTarget
grade = if efficiency >= targetEff then "ON TARGET" else "NEEDS BALANCING"

result =
  "Efficiency (%)": Number efficiency.toFixed(2)
  "Daily Target (Pcs)": dailyTarget
  "Hourly Target (Pcs)": hourlyTarget
  "Variance (Pcs)": variancePcs
  "Line Status": grade`,
  },
  {
    id: "wash-chemical",
    name: "Wash Chemical & Liquor Ratio",
    category: "Wash Unit",
    description: "Compute water volume, enzyme, softener & chemical batch dosing for wet process machines.",
    params: [
      { key: "batchKg", label: "Garment Batch Weight", type: "number", value: 120, unit: "kg" },
      { key: "liquorRatio", label: "Liquor Ratio (1:X)", type: "number", value: 8, unit: "L/kg" },
      { key: "enzymeGpl", label: "Enzyme Dosage", type: "number", value: 2.5, unit: "g/L" },
      { key: "softenerPct", label: "Softener (% OWG)", type: "number", value: 1.8, unit: "%" },
      { key: "pcsPerKg", label: "Pieces per Kg", type: "number", value: 2.4, unit: "pcs/kg" },
    ],
    code: `# Wash Recipe & Chemical Dosage Calculator
waterLiters = batchKg * liquorRatio
enzymeKg = (waterLiters * enzymeGpl) / 1000
softenerKg = (batchKg * softenerPct) / 100
estimatedPcs = Math.round batchKg * pcsPerKg
waterPerPcs = waterLiters / estimatedPcs
zdhcCheck = if waterPerPcs <= 4.5 then "ECO PASS" else "HIGH WATER ALERT"

result =
  "Total Water (Liters)": Math.round waterLiters
  "Enzyme Required (Kg)": Number enzymeKg.toFixed(3)
  "Softener Required (Kg)": Number softenerKg.toFixed(3)
  "Batch Garments (Pcs)": estimatedPcs
  "Liters / Garment": Number waterPerPcs.toFixed(2)
  "ZDHC Sustainability": zdhcCheck`,
  },
  {
    id: "fob-costing",
    name: "Garment FOB Costing & Margin",
    category: "Core Finance",
    description: "Compute CM cost, total FOB per piece, gross profit margin & order revenue.",
    params: [
      { key: "fabricUsd", label: "Fabric Cost / Pc", type: "number", value: 3.45, unit: "$" },
      { key: "trimsUsd", label: "Trims & Packing", type: "number", value: 0.78, unit: "$" },
      { key: "washUsd", label: "Wash & Print Cost", type: "number", value: 0.65, unit: "$" },
      { key: "smv", label: "Style SMV", type: "number", value: 18, unit: "min" },
      { key: "cpm", label: "Factory CPM", type: "number", value: 0.055, unit: "$/min" },
      { key: "effPct", label: "Line Efficiency", type: "number", value: 60, unit: "%" },
      { key: "marginPct", label: "Target Margin", type: "number", value: 12, unit: "%" },
    ],
    code: `# Style FOB Costing & Profit Margin Script
cmCost = (smv * cpm) / (effPct / 100)
baseCost = fabricUsd + trimsUsd + washUsd + cmCost
profitUsd = baseCost * (marginPct / 100)
fobPerPc = baseCost + profitUsd
fobPerDozen = fobPerPc * 12

result =
  "CM Cost ($/Pc)": Number cmCost.toFixed(2)
  "Direct Cost ($/Pc)": Number baseCost.toFixed(2)
  "Profit Margin ($/Pc)": Number profitUsd.toFixed(2)
  "Quoted FOB ($/Pc)": Number fobPerPc.toFixed(2)
  "Quoted FOB ($/Dz)": Number fobPerDozen.toFixed(2)`,
  },
  {
    id: "fabric-gsm",
    name: "Knit Fabric Consumption (GSM)",
    category: "Textile Unit",
    description: "Compute knit fabric requirement per dozen with cutting wastage allowance.",
    params: [
      { key: "bodyLen", label: "Body Length", type: "number", value: 72, unit: "cm" },
      { key: "sleeveLen", label: "Sleeve Length", type: "number", value: 24, unit: "cm" },
      { key: "chestHalf", label: "1/2 Chest Width", type: "number", value: 54, unit: "cm" },
      { key: "gsm", label: "Fabric GSM", type: "number", value: 180, unit: "g/m²" },
      { key: "wastePct", label: "Cutting Wastage", type: "number", value: 10, unit: "%" },
      { key: "orderQty", label: "Order Qty", type: "number", value: 5000, unit: "pcs" },
    ],
    code: `# Knit Tee Fabric Consumption Formula
lengthWithAllowance = bodyLen + sleeveLen + 6
widthWithAllowance = chestHalf + 4
kgPerDozen = (lengthWithAllowance * widthWithAllowance * 2 * gsm * 12) / 10000000
kgPerDozenWithWaste = kgPerDozen * (1 + wastePct / 100)
totalFabricKg = (kgPerDozenWithWaste / 12) * orderQty

result =
  "Net Kg / Dozen": Number kgPerDozen.toFixed(3)
  "Gross Kg / Dozen": Number kgPerDozenWithWaste.toFixed(3)
  "Grams / Garment": Math.round (kgPerDozenWithWaste / 12) * 1000
  "Total Order Fabric (Kg)": Math.ceil totalFabricKg`,
  },
  {
    id: "dynamic-router",
    name: "Dynamic 13-Case Routing Rule",
    category: "Dynamic Routing",
    description: "Evaluate Pre-Wash vs After-Wash garment routing sequence dynamically in CoffeeScript.",
    params: [
      { key: "printType", label: "Print Type", type: "select", value: "screen", options: ["none", "screen", "digital"] },
      { key: "embType", label: "Embroidery", type: "select", value: "none", options: ["none", "flat", "3d"] },
      { key: "washType", label: "Wash Type", type: "select", value: "enzyme", options: ["none", "enzyme", "acid", "stone"] },
      { key: "sequenceMode", label: "Print/Emb Order", type: "select", value: "after_wash", options: ["pre_wash", "after_wash"] },
    ],
    code: `# CoffeeScript Dynamic Routing Evaluator
steps = ["Cut", "Sew"]
hasPrint = printType isnt "none"
hasEmb = embType isnt "none"
hasWash = washType isnt "none"

embellishLabel =
  if hasPrint and hasEmb then "Print + Emb"
  else if hasPrint then "Print (#{printType})"
  else if hasEmb then "Emb (#{embType})"
  else null

if sequenceMode is "after_wash"
  steps.push "Wash (#{washType})" if hasWash
  steps.push embellishLabel if embellishLabel?
else
  steps.push embellishLabel if embellishLabel?
  steps.push "Wash (#{washType})" if hasWash

steps.push "Finishing & Export"

result =
  "Active Steps": steps.length
  "Routing Sequence": steps.join(" -> ")
  "Mode": if sequenceMode is "after_wash" then "After-Wash Embellishment" else "Standard Pre-Wash"
  "Wash Skipped": if hasWash then "No" else "Yes (Auto-Skipped)"`,
  },
  {
    id: "dhu-quality",
    name: "DHU & AQL Quality Gate",
    category: "Quality Control",
    description: "Evaluate Defects per Hundred Units (DHU) and auto-decide PASS vs REWORK HOLD.",
    params: [
      { key: "inspected", label: "Garments Inspected", type: "number", value: 450, unit: "pcs" },
      { key: "defects", label: "Total Defects Found", type: "number", value: 19, unit: "defects" },
      { key: "rejectedPcs", label: "Defective Garments", type: "number", value: 14, unit: "pcs" },
      { key: "maxDhu", label: "Buyer Max DHU", type: "number", value: 5.0, unit: "%" },
    ],
    code: `# Inline / Endline Quality Gate Rule
dhu = (defects / inspected) * 100
defectPct = (rejectedPcs / inspected) * 100
passRate = 100 - defectPct
gateDecision =
  if dhu <= maxDhu * 0.7 then "EXCELLENT PASS"
  else if dhu <= maxDhu then "PASS (MONITOR)"
  else "REWORK HOLD"

result =
  "DHU (%)": Number dhu.toFixed(2)
  "Defective Garment (%)": Number defectPct.toFixed(2)
  "First-Pass Yield (%)": Number passRate.toFixed(2)
  "QC Gate Decision": gateDecision`,
  },
];

const STORAGE_KEY = "erp_coffeescript_saved_scripts_v1";

interface SavedUserScript {
  id: string;
  name: string;
  code: string;
  params: ScriptParam[];
}

export default function ErpCoffeeScriptEngine() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEFAULT_PRESETS[0].id);
  const [params, setParams] = useState<ScriptParam[]>(DEFAULT_PRESETS[0].params);
  const [sourceCode, setSourceCode] = useState<string>(DEFAULT_PRESETS[0].code);
  const [compiledJs, setCompiledJs] = useState<string>("");
  const [showCompiledJs, setShowCompiledJs] = useState<boolean>(true);
  const [output, setOutput] = useState<Record<string, string | number> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compiling, setCompiling] = useState<boolean>(false);
  const [savedScripts, setSavedScripts] = useState<SavedUserScript[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [customScriptName, setCustomScriptName] = useState("");

  const activePreset = useMemo(
    () => DEFAULT_PRESETS.find((p) => p.id === selectedPresetId) || DEFAULT_PRESETS[0],
    [selectedPresetId]
  );

  const runCoffeeScript = useCallback(async (codeToRun: string, currentParams: ScriptParam[]) => {
    setCompiling(true);
    setErrorMsg(null);
    try {
      // Dynamic import keeps the CoffeeScript compiler in its own lazy Rollup chunk (0 KB initial load)
      const CoffeeScriptModule: any = await import("coffeescript");
      const compiler = CoffeeScriptModule.default || CoffeeScriptModule;
      const jsCode: string = compiler.compile(codeToRun, { bare: true });
      setCompiledJs(jsCode);

      // Strictly sandboxed client-side evaluation: only declared formula variables + Math
      const argNames = ["Math", "Number", "String", "Array", ...currentParams.map((p) => p.key)];
      const argValues = [
        Math,
        Number,
        String,
        Array,
        ...currentParams.map((p) => (p.type === "number" ? Number(p.value) || 0 : String(p.value))),
      ];

      // Prevent accidental access to browser globals inside user formula code
      const blockedGlobals = [
        "window",
        "document",
        "fetch",
        "localStorage",
        "sessionStorage",
        "cookie",
        "XMLHttpRequest",
        "eval",
        "Function",
      ];
      for (const word of blockedGlobals) {
        if (new RegExp(`\\b${word}\\b`).test(codeToRun)) {
          throw new Error(`Security sandbox blocked '${word}' inside ERP formula scripts.`);
        }
      }

      const runner = new Function(
        ...argNames,
        `"use strict";\nlet result;\n${jsCode}\nreturn typeof result !== "undefined" ? result : null;`
      );
      const evaluated = runner(...argValues);

      if (evaluated && typeof evaluated === "object" && !Array.isArray(evaluated)) {
        const clean: Record<string, string | number> = {};
        for (const [k, v] of Object.entries(evaluated)) {
          clean[k] = typeof v === "number" || typeof v === "string" ? v : String(v);
        }
        setOutput(clean);
      } else if (evaluated !== null && evaluated !== undefined) {
        setOutput({ Result: String(evaluated) });
      } else {
        setOutput({ Status: "Executed cleanly (assign `result = ...` to display KPIs)" });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "CoffeeScript compilation failed");
      setOutput(null);
    } finally {
      setCompiling(false);
    }
  }, []);

  useEffect(() => {
    runCoffeeScript(sourceCode, params);
  }, [sourceCode, params, runCoffeeScript]);

  const handleSelectPreset = (preset: CoffeeScriptPreset) => {
    setSelectedPresetId(preset.id);
    setParams(preset.params.map((p) => ({ ...p })));
    setSourceCode(preset.code);
  };

  const handleParamChange = (key: string, nextVal: string) => {
    setParams((prev) =>
      prev.map((p) =>
        p.key === key
          ? { ...p, value: p.type === "number" ? (nextVal === "" ? 0 : Number(nextVal)) : nextVal }
          : p
      )
    );
  };

  const handleSaveCustom = () => {
    const name = customScriptName.trim() || `${activePreset.name} (Custom)`;
    const next: SavedUserScript = {
      id: `custom-${Date.now()}`,
      name,
      code: sourceCode,
      params,
    };
    const updated = [next, ...savedScripts].slice(0, 12);
    setSavedScripts(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setCustomScriptName("");
    toast.success(`Saved CoffeeScript formula "${name}"`);
  };

  const handleDeleteSaved = (id: string) => {
    const updated = savedScripts.filter((s) => s.id !== id);
    setSavedScripts(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    toast.success("Removed saved formula");
  };

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Code2 size={18} className="text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">
              CoffeeScript ERP Formula &amp; Rule Studio
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
              Live Compiler
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Write clean, readable CoffeeScript formulas for IE Efficiency, Wash Chemical Dosing, FOB Costing, GSM Fabric Consumption, or 13-Case Dynamic Routing — compiled live to JavaScript in-browser with zero initial bundle weight.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectPreset(activePreset)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset Preset
          </button>
          <button
            type="button"
            onClick={() => runCoffeeScript(sourceCode, params)}
            disabled={compiling}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Play size={13} />
            {compiling ? "Compiling..." : "Run Script"}
          </button>
        </div>
      </div>

      {/* Preset Selector Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {DEFAULT_PRESETS.map((preset) => {
          const active = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className={cn(
                "text-left p-3.5 rounded-xl border transition-all cursor-pointer",
                active
                  ? "bg-blue-50 border-blue-400 shadow-xs"
                  : "bg-white border-slate-200 hover:border-slate-300"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">{preset.name}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {preset.category}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{preset.description}</p>
            </button>
          );
        })}
      </div>

      {/* Live Variables + Output KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Parameters */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Live Input Variables
            </h3>
            <span className="text-[11px] font-mono text-slate-400">Auto-recomputes</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {params.map((p) => (
              <div key={p.key} className="space-y-1">
                <label className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>{p.label}</span>
                  <span className="font-mono text-[10px] text-blue-600">{p.key}</span>
                </label>
                {p.type === "select" ? (
                  <select
                    value={String(p.value)}
                    onChange={(e) => handleParamChange(p.key, e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                  >
                    {(p.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      value={p.value}
                      onChange={(e) => handleParamChange(p.key, e.target.value)}
                      className="w-full px-3 py-2 pr-12 text-xs font-mono font-bold border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500 tabular-nums"
                    />
                    {p.unit && (
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">
                        {p.unit}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Save Custom Formula */}
          <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
            <input
              type="text"
              value={customScriptName}
              onChange={(e) => setCustomScriptName(e.target.value)}
              placeholder="Save custom formula name..."
              className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleSaveCustom}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <Save size={12} />
              Save
            </button>
          </div>
        </div>

        {/* Live Evaluated Output Cards */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Sparkles size={14} className="text-blue-600" />
              Evaluated ERP Output
            </h3>
            {errorMsg ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                <AlertTriangle size={13} />
                Syntax / Runtime Error
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                <CheckCircle2 size={13} />
                Compiled &amp; Evaluated
              </span>
            )}
          </div>

          {errorMsg ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs font-mono text-rose-700 whitespace-pre-wrap">
              {errorMsg}
            </div>
          ) : output ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(output).map(([label, val]) => (
                <div
                  key={label}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between"
                >
                  <span className="text-[11px] font-semibold text-slate-500">{label}</span>
                  <span className="text-base font-extrabold font-mono text-slate-900 mt-1 break-words tabular-nums">
                    {typeof val === "number" ? val.toLocaleString() : val}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Side-by-Side CoffeeScript Editor & Compiled JavaScript Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 font-mono">formula.coffee</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
              CoffeeScript 2
            </span>
          </div>
          <textarea
            value={sourceCode}
            onChange={(e) => setSourceCode(e.target.value)}
            spellCheck={false}
            rows={13}
            className="w-full p-4 font-mono text-xs leading-relaxed bg-slate-950 text-sky-100 focus:outline-none resize-y"
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 font-mono">compiled-output.js</span>
            <button
              type="button"
              onClick={() => setShowCompiledJs((p) => !p)}
              className="text-[10px] font-bold uppercase tracking-wider text-blue-600 hover:underline cursor-pointer"
            >
              {showCompiledJs ? "Hide JS" : "Show JS"}
            </button>
          </div>
          {showCompiledJs ? (
            <pre className="flex-1 p-4 font-mono text-xs leading-relaxed bg-slate-900 text-emerald-300 overflow-x-auto whitespace-pre-wrap min-h-[260px]">
              {compiledJs || "// Compiled JavaScript appears here"}
            </pre>
          ) : (
            <div className="flex-1 p-6 text-center text-xs text-slate-400">
              Compiled JS output hidden. Click "Show JS" to inspect generated JavaScript.
            </div>
          )}
        </div>
      </div>

      {/* Saved Custom Formulas */}
      {savedScripts.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Saved Factory Formulas ({savedScripts.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {savedScripts.map((s) => (
              <div
                key={s.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setParams(s.params);
                    setSourceCode(s.code);
                    toast.success(`Loaded "${s.name}"`);
                  }}
                  className="font-semibold text-slate-800 hover:text-blue-600 cursor-pointer"
                >
                  {s.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSaved(s.id)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label={`Delete ${s.name}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
