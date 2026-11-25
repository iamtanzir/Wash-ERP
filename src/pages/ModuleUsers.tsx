import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import {
  ASSIGNABLE_ROLES,
  ERP_ROLE_CATALOG,
  MODULE_ADMIN_CREATABLE_ROLES,
  PRIMARY_ERP_MODULES,
  getModuleLabel,
  getRoleMeta,
  normalizeAllowedUnits,
  normalizeRole,
  type ErpUserRole,
  type PrimaryErpModule,
} from "../lib/rbac";
import { cn } from "../lib/utils";

interface ScopedUserRecord {
  id: string;
  username: string;
  role: ErpUserRole;
  allowed_units?: PrimaryErpModule[] | ["all"];
  status: "active" | "inactive";
  created_by?: string;
  created_at?: string;
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function ModuleUsers() {
  const {
    user: currentUser,
    isSuperAdmin,
    canManageModuleUsers,
    accessibleModules,
    getRoleDisplayName,
  } = useAuth();

  const [users, setUsers] = useState<ScopedUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState<string>(
    isSuperAdmin ? "all" : accessibleModules[0] || "wash"
  );

  // Create user modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newUser, setNewUser] = useState<{
    username: string;
    password: string;
    role: ErpUserRole;
    allowed_units: PrimaryErpModule[];
  }>({
    username: "",
    password: "",
    role: "operator",
    allowed_units: [accessibleModules[0] || "wash"],
  });

  // Reset password modal
  const [passwordModalUser, setPasswordModalUser] = useState<{ id: string; username: string } | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [pendingDeleteUserId, setPendingDeleteUserId] = useState<string | null>(null);

  const creatableRoles = isSuperAdmin ? ASSIGNABLE_ROLES : MODULE_ADMIN_CREATABLE_ROLES;
  const selectableModules = useMemo(
    () => PRIMARY_ERP_MODULES.filter((m) => isSuperAdmin || accessibleModules.includes(m.key)),
    [isSuperAdmin, accessibleModules]
  );

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        credentials: "include",
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load module users");
      setUsers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManageModuleUsers) {
      fetchUsers();
    }
  }, [canManageModuleUsers, fetchUsers]);

  const filteredUsers = useMemo(() => {
    if (moduleFilter === "all") return users;
    return users.filter((u) => {
      const role = normalizeRole(u.role, u.username);
      if (role === "super_admin") return true;
      const units = normalizeAllowedUnits(u.allowed_units, role);
      return units[0] === "all" || (units as PrimaryErpModule[]).includes(moduleFilter as PrimaryErpModule);
    });
  }, [users, moduleFilter]);

  const openCreateModal = () => {
    const defaultModule: PrimaryErpModule =
      moduleFilter !== "all"
        ? (moduleFilter as PrimaryErpModule)
        : accessibleModules[0] || "wash";
    setNewUser({
      username: "",
      password: "",
      role: "operator",
      allowed_units: [defaultModule],
    });
    setShowNewPassword(false);
    setShowAddModal(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.username.trim() || newUser.password.length < 6) {
      toast.error("Provide a valid User ID and password (min 6 characters)");
      return;
    }
    if (newUser.allowed_units.length === 0) {
      toast.error("Select at least one ERP module");
      return;
    }
    setSavingNew(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          username: newUser.username.trim(),
          password: newUser.password,
          role: newUser.role,
          allowed_units: newUser.allowed_units,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user");
      toast.success(`Created user ID "${newUser.username.trim().toUpperCase()}"`);
      setShowAddModal(false);
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.message || "User creation failed");
    } finally {
      setSavingNew(false);
    }
  };

  const handleUpdateRole = async (userId: string, role: ErpUserRole) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update role");
      toast.success("Role updated");
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.message || "Update failed");
    }
  };

  const handleToggleModule = async (u: ScopedUserRecord, mod: PrimaryErpModule) => {
    const normRole = normalizeRole(u.role, u.username);
    const current = normalizeAllowedUnits(u.allowed_units, normRole);
    const currentList: PrimaryErpModule[] =
      current[0] === "all" ? [mod] : [...(current as PrimaryErpModule[])];
    let next: PrimaryErpModule[];
    if (currentList.includes(mod)) {
      next = currentList.filter((x) => x !== mod);
      if (next.length === 0) {
        toast.error("Each user must stay assigned to at least one module");
        return;
      }
    } else {
      next = [...currentList, mod];
    }

    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ allowed_units: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update module scope");
      toast.success("Module access updated");
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.message || "Module update failed");
    }
  };

  const handleToggleStatus = async (u: ScopedUserRecord) => {
    const nextStatus = u.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      toast.success(`User set to ${nextStatus}`);
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.message || "Status update failed");
    }
  };

  const handleDeleteUser = async (u: ScopedUserRecord) => {
    if (pendingDeleteUserId !== u.id) {
      setPendingDeleteUserId(u.id);
      toast.warning(`Click Remove again within 5 seconds to permanently delete "${u.username}".`);
      setTimeout(() => setPendingDeleteUserId((prev) => (prev === u.id ? null : prev)), 5000);
      return;
    }
    setPendingDeleteUserId(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      toast.success(`Removed ${u.username}`);
      await fetchUsers();
    } catch (err: any) {
      toast.error(err.message || "Delete failed");
    }
  };

  const handleSubmitPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalUser) return;
    if (resetPasswordValue.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch(`/api/admin/users/${passwordModalUser.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({ password: resetPasswordValue }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password reset failed");
      toast.success(`Password updated for ${passwordModalUser.username}`);
      setPasswordModalUser(null);
      setResetPasswordValue("");
    } catch (err: any) {
      toast.error(err.message || "Password reset failed");
    } finally {
      setSavingPassword(false);
    }
  };

  if (!canManageModuleUsers) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
          <Lock size={26} />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Module Admin / Super Admin Only</h2>
        <p className="text-xs text-slate-600">
          Your role ({getRoleDisplayName()}) cannot manage user accounts. Only your Module Admin or the Super Admin can create or modify User IDs.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {isSuperAdmin ? "All-Module User & Role" : "Module User Management"}
            </h1>
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
              {isSuperAdmin ? "Super Admin Direct" : accessibleModules.map(getModuleLabel).join(", ")}
            </span>
          </div>
          <p className="text-xs font-medium text-slate-700 mt-1">
            {isSuperAdmin
              ? "Direct Super Admin control across every module. Create Module Admins, Operators (Data Entry), Reporters (Report Editor), and Viewers (Read Only)."
              : "Strictly scoped to your assigned module. Create & manage Operator (Data Entry), Reporter (Report Editor), and Viewer (Read Only) IDs — zero cross-module access."}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer shrink-0"
        >
          <UserPlus size={16} />
          <span>Create Module User ID</span>
        </button>
      </div>

      {/* Role Hierarchy Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800">Module Admin</p>
          <p className="text-xs font-medium text-slate-800 mt-1">
            Creates Operator, Reporter &amp; Viewer IDs inside own module + approves workflows.
          </p>
        </div>
        <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-purple-800">Operator (Data Entry)</p>
          <p className="text-xs font-medium text-slate-800 mt-1">
            Enters daily floor &amp; production records strictly inside assigned module. No delete.
          </p>
        </div>
        <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800">Reporter (Report Editor)</p>
          <p className="text-xs font-medium text-slate-800 mt-1">
            Edits, updates &amp; exports reports inside assigned module. No delete or user admin.
          </p>
        </div>
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-800">Viewer (Read Only)</p>
          <p className="text-xs font-medium text-slate-800 mt-1">
            View-only dashboard &amp; records inside assigned module. Cannot add, edit, or delete.
          </p>
        </div>
      </div>

      {/* Stats + Module Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs text-slate-800 font-bold">
          <span className="inline-flex items-center gap-1.5">
            <Users size={15} className="text-blue-600" />
            {filteredUsers.length} Users
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 size={15} className="text-emerald-600" />
            {filteredUsers.filter((u) => u.status === "active").length} Active
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Shield size={15} className="text-indigo-600" />
            {filteredUsers.filter((u) => u.role === "module_admin" || u.role === "super_admin").length} Admins
          </span>
        </div>

        {(isSuperAdmin || selectableModules.length > 1) && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setModuleFilter("all")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer",
                  moduleFilter === "all"
                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                    : "bg-slate-200/80 text-slate-800 border-slate-300 hover:bg-slate-300 hover:border-slate-400"
                )}
              >
                All Modules
              </button>
            )}
            {selectableModules.map((mod) => (
              <button
                key={mod.key}
                type="button"
                onClick={() => setModuleFilter(mod.key)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer",
                  moduleFilter === mod.key
                    ? "bg-blue-600 text-white border-blue-700 shadow-xs"
                    : "bg-slate-200/80 text-slate-800 border-slate-300 hover:bg-blue-100 hover:text-blue-900 hover:border-blue-400"
                )}
              >
                {mod.shortLabel}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  User ID
                </th>
                <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Role Level
                </th>
                <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Assigned Module(s)
                </th>
                <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Status
                </th>
                <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-400">
                    Loading authorized users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-400">
                    No users found in this module yet. Click "Create Module User ID" to add one.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const normRole = normalizeRole(u.role, u.username);
                  const meta = getRoleMeta(normRole, u.username);
                  const isRowSuper = normRole === "super_admin";
                  const isSelf = u.id.toLowerCase() === currentUser?.id?.toLowerCase();
                  const canModifyRow =
                    !isRowSuper &&
                    !isSelf &&
                    (isSuperAdmin || MODULE_ADMIN_CREATABLE_ROLES.includes(normRole));
                  const userUnits = normalizeAllowedUnits(u.allowed_units, normRole);

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold uppercase shrink-0",
                              isRowSuper
                                ? "bg-amber-100 text-amber-800 border border-amber-300"
                                : "bg-slate-100 text-slate-700"
                            )}
                          >
                            {u.username.charAt(0)}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900 uppercase">{u.username}</p>
                            <p className="text-[10px] font-mono text-slate-400">ID: {u.id}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        {canModifyRow ? (
                          <select
                            value={normRole}
                            onChange={(e) => handleUpdateRole(u.id, e.target.value as ErpUserRole)}
                            className={cn(
                              "text-[11px] font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer",
                              meta.badgeClass
                            )}
                          >
                            {creatableRoles.map((r) => (
                              <option key={r} value={r}>
                                {ERP_ROLE_CATALOG[r].label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={cn(
                              "inline-block text-[10px] font-bold px-2.5 py-1 rounded-lg border uppercase",
                              meta.badgeClass
                            )}
                          >
                            {meta.shortLabel}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        {isRowSuper ? (
                          <span className="text-[10px] font-mono font-bold px-2 py-1 rounded bg-slate-900 text-white">
                            ALL MODULES
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {selectableModules.map((mod) => {
                              const active =
                                userUnits[0] === "all" ||
                                (userUnits as PrimaryErpModule[]).includes(mod.key);
                              if (!canModifyRow && !active) return null;
                              return (
                                <button
                                  key={mod.key}
                                  type="button"
                                  disabled={!canModifyRow}
                                  onClick={() => handleToggleModule(u, mod.key)}
                                  className={cn(
                                    "px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors",
                                    active
                                      ? "bg-blue-600 text-white border-blue-700 shadow-xs"
                                      : "bg-slate-200/80 text-slate-800 border-slate-300 hover:bg-blue-100 hover:text-blue-900 hover:border-blue-400",
                                    canModifyRow ? "cursor-pointer" : "cursor-default"
                                  )}
                                >
                                  {mod.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        {canModifyRow ? (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700 hover:text-slate-900 cursor-pointer"
                          >
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full",
                                u.status === "active" ? "bg-emerald-500" : "bg-slate-300"
                              )}
                            />
                            {u.status}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full",
                                u.status === "active" ? "bg-emerald-500" : "bg-slate-300"
                              )}
                            />
                            {u.status}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {canModifyRow ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPasswordModalUser({ id: u.id, username: u.username });
                                setResetPasswordValue("");
                                setShowResetPassword(false);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                              title="Reset password"
                            >
                              <KeyRound size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete user"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-mono text-slate-400">
                            {isRowSuper ? "PROTECTED" : isSelf ? "CURRENT" : "LOCKED"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Create Module User ID</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Assign a strict role and module boundary. Users cannot view or access any other module.
              </p>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  User ID / Username
                </label>
                <input
                  required
                  type="text"
                  value={newUser.username}
                  onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                  placeholder="e.g. textile_op1 or wash_rep2"
                  className="w-full px-3.5 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Password (min 6 chars)
                </label>
                <div className="relative">
                  <input
                    required
                    minLength={6}
                    type={showNewPassword ? "text" : "password"}
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    placeholder="Enter login password"
                    className="w-full px-3.5 pr-10 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Role Level
                </label>
                <select
                  value={newUser.role}
                  onChange={(e) => {
                    const selectedRole = e.target.value as ErpUserRole;
                    const defaults = ERP_ROLE_CATALOG[selectedRole]?.defaultUnits;
                    setNewUser((prev) => ({
                      ...prev,
                      role: selectedRole,
                      allowed_units:
                        isSuperAdmin && defaults
                          ? defaults[0] === "all"
                            ? PRIMARY_ERP_MODULES.map((m) => m.key)
                            : (defaults as PrimaryErpModule[])
                          : prev.allowed_units,
                    }));
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-bold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                >
                  {creatableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ERP_ROLE_CATALOG[r].label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {ERP_ROLE_CATALOG[newUser.role]?.description}
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Assigned ERP Module(s)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {selectableModules.map((mod) => {
                    const active = newUser.allowed_units.includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() => {
                          if (!isSuperAdmin && selectableModules.length === 1) return;
                          const next = active
                            ? newUser.allowed_units.filter((u) => u !== mod.key)
                            : [...newUser.allowed_units, mod.key];
                          if (next.length > 0) {
                            setNewUser({ ...newUser, allowed_units: next });
                          }
                        }}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                          active
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:border-blue-300"
                        )}
                      >
                        {mod.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-xl bg-blue-50 text-[11px] text-blue-800">
                <ShieldAlert size={15} className="shrink-0" />
                <span>
                  Strict isolation enforced: this ID will only see and access the selected module(s).
                </span>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNew}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingNew ? "Creating..." : "Create User ID"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {passwordModalUser && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Reset Password</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Set a new password for <strong className="uppercase">{passwordModalUser.username}</strong>
              </p>
            </div>
            <form onSubmit={handleSubmitPasswordReset} className="space-y-4">
              <div className="relative">
                <input
                  required
                  minLength={6}
                  type={showResetPassword ? "text" : "password"}
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 pr-10 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showResetPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setPasswordModalUser(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingPassword ? "Updating..." : "Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
