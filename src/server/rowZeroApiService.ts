/**
 * RowZero API Integration Service (Server-Side — Express & Cloudflare Worker Compatible)
 * - Interfaces with RowZero APIs (ROWZERO_API_BASE_URL + ROWZERO_API_KEY from server env)
 * - Fetches external RowZero workbooks, tables, or SSRF-checked HTTPS industrial datasets
 * - Provides curated RMG Industrial Datasets & Direct-to-ERP Commit pipelines
 */

import Papa from "papaparse";
import {
  getAccessibleModules,
  PRIMARY_ERP_MODULES,
  type ErpUnitScope,
  type ErpUserRole,
  type PrimaryErpModule,
} from "../lib/rbac.js";

export interface RowZeroApiEnvConfig {
  baseUrl: string;
  apiKey: string;
  isApiConfigured: boolean;
}

export interface IndustrialDatasetPreset {
  id: string;
  name: string;
  category: string;
  recommendedErpTable: "erp_orders" | "sewing_line_logs" | "erp_suite_records" | "rowzero_imported_datasets";
  description: string;
  suggestedPivot: {
    rowField: string;
    columnField: string;
    valueField: string;
    aggregation: "SUM" | "AVG" | "COUNT";
  };
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
}

export function readRowZeroApiEnv(env: Record<string, string | undefined>): RowZeroApiEnvConfig {
  const baseUrlRaw = String(env.ROWZERO_API_BASE_URL || "https://api.rowzero.com/v1").trim().replace(/\/+$/, "");
  const apiKey = String(env.ROWZERO_API_KEY || "").trim();
  let baseUrl = "https://api.rowzero.com/v1";
  try {
    const u = new URL(baseUrlRaw);
    if (u.protocol === "https:") {
      baseUrl = u.origin + u.pathname.replace(/\/+$/, "");
    }
  } catch {
    baseUrl = "https://api.rowzero.com/v1";
  }
  return {
    baseUrl,
    apiKey,
    isApiConfigured: Boolean(apiKey),
  };
}

/**
 * Strict SSRF validation for user-supplied remote dataset URLs.
 * Only permits public HTTPS URLs and blocks loopback, private subnets, and metadata endpoints.
 */
export function validateSafeExternalDatasetUrl(rawUrl: string): URL {
  const parsed = new URL(String(rawUrl || "").trim());
  if (parsed.protocol !== "https:") {
    throw new Error("Only secure HTTPS dataset URLs are permitted.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "169.254.169.254" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Localhost and internal metadata addresses are blocked.");
  }

  // Block RFC1918 & link-local IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [_, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      throw new Error("Private network IP addresses are blocked.");
    }
  }
  return parsed;
}

export const INDUSTRIAL_DATASET_PRESETS: IndustrialDatasetPreset[] = [
  {
    id: "rmg_sewing_efficiency_benchmark",
    name: "Bangladesh RMG Line-Wise Sewing Efficiency & NPT Log",
    category: "Garments Production",
    recommendedErpTable: "sewing_line_logs",
    description:
      "Multi-floor, line-by-line sewing target vs actual, SMV, operator/helper count, NPT minutes, and defect rates ready for direct import into Garments Sewing Logs.",
    suggestedPivot: { rowField: "floor_name", columnField: "line_name", valueField: "actual_ok", aggregation: "SUM" },
    columns: [
      "log_date",
      "unit_name",
      "floor_name",
      "line_name",
      "buyer",
      "style_no",
      "target_qty",
      "actual_ok",
      "reject_qty",
      "defect_qty",
      "smv",
      "used_operator",
      "used_helper",
      "work_hours",
      "npt_minutes",
      "efficiency_pct",
    ],
    rows: [
      { log_date: "2026-11-26", unit_name: "Garments Unit-1", floor_name: "Floor-A", line_name: "Line-01", buyer: "H&M", style_no: "HM-799019", target_qty: 1400, actual_ok: 1345, reject_qty: 8, defect_qty: 22, smv: 8.5, used_operator: 34, used_helper: 9, work_hours: 10, npt_minutes: 35, efficiency_pct: 66.8 },
      { log_date: "2026-11-26", unit_name: "Garments Unit-1", floor_name: "Floor-A", line_name: "Line-02", buyer: "H&M", style_no: "HM-799019", target_qty: 1400, actual_ok: 1420, reject_qty: 5, defect_qty: 16, smv: 8.5, used_operator: 34, used_helper: 8, work_hours: 10, npt_minutes: 15, efficiency_pct: 71.0 },
      { log_date: "2026-11-26", unit_name: "Garments Unit-1", floor_name: "Floor-B", line_name: "Line-03", buyer: "NEXT", style_no: "NX-44210", target_qty: 1100, actual_ok: 1010, reject_qty: 11, defect_qty: 31, smv: 11.2, used_operator: 38, used_helper: 10, work_hours: 10, npt_minutes: 95, efficiency_pct: 61.9 },
      { log_date: "2026-11-26", unit_name: "Garments Unit-1", floor_name: "Floor-B", line_name: "Line-04", buyer: "ZARA", style_no: "ZR-88120", target_qty: 950, actual_ok: 932, reject_qty: 4, defect_qty: 14, smv: 12.8, used_operator: 40, used_helper: 11, work_hours: 10, npt_minutes: 25, efficiency_pct: 68.2 },
      { log_date: "2026-11-26", unit_name: "Garments Unit-2", floor_name: "Floor-C", line_name: "Line-05", buyer: "UNIQLO", style_no: "UQ-30115", target_qty: 1650, actual_ok: 1690, reject_qty: 3, defect_qty: 11, smv: 6.4, used_operator: 30, used_helper: 7, work_hours: 10, npt_minutes: 10, efficiency_pct: 75.1 },
      { log_date: "2026-11-26", unit_name: "Garments Unit-2", floor_name: "Floor-C", line_name: "Line-06", buyer: "M&S", style_no: "MS-91204", target_qty: 1200, actual_ok: 1095, reject_qty: 9, defect_qty: 27, smv: 9.8, used_operator: 35, used_helper: 9, work_hours: 10, npt_minutes: 120, efficiency_pct: 60.4 },
    ],
  },
  {
    id: "rmg_order_import_schedule",
    name: "Multi-Buyer Export Order & Wash Plan Import Batch",
    category: "Merchandising & Wash",
    recommendedErpTable: "erp_orders",
    description:
      "Structured buyer PO schedule with File No, Style, Item, Color, Order Qty, Wash Type, CPL Kg, Sewing Floor, and Export Ship Dates.",
    suggestedPivot: { rowField: "buyer", columnField: "wash_type", valueField: "order_qty", aggregation: "SUM" },
    columns: [
      "buyer",
      "file_no",
      "style_no",
      "item",
      "color",
      "order_qty",
      "wash_type",
      "sew_floor",
      "cpl_qty_kg",
      "status",
      "erp_date",
      "erp_ship_date",
      "remarks",
    ],
    rows: [
      { buyer: "H&M", file_no: "RZ-111-901", style_no: "HM-SNOW-01", item: "Denim Jogger", color: "Snow Wash Indigo", order_qty: 18500, wash_type: "Enzyme + Snow Wash", sew_floor: "Floor-A", cpl_qty_kg: 4625, status: "Running", erp_date: "2026-11-26", erp_ship_date: "2026-12-28", remarks: "Imported via RowZero API Connector" },
      { buyer: "NEXT", file_no: "RZ-204-812", style_no: "NX-CARGO-22", item: "Twill Cargo Pant", color: "Olive Drab", order_qty: 14200, wash_type: "Garment Dye + Silicon", sew_floor: "Floor-B", cpl_qty_kg: 3834, status: "Running", erp_date: "2026-11-26", erp_ship_date: "2027-01-05", remarks: "Imported via RowZero API Connector" },
      { buyer: "ZARA", file_no: "RZ-309-114", style_no: "ZR-BOX-09", item: "Heavy Fleece Hoodie", color: "Acid Charcoal", order_qty: 9800, wash_type: "Acid Wash", sew_floor: "Floor-C", cpl_qty_kg: 4410, status: "Running", erp_date: "2026-11-26", erp_ship_date: "2027-01-12", remarks: "Imported via RowZero API Connector" },
      { buyer: "COTTON ON", file_no: "RZ-418-550", style_no: "CO-TEE-77", item: "Jersey Crew Tee", color: "Vintage Black", order_qty: 24000, wash_type: "Pigment Rinse", sew_floor: "Floor-A", cpl_qty_kg: 3840, status: "Running", erp_date: "2026-11-26", erp_ship_date: "2027-01-18", remarks: "Imported via RowZero API Connector" },
    ],
  },
  {
    id: "rmg_textile_dyeing_chemical_ledger",
    name: "Textile Dyeing & Wet Wash Chemical Costing Matrix",
    category: "Textile & Chemical Store",
    recommendedErpTable: "erp_suite_records",
    description:
      "Batch-level chemical dosing, steam/water ratio, and USD cost allocation across Dyeing & Wash units for multi-unit ERP ledger ingestion.",
    suggestedPivot: { rowField: "partyOrDept", columnField: "status", valueField: "amountUsd", aggregation: "SUM" },
    columns: [
      "unit",
      "subModule",
      "code",
      "title",
      "partyOrDept",
      "quantity",
      "unitOfMeasure",
      "amountUsd",
      "status",
      "notes",
    ],
    rows: [
      { unit: "wash", subModule: "wash-chemical", code: "RZ-CHM-101", title: "Neutral Cellulase Enzyme Batch Lot", partyOrDept: "Wet Wash Chemical Store", quantity: 450, unitOfMeasure: "Kg", amountUsd: 2610, status: "Approved", notes: "Liquor Ratio 1:8 | Imported via RowZero" },
      { unit: "wash", subModule: "wash-chemical", code: "RZ-CHM-102", title: "Potassium Permanganate Spray Mix", partyOrDept: "Denim Dry-Process", quantity: 180, unitOfMeasure: "Kg", amountUsd: 792, status: "Approved", notes: "PP Spray Zone B | Imported via RowZero" },
      { unit: "textile", subModule: "textile-dyeing", code: "RZ-DYE-201", title: "Reactive Black B High-Temp Jet Dye", partyOrDept: "Dyeing Jet-02", quantity: 1200, unitOfMeasure: "Kg", amountUsd: 5400, status: "In Progress", notes: "160 GSM Single Jersey | Imported via RowZero" },
      { unit: "textile", subModule: "textile-knitting", code: "RZ-KNT-301", title: "30s Combed Cotton Ring Spun Greige", partyOrDept: "Knitting Floor A", quantity: 3400, unitOfMeasure: "Kg", amountUsd: 11220, status: "Completed", notes: "4-Point QC Pass | Imported via RowZero" },
      { unit: "print-emb", subModule: "print-screen-digital", code: "RZ-PRT-401", title: "Waterbase Discharge Puff Print Lot", partyOrDept: "Carousel Line-01", quantity: 8500, unitOfMeasure: "Pcs", amountUsd: 2125, status: "Approved", notes: "Fastness Grade 4.5 | Imported via RowZero" },
    ],
  },
];

function parseDelimitedOrJsonPayload(
  rawText: string,
  hintName = "rowzero_remote_dataset"
): { name: string; format: string; columns: string[]; rows: Record<string, string | number | boolean | null>[] } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Remote RowZero / dataset response was empty.");
  }

  // Try JSON array or object
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.rows)
          ? parsed.rows
          : Array.isArray(parsed?.data)
            ? parsed.data
            : Array.isArray(parsed?.records)
              ? parsed.records
              : [parsed];
      const normalized = normalizeArrayRows(arr);
      return { name: hintName, format: "JSON", ...normalized };
    } catch {
      // Might be JSONL (multiple JSON objects per line)
    }
  }

  // Check JSONL (first non-empty line is JSON object)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines[0]?.trim().startsWith("{")) {
    const items: Record<string, any>[] = [];
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === "object") items.push(obj);
      } catch {}
    }
    if (items.length > 0) {
      const normalized = normalizeArrayRows(items);
      return { name: hintName, format: "JSONL", ...normalized };
    }
  }

  // Fallback CSV / TSV via PapaParse
  const parsed = Papa.parse<Record<string, any>>(trimmed, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
  });
  const normalized = normalizeArrayRows(parsed.data || []);
  return { name: hintName, format: "CSV", ...normalized };
}

function normalizeArrayRows(rawRows: Record<string, any>[]): {
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
} {
  const colSet = new Set<string>();
  const rows: Record<string, string | number | boolean | null>[] = [];
  for (const r of rawRows.slice(0, 25000)) {
    if (!r || typeof r !== "object") continue;
    const flat: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(r)) {
      const key = String(k || "col").trim();
      if (!key) continue;
      colSet.add(key);
      if (v === null || v === undefined) flat[key] = null;
      else if (typeof v === "boolean" || typeof v === "string") flat[key] = v;
      else if (typeof v === "number") flat[key] = Number.isFinite(v) ? v : null;
      else flat[key] = JSON.stringify(v);
    }
    rows.push(flat);
  }
  return { columns: Array.from(colSet), rows };
}

export async function fetchExternalRowZeroDataset(params: {
  mode: "workbook" | "url" | "preset";
  workbookId?: string;
  tableId?: string;
  remoteUrl?: string;
  presetId?: string;
  env: RowZeroApiEnvConfig;
}): Promise<{
  name: string;
  format: string;
  source: string;
  recommendedErpTable: "erp_orders" | "sewing_line_logs" | "erp_suite_records" | "rowzero_imported_datasets";
  suggestedPivot?: IndustrialDatasetPreset["suggestedPivot"];
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
}> {
  if (params.mode === "preset") {
    const preset = INDUSTRIAL_DATASET_PRESETS.find((p) => p.id === params.presetId) || INDUSTRIAL_DATASET_PRESETS[0];
    return {
      name: preset.name,
      format: "ROWZERO_PRESET",
      source: `Industrial Preset (${preset.id})`,
      recommendedErpTable: preset.recommendedErpTable,
      suggestedPivot: preset.suggestedPivot,
      columns: preset.columns,
      rows: preset.rows,
    };
  }

  if (params.mode === "workbook") {
    const wbId = String(params.workbookId || "").trim();
    const tblId = String(params.tableId || "").trim();
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(wbId) || !/^[a-zA-Z0-9_-]{1,80}$/.test(tblId)) {
      throw new Error("Invalid RowZero Workbook ID or Table ID format.");
    }
    if (!params.env.isApiConfigured) {
      throw new Error(
        "ROWZERO_API_KEY is not configured in server environment variables. Configure ROWZERO_API_KEY on the server or use a public HTTPS dataset URL / Industrial Preset."
      );
    }
    const target = `${params.env.baseUrl}/workbooks/${encodeURIComponent(wbId)}/tables/${encodeURIComponent(tblId)}/export?format=jsonl`;
    const res = await fetch(target, {
      headers: {
        Authorization: `Bearer ${params.env.apiKey}`,
        Accept: "application/json, text/csv, application/x-ndjson",
      },
    });
    if (!res.ok) {
      throw new Error(`RowZero API returned HTTP ${res.status}: ${res.statusText}`);
    }
    const text = await res.text();
    const parsed = parseDelimitedOrJsonPayload(text, `RowZero_${wbId}_${tblId}`);
    return {
      ...parsed,
      source: `RowZero Workbook API (${wbId}/${tblId})`,
      recommendedErpTable: "rowzero_imported_datasets",
    };
  }

  // Mode: "url" (SSRF-guarded HTTPS dataset connector)
  const safeUrl = validateSafeExternalDatasetUrl(params.remoteUrl || "");
  const res = await fetch(safeUrl.toString(), {
    headers: { Accept: "text/csv, application/json, application/x-ndjson, text/plain" },
  });
  if (!res.ok) {
    throw new Error(`Remote dataset endpoint returned HTTP ${res.status}`);
  }
  const text = await res.text();
  if (text.length > 15 * 1024 * 1024) {
    throw new Error("Remote dataset exceeds 15 MB inline limit.");
  }
  const filename = safeUrl.pathname.split("/").pop() || safeUrl.hostname;
  const parsed = parseDelimitedOrJsonPayload(text, filename);
  return {
    ...parsed,
    source: `HTTPS Connector (${safeUrl.hostname})`,
    recommendedErpTable: "rowzero_imported_datasets",
  };
}

export type DirectErpTargetTable =
  | "erp_orders"
  | "sewing_line_logs"
  | "erp_suite_records"
  | "rowzero_imported_datasets";

const ALLOWED_COMMIT_TABLES = new Set<DirectErpTargetTable>([
  "erp_orders",
  "sewing_line_logs",
  "erp_suite_records",
  "rowzero_imported_datasets",
]);

function resolveAuthorizedSet(user: {
  username: string;
  role: ErpUserRole;
  allowed_units?: ErpUnitScope[] | ["all"];
}): Set<PrimaryErpModule> {
  const isSuperAdmin =
    user.role === "super_admin" || String(user.username || "").toLowerCase() === "tanzirerp";
  const mods = isSuperAdmin
    ? PRIMARY_ERP_MODULES.map((m) => m.key)
    : getAccessibleModules(user.role, user.allowed_units);
  return new Set<PrimaryErpModule>(mods);
}

export async function commitRowZeroDatasetToErp(params: {
  db: any;
  user: { username: string; role: ErpUserRole; allowed_units?: ErpUnitScope[] | ["all"] };
  targetTable: DirectErpTargetTable;
  datasetName: string;
  rows: Record<string, any>[];
  columns: string[];
}): Promise<{
  success: boolean;
  targetTable: DirectErpTargetTable;
  datasetKey: string;
  importedCount: number;
}> {
  if (!ALLOWED_COMMIT_TABLES.has(params.targetTable)) {
    throw new Error(`Unsupported target ERP collection: ${params.targetTable}`);
  }
  if (!Array.isArray(params.rows) || params.rows.length === 0) {
    throw new Error("No rows supplied to commit into ERP.");
  }

  const allowedSet = resolveAuthorizedSet(params.user);
  const isSuperAdmin =
    params.user.role === "super_admin" || String(params.user.username || "").toLowerCase() === "tanzirerp";

  if (params.targetTable === "erp_orders" && !isSuperAdmin && !allowedSet.has("wash")) {
    throw new Error("Wash/Orders module permission required to commit directly into erp_orders.");
  }
  if (params.targetTable === "sewing_line_logs" && !isSuperAdmin && !allowedSet.has("garments")) {
    throw new Error("Garments module permission required to commit directly into sewing_line_logs.");
  }

  const now = new Date().toISOString();
  const batchRows = params.rows.slice(0, 2000);
  const slug =
    String(params.datasetName || "rowzero_dataset")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 36) || `ds_${Date.now()}`;

  let importedCount = 0;

  if (params.targetTable === "erp_orders") {
    for (let i = 0; i < batchRows.length; i++) {
      const r = batchRows[i];
      const fileNo = String(r.file_no || r.fileNo || r.order_ref || `RZ-${Date.now().toString().slice(-5)}-${i + 1}`);
      const docId = String(r.id || fileNo).replace(/[^a-zA-Z0-9_-]/g, "_");
      await params.db.setDoc("erp_orders", docId, {
        id: docId,
        buyer: String(r.buyer || "Unknown Buyer"),
        file_no: fileNo,
        style_no: String(r.style_no || r.styleNo || "STYLE-01"),
        item: String(r.item || "Garment"),
        color: String(r.color || "Assorted"),
        order_qty: Number(r.order_qty || r.orderQty || 0),
        wash_type: String(r.wash_type || r.washType || "Normal Wash"),
        sew_floor: String(r.sew_floor || r.sewFloor || "Floor-A"),
        cpl_qty_kg: Number(r.cpl_qty_kg || 0),
        status: String(r.status || "Running"),
        erp_date: String(r.erp_date || now.slice(0, 10)),
        erp_ship_date: String(r.erp_ship_date || ""),
        remarks: String(r.remarks || `Imported via RowZero API (${params.datasetName})`),
        imported_via: "rowzero_api",
        updated_at: now,
      });
      importedCount++;
    }
  } else if (params.targetTable === "sewing_line_logs") {
    for (let i = 0; i < batchRows.length; i++) {
      const r = batchRows[i];
      const docId = String(r.id || `rz_sew_${Date.now()}_${i + 1}`);
      await params.db.setDoc("sewing_line_logs", docId, {
        id: docId,
        log_date: String(r.log_date || r.date || now.slice(0, 10)),
        unit_name: String(r.unit_name || "Garments Unit-1"),
        floor_name: String(r.floor_name || "Floor-A"),
        line_name: String(r.line_name || r.line_or_mc || `Line-${i + 1}`),
        buyer: String(r.buyer || ""),
        style_no: String(r.style_no || ""),
        target_qty: Number(r.target_qty || 0),
        actual_ok: Number(r.actual_ok || r.produced_qty || 0),
        reject_qty: Number(r.reject_qty || r.rejected_qty || 0),
        defect_qty: Number(r.defect_qty || 0),
        smv: Number(r.smv || 0),
        used_operator: Number(r.used_operator || 0),
        used_helper: Number(r.used_helper || 0),
        work_hours: Number(r.work_hours || 10),
        npt_minutes: Number(r.npt_minutes || 0),
        efficiency_pct: Number(r.efficiency_pct || 0),
        imported_via: "rowzero_api",
        updated_at: now,
      });
      importedCount++;
    }
  } else if (params.targetTable === "erp_suite_records") {
    for (let i = 0; i < batchRows.length; i++) {
      const r = batchRows[i];
      const unitCandidate = String(r.unit || "core").toLowerCase() as PrimaryErpModule;
      const unit: PrimaryErpModule =
        isSuperAdmin || allowedSet.has(unitCandidate)
          ? unitCandidate
          : Array.from(allowedSet)[0] || "core";
      const docId = String(r.id || `rz_suite_${Date.now()}_${i + 1}`);
      await params.db.setDoc("erp_suite_records", docId, {
        id: docId,
        unit,
        subModule: String(r.subModule || `${unit}-general`),
        code: String(r.code || `RZ-${i + 1}`),
        title: String(r.title || r.style_no || r.buyer || "Imported RowZero Record"),
        partyOrDept: String(r.partyOrDept || r.buyer || "Operations"),
        quantity: Number(r.quantity || r.order_qty || r.produced_qty || 0),
        unitOfMeasure: String(r.unitOfMeasure || "Pcs"),
        amountUsd: Number(r.amountUsd || 0),
        status: String(r.status || "Active"),
        notes: String(r.notes || `Imported via RowZero (${params.datasetName})`),
        updatedBy: params.user.username,
        updatedAt: now,
      });
      importedCount++;
    }
  } else {
    // Store as a dedicated persisted industrial dataset inside rowzero_imported_datasets + catalog
    const datasetKey = `imported_${slug}`;
    await params.db.setDoc("rowzero_imported_datasets", datasetKey, {
      id: datasetKey,
      key: datasetKey,
      name: params.datasetName,
      columns: params.columns,
      rows: batchRows,
      rowCount: batchRows.length,
      importedBy: params.user.username,
      importedAt: now,
    });
    await params.db.setDoc("rowzero_dataset_catalog", datasetKey, {
      id: datasetKey,
      key: datasetKey,
      name: `${params.datasetName} (Imported)`,
      module: "shared",
      category: "RowZero Imported",
      description: `Imported ${batchRows.length} rows into ERP by ${params.user.username} on ${now.slice(0, 10)}.`,
      columns: params.columns,
      rowCount: batchRows.length,
      columnCount: params.columns.length,
      importedAt: now,
    });
    importedCount = batchRows.length;
    return {
      success: true,
      targetTable: params.targetTable,
      datasetKey,
      importedCount,
    };
  }

  return {
    success: true,
    targetTable: params.targetTable,
    datasetKey: params.targetTable === "sewing_line_logs" ? "sewing_efficiency" : params.targetTable,
    importedCount,
  };
}
