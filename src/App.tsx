/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Toaster } from 'sonner';
import { Loader2 } from 'lucide-react';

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

export default function App() {
  return (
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
                  <Route path="daily-update" element={<DailyUpdate />} />
                  <Route path="proactive-plan" element={<ProactivePlan />} />
                  <Route path="iot-tracking" element={<IoTTracking />} />
                </Route>

                {/* Industrial ERP Suite (enforces per-unit isolation inside page + API) */}
                <Route path="erp-suite" element={<IndustrialErpSuite />} />
                <Route path="erp-suite/:unitKey" element={<IndustrialErpSuite />} />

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
  );
}
