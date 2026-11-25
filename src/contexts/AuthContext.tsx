import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  canAccessUnitScope,
  getAccessibleModules,
  getDefaultRouteForUser,
  getRoleMeta,
  normalizeAllowedUnits,
  normalizeRole,
  type ErpUnitScope,
  type ErpUserRole,
  type PrimaryErpModule,
  type RoleMetadata,
} from "../lib/rbac";
import { clearAllApiCache } from "../lib/api";
import { clearPersistedQueryCache, hydrateUserQueryCache } from "../lib/queryCache";

const SESSION_USER_KEY = "erp_session_user_v1";

function readCachedSessionUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const token = localStorage.getItem("erp_token");
    if (!token) return null;
    const raw = sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.id === "string" && typeof parsed.username === "string" ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSessionUser(user: AuthUser | null): void {
  if (typeof window === "undefined") return;
  try {
    if (user) {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(SESSION_USER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export type UserRole = ErpUserRole;

export interface AuthUser {
  id: string;
  username: string;
  role: UserRole | string;
  allowed_units?: PrimaryErpModule[] | ["all"];
  title?: string;
  department?: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  normalizedRole: ErpUserRole;
  roleMeta: RoleMetadata;
  allowedUnits: PrimaryErpModule[] | ["all"];
  accessibleModules: PrimaryErpModule[];
  defaultHomeRoute: string;
  canAccessUnit: (unit: ErpUnitScope) => boolean;
  canEditModule: (unit: ErpUnitScope) => boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isModuleAdmin: boolean;
  canManageModuleUsers: boolean;
  isEditor: boolean;
  canEnterData: boolean;
  canEditReports: boolean;
  canDeleteRecords: boolean;
  canApproveWorkflows: boolean;
  isWashMD: boolean;
  isWashManager: boolean;
  isOperator: boolean;
  isReporter: boolean;
  isViewer: boolean;
  canViewFinancialMetrics: boolean;
  getRoleDisplayName: () => string;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const DEFAULT_ROLE_META = getRoleMeta("viewer");

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  normalizedRole: "viewer",
  roleMeta: DEFAULT_ROLE_META,
  allowedUnits: ["wash"],
  accessibleModules: ["wash"],
  defaultHomeRoute: "/erp-suite/wash",
  canAccessUnit: () => false,
  canEditModule: () => false,
  isAdmin: false,
  isSuperAdmin: false,
  isModuleAdmin: false,
  canManageModuleUsers: false,
  isEditor: false,
  canEnterData: false,
  canEditReports: false,
  canDeleteRecords: false,
  canApproveWorkflows: false,
  isWashMD: false,
  isWashManager: false,
  isOperator: false,
  isReporter: false,
  isViewer: true,
  canViewFinancialMetrics: false,
  getRoleDisplayName: () => "Viewer (Read Only)",
  logout: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialCachedUser = useMemo(() => readCachedSessionUser(), []);
  const [user, setUser] = useState<AuthUser | null>(initialCachedUser);
  // If a verified session snapshot exists in this tab, render shell immediately while /api/me revalidates live
  const [loading, setLoading] = useState(!initialCachedUser);

  useEffect(() => {
    if (initialCachedUser?.id) {
      hydrateUserQueryCache(initialCachedUser.id);
    }
  }, [initialCachedUser]);

  const fetchUser = useCallback(async () => {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await fetch("/api/me", {
        credentials: "include",
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        const nextUser: AuthUser | null = data.user || null;
        setUser((prev) => {
          if (prev?.id && nextUser?.id && prev.id !== nextUser.id) {
            clearAllApiCache();
          }
          return nextUser;
        });
        writeCachedSessionUser(nextUser);
        if (nextUser?.id) {
          hydrateUserQueryCache(nextUser.id);
        } else {
          clearAllApiCache();
          clearPersistedQueryCache();
        }
      } else {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("erp_token");
          writeCachedSessionUser(null);
          clearAllApiCache();
          clearPersistedQueryCache();
        }
        setUser(null);
      }
    } catch {
      // Keep cached user on transient offline blip only if token exists; otherwise sign out cleanly
      if (!localStorage.getItem("erp_token")) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem("erp_token");
      writeCachedSessionUser(null);
      clearAllApiCache();
      clearPersistedQueryCache();
      await fetch("/api/logout", { method: "POST", credentials: "include" });
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      setUser(null);
      toast.success("Logged out");
    }
  }, []);

  const normalizedRole = useMemo(
    () => normalizeRole(user?.role, user?.username),
    [user?.role, user?.username]
  );

  const roleMeta = useMemo(
    () => getRoleMeta(user?.role, user?.username),
    [user?.role, user?.username]
  );

  const allowedUnits = useMemo(
    () => normalizeAllowedUnits(user?.allowed_units, normalizedRole),
    [user?.allowed_units, normalizedRole]
  );

  const accessibleModules = useMemo(
    () => getAccessibleModules(normalizedRole, allowedUnits),
    [normalizedRole, allowedUnits]
  );

  const defaultHomeRoute = useMemo(
    () => getDefaultRouteForUser(normalizedRole, allowedUnits),
    [normalizedRole, allowedUnits]
  );

  const canAccessUnit = useCallback(
    (unit: ErpUnitScope) => canAccessUnitScope(normalizedRole, allowedUnits, unit),
    [normalizedRole, allowedUnits]
  );

  const isSuperAdmin = normalizedRole === "super_admin";
  const isModuleAdmin = normalizedRole === "module_admin";
  const isWashMD = isSuperAdmin || normalizedRole === "managing_director" || normalizedRole === "wash_md";
  const isWashManager = normalizedRole === "wash_manager";
  const isOperator = normalizedRole === "operator";
  const isReporter = normalizedRole === "reporter";
  const isViewer = normalizedRole === "viewer";
  const isAdmin = roleMeta.isAdminLevel;
  const canManageModuleUsers = roleMeta.canManageModuleUsers;
  const isEditor = roleMeta.canEdit;
  const canEditModule = useCallback(
    (unit: ErpUnitScope) => isSuperAdmin || (isEditor && canAccessUnit(unit)),
    [isSuperAdmin, isEditor, canAccessUnit]
  );
  const canEnterData = roleMeta.canEnterData;
  const canEditReports = roleMeta.canEditReports;
  const canDeleteRecords = roleMeta.canDeleteRecords;
  const canApproveWorkflows = roleMeta.canApprove;
  const canViewFinancialMetrics = roleMeta.canViewFinancials;

  const getRoleDisplayName = useCallback(() => roleMeta.label, [roleMeta.label]);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      loading,
      normalizedRole,
      roleMeta,
      allowedUnits,
      accessibleModules,
      defaultHomeRoute,
      canAccessUnit,
      canEditModule,
      isAdmin,
      isSuperAdmin,
      isModuleAdmin,
      canManageModuleUsers,
      isEditor,
      canEnterData,
      canEditReports,
      canDeleteRecords,
      canApproveWorkflows,
      isWashMD,
      isWashManager,
      isOperator,
      isReporter,
      isViewer,
      canViewFinancialMetrics,
      getRoleDisplayName,
      logout,
      refreshUser: fetchUser,
    }),
    [
      user,
      loading,
      normalizedRole,
      roleMeta,
      allowedUnits,
      accessibleModules,
      defaultHomeRoute,
      canAccessUnit,
      canEditModule,
      isAdmin,
      isSuperAdmin,
      isModuleAdmin,
      canManageModuleUsers,
      isEditor,
      canEnterData,
      canEditReports,
      canDeleteRecords,
      canApproveWorkflows,
      isWashMD,
      isWashManager,
      isOperator,
      isReporter,
      isViewer,
      canViewFinancialMetrics,
      getRoleDisplayName,
      logout,
      fetchUser,
    ]
  );

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
}

export const useAuth = (): AuthContextType => useContext(AuthContext) as AuthContextType;
