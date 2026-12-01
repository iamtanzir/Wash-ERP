/**
 * RowZero-Inspired High-Performance Spreadsheet, Formula, Data Table & Pivot Engine
 * - Safe recursive-descent formula engine (40+ Excel & Garment/RMG functions, zero eval)
 * - Multi-format data import: XLSX, CSV, TSV, TXT, Apache Parquet (.parquet), JSONL, JSON
 * - Multi-format export: RowZero-ready Apache Parquet (.parquet), JSONL, CSV, XLSX
 * - Reactive Pivot Table engine (Compact, Tabular, Data Table modes) + Computed Columns
 */

import Papa from "papaparse";
import * as XLSX from "xlsx";
import { parquetMetadataAsync, parquetReadObjects, type AsyncBuffer } from "hyparquet";
import { compressors as parquetCompressors } from "hyparquet-compressors";
import { parquetWriteBuffer, type BasicType, type ColumnSource } from "hyparquet-writer";

export type CellScalar = string | number | boolean | null;
export type DataRow = Record<string, CellScalar>;

export interface ComputedColumnDef {
  id: string;
  name: string;
  formula: string;
  format?: "auto" | "number" | "percent" | "currency" | "text";
}

export interface RowZeroDataset {
  id: string;
  name: string;
  source: "erp" | "import" | "benchmark";
  module?: string;
  description?: string;
  columns: string[];
  rows: DataRow[];
  loadedAt: string;
  loadTimeMs: number;
  computedColumns: ComputedColumnDef[];
}

export type PivotAggregation = "SUM" | "AVG" | "COUNT" | "MIN" | "MAX" | "UNIQUE";
export type PivotDisplayMode = "compact" | "tabular" | "datatable";

export interface PivotConfig {
  rowField: string;
  columnField: string; // "" for none
  valueField: string;
  aggregation: PivotAggregation;
  mode: PivotDisplayMode;
}

export interface PivotResult {
  rowField: string;
  columnField: string;
  valueField: string;
  aggregation: PivotAggregation;
  columnKeys: string[];
  rows: Array<{
    rowKey: string;
    cells: Record<string, number>;
    total: number;
    recordCount: number;
  }>;
  columnTotals: Record<string, number>;
  grandTotal: number;
  chartData: Array<Record<string, string | number>>;
}

export interface FormulaCatalogItem {
  name: string;
  category: "Math & Stats" | "Logic & Lookup" | "Text & Date" | "Garment & RMG";
  syntax: string;
  example: string;
  description: string;
}

export const ROWZERO_FORMULA_CATALOG: FormulaCatalogItem[] = [
  { name: "SUM", category: "Math & Stats", syntax: "=SUM(col_or_nums)", example: "=SUM(order_qty)", description: "Sum a column or list of numbers" },
  { name: "AVERAGE", category: "Math & Stats", syntax: "=AVERAGE(col_or_nums)", example: "=AVERAGE(order_qty)", description: "Arithmetic mean across rows or values" },
  { name: "MEDIAN", category: "Math & Stats", syntax: "=MEDIAN(col_or_nums)", example: "=MEDIAN(order_qty)", description: "Middle value across a column or list" },
  { name: "PERCENTILE", category: "Math & Stats", syntax: "=PERCENTILE(col, k)", example: "=PERCENTILE(order_qty, 0.9)", description: "k-th percentile across numeric column (0–1)" },
  { name: "STDEV", category: "Math & Stats", syntax: "=STDEV(col_or_nums)", example: "=STDEV(order_qty)", description: "Sample standard deviation" },
  { name: "MIN", category: "Math & Stats", syntax: "=MIN(col_or_nums)", example: "=MIN(order_qty)", description: "Smallest numeric value" },
  { name: "MAX", category: "Math & Stats", syntax: "=MAX(col_or_nums)", example: "=MAX(order_qty)", description: "Largest numeric value" },
  { name: "COUNT", category: "Math & Stats", syntax: "=COUNT(col)", example: "=COUNT(order_qty)", description: "Count numeric entries" },
  { name: "COUNTA", category: "Math & Stats", syntax: "=COUNTA(col)", example: "=COUNTA(buyer)", description: "Count non-empty values" },
  { name: "UNIQUE", category: "Math & Stats", syntax: "=UNIQUE(col)", example: "=UNIQUE(buyer)", description: "Count distinct values in a column" },
  { name: "RANK", category: "Math & Stats", syntax: "=RANK(val, col)", example: "=RANK([actualProd], actualProd)", description: "Rank a value descending within a column" },
  { name: "ROUND", category: "Math & Stats", syntax: "=ROUND(val, digits)", example: "=ROUND(1207/2500*100, 2)", description: "Round to decimal precision" },
  { name: "CEILING", category: "Math & Stats", syntax: "=CEILING(val, sig)", example: "=CEILING(1243, 24)", description: "Round up to nearest carton/pack multiple" },
  { name: "FLOOR", category: "Math & Stats", syntax: "=FLOOR(val, sig)", example: "=FLOOR(1243, 24)", description: "Round down to nearest multiple" },
  { name: "PCT", category: "Math & Stats", syntax: "=PCT(part, total)", example: "=PCT(18500, 25000)", description: "Percentage ratio (part / total * 100)" },
  { name: "ABS", category: "Math & Stats", syntax: "=ABS(val)", example: "=ABS(-420)", description: "Absolute numeric value" },
  { name: "SQRT", category: "Math & Stats", syntax: "=SQRT(val)", example: "=SQRT(144)", description: "Square root" },
  { name: "POWER", category: "Math & Stats", syntax: "=POWER(base, exp)", example: "=POWER(2, 8)", description: "Exponentiation" },
  { name: "XLOOKUP", category: "Logic & Lookup", syntax: '=XLOOKUP(key, searchCol, returnCol, fallback)', example: '=XLOOKUP("H&M", buyer, order_qty, 0)', description: "Modern Excel/RowZero exact lookup across columns" },
  { name: "VLOOKUP", category: "Logic & Lookup", syntax: '=VLOOKUP(key, searchCol, returnCol)', example: '=VLOOKUP("H&M", buyer, status)', description: "Lookup matching row value from another column" },
  { name: "IF", category: "Logic & Lookup", syntax: "=IF(cond, trueVal, falseVal)", example: '=IF([wip] > 500, "Bottleneck", "On Track")', description: "Conditional branch for row or sheet formulas" },
  { name: "IFS", category: "Logic & Lookup", syntax: "=IFS(c1, v1, c2, v2, ...)", example: '=IFS([actualEffPct]>=75,"A", [actualEffPct]>=60,"B", 1,"C")', description: "Multi-branch conditional evaluation" },
  { name: "SWITCH", category: "Logic & Lookup", syntax: '=SWITCH(expr, k1, v1, ..., fallback)', example: '=SWITCH([status], "Closed", 100, "Running", 50, 0)', description: "Match expression against multiple cases" },
  { name: "AND", category: "Logic & Lookup", syntax: "=AND(cond1, cond2, ...)", example: "=AND(10 > 5, 20 >= 20)", description: "TRUE if all conditions are true" },
  { name: "OR", category: "Logic & Lookup", syntax: "=OR(cond1, cond2, ...)", example: "=OR(10 > 50, 20 >= 20)", description: "TRUE if any condition is true" },
  { name: "NOT", category: "Logic & Lookup", syntax: "=NOT(cond)", example: "=NOT(0)", description: "Invert boolean condition" },
  { name: "SUMIF", category: "Logic & Lookup", syntax: '=SUMIF(col, "match", sumCol)', example: '=SUMIF(buyer, "H&M", order_qty)', description: "Conditional column sum across dataset" },
  { name: "SUMIFS", category: "Logic & Lookup", syntax: '=SUMIFS(sumCol, col1, c1, col2, c2)', example: '=SUMIFS(order_qty, buyer, "H&M", status, "Running")', description: "Multi-criteria conditional sum" },
  { name: "COUNTIF", category: "Logic & Lookup", syntax: '=COUNTIF(col, "match")', example: '=COUNTIF(status, "Running")', description: "Count rows matching condition" },
  { name: "COUNTIFS", category: "Logic & Lookup", syntax: '=COUNTIFS(col1, c1, col2, c2)', example: '=COUNTIFS(buyer, "H&M", status, "Running")', description: "Multi-criteria conditional row count" },
  { name: "AVERAGEIF", category: "Logic & Lookup", syntax: '=AVERAGEIF(col, "match", avgCol)', example: '=AVERAGEIF(status, "Running", order_qty)', description: "Conditional average across dataset" },
  { name: "AVERAGEIFS", category: "Logic & Lookup", syntax: '=AVERAGEIFS(avgCol, col1, c1, col2, c2)', example: '=AVERAGEIFS(order_qty, buyer, "H&M")', description: "Multi-criteria conditional average" },
  { name: "IFERROR", category: "Logic & Lookup", syntax: "=IFERROR(expr, fallback)", example: "=IFERROR([total_delivered]/[order_qty], 0)", description: "Return fallback if formula errors" },
  { name: "CONCAT", category: "Text & Date", syntax: "=CONCAT(a, b, ...)", example: '=CONCAT([buyer], " - ", [style_no])', description: "Join text or column values" },
  { name: "TEXTJOIN", category: "Text & Date", syntax: '=TEXTJOIN(delim, ignoreEmpty, a, b)', example: '=TEXTJOIN(" / ", 1, [buyer], [style_no])', description: "Join values with custom delimiter" },
  { name: "PROPER", category: "Text & Date", syntax: "=PROPER(text)", example: '=PROPER("garments unit")', description: "Capitalize each word (Title Case)" },
  { name: "UPPER", category: "Text & Date", syntax: "=UPPER(text)", example: "=UPPER([buyer])", description: "Convert string to uppercase" },
  { name: "LOWER", category: "Text & Date", syntax: "=LOWER(text)", example: "=LOWER([status])", description: "Convert string to lowercase" },
  { name: "MID", category: "Text & Date", syntax: "=MID(text, start, count)", example: '=MID("SO-HM-9042", 4, 2)', description: "Extract substring (1-based start)" },
  { name: "SUBSTITUTE", category: "Text & Date", syntax: '=SUBSTITUTE(text, old, new)', example: '=SUBSTITUTE("Line-01", "-", " ")', description: "Replace text occurrences" },
  { name: "LEFT", category: "Text & Date", syntax: "=LEFT(text, n)", example: "=LEFT([file_no], 6)", description: "First n characters" },
  { name: "LEN", category: "Text & Date", syntax: "=LEN(text)", example: "=LEN([style_no])", description: "Character length" },
  { name: "TODAY", category: "Text & Date", syntax: "=TODAY()", example: "=TODAY()", description: "Current ISO date (YYYY-MM-DD)" },
  { name: "DATEDIF", category: "Text & Date", syntax: '=DATEDIF(startDate, endDate, "D")', example: '=DATEDIF("2026-11-01", "2026-11-26", "D")', description: "Days/Months/Years between two dates" },
  { name: "EFF", category: "Garment & RMG", syntax: "=EFF(pcs, smv, operators, mins)", example: "=EFF(1250, 8.5, 32, 480)", description: "Sewing Line Efficiency %" },
  { name: "DHU", category: "Garment & RMG", syntax: "=DHU(defects, inspected)", example: "=DHU(18, 600)", description: "Defects per Hundred Units (QC)" },
  { name: "CMT", category: "Garment & RMG", syntax: "=CMT(smv, cpm, effPct)", example: "=CMT(14.5, 0.048, 68)", description: "Cut-Make-Trim Cost per garment (USD)" },
  { name: "MARGIN", category: "Garment & RMG", syntax: "=MARGIN(fobUsd, costUsd)", example: "=MARGIN(8.50, 7.12)", description: "Order Gross Profit Margin %" },
  { name: "FOB", category: "Garment & RMG", syntax: "=FOB(fabric, trim, cm, wash, marginPct)", example: "=FOB(3.85, 0.68, 1.74, 0.85, 16)", description: "Calculate quoted FOB price with margin %" },
  { name: "CHEM", category: "Garment & RMG", syntax: "=CHEM(dryKg, liquorRatio, gPerL)", example: "=CHEM(120, 8, 2.5)", description: "Wash Chemical Requirement (Kg)" },
  { name: "OWG", category: "Garment & RMG", syntax: "=OWG(dryKg, pctOwg)", example: "=OWG(120, 1.8)", description: "Chemical Weight by % OWG (Kg)" },
  { name: "KNITCONS", category: "Garment & RMG", syntax: "=KNITCONS(lenCm, chestCm, gsm, wastePct)", example: "=KNITCONS(74, 56, 180, 8)", description: "Knit Fabric Consumption (Kg/Dz)" },
  { name: "BDOT", category: "Garment & RMG", syntax: "=BDOT(basicBdt, otHours)", example: "=BDOT(7800, 2)", description: "BD Labor Law Sec 108 Overtime (BDT)" },
  { name: "BDWAGE", category: "Garment & RMG", syntax: "=BDWAGE(basicBdt)", example: "=BDWAGE(7800)", description: "BD RMG Gross Wage Calculator (BDT)" },
  { name: "NE_TO_TEX", category: "Garment & RMG", syntax: "=NE_TO_TEX(ne)", example: "=NE_TO_TEX(30)", description: "Tools BD: Cotton Count (Ne) to Tex (590.5 / Ne)" },
  { name: "TEX_TO_NE", category: "Garment & RMG", syntax: "=TEX_TO_NE(tex)", example: "=TEX_TO_NE(19.68)", description: "Tools BD: Tex to Cotton Count Ne (590.5 / Tex)" },
  { name: "NE_TO_DENIER", category: "Garment & RMG", syntax: "=NE_TO_DENIER(ne)", example: "=NE_TO_DENIER(30)", description: "Tools BD: Cotton Count (Ne) to Denier (5315 / Ne)" },
  { name: "NE_TO_NM", category: "Garment & RMG", syntax: "=NE_TO_NM(ne)", example: "=NE_TO_NM(30)", description: "Tools BD: Cotton Count (Ne) to Metric Count Nm" },
  { name: "KNIT_DOZ", category: "Garment & RMG", syntax: "=KNIT_DOZ(bodyCm, sleeveCm, halfChestCm, gsm, wastePct, trimKg)", example: "=KNIT_DOZ(74, 24, 54, 160, 10, 0.15)", description: "Tools BD: Knit T-Shirt Consumption (Kg/Doz)" },
  { name: "WOVEN_DOZ", category: "Garment & RMG", syntax: "=WOVEN_DOZ(panelAreaSqIn, widthIn, wastePct)", example: "=WOVEN_DOZ(2650, 58, 7)", description: "Tools BD: Woven Shirt/Pant Consumption (Yds/Doz)" },
  { name: "THREAD_CONS", category: "Garment & RMG", syntax: "=THREAD_CONS(seamCm, stitchFactor, wastePct)", example: "=THREAD_CONS(380, 19, 15)", description: "Tools BD: Sewing Thread Consumption (Meters/Pc)" },
  { name: "DYE_DOSE", category: "Garment & RMG", syntax: "=DYE_DOSE(fabricKg, shadePct, stockPct)", example: "=DYE_DOSE(250, 2.5, 100)", description: "Tools BD: Reactive Dye Recipe Dose (Kg/L)" },
  { name: "FOUR_POINT", category: "Garment & RMG", syntax: "=FOUR_POINT(totalPoints, lengthYds, widthIn)", example: "=FOUR_POINT(24, 100, 60)", description: "Tools BD: 4-Point Fabric Inspection Score / 100 sq. yds" },
  { name: "SHRINKAGE", category: "Garment & RMG", syntax: "=SHRINKAGE(beforeCm, afterCm)", example: "=SHRINKAGE(35, 33.8)", description: "Tools BD: Fabric Dimensional Shrinkage %" },
  { name: "SPIRALITY", category: "Garment & RMG", syntax: "=SPIRALITY(displacementCm, seamLenCm)", example: "=SPIRALITY(1.6, 50)", description: "Tools BD: Knit Fabric Spirality / Torque %" },
  { name: "CARTON_CBM", category: "Garment & RMG", syntax: "=CARTON_CBM(lenCm, widCm, hgtCm, cartons)", example: "=CARTON_CBM(60, 40, 40, 300)", description: "Tools BD: Export Carton Total CBM (m³)" },
];

export function normalizeCellScalar(val: unknown): CellScalar {
  if (val === null || val === undefined) return null;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "bigint") return Number(val);
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed === "") return "";
    return val;
  }
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export function coerceNumeric(val: unknown): number | null {
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "string") {
    const cleaned = val.trim().replace(/,/g, "").replace(/%$/, "").replace(/^\$/, "");
    if (!cleaned) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

// ============================================================================
// SAFE FORMULA ENGINE (No eval / No Function)
// ============================================================================

function splitFormulaArgs(argStr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuote: '"' | "'" | null = null;
  let current = "";
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (inQuote) {
      if (ch === inQuote && argStr[i - 1] !== "\\") {
        inQuote = null;
      }
      current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      current += ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);

    if ((ch === "," || ch === ";") && depth === 0) {
      args.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim() !== "") args.push(current.trim());
  return args;
}

function unquoteString(s: string): string | null {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return null;
}

function extractColumnNumbers(colName: string, rows: DataRow[]): number[] {
  const clean = colName.replace(/^\[|\]$/g, "").trim();
  const out: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const n = coerceNumeric(rows[i]?.[clean]);
    if (n !== null) out.push(n);
  }
  return out;
}

function evaluateSafeArithmetic(expr: string): number {
  const cleaned = expr.replace(/\s+/g, "").replace(/(\d+(?:\.\d+)?)%/g, "($1/100)");
  if (!cleaned) throw new Error("#VALUE!");
  let pos = 0;

  const peek = () => cleaned[pos] || "";

  function parseExpr(): number {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = cleaned[pos++];
      const r = parseTerm();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  function parseTerm(): number {
    let v = parsePow();
    while (peek() === "*" || peek() === "/") {
      const op = cleaned[pos++];
      const r = parsePow();
      if (op === "/") {
        if (r === 0) throw new Error("#DIV/0!");
        v /= r;
      } else {
        v *= r;
      }
    }
    return v;
  }

  function parsePow(): number {
    let v = parseFactor();
    while (peek() === "^") {
      pos++;
      const r = parseFactor();
      v = Math.pow(v, r);
    }
    return v;
  }

  function parseFactor(): number {
    if (peek() === "+") {
      pos++;
      return parseFactor();
    }
    if (peek() === "-") {
      pos++;
      return -parseFactor();
    }
    if (peek() === "(") {
      pos++;
      const inner = parseExpr();
      if (peek() !== ")") throw new Error("#SYNTAX!");
      pos++;
      return inner;
    }
    const start = pos;
    while ((cleaned[pos] >= "0" && cleaned[pos] <= "9") || cleaned[pos] === ".") {
      pos++;
    }
    if (start === pos) throw new Error("#VALUE!");
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("#NUM!");
    return num;
  }

  const res = parseExpr();
  if (pos < cleaned.length) throw new Error("#VALUE!");
  return res;
}

function matchesCriterion(cellValue: CellScalar, criterionRaw: string): boolean {
  const crit = criterionRaw.trim();
  const opMatch = crit.match(/^(>=|<=|!=|<>|>|<|=)\s*(.+)$/);
  if (opMatch) {
    const op = opMatch[1];
    const rhsStr = opMatch[2].trim();
    const rhsNum = coerceNumeric(rhsStr);
    const lhsNum = coerceNumeric(cellValue);
    if (rhsNum !== null && lhsNum !== null) {
      if (op === ">=") return lhsNum >= rhsNum;
      if (op === "<=") return lhsNum <= rhsNum;
      if (op === ">") return lhsNum > rhsNum;
      if (op === "<") return lhsNum < rhsNum;
      if (op === "=") return lhsNum === rhsNum;
      if (op === "!=" || op === "<>") return lhsNum !== rhsNum;
    }
    const lStr = String(cellValue ?? "").toLowerCase();
    const rStr = rhsStr.toLowerCase();
    if (op === "=") return lStr === rStr;
    if (op === "!=" || op === "<>") return lStr !== rStr;
    return false;
  }
  return String(cellValue ?? "").toLowerCase().includes(crit.toLowerCase());
}

function evaluateCondition(condExpr: string, context: { row?: DataRow; rows: DataRow[]; columns: string[] }): boolean {
  const m = condExpr.match(/^(.+?)\s*(>=|<=|!=|<>|==|=|>|<)\s*(.+)$/);
  if (!m) {
    const v = evaluateRowZeroFormula(condExpr, context);
    return Boolean(v && v !== 0 && v !== "false" && v !== "FALSE");
  }
  const lhs = evaluateRowZeroFormula(m[1], context);
  const op = m[2];
  const rhs = evaluateRowZeroFormula(m[3], context);
  const lNum = coerceNumeric(lhs);
  const rNum = coerceNumeric(rhs);
  if (lNum !== null && rNum !== null) {
    switch (op) {
      case ">=": return lNum >= rNum;
      case "<=": return lNum <= rNum;
      case ">": return lNum > rNum;
      case "<": return lNum < rNum;
      case "=":
      case "==": return lNum === rNum;
      case "!=":
      case "<>": return lNum !== rNum;
    }
  }
  const lStr = String(lhs ?? "").toLowerCase();
  const rStr = String(rhs ?? "").toLowerCase();
  if (op === "=" || op === "==") return lStr === rStr;
  if (op === "!=" || op === "<>") return lStr !== rStr;
  return false;
}

export function evaluateRowZeroFormula(
  rawExpression: string,
  context: { row?: DataRow; rows: DataRow[]; columns: string[] }
): CellScalar {
  const expr = String(rawExpression ?? "").trim();
  if (!expr) return "";
  const body = expr.startsWith("=") ? expr.slice(1).trim() : expr;

  // 1. Quoted literal
  const quoted = unquoteString(body);
  if (quoted !== null) return quoted;

  // 2. Direct single bracketed column ref in row context: [order_qty]
  const colBracketMatch = body.match(/^\[([^\]]+)\]$/);
  if (colBracketMatch && context.row) {
    const val = context.row[colBracketMatch[1].trim()];
    return val === undefined ? null : val;
  }

  // 3. Function call: FN(arg1, arg2, ...)
  const fnMatch = body.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\((.*)\)$/);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const args = splitFormulaArgs(fnMatch[2]);

    const collectNumericArgs = (): number[] => {
      const nums: number[] = [];
      for (const a of args) {
        const cleanCol = a.replace(/^\[|\]$/g, "").trim();
        if (!context.row && context.columns.includes(cleanCol)) {
          nums.push(...extractColumnNumbers(cleanCol, context.rows));
        } else {
          const evaluated = evaluateRowZeroFormula(a, context);
          const n = coerceNumeric(evaluated);
          if (n !== null) nums.push(n);
        }
      }
      return nums;
    };

    try {
      switch (fn) {
        case "SUM": {
          const nums = collectNumericArgs();
          return Number(nums.reduce((a, b) => a + b, 0).toFixed(4));
        }
        case "AVERAGE":
        case "AVG": {
          const nums = collectNumericArgs();
          if (nums.length === 0) return 0;
          return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4));
        }
        case "MEDIAN": {
          const nums = collectNumericArgs().sort((a, b) => a - b);
          if (nums.length === 0) return 0;
          const mid = Math.floor(nums.length / 2);
          const med = nums.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
          return Number(med.toFixed(4));
        }
        case "STDEV": {
          const nums = collectNumericArgs();
          if (nums.length < 2) return 0;
          const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
          const variance = nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (nums.length - 1);
          return Number(Math.sqrt(variance).toFixed(4));
        }
        case "MIN": {
          const nums = collectNumericArgs();
          return nums.length ? Math.min(...nums) : 0;
        }
        case "MAX": {
          const nums = collectNumericArgs();
          return nums.length ? Math.max(...nums) : 0;
        }
        case "COUNT": {
          const nums = collectNumericArgs();
          return nums.length;
        }
        case "COUNTA": {
          let total = 0;
          for (const a of args) {
            const cleanCol = a.replace(/^\[|\]$/g, "").trim();
            if (!context.row && context.columns.includes(cleanCol)) {
              for (const r of context.rows) {
                const v = r[cleanCol];
                if (v !== null && v !== undefined && String(v).trim() !== "") total++;
              }
            } else {
              const v = evaluateRowZeroFormula(a, context);
              if (v !== null && v !== undefined && String(v).trim() !== "") total++;
            }
          }
          return total;
        }
        case "ROUND":
        case "ROUNDUP":
        case "ROUNDDOWN": {
          const v = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const dec = coerceNumeric(evaluateRowZeroFormula(args[1] || "2", context)) ?? 2;
          const factor = Math.pow(10, dec);
          if (fn === "ROUNDUP") return Math.ceil(v * factor) / factor;
          if (fn === "ROUNDDOWN") return Math.floor(v * factor) / factor;
          return Math.round(v * factor) / factor;
        }
        case "ABS": {
          const v = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          return Math.abs(v);
        }
        case "SQRT": {
          const v = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          return v < 0 ? "#NUM!" : Number(Math.sqrt(v).toFixed(4));
        }
        case "POWER": {
          const base = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const exp = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return Number(Math.pow(base, exp).toFixed(4));
        }
        case "MOD": {
          const a = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const b = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return b === 0 ? "#DIV/0!" : a % b;
        }
        case "PCT":
        case "PERCENT": {
          const part = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const total = coerceNumeric(evaluateRowZeroFormula(args[1] || "100", context)) ?? 0;
          if (total === 0) return 0;
          return Number(((part / total) * 100).toFixed(2));
        }
        case "DIFF":
        case "VAR": {
          const a = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const b = coerceNumeric(evaluateRowZeroFormula(args[1] || "0", context)) ?? 0;
          return Number((a - b).toFixed(4));
        }
        case "IF": {
          const cond = evaluateCondition(args[0] || "false", context);
          return cond
            ? evaluateRowZeroFormula(args[1] ?? "TRUE", context)
            : evaluateRowZeroFormula(args[2] ?? "FALSE", context);
        }
        case "IFERROR": {
          const primary = evaluateRowZeroFormula(args[0] || "", context);
          if (typeof primary === "string" && primary.startsWith("#")) {
            return evaluateRowZeroFormula(args[1] ?? "0", context);
          }
          return primary;
        }
        case "COALESCE": {
          for (const a of args) {
            const v = evaluateRowZeroFormula(a, context);
            if (v !== null && v !== undefined && String(v).trim() !== "") return v;
          }
          return "";
        }
        case "SUMIF":
        case "COUNTIF":
        case "AVERAGEIF": {
          const criteriaCol = (args[0] || "").replace(/^\[|\]$/g, "").trim();
          const critVal = String(evaluateRowZeroFormula(args[1] || '""', context) ?? "");
          const targetCol = (args[2] || criteriaCol).replace(/^\[|\]$/g, "").trim();
          let sum = 0;
          let cnt = 0;
          for (const r of context.rows) {
            if (matchesCriterion(r[criteriaCol] ?? null, critVal)) {
              cnt++;
              if (fn !== "COUNTIF") {
                const n = coerceNumeric(r[targetCol]);
                if (n !== null) sum += n;
              }
            }
          }
          if (fn === "COUNTIF") return cnt;
          if (fn === "AVERAGEIF") return cnt > 0 ? Number((sum / cnt).toFixed(2)) : 0;
          return Number(sum.toFixed(2));
        }
        case "CONCAT": {
          return args.map((a) => String(evaluateRowZeroFormula(a, context) ?? "")).join("");
        }
        case "UPPER":
          return String(evaluateRowZeroFormula(args[0] || "", context) ?? "").toUpperCase();
        case "LOWER":
          return String(evaluateRowZeroFormula(args[0] || "", context) ?? "").toLowerCase();
        case "TRIM":
          return String(evaluateRowZeroFormula(args[0] || "", context) ?? "").trim();
        case "LEFT": {
          const str = String(evaluateRowZeroFormula(args[0] || "", context) ?? "");
          const n = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return str.slice(0, Math.max(0, Math.floor(n)));
        }
        case "RIGHT": {
          const str = String(evaluateRowZeroFormula(args[0] || "", context) ?? "");
          const n = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return str.slice(Math.max(0, str.length - Math.floor(n)));
        }
        case "LEN":
          return String(evaluateRowZeroFormula(args[0] || "", context) ?? "").length;
        case "CONTAINS": {
          const hay = String(evaluateRowZeroFormula(args[0] || "", context) ?? "").toLowerCase();
          const needle = String(evaluateRowZeroFormula(args[1] || "", context) ?? "").toLowerCase();
          return hay.includes(needle);
        }
        // Garment & RMG industrial formulas
        case "EFF": {
          const pcs = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const smv = coerceNumeric(evaluateRowZeroFormula(args[1] || "12", context)) ?? 12;
          const ops = coerceNumeric(evaluateRowZeroFormula(args[2] || "30", context)) ?? 30;
          const mins = coerceNumeric(evaluateRowZeroFormula(args[3] || "480", context)) ?? 480;
          return ops * mins === 0 ? 0 : Number((((pcs * smv) / (ops * mins)) * 100).toFixed(2));
        }
        case "DHU": {
          const defects = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const inspected = coerceNumeric(evaluateRowZeroFormula(args[1] || "100", context)) ?? 100;
          return inspected === 0 ? 0 : Number(((defects / inspected) * 100).toFixed(2));
        }
        case "CMT": {
          const smv = coerceNumeric(evaluateRowZeroFormula(args[0] || "12", context)) ?? 12;
          const cpm = coerceNumeric(evaluateRowZeroFormula(args[1] || "0.048", context)) ?? 0.048;
          const eff = coerceNumeric(evaluateRowZeroFormula(args[2] || "65", context)) ?? 65;
          return eff === 0 ? 0 : Number(((smv * cpm) / (eff / 100)).toFixed(3));
        }
        case "SMV": {
          const basicMin = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const allowancePct = coerceNumeric(evaluateRowZeroFormula(args[1] || "15", context)) ?? 15;
          return Number((basicMin * (1 + allowancePct / 100)).toFixed(3));
        }
        case "CHEM": {
          const dryKg = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const lr = coerceNumeric(evaluateRowZeroFormula(args[1] || "8", context)) ?? 8;
          const gl = coerceNumeric(evaluateRowZeroFormula(args[2] || "1", context)) ?? 1;
          return Number(((dryKg * lr * gl) / 1000).toFixed(3));
        }
        case "OWG": {
          const dryKg = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const pct = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return Number((dryKg * (pct / 100)).toFixed(3));
        }
        case "KNITCONS": {
          const len = coerceNumeric(evaluateRowZeroFormula(args[0] || "74", context)) ?? 74;
          const chest = coerceNumeric(evaluateRowZeroFormula(args[1] || "56", context)) ?? 56;
          const gsm = coerceNumeric(evaluateRowZeroFormula(args[2] || "180", context)) ?? 180;
          const wast = coerceNumeric(evaluateRowZeroFormula(args[3] || "8", context)) ?? 8;
          return Number(((((len * chest * 2 * gsm) / 10_000_000) * 12) * 1.32 * (1 + wast / 100)).toFixed(3));
        }
        case "BDOT": {
          const basic = coerceNumeric(evaluateRowZeroFormula(args[0] || "7800", context)) ?? 7800;
          const hrs = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return Number((((basic / 208) * 2) * hrs).toFixed(2));
        }
        case "BDWAGE": {
          const basic = coerceNumeric(evaluateRowZeroFormula(args[0] || "7800", context)) ?? 7800;
          return Number((basic + basic * 0.5 + 750 + 450 + 1250).toFixed(2));
        }
        case "MARGIN": {
          const fob = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const cost = coerceNumeric(evaluateRowZeroFormula(args[1] || "0", context)) ?? 0;
          return fob === 0 ? 0 : Number((((fob - cost) / fob) * 100).toFixed(2));
        }
        case "FOB": {
          const fab = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const trim = coerceNumeric(evaluateRowZeroFormula(args[1] || "0", context)) ?? 0;
          const cm = coerceNumeric(evaluateRowZeroFormula(args[2] || "0", context)) ?? 0;
          const wash = coerceNumeric(evaluateRowZeroFormula(args[3] || "0", context)) ?? 0;
          const margin = coerceNumeric(evaluateRowZeroFormula(args[4] || "15", context)) ?? 15;
          const base = fab + trim + cm + wash;
          return margin >= 100 ? "#NUM!" : Number((base / (1 - margin / 100)).toFixed(2));
        }
        case "NE_TO_TEX": {
          const ne = coerceNumeric(evaluateRowZeroFormula(args[0] || "30", context)) ?? 30;
          return ne <= 0 ? "#DIV/0!" : Number((590.5 / ne).toFixed(2));
        }
        case "TEX_TO_NE": {
          const tex = coerceNumeric(evaluateRowZeroFormula(args[0] || "20", context)) ?? 20;
          return tex <= 0 ? "#DIV/0!" : Number((590.5 / tex).toFixed(2));
        }
        case "NE_TO_DENIER": {
          const ne = coerceNumeric(evaluateRowZeroFormula(args[0] || "30", context)) ?? 30;
          return ne <= 0 ? "#DIV/0!" : Number((5315 / ne).toFixed(2));
        }
        case "NE_TO_NM": {
          const ne = coerceNumeric(evaluateRowZeroFormula(args[0] || "30", context)) ?? 30;
          return Number((ne * 1.693).toFixed(2));
        }
        case "KNIT_DOZ": {
          const body = coerceNumeric(evaluateRowZeroFormula(args[0] || "74", context)) ?? 74;
          const sleeve = coerceNumeric(evaluateRowZeroFormula(args[1] || "24", context)) ?? 24;
          const halfChest = coerceNumeric(evaluateRowZeroFormula(args[2] || "54", context)) ?? 54;
          const gsm = coerceNumeric(evaluateRowZeroFormula(args[3] || "160", context)) ?? 160;
          const waste = coerceNumeric(evaluateRowZeroFormula(args[4] || "10", context)) ?? 10;
          const trimKg = coerceNumeric(evaluateRowZeroFormula(args[5] || "0", context)) ?? 0;
          const net = (((body + sleeve) * halfChest * 2 * gsm) / 10_000_000) * 12;
          return Number((net * (1 + waste / 100) + trimKg).toFixed(3));
        }
        case "WOVEN_DOZ": {
          const area = coerceNumeric(evaluateRowZeroFormula(args[0] || "2650", context)) ?? 2650;
          const width = coerceNumeric(evaluateRowZeroFormula(args[1] || "58", context)) ?? 58;
          const waste = coerceNumeric(evaluateRowZeroFormula(args[2] || "7", context)) ?? 7;
          if (width <= 0) return "#DIV/0!";
          return Number((((area * 12) / (width * 36)) * (1 + waste / 100)).toFixed(3));
        }
        case "THREAD_CONS": {
          const seamCm = coerceNumeric(evaluateRowZeroFormula(args[0] || "380", context)) ?? 380;
          const factor = coerceNumeric(evaluateRowZeroFormula(args[1] || "19", context)) ?? 19;
          const waste = coerceNumeric(evaluateRowZeroFormula(args[2] || "15", context)) ?? 15;
          return Number((((seamCm / 100) * factor) * (1 + waste / 100)).toFixed(2));
        }
        case "DYE_DOSE": {
          const wtKg = coerceNumeric(evaluateRowZeroFormula(args[0] || "250", context)) ?? 250;
          const shade = coerceNumeric(evaluateRowZeroFormula(args[1] || "2", context)) ?? 2;
          const stock = coerceNumeric(evaluateRowZeroFormula(args[2] || "100", context)) ?? 100;
          if (stock <= 0) return "#DIV/0!";
          return Number(((wtKg * shade) / stock).toFixed(3));
        }
        case "FOUR_POINT": {
          const pts = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const yds = coerceNumeric(evaluateRowZeroFormula(args[1] || "100", context)) ?? 100;
          const width = coerceNumeric(evaluateRowZeroFormula(args[2] || "60", context)) ?? 60;
          if (yds <= 0 || width <= 0) return "#DIV/0!";
          return Number(((pts * 3600) / (yds * width)).toFixed(2));
        }
        case "SHRINKAGE": {
          const before = coerceNumeric(evaluateRowZeroFormula(args[0] || "35", context)) ?? 35;
          const after = coerceNumeric(evaluateRowZeroFormula(args[1] || "34", context)) ?? 34;
          if (before <= 0) return "#DIV/0!";
          return Number((((after - before) / before) * 100).toFixed(2));
        }
        case "SPIRALITY": {
          const disp = coerceNumeric(evaluateRowZeroFormula(args[0] || "1", context)) ?? 1;
          const seam = coerceNumeric(evaluateRowZeroFormula(args[1] || "50", context)) ?? 50;
          if (seam <= 0) return "#DIV/0!";
          return Number(((disp / seam) * 100).toFixed(2));
        }
        case "CARTON_CBM": {
          const l = coerceNumeric(evaluateRowZeroFormula(args[0] || "60", context)) ?? 60;
          const w = coerceNumeric(evaluateRowZeroFormula(args[1] || "40", context)) ?? 40;
          const h = coerceNumeric(evaluateRowZeroFormula(args[2] || "40", context)) ?? 40;
          const ctns = coerceNumeric(evaluateRowZeroFormula(args[3] || "1", context)) ?? 1;
          return Number((((l * w * h) / 1_000_000) * ctns).toFixed(3));
        }
        case "PERCENTILE": {
          const cleanCol = (args[0] || "").replace(/^\[|\]$/g, "").trim();
          const k = coerceNumeric(evaluateRowZeroFormula(args[1] || "0.5", context)) ?? 0.5;
          const nums = extractColumnNumbers(cleanCol, context.rows).sort((a, b) => a - b);
          if (!nums.length || k < 0 || k > 1) return 0;
          const idx = (nums.length - 1) * k;
          const lo = Math.floor(idx);
          const hi = Math.ceil(idx);
          const v = lo === hi ? nums[lo] : nums[lo] + (nums[hi] - nums[lo]) * (idx - lo);
          return Number(v.toFixed(4));
        }
        case "UNIQUE": {
          const cleanCol = (args[0] || "").replace(/^\[|\]$/g, "").trim();
          const set = new Set<string>();
          for (const r of context.rows) {
            const val = r[cleanCol];
            if (val !== null && val !== undefined && String(val).trim() !== "") {
              set.add(String(val));
            }
          }
          return set.size;
        }
        case "RANK": {
          const target = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const cleanCol = (args[1] || "").replace(/^\[|\]$/g, "").trim();
          const nums = extractColumnNumbers(cleanCol, context.rows).sort((a, b) => b - a);
          const pos = nums.findIndex((n) => n <= target);
          return pos === -1 ? nums.length + 1 : pos + 1;
        }
        case "CEILING": {
          const v = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const sig = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return sig === 0 ? 0 : Math.ceil(v / sig) * sig;
        }
        case "FLOOR": {
          const v = coerceNumeric(evaluateRowZeroFormula(args[0] || "0", context)) ?? 0;
          const sig = coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1;
          return sig === 0 ? 0 : Math.floor(v / sig) * sig;
        }
        case "XLOOKUP":
        case "VLOOKUP": {
          const lookupVal = String(evaluateRowZeroFormula(args[0] || "", context) ?? "").toLowerCase();
          const searchCol = (args[1] || "").replace(/^\[|\]$/g, "").trim();
          const returnCol = (args[2] || "").replace(/^\[|\]$/g, "").trim();
          const fallback = args[3] !== undefined ? evaluateRowZeroFormula(args[3], context) : "#N/A";
          const hit = context.rows.find((r) => String(r[searchCol] ?? "").toLowerCase() === lookupVal);
          return hit ? (hit[returnCol] ?? "") : fallback;
        }
        case "AND":
          return args.every((a) => evaluateCondition(a, context));
        case "OR":
          return args.some((a) => evaluateCondition(a, context));
        case "NOT":
          return !evaluateCondition(args[0] || "false", context);
        case "ISBLANK": {
          const v = evaluateRowZeroFormula(args[0] || "", context);
          return v === null || v === undefined || String(v).trim() === "";
        }
        case "ISNUMBER": {
          const v = evaluateRowZeroFormula(args[0] || "", context);
          return coerceNumeric(v) !== null;
        }
        case "IFS": {
          for (let i = 0; i + 1 < args.length; i += 2) {
            if (evaluateCondition(args[i], context)) {
              return evaluateRowZeroFormula(args[i + 1], context);
            }
          }
          return "#N/A";
        }
        case "SWITCH": {
          const target = String(evaluateRowZeroFormula(args[0] || "", context) ?? "").toLowerCase();
          for (let i = 1; i + 1 < args.length; i += 2) {
            const k = String(evaluateRowZeroFormula(args[i], context) ?? "").toLowerCase();
            if (target === k) return evaluateRowZeroFormula(args[i + 1], context);
          }
          if (args.length % 2 === 0) return evaluateRowZeroFormula(args[args.length - 1], context);
          return "#N/A";
        }
        case "SUMIFS":
        case "AVERAGEIFS": {
          const targetCol = (args[0] || "").replace(/^\[|\]$/g, "").trim();
          const pairs: Array<{ col: string; crit: string }> = [];
          for (let i = 1; i + 1 < args.length; i += 2) {
            pairs.push({
              col: args[i].replace(/^\[|\]$/g, "").trim(),
              crit: String(evaluateRowZeroFormula(args[i + 1], context) ?? ""),
            });
          }
          let sum = 0;
          let cnt = 0;
          for (const r of context.rows) {
            if (pairs.every((p) => matchesCriterion(r[p.col] ?? null, p.crit))) {
              const n = coerceNumeric(r[targetCol]);
              if (n !== null) {
                sum += n;
                cnt++;
              }
            }
          }
          return fn === "AVERAGEIFS" ? (cnt > 0 ? Number((sum / cnt).toFixed(2)) : 0) : Number(sum.toFixed(2));
        }
        case "COUNTIFS": {
          const pairs: Array<{ col: string; crit: string }> = [];
          for (let i = 0; i + 1 < args.length; i += 2) {
            pairs.push({
              col: args[i].replace(/^\[|\]$/g, "").trim(),
              crit: String(evaluateRowZeroFormula(args[i + 1], context) ?? ""),
            });
          }
          let cnt = 0;
          for (const r of context.rows) {
            if (pairs.every((p) => matchesCriterion(r[p.col] ?? null, p.crit))) cnt++;
          }
          return cnt;
        }
        case "MID": {
          const str = String(evaluateRowZeroFormula(args[0] || "", context) ?? "");
          const start = Math.max(1, Math.floor(coerceNumeric(evaluateRowZeroFormula(args[1] || "1", context)) ?? 1));
          const len = Math.max(0, Math.floor(coerceNumeric(evaluateRowZeroFormula(args[2] || "1", context)) ?? 1));
          return str.slice(start - 1, start - 1 + len);
        }
        case "SUBSTITUTE": {
          const str = String(evaluateRowZeroFormula(args[0] || "", context) ?? "");
          const oldS = String(evaluateRowZeroFormula(args[1] || "", context) ?? "");
          const newS = String(evaluateRowZeroFormula(args[2] || "", context) ?? "");
          return oldS ? str.split(oldS).join(newS) : str;
        }
        case "PROPER": {
          const str = String(evaluateRowZeroFormula(args[0] || "", context) ?? "");
          return str.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
        }
        case "TEXTJOIN": {
          const delim = String(evaluateRowZeroFormula(args[0] || '","', context) ?? "");
          const ignoreEmpty = Boolean(evaluateCondition(args[1] || "1", context));
          const vals = args.slice(2).map((a) => String(evaluateRowZeroFormula(a, context) ?? ""));
          return (ignoreEmpty ? vals.filter((v) => v.trim() !== "") : vals).join(delim);
        }
        case "FIND":
        case "SEARCH": {
          const needle = String(evaluateRowZeroFormula(args[0] || "", context) ?? "");
          const hay = String(evaluateRowZeroFormula(args[1] || "", context) ?? "");
          const idx = fn === "SEARCH" ? hay.toLowerCase().indexOf(needle.toLowerCase()) : hay.indexOf(needle);
          return idx === -1 ? "#VALUE!" : idx + 1;
        }
        case "TODAY":
          return new Date().toISOString().slice(0, 10);
        case "NOW":
          return new Date().toISOString().replace("T", " ").slice(0, 19);
        case "YEAR": {
          const d = new Date(String(evaluateRowZeroFormula(args[0] || "", context) ?? ""));
          return Number.isNaN(d.getTime()) ? "#VALUE!" : d.getUTCFullYear();
        }
        case "MONTH": {
          const d = new Date(String(evaluateRowZeroFormula(args[0] || "", context) ?? ""));
          return Number.isNaN(d.getTime()) ? "#VALUE!" : d.getUTCMonth() + 1;
        }
        case "DAY": {
          const d = new Date(String(evaluateRowZeroFormula(args[0] || "", context) ?? ""));
          return Number.isNaN(d.getTime()) ? "#VALUE!" : d.getUTCDate();
        }
        case "DATEDIF": {
          const d1 = new Date(String(evaluateRowZeroFormula(args[0] || "", context) ?? ""));
          const d2 = new Date(String(evaluateRowZeroFormula(args[1] || "", context) ?? ""));
          const unit = String(evaluateRowZeroFormula(args[2] || '"D"', context) ?? "D").toUpperCase();
          if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return "#VALUE!";
          const diffDays = Math.round((d2.getTime() - d1.getTime()) / 86400000);
          if (unit === "Y") return Math.floor(diffDays / 365);
          if (unit === "M") return Math.floor(diffDays / 30);
          return diffDays;
        }
        default:
          return `#NAME? (${fn})`;
      }
    } catch (err: any) {
      return err?.message?.startsWith("#") ? err.message : "#VALUE!";
    }
  }

  // 4. Replace [ColumnName] placeholders in arithmetic expressions (row-level computed columns)
  let substituted = body;
  if (context.row && /\[[^\]]+\]/.test(body)) {
    substituted = body.replace(/\[([^\]]+)\]/g, (_m, colKey) => {
      const val = context.row?.[colKey.trim()];
      const num = coerceNumeric(val);
      return num !== null ? String(num) : "0";
    });
  }

  // 5. Numeric literal or arithmetic expression
  if (/^[\d\s.+\-*/^()%]+$/.test(substituted)) {
    try {
      const val = evaluateSafeArithmetic(substituted);
      return Number.isInteger(val) ? val : Number(val.toFixed(4));
    } catch (err: any) {
      return err?.message?.startsWith("#") ? err.message : "#VALUE!";
    }
  }

  // 6. Bare column name in sheet context returns count/preview or row value
  if (context.row && body in context.row) {
    return context.row[body];
  }

  return body;
}

export function applyComputedColumns(
  baseColumns: string[],
  baseRows: DataRow[],
  computedColumns: ComputedColumnDef[]
): { columns: string[]; rows: DataRow[] } {
  if (!computedColumns.length) {
    return { columns: baseColumns, rows: baseRows };
  }
  const columns = [...baseColumns];
  for (const cc of computedColumns) {
    if (!columns.includes(cc.name)) columns.push(cc.name);
  }
  const rows = baseRows.map((orig) => {
    const next: DataRow = { ...orig };
    for (const cc of computedColumns) {
      next[cc.name] = evaluateRowZeroFormula(cc.formula, {
        row: next,
        rows: baseRows,
        columns,
      });
    }
    return next;
  });
  return { columns, rows };
}

// ============================================================================
// MULTI-FORMAT DATA IMPORT (XLSX, CSV, TSV, TXT, PARQUET, JSONL, JSON)
// ============================================================================

function normalizeRecordsToTable(rawRows: Record<string, any>[]): { columns: string[]; rows: DataRow[] } {
  const colSet = new Set<string>();
  const rows: DataRow[] = [];
  for (const r of rawRows) {
    if (!r || typeof r !== "object") continue;
    const flat: DataRow = {};
    for (const [k, v] of Object.entries(r)) {
      const key = String(k || "col").trim();
      if (!key) continue;
      colSet.add(key);
      flat[key] = normalizeCellScalar(v);
    }
    rows.push(flat);
  }
  return { columns: Array.from(colSet), rows };
}

export async function importDataFileToRowZero(file: File): Promise<{
  name: string;
  format: string;
  columns: string[];
  rows: DataRow[];
  loadTimeMs: number;
}> {
  const t0 = performance.now();
  const ext = (file.name.split(".").pop() || "").toLowerCase();

  if (ext === "parquet") {
    const arrayBuffer = await file.arrayBuffer();
    const asyncBuf: AsyncBuffer = {
      byteLength: arrayBuffer.byteLength,
      slice: (start: number, end?: number) => arrayBuffer.slice(start, end),
    };
    const metadata = await parquetMetadataAsync(asyncBuf);
    const rawObjects = await parquetReadObjects({
      file: asyncBuf,
      metadata,
      compressors: parquetCompressors,
    });
    const { columns, rows } = normalizeRecordsToTable(rawObjects as Record<string, any>[]);
    return {
      name: file.name,
      format: "PARQUET",
      columns,
      rows,
      loadTimeMs: Math.max(1, Number((performance.now() - t0).toFixed(1))),
    };
  }

  if (ext === "xlsx" || ext === "xls") {
    const arrayBuffer = await file.arrayBuffer();
    const wb = XLSX.read(arrayBuffer, { type: "array" });
    const firstSheet = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheet];
    const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: null });
    const { columns, rows } = normalizeRecordsToTable(json);
    return {
      name: `${file.name} (${firstSheet})`,
      format: ext.toUpperCase(),
      columns,
      rows,
      loadTimeMs: Math.max(1, Number((performance.now() - t0).toFixed(1))),
    };
  }

  if (ext === "jsonl" || ext === "ndjson") {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parsed: Record<string, any>[] = [];
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === "object") parsed.push(obj);
      } catch {
        // Skip malformed line
      }
    }
    const { columns, rows } = normalizeRecordsToTable(parsed);
    return {
      name: file.name,
      format: "JSONL",
      columns,
      rows,
      loadTimeMs: Math.max(1, Number((performance.now() - t0).toFixed(1))),
    };
  }

  if (ext === "json") {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.rows)
        ? parsed.rows
        : Array.isArray(parsed?.data)
          ? parsed.data
          : [parsed];
    const { columns, rows } = normalizeRecordsToTable(arr);
    return {
      name: file.name,
      format: "JSON",
      columns,
      rows,
      loadTimeMs: Math.max(1, Number((performance.now() - t0).toFixed(1))),
    };
  }

  // CSV, TSV, TXT via PapaParse
  const text = await file.text();
  const parsed = Papa.parse<Record<string, any>>(text, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
    delimiter: ext === "tsv" ? "\t" : "",
  });
  const { columns, rows } = normalizeRecordsToTable(parsed.data || []);
  return {
    name: file.name,
    format: ext.toUpperCase() || "CSV",
    columns,
    rows,
    loadTimeMs: Math.max(1, Number((performance.now() - t0).toFixed(1))),
  };
}

// ============================================================================
// ROWZERO-READY EXPORT (PARQUET, JSONL, CSV, XLSX)
// ============================================================================

function neutralizeFormulaInjection(v: CellScalar): string | number | boolean {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(v)) {
    return `'${v}`;
  }
  return v;
}

export function exportRowsToParquetBlob(columns: string[], rows: DataRow[], tableName: string): Blob {
  const columnData: ColumnSource[] = columns.map((col) => {
    const vals = rows.map((r) => (r[col] === undefined ? null : r[col]));
    const nonNull = vals.filter((v) => v !== null && v !== "");
    const allBool = nonNull.length > 0 && nonNull.every((v) => typeof v === "boolean");
    if (allBool) {
      return {
        name: col,
        data: vals.map((v) => (v === null || v === "" ? null : Boolean(v))),
        type: "BOOLEAN" as BasicType,
        nullable: true,
      };
    }
    const allNum = nonNull.length > 0 && nonNull.every((v) => typeof v === "number" && Number.isFinite(v));
    if (allNum) {
      return {
        name: col,
        data: vals.map((v) => (v === null || v === "" ? null : Number(v))),
        type: "DOUBLE" as BasicType,
        nullable: true,
      };
    }
    return {
      name: col,
      data: vals.map((v) => (v === null || v === undefined ? null : String(v))),
      type: "STRING" as BasicType,
      nullable: true,
    };
  });

  const ab = parquetWriteBuffer({
    columnData: columnData.length > 0 ? columnData : [{ name: "empty", data: [null], type: "STRING", nullable: true }],
    codec: "SNAPPY",
    statistics: true,
    createdBy: "ERP RowZero Studio",
    kvMetadata: [{ key: "dataset", value: tableName }],
  });
  return new Blob([ab], { type: "application/vnd.apache.parquet" });
}

export function exportRowsToJsonlBlob(columns: string[], rows: DataRow[]): Blob {
  const lines = rows.map((r) => {
    const obj: Record<string, CellScalar> = {};
    for (const c of columns) obj[c] = r[c] ?? null;
    return JSON.stringify(obj);
  });
  return new Blob([lines.join("\n")], { type: "application/x-ndjson;charset=utf-8" });
}

export function exportRowsToCsvBlob(columns: string[], rows: DataRow[]): Blob {
  const safeRows = rows.map((r) => {
    const o: Record<string, string | number | boolean> = {};
    for (const c of columns) o[c] = neutralizeFormulaInjection(r[c] ?? null);
    return o;
  });
  const csv = Papa.unparse({ fields: columns, data: safeRows });
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}

export function exportRowsToXlsxBlob(columns: string[], rows: DataRow[], sheetName: string): Blob {
  const wb = XLSX.utils.book_new();
  const safeRows = rows.map((r) => {
    const o: Record<string, string | number | boolean> = {};
    for (const c of columns) o[c] = neutralizeFormulaInjection(r[c] ?? null);
    return o;
  });
  const ws = XLSX.utils.json_to_sheet(safeRows, { header: columns });
  XLSX.utils.book_append_sheet(wb, ws, (sheetName || "Data").replace(/[\\/?*[\]:]/g, "_").slice(0, 31));
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// ============================================================================
// REACTIVE PIVOT TABLE ENGINE (Compact, Tabular, Data Table Modes)
// ============================================================================

export function computeRowZeroPivot(rows: DataRow[], config: PivotConfig): PivotResult {
  const { rowField, columnField, valueField, aggregation } = config;
  const colKeySet = new Set<string>();
  const bucketMap = new Map<string, Map<string, { vals: number[]; raw: Set<string>; count: number }>>();

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rKey = String(r[rowField] ?? "(Blank)").trim() || "(Blank)";
    const cKey = columnField ? String(r[columnField] ?? "(Blank)").trim() || "(Blank)" : "Total";
    colKeySet.add(cKey);

    let rowBucket = bucketMap.get(rKey);
    if (!rowBucket) {
      rowBucket = new Map();
      bucketMap.set(rKey, rowBucket);
    }
    let cellBucket = rowBucket.get(cKey);
    if (!cellBucket) {
      cellBucket = { vals: [], raw: new Set(), count: 0 };
      rowBucket.set(cKey, cellBucket);
    }
    cellBucket.count++;
    const rawVal = r[valueField];
    if (rawVal !== null && rawVal !== undefined && String(rawVal) !== "") {
      cellBucket.raw.add(String(rawVal));
    }
    const num = coerceNumeric(rawVal);
    if (num !== null) cellBucket.vals.push(num);
  }

  const aggregateBucket = (b: { vals: number[]; raw: Set<string>; count: number } | undefined): number => {
    if (!b) return 0;
    switch (aggregation) {
      case "COUNT":
        return b.count;
      case "UNIQUE":
        return b.raw.size;
      case "SUM":
        return Number(b.vals.reduce((s, v) => s + v, 0).toFixed(2));
      case "AVG":
        return b.vals.length ? Number((b.vals.reduce((s, v) => s + v, 0) / b.vals.length).toFixed(2)) : 0;
      case "MIN":
        return b.vals.length ? Number(Math.min(...b.vals).toFixed(2)) : 0;
      case "MAX":
        return b.vals.length ? Number(Math.max(...b.vals).toFixed(2)) : 0;
    }
  };

  const columnKeys = Array.from(colKeySet).sort((a, b) => a.localeCompare(b)).slice(0, 24);
  const columnTotals: Record<string, number> = {};
  for (const ck of columnKeys) columnTotals[ck] = 0;

  const pivotRows: PivotResult["rows"] = [];
  let grandTotal = 0;

  for (const [rKey, rowBucket] of bucketMap.entries()) {
    const cells: Record<string, number> = {};
    let rowAllVals: number[] = [];
    const rowAllRaw = new Set<string>();
    let rowCount = 0;

    for (const ck of columnKeys) {
      const b = rowBucket.get(ck);
      const v = aggregateBucket(b);
      cells[ck] = v;
      columnTotals[ck] = Number(((columnTotals[ck] || 0) + v).toFixed(2));
      if (b) {
        rowCount += b.count;
        rowAllVals = rowAllVals.concat(b.vals);
        b.raw.forEach((x) => rowAllRaw.add(x));
      }
    }

    const total = aggregateBucket({ vals: rowAllVals, raw: rowAllRaw, count: rowCount });
    grandTotal = Number((grandTotal + total).toFixed(2));
    pivotRows.push({ rowKey: rKey, cells, total, recordCount: rowCount });
  }

  pivotRows.sort((a, b) => b.total - a.total);

  const chartData = pivotRows.slice(0, 14).map((pr) => {
    const item: Record<string, string | number> = { name: pr.rowKey, Total: pr.total };
    for (const ck of columnKeys.slice(0, 6)) {
      item[ck] = pr.cells[ck] || 0;
    }
    return item;
  });

  return {
    rowField,
    columnField,
    valueField,
    aggregation,
    columnKeys,
    rows: pivotRows,
    columnTotals,
    grandTotal,
    chartData,
  };
}

export function exportRowsToTsvString(columns: string[], rows: DataRow[]): string {
  const esc = (v: CellScalar) => String(v ?? "").replace(/\t|\r?\n/g, " ");
  const header = columns.join("\t");
  const body = rows.map((r) => columns.map((c) => esc(r[c] ?? "")).join("\t"));
  return [header, ...body].join("\n");
}

export function pivotResultToTable(
  pivot: PivotResult,
  showPercentOfTotal = false
): { columns: string[]; rows: DataRow[] } {
  const hasSplit = pivot.columnKeys.length > 1 || (pivot.columnKeys.length === 1 && pivot.columnKeys[0] !== "Value");
  const columns = [
    pivot.rowField,
    "Row_Count",
    ...pivot.columnKeys,
    ...(hasSplit ? ["Grand_Total"] : []),
    ...(showPercentOfTotal ? ["Pct_Of_Total"] : []),
  ];
  const rows: DataRow[] = pivot.rows.map((pr) => {
    const out: DataRow = {
      [pivot.rowField]: pr.rowKey,
      Row_Count: pr.recordCount,
    };
    for (const ck of pivot.columnKeys) {
      out[ck] = pr.cells[ck] || 0;
    }
    if (hasSplit) out.Grand_Total = pr.total;
    if (showPercentOfTotal) {
      out.Pct_Of_Total = pivot.grandTotal ? Number(((pr.total / pivot.grandTotal) * 100).toFixed(2)) : 0;
    }
    return out;
  });
  return { columns, rows };
}

// ============================================================================
// HIGH-SCALE BENCHMARK DATASET GENERATOR (50,000+ RMG Rows for Speed Test)
// ============================================================================

export function generateLargeRmgBenchmarkDataset(rowCount = 50000): {
  columns: string[];
  rows: DataRow[];
  loadTimeMs: number;
} {
  const t0 = performance.now();
  const buyers = ["H&M", "NEXT", "ZARA", "UNIQLO", "M&S", "PULL&BEAR", "COTTON ON", "PRIMARK"];
  const units = ["TEXTILE", "GARMENTS", "PRINT-EMB", "WASH", "LOGISTICS"];
  const floors = ["Floor-A L01", "Floor-A L02", "Floor-B L03", "Floor-B L04", "Wash Belly-01", "Dye Jet-02", "Print C-01"];
  const statuses = ["Running", "QC Pass", "In-Transit", "Waiting Fabric", "Completed"];
  const columns = [
    "batch_id",
    "date",
    "buyer",
    "unit",
    "line_or_mc",
    "style_no",
    "order_qty",
    "produced_qty",
    "rejected_qty",
    "smv",
    "efficiency_pct",
    "fob_usd",
    "status",
  ];

  const rows: DataRow[] = new Array(rowCount);
  const baseTs = Date.UTC(2026, 0, 1);

  for (let i = 0; i < rowCount; i++) {
    const buyer = buyers[i % buyers.length];
    const unit = units[(i * 3) % units.length];
    const line = floors[(i * 7) % floors.length];
    const status = statuses[(i * 5) % statuses.length];
    const orderQty = 500 + ((i * 137) % 9500);
    const producedQty = Math.min(orderQty, Math.floor(orderQty * (0.45 + ((i * 17) % 55) / 100)));
    const rejectedQty = Math.floor(producedQty * (((i * 11) % 35) / 1000));
    const smv = Number((5.2 + ((i * 19) % 140) / 10).toFixed(1));
    const eff = Number((56 + ((i * 23) % 34)).toFixed(1));
    const fob = Number((3.4 + ((i * 29) % 120) / 10).toFixed(2));
    const dayOffset = i % 320;
    const d = new Date(baseTs + dayOffset * 86400000).toISOString().slice(0, 10);

    rows[i] = {
      batch_id: `RMG-${String(i + 1).padStart(6, "0")}`,
      date: d,
      buyer,
      unit,
      line_or_mc: line,
      style_no: `ST-${1000 + (i % 450)}`,
      order_qty: orderQty,
      produced_qty: producedQty,
      rejected_qty: rejectedQty,
      smv,
      efficiency_pct: eff,
      fob_usd: fob,
      status,
    };
  }

  return {
    columns,
    rows,
    loadTimeMs: Math.max(1, Number((performance.now() - t0).toFixed(1))),
  };
}
