import { Link, Navigate, Outlet } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getModuleLabel, type ErpUnitScope } from "../lib/rbac";

interface ProtectedRouteProps {
  role?: "admin" | "editor" | "viewer";
  superAdminOnly?: boolean;
  moduleAdminOrSuperAdmin?: boolean;
  unitScope?: ErpUnitScope;
  redirectIfUnauthorized?: boolean;
}

export default function ProtectedRoute({
  role,
  superAdminOnly,
  moduleAdminOrSuperAdmin,
  unitScope,
  redirectIfUnauthorized,
}: ProtectedRouteProps) {
  const {
    user,
    loading,
    isAdmin,
    isSuperAdmin,
    isEditor,
    canManageModuleUsers,
    canAccessUnit,
    defaultHomeRoute,
    getRoleDisplayName,
  } = useAuth();

  if (loading) return null;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (superAdminOnly && !isSuperAdmin) {
    return <Navigate to={defaultHomeRoute} replace />;
  }

  if (moduleAdminOrSuperAdmin && !isSuperAdmin && !canManageModuleUsers) {
    return <Navigate to={defaultHomeRoute} replace />;
  }

  if (role === "admin" && !isAdmin && !isSuperAdmin) {
    return <Navigate to={defaultHomeRoute} replace />;
  }

  if (role === "editor" && !isEditor && !isSuperAdmin) {
    return <Navigate to={defaultHomeRoute} replace />;
  }

  if (unitScope && !canAccessUnit(unitScope)) {
    if (redirectIfUnauthorized) {
      return <Navigate to={defaultHomeRoute} replace />;
    }
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <Lock size={26} />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">Module Access Restricted</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your account (<strong className="uppercase">{user.username}</strong> ·{" "}
            <strong>{getRoleDisplayName()}</strong>) does not have access to{" "}
            <strong>{getModuleLabel(unitScope)}</strong>. Users of one module cannot view or access other modules.
          </p>
          <Link
            to={defaultHomeRoute}
            className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
          >
            Go to Your Authorized Module
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
