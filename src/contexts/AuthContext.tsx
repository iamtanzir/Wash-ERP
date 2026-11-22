import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  canAccessUnitScope,
  getRoleMeta,
  normalizeAllowedUnits,
  normalizeRole,
  type ErpUnitScope,
  type ErpUserRole,
  type RoleMetadata,
} from "../lib/rbac";

export type UserRole = ErpUserRole;

export interface AuthUser {
  id: string;
  username: string;
  role: UserRole | string;
  allowed_units?: ErpUnitScope[] | ["all"];
  title?: string;
  department?: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  normalizedRole: ErpUserRole;
  roleMeta: RoleMetadata;
  allowedUnits: ErpUnitScope[] | ["all"];
  canAccessUnit: (unit: ErpUnitScope) => boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isEditor: boolean;
  canApproveWorkflows: boolean;
  isWashMD: boolean;
  isWashManager: boolean;
  isOperator: boolean;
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
  allowedUnits: ["all"],
  canAccessUnit: () => false,
  isAdmin: false,
  isSuperAdmin: false,
  isEditor: false,
  canApproveWorkflows: false,
  isWashMD: false,
  isWashManager: false,
  isOperator: false,
  isViewer: true,
  canViewFinancialMetrics: false,
  getRoleDisplayName: () => "Viewer (Read Only)",
  logout: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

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
        setUser(data.user || null);
      } else {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("erp_token");
        }
        setUser(null);
      }
    } catch {
      setUser(null);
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

  const roleMeta = useMemo(() => getRoleMeta(user?.role, user?.username), [user?.role, user?.username]);

  const allowedUnits = useMemo(
    () => normalizeAllowedUnits(user?.allowed_units, normalizedRole),
    [user?.allowed_units, normalizedRole]
  );

  const canAccessUnit = useCallback(
    (unit: ErpUnitScope) => canAccessUnitScope(normalizedRole, allowedUnits, unit),
    [normalizedRole, allowedUnits]
  );

  const isSuperAdmin = normalizedRole === "super_admin";
  const isWashMD = isSuperAdmin || normalizedRole === "wash_md";
  const isWashManager = normalizedRole === "wash_manager";
  const isOperator = normalizedRole === "operator";
  const isViewer = normalizedRole === "viewer";
  const isAdmin = roleMeta.isAdminLevel;
  const isEditor = roleMeta.canEdit;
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
      canAccessUnit,
      isAdmin,
      isSuperAdmin,
      isEditor,
      canApproveWorkflows,
      isWashMD,
      isWashManager,
      isOperator,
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
      canAccessUnit,
      isAdmin,
      isSuperAdmin,
      isEditor,
      canApproveWorkflows,
      isWashMD,
      isWashManager,
      isOperator,
      isViewer,
      canViewFinancialMetrics,
      getRoleDisplayName,
      logout,
      fetchUser,
    ]
  );

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
