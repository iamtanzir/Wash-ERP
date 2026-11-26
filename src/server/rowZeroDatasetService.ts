/**
 * RowZero ERP Dataset Catalog & Live Connector Service
 * Supplies RBAC-filtered, sanitized live ERP tables for RowZero Studio & external RowZero (.parquet / .jsonl) export.
 */

import {
  getAccessibleModules,
  PRIMARY_ERP_MODULES,
  type ErpUnitScope,
  type ErpUserRole,
  type PrimaryErpModule,
} from "../lib/rbac.js";

export interface RowZeroDatasetMeta {
  key: string;
  name: string;
  module: PrimaryErpModule | "shared";
  category: string;
  description: string;
  rowCount: number;
  columnCount: number;
  suggestedPivot: {
    rowField: string;
    columnField: string;
    valueField: string;
    aggregation: "SUM" | "AVG" | "COUNT";
  };
  suggestedComputedColumns: Array<{
    name: string;
    formula: string;
  }>;
}

const SENSITIVE_KEYS = ["password", "secret", "token", "api_key", "apikey", "passhash", "private_key"];

function isSensitive(key: string): boolean {
  const lower = key.toLowerCase();
  return SENSITIVE_KEYS.some((p) => lower.includes(p));
}

function sanitizeFlatRow(row: Record<string, any>): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(row || {})) {
    if (isSensitive(k)) continue;
    if (v === null || v === undefined) {
      out[k] = null;
    } else if (typeof v === "number") {
      out[k] = Number.isFinite(v) ? v : null;
    } else if (typeof v === "boolean" || typeof v === "string") {
      out[k] = v;
    } else {
      try {
        out[k] = JSON.stringify(v);
      } catch {
        out[k] = String(v);
      }
    }
  }
  return out;
}

async function safeGetDocs(db: any, collection: string): Promise<any[]> {
  try {
    const res = await Promise.resolve(db.getDocs(collection));
    return Array.isArray(res) ? res : [];
  } catch {
    return [];
  }
}

interface DatasetSpec {
  key: string;
  name: string;
  module: PrimaryErpModule;
  category: string;
  description: string;
  suggestedPivot: RowZeroDatasetMeta["suggestedPivot"];
  suggestedComputedColumns: RowZeroDatasetMeta["suggestedComputedColumns"];
  loader: (db: any, allowedSet: Set<PrimaryErpModule>) => Promise<Record<string, any>[]>;
}

const DATASET_SPECS: DatasetSpec[] = [
  {
    key: "erp_orders",
    name: "Order Master & Combo Position",
    module: "wash",
    category: "Production & Orders",
    description: "Live ERP production orders with buyer, style, order qty, wash type, sewing floor, CPL Kg & ship dates.",
    suggestedPivot: { rowField: "buyer", columnField: "status", valueField: "order_qty", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "cpl_ratio_g_per_pc", formula: "=IFERROR(ROUND([cpl_qty_kg] * 1000 / [order_qty], 1), 0)" },
    ],
    loader: async (db) => safeGetDocs(db, "erp_orders"),
  },
  {
    key: "daily_logs",
    name: "Daily Production Logs (Recv & Delivery)",
    module: "wash",
    category: "Production & Orders",
    description: "First Recv and Last Delivery daily log entries with received, delivered, and ready-for-delivery quantities.",
    suggestedPivot: { rowField: "log_date", columnField: "unit", valueField: "delivered_qty", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "net_wip_delta", formula: "=[received_qty] - [delivered_qty]" },
      { name: "delivery_ratio_pct", formula: "=PCT([delivered_qty], [received_qty])" },
    ],
    loader: async (db) => safeGetDocs(db, "daily_logs"),
  },
  {
    key: "transfer_logs",
    name: "Lot-Wise Handoff & In-Transit Ledger",
    module: "shared",
    category: "Supply Chain & Loop",
    description: "Challan-level lot handoffs between stages (Cutting, Print, Sewing, Wash, Finishing) with reject & in-transit balances.",
    suggestedPivot: { rowField: "from_stage", columnField: "to_stage", valueField: "sent_qty", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "in_transit_qty", formula: "=[sent_qty] - [received_qty] - [rejected_qty]" },
      { name: "receipt_rate_pct", formula: "=PCT([received_qty], [sent_qty])" },
    ],
    loader: async (db) => safeGetDocs(db, "transfer_logs"),
  },
  {
    key: "merchandising_orders",
    name: "13-Stage Order Booking & Traceability",
    module: "core",
    category: "Merchandising",
    description: "Master order bookings tracking Yarn -> Knit -> Dye -> Cut -> Print -> Sew -> Wash -> Finish -> Ship.",
    suggestedPivot: { rowField: "buyer", columnField: "status", valueField: "orderQty", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "order_value_usd", formula: "=ROUND([orderQty] * [fobPriceUsd], 2)" },
    ],
    loader: async (db) => {
      const docs = await safeGetDocs(db, "merchandising_orders");
      return docs.map((d) => ({
        id: d.id,
        orderRef: d.orderRef || d.fileNo || d.id,
        buyer: d.buyer || "",
        styleNo: d.styleNo || "",
        item: d.item || "",
        season: d.season || "",
        orderQty: Number(d.orderQty || 0),
        fobPriceUsd: Number(d.fobPriceUsd || 0),
        smv: Number(d.smv || 0),
        shipDate: d.shipDate || "",
        status: d.status || "OPEN",
        currentStage: d.currentStage || "",
        progressPct: Number(d.progressPct || 0),
      }));
    },
  },
  {
    key: "sewing_efficiency",
    name: "Line-Wise Sewing Efficiency & NPT",
    module: "garments",
    category: "Garments Unit",
    description: "Daily unit, floor, and line-wise sewing target vs actual, efficiency %, SMV, operators, helpers, NPT & rejections.",
    suggestedPivot: { rowField: "unit_name", columnField: "floor_name", valueField: "actual_ok", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "achievement_pct", formula: "=PCT([actual_ok], [target_qty])" },
      { name: "deviation_pcs", formula: "=[actual_ok] - [target_qty]" },
    ],
    loader: async (db) => safeGetDocs(db, "sewing_line_logs"),
  },
  {
    key: "wash_shift_reports",
    name: "3-Shift Wash Machine Production",
    module: "wash",
    category: "Wash Unit",
    description: "Flattened machine-by-machine Shift A/B/C output with Dyeing, Neutral/Heavy, AcidWash batches, pcs & Kg.",
    suggestedPivot: { rowField: "shift", columnField: "mcNo", valueField: "weightKg", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "total_batches", formula: "=[dyeingBatch] + [neutralHeavyBatch] + [acidWashBatch]" },
      { name: "total_pcs", formula: "=[dyeingPcs] + [neutralHeavyPcs] + [acidWashPcs]" },
    ],
    loader: async (db) => {
      const reports = await safeGetDocs(db, "wash_shift_reports");
      const flat: Record<string, any>[] = [];
      for (const rep of reports) {
        const rows = Array.isArray(rep.rows) ? rep.rows : [];
        for (const r of rows) {
          flat.push({
            date: rep.date || "",
            shift: rep.shift || "A",
            targetKg: Number(rep.targetKg || 2500),
            mcNo: r.mcNo || "",
            operatorName: r.operatorName || "",
            dyeingBatch: Number(r.dyeingBatch || 0),
            dyeingPcs: Number(r.dyeingPcs || 0),
            neutralHeavyBatch: Number(r.neutralHeavyBatch || 0),
            neutralHeavyPcs: Number(r.neutralHeavyPcs || 0),
            acidWashBatch: Number(r.acidWashBatch || 0),
            acidWashPcs: Number(r.acidWashPcs || 0),
            weightKg: Number(r.weightKg || 0),
            remarks: r.remarks || "",
          });
        }
      }
      return flat;
    },
  },
  {
    key: "wash_rejections",
    name: "Multi-Buyer Wash Rejection Matrix",
    module: "wash",
    category: "Wash Unit",
    description: "Before-Wash and After-Wash garment rejection entries broken down by Buyer, ERP No, Colour and XS–XXL sizes.",
    suggestedPivot: { rowField: "buyer", columnField: "rejectionType", valueField: "ttl", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "size_sum_check", formula: "=[xs] + [s] + [m] + [l] + [xl] + [xxl] + [noSize]" },
    ],
    loader: async (db) => safeGetDocs(db, "wash_rejections"),
  },
  {
    key: "buyer_data_bank",
    name: "Buyer Data Bank (Archived History)",
    module: "wash",
    category: "Archive & Analytics",
    description: "Preserved historical completed orders archived via Next Plan Clear without data loss.",
    suggestedPivot: { rowField: "buyer", columnField: "wash_type", valueField: "total_delivered", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "fulfillment_pct", formula: "=PCT([total_delivered], [order_qty])" },
    ],
    loader: async (db) => safeGetDocs(db, "buyer_data_bank"),
  },
  {
    key: "suite_records",
    name: "Multi-Unit Industrial ERP Suite Ledger",
    module: "shared",
    category: "All Units",
    description: "Unified operational ledger across authorized units (Core, Textile, Garments, Print & Emb, Wash, Logistics).",
    suggestedPivot: { rowField: "unit", columnField: "status", valueField: "quantity", aggregation: "SUM" },
    suggestedComputedColumns: [
      { name: "unit_cost_usd", formula: "=IFERROR(ROUND([amountUsd] / [quantity], 3), 0)" },
    ],
    loader: async (db, allowedSet) => {
      const docs = await safeGetDocs(db, "erp_suite_records");
      return docs.filter((d) => allowedSet.has(String(d?.unit || "core").toLowerCase() as PrimaryErpModule));
    },
  },
];

function resolveAuthorizedModules(user: {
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

export async function listRowZeroDatasetsForUser(
  db: any,
  user: { username: string; role: ErpUserRole; allowed_units?: ErpUnitScope[] | ["all"] }
): Promise<RowZeroDatasetMeta[]> {
  const allowedSet = resolveAuthorizedModules(user);
  const availableSpecs = DATASET_SPECS.filter(
    (s) => s.module === "shared" || allowedSet.has(s.module)
  );

  const results = await Promise.all(
    availableSpecs.map(async (spec) => {
      const raw = await spec.loader(db, allowedSet);
      const colSet = new Set<string>();
      for (const r of raw.slice(0, 50)) {
        for (const k of Object.keys(r || {})) {
          if (!isSensitive(k)) colSet.add(k);
        }
      }
      return {
        key: spec.key,
        name: spec.name,
        module: spec.module,
        category: spec.category,
        description: spec.description,
        rowCount: raw.length,
        columnCount: colSet.size,
        suggestedPivot: spec.suggestedPivot,
        suggestedComputedColumns: spec.suggestedComputedColumns,
      };
    })
  );

  const customDocs = await safeGetDocs(db, "rowzero_imported_datasets");
  const customMetas: RowZeroDatasetMeta[] = customDocs
    .filter((d) => d && typeof d.key === "string" && Array.isArray(d.rows))
    .map((d) => {
      const cols: string[] = Array.isArray(d.columns) ? d.columns : Object.keys(d.rows[0] || {});
      const firstNum =
        cols.find((c) => d.rows.slice(0, 20).some((r: any) => typeof r?.[c] === "number")) || cols[cols.length - 1] || "id";
      const firstText =
        cols.find((c) => d.rows.slice(0, 20).some((r: any) => typeof r?.[c] === "string" && String(r[c]).trim() !== "")) ||
        cols[0] ||
        "id";
      return {
        key: String(d.key),
        name: `${d.name || d.key} (Imported)`,
        module: "shared",
        category: "RowZero Imported",
        description: `Imported industrial dataset (${Number(d.rowCount || d.rows.length).toLocaleString()} rows) committed by ${d.importedBy || "user"}.`,
        rowCount: d.rows.length,
        columnCount: cols.length,
        suggestedPivot: {
          rowField: firstText,
          columnField: "",
          valueField: firstNum,
          aggregation: "SUM",
        },
        suggestedComputedColumns: [],
      };
    });

  return [...results, ...customMetas];
}

export async function loadRowZeroDatasetForUser(
  db: any,
  user: { username: string; role: ErpUserRole; allowed_units?: ErpUnitScope[] | ["all"] },
  datasetKey: string
): Promise<{
  meta: RowZeroDatasetMeta;
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  loadedAt: string;
} | null> {
  const allowedSet = resolveAuthorizedModules(user);
  const spec = DATASET_SPECS.find((s) => s.key === datasetKey);

  if (spec) {
    if (spec.module !== "shared" && !allowedSet.has(spec.module)) {
      return null;
    }

    const raw = await spec.loader(db, allowedSet);
    const colSet = new Set<string>();
    const rows = raw.map((r) => {
      const clean = sanitizeFlatRow(r);
      for (const k of Object.keys(clean)) colSet.add(k);
      return clean;
    });

    const columns = Array.from(colSet);
    return {
      meta: {
        key: spec.key,
        name: spec.name,
        module: spec.module,
        category: spec.category,
        description: spec.description,
        rowCount: rows.length,
        columnCount: columns.length,
        suggestedPivot: spec.suggestedPivot,
        suggestedComputedColumns: spec.suggestedComputedColumns,
      },
      columns,
      rows,
      loadedAt: new Date().toISOString(),
    };
  }

  // Fallback: check persisted custom datasets committed via RowZero API
  try {
    const customDoc = await Promise.resolve(db.getDoc("rowzero_imported_datasets", datasetKey));
    if (!customDoc || !Array.isArray(customDoc.rows)) return null;
    const colSet = new Set<string>(Array.isArray(customDoc.columns) ? customDoc.columns : []);
    const rows = customDoc.rows.map((r: Record<string, any>) => {
      const clean = sanitizeFlatRow(r);
      for (const k of Object.keys(clean)) colSet.add(k);
      return clean;
    });
    const columns = Array.from(colSet);
    const firstNum =
      columns.find((c) => rows.slice(0, 20).some((r: any) => typeof r?.[c] === "number")) || columns[columns.length - 1] || "id";
    const firstText =
      columns.find((c) => rows.slice(0, 20).some((r: any) => typeof r?.[c] === "string" && String(r[c]).trim() !== "")) ||
      columns[0] ||
      "id";
    return {
      meta: {
        key: String(customDoc.key || datasetKey),
        name: `${customDoc.name || datasetKey} (Imported)`,
        module: "shared",
        category: "RowZero Imported",
        description: `Imported industrial dataset (${rows.length.toLocaleString()} rows) committed by ${customDoc.importedBy || "user"}.`,
        rowCount: rows.length,
        columnCount: columns.length,
        suggestedPivot: {
          rowField: firstText,
          columnField: "",
          valueField: firstNum,
          aggregation: "SUM",
        },
        suggestedComputedColumns: [],
      },
      columns,
      rows,
      loadedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
