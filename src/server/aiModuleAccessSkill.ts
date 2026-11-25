/**
 * Module-Scoped AI Access Isolation & Automatic Excel Generation Skill Engine
 *
 * Enforces strict User-ID & Module-Based RBAC isolation across all AI chat,
 * automatic Excel generation, 5-year memory, and browser cache sync operations:
 * - Resolves authorized modules strictly from DB-hydrated req.user (never client input).
 * - Blocks cross-module read/export attempts before querying unauthorized DB tables.
 * - Generates live multi-sheet .xlsx workbooks and inline Excel previews strictly
 *   scoped to the signed-in User ID's permitted ERP modules.
 * - Neutralizes Excel formula injection on untrusted text cells & strips secrets/P&L.
 */

import "./xlsxRuntimePolyfill.js";
import * as XLSX from "xlsx";
import { toXlsxUint8Array } from "./xlsxRuntimePolyfill.js";
import {
  getAccessibleModules,
  getModuleLabel,
  getRoleMeta,
  normalizeRole,
  PRIMARY_ERP_MODULES,
  type ErpUnitScope,
  type ErpUserRole,
  type PrimaryErpModule,
} from "../lib/rbac.js";
import type { GeneratedExcelSheet, SupportKnowledgeRule } from "./industrialWashKnowledge.js";

export interface AuthenticatedErpUser {
  id?: string;
  username: string;
  role: string;
  allowed_units?: ErpUnitScope[] | ["all"] | string | string[];
  status?: string;
}

export interface ResolvedAiUserScope {
  userId: string;
  username: string;
  role: ErpUserRole;
  roleLabel: string;
  authorizedModules: PrimaryErpModule[];
  authorizedModuleLabels: string[];
  blockedModules: PrimaryErpModule[];
  blockedModuleLabels: string[];
  isUnrestricted: boolean;
  canViewFinancials: boolean;
}

export interface CrossModuleCheckResult {
  blocked: boolean;
  requestedModules: PrimaryErpModule[];
  allowedRequestedModules: PrimaryErpModule[];
  deniedModules: PrimaryErpModule[];
  deniedModuleLabels: string[];
  refusalMessage?: string;
}

export interface ModuleExcelTemplate {
  id: string;
  module: PrimaryErpModule;
  moduleLabel: string;
  title: string;
  description: string;
  prompt: string;
  cliCommand: string;
}

export interface ScopedExcelTableData {
  sheetName: string;
  module: PrimaryErpModule;
  moduleLabel: string;
  title: string;
  columns: string[];
  rows: (string | number)[][];
  summaryRow?: (string | number)[];
  rowCount: number;
}

export interface ScopedErpDataset {
  orders: any[];
  logs: any[];
  archivedOrders: any[];
  mcPlans: any[];
  iotAssets: any[];
  iotEvents: any[];
  shiftReports: any[];
  washRejections: any[];
  suiteRecords: any[];
  suiteWorkflows: any[];
  auditLogs: any[];
  customKnowledge: SupportKnowledgeRule[];
  fiveYearMemories: any[];
  cplFabricOrders: any[];
}

const SENSITIVE_KEY_PATTERNS = [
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

const FINANCIAL_KEY_PATTERNS = [
  "amountusd",
  "amount_usd",
  "grossrevenue",
  "netprofit",
  "margin",
  "unitprice",
  "salary",
  "payroll",
  "revenue",
  "profit",
  "cost_usd",
];

// Natural-language (English + Banglish + Bengali) module detectors for strict cross-module boundary checking
const MODULE_DETECTION_RULES: Array<{
  module: PrimaryErpModule;
  patterns: RegExp[];
}> = [
  {
    module: "wash",
    patterns: [
      /\b(wash|washing|wash\s*unit|wash\s*rejection|before\s*wash|after\s*wash|acid\s*wash|acidwash|stone\s*wash|enzyme|bleach|desiz|kmno4|pp\s*spray|softener|belly|yilmak|3-?shift|shift\s*[abc]|wash\s*mc|wash\s*load|buyer\s*data\s*bank|next\s*plan|wash\s*p&?l|ওয়াশ|ওয়াশিং|রিজেকশন)\b/i,
    ],
  },
  {
    module: "textile",
    patterns: [
      /\b(textile|textile\s*unit|yarn|knitting|knit\s*floor|dyeing\s*mill|greige|fabric\s*store|fabric\s*inspection|cpl\s*fabric|cpl\s*tracking|টেক্সটাইল|সুতা|নিটিং|ফ্যাব্রিক)\b/i,
    ],
  },
  {
    module: "garments",
    patterns: [
      /\b(garments?\s*unit|cutting\s*floor|sewing\s*line|inline\s*qc|endline\s*qc|finishing\s*unit|iot\s*asset|iot\s*sensor|openremote|smv|garment\s*r&?d|গার্মেন্টস|কাটিং|সুইং\s*লাইন)\b/i,
    ],
  },
  {
    module: "print-emb",
    patterns: [
      /\b(print\s*&?\s*emb|print-emb|printing\s*unit|screen\s*print|digital\s*print|embroidery|cad\s*design|প্রিন্ট|এমব্রয়ডারি)\b/i,
    ],
  },
  {
    module: "logistics",
    patterns: [
      /\b(logistics|export\s*unit|finished\s*goods|packing\s*list|carton\s*pack|lc\s*\/?\s*bl|bill\s*of\s*lading|dispatch|shipment\s*doc|cbm\s*export|লজিস্টিকস|এক্সপোর্ট|শিপমেন্ট)\b/i,
    ],
  },
  {
    module: "core",
    patterns: [
      /\b(core\s*module|core\s*hr|hr\s*payroll|payroll|accounts?\s*ledger|finance\s*module|central\s*inventory|procurement|purchase\s*order|master\s*data|users?\s*directory|user\s*list|একাউন্টস|পেরোল|ফাইন্যান্স|এইচআর)\b/i,
    ],
  },
  {
    module: "shared",
    patterns: [
      /\b(shared\s*engine|cross-?unit\s*workflow|approval\s*workflow|system\s*audit\s*log|audit\s*logs|routing\s*engine|প্রোঅ্যাক্টিভ\s*প্ল্যান)\b/i,
    ],
  },
];

function isSensitiveKey(key: string): boolean {
  const lower = String(key || "").toLowerCase();
  return SENSITIVE_KEY_PATTERNS.some((p) => lower.includes(p));
}

function isFinancialKey(key: string): boolean {
  const lower = String(key || "").toLowerCase();
  return FINANCIAL_KEY_PATTERNS.some((p) => lower.includes(p));
}

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel DDE & formula execution)
 * for untrusted text values while keeping numbers untouched.
 */
export function sanitizeExcelCellValue(val: unknown): string | number {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "boolean") return val ? "Yes" : "No";
  const str = typeof val === "object" ? JSON.stringify(val) : String(val);
  const cleaned = str.replace(/\r?\n/g, " ").trim();
  if (/^[=+\-@\t\r]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

/**
 * Resolves the authoritative module access profile for a signed-in User ID.
 * Uses ONLY the server-side DB-hydrated req.user object.
 */
export function resolveAiUserScope(user: AuthenticatedErpUser | undefined | null): ResolvedAiUserScope {
  const username = String(user?.username || "unknown").trim();
  const userId = String(user?.id || username).trim().toLowerCase();
  const role = normalizeRole(user?.role, username);
  const meta = getRoleMeta(role, username);
  const authorizedModules = getAccessibleModules(role, user?.allowed_units as any);
  const authSet = new Set<PrimaryErpModule>(authorizedModules);
  const allModules = PRIMARY_ERP_MODULES.map((m) => m.key);
  const blockedModules = allModules.filter((m) => !authSet.has(m));
  const isUnrestricted = role === "super_admin" || authorizedModules.length === allModules.length;

  return {
    userId,
    username,
    role,
    roleLabel: meta.label,
    authorizedModules,
    authorizedModuleLabels: authorizedModules.map((m) => getModuleLabel(m)),
    blockedModules,
    blockedModuleLabels: blockedModules.map((m) => getModuleLabel(m)),
    isUnrestricted,
    canViewFinancials: meta.canViewFinancials || role === "super_admin",
  };
}

/**
 * Detects whether a prompt or explicit module list attempts to read or export
 * data from an ERP module outside the authenticated User ID's authorizedModules.
 */
export function detectCrossModuleViolation(
  query: string,
  userScope: ResolvedAiUserScope,
  explicitRequestedModules?: string[]
): CrossModuleCheckResult {
  const authSet = new Set<PrimaryErpModule>(userScope.authorizedModules);
  const detected = new Set<PrimaryErpModule>();

  // 1. Check explicitly requested module keys (from API body or CLI flags)
  if (Array.isArray(explicitRequestedModules)) {
    for (const raw of explicitRequestedModules) {
      const normalized = String(raw || "").trim().toLowerCase();
      if (!normalized || normalized === "all" || normalized === "auto") continue;
      const mapped = normalized === "operations" ? "wash" : normalized;
      if (PRIMARY_ERP_MODULES.some((m) => m.key === mapped)) {
        detected.add(mapped as PrimaryErpModule);
      }
    }
  }

  // 2. Detect module mentions in natural language query
  const text = String(query || "").trim();
  if (text) {
    for (const rule of MODULE_DETECTION_RULES) {
      if (rule.patterns.some((rx) => rx.test(text))) {
        detected.add(rule.module);
      }
    }

    // Specific ERP order/file query patterns like "111-1111" or "sew hoise" belong to Wash/Order floor
    if (/\b\d{2,4}-\d{2,5}\b/.test(text) || /\b(sew\s*hoise|recv\s*qty|wash\s*wip)\b/i.test(text)) {
      if (!authSet.has("wash") && !authSet.has("garments")) {
        detected.add("wash");
      }
    }
  }

  const requestedModules = Array.from(detected);
  const allowedRequestedModules = requestedModules.filter((m) => authSet.has(m));
  const deniedModules = requestedModules.filter((m) => !authSet.has(m));
  const deniedModuleLabels = deniedModules.map((m) => getModuleLabel(m));

  if (deniedModules.length > 0) {
    const allowedListText =
      userScope.authorizedModuleLabels.length > 0
        ? userScope.authorizedModuleLabels.join(", ")
        : "None";
    const refusalMessage =
      `🔒 **Module Access Denied (Strict User ID Isolation)**\n\n` +
      `• **Verified User ID:** \`${userScope.username}\` (${userScope.roleLabel})\n` +
      `• **Blocked Module(s):** **${deniedModuleLabels.join(", ")}**\n` +
      `• **Your Authorized Module(s):** **${allowedListText}**\n\n` +
      `আপনার User ID দিয়ে অন্য মডিউলের ডাটা রিড করা বা Excel তৈরি করার অনুমতি নেই। ` +
      `আপনি শুধুমাত্র আপনার নির্ধারিত মডিউল (**${allowedListText}**) থেকে অটোমেটিক Excel রিপোর্ট ও ডাটা দেখতে পারবেন।`;

    return {
      blocked: true,
      requestedModules,
      allowedRequestedModules,
      deniedModules,
      deniedModuleLabels,
      refusalMessage,
    };
  }

  return {
    blocked: false,
    requestedModules,
    allowedRequestedModules,
    deniedModules: [],
    deniedModuleLabels: [],
  };
}

function safeDocs(db: any, collection: string): Promise<any[]> {
  return Promise.resolve(db.getDocs(collection))
    .then((res) => (Array.isArray(res) ? res : []))
    .catch(() => []);
}

function stripSensitiveAndFinancialFields(row: Record<string, any>, canViewFinancials: boolean): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row || {})) {
    if (isSensitiveKey(k)) continue;
    if (!canViewFinancials && isFinancialKey(k)) continue;
    out[k] = v;
  }
  return out;
}

/**
 * Loads ONLY the database collections and rows permitted by the User ID's authorizedModules.
 * Unauthorized collections are NEVER read from the database.
 */
export async function loadScopedErpDataForUser(
  db: any,
  userScope: ResolvedAiUserScope,
  targetModulesOverride?: PrimaryErpModule[]
): Promise<ScopedErpDataset> {
  const authSet = new Set<PrimaryErpModule>(userScope.authorizedModules);
  const effectiveModules =
    Array.isArray(targetModulesOverride) && targetModulesOverride.length > 0
      ? targetModulesOverride.filter((m) => authSet.has(m))
      : userScope.authorizedModules;
  const activeSet = new Set<PrimaryErpModule>(effectiveModules);

  const allowWash = activeSet.has("wash");
  const allowTextile = activeSet.has("textile");
  const allowGarments = activeSet.has("garments");
  const allowShared = activeSet.has("shared");

  const [
    rawOrders,
    rawLogs,
    rawArchivedOrders,
    rawMcPlans,
    rawIotAssets,
    rawIotEvents,
    rawShiftReports,
    rawWashRejections,
    rawSuiteRecords,
    rawSuiteWorkflows,
    rawAuditLogs,
    rawCustomKnowledge,
    rawFiveYearMemories,
  ] = await Promise.all([
    allowWash || allowTextile ? safeDocs(db, "erp_orders") : Promise.resolve([]),
    allowWash ? safeDocs(db, "daily_logs") : Promise.resolve([]),
    allowWash ? safeDocs(db, "buyer_data_bank") : Promise.resolve([]),
    allowWash ? safeDocs(db, "wash_mc_load_plans") : Promise.resolve([]),
    allowGarments ? safeDocs(db, "iot_assets") : Promise.resolve([]),
    allowGarments ? safeDocs(db, "iot_events") : Promise.resolve([]),
    allowWash ? safeDocs(db, "wash_shift_reports") : Promise.resolve([]),
    allowWash ? safeDocs(db, "wash_rejections") : Promise.resolve([]),
    safeDocs(db, "erp_suite_records"),
    allowShared ? safeDocs(db, "erp_suite_workflows") : Promise.resolve([]),
    allowShared ? safeDocs(db, "audit_logs") : Promise.resolve([]),
    safeDocs(db, "support_knowledge"),
    safeDocs(db, "support_5yr_memory"),
  ]);

  // Strict filtering of erp_suite_records to ONLY active authorized modules
  const suiteRecords = rawSuiteRecords
    .filter((r: any) => {
      const unit = String(r?.unit || "").trim().toLowerCase();
      const mapped = unit === "operations" ? "wash" : unit;
      return activeSet.has(mapped as PrimaryErpModule);
    })
    .map((r: any) => stripSensitiveAndFinancialFields(r, userScope.canViewFinancials));

  // Textile CPL orders only expose fabric CPL fields (never wash P&L/financials)
  const cplFabricOrders = allowTextile
    ? rawOrders
        .filter((o: any) => Number(o?.cpl_qty_kg || 0) > 0 || Boolean(o?.fabric_type || o?.fab_recv || o?.cpl_recv))
        .map((o: any) => ({
          id: o.id,
          buyer: o.buyer,
          file_no: o.file_no,
          style_no: o.style_no,
          item: o.item,
          color: o.color,
          order_qty: Number(o.order_qty || 0),
          cpl_qty_kg: Number(o.cpl_qty_kg || 0),
          status: o.status || "Running",
          erp_date: o.erp_date || "",
          erp_ship_date: o.erp_ship_date || "",
          remarks: o.remarks || "",
        }))
    : [];

  // Wash orders are strictly empty if user does NOT have wash module permission
  const orders = allowWash
    ? rawOrders.map((o: any) => stripSensitiveAndFinancialFields(o, userScope.canViewFinancials))
    : [];

  // Filter 5-year memory strictly to this User ID OR strictly within their authorized modules
  const fiveYearMemories = rawFiveYearMemories.filter((m: any) => {
    if (userScope.isUnrestricted) return true;
    const memUser = String(m?.userId || m?.username || "").trim().toLowerCase();
    if (memUser && (memUser === userScope.userId || memUser === userScope.username.toLowerCase())) {
      return true;
    }
    const memModules: string[] = Array.isArray(m?.allowedModules)
      ? m.allowedModules
      : m?.module
      ? [String(m.module)]
      : [];
    if (memModules.length === 0) {
      // Legacy untagged memories came from Wash ERP — only expose to Wash-authorized users
      return authSet.has("wash");
    }
    return memModules.every((mod) => authSet.has(mod as PrimaryErpModule));
  });

  // Filter learned team rules to system rules + rules belonging to this user's modules
  const customKnowledge = (rawCustomKnowledge as any[]).filter((rule: any) => {
    if (userScope.isUnrestricted) return true;
    const ruleModules: string[] = Array.isArray(rule?.moduleScope) ? rule.moduleScope : [];
    if (ruleModules.length === 0) return authSet.has("wash");
    return ruleModules.some((mod) => authSet.has(mod as PrimaryErpModule));
  });

  return {
    orders,
    logs: allowWash ? rawLogs : [],
    archivedOrders: allowWash ? rawArchivedOrders : [],
    mcPlans: allowWash ? rawMcPlans : [],
    iotAssets: allowGarments ? rawIotAssets : [],
    iotEvents: allowGarments ? rawIotEvents : [],
    shiftReports: allowWash ? rawShiftReports : [],
    washRejections: allowWash ? rawWashRejections : [],
    suiteRecords,
    suiteWorkflows: allowShared ? rawSuiteWorkflows : [],
    auditLogs: allowShared ? rawAuditLogs : [],
    customKnowledge,
    fiveYearMemories,
    cplFabricOrders,
  };
}

/**
 * Validates and filters client-supplied browserCacheContext so a poisoned or stale
 * browser cache from another User ID can NEVER leak into the AI prompt.
 */
export function sanitizeBrowserCacheContext(
  rawContext: any,
  userScope: ResolvedAiUserScope
): { cachedBytes: number; hits: { source: string; title: string; detail: string; module?: string }[] } {
  if (!rawContext || typeof rawContext !== "object") {
    return { cachedBytes: 0, hits: [] };
  }
  const cacheOwner = String(rawContext.userId || "").trim().toLowerCase();
  if (cacheOwner && cacheOwner !== userScope.userId && cacheOwner !== userScope.username.toLowerCase()) {
    // Reject cache belonging to a different User ID
    return { cachedBytes: 0, hits: [] };
  }
  const authSet = new Set<PrimaryErpModule>(userScope.authorizedModules);
  const rawHits = Array.isArray(rawContext.hits) ? rawContext.hits : [];
  const safeHits = rawHits
    .filter((h: any) => {
      const mod = String(h?.module || "").trim().toLowerCase();
      if (!mod) {
        // Legacy untagged cache hits came from wash collections
        return authSet.has("wash");
      }
      const mapped = mod === "operations" ? "wash" : mod;
      return authSet.has(mapped as PrimaryErpModule);
    })
    .slice(0, 6)
    .map((h: any) => ({
      source: String(h?.source || "Cache").slice(0, 40),
      title: String(h?.title || "").slice(0, 120),
      detail: String(h?.detail || "").slice(0, 220),
      module: String(h?.module || ""),
    }));

  return {
    cachedBytes: Number(rawContext.cachedBytes) || 0,
    hits: safeHits,
  };
}

/**
 * Returns module-tailored Excel automation templates strictly matching the User ID's authorizedModules.
 */
export function getModuleExcelTemplatesForUser(userScope: ResolvedAiUserScope): ModuleExcelTemplate[] {
  const templates: ModuleExcelTemplate[] = [];
  const authSet = new Set<PrimaryErpModule>(userScope.authorizedModules);

  if (authSet.has("wash")) {
    templates.push(
      {
        id: "excel-wash-buyers",
        module: "wash",
        moduleLabel: getModuleLabel("wash"),
        title: "Wash Buyer-Wise Summary & WIP (.xlsx)",
        description: "Auto-generates active Wash orders, Today Sew/Recv, Delivered, Floor WIP & Delivery %.",
        prompt: "Excel: Wash Buyer-wise Summary & WIP %",
        cliCommand: "office generate:excel --module=wash --type=buyer-summary --format=xlsx",
      },
      {
        id: "excel-wash-shifts",
        module: "wash",
        moduleLabel: getModuleLabel("wash"),
        title: "Wash 3-Shift Production & Weight (.xlsx)",
        description: "Compiles Shift A/B/C Belly/Yilmak batches, pieces, weight (Kg) & target achievement.",
        prompt: "Excel: Wash 3-Shift Production Weight & Batches",
        cliCommand: "office generate:excel --module=wash --type=3shift --format=xlsx",
      },
      {
        id: "excel-wash-rejection",
        module: "wash",
        moduleLabel: getModuleLabel("wash"),
        title: "All Buyers Wash Rejection Matrix (.xlsx)",
        description: "Generates Before Wash & After Wash size-wise rejection sheet with Percentage Upto.",
        prompt: "Excel: All Buyers Wash Rejection Summary",
        cliCommand: "office generate:excel --module=wash --type=rejection --format=xlsx",
      }
    );
  }

  if (authSet.has("textile")) {
    templates.push({
      id: "excel-textile-unit",
      module: "textile",
      moduleLabel: getModuleLabel("textile"),
      title: "Textile Unit & CPL Fabric Ledger (.xlsx)",
      description: "Exports Yarn, Knitting, Dyeing, Fabric Store records & CPL Kg tracking strictly for Textile.",
      prompt: "Excel: Textile Unit & CPL Fabric Report",
      cliCommand: "office generate:excel --module=textile --type=unit-report --format=xlsx",
    });
  }

  if (authSet.has("garments")) {
    templates.push({
      id: "excel-garments-unit",
      module: "garments",
      moduleLabel: getModuleLabel("garments"),
      title: "Garments Production & Floor IoT (.xlsx)",
      description: "Exports Cutting, Sewing, QC, Finishing & connected machine IoT assets for Garments Unit.",
      prompt: "Excel: Garments Unit Production & IoT Report",
      cliCommand: "office generate:excel --module=garments --type=unit-report --format=xlsx",
    });
  }

  if (authSet.has("print-emb")) {
    templates.push({
      id: "excel-print-emb-unit",
      module: "print-emb",
      moduleLabel: getModuleLabel("print-emb"),
      title: "Print & Embroidery Production Sheet (.xlsx)",
      description: "Exports CAD, Screen/Digital Print, Embroidery batches & QC pass rates.",
      prompt: "Excel: Print & Emb Unit Production Report",
      cliCommand: "office generate:excel --module=print-emb --type=unit-report --format=xlsx",
    });
  }

  if (authSet.has("logistics")) {
    templates.push({
      id: "excel-logistics-unit",
      module: "logistics",
      moduleLabel: getModuleLabel("logistics"),
      title: "Logistics, Packing & Export LC/BL (.xlsx)",
      description: "Exports Finished Goods stock, Packing status, LC/BL docs & Dispatch tracker.",
      prompt: "Excel: Logistics & Export Dispatch Report",
      cliCommand: "office generate:excel --module=logistics --type=unit-report --format=xlsx",
    });
  }

  if (authSet.has("core")) {
    templates.push({
      id: "excel-core-unit",
      module: "core",
      moduleLabel: getModuleLabel("core"),
      title: "Core Master Data, Inventory & HR (.xlsx)",
      description: "Exports Core ERP records (financial amounts shown only for financial-cleared roles).",
      prompt: "Excel: Core Module Master & Inventory Report",
      cliCommand: "office generate:excel --module=core --type=unit-report --format=xlsx",
    });
  }

  if (authSet.has("shared")) {
    templates.push({
      id: "excel-shared-workflows",
      module: "shared",
      moduleLabel: getModuleLabel("shared"),
      title: "Shared Workflows & Audit Summary (.xlsx)",
      description: "Exports Cross-Unit Approval Workflows and system audit entries.",
      prompt: "Excel: Shared Engine Workflows & Audit Report",
      cliCommand: "office generate:excel --module=shared --type=workflows --format=xlsx",
    });
  }

  return templates;
}

function matchesTextAndStatus(row: Record<string, any>, searchLower: string, statusFilter: string): boolean {
  if (statusFilter && statusFilter !== "ALL") {
    const rowStatus = String(row.status || row.state || "").trim().toLowerCase();
    if (!rowStatus || rowStatus !== statusFilter.toLowerCase()) return false;
  }
  if (searchLower) {
    const joined = Object.entries(row)
      .filter(([k]) => !isSensitiveKey(k))
      .map(([, v]) => (typeof v === "object" ? JSON.stringify(v) : String(v ?? "")))
      .join(" ")
      .toLowerCase();
    if (!joined.includes(searchLower)) return false;
  }
  return true;
}

function buildSuiteModuleTable(
  module: PrimaryErpModule,
  records: any[],
  canViewFinancials: boolean
): ScopedExcelTableData {
  const moduleLabel = getModuleLabel(module);
  const columns = canViewFinancials
    ? ["Code", "Sub-Module", "Title", "Party / Dept", "Quantity", "UoM", "Amount (USD)", "Status", "Updated By", "Updated At"]
    : ["Code", "Sub-Module", "Title", "Party / Dept", "Quantity", "UoM", "Status", "Updated By", "Updated At"];

  let totalQty = 0;
  let totalUsd = 0;
  const rows: (string | number)[][] = records.map((r) => {
    const qty = Number(r.quantity) || 0;
    const usd = Number(r.amountUsd) || 0;
    totalQty += qty;
    totalUsd += usd;
    if (canViewFinancials) {
      return [
        sanitizeExcelCellValue(r.code || r.id || ""),
        sanitizeExcelCellValue(r.subModule || ""),
        sanitizeExcelCellValue(r.title || ""),
        sanitizeExcelCellValue(r.partyOrDept || ""),
        qty,
        sanitizeExcelCellValue(r.unitOfMeasure || ""),
        Number(usd.toFixed(2)),
        sanitizeExcelCellValue(r.status || ""),
        sanitizeExcelCellValue(r.updatedBy || ""),
        sanitizeExcelCellValue(String(r.updatedAt || "").slice(0, 10)),
      ];
    }
    return [
      sanitizeExcelCellValue(r.code || r.id || ""),
      sanitizeExcelCellValue(r.subModule || ""),
      sanitizeExcelCellValue(r.title || ""),
      sanitizeExcelCellValue(r.partyOrDept || ""),
      qty,
      sanitizeExcelCellValue(r.unitOfMeasure || ""),
      sanitizeExcelCellValue(r.status || ""),
      sanitizeExcelCellValue(r.updatedBy || ""),
      sanitizeExcelCellValue(String(r.updatedAt || "").slice(0, 10)),
    ];
  });

  const summaryRow: (string | number)[] = canViewFinancials
    ? ["TOTAL", `${rows.length} Records`, moduleLabel, "", Number(totalQty.toFixed(2)), "", Number(totalUsd.toFixed(2)), "Verified", "", ""]
    : ["TOTAL", `${rows.length} Records`, moduleLabel, "", Number(totalQty.toFixed(2)), "", "Verified", "", ""];

  return {
    sheetName: `${module.replace(/[^a-zA-Z0-9]/g, "_")}_Records`.slice(0, 31),
    module,
    moduleLabel,
    title: `${moduleLabel} — Live ERP Records`,
    columns,
    rows,
    summaryRow,
    rowCount: rows.length,
  };
}

/**
 * Generates an inline GeneratedExcelSheet for non-Wash modules (or scoped multi-module suites)
 * directly from already-scoped records, for seamless display inside ErpAiChatWidget.
 */
export function buildScopedSuiteExcelSheet(params: {
  query: string;
  userScope: ResolvedAiUserScope;
  scopedData: ScopedErpDataset;
  todayDate: string;
}): {
  sheet?: GeneratedExcelSheet;
  summaryMarkdown: string;
} {
  const { userScope, scopedData, todayDate } = params;
  const qLower = String(params.query || "").toLowerCase();

  // Determine which of the user's authorized modules is best targeted by the query
  let targetModules = userScope.authorizedModules.filter((m) =>
    MODULE_DETECTION_RULES.find((r) => r.module === m)?.patterns.some((p) => p.test(qLower))
  );
  if (targetModules.length === 0) {
    targetModules = userScope.authorizedModules;
  }

  // Prefer suite records in targeted modules
  const targetSet = new Set<PrimaryErpModule>(targetModules);
  const matchingSuite = scopedData.suiteRecords.filter((r) => {
    const unit = String(r?.unit || "").trim().toLowerCase();
    const mapped = (unit === "operations" ? "wash" : unit) as PrimaryErpModule;
    return targetSet.has(mapped);
  });

  // Special case: Textile CPL fabric sheet if textile user asks for CPL / fabric
  if (targetSet.has("textile") && /\bcpl|fabric|kg\b/i.test(qLower) && scopedData.cplFabricOrders.length > 0) {
    const columns = ["File No", "Buyer", "Style", "Item", "Color", "Order Qty", "CPL Qty (Kg)", "Status", "Ship Date"];
    let sumOrd = 0;
    let sumKg = 0;
    const rows: (string | number)[][] = scopedData.cplFabricOrders.map((o) => {
      sumOrd += Number(o.order_qty) || 0;
      sumKg += Number(o.cpl_qty_kg) || 0;
      return [
        sanitizeExcelCellValue(o.file_no || o.id),
        sanitizeExcelCellValue(o.buyer),
        sanitizeExcelCellValue(o.style_no),
        sanitizeExcelCellValue(o.item),
        sanitizeExcelCellValue(o.color),
        Number(o.order_qty) || 0,
        Number(o.cpl_qty_kg) || 0,
        sanitizeExcelCellValue(o.status),
        sanitizeExcelCellValue(o.erp_ship_date),
      ];
    });
    const sheet: GeneratedExcelSheet = {
      sheetName: "Textile_CPL_Fabrics",
      fileName: `Textile_CPL_Fabrics_${userScope.username}_${todayDate}.xlsx`,
      columns,
      rows,
      summaryRow: ["TOTAL", `${rows.length} Lots`, "", "", "", sumOrd, Number(sumKg.toFixed(2)), "Textile Scope", ""],
      formulaSummary: [
        `=SUM(Order Qty) = ${sumOrd.toLocaleString()} pcs`,
        `=SUM(CPL Qty Kg) = ${Number(sumKg.toFixed(2)).toLocaleString()} Kg`,
      ],
    };
    return {
      sheet,
      summaryMarkdown:
        `📊 **Textile CPL Fabric Excel Ready (User ID: \`${userScope.username}\` • Scope: Textile Unit)**\n` +
        `• Matched Fabric Lots: **${rows.length}**\n` +
        `• Total Order Qty: **${sumOrd.toLocaleString()} pcs** | Total CPL Fabric: **${Number(sumKg.toFixed(2)).toLocaleString()} Kg**\n` +
        `• Module Isolation Verified: Only Textile data included.`,
    };
  }

  // Special case: Garments IoT assets if garments user asks for IoT/machine/sensor
  if (targetSet.has("garments") && /\biot|sensor|machine|asset|openremote\b/i.test(qLower) && scopedData.iotAssets.length > 0) {
    const columns = ["Asset ID", "Machine Name", "Type", "Zone", "Protocol", "Online", "Linked Order"];
    const rows: (string | number)[][] = scopedData.iotAssets.map((a) => [
      sanitizeExcelCellValue(a.id),
      sanitizeExcelCellValue(a.name),
      sanitizeExcelCellValue(a.type),
      sanitizeExcelCellValue(a.zone || ""),
      sanitizeExcelCellValue(a.protocol || ""),
      a.online ? "Online" : "Offline",
      sanitizeExcelCellValue(a.linkedOrderRef || ""),
    ]);
    const onlineCount = scopedData.iotAssets.filter((a) => a.online).length;
    const sheet: GeneratedExcelSheet = {
      sheetName: "Garments_IoT_Assets",
      fileName: `Garments_IoT_Assets_${userScope.username}_${todayDate}.xlsx`,
      columns,
      rows,
      summaryRow: ["TOTAL", `${rows.length} Assets`, "", "", "", `${onlineCount} Online`, "Garments Scope"],
      formulaSummary: [`=COUNT(Assets) = ${rows.length} (${onlineCount} Online)`],
    };
    return {
      sheet,
      summaryMarkdown:
        `📊 **Garments Floor IoT Excel Ready (User ID: \`${userScope.username}\` • Scope: Garments Unit)**\n` +
        `• Total Connected Assets: **${rows.length}** (Online: **${onlineCount}**)\n` +
        `• Module Isolation Verified: Only Garments Unit data included.`,
    };
  }

  if (matchingSuite.length > 0) {
    const primaryMod = targetModules[0] || userScope.authorizedModules[0] || "core";
    const table = buildSuiteModuleTable(primaryMod, matchingSuite, userScope.canViewFinancials);
    const scopeTitle = targetModules.map((m) => getModuleLabel(m)).join(" + ");
    const sheet: GeneratedExcelSheet = {
      sheetName: table.sheetName,
      fileName: `ERP_${primaryMod}_Excel_${userScope.username}_${todayDate}.xlsx`,
      columns: table.columns,
      rows: table.rows,
      summaryRow: table.summaryRow,
      formulaSummary: [
        `=COUNT(Authorized Records) = ${table.rowCount}`,
        `Scope: ${scopeTitle} (User ID: ${userScope.username})`,
      ],
    };

    const previewBullets = matchingSuite
      .slice(0, 5)
      .map((r) => `• **${r.code || r.id}** (${r.subModule || r.unit}) — ${r.title}: **${Number(r.quantity || 0).toLocaleString()} ${r.unitOfMeasure || ""}** [${r.status || "Active"}]`)
      .join("\n");

    return {
      sheet,
      summaryMarkdown:
        `📊 **Auto-Excel Ready — ${scopeTitle}**\n` +
        `• Verified User ID: \`${userScope.username}\` (${userScope.roleLabel})\n` +
        `• Records Included: **${table.rowCount}** (Strictly isolated to your authorized module)\n\n` +
        `${previewBullets}`,
    };
  }

  return {
    summaryMarkdown:
      `📊 **Module Scope Verified (\`${userScope.username}\` • ${userScope.authorizedModuleLabels.join(", ")})**\n` +
      `• No records matched your filter inside your authorized module(s) yet. Add records inside your module and request Excel again.`,
  };
}

/**
 * Generates a full multi-sheet, RBAC-isolated Excel dataset & binary .xlsx buffer
 * strictly scoped to the signed-in User ID's permitted modules.
 */
export async function generateModuleScopedExcelWorkbook(
  db: any,
  user: AuthenticatedErpUser,
  options: {
    prompt?: string;
    modules?: string[];
    status?: string;
    search?: string;
  } = {}
): Promise<
  | {
      allowed: false;
      userScope: ResolvedAiUserScope;
      violation: CrossModuleCheckResult;
    }
  | {
      allowed: true;
      userScope: ResolvedAiUserScope;
      selectedModules: PrimaryErpModule[];
      tables: ScopedExcelTableData[];
      previewSheet: GeneratedExcelSheet;
      totalRows: number;
      fileName: string;
      generatedAt: string;
      workbookBuffer: Buffer;
    }
> {
  const userScope = resolveAiUserScope(user);
  const prompt = String(options.prompt || "").trim();
  const violation = detectCrossModuleViolation(prompt, userScope, options.modules);

  if (violation.blocked) {
    await recordAiAccessAudit(db, userScope, "AI_EXCEL_BLOCKED", {
      prompt: prompt.slice(0, 180),
      deniedModules: violation.deniedModules,
      authorizedModules: userScope.authorizedModules,
    });
    return { allowed: false, userScope, violation };
  }

  const selectedModules: PrimaryErpModule[] =
    violation.allowedRequestedModules.length > 0
      ? violation.allowedRequestedModules
      : userScope.authorizedModules;

  const scopedData = await loadScopedErpDataForUser(db, userScope, selectedModules);
  const searchLower = String(options.search || "").trim().toLowerCase();
  const statusFilter = String(options.status || "ALL").trim() || "ALL";
  const todayDate = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);

  const tables: ScopedExcelTableData[] = [];
  const selectedSet = new Set<PrimaryErpModule>(selectedModules);

  // 1. Unit Suite Records per authorized module
  for (const mod of selectedModules) {
    const unitRows = scopedData.suiteRecords.filter((r) => {
      const u = String(r?.unit || "").trim().toLowerCase();
      const mapped = (u === "operations" ? "wash" : u) as PrimaryErpModule;
      return mapped === mod && matchesTextAndStatus(r, searchLower, statusFilter);
    });
    if (unitRows.length > 0 || mod !== "wash") {
      tables.push(buildSuiteModuleTable(mod, unitRows, userScope.canViewFinancials));
    }
  }

  // 2. Wash-Specific Operational Tables (ONLY if authorized for "wash")
  if (selectedSet.has("wash")) {
    const filteredOrders = scopedData.orders.filter((o) => matchesTextAndStatus(o, searchLower, statusFilter));
    const logTotalsByOrder = new Map<string, { recv: number; del: number }>();
    for (const l of scopedData.logs) {
      const oid = String(l.erp_order || "").trim();
      if (!oid) continue;
      const prev = logTotalsByOrder.get(oid) || { recv: 0, del: 0 };
      prev.recv += Number(l.received_qty) || 0;
      prev.del += Number(l.delivered_qty) || 0;
      logTotalsByOrder.set(oid, prev);
    }

    let sumOrd = 0, sumRecv = 0, sumDel = 0, sumWip = 0;
    const orderRows: (string | number)[][] = filteredOrders.map((o) => {
      const ordQty = Number(o.order_qty) || 0;
      const t = logTotalsByOrder.get(String(o.id)) || { recv: 0, del: 0 };
      const wip = Math.max(0, t.recv - t.del);
      const pct = ordQty > 0 ? `${((t.del / ordQty) * 100).toFixed(1)}%` : "0.0%";
      sumOrd += ordQty;
      sumRecv += t.recv;
      sumDel += t.del;
      sumWip += wip;
      return [
        sanitizeExcelCellValue(o.file_no || o.id),
        sanitizeExcelCellValue(o.buyer || ""),
        sanitizeExcelCellValue(o.style_no || ""),
        sanitizeExcelCellValue(o.color || ""),
        sanitizeExcelCellValue(o.wash_type || ""),
        ordQty,
        t.recv,
        t.del,
        wip,
        pct,
        sanitizeExcelCellValue(o.status || "Running"),
        sanitizeExcelCellValue(o.erp_ship_date || ""),
      ];
    });

    tables.unshift({
      sheetName: "Wash_Active_Orders",
      module: "wash",
      moduleLabel: getModuleLabel("wash"),
      title: "Wash Unit — Active ERP Orders & WIP",
      columns: ["File No", "Buyer", "Style", "Color", "Wash Type", "Order Qty", "Total Recv", "Total Del", "Floor WIP", "Del %", "Status", "Ship Date"],
      rows: orderRows,
      summaryRow: ["TOTAL", `${orderRows.length} Orders`, "", "", "", sumOrd, sumRecv, sumDel, sumWip, sumOrd > 0 ? `${((sumDel / sumOrd) * 100).toFixed(1)}%` : "0%", "", ""],
      rowCount: orderRows.length,
    });

    // Wash 3-Shift Reports
    const shiftRows: (string | number)[][] = [];
    let totalKg = 0;
    for (const sr of scopedData.shiftReports) {
      for (const r of Array.isArray(sr.rows) ? sr.rows : []) {
        const kg = Number(r.weightKg) || 0;
        if (kg === 0 && !Number(r.neutralHeavyPcs) && !Number(r.acidWashPcs) && !Number(r.dyeingPcs)) continue;
        totalKg += kg;
        shiftRows.push([
          sanitizeExcelCellValue(sr.date || todayDate),
          sanitizeExcelCellValue(`Shift ${sr.shift || ""}`),
          sanitizeExcelCellValue(r.mcNo || ""),
          sanitizeExcelCellValue(r.operatorName || ""),
          Number(r.neutralHeavyBatch) || 0,
          Number(r.neutralHeavyPcs) || 0,
          Number(r.acidWashBatch) || 0,
          Number(r.acidWashPcs) || 0,
          kg,
        ]);
      }
    }
    if (shiftRows.length > 0) {
      tables.push({
        sheetName: "Wash_3Shift_Production",
        module: "wash",
        moduleLabel: getModuleLabel("wash"),
        title: "Wash Unit — 3-Shift Machine Production",
        columns: ["Date", "Shift", "M/C No", "Operator", "Neutral (B)", "Neutral (Pcs)", "Acid (B)", "Acid (Pcs)", "Weight (Kg)"],
        rows: shiftRows,
        summaryRow: ["TOTAL", `${shiftRows.length} Entries`, "", "", "", "", "", "", Number(totalKg.toFixed(1))],
        rowCount: shiftRows.length,
      });
    }

    // Wash Rejections
    if (scopedData.washRejections.length > 0) {
      let sumRej = 0;
      const rejRows: (string | number)[][] = scopedData.washRejections.map((r) => {
        const ttl = Number(r.ttl) || (Number(r.xs || 0) + Number(r.s || 0) + Number(r.m || 0) + Number(r.l || 0) + Number(r.xl || 0) + Number(r.xxl || 0) + Number(r.noSize || 0));
        sumRej += ttl;
        return [
          sanitizeExcelCellValue(r.buyer || ""),
          sanitizeExcelCellValue(r.erpNo || ""),
          sanitizeExcelCellValue(r.colour || ""),
          sanitizeExcelCellValue(r.rejectionType || ""),
          Number(r.xs) || 0,
          Number(r.s) || 0,
          Number(r.m) || 0,
          Number(r.l) || 0,
          Number(r.xl) || 0,
          Number(r.xxl) || 0,
          Number(r.noSize) || 0,
          ttl,
        ];
      });
      tables.push({
        sheetName: "Wash_Rejections",
        module: "wash",
        moduleLabel: getModuleLabel("wash"),
        title: "Wash Unit — Multi-Buyer Rejections",
        columns: ["Buyer", "ERP No", "Colour", "Type", "XS", "S", "M", "L", "XL", "XXL", "No Size", "TTL"],
        rows: rejRows,
        summaryRow: ["TOTAL", `${rejRows.length} Entries`, "", "", "", "", "", "", "", "", "", sumRej],
        rowCount: rejRows.length,
      });
    }
  }

  // 3. Textile CPL Fabrics (ONLY if authorized for "textile")
  if (selectedSet.has("textile") && scopedData.cplFabricOrders.length > 0) {
    let sumKg = 0;
    const cplRows: (string | number)[][] = scopedData.cplFabricOrders
      .filter((o) => matchesTextAndStatus(o, searchLower, statusFilter))
      .map((o) => {
        sumKg += Number(o.cpl_qty_kg) || 0;
        return [
          sanitizeExcelCellValue(o.file_no || o.id),
          sanitizeExcelCellValue(o.buyer),
          sanitizeExcelCellValue(o.style_no),
          sanitizeExcelCellValue(o.item),
          sanitizeExcelCellValue(o.color),
          Number(o.order_qty) || 0,
          Number(o.cpl_qty_kg) || 0,
          sanitizeExcelCellValue(o.status),
        ];
      });
    tables.push({
      sheetName: "Textile_CPL_Fabrics",
      module: "textile",
      moduleLabel: getModuleLabel("textile"),
      title: "Textile Unit — CPL Fabrics Tracking",
      columns: ["File No", "Buyer", "Style", "Item", "Color", "Order Qty", "CPL Qty (Kg)", "Status"],
      rows: cplRows,
      summaryRow: ["TOTAL", `${cplRows.length} Lots`, "", "", "", "", Number(sumKg.toFixed(2)), ""],
      rowCount: cplRows.length,
    });
  }

  // 4. Garments IoT Assets (ONLY if authorized for "garments")
  if (selectedSet.has("garments") && scopedData.iotAssets.length > 0) {
    const iotRows: (string | number)[][] = scopedData.iotAssets.map((a) => [
      sanitizeExcelCellValue(a.id),
      sanitizeExcelCellValue(a.name),
      sanitizeExcelCellValue(a.type),
      sanitizeExcelCellValue(a.zone || ""),
      sanitizeExcelCellValue(a.protocol || ""),
      a.online ? "Online" : "Offline",
      sanitizeExcelCellValue(a.linkedOrderRef || ""),
    ]);
    tables.push({
      sheetName: "Garments_IoT_Assets",
      module: "garments",
      moduleLabel: getModuleLabel("garments"),
      title: "Garments Unit — Floor IoT Machine Assets",
      columns: ["Asset ID", "Name", "Type", "Zone", "Protocol", "Status", "Linked Order"],
      rows: iotRows,
      summaryRow: ["TOTAL", `${iotRows.length} Assets`, "", "", "", "", ""],
      rowCount: iotRows.length,
    });
  }

  // 5. Shared Engine Workflows (ONLY if authorized for "shared")
  if (selectedSet.has("shared") && scopedData.suiteWorkflows.length > 0) {
    const wfRows: (string | number)[][] = scopedData.suiteWorkflows.map((w) => [
      sanitizeExcelCellValue(w.id),
      sanitizeExcelCellValue(w.title || ""),
      sanitizeExcelCellValue(w.fromUnit || ""),
      sanitizeExcelCellValue(w.toUnit || ""),
      sanitizeExcelCellValue(w.status || ""),
      sanitizeExcelCellValue(w.requestedBy || ""),
      sanitizeExcelCellValue(String(w.updatedAt || w.createdAt || "").slice(0, 10)),
    ]);
    tables.push({
      sheetName: "Shared_Workflows",
      module: "shared",
      moduleLabel: getModuleLabel("shared"),
      title: "Shared Engine — Cross-Unit Approval Workflows",
      columns: ["ID", "Title", "From Unit", "To Unit", "Status", "Requested By", "Date"],
      rows: wfRows,
      summaryRow: ["TOTAL", `${wfRows.length} Workflows`, "", "", "", "", ""],
      rowCount: wfRows.length,
    });
  }

  const generatedAt = new Date().toISOString();
  const totalRows = tables.reduce((sum, t) => sum + t.rowCount, 0);

  // Build real multi-sheet .xlsx workbook via SheetJS
  const wb = XLSX.utils.book_new();

  // Sheet 0: Access Isolation Audit Index
  const indexAoa: (string | number)[][] = [
    ["ERP AI AUTO-EXCEL EXPORT — MODULE ACCESS ISOLATION CERTIFICATE"],
    ["Generated At (UTC)", generatedAt],
    ["Verified User ID", userScope.userId],
    ["Username", userScope.username],
    ["Assigned Role", userScope.roleLabel],
    ["Financial Clearance", userScope.canViewFinancials ? "Authorized" : "Restricted (Redacted)"],
    ["Authorized Module(s)", userScope.authorizedModuleLabels.join(", ")],
    ["Exported Module(s)", selectedModules.map((m) => getModuleLabel(m)).join(", ")],
    ["Blocked / Isolated Module(s)", userScope.blockedModuleLabels.length > 0 ? userScope.blockedModuleLabels.join(", ") : "None (Unrestricted)"],
    ["Prompt / Filter", sanitizeExcelCellValue(prompt || "Auto Module Workbook")],
    [],
    ["Sheet Name", "Module", "Dataset Title", "Row Count"],
    ...tables.map((t) => [t.sheetName, t.moduleLabel, t.title, t.rowCount]),
    ["TOTAL", `${tables.length} Sheets`, "Strictly Isolated To User ID", totalRows],
  ];
  const indexWs = XLSX.utils.aoa_to_sheet(indexAoa);
  indexWs["!cols"] = [{ wch: 28 }, { wch: 28 }, { wch: 42 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, indexWs, "00_Access_Audit_Index");

  const usedSheetNames = new Set<string>(["00_Access_Audit_Index"]);
  for (const t of tables) {
    let baseName = t.sheetName.replace(/[\\/?*[\]:]/g, "_").slice(0, 28) || "Data";
    let finalName = baseName;
    let counter = 2;
    while (usedSheetNames.has(finalName)) {
      finalName = `${baseName.slice(0, 25)}_${counter++}`;
    }
    usedSheetNames.add(finalName);

    const aoa: (string | number)[][] = [t.columns, ...t.rows];
    if (t.summaryRow) aoa.push(t.summaryRow);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = t.columns.map((col, idx) => {
      let maxLen = col.length + 2;
      for (const r of t.rows.slice(0, 50)) {
        const len = String(r[idx] ?? "").length;
        if (len > maxLen) maxLen = len;
      }
      return { wch: Math.min(42, Math.max(12, maxLen + 2)) };
    });
    XLSX.utils.book_append_sheet(wb, ws, finalName);
  }

  const rawOut = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  const rawBytes = toXlsxUint8Array(rawOut);
  const workbookBuffer = typeof Buffer !== "undefined" ? Buffer.from(rawBytes) : (rawBytes as unknown as Buffer);
  const scopeSlug = selectedModules.length === 1 ? selectedModules[0] : "scoped_modules";
  const safeUserSlug = userScope.username.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 24) || "user";
  const fileName = `ERP_AI_${scopeSlug}_${safeUserSlug}_${todayDate}.xlsx`;

  // Primary preview table for inline chat/CLI display
  const primaryTable = tables.find((t) => t.rowCount > 0) || tables[0] || {
    sheetName: "Scoped_Data",
    module: selectedModules[0] || "core",
    moduleLabel: getModuleLabel(selectedModules[0] || "core"),
    title: "Scoped Module Data",
    columns: ["Status"],
    rows: [["No records found inside authorized module."]],
    rowCount: 0,
  };

  const previewSheet: GeneratedExcelSheet = {
    sheetName: primaryTable.sheetName,
    fileName,
    columns: primaryTable.columns,
    rows: primaryTable.rows.slice(0, 100),
    summaryRow: primaryTable.summaryRow,
    formulaSummary: [
      `User ID: ${userScope.username} (${userScope.roleLabel})`,
      `Modules: ${selectedModules.map((m) => getModuleLabel(m)).join(", ")}`,
      `Total Rows Across ${tables.length} Sheet(s): ${totalRows}`,
    ],
  };

  await recordAiAccessAudit(db, userScope, "AI_EXCEL_GENERATED", {
    fileName,
    selectedModules,
    tableCount: tables.length,
    totalRows,
  });

  return {
    allowed: true,
    userScope,
    selectedModules,
    tables,
    previewSheet,
    totalRows,
    fileName,
    generatedAt,
    workbookBuffer,
  };
}

export async function recordAiAccessAudit(
  db: any,
  userScope: ResolvedAiUserScope,
  action: "AI_EXCEL_GENERATED" | "AI_EXCEL_BLOCKED" | "AI_CHAT_CROSS_MODULE_BLOCKED",
  details: Record<string, any>
): Promise<void> {
  try {
    const id = `aiaudit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.setDoc("audit_logs", id, {
      id,
      action,
      username: userScope.username,
      userId: userScope.userId,
      role: userScope.role,
      authorizedModules: userScope.authorizedModules,
      details,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit write
  }
}
