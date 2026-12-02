/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Toaster } from 'sonner';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';

// Code-splitting with Rollup dynamic imports
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const DailyUpdate = lazy(() => import('./pages/DailyUpdate'));
const CloseOrder = lazy(() => import('./pages/CloseOrder'));
const DataBank = lazy(() => import('./pages/DataBank'));
const NewERPPlan = lazy(() => import('./pages/NewERPPlan'));
const CplReport = lazy(() => import('./pages/CPLReport'));
const HMTOD = lazy(() => import('./pages/HMTOD'));
const ProactivePlan = lazy(() => import('./pages/ProactivePlan'));
const IoTTracking = lazy(() => import('./pages/IoTTracking'));
const WashMcLoadPlan = lazy(() => import('./pages/WashMcLoadPlan'));
const ShiftProductionReport = lazy(() => import('./pages/ShiftProductionReport'));
const WashRejectionReport = lazy(() => import('./pages/WashRejectionReport'));
const WashFloorLive = lazy(() => import('./pages/WashFloorLive'));
const OpenSourceErpHub = lazy(() => import('./pages/OpenSourceErpHub'));
const ErpTools = lazy(() => import('./pages/ErpTools'));
const IndustrialErpSuite = lazy(() => import('./pages/IndustrialErpSuite'));
const DynamicRoutingStudio = lazy(() => import('./pages/DynamicRoutingStudio'));
const ErpFlowArchitecture = lazy(() => import('./pages/ErpFlowArchitecture'));
const OrderBookingFlow = lazy(() => import('./pages/OrderBookingFlow'));
const ReportRegister = lazy(() => import('./pages/ReportRegister'));
const ShopFloorMes = lazy(() => import('./pages/ShopFloorMes'));
const MesAndonTv = lazy(() => import('./pages/MesAndonTv'));
const ModuleDiagramStudio = lazy(() => import('./pages/ModuleDiagramStudio'));
const ModuleUsers = lazy(() => import('./pages/ModuleUsers'));
const Admin = lazy(() => import('./pages/Admin'));

function PageFallback() {
  return (
    <div className="flex h-[60vh] w-full items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Loading module...</span>
      </div>
    </div>
  );
}

/**
 * Smart root landing redirect:
 * - Super Admin lands on /erp-suite (All-in-One Module Overview, NOT Wash Unit)
 * - Module-scoped users land directly inside their assigned module
 */
function RootHomeRedirect() {
  const { defaultHomeRoute } = useAuth();
  return <Navigate to={defaultHomeRoute} replace />;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  declare props: { children: ReactNode };
  declare setState: (next: { hasError: boolean; message: string }) => void;
  state = { hasError: false, message: '' };

  constructor(props: { children: ReactNode }) {
    super(props);
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ERP ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="text-base font-bold text-slate-900">Module failed to load</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-mono bg-slate-50 border border-slate-200 rounded-lg p-3">
              {this.state.message}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Retry Module
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reload ERP
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" richColors />
          <Suspense fallback={<PageFallback />}>
            <Routes>
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute />}>
              {/* Full-screen Wash Floor Live TV — strictly Wash Unit & Super Admin */}
              <Route element={<ProtectedRoute unitScope="wash" />}>
                <Route path="/wash-floor-live" element={<WashFloorLive />} />
              </Route>

              {/* Full-screen Garments Floor Andon TV — strictly Garments Unit & Super Admin */}
              <Route element={<ProtectedRoute unitScope="garments" />}>
                <Route path="/mes/andon-tv" element={<MesAndonTv />} />
              </Route>

              <Route path="/" element={<Layout />}>
                {/* Root index ALWAYS resolves to Super Admin Overview (/erp-suite) or the user's assigned module */}
                <Route index element={<RootHomeRedirect />} />

                {/* Strictly Wash Unit routes */}
                <Route element={<ProtectedRoute unitScope="wash" />}>
                  <Route path="wash-dashboard" element={<Dashboard />} />
                  <Route path="new-plan" element={<NewERPPlan />} />
                  <Route path="wash-mc-plan" element={<WashMcLoadPlan />} />
                  <Route path="shift-production" element={<ShiftProductionReport />} />
                  <Route path="wash-rejection" element={<WashRejectionReport />} />
                  <Route path="hm-tod" element={<HMTOD />} />
                  <Route path="close-order" element={<CloseOrder />} />
                  <Route path="data-bank" element={<DataBank />} />
                </Route>

                {/* Strictly Textile Unit routes */}
                <Route element={<ProtectedRoute unitScope="textile" />}>
                  <Route path="cpl-report" element={<CplReport />} />
                </Route>

                {/* Strictly Garments Unit routes */}
                <Route element={<ProtectedRoute unitScope="garments" />}>
                  <Route path="mes" element={<ShopFloorMes />} />
                  <Route path="mes/:section" element={<ShopFloorMes />} />
                  <Route path="daily-update" element={<DailyUpdate />} />
                  <Route path="iot-tracking" element={<IoTTracking />} />
                </Route>

                {/* Industrial ERP Suite (enforces per-unit isolation inside page + API) */}
                <Route path="erp-suite" element={<IndustrialErpSuite />} />
                <Route path="erp-suite/:unitKey" element={<IndustrialErpSuite />} />

                {/* Draw.io-Style Module Dashboard Diagram & Design-Driven Capacity Studio */}
                <Route path="diagram-studio" element={<ModuleDiagramStudio />} />
                <Route path="diagram-studio/:unitKey" element={<ModuleDiagramStudio />} />

                {/* Merchandising Order Booking & 13-Stage Traceable Master Flow */}
                <Route path="order-booking" element={<OrderBookingFlow />} />

                {/* All-Module Planning Department: Live Order Flow, 30/31-Day TNA Calendar & Shipment Follow-Up */}
                <Route path="proactive-plan" element={<ProactivePlan />} />

                {/* Enterprise RMG Report Register (Fabric, Dyeing, Cutting, Print, Wash, Sewing NPT/HP/EOD, Subcontract, Reverse, Logistics) */}
                <Route path="report-register" element={<ReportRegister />} />

                {/* Redirect legacy RowZero Studio bookmarks directly into Report Register RowZero View */}
                <Route path="rowzero-studio" element={<Navigate to="/report-register?view=rowzero" replace />} />

                {/* Shared engineering calculators */}
                <Route path="erp-tools" element={<ErpTools />} />

                {/* Module Admin (scoped to own module) & Super Admin (all modules) User Management */}
                <Route element={<ProtectedRoute moduleAdminOrSuperAdmin />}>
                  <Route path="module-users" element={<ModuleUsers />} />
                </Route>

                {/* Super Admin Exclusive Governance Routes */}
                <Route element={<ProtectedRoute superAdminOnly />}>
                  <Route path="dynamic-routing" element={<DynamicRoutingStudio />} />
                  <Route path="flow-architecture" element={<ErpFlowArchitecture />} />
                  <Route path="open-erp" element={<OpenSourceErpHub />} />
                  <Route path="admin" element={<Admin />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
    </AppErrorBoundary>
  );
}
