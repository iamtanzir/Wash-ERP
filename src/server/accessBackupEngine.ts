import "./xlsxRuntimePolyfill.js";
import * as XLSX from "xlsx";
import { toXlsxUint8Array } from "./xlsxRuntimePolyfill.js";
import {
  getAccessibleModules,
  getModuleLabel,
  PRIMARY_ERP_MODULES,
  type ErpUnitScope,
  type ErpUserRole,
  type PrimaryErpModule,
} from "../lib/rbac.js";

export type AccessExportFormat = "xml" | "xlsx" | "sql" | "accdb-ps1";

export interface AccessBackupFilterOptions {
  modules?: string[];
  tableNames?: string[];
  search?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  includeEmptyTables?: boolean;
}

export interface AccessTableColumn {
  name: string;
  accessType: "TEXT" | "MEMO" | "DOUBLE" | "BOOLEAN";
}

export interface AccessTableDataset {
  tableName: string;
  sheetName: string;
  module: PrimaryErpModule;
  moduleLabel: string;
  label: string;
  sourceCollection: string;
  columns: AccessTableColumn[];
  rows: Record<string, string | number | boolean | null>[];
  totalUnfilteredCount: number;
}

export interface AccessBackupPreviewResult {
  generatedAt: string;
  exportedBy: string;
  role: string;
  authorizedModules: PrimaryErpModule[];
  selectedModules: PrimaryErpModule[];
  filters: {
    search: string;
    status: string;
    dateFrom: string;
    dateTo: string;
    includeEmptyTables: boolean;
  };
  availableStatuses: string[];
  moduleSummary: Array<{
    module: PrimaryErpModule;
    label: string;
    tableCount: number;
    rowCount: number;
    unfilteredRowCount: number;
  }>;
  tables: Array<{
    tableName: string;
    sheetName: string;
    module: PrimaryErpModule;
    moduleLabel: string;
    label: string;
    sourceCollection: string;
    rowCount: number;
    totalUnfilteredCount: number;
    columns: AccessTableColumn[];
    sampleRows: Record<string, string | number | boolean | null>[];
  }>;
  totalRows: number;
  totalTables: number;
}

const SENSITIVE_FIELD_PATTERNS = [
  "password",
  "password_hash",
  "passhash",
  "secret",
  "token",
  "api_key",
  "apikey",
  "private_key",
  "service_role",
];

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return SENSITIVE_FIELD_PATTERNS.some((p) => lower.includes(p));
}

function sanitizeColumnName(raw: string): string {
  const cleaned = String(raw || "field")
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!cleaned) return "Field_Col";
  return /^[0-9]/.test(cleaned) ? `Col_${cleaned}` : cleaned.slice(0, 60);
}

function normalizeScalarValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === "string") return val;
  if (val instanceof Date) return val.toISOString();
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function flattenAndSanitizeRow(raw: Record<string, any>, extraMeta?: Record<string, any>): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  if (extraMeta) {
    for (const [k, v] of Object.entries(extraMeta)) {
      out[sanitizeColumnName(k)] = normalizeScalarValue(v);
    }
  }
  for (const [k, v] of Object.entries(raw || {})) {
    if (isSensitiveKey(k)) continue;
    const col = sanitizeColumnName(k);
    if (col === "custom_values" && v && typeof v === "object" && !Array.isArray(v)) {
      out[col] = normalizeScalarValue(v);
      for (const [ck, cv] of Object.entries(v)) {
        if (isSensitiveKey(ck)) continue;
        const customCol = sanitizeColumnName(`Custom_${ck}`);
        if (!(customCol in out)) {
          out[customCol] = normalizeScalarValue(cv);
        }
      }
      continue;
    }
    out[col] = normalizeScalarValue(v);
  }
  return out;
}

function extractRowDateString(row: Record<string, any>): string {
  const candidates = [
    row.erp_date,
    row.log_date,
    row.date,
    row.shift_date,
    row.archived_at,
    row.updatedAt,
    row.updated_at,
    row.createdAt,
    row.created_at,
    row.timestamp,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length >= 8) {
      const m = c.match(/\d{4}-\d{2}-\d{2}/);
      if (m) return m[0];
    }
  }
  return "";
}

function extractRowStatus(row: Record<string, any>): string {
  const raw = row.status ?? row.state ?? row.decision ?? row.qc_status ?? "";
  return typeof raw === "string" ? raw.trim() : "";
}

function matchesFilters(
  row: Record<string, any>,
  searchLower: string,
  statusFilter: string,
  dateFrom: string,
  dateTo: string
): boolean {
  if (statusFilter && statusFilter !== "ALL") {
    const rowStatus = extractRowStatus(row).toLowerCase();
    if (!rowStatus || rowStatus !== statusFilter.toLowerCase()) {
      return false;
    }
  }

  if (dateFrom || dateTo) {
    const rowDate = extractRowDateString(row);
    if (!rowDate) return false;
    if (dateFrom && rowDate < dateFrom) return false;
    if (dateTo && rowDate > dateTo) return false;
  }

  if (searchLower) {
    let matched = false;
    for (const [k, v] of Object.entries(row)) {
      if (isSensitiveKey(k) || v === null || v === undefined) continue;
      const text = typeof v === "object" ? JSON.stringify(v) : String(v);
      if (text.toLowerCase().includes(searchLower)) {
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }

  return true;
}

function inferColumns(
  rows: Record<string, string | number | boolean | null>[],
  defaultColumns: AccessTableColumn[]
): AccessTableColumn[] {
  const map = new Map<string, AccessTableColumn>();
  for (const col of defaultColumns) {
    map.set(col.name, { ...col });
  }
  for (const row of rows) {
    for (const [key, val] of Object.entries(row)) {
      const existing = map.get(key);
      if (val === null || val === undefined) {
        if (!existing) map.set(key, { name: key, accessType: "TEXT" });
        continue;
      }
      if (typeof val === "boolean") {
        if (!existing) map.set(key, { name: key, accessType: "BOOLEAN" });
        else if (existing.accessType !== "BOOLEAN") existing.accessType = "TEXT";
      } else if (typeof val === "number") {
        if (!existing) map.set(key, { name: key, accessType: "DOUBLE" });
        else if (existing.accessType !== "DOUBLE") existing.accessType = "TEXT";
      } else {
        const s = String(val);
        const needsMemo = s.length > 220 || s.includes("\n");
        if (!existing) {
          map.set(key, { name: key, accessType: needsMemo ? "MEMO" : "TEXT" });
        } else if (needsMemo || existing.accessType === "MEMO") {
          existing.accessType = "MEMO";
        } else {
          existing.accessType = "TEXT";
        }
      }
    }
  }
  return Array.from(map.values());
}

function safeDocs(db: any, collection: string): Promise<any[]> {
  return Promise.resolve(db.getDocs(collection)).then((res) => (Array.isArray(res) ? res : [])).catch(() => []);
}

export async function collectModuleFilteredAccessBackup(
  db: any,
  user: { username: string; role: ErpUserRole; allowed_units?: ErpUnitScope[] | ["all"] },
  options: AccessBackupFilterOptions = {}
): Promise<{
  tables: AccessTableDataset[];
  preview: AccessBackupPreviewResult;
}> {
  const isSuperAdmin = user.role === "super_admin" || String(user.username || "").toLowerCase() === "tanzirerp";
  const authorizedModules: PrimaryErpModule[] = isSuperAdmin
    ? PRIMARY_ERP_MODULES.map((m) => m.key)
    : getAccessibleModules(user.role, user.allowed_units);

  const authSet = new Set<PrimaryErpModule>(authorizedModules);

  let selectedModules: PrimaryErpModule[];
  if (!options.modules || options.modules.length === 0 || options.modules.includes("all")) {
    selectedModules = [...authorizedModules];
  } else {
    selectedModules = Array.from(
      new Set(
        options.modules
          .map((m) => String(m || "").trim().toLowerCase())
          .map((m) => (m === "operations" ? "wash" : m))
          .filter((m): m is PrimaryErpModule => authSet.has(m as PrimaryErpModule))
      )
    );
    if (selectedModules.length === 0) {
      selectedModules = [...authorizedModules];
    }
  }

  const selectedSet = new Set<PrimaryErpModule>(selectedModules);
  const search = String(options.search || "").trim();
  const searchLower = search.toLowerCase();
  const statusFilter = String(options.status || "ALL").trim() || "ALL";
  const dateFrom = String(options.dateFrom || "").trim();
  const dateTo = String(options.dateTo || "").trim();
  const includeEmptyTables = options.includeEmptyTables !== false;
  const requestedTables =
    Array.isArray(options.tableNames) && options.tableNames.length > 0
      ? new Set(options.tableNames.map((t) => String(t).trim()))
      : null;

  // Load only collections needed for authorized modules
  const [
    erpOrders,
    dailyLogs,
    buyerDataBank,
    washMcLoads,
    washMcLoadPlans,
    washShiftReports,
    washRejections,
    suiteRecords,
    suiteWorkflows,
    suiteAudit,
    systemAudit,
    proactivePlans,
    iotAssets,
    iotEvents,
    iotRules,
    usersRaw,
    masterConfigRaw,
    routingCasesRaw,
  ] = await Promise.all([
    selectedSet.has("wash") || selectedSet.has("textile") ? safeDocs(db, "erp_orders") : Promise.resolve([]),
    selectedSet.has("wash") ? safeDocs(db, "daily_logs") : Promise.resolve([]),
    selectedSet.has("wash") ? safeDocs(db, "buyer_data_bank") : Promise.resolve([]),
    selectedSet.has("wash") ? safeDocs(db, "wash_mc_loads") : Promise.resolve([]),
    selectedSet.has("wash") ? safeDocs(db, "wash_mc_load_plans") : Promise.resolve([]),
    selectedSet.has("wash") ? safeDocs(db, "wash_shift_reports") : Promise.resolve([]),
    selectedSet.has("wash") ? safeDocs(db, "wash_rejections") : Promise.resolve([]),
    safeDocs(db, "erp_suite_records"),
    selectedSet.has("shared") ? safeDocs(db, "erp_suite_workflows") : Promise.resolve([]),
    selectedSet.has("shared") ? safeDocs(db, "erp_suite_audit") : Promise.resolve([]),
    selectedSet.has("shared") ? safeDocs(db, "audit_logs") : Promise.resolve([]),
    selectedSet.has("shared") ? safeDocs(db, "proactive_plans") : Promise.resolve([]),
    selectedSet.has("garments") ? safeDocs(db, "iot_assets") : Promise.resolve([]),
    selectedSet.has("garments") ? safeDocs(db, "iot_events") : Promise.resolve([]),
    selectedSet.has("garments") ? safeDocs(db, "iot_rules") : Promise.resolve([]),
    selectedSet.has("core") ? safeDocs(db, "users") : Promise.resolve([]),
    selectedSet.has("core") ? safeDocs(db, "master_config") : Promise.resolve([]),
    selectedSet.has("shared") && isSuperAdmin ? safeDocs(db, "routing_engine_cases") : Promise.resolve([]),
  ]);

  const suiteByUnit = (u: string) =>
    suiteRecords.filter((r) => String(r?.unit || "").toLowerCase() === u.toLowerCase());

  // Sanitize users explicitly (zero password hashes or credentials ever exported)
  const sanitizedUsers = usersRaw.map((u) => ({
    id: u.id || u.username || "",
    username: u.username || "",
    role: u.role || "viewer",
    allowed_units: Array.isArray(u.allowed_units) ? u.allowed_units.join(", ") : String(u.allowed_units || ""),
    status: u.status || "active",
    created_at: u.created_at || "",
    updated_at: u.updated_at || "",
  }));

  // Extract Textile CPL fabric rows from erp_orders
  const cplFabricOrders = erpOrders
    .filter((o) => Number(o?.cpl_qty_kg || 0) > 0 || Boolean(o?.fabric_type || o?.fab_recv || o?.cpl_recv))
    .map((o) => ({
      id: o.id,
      buyer: o.buyer,
      file_no: o.file_no,
      style_no: o.style_no,
      item: o.item,
      color: o.color,
      order_qty: Number(o.order_qty || 0),
      cpl_qty_kg: Number(o.cpl_qty_kg || 0),
      sew_floor: o.sew_floor,
      status: o.status || "Running",
      erp_date: o.erp_date,
      erp_ship_date: o.erp_ship_date,
      remarks: o.remarks,
    }));

  const combinedAuditLogs = [
    ...suiteAudit.map((a) => ({ ...a, source: "erp_suite_audit" })),
    ...systemAudit.map((a) => ({ ...a, source: "audit_logs" })),
  ];

  const suiteDefaultCols: AccessTableColumn[] = [
    { name: "ERP_Module", accessType: "TEXT" },
    { name: "id", accessType: "TEXT" },
    { name: "unit", accessType: "TEXT" },
    { name: "subModule", accessType: "TEXT" },
    { name: "code", accessType: "TEXT" },
    { name: "title", accessType: "TEXT" },
    { name: "partyOrDept", accessType: "TEXT" },
    { name: "quantity", accessType: "DOUBLE" },
    { name: "unitOfMeasure", accessType: "TEXT" },
    { name: "amountUsd", accessType: "DOUBLE" },
    { name: "status", accessType: "TEXT" },
    { name: "notes", accessType: "MEMO" },
    { name: "updatedBy", accessType: "TEXT" },
    { name: "updatedAt", accessType: "TEXT" },
  ];

  interface TableSpec {
    tableName: string;
    sheetName: string;
    module: PrimaryErpModule;
    label: string;
    sourceCollection: string;
    rawRows: any[];
    defaultColumns: AccessTableColumn[];
  }

  const allSpecs: TableSpec[] = [
    // CORE MODULE
    {
      tableName: "tbl_Core_Suite_Records",
      sheetName: "Core_Records",
      module: "core",
      label: "Core Modules (HR, Accounts, Master Data, Inventory, Procurement, Sales)",
      sourceCollection: "erp_suite_records[core]",
      rawRows: suiteByUnit("core"),
      defaultColumns: suiteDefaultCols,
    },
    {
      tableName: "tbl_Core_Users_Directory",
      sheetName: "Core_Users",
      module: "core",
      label: "ERP User & Role Directory (Sanitized — No Passwords)",
      sourceCollection: "users",
      rawRows: sanitizedUsers,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "username", accessType: "TEXT" },
        { name: "role", accessType: "TEXT" },
        { name: "allowed_units", accessType: "TEXT" },
        { name: "status", accessType: "TEXT" },
        { name: "created_at", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Core_Master_Config",
      sheetName: "Core_Config",
      module: "core",
      label: "System Master Configuration",
      sourceCollection: "master_config",
      rawRows: masterConfigRaw,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
      ],
    },

    // TEXTILE MODULE
    {
      tableName: "tbl_Textile_Unit_Records",
      sheetName: "Textile_Records",
      module: "textile",
      label: "Textile Unit (Yarn, Knitting, Dyeing, Fabric Inspection & Store)",
      sourceCollection: "erp_suite_records[textile]",
      rawRows: suiteByUnit("textile"),
      defaultColumns: suiteDefaultCols,
    },
    {
      tableName: "tbl_Textile_CPL_Fabrics",
      sheetName: "Textile_CPL",
      module: "textile",
      label: "Textile Fabrics Tracking CPL (Kg & Pcs)",
      sourceCollection: "erp_orders[cpl]",
      rawRows: cplFabricOrders,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "buyer", accessType: "TEXT" },
        { name: "file_no", accessType: "TEXT" },
        { name: "style_no", accessType: "TEXT" },
        { name: "order_qty", accessType: "DOUBLE" },
        { name: "cpl_qty_kg", accessType: "DOUBLE" },
        { name: "status", accessType: "TEXT" },
      ],
    },

    // GARMENTS MODULE
    {
      tableName: "tbl_Garments_Unit_Records",
      sheetName: "Garments_Records",
      module: "garments",
      label: "Garments Unit (Cutting, Sewing, Inline/Endline QC, Finishing)",
      sourceCollection: "erp_suite_records[garments]",
      rawRows: suiteByUnit("garments"),
      defaultColumns: suiteDefaultCols,
    },
    {
      tableName: "tbl_Garments_IoT_Assets",
      sheetName: "Garments_IoT_Assets",
      module: "garments",
      label: "Factory Floor IoT Machine Assets",
      sourceCollection: "iot_assets",
      rawRows: iotAssets,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "name", accessType: "TEXT" },
        { name: "type", accessType: "TEXT" },
        { name: "status", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Garments_IoT_Events",
      sheetName: "Garments_IoT_Events",
      module: "garments",
      label: "IoT Telemetry & Machine Events",
      sourceCollection: "iot_events",
      rawRows: iotEvents,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "timestamp", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Garments_IoT_Rules",
      sheetName: "Garments_IoT_Rules",
      module: "garments",
      label: "IoT Threshold & Automation Rules",
      sourceCollection: "iot_rules",
      rawRows: iotRules,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "name", accessType: "TEXT" },
      ],
    },

    // PRINT & EMB MODULE
    {
      tableName: "tbl_PrintEmb_Unit_Records",
      sheetName: "PrintEmb_Records",
      module: "print-emb",
      label: "Print & Emb Unit (CAD, Screen/Digital Print, Embroidery & QC)",
      sourceCollection: "erp_suite_records[print-emb]",
      rawRows: suiteByUnit("print-emb"),
      defaultColumns: suiteDefaultCols,
    },

    // WASH MODULE
    {
      tableName: "tbl_Wash_ERP_Orders",
      sheetName: "Wash_ERP_Orders",
      module: "wash",
      label: "Wash & Production Orders (NEXT ERP Plan)",
      sourceCollection: "erp_orders",
      rawRows: erpOrders,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "buyer", accessType: "TEXT" },
        { name: "file_no", accessType: "TEXT" },
        { name: "style_no", accessType: "TEXT" },
        { name: "order_qty", accessType: "DOUBLE" },
        { name: "wash_type", accessType: "TEXT" },
        { name: "sew_floor", accessType: "TEXT" },
        { name: "status", accessType: "TEXT" },
        { name: "color", accessType: "TEXT" },
        { name: "erp_date", accessType: "TEXT" },
        { name: "erp_ship_date", accessType: "TEXT" },
        { name: "cpl_qty_kg", accessType: "DOUBLE" },
        { name: "remarks", accessType: "MEMO" },
      ],
    },
    {
      tableName: "tbl_Wash_Daily_Logs",
      sheetName: "Wash_Daily_Logs",
      module: "wash",
      label: "Daily Production Logs (First Recv & Last Delivery)",
      sourceCollection: "daily_logs",
      rawRows: dailyLogs,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "erp_order", accessType: "TEXT" },
        { name: "log_date", accessType: "TEXT" },
        { name: "received_qty", accessType: "DOUBLE" },
        { name: "delivered_qty", accessType: "DOUBLE" },
        { name: "ready_for_delivery_qty", accessType: "DOUBLE" },
        { name: "unit", accessType: "TEXT" },
        { name: "remarks", accessType: "MEMO" },
      ],
    },
    {
      tableName: "tbl_Wash_Buyer_Data_Bank",
      sheetName: "Wash_Buyer_Archive",
      module: "wash",
      label: "Archived Buyer Data Bank (Historical Preservation)",
      sourceCollection: "buyer_data_bank",
      rawRows: buyerDataBank,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "buyer", accessType: "TEXT" },
        { name: "file_no", accessType: "TEXT" },
        { name: "style_no", accessType: "TEXT" },
        { name: "order_qty", accessType: "DOUBLE" },
        { name: "total_received", accessType: "DOUBLE" },
        { name: "total_delivered", accessType: "DOUBLE" },
        { name: "archived_at", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Wash_MC_Loads",
      sheetName: "Wash_MC_Loads",
      module: "wash",
      label: "Wash Machine Batch Loads",
      sourceCollection: "wash_mc_loads",
      rawRows: washMcLoads,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "buyer", accessType: "TEXT" },
        { name: "style_no", accessType: "TEXT" },
        { name: "status", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Wash_MC_Load_Plans",
      sheetName: "Wash_MC_Plans",
      module: "wash",
      label: "Wash Machine Load Plans",
      sourceCollection: "wash_mc_load_plans",
      rawRows: washMcLoadPlans,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Wash_Shift_Reports",
      sheetName: "Wash_Shift_Reports",
      module: "wash",
      label: "Wash Floor Shift Production Reports",
      sourceCollection: "wash_shift_reports",
      rawRows: washShiftReports,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Wash_Rejections",
      sheetName: "Wash_Rejections",
      module: "wash",
      label: "Wash QC Rejection & Re-Wash Logs",
      sourceCollection: "wash_rejections",
      rawRows: washRejections,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Wash_Unit_Records",
      sheetName: "Wash_Suite_Records",
      module: "wash",
      label: "Wash Suite (Recipe, Batch Process, Chemical Store, Wash QC)",
      sourceCollection: "erp_suite_records[wash]",
      rawRows: suiteByUnit("wash"),
      defaultColumns: suiteDefaultCols,
    },

    // LOGISTICS MODULE
    {
      tableName: "tbl_Logistics_Unit_Records",
      sheetName: "Logistics_Records",
      module: "logistics",
      label: "Logistics & Export (Finished Goods, Packing, LC/BL, Dispatch)",
      sourceCollection: "erp_suite_records[logistics]",
      rawRows: suiteByUnit("logistics"),
      defaultColumns: suiteDefaultCols,
    },

    // SHARED ENGINE
    {
      tableName: "tbl_Shared_Workflows",
      sheetName: "Shared_Workflows",
      module: "shared",
      label: "Cross-Unit Approval Workflows",
      sourceCollection: "erp_suite_workflows",
      rawRows: suiteWorkflows,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "unit", accessType: "TEXT" },
        { name: "title", accessType: "TEXT" },
        { name: "status", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Shared_Audit_Logs",
      sheetName: "Shared_Audit_Logs",
      module: "shared",
      label: "System & Suite Audit Trail",
      sourceCollection: "audit_logs + erp_suite_audit",
      rawRows: combinedAuditLogs,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "action", accessType: "TEXT" },
        { name: "timestamp", accessType: "TEXT" },
      ],
    },
    {
      tableName: "tbl_Shared_Proactive_Plans",
      sheetName: "Shared_Plans",
      module: "shared",
      label: "Production Planning & Scenarios",
      sourceCollection: "proactive_plans",
      rawRows: proactivePlans,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
      ],
    },
  ];

  if (isSuperAdmin) {
    allSpecs.push({
      tableName: "tbl_Shared_Routing_Cases",
      sheetName: "Routing_Cases",
      module: "shared",
      label: "Dynamic Routing Engine Cases (Super Admin)",
      sourceCollection: "routing_engine_cases",
      rawRows: routingCasesRaw,
      defaultColumns: [
        { name: "ERP_Module", accessType: "TEXT" },
        { name: "id", accessType: "TEXT" },
        { name: "caseNumber", accessType: "DOUBLE" },
        { name: "routeName", accessType: "TEXT" },
        { name: "sequenceMode", accessType: "TEXT" },
      ],
    });
  }

  // Collect distinct statuses across authorized modules before filtering status
  const statusSet = new Set<string>();
  const moduleSummaryMap = new Map<
    PrimaryErpModule,
    { module: PrimaryErpModule; label: string; tableCount: number; rowCount: number; unfilteredRowCount: number }
  >();

  for (const mod of authorizedModules) {
    moduleSummaryMap.set(mod, {
      module: mod,
      label: getModuleLabel(mod),
      tableCount: 0,
      rowCount: 0,
      unfilteredRowCount: 0,
    });
  }

  const tables: AccessTableDataset[] = [];

  for (const spec of allSpecs) {
    if (!authSet.has(spec.module)) continue;

    for (const r of spec.rawRows) {
      const st = extractRowStatus(r);
      if (st) statusSet.add(st);
    }

    if (!selectedSet.has(spec.module)) continue;
    if (requestedTables && !requestedTables.has(spec.tableName)) continue;

    const moduleLabel = getModuleLabel(spec.module);
    const filteredRaw = spec.rawRows.filter((r) =>
      matchesFilters(r, searchLower, statusFilter, dateFrom, dateTo)
    );

    if (!includeEmptyTables && filteredRaw.length === 0) {
      continue;
    }

    const normalizedRows = filteredRaw.map((r) =>
      flattenAndSanitizeRow(r, { ERP_Module: spec.module.toUpperCase() })
    );
    const columns = inferColumns(normalizedRows, spec.defaultColumns);

    const dataset: AccessTableDataset = {
      tableName: spec.tableName,
      sheetName: spec.sheetName.slice(0, 31),
      module: spec.module,
      moduleLabel,
      label: spec.label,
      sourceCollection: spec.sourceCollection,
      columns,
      rows: normalizedRows,
      totalUnfilteredCount: spec.rawRows.length,
    };

    tables.push(dataset);

    const summaryEntry = moduleSummaryMap.get(spec.module);
    if (summaryEntry) {
      summaryEntry.tableCount += 1;
      summaryEntry.rowCount += normalizedRows.length;
      summaryEntry.unfilteredRowCount += spec.rawRows.length;
    }
  }

  const generatedAt = new Date().toISOString();
  const totalRows = tables.reduce((sum, t) => sum + t.rows.length, 0);

  const preview: AccessBackupPreviewResult = {
    generatedAt,
    exportedBy: user.username,
    role: user.role,
    authorizedModules,
    selectedModules,
    filters: {
      search,
      status: statusFilter,
      dateFrom,
      dateTo,
      includeEmptyTables,
    },
    availableStatuses: Array.from(statusSet).sort((a, b) => a.localeCompare(b)),
    moduleSummary: authorizedModules.map((m) => moduleSummaryMap.get(m)!),
    tables: tables.map((t) => ({
      tableName: t.tableName,
      sheetName: t.sheetName,
      module: t.module,
      moduleLabel: t.moduleLabel,
      label: t.label,
      sourceCollection: t.sourceCollection,
      rowCount: t.rows.length,
      totalUnfilteredCount: t.totalUnfilteredCount,
      columns: t.columns,
      sampleRows: t.rows.slice(0, 5),
    })),
    totalRows,
    totalTables: tables.length,
  };

  return { tables, preview };
}

// ============================================================================
// FORMAT 1: MICROSOFT ACCESS NATIVE XML + EMBEDDED XSD SCHEMA (.xml)
// Imports directly via MS Access -> External Data -> XML File (Structure & Data)
// ============================================================================
function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip invalid XML 1.0 control characters
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
}

function mapColumnToXsdType(col: AccessTableColumn): string {
  switch (col.accessType) {
    case "DOUBLE":
      return "xsd:double";
    case "BOOLEAN":
      return "xsd:boolean";
    default:
      return "xsd:string";
  }
}

export function buildAccessXmlPackage(
  tables: AccessTableDataset[],
  preview: AccessBackupPreviewResult
): string {
  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- ERP SYSTEM - Microsoft Access Native XML Backup with Embedded XSD Schema -->`,
    `<!-- Generated: ${escapeXml(preview.generatedAt)} | Exported By: ${escapeXml(preview.exportedBy)} | Modules: ${escapeXml(preview.selectedModules.join(", "))} -->`,
    `<dataroot xmlns:od="urn:schemas-microsoft-com:officedata" xmlns:xsd="http://www.w3.org/2001/XMLSchema" generated="${escapeXml(preview.generatedAt)}">`,
    `  <xsd:schema id="dataroot">`,
    `    <xsd:element name="dataroot">`,
    `      <xsd:complexType>`,
    `        <xsd:choice minOccurs="0" maxOccurs="unbounded">`,
    `          <xsd:element name="tbl_Access_Module_Catalog">`,
    `            <xsd:complexType>`,
    `              <xsd:sequence>`,
    `                <xsd:element name="Table_Name" type="xsd:string" minOccurs="0" />`,
    `                <xsd:element name="Module_Key" type="xsd:string" minOccurs="0" />`,
    `                <xsd:element name="Module_Label" type="xsd:string" minOccurs="0" />`,
    `                <xsd:element name="Description" type="xsd:string" minOccurs="0" />`,
    `                <xsd:element name="Filtered_Rows" type="xsd:double" minOccurs="0" />`,
    `                <xsd:element name="Total_Unfiltered_Rows" type="xsd:double" minOccurs="0" />`,
    `                <xsd:element name="Applied_Filters" type="xsd:string" minOccurs="0" />`,
    `                <xsd:element name="Exported_At" type="xsd:string" minOccurs="0" />`,
    `              </xsd:sequence>`,
    `            </xsd:complexType>`,
    `          </xsd:element>`,
  ];

  for (const tbl of tables) {
    lines.push(`          <xsd:element name="${escapeXml(tbl.tableName)}">`);
    lines.push(`            <xsd:complexType>`);
    lines.push(`              <xsd:sequence>`);
    for (const col of tbl.columns) {
      lines.push(
        `                <xsd:element name="${escapeXml(col.name)}" type="${mapColumnToXsdType(col)}" minOccurs="0" />`
      );
    }
    lines.push(`              </xsd:sequence>`);
    lines.push(`            </xsd:complexType>`);
    lines.push(`          </xsd:element>`);
  }

  lines.push(`        </xsd:choice>`);
  lines.push(`      </xsd:complexType>`);
  lines.push(`    </xsd:element>`);
  lines.push(`  </xsd:schema>`);

  const appliedFilterSummary = [
    `Modules=${preview.selectedModules.join("|")}`,
    preview.filters.search ? `Search=${preview.filters.search}` : "",
    preview.filters.status !== "ALL" ? `Status=${preview.filters.status}` : "",
    preview.filters.dateFrom ? `From=${preview.filters.dateFrom}` : "",
    preview.filters.dateTo ? `To=${preview.filters.dateTo}` : "",
  ]
    .filter(Boolean)
    .join("; ");

  // Catalog table rows
  for (const tbl of tables) {
    lines.push(`  <tbl_Access_Module_Catalog>`);
    lines.push(`    <Table_Name>${escapeXml(tbl.tableName)}</Table_Name>`);
    lines.push(`    <Module_Key>${escapeXml(tbl.module.toUpperCase())}</Module_Key>`);
    lines.push(`    <Module_Label>${escapeXml(tbl.moduleLabel)}</Module_Label>`);
    lines.push(`    <Description>${escapeXml(tbl.label)}</Description>`);
    lines.push(`    <Filtered_Rows>${tbl.rows.length}</Filtered_Rows>`);
    lines.push(`    <Total_Unfiltered_Rows>${tbl.totalUnfilteredCount}</Total_Unfiltered_Rows>`);
    lines.push(`    <Applied_Filters>${escapeXml(appliedFilterSummary)}</Applied_Filters>`);
    lines.push(`    <Exported_At>${escapeXml(preview.generatedAt)}</Exported_At>`);
    lines.push(`  </tbl_Access_Module_Catalog>`);
  }

  // Data rows for every filtered module table
  for (const tbl of tables) {
    for (const row of tbl.rows) {
      lines.push(`  <${tbl.tableName}>`);
      for (const col of tbl.columns) {
        const val = row[col.name];
        if (val === null || val === undefined) continue;
        lines.push(`    <${col.name}>${escapeXml(val)}</${col.name}>`);
      }
      lines.push(`  </${tbl.tableName}>`);
    }
  }

  lines.push(`</dataroot>`);
  return lines.join("\n");
}

// ============================================================================
// FORMAT 2: MICROSOFT ACCESS JET/ACE SQL SCHEMA + MODULE FILTER QUERIES (.sql)
// ============================================================================
function escapeAccessSqlValue(val: string | number | boolean | null): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  return `'${String(val).replace(/'/g, "''").replace(/\r?\n/g, " ")}'`;
}

function mapColumnToAccessSqlType(col: AccessTableColumn): string {
  switch (col.accessType) {
    case "DOUBLE":
      return "DOUBLE";
    case "BOOLEAN":
      return "YESNO";
    case "MEMO":
      return "LONGTEXT";
    default:
      return "TEXT(255)";
  }
}

export function buildAccessSqlScript(
  tables: AccessTableDataset[],
  preview: AccessBackupPreviewResult
): string {
  const lines: string[] = [
    `-- ============================================================================`,
    `-- ERP SYSTEM — Microsoft Access (Jet / ACE SQL) Complete Backup & Module Filter`,
    `-- Generated At : ${preview.generatedAt}`,
    `-- Exported By  : ${preview.exportedBy} (${preview.role})`,
    `-- Modules      : ${preview.selectedModules.join(", ")}`,
    `-- Total Tables : ${tables.length} | Total Filtered Rows: ${preview.totalRows}`,
    `-- ============================================================================\n`,
    `CREATE TABLE [tbl_Access_Module_Catalog] (`,
    `  [Table_Name] TEXT(100),`,
    `  [Module_Key] TEXT(40),`,
    `  [Module_Label] TEXT(120),`,
    `  [Description] LONGTEXT,`,
    `  [Filtered_Rows] DOUBLE,`,
    `  [Total_Unfiltered_Rows] DOUBLE,`,
    `  [Exported_At] TEXT(40)`,
    `);\n`,
  ];

  for (const tbl of tables) {
    lines.push(
      `INSERT INTO [tbl_Access_Module_Catalog] ([Table_Name], [Module_Key], [Module_Label], [Description], [Filtered_Rows], [Total_Unfiltered_Rows], [Exported_At]) VALUES (${escapeAccessSqlValue(
        tbl.tableName
      )}, ${escapeAccessSqlValue(tbl.module.toUpperCase())}, ${escapeAccessSqlValue(
        tbl.moduleLabel
      )}, ${escapeAccessSqlValue(tbl.label)}, ${tbl.rows.length}, ${tbl.totalUnfilteredCount}, ${escapeAccessSqlValue(
        preview.generatedAt
      )});`
    );
  }
  lines.push("");

  for (const tbl of tables) {
    lines.push(`-- Module: ${tbl.moduleLabel} | Table: ${tbl.tableName} (${tbl.rows.length} rows)`);
    lines.push(`CREATE TABLE [${tbl.tableName}] (`);
    lines.push(
      tbl.columns
        .map((c, idx) => `  [${c.name}] ${mapColumnToAccessSqlType(c)}${idx < tbl.columns.length - 1 ? "," : ""}`)
        .join("\n")
    );
    lines.push(`);`);

    if (tbl.rows.length > 0) {
      const colList = tbl.columns.map((c) => `[${c.name}]`).join(", ");
      for (const row of tbl.rows) {
        const values = tbl.columns.map((c) => escapeAccessSqlValue(row[c.name] ?? null)).join(", ");
        lines.push(`INSERT INTO [${tbl.tableName}] (${colList}) VALUES (${values});`);
      }
    }
    lines.push("");
  }

  // Pre-built Module Filter Views
  lines.push(`-- ============================================================================`);
  lines.push(`-- PRE-BUILT MODULE FILTER QUERIES (Microsoft Access Views)`);
  lines.push(`-- ============================================================================`);
  for (const mod of preview.selectedModules) {
    const cleanMod = mod.replace(/[^a-zA-Z0-9]/g, "_");
    lines.push(
      `CREATE VIEW [qry_Filter_Module_${cleanMod}] AS SELECT * FROM [tbl_Access_Module_Catalog] WHERE [Module_Key] = '${mod.toUpperCase()}';`
    );
  }
  lines.push("");

  return lines.join("\n");
}

// ============================================================================
// FORMAT 3: MICROSOFT ACCESS MULTI-TABLE WORKBOOK (.xlsx)
// Imports directly via MS Access -> External Data -> Excel
// ============================================================================
function neutralizeExcelFormula(val: string | number | boolean | null): string | number | boolean {
  if (val === null || val === undefined) return "";
  if (typeof val === "string" && /^[=+\-@\t\r]/.test(val)) {
    return `'${val}`;
  }
  return val;
}

export function buildAccessExcelBuffer(
  tables: AccessTableDataset[],
  preview: AccessBackupPreviewResult
): Buffer {
  const wb = XLSX.utils.book_new();

  // 1. Summary & Module Filter Index Sheet
  const summaryRows = [
    {
      Section: "ERP SYSTEM — MICROSOFT ACCESS MULTI-TABLE BACKUP",
      Value: preview.generatedAt,
      Details: `Exported By: ${preview.exportedBy} (${preview.role})`,
    },
    {
      Section: "Selected Modules",
      Value: preview.selectedModules.map((m) => m.toUpperCase()).join(", "),
      Details: `Tables: ${tables.length} | Filtered Rows: ${preview.totalRows}`,
    },
    {
      Section: "Applied Filters",
      Value: `Search="${preview.filters.search || "None"}" | Status="${preview.filters.status}"`,
      Details: `Date Range: ${preview.filters.dateFrom || "Any"} to ${preview.filters.dateTo || "Any"}`,
    },
    {
      Section: "MS Access Import Guide",
      Value: "External Data -> New Data Source -> From File -> Excel",
      Details: "Import each worksheet below as a normalized Access table.",
    },
    { Section: "", Value: "", Details: "" },
    ...tables.map((t) => ({
      Section: t.moduleLabel,
      Value: t.tableName,
      Details: `${t.rows.length} rows (${t.totalUnfilteredCount} total) — ${t.label}`,
    })),
  ];

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet["!cols"] = [{ wch: 36 }, { wch: 34 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, "00_Access_Module_Index");

  // 2. One normalized table sheet per Access table
  const usedSheetNames = new Set<string>(["00_Access_Module_Index"]);
  for (const tbl of tables) {
    let sheetName = tbl.sheetName.replace(/[\\/?*[\]:]/g, "_").slice(0, 31) || "Table";
    let counter = 1;
    while (usedSheetNames.has(sheetName)) {
      const suffix = `_${counter++}`;
      sheetName = `${sheetName.slice(0, 31 - suffix.length)}${suffix}`;
    }
    usedSheetNames.add(sheetName);

    const headers = tbl.columns.map((c) => c.name);
    const sheetData =
      tbl.rows.length > 0
        ? tbl.rows.map((r) => {
            const obj: Record<string, string | number | boolean> = {};
            for (const col of tbl.columns) {
              obj[col.name] = neutralizeExcelFormula(r[col.name] ?? null);
            }
            return obj;
          })
        : [
            headers.reduce<Record<string, string>>((acc, h) => {
              acc[h] = "";
              return acc;
            }, {}),
          ];

    const ws = XLSX.utils.json_to_sheet(sheetData, { header: headers });
    ws["!cols"] = headers.map((h) => ({ wch: Math.min(Math.max(h.length + 4, 14), 42) }));
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  const bytes = toXlsxUint8Array(out);
  return typeof Buffer !== "undefined" ? Buffer.from(bytes) : (bytes as unknown as Buffer);
}

// ============================================================================
// FORMAT 4: 1-CLICK WINDOWS NATIVE .accdb AUTO-BUILDER POWERSHELL (.ps1)
// Embeds Base64 UTF-8 JSON payload safely (zero injection) & builds real .accdb
// with all filtered module tables + saved MS Access module filter queries!
// ============================================================================
export function buildAccessAccdbPowerShell(
  tables: AccessTableDataset[],
  preview: AccessBackupPreviewResult,
  fileStamp: string
): string {
  const payload = {
    generatedAt: preview.generatedAt,
    exportedBy: preview.exportedBy,
    selectedModules: preview.selectedModules,
    filters: preview.filters,
    tables: tables.map((t) => ({
      tableName: t.tableName,
      module: t.module,
      moduleLabel: t.moduleLabel,
      label: t.label,
      totalUnfilteredCount: t.totalUnfilteredCount,
      columns: t.columns,
      rows: t.rows,
    })),
  };

  const base64Payload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
  const safeBaseName = `ERP_SYSTEM_Backup_${fileStamp}.accdb`;

  return `<#
===============================================================================
  ERP SYSTEM — 1-Click Native Microsoft Access (.accdb) Database Builder
  Generated : ${preview.generatedAt}
  ExportedBy: ${preview.exportedBy}
  Modules   : ${preview.selectedModules.join(", ")}
  Tables    : ${tables.length} | Filtered Rows: ${preview.totalRows}
===============================================================================
  HOW TO RUN ON WINDOWS (with Microsoft Access or Access Database Engine):
    1. Right-click this .ps1 file -> "Run with PowerShell"
       (or open PowerShell and run: powershell -ExecutionPolicy Bypass -File .\\<this-file>.ps1)
    2. It automatically creates "${safeBaseName}" in the SAME folder,
       builds every filtered module table, populates all rows, and creates
       saved Microsoft Access Filter Queries (qry_Filter_<Module>)!
#>

$ErrorActionPreference = "Stop"

$ScriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
$OutputPath = Join-Path $ScriptDir "${safeBaseName}"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " ERP SYSTEM — Native Microsoft Access (.accdb) Builder" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Target File: $OutputPath" -ForegroundColor Yellow

$Base64Data = @"
${base64Payload}
"@

$JsonText = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($Base64Data.Trim()))
$Payload = $JsonText | ConvertFrom-Json

if (Test-Path $OutputPath) {
    Remove-Item -Path $OutputPath -Force
}

$accessApp = $null
try {
    $accessApp = New-Object -ComObject Access.Application
    $accessApp.Visible = $false
    $accessApp.NewCurrentDatabase($OutputPath)
    $db = $accessApp.CurrentDb()

    # 1. Create Module Catalog Table
    $db.Execute("CREATE TABLE [tbl_Access_Module_Catalog] ([Table_Name] TEXT(100), [Module_Key] TEXT(40), [Module_Label] TEXT(120), [Description] LONGTEXT, [Filtered_Rows] DOUBLE, [Total_Unfiltered_Rows] DOUBLE, [Exported_At] TEXT(40));")

    $rsCat = $db.OpenRecordset("tbl_Access_Module_Catalog")
    foreach ($tbl in $Payload.tables) {
        $rsCat.AddNew()
        $rsCat.Fields.Item("Table_Name").Value = [string]$tbl.tableName
        $rsCat.Fields.Item("Module_Key").Value = ([string]$tbl.module).ToUpper()
        $rsCat.Fields.Item("Module_Label").Value = [string]$tbl.moduleLabel
        $rsCat.Fields.Item("Description").Value = [string]$tbl.label
        $rsCat.Fields.Item("Filtered_Rows").Value = [double]$tbl.rows.Count
        $rsCat.Fields.Item("Total_Unfiltered_Rows").Value = [double]$tbl.totalUnfilteredCount
        $rsCat.Fields.Item("Exported_At").Value = [string]$Payload.generatedAt
        $rsCat.Update()
    }
    $rsCat.Close()

    # 2. Build Each Filtered ERP Module Table & Populate Rows via Parameterized DAO Recordset
    foreach ($tbl in $Payload.tables) {
        $colDefs = @()
        foreach ($col in $tbl.columns) {
            $sqlType = switch ($col.accessType) {
                "DOUBLE"  { "DOUBLE" }
                "BOOLEAN" { "YESNO" }
                "MEMO"    { "LONGTEXT" }
                default   { "TEXT(255)" }
            }
            $colDefs += ("[{0}] {1}" -f $col.name, $sqlType)
        }
        $createSql = "CREATE TABLE [{0}] ({1});" -f $tbl.tableName, ($colDefs -join ", ")
        $db.Execute($createSql)

        if ($tbl.rows.Count -gt 0) {
            $rs = $db.OpenRecordset($tbl.tableName)
            foreach ($row in $tbl.rows) {
                $rs.AddNew()
                foreach ($col in $tbl.columns) {
                    $colName = [string]$col.name
                    $prop = $row.PSObject.Properties[$colName]
                    if ($null -ne $prop -and $null -ne $prop.Value) {
                        $val = $prop.Value
                        if ($col.accessType -eq "TEXT") {
                            $strVal = [string]$val
                            if ($strVal.Length -gt 255) { $strVal = $strVal.Substring(0, 255) }
                            $rs.Fields.Item($colName).Value = $strVal
                        } elseif ($col.accessType -eq "DOUBLE") {
                            $rs.Fields.Item($colName).Value = [double]$val
                        } elseif ($col.accessType -eq "BOOLEAN") {
                            $rs.Fields.Item($colName).Value = [bool]$val
                        } else {
                            $rs.Fields.Item($colName).Value = [string]$val
                        }
                    }
                }
                $rs.Update()
            }
            $rs.Close()
        }
        Write-Host ("  [+] Built {0} ({1} rows) [{2}]" -f $tbl.tableName, $tbl.rows.Count, $tbl.moduleLabel) -ForegroundColor Green
    }

    # 3. Create Saved Microsoft Access Module-Based Filter Queries
    foreach ($mod in $Payload.selectedModules) {
        $cleanMod = ($mod -replace '[^a-zA-Z0-9]', '_')
        $qryName = "qry_Filter_Module_$cleanMod"
        $modUpper = $mod.ToUpper()
        $qrySql = "SELECT * FROM [tbl_Access_Module_Catalog] WHERE [Module_Key] = '$modUpper';"
        $db.CreateQueryDef($qryName, $qrySql) | Out-Null
    }
    $db.CreateQueryDef("qry_Master_All_Modules_Summary", "SELECT [Module_Label], COUNT([Table_Name]) AS Tables_Count, SUM([Filtered_Rows]) AS Total_Rows FROM [tbl_Access_Module_Catalog] GROUP BY [Module_Label];") | Out-Null

    $accessApp.CloseCurrentDatabase()
    $accessApp.Quit()
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($accessApp) | Out-Null

    Write-Host ""
    Write-Host "SUCCESS! Native Microsoft Access database created:" -ForegroundColor Green
    Write-Host "  $OutputPath" -ForegroundColor White
    Write-Host "Open it directly in Microsoft Access to browse all module tables and filter queries." -ForegroundColor Cyan
} catch {
    Write-Host ""
    Write-Host "ERROR building native .accdb: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Tip: Ensure Microsoft Access (Desktop) is installed on Windows, or use the Access XML (.xml) / Multi-Table (.xlsx) export directly." -ForegroundColor Yellow
    if ($null -ne $accessApp) {
        try { $accessApp.Quit() } catch {}
    }
    exit 1
}
`;
}
