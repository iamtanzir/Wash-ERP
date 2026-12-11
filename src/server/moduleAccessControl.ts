/**
 * Server-Side Module Access Control & Data Segregation Engine
 *
 * Provides `checkModuleAccess(userId, moduleId, options)` and Express/Hono middleware
 * to enforce strict User-ID and Role-Based module segregation across every API endpoint
 * that reads or mutates unit-specific ERP data (both Node/Express and Cloudflare Workers/D1).
 */
import {
  canAccessUnitScope,
  getAccessibleModules,
  getModuleLabel,
  getRoleMeta,
  normalizeAllowedUnits,
  normalizeRole,
  PRIMARY_ERP_MODULES,
  type ErpUnitScope,
  type ErpUserRole,
  type PrimaryErpModule,
} from "../lib/rbac.js";

export type ModuleAccessType = "read" | "write" | "delete" | "approve" | "financial";

export interface ModuleAccessDbAdapter {
  getDoc(collection: string, id: string): Promise<any>;
  getDocs?(collection: string): Promise<any[]>;
}

export interface ModuleAccessUserHint {
  id?: string;
  username?: string;
  role?: string;
  allowed_units?: ErpUnitScope[] | ["all"] | string | string[];
  status?: string;
}

export interface CheckModuleAccessOptions {
  accessType?: ModuleAccessType;
  db?: ModuleAccessDbAdapter | null;
  userHint?: ModuleAccessUserHint | null;
  requireFinancial?: boolean;
}

export interface ModuleAccessDecision {
  allowed: boolean;
  statusCode: 200 | 401 | 403;
  reason: string;
  userId: string;
  username: string;
  role: ErpUserRole;
  moduleId: string;
  resolvedModule: PrimaryErpModule | "restricted" | null;
  accessType: ModuleAccessType;
  allowedModules: PrimaryErpModule[];
}

export interface CollectionAccessPolicy {
  restricted: boolean;
  modules: PrimaryErpModule[];
  readAnyAuthenticated?: boolean;
  requireFinancial?: boolean;
}

const PRIMARY_MODULE_SET = new Set<string>(PRIMARY_ERP_MODULES.map((m) => m.key));

/**
 * Restricted administrative / infrastructure collections that must never be accessed
 * through generic unit/collection endpoints by non-Super-Admin users.
 */
export const RESTRICTED_COLLECTIONS = new Set<string>([
  "users",
  "auth_sessions",
  "system_config",
  "open_erp_configs",
  "rpc_bridge_config",
  "routing_diagrams",
  "routing_cases",
  "ai_access_audit",
]);

/**
 * Maps module aliases, sub-unit routes, and API resource names to canonical PrimaryErpModule keys.
 */
const MODULE_ALIAS_MAP: Record<string, PrimaryErpModule | "restricted"> = {
  // Canonical 7 primary modules
  core: "core",
  textile: "textile",
  garments: "garments",
  "print-emb": "print-emb",
  wash: "wash",
  logistics: "logistics",
  shared: "shared",

  // Legacy & domain aliases
  operations: "wash",
  "wash-unit": "wash",
  "wash-floor": "wash",
  "wash-floor-live": "wash",
  "wash-mc-plan": "wash",
  "wash-rejections": "wash",
  "wash-rejection": "wash",
  "shift-production": "wash",
  "hm-tod": "wash",
  "new-plan": "wash",
  "close-order": "wash",
  "data-bank": "wash",

  // Textile aliases
  "textile-unit": "textile",
  cpl: "textile",
  "cpl-report": "textile",
  fabrics: "textile",
  knitting: "textile",
  dyeing: "textile",
  yarn: "textile",

  // Garments aliases
  "garments-unit": "garments",
  "daily-update": "garments",
  "proactive-plan": "garments",
  iot: "garments",
  "iot-tracking": "garments",
  openremote: "garments",
  cutting: "garments",
  sewing: "garments",
  finishing: "garments",
  accessories: "garments",
  trims: "garments",
  "garments-accessories": "garments",
  mes: "garments",
  "shop-floor-mes": "garments",
  "andon-tv": "garments",
  kanban: "garments",
  "line-balancing": "garments",
  "skill-matrix": "garments",

  // Print & Emb aliases
  "print_emb": "print-emb",
  print: "print-emb",
  embroidery: "print-emb",

  // Logistics aliases
  "logistics-export": "logistics",
  "logistics-commercial-lc": "logistics",
  commercial: "logistics",
  "commercial-lc": "logistics",
  lc: "logistics",
  export: "logistics",
  dispatch: "logistics",
  packing: "logistics",

  // Core ERP sub-modules
  accounts: "core",
  finance: "core",
  hr: "core",
  attendance: "core",
  payroll: "core",
  "core-attendance": "core",
  stock: "core",
  inventory: "core",
  "general-store": "core",
  "core-general-store": "core",
  purchase: "core",
  procurement: "core",
  crm: "core",
  "core-crm": "core",
  sales: "core",
  project: "core",
  projects: "core",
  manufacturing: "core",
  apex: "core",
  "erp-accounts": "core",
  "erp-hr": "core",
  "erp-stock": "core",
  "erp-purchase": "core",
  "erp-crm": "core",
  "erp-project": "core",
  "erp-manufacturing": "core",
  "erp-apex": "core",

  // Shared modules
  "erp-tools": "shared",
  customizer: "shared",
  "quality-checks": "shared",
  maintenance: "shared",
  chatter: "shared",
  workflow: "shared",
  "diagram-studio": "shared",
  diagrams: "shared",
  "module-revenue": "shared",

  // Restricted admin / host modules
  admin: "restricted",
  users: "restricted",
  routing: "restricted",
  "dynamic-routing": "restricted",
  "open-erp": "restricted",
  "rpc-bridge": "restricted",
  "system-config": "restricted",
};

/**
 * Authoritative mapping of database collections accessed via `/api/db/:collection`
 * to the ERP module(s) permitted to read/mutate them.
 */
const COLLECTION_POLICY_MAP: Record<string, CollectionAccessPolicy> = {
  // Wash-exclusive collections
  wash_mc_loads: { restricted: false, modules: ["wash"] },
  wash_machines: { restricted: false, modules: ["wash"] },
  wash_shift_reports: { restricted: false, modules: ["wash"] },
  wash_rejections: { restricted: false, modules: ["wash"] },
  wash_rejection_config: { restricted: false, modules: ["wash"] },

  // Operational order & floor tracking collections shared across Wash, Textile (CPL), and Garments (Daily Update)
  merchandising_orders: { restricted: false, modules: ["core", "textile", "garments", "print-emb", "wash", "logistics", "shared"] },
  rdb_transfer_jobs: { restricted: false, modules: ["core", "textile", "garments", "print-emb", "wash", "logistics", "shared"] },
  erp_microflow_blueprints: { restricted: false, modules: ["core", "shared"], readAnyAuthenticated: true },
  erp_orders: { restricted: false, modules: ["wash", "textile", "garments"] },
  daily_logs: { restricted: false, modules: ["wash", "textile", "garments"] },
  buyer_data_bank: { restricted: false, modules: ["wash", "textile", "garments", "shared"] },

  // Garments & Wash IoT / Proactive Planning collections
  proactive_plans: { restricted: false, modules: ["garments", "wash", "shared"] },
  iot_assets: { restricted: false, modules: ["garments", "wash"] },
  iot_rules: { restricted: false, modules: ["garments", "wash"] },
  iot_events: { restricted: false, modules: ["garments", "wash"] },
  iot_config: { restricted: false, modules: ["garments", "wash"] },

  // Smart Shop-Floor MES collections (Garments Unit)
  mes_floors_lines: { restricted: false, modules: ["garments"] },
  mes_iot_devices: { restricted: false, modules: ["garments"] },
  mes_cut_bundles: { restricted: false, modules: ["garments"] },
  mes_kanban_requisitions: { restricted: false, modules: ["garments"] },
  mes_andon_alerts: { restricted: false, modules: ["garments"] },
  mes_inline_hourly_logs: { restricted: false, modules: ["garments"] },
  mes_npt_events: { restricted: false, modules: ["garments"] },
  mes_operator_skills: { restricted: false, modules: ["garments"] },
  mes_line_balancing_layouts: { restricted: false, modules: ["garments"] },
  mes_endline_qc_logs: { restricted: false, modules: ["garments"] },
  mes_qc_defect_points: { restricted: false, modules: ["garments"] },
  mes_finishing_outputs: { restricted: false, modules: ["garments"] },

  // Core ERP collections (Accounts, Stock, HR, Purchase, CRM, Project, Manufacturing)
  erp_invoices: { restricted: false, modules: ["core"], requireFinancial: false },
  erp_journals: { restricted: false, modules: ["core"], requireFinancial: false },
  erp_items: { restricted: false, modules: ["core"] },
  erp_stock_ledger: { restricted: false, modules: ["core"] },
  erp_employees: { restricted: false, modules: ["core"] },
  erp_attendance: { restricted: false, modules: ["core"] },
  erp_purchase_rfqs: { restricted: false, modules: ["core"] },
  erp_purchase_vendors: { restricted: false, modules: ["core"] },
  erp_crm_leads: { restricted: false, modules: ["core"] },
  erp_project_tasks: { restricted: false, modules: ["core"] },
  erp_boms: { restricted: false, modules: ["core", "garments", "textile"] },
  erp_work_orders: { restricted: false, modules: ["core", "garments", "textile", "wash"] },
  oracle_apex_apps: { restricted: false, modules: ["core", "shared"] },

  // Shared Operational & Customizer collections
  erp_custom_fields: { restricted: false, modules: ["core", "shared"], readAnyAuthenticated: true },
  erp_quality_checks: { restricted: false, modules: ["wash", "garments", "textile", "print-emb", "shared"] },
  erp_maintenance: { restricted: false, modules: ["wash", "garments", "textile", "shared"] },
  erp_chatter: { restricted: false, modules: ["wash", "garments", "textile", "core", "shared"] },

  // Industrial ERP Suite tables (direct collection access restricted to shared/super_admin; use /api/erp-suite/* for per-record unit segregation)
  erp_suite_records: { restricted: false, modules: ["shared"] },
  erp_suite_workflows: { restricted: false, modules: ["shared"] },
  erp_suite_audit_logs: { restricted: false, modules: ["shared"] },

  // Draw.io Module Diagrams & Cross-Module Buyer Budget Revenue (per-unit enforced by /api/diagrams/* and /api/module-revenue/*)
  module_diagram_blueprints: {
    restricted: false,
    modules: ["core", "textile", "garments", "print-emb", "wash", "logistics", "shared"],
  },
  module_revenue_budgets: {
    restricted: false,
    modules: ["core", "textile", "garments", "print-emb", "wash", "logistics", "shared"],
  },

  // Support & AI tables (isolated per user via /api/support/*; direct /api/db access restricted)
  support_history: { restricted: true, modules: [] },
  support_skills: { restricted: true, modules: [] },
  support_feedback: { restricted: true, modules: [] },
  audit_logs: { restricted: true, modules: [] },
};

export function resolveModuleId(rawModuleId: string): PrimaryErpModule | "restricted" | null {
  const clean = String(rawModuleId || "").trim().toLowerCase();
  if (!clean) return null;
  if (RESTRICTED_COLLECTIONS.has(clean)) return "restricted";
  if (PRIMARY_MODULE_SET.has(clean)) return clean as PrimaryErpModule;
  if (clean in MODULE_ALIAS_MAP) return MODULE_ALIAS_MAP[clean];
  if (clean in COLLECTION_POLICY_MAP) {
    const policy = COLLECTION_POLICY_MAP[clean];
    if (policy.restricted) return "restricted";
    return policy.modules[0] || null;
  }
  return null;
}

export function getCollectionAccessPolicy(collection: string): CollectionAccessPolicy {
  const clean = String(collection || "").trim().toLowerCase();
  if (!clean || RESTRICTED_COLLECTIONS.has(clean)) {
    return { restricted: true, modules: [] };
  }
  if (clean in COLLECTION_POLICY_MAP) {
    return COLLECTION_POLICY_MAP[clean];
  }
  // Safe prefix matching for unit-prefixed collections (e.g. textile_*, garments_*, wash_*, logistics_*, print_emb_*)
  if (clean.startsWith("wash_")) return { restricted: false, modules: ["wash"] };
  if (clean.startsWith("textile_") || clean.startsWith("cpl_")) return { restricted: false, modules: ["textile"] };
  if (clean.startsWith("garments_") || clean.startsWith("mes_")) return { restricted: false, modules: ["garments"] };
  if (clean.startsWith("print_emb_") || clean.startsWith("print-emb_")) return { restricted: false, modules: ["print-emb"] };
  if (clean.startsWith("logistics_")) return { restricted: false, modules: ["logistics"] };
  if (clean.startsWith("core_")) return { restricted: false, modules: ["core"] };
  if (clean.startsWith("shared_")) return { restricted: false, modules: ["shared"] };

  // Unknown collection: fail closed for non-Super-Admin users
  return { restricted: true, modules: [] };
}

async function resolveAuthoritativeUser(
  userId: string,
  db?: ModuleAccessDbAdapter | null,
  userHint?: ModuleAccessUserHint | null
): Promise<{
  id: string;
  username: string;
  role: ErpUserRole;
  allowedUnits: PrimaryErpModule[] | ["all"];
  status: string;
} | null> {
  const normalizedLookup = String(userId || "").trim();
  if (!normalizedLookup) return null;

  let dbUser: any = null;
  if (db) {
    // Try exact ID lookup first, then lowercase ID lookup (all parameterized via adapter.getDoc)
    dbUser =
      (await db.getDoc("users", normalizedLookup).catch(() => null)) ||
      (await db.getDoc("users", normalizedLookup.toLowerCase()).catch(() => null));

    if (!dbUser && userHint?.username) {
      dbUser = await db
        .getDoc("users", String(userHint.username).trim().toLowerCase())
        .catch(() => null);
    }

    // Fallback scan by username/id only if direct key miss and adapter supports getDocs
    if (!dbUser && typeof db.getDocs === "function") {
      const allUsers = await db.getDocs("users").catch(() => []);
      const low = normalizedLookup.toLowerCase();
      dbUser =
        allUsers.find(
          (u: any) =>
            String(u?.id || "").trim().toLowerCase() === low ||
            String(u?.username || "").trim().toLowerCase() === low
        ) || null;
    }
  }

  // Only fall back to verified session userHint when DB record is absent (e.g., transient memory/env bootstrap)
  // and the hint identity matches the requested userId.
  let source: any = dbUser;
  if (!source && userHint) {
    const hintId = String(userHint.id || "").trim().toLowerCase();
    const hintName = String(userHint.username || "").trim().toLowerCase();
    const lookupLow = normalizedLookup.toLowerCase();
    if (hintId === lookupLow || hintName === lookupLow) {
      source = userHint;
    }
  }

  if (!source) return null;

  const username = String(source.username || source.id || normalizedLookup).trim();
  const role = normalizeRole(source.role, username);
  const allowedUnits = normalizeAllowedUnits(source.allowed_units, role);
  const status = String(source.status || "active").trim().toLowerCase();

  return {
    id: String(source.id || username),
    username,
    role,
    allowedUnits,
    status,
  };
}

function checkRoleCapabilityForAction(
  role: ErpUserRole,
  username: string,
  accessType: ModuleAccessType,
  requireFinancial?: boolean
): { allowed: boolean; reason: string } {
  const meta = getRoleMeta(role, username);
  if (role === "super_admin") {
    return { allowed: true, reason: "Super Admin full clearance" };
  }

  if (requireFinancial && !meta.canViewFinancials) {
    return {
      allowed: false,
      reason: `Role "${meta.label}" does not have Financial / P&L clearance.`,
    };
  }

  switch (accessType) {
    case "read":
      return { allowed: true, reason: "Read permitted" };
    case "write":
      if (meta.canEdit || meta.canEnterData) {
        return { allowed: true, reason: "Write permitted" };
      }
      return {
        allowed: false,
        reason: `Role "${meta.label}" is read-only and cannot modify module records.`,
      };
    case "delete":
      if (meta.canDeleteRecords) {
        return { allowed: true, reason: "Delete permitted" };
      }
      return {
        allowed: false,
        reason: `Role "${meta.label}" is not permitted to delete records.`,
      };
    case "approve":
      if (meta.canApprove) {
        return { allowed: true, reason: "Approval permitted" };
      }
      return {
        allowed: false,
        reason: `Role "${meta.label}" is not permitted to approve or reject workflows.`,
      };
    case "financial":
      if (meta.canViewFinancials) {
        return { allowed: true, reason: "Financial clearance verified" };
      }
      return {
        allowed: false,
        reason: `Role "${meta.label}" does not have Financial / P&L clearance.`,
      };
    default:
      return { allowed: false, reason: "Unknown access type" };
  }
}

/**
 * Core Module Access Verification Utility: `checkModuleAccess(userId, moduleId, options?)`
 *
 * Verifies authoritatively whether `userId` has permission to perform `accessType`
 * ("read" | "write" | "delete" | "approve" | "financial") against `moduleId`.
 * Fails closed (401/403) if the user is missing, deactivated, lacks role capability,
 * or is not assigned to the target ERP module.
 */
export async function checkModuleAccess(
  userId: string,
  moduleId: string,
  options: CheckModuleAccessOptions = {}
): Promise<ModuleAccessDecision> {
  const accessType: ModuleAccessType = options.accessType || "read";
  const resolvedModule = resolveModuleId(moduleId);

  const user = await resolveAuthoritativeUser(userId, options.db, options.userHint);
  if (!user) {
    return {
      allowed: false,
      statusCode: 401,
      reason: "Unauthorized: User identity could not be verified.",
      userId: String(userId || ""),
      username: "",
      role: "viewer",
      moduleId,
      resolvedModule,
      accessType,
      allowedModules: [],
    };
  }

  const allowedModules = getAccessibleModules(user.role, user.allowedUnits);

  if (user.status !== "active") {
    return {
      allowed: false,
      statusCode: 403,
      reason: `Access denied: Account "${user.username}" is not active (${user.status}).`,
      userId: user.id,
      username: user.username,
      role: user.role,
      moduleId,
      resolvedModule,
      accessType,
      allowedModules,
    };
  }

  // Super Admin bypasses module segregation while still passing active-account check above
  if (user.role === "super_admin") {
    return {
      allowed: true,
      statusCode: 200,
      reason: "Allowed (Super Admin)",
      userId: user.id,
      username: user.username,
      role: user.role,
      moduleId,
      resolvedModule,
      accessType,
      allowedModules,
    };
  }

  if (!resolvedModule || resolvedModule === "restricted") {
    return {
      allowed: false,
      statusCode: 403,
      reason: `Access denied for "${user.username}": "${moduleId}" is restricted to Super Admin.`,
      userId: user.id,
      username: user.username,
      role: user.role,
      moduleId,
      resolvedModule,
      accessType,
      allowedModules,
    };
  }

  if (!canAccessUnitScope(user.role, user.allowedUnits, resolvedModule)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: `Module access denied for "${user.username}" (${user.role}): cannot ${accessType} "${getModuleLabel(resolvedModule)}". Authorized modules: [${allowedModules.join(", ")}].`,
      userId: user.id,
      username: user.username,
      role: user.role,
      moduleId,
      resolvedModule,
      accessType,
      allowedModules,
    };
  }

  const capability = checkRoleCapabilityForAction(
    user.role,
    user.username,
    accessType,
    options.requireFinancial
  );
  if (!capability.allowed) {
    return {
      allowed: false,
      statusCode: 403,
      reason: capability.reason,
      userId: user.id,
      username: user.username,
      role: user.role,
      moduleId,
      resolvedModule,
      accessType,
      allowedModules,
    };
  }

  return {
    allowed: true,
    statusCode: 200,
    reason: `Allowed (${user.role} -> ${resolvedModule}:${accessType})`,
    userId: user.id,
    username: user.username,
    role: user.role,
    moduleId,
    resolvedModule,
    accessType,
    allowedModules,
  };
}

/**
 * Checks whether `userId` has `accessType` permission on AT LEAST ONE module in `moduleIds`.
 * Used for legitimately cross-unit operational tables (e.g., `erp_orders` shared by Wash, Textile CPL & Garments).
 */
export async function checkModuleAccessAny(
  userId: string,
  moduleIds: string[],
  options: CheckModuleAccessOptions = {}
): Promise<ModuleAccessDecision> {
  if (!moduleIds.length) {
    return checkModuleAccess(userId, "restricted", options);
  }
  let lastDecision: ModuleAccessDecision | null = null;
  for (const mod of moduleIds) {
    const decision = await checkModuleAccess(userId, mod, options);
    if (decision.allowed) {
      return decision;
    }
    lastDecision = decision;
    if (decision.statusCode === 401) {
      return decision;
    }
  }
  return (
    lastDecision || {
      allowed: false,
      statusCode: 403,
      reason: "Forbidden: Module access denied.",
      userId: String(userId || ""),
      username: "",
      role: "viewer",
      moduleId: moduleIds.join(","),
      resolvedModule: null,
      accessType: options.accessType || "read",
      allowedModules: [],
    }
  );
}

/**
 * Evaluates collection-level RBAC and module isolation for `/api/db/:collection*` routes.
 */
export async function checkCollectionAccess(
  userId: string,
  collection: string,
  options: CheckModuleAccessOptions = {}
): Promise<ModuleAccessDecision> {
  const accessType: ModuleAccessType = options.accessType || "read";
  const policy = getCollectionAccessPolicy(collection);

  if (policy.restricted) {
    return checkModuleAccess(userId, "restricted", options);
  }

  // Allow any authenticated active user to read shared metadata collections (e.g. erp_custom_fields)
  if (accessType === "read" && policy.readAnyAuthenticated) {
    const user = await resolveAuthoritativeUser(userId, options.db, options.userHint);
    if (!user) {
      return {
        allowed: false,
        statusCode: 401,
        reason: "Unauthorized",
        userId: String(userId || ""),
        username: "",
        role: "viewer",
        moduleId: collection,
        resolvedModule: "shared",
        accessType,
        allowedModules: [],
      };
    }
    if (user.status !== "active") {
      return {
        allowed: false,
        statusCode: 403,
        reason: `Account "${user.username}" is not active.`,
        userId: user.id,
        username: user.username,
        role: user.role,
        moduleId: collection,
        resolvedModule: "shared",
        accessType,
        allowedModules: getAccessibleModules(user.role, user.allowedUnits),
      };
    }
    return {
      allowed: true,
      statusCode: 200,
      reason: `Allowed read on shared metadata collection "${collection}"`,
      userId: user.id,
      username: user.username,
      role: user.role,
      moduleId: collection,
      resolvedModule: "shared",
      accessType,
      allowedModules: getAccessibleModules(user.role, user.allowedUnits),
    };
  }

  return checkModuleAccessAny(userId, policy.modules, {
    ...options,
    accessType,
    requireFinancial: options.requireFinancial || policy.requireFinancial,
  });
}

/**
 * Express middleware factory integrating `checkModuleAccess(userId, moduleId)` directly
 * into Node/Express API endpoints in `server.ts`.
 */
export function createExpressModuleAccessMiddleware(
  getDb: () => ModuleAccessDbAdapter | null,
  moduleSpec: string | string[] | ((req: any) => string | string[]),
  accessType: ModuleAccessType = "read"
) {
  return async (req: any, res: any, next: any) => {
    try {
      const userId = String(req.user?.id || req.user?.username || "").trim();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const target = typeof moduleSpec === "function" ? moduleSpec(req) : moduleSpec;
      const db = getDb();
      const decision = Array.isArray(target)
        ? await checkModuleAccessAny(userId, target, { accessType, db, userHint: req.user })
        : await checkModuleAccess(userId, target, { accessType, db, userHint: req.user });

      if (!decision.allowed) {
        return res.status(decision.statusCode).json({
          error: decision.reason,
          code: "MODULE_ACCESS_DENIED",
          requestedModule: target,
          accessType,
          authorizedModules: decision.allowedModules,
        });
      }
      req.moduleAccess = decision;
      return next();
    } catch (error: any) {
      return res.status(403).json({
        error: error?.message || "Module access check failed",
        code: "MODULE_ACCESS_DENIED",
      });
    }
  };
}

/**
 * Express middleware for `/api/db/:collection*` routes enforcing collection -> module segregation.
 */
export function createExpressCollectionAccessMiddleware(
  getDb: () => ModuleAccessDbAdapter | null,
  accessType: ModuleAccessType = "read"
) {
  return async (req: any, res: any, next: any) => {
    try {
      const userId = String(req.user?.id || req.user?.username || "").trim();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const collection = String(req.params?.collection || "").trim();
      const decision = await checkCollectionAccess(userId, collection, {
        accessType,
        db: getDb(),
        userHint: req.user,
      });
      if (!decision.allowed) {
        return res.status(decision.statusCode).json({
          error: decision.reason,
          code: "MODULE_ACCESS_DENIED",
          collection,
          accessType,
          authorizedModules: decision.allowedModules,
        });
      }
      req.moduleAccess = decision;
      return next();
    } catch (error: any) {
      return res.status(403).json({
        error: error?.message || "Collection module access check failed",
        code: "MODULE_ACCESS_DENIED",
      });
    }
  };
}
