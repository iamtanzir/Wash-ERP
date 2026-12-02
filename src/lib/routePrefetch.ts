// Zero-config instant route chunk preloading (Parcel-inspired idle warming + hover prefetch)
const prefetchedRoutes = new Set<string>();

const routeImporters: Record<string, () => Promise<unknown>> = {
  "/": () => import("../pages/IndustrialErpSuite"),
  "/login": () => import("../pages/Login"),
  "/order-booking": () => import("../pages/OrderBookingFlow"),
  "/report-register": () => import("../pages/ReportRegister"),
  "/flow-architecture": () => import("../pages/ErpFlowArchitecture"),
  "/wash-dashboard": () => import("../pages/Dashboard"),
  "/wash-floor-live": () => import("../pages/WashFloorLive"),
  "/new-plan": () => import("../pages/NewERPPlan"),
  "/daily-update": () => import("../pages/DailyUpdate"),
  "/wash-mc-plan": () => import("../pages/WashMcLoadPlan"),
  "/shift-production": () => import("../pages/ShiftProductionReport"),
  "/wash-rejection": () => import("../pages/WashRejectionReport"),
  "/cpl-report": () => import("../pages/CPLReport"),
  "/hm-tod": () => import("../pages/HMTOD"),
  "/proactive-plan": () => import("../pages/ProactivePlan"),
  "/iot-tracking": () => import("../pages/IoTTracking"),
  "/mes": () => import("../pages/ShopFloorMes"),
  "/mes/andon-tv": () => import("../pages/MesAndonTv"),
  "/erp-tools": () => import("../pages/ErpTools"),
  "/erp-suite": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/core": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/textile": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/garments": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/print-emb": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/wash": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/logistics": () => import("../pages/IndustrialErpSuite"),
  "/erp-suite/shared": () => import("../pages/IndustrialErpSuite"),
  "/diagram-studio": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/core": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/textile": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/garments": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/print-emb": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/wash": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/logistics": () => import("../pages/ModuleDiagramStudio"),
  "/diagram-studio/shared": () => import("../pages/ModuleDiagramStudio"),
  "/dynamic-routing": () => import("../pages/DynamicRoutingStudio"),
  "/open-erp": () => import("../pages/OpenSourceErpHub"),
  "/close-order": () => import("../pages/CloseOrder"),
  "/data-bank": () => import("../pages/DataBank"),
  "/module-users": () => import("../pages/ModuleUsers"),
  "/admin": () => import("../pages/Admin"),
};

export function prefetchRoute(path: string): void {
  const cleanPath = path.split("?")[0];
  if (prefetchedRoutes.has(cleanPath)) return;
  const loader = routeImporters[cleanPath];
  if (!loader) return;
  prefetchedRoutes.add(cleanPath);
  loader().catch(() => {
    prefetchedRoutes.delete(cleanPath);
  });
}

/**
 * Parcel-style idle chunk warming: quietly prefetches a small set of authorized
 * routes when the browser main thread is idle, respecting Save-Data preferences.
 */
export function scheduleIdleRoutePrefetch(routes: string[]): void {
  if (typeof window === "undefined") return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g") {
    return;
  }
  const unique = Array.from(new Set(routes.map((r) => r.split("?")[0]))).slice(0, 6);
  const run = () => {
    unique.forEach((route, idx) => {
      window.setTimeout(() => prefetchRoute(route), idx * 240);
    });
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    globalThis.setTimeout(run, 1000);
  }
}
