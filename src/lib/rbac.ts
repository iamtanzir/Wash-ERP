/**
 * Unified Role-Based Access Control (RBAC) & Module/Unit Permissions
 * Shared by both Frontend (AuthContext, Layout, Admin, IndustrialErpSuite) and Backend (server.ts).
 */

export type ErpUserRole =
  | "super_admin"
  | "admin"
  | "wash_md"
  | "wash_manager"
  | "textile_manager"
  | "garments_manager"
  | "print_emb_manager"
  | "logistics_manager"
  | "accounts_manager"
  | "editor"
  | "operator"
  | "viewer";

export type ErpUnitScope =
  | "core"
  | "textile"
  | "garments"
  | "print-emb"
  | "wash"
  | "logistics"
  | "shared"
  | "operations";

export const ALL_ERP_UNIT_SCOPES: Array<{
  key: ErpUnitScope;
  label: string;
  shortLabel: string;
}> = [
  { key: "core", label: "Core / Shared Modules", shortLabel: "Core" },
  { key: "textile", label: "Textile Unit", shortLabel: "Textile" },
  { key: "garments", label: "Garments Unit", shortLabel: "Garments" },
  { key: "print-emb", label: "Print & Emb Unit", shortLabel: "Print & Emb" },
  { key: "wash", label: "Wash Unit Hub", shortLabel: "Wash" },
  { key: "logistics", label: "Logistics & Export", shortLabel: "Logistics" },
  { key: "shared", label: "Shared Engine (Workflow & Audit)", shortLabel: "Shared" },
  { key: "operations", label: "Live Floor & Daily Operations", shortLabel: "Floor Ops" },
];

export interface RoleMetadata {
  value: ErpUserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  defaultUnits: ErpUnitScope[] | ["all"];
  canEdit: boolean;
  canApprove: boolean;
  canViewFinancials: boolean;
  isAdminLevel: boolean;
}

export const ERP_ROLE_CATALOG: Record<ErpUserRole, RoleMetadata> = {
  super_admin: {
    value: "super_admin",
    label: "Super Admin (Owner)",
    shortLabel: "SUPER ADMIN",
    description: "Unrestricted access across all units, Dynamic Routing Engine, Host Admin & Financials",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    defaultUnits: ["all"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: true,
    isAdminLevel: true,
  },
  admin: {
    value: "admin",
    label: "System Admin",
    shortLabel: "SYSTEM ADMIN",
    description: "Full operational access to all ERP units, user management & workflow approvals",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    defaultUnits: ["all"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: true,
    isAdminLevel: true,
  },
  wash_md: {
    value: "wash_md",
    label: "Managing Director (Wash MD)",
    shortLabel: "WASH MD",
    description: "Executive access across all units with Wash Revenue & P&L Financial Clearance",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
    defaultUnits: ["all"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: true,
    isAdminLevel: true,
  },
  wash_manager: {
    value: "wash_manager",
    label: "Wash Unit Manager",
    shortLabel: "WASH MANAGER",
    description: "Wash Unit, Floor Live, M/C Load Plan, Rejection & Wash Financial P&L Clearance",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-300",
    defaultUnits: ["wash", "operations", "shared"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: true,
    isAdminLevel: false,
  },
  textile_manager: {
    value: "textile_manager",
    label: "Textile Unit Manager",
    shortLabel: "TEXTILE MGR",
    description: "Yarn Store, Knitting, Dyeing, Fabric Inspection, Fabric Store & CPL Reports",
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-300",
    defaultUnits: ["textile", "operations", "shared"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: false,
    isAdminLevel: false,
  },
  garments_manager: {
    value: "garments_manager",
    label: "Garments Unit Manager",
    shortLabel: "GARMENTS MGR",
    description: "Cutting, Sewing Line, Inline/Endline QC, Finishing, Costing & Floor Operations",
    badgeClass: "bg-green-50 text-green-800 border-green-300",
    defaultUnits: ["garments", "operations", "shared"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: false,
    isAdminLevel: false,
  },
  print_emb_manager: {
    value: "print_emb_manager",
    label: "Print & Emb Manager",
    shortLabel: "PRINT & EMB MGR",
    description: "Print CAD, Screen/Digital Print, Embroidery Machine & QC Rejection",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-300",
    defaultUnits: ["print-emb", "operations", "shared"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: false,
    isAdminLevel: false,
  },
  logistics_manager: {
    value: "logistics_manager",
    label: "Logistics & Export Manager",
    shortLabel: "LOGISTICS MGR",
    description: "Finished Goods Intake, Packing Lists, LC/BL & Container Export Dispatch",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-300",
    defaultUnits: ["logistics", "operations", "shared"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: false,
    isAdminLevel: false,
  },
  accounts_manager: {
    value: "accounts_manager",
    label: "Accounts & Core Manager",
    shortLabel: "ACCOUNTS MGR",
    description: "Core Modules (Finance, Accounts, Purchase, Sales, HR, Inventory) & Financial Reports",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-300",
    defaultUnits: ["core", "shared", "operations"],
    canEdit: true,
    canApprove: true,
    canViewFinancials: true,
    isAdminLevel: false,
  },
  editor: {
    value: "editor",
    label: "ERP Editor (Multi-Unit)",
    shortLabel: "EDITOR",
    description: "Create & update records in assigned units (No Financial P&L, No Admin)",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    defaultUnits: ["all"],
    canEdit: true,
    canApprove: false,
    canViewFinancials: false,
    isAdminLevel: false,
  },
  operator: {
    value: "operator",
    label: "Floor Data Entry Operator",
    shortLabel: "OPERATOR",
    description: "Daily production, wash & fabric log entry in assigned units (No Delete / No P&L)",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    defaultUnits: ["wash", "garments", "operations"],
    canEdit: true,
    canApprove: false,
    canViewFinancials: false,
    isAdminLevel: false,
  },
  viewer: {
    value: "viewer",
    label: "Viewer (Read Only)",
    shortLabel: "VIEWER",
    description: "Read-only dashboard & report access in assigned units (No Edits, No Financial P&L)",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    defaultUnits: ["all"],
    canEdit: false,
    canApprove: false,
    canViewFinancials: false,
    isAdminLevel: false,
  },
};

export const ASSIGNABLE_ROLES: ErpUserRole[] = [
  "admin",
  "wash_md",
  "wash_manager",
  "textile_manager",
  "garments_manager",
  "print_emb_manager",
  "logistics_manager",
  "accounts_manager",
  "editor",
  "operator",
  "viewer",
];

export function normalizeRole(rawRole?: string | null, username?: string | null): ErpUserRole {
  const uname = String(username || "").trim().toLowerCase();
  const role = String(rawRole || "").trim().toLowerCase();
  if (role === "super_admin" || uname === "tanzirerp") return "super_admin";
  if (role in ERP_ROLE_CATALOG) return role as ErpUserRole;
  return "viewer";
}

export function getRoleMeta(rawRole?: string | null, username?: string | null): RoleMetadata {
  return ERP_ROLE_CATALOG[normalizeRole(rawRole, username)];
}

export function normalizeAllowedUnits(
  rawUnits: unknown,
  role: ErpUserRole
): ErpUnitScope[] | ["all"] {
  if (role === "super_admin" || role === "admin" || role === "wash_md") {
    return ["all"];
  }
  if (Array.isArray(rawUnits) && rawUnits.length > 0) {
    if (rawUnits.includes("all")) return ["all"];
    const validSet = new Set<string>(ALL_ERP_UNIT_SCOPES.map((u) => u.key));
    const filtered = Array.from(
      new Set(rawUnits.map((u) => String(u).trim().toLowerCase()).filter((u) => validSet.has(u)))
    ) as ErpUnitScope[];
    if (filtered.length > 0) return filtered;
  }
  return ERP_ROLE_CATALOG[role].defaultUnits;
}

export function canAccessUnitScope(
  role: ErpUserRole,
  allowedUnits: ErpUnitScope[] | ["all"] | undefined,
  targetUnit: ErpUnitScope
): boolean {
  if (role === "super_admin" || role === "admin" || role === "wash_md") return true;
  const resolved = normalizeAllowedUnits(allowedUnits, role);
  if (resolved[0] === "all") return true;
  return (resolved as ErpUnitScope[]).includes(targetUnit);
}
