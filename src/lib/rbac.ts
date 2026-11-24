/**
 * Unified Role-Based Access Control (RBAC) & Strict Module Isolation
 * Shared by both Frontend (AuthContext, Layout, ProtectedRoute, Admin, ModuleUsers, IndustrialErpSuite)
 * and Backend (server.ts).
 */

export type ErpUserRole =
  | "super_admin"
  | "module_admin"
  | "operator"
  | "reporter"
  | "viewer"
  | "admin"
  | "managing_director"
  | "wash_md"
  | "wash_manager"
  | "textile_manager"
  | "garments_manager"
  | "print_emb_manager"
  | "logistics_manager"
  | "accounts_manager"
  | "editor";

export type ErpUnitScope =
  | "core"
  | "textile"
  | "garments"
  | "print-emb"
  | "wash"
  | "logistics"
  | "shared"
  | "operations";

export type PrimaryErpModule = Exclude<ErpUnitScope, "operations">;

export const PRIMARY_ERP_MODULES: Array<{
  key: PrimaryErpModule;
  label: string;
  shortLabel: string;
  defaultRoute: string;
}> = [
  { key: "core", label: "Core / Shared Modules", shortLabel: "Core", defaultRoute: "/erp-suite/core" },
  { key: "textile", label: "Textile Unit", shortLabel: "Textile", defaultRoute: "/erp-suite/textile" },
  { key: "garments", label: "Garments Unit", shortLabel: "Garments", defaultRoute: "/erp-suite/garments" },
  { key: "print-emb", label: "Print & Emb Unit", shortLabel: "Print & Emb", defaultRoute: "/erp-suite/print-emb" },
  { key: "wash", label: "Wash Unit", shortLabel: "Wash", defaultRoute: "/erp-suite/wash" },
  { key: "logistics", label: "Logistics & Export", shortLabel: "Logistics", defaultRoute: "/erp-suite/logistics" },
  { key: "shared", label: "Shared Engine", shortLabel: "Shared", defaultRoute: "/erp-suite/shared" },
];

export const ALL_ERP_UNIT_SCOPES: Array<{
  key: ErpUnitScope;
  label: string;
  shortLabel: string;
}> = PRIMARY_ERP_MODULES.map(({ key, label, shortLabel }) => ({
  key,
  label,
  shortLabel,
}));

export interface RoleMetadata {
  value: ErpUserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  defaultUnits: PrimaryErpModule[] | ["all"];
  canEdit: boolean;
  canEnterData: boolean;
  canEditReports: boolean;
  canDeleteRecords: boolean;
  canApprove: boolean;
  canViewFinancials: boolean;
  canManageModuleUsers: boolean;
  isAdminLevel: boolean;
}

export const ERP_ROLE_CATALOG: Record<ErpUserRole, RoleMetadata> = {
  super_admin: {
    value: "super_admin",
    label: "Super Admin (Owner)",
    shortLabel: "SUPER ADMIN",
    description: "Unrestricted full control across all modules, users, Dynamic Routing, Host Admin & Financials",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    defaultUnits: ["all"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: true,
    canManageModuleUsers: true,
    isAdminLevel: true,
  },
  module_admin: {
    value: "module_admin",
    label: "Module Admin (Unit Head)",
    shortLabel: "MODULE ADMIN",
    description: "Full control inside assigned module only; creates Operator, Reporter & Viewer IDs for own module",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-300",
    defaultUnits: ["wash"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: false,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  operator: {
    value: "operator",
    label: "Operator (Data Entry)",
    shortLabel: "OPERATOR",
    description: "Data entry & daily log updates inside assigned module only (No Delete, No User Admin)",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    defaultUnits: ["wash"],
    canEdit: true,
    canEnterData: true,
    canEditReports: false,
    canDeleteRecords: false,
    canApprove: false,
    canViewFinancials: false,
    canManageModuleUsers: false,
    isAdminLevel: false,
  },
  reporter: {
    value: "reporter",
    label: "Reporter (Report Editor)",
    shortLabel: "REPORTER",
    description: "Edit, update & export reports inside assigned module only (No Delete, No User Admin)",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-300",
    defaultUnits: ["wash"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: false,
    canApprove: false,
    canViewFinancials: false,
    canManageModuleUsers: false,
    isAdminLevel: false,
  },
  viewer: {
    value: "viewer",
    label: "Viewer (Read Only)",
    shortLabel: "VIEWER",
    description: "Strict read-only view inside assigned module only (No Edits, No Data Entry, No Financials)",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    defaultUnits: ["wash"],
    canEdit: false,
    canEnterData: false,
    canEditReports: false,
    canDeleteRecords: false,
    canApprove: false,
    canViewFinancials: false,
    canManageModuleUsers: false,
    isAdminLevel: false,
  },
  // Legacy & Executive roles preserved for backward compatibility
  admin: {
    value: "admin",
    label: "System Admin",
    shortLabel: "SYSTEM ADMIN",
    description: "Operational admin across assigned modules (Super Admin retains exclusive Host & Routing control)",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    defaultUnits: ["wash"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: true,
    canManageModuleUsers: true,
    isAdminLevel: true,
  },
  managing_director: {
    value: "managing_director",
    label: "Managing Director (MD)",
    shortLabel: "MD",
    description: "Company-wide executive Managing Director access across all ERP modules with full Financial & P&L Clearance",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
    defaultUnits: ["core", "textile", "garments", "print-emb", "wash", "logistics", "shared"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: true,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  // Legacy alias kept for backward compatibility with older records (auto-normalized to managing_director)
  wash_md: {
    value: "wash_md",
    label: "Managing Director (MD)",
    shortLabel: "MD",
    description: "Company-wide executive Managing Director access across all ERP modules with full Financial & P&L Clearance",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
    defaultUnits: ["core", "textile", "garments", "print-emb", "wash", "logistics", "shared"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: true,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  wash_manager: {
    value: "wash_manager",
    label: "Wash Unit Manager",
    shortLabel: "WASH MANAGER",
    description: "Wash Unit operations, reports, user management & Wash P&L Clearance",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-300",
    defaultUnits: ["wash"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: true,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  textile_manager: {
    value: "textile_manager",
    label: "Textile Unit Manager",
    shortLabel: "TEXTILE MGR",
    description: "Textile Unit (Yarn, Knitting, Dyeing, Inspection, Fabric Store & CPL) + Module Users",
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-300",
    defaultUnits: ["textile"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: false,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  garments_manager: {
    value: "garments_manager",
    label: "Garments Unit Manager",
    shortLabel: "GARMENTS MGR",
    description: "Garments Unit (Cutting, Sewing, QC, Finishing, Costing & R&D) + Module Users",
    badgeClass: "bg-green-50 text-green-800 border-green-300",
    defaultUnits: ["garments"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: false,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  print_emb_manager: {
    value: "print_emb_manager",
    label: "Print & Emb Manager",
    shortLabel: "PRINT & EMB MGR",
    description: "Print & Emb Unit (CAD, Screen/Digital Print, Embroidery & QC) + Module Users",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-300",
    defaultUnits: ["print-emb"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: false,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  logistics_manager: {
    value: "logistics_manager",
    label: "Logistics & Export Manager",
    shortLabel: "LOGISTICS MGR",
    description: "Logistics & Export Unit (Finished Goods, Packing, LC/BL & Dispatch) + Module Users",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-300",
    defaultUnits: ["logistics"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: false,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  accounts_manager: {
    value: "accounts_manager",
    label: "Accounts & Core Manager",
    shortLabel: "ACCOUNTS MGR",
    description: "Core Modules (Finance, Accounts, Purchase, Sales, HR, Inventory) + Module Users",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-300",
    defaultUnits: ["core"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: true,
    canApprove: true,
    canViewFinancials: true,
    canManageModuleUsers: true,
    isAdminLevel: false,
  },
  editor: {
    value: "editor",
    label: "Editor (Data & Reports)",
    shortLabel: "EDITOR",
    description: "Create & edit records inside assigned module only (No Delete, No Admin)",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    defaultUnits: ["wash"],
    canEdit: true,
    canEnterData: true,
    canEditReports: true,
    canDeleteRecords: false,
    canApprove: false,
    canViewFinancials: false,
    canManageModuleUsers: false,
    isAdminLevel: false,
  },
};

/** Roles a Module Admin can create and manage strictly inside their own assigned module(s) */
export const MODULE_ADMIN_CREATABLE_ROLES: ErpUserRole[] = [
  "operator",
  "reporter",
  "viewer",
];

/** All roles Super Admin can assign across any module */
export const ASSIGNABLE_ROLES: ErpUserRole[] = [
  "module_admin",
  "operator",
  "reporter",
  "viewer",
  "managing_director",
  "wash_manager",
  "textile_manager",
  "garments_manager",
  "print_emb_manager",
  "logistics_manager",
  "accounts_manager",
  "editor",
  "admin",
];

export function normalizeRole(rawRole?: string | null, username?: string | null): ErpUserRole {
  const uname = String(username || "").trim().toLowerCase();
  const role = String(rawRole || "").trim().toLowerCase();
  if (role === "super_admin" || uname === "tanzirerp") return "super_admin";
  if (role === "wash_md" || role === "md") return "managing_director";
  if (role in ERP_ROLE_CATALOG) return role as ErpUserRole;
  return "viewer";
}

export function getRoleMeta(rawRole?: string | null, username?: string | null): RoleMetadata {
  return ERP_ROLE_CATALOG[normalizeRole(rawRole, username)];
}

const VALID_PRIMARY_MODULE_SET = new Set<string>(PRIMARY_ERP_MODULES.map((m) => m.key));

/**
 * Normalizes a user's allowed modules.
 * ONLY super_admin gets automatic ["all"] access.
 * Legacy "operations" scope maps cleanly to "wash" so existing Wash accounts keep working seamlessly.
 */
export function normalizeAllowedUnits(
  rawUnits: unknown,
  role: ErpUserRole
): PrimaryErpModule[] | ["all"] {
  if (role === "super_admin") {
    return ["all"];
  }
  let parsedUnits: unknown = rawUnits;
  if (typeof rawUnits === "string" && rawUnits.trim()) {
    try {
      const parsed = JSON.parse(rawUnits);
      if (Array.isArray(parsed)) parsedUnits = parsed;
    } catch {
      parsedUnits = rawUnits.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  if (Array.isArray(parsedUnits) && parsedUnits.length > 0) {
    if (
      parsedUnits.includes("all") &&
      (role === "admin" || role === "managing_director" || role === "wash_md")
    ) {
      return ["all"];
    }
    const mapped: PrimaryErpModule[] = [];
    for (const item of parsedUnits) {
      const clean = String(item || "").trim().toLowerCase();
      if (clean === "operations") {
        mapped.push("wash");
      } else if (VALID_PRIMARY_MODULE_SET.has(clean)) {
        mapped.push(clean as PrimaryErpModule);
      }
    }
    const unique = Array.from(new Set(mapped));
    if (unique.length > 0) return unique;
  }
  return ERP_ROLE_CATALOG[role].defaultUnits;
}

/**
 * Strict module isolation check:
 * - ONLY super_admin has unrestricted access to all modules.
 * - All other users can ONLY access modules explicitly present in their allowed_units.
 */
export function canAccessUnitScope(
  role: ErpUserRole,
  allowedUnits: ErpUnitScope[] | ["all"] | undefined,
  targetUnit: ErpUnitScope
): boolean {
  if (role === "super_admin") return true;
  const resolved = normalizeAllowedUnits(allowedUnits, role);
  if (resolved[0] === "all") return true;
  const normalizedTarget: PrimaryErpModule =
    targetUnit === "operations" ? "wash" : targetUnit;
  return (resolved as PrimaryErpModule[]).includes(normalizedTarget);
}

/** Returns the list of primary ERP modules a user is permitted to open */
export function getAccessibleModules(
  role: ErpUserRole,
  allowedUnits: ErpUnitScope[] | ["all"] | undefined
): PrimaryErpModule[] {
  if (role === "super_admin") {
    return PRIMARY_ERP_MODULES.map((m) => m.key);
  }
  const resolved = normalizeAllowedUnits(allowedUnits, role);
  if (resolved[0] === "all") {
    return PRIMARY_ERP_MODULES.map((m) => m.key);
  }
  return resolved as PrimaryErpModule[];
}

/** Returns the default home route for a signed-in user based on their strict module scope */
export function getDefaultRouteForUser(
  role: ErpUserRole,
  allowedUnits: ErpUnitScope[] | ["all"] | undefined
): string {
  if (role === "super_admin") return "/erp-suite";
  const accessible = getAccessibleModules(role, allowedUnits);
  if (accessible.length === 0) return "/erp-suite/wash";
  const first = accessible[0];
  const def = PRIMARY_ERP_MODULES.find((m) => m.key === first);
  return def ? def.defaultRoute : "/erp-suite/wash";
}

/** Helper to check whether Module Admin's allowed_units completely cover targetUnits */
export function areUnitsSubset(
  targetUnits: ErpUnitScope[] | ["all"],
  managerUnits: PrimaryErpModule[] | ["all"]
): boolean {
  if (managerUnits[0] === "all") return true;
  if (targetUnits[0] === "all") return false;
  const allowedSet = new Set<string>(managerUnits as string[]);
  return (targetUnits as string[]).every((u) => {
    const mapped = u === "operations" ? "wash" : u;
    return allowedSet.has(mapped);
  });
}

export function getModuleLabel(key: ErpUnitScope | "all"): string {
  if (key === "all") return "All Modules";
  const mapped = key === "operations" ? "wash" : key;
  return PRIMARY_ERP_MODULES.find((m) => m.key === mapped)?.label || key;
}
