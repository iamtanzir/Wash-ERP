import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Database, Loader2, Lock, RefreshCw, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import type { BusinessUnitKey, ErpSubModuleKey, ErpSuiteState } from "../erp-root/types";
import { BUSINESS_UNITS, getSubModulesForUnit } from "../erp-root/moduleRegistry";
import ArchitectureMap from "../erp-root/ArchitectureMap";
import UnitModuleWorkbench from "../erp-root/UnitModuleWorkbench";
import AccessBackupPanel from "../components/AccessBackupPanel";

function normalizeUnitParam(param?: string): BusinessUnitKey {
  if (!param || param === "overview" || param === "all") return "all";
  const match = BUSINESS_UNITS.find((u) => u.key === param);
  return match ? match.key : "all";
}

export default function IndustrialErpSuite() {
  const { unitKey } = useParams<{ unitKey?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    isSuperAdmin,
    isEditor,
    canDeleteRecords,
    canApproveWorkflows,
    canAccessUnit,
    defaultHomeRoute,
    getRoleDisplayName,
  } = useAuth();

  const activeUnit = normalizeUnitParam(unitKey);
  const subParam = searchParams.get("sub") as ErpSubModuleKey | null;

  const [activeSubModule, setActiveSubModule] = useState<ErpSubModuleKey>("core-master-data");
  const [state, setState] = useState<ErpSuiteState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAccessBackupModal, setShowAccessBackupModal] = useState(false);

  const accessibleUnits = BUSINESS_UNITS.filter((u) => canAccessUnit(u.key));
  const isUnitAuthorized = activeUnit === "all" ? isSuperAdmin : canAccessUnit(activeUnit);

  const loadState = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
      const res = await fetch("/api/erp-suite/state", {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load ERP SYSTEM state");
      }
      const data: ErpSuiteState = await res.json();
      setState(data);
    } catch (err: any) {
      toast.error(err.message || "Unable to load ERP SYSTEM suite");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadState(false);
  }, [loadState]);

  useEffect(() => {
    if (activeUnit !== "all") {
      const subs = getSubModulesForUnit(activeUnit);
      if (subParam && subs.some((s) => s.key === subParam)) {
        setActiveSubModule(subParam);
      } else if (subs.length > 0 && !subs.some((s) => s.key === activeSubModule)) {
        setActiveSubModule(subs[0].key);
      }
    }
  }, [activeUnit, subParam, activeSubModule]);

  // Non-Super-Admin users visiting /erp-suite (overview) are redirected straight into their own authorized module
  if (activeUnit === "all" && !isSuperAdmin) {
    return <Navigate to={defaultHomeRoute} replace />;
  }

  const handleSelectUnit = (unit: BusinessUnitKey, sub?: ErpSubModuleKey) => {
    if (unit === "all" && !isSuperAdmin) {
      navigate(defaultHomeRoute);
      return;
    }
    if (unit !== "all" && !canAccessUnit(unit)) {
      toast.error("Access restricted: you cannot view or open another module.");
      return;
    }
    if (sub) {
      setActiveSubModule(sub);
    } else if (unit !== "all") {
      const firstSub = getSubModulesForUnit(unit)[0];
      if (firstSub) setActiveSubModule(firstSub.key);
    }
    if (unit === "all") {
      navigate("/erp-suite");
    } else {
      navigate(sub ? `/erp-suite/${unit}?sub=${sub}` : `/erp-suite/${unit}`);
    }
  };

  const handleSelectSubModule = (sub: ErpSubModuleKey) => {
    setActiveSubModule(sub);
    setSearchParams({ sub }, { replace: true });
  };

  return (
    <div className="space-y-4 w-full max-w-full min-w-0">
      {/* Top Bar — Super Admin gets unit tabs; single-module users see ONLY their own clean module header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 w-full min-w-0">
        <h1 className="text-base sm:text-lg font-bold text-slate-900 whitespace-nowrap">
          {activeUnit === "all"
            ? "ERP System - Flow"
            : BUSINESS_UNITS.find((u) => u.key === activeUnit)?.label || "ERP Module"}
        </h1>

        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {(isSuperAdmin || accessibleUnits.length > 1) && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => handleSelectUnit("all")}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeUnit === "all"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Overview
                </button>
              )}
              {accessibleUnits.map((u) => (
                <button
                  key={u.key}
                  type="button"
                  onClick={() => handleSelectUnit(u.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                    activeUnit === u.key
                      ? `${u.accentBg} ${u.accentText} ${u.accentBorder} shadow-xs`
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {u.shortLabel}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate("/order-booking")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white cursor-pointer shrink-0 transition-colors"
          >
            <ShoppingBag size={13} />
            <span>Order Booking</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAccessBackupModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 cursor-pointer shrink-0 transition-colors"
          >
            <Database size={13} />
            <span>Backup</span>
          </button>

          <button
            type="button"
            onClick={() => loadState(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      {!isUnitAuthorized ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock size={22} />
          </div>
          <h2 className="text-base font-bold text-slate-900">Module Access Restricted</h2>
          <p className="text-xs text-slate-600">
            Your assigned role (<span className="font-semibold text-slate-900">{getRoleDisplayName()}</span>) does not include access to the <span className="font-mono font-semibold">{activeUnit}</span> module. Users of one module cannot view or access another module.
          </p>
          <button
            type="button"
            onClick={() => navigate(defaultHomeRoute)}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Return to Your Authorized Module
          </button>
        </div>
      ) : loading || !state ? (
        <div className="bg-white border border-slate-200 rounded-xl py-20 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          <p className="text-xs font-semibold text-slate-500">Loading ERP SYSTEM module...</p>
        </div>
      ) : activeUnit === "all" ? (
        <ArchitectureMap
          state={state}
          userRoleLabel={getRoleDisplayName()}
          onSelectUnit={(u, sub) => handleSelectUnit(u, sub)}
        />
      ) : (
        <UnitModuleWorkbench
          unit={activeUnit}
          activeSubModule={activeSubModule}
          onSelectSubModule={handleSelectSubModule}
          state={state}
          canEdit={isEditor && canAccessUnit(activeUnit)}
          canDelete={canDeleteRecords && canAccessUnit(activeUnit)}
          canApprove={canApproveWorkflows && canAccessUnit(activeUnit)}
          onRefresh={() => loadState(true)}
          onJumpToUnit={(u, sub) => handleSelectUnit(u, sub)}
        />
      )}
      {showAccessBackupModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowAccessBackupModal(false)}
        >
          <div
            className="bg-slate-50 border border-slate-200 rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database size={16} className="text-rose-700" />
                <span className="text-sm font-extrabold text-slate-900">
                  ERP SYSTEM — Microsoft Access Module Backup
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAccessBackupModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                aria-label="Close Microsoft Access backup dialog"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto">
              <AccessBackupPanel initialModule={activeUnit} compact />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
