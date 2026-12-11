import React, { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Lock,
  Database,
  PlusCircle,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  User as UserIcon,
  ClipboardCheck,
  FileText,
  WashingMachine,
  Sun,
  Moon,
  Search,
  Briefcase,
  SlidersHorizontal,
  Activity,
  Tv,
  AlertTriangle,
  Globe,
  Calculator,
  Building2,
  Layers,
  Scissors,
  Palette,
  Truck,
  FolderTree,
  GitBranch,
  Workflow,
  Headphones,
  Users,
  ArrowLeft,
  ChevronRight,
  ShoppingBag,
  Calendar,
  Clock,
  Handshake,
  Landmark,
  Package,
  Wrench,
} from "lucide-react";
import { cn } from "../lib/utils";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { useRealTimeClock, formatDhakaTime } from "../hooks/useRealTime";
import { prefetchRoute, scheduleIdleRoutePrefetch } from "../lib/routePrefetch";
import {
  PRIMARY_ERP_MODULES,
  getModuleLabel,
  type PrimaryErpModule,
} from "../lib/rbac";
import ErpLogo from "./ErpLogo";

const ErpAiChatWidget = lazy(() => import("./ErpAiChatWidget"));

interface ModuleNavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  desc: string;
  module: PrimaryErpModule | "overview";
  superAdminOnly?: boolean;
  moduleAdminOnly?: boolean;
}

const MODULE_LAUNCHER_ITEMS: Array<{
  key: PrimaryErpModule;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  desc: string;
}> = [
  {
    key: "core",
    name: "CORE MODULES",
    href: "/erp-suite/core",
    icon: Building2,
    desc: "Auth, Master Data, HR, Finance, Central Inventory, Purchase & Sales",
  },
  {
    key: "textile",
    name: "TEXTILE UNIT",
    href: "/erp-suite/textile",
    icon: Layers,
    desc: "Yarn Store, Knitting, Dyeing, Fabric Inspection, Fabric Store & CPL",
  },
  {
    key: "garments",
    name: "GARMENTS UNIT",
    href: "/erp-suite/garments",
    icon: Scissors,
    desc: "Cutting, Sewing Line, Inline/Endline QC, Finishing, R&D & MPS",
  },
  {
    key: "print-emb",
    name: "PRINT & EMB UNIT",
    href: "/erp-suite/print-emb",
    icon: Palette,
    desc: "Print CAD, Screen/Digital Print, Embroidery Machine & QC Rejection",
  },
  {
    key: "wash",
    name: "WASH UNIT",
    href: "/erp-suite/wash",
    icon: WashingMachine,
    desc: "Wash Dashboard, Live Floor TV, M/C Load Plan, Shift & Rejection",
  },
  {
    key: "logistics",
    name: "LOGISTICS & EXPORT",
    href: "/erp-suite/logistics",
    icon: Truck,
    desc: "Finished Goods Intake, Packing Lists, LC & Container Export",
  },
  {
    key: "shared",
    name: "SHARED ENGINE",
    href: "/erp-suite/shared",
    icon: GitBranch,
    desc: "Workflow Approvals, Audit Log, Consolidated Reports & Calculators",
  },
];

const MODULE_SPECIFIC_NAV: Record<PrimaryErpModule, ModuleNavItem[]> = {
  core: [
    { name: "ORDER BOOKING", href: "/order-booking", icon: ShoppingBag, desc: "Order Booking & Master ERP", module: "core" },
    { name: "MASTER PLAN & TNA", href: "/proactive-plan?unit=all", icon: Calendar, desc: "Cross-Unit Order Flow, 30/31d TNA & Shipment Follow-Up", module: "core" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "12 Factory Reports + RowZero Studio & Live Pivots", module: "core" },
    { name: "CORE UNIT HUB", href: "/erp-suite/core", icon: Building2, desc: "Core & Shared Modules", module: "core" },
    { name: "MASTER DATA", href: "/erp-suite/core?sub=core-master-data", icon: Database, desc: "Company, Branch, Item & Supplier registry", module: "core" },
    { name: "HR MANAGEMENT", href: "/erp-suite/core?sub=core-hr", icon: Users, desc: "Employee master, BGMEA grades & compliance", module: "core" },
    { name: "ATTENDANCE & PAYROLL", href: "/erp-suite/core?sub=core-attendance", icon: Clock, desc: "Shift attendance (A/B/C), OT hours & salary sheets", module: "core" },
    { name: "ACCOUNTS & FINANCE", href: "/erp-suite/core?sub=core-finance", icon: FileText, desc: "General ledger, LC proceeds & Cost Sync", module: "core" },
    { name: "CENTRAL INVENTORY", href: "/erp-suite/core?sub=core-inventory", icon: Layers, desc: "Central store synced with units", module: "core" },
    { name: "GENERAL STORE", href: "/erp-suite/core?sub=core-general-store", icon: Wrench, desc: "Machine spares, needles, oil & maintenance store", module: "core" },
    { name: "PURCHASE & PO", href: "/erp-suite/core?sub=core-purchase", icon: ClipboardCheck, desc: "Procurement & supplier POs", module: "core" },
    { name: "BUYER CRM", href: "/erp-suite/core?sub=core-crm", icon: Handshake, desc: "Buyer accounts, inquiries, samples & claims", module: "core" },
    { name: "SALES & ORDERS", href: "/erp-suite/core?sub=core-sales", icon: Briefcase, desc: "Buyer contracts & allocations", module: "core" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/core", icon: GitBranch, desc: "Draw.io floor diagram, capacity & Buyer Budget Revenue", module: "core" },
    { name: "ERP TOOLS", href: "/erp-tools", icon: Calculator, desc: "SAM/SMV, AQL, DHU & Cost calculators", module: "core" },
  ],
  textile: [
    { name: "FABRIC PLAN & TNA", href: "/proactive-plan?unit=textile", icon: Calendar, desc: "Yarn, Knitting M/C, Dyeing Vessel & Fabric TNA", module: "textile" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "Fabric Receive, Dyeing & Subcontract Reports", module: "textile" },
    { name: "TEXTILE UNIT HUB", href: "/erp-suite/textile", icon: Layers, desc: "Textile operations & fabric handoffs", module: "textile" },
    { name: "YARN STORE", href: "/erp-suite/textile?sub=textile-yarn-store", icon: Database, desc: "Lot-wise yarn stock ledger", module: "textile" },
    { name: "KNITTING / WEAVING", href: "/erp-suite/textile?sub=textile-knitting", icon: Activity, desc: "Machine runs & greige roll logs", module: "textile" },
    { name: "DYEING FLOOR", href: "/erp-suite/textile?sub=textile-dyeing", icon: Palette, desc: "Dye batches & lab-dip approvals", module: "textile" },
    { name: "FABRIC INSPECTION", href: "/erp-suite/textile?sub=textile-inspection", icon: ClipboardCheck, desc: "4-point inspection & GSM lab", module: "textile" },
    { name: "FABRIC STORE", href: "/erp-suite/textile?sub=textile-fabric-store", icon: FolderTree, desc: "Finished fabric racks & Cutting issues", module: "textile" },
    { name: "TEXTILE FINISHING", href: "/erp-suite/textile?sub=textile-finishing", icon: SlidersHorizontal, desc: "Stenter, compacting & shrinkage", module: "textile" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/textile", icon: GitBranch, desc: "Draw.io mill capacity blueprint & Buyer Budget Revenue", module: "textile" },
    { name: "CPL FABRIC REPORT", href: "/cpl-report", icon: FileText, desc: "Fabric status & CPL calculations", module: "textile" },
  ],
  garments: [
    { name: "SHOP-FLOOR MES", href: "/mes", icon: Activity, desc: "Cut Bundles, KANBAN Input, IoT In-Line, NPT, Balancing, Skill Matrix & QC Heatmap", module: "garments" },
    { name: "FLOOR ANDON TV", href: "/mes/andon-tv", icon: Tv, desc: "Full-screen live Garments Floor Andon & Traffic Light wallboard", module: "garments" },
    { name: "SEWING PLAN & TNA", href: "/proactive-plan?unit=garments", icon: Calendar, desc: "Cutting Tables, Sewing Floor/Line Allocation & TNA", module: "garments" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "Sewing Efficiency (NPT/HP/EOD), Cutting, Input & Poly", module: "garments" },
    { name: "GARMENTS UNIT HUB", href: "/erp-suite/garments", icon: Scissors, desc: "Garments production workbench", module: "garments" },
    { name: "ACCESSORIES & TRIMS", href: "/erp-suite/garments?sub=garments-accessories", icon: Package, desc: "Zippers, buttons, labels, polybags & cartons store", module: "garments" },
    { name: "CUTTING SECTION", href: "/erp-suite/garments?sub=garments-cutting", icon: Scissors, desc: "Marker efficiency & bundle tickets", module: "garments" },
    { name: "SEWING LINE", href: "/erp-suite/garments?sub=garments-sewing", icon: Activity, desc: "Hourly sewing output & line balancing", module: "garments" },
    { name: "INLINE & ENDLINE QC", href: "/erp-suite/garments?sub=garments-qc", icon: ClipboardCheck, desc: "DHU % tracking & AQL pass handoffs", module: "garments" },
    { name: "FINISHING & PACKING", href: "/erp-suite/garments?sub=garments-finishing", icon: Layers, desc: "Ironing, carton packing & export ready", module: "garments" },
    { name: "COSTING ENGINE", href: "/erp-suite/garments?sub=garments-costing", icon: Calculator, desc: "Style FOB/CM costing synced with Finance", module: "garments" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/garments", icon: GitBranch, desc: "Draw.io floor diagram (Cut/Input/Sew/QC/IoT) & capacity", module: "garments" },
    { name: "GARMENTS R&D LOG", href: "/daily-update", icon: ClipboardCheck, desc: "Daily received & delivered quantities", module: "garments" },
    { name: "IOT TRACKING", href: "/iot-tracking", icon: Activity, desc: "Real-time production critical path tracking", module: "garments" },
  ],
  "print-emb": [
    { name: "PRINT PLAN & TNA", href: "/proactive-plan?unit=print-emb", icon: Calendar, desc: "Strike-Off, Print Carousel, Embroidery & Curing TNA", module: "print-emb" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "Print/Emb, Subcontract & Reverse Return Reports", module: "print-emb" },
    { name: "PRINT & EMB HUB", href: "/erp-suite/print-emb", icon: Palette, desc: "Print & Embroidery workbench", module: "print-emb" },
    { name: "PRINT DESIGN & CAD", href: "/erp-suite/print-emb?sub=print-cad", icon: SlidersHorizontal, desc: "Color separations & buyer strike-offs", module: "print-emb" },
    { name: "SCREEN / DIGITAL PRINT", href: "/erp-suite/print-emb?sub=print-screen-digital", icon: Layers, desc: "Carousel print runs & Wash handoffs", module: "print-emb" },
    { name: "EMBROIDERY MACHINE", href: "/erp-suite/print-emb?sub=print-embroidery", icon: Activity, desc: "Multi-head stitch counts & efficiency", module: "print-emb" },
    { name: "QC & REJECTION", href: "/erp-suite/print-emb?sub=print-qc", icon: AlertTriangle, desc: "Fastness checks & rejection rework", module: "print-emb" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/print-emb", icon: GitBranch, desc: "Draw.io print/emb capacity blueprint & Buyer Budget Revenue", module: "print-emb" },
  ],
  wash: [
    { name: "WASH PLAN & TNA", href: "/proactive-plan?unit=wash", icon: Calendar, desc: "Washing M/C Allocation, Recipe & Hydro/Dryer TNA", module: "wash" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "Wash Recv/Deliv/Bal, Rework & Production Register", module: "wash" },
    { name: "WASH UNIT HUB", href: "/erp-suite/wash", icon: WashingMachine, desc: "Wash Recipe, Batch Process, Chemical Store & QC", module: "wash" },
    { name: "WASH DASHBOARD", href: "/wash-dashboard", icon: LayoutDashboard, desc: "Live wash KPIs, charts & order overview", module: "wash" },
    { name: "WASH FLOOR LIVE TV", href: "/wash-floor-live", icon: Tv, desc: "Full-screen factory TV live floor monitor", module: "wash" },
    { name: "NEXT ERP PLAN", href: "/new-plan", icon: PlusCircle, desc: "Import & add new wash production plans", module: "wash" },
    { name: "WASH M/C LOAD PLAN", href: "/wash-mc-plan", icon: WashingMachine, desc: "Wet process washing machine load plan & recipes", module: "wash" },
    { name: "SHIFT REPORT (A/B/C)", href: "/shift-production", icon: ClipboardCheck, desc: "3-Shift machine-wise production & downtime log", module: "wash" },
    { name: "WASH REJECTION", href: "/wash-rejection", icon: AlertTriangle, desc: "Before & After wash rejection DB & size list", module: "wash" },
    { name: "WORKING MATRIX (TOD)", href: "/hm-tod", icon: FileText, desc: "Garment Wash Risk Analysis & TOD matrix", module: "wash" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/wash", icon: GitBranch, desc: "Draw.io wash plant capacity blueprint & Buyer Budget Revenue", module: "wash" },
    { name: "CLOSE ERP ORDER", href: "/close-order", icon: Lock, desc: "Archive completed wash orders", module: "wash" },
    { name: "ALL BUYER BANK", href: "/data-bank", icon: Database, desc: "Historic buyer data bank archive", module: "wash" },
  ],
  logistics: [
    { name: "EXPORT PLAN & TNA", href: "/proactive-plan?unit=logistics", icon: Calendar, desc: "Carton Packing, Final AQL & Container TNA", module: "logistics" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "Carton, Packing & Shipment Register", module: "logistics" },
    { name: "LOGISTICS & EXPORT HUB", href: "/erp-suite/logistics", icon: Truck, desc: "Commercial LC, Packing Lists & Container Export", module: "logistics" },
    { name: "COMMERCIAL & LC", href: "/erp-suite/logistics?sub=logistics-commercial-lc", icon: Landmark, desc: "Master LC, Back-to-Back (BTB) LC, UD/UP & EXP Form", module: "logistics" },
    { name: "SHIPMENT & EXPORT", href: "/erp-suite/logistics?sub=logistics-export", icon: Truck, desc: "Packing Lists, Ex-Factory, BL/AWB & FCL Containers", module: "logistics" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/logistics", icon: GitBranch, desc: "Draw.io warehouse/export capacity blueprint & Revenue", module: "logistics" },
    { name: "ERP TOOLS", href: "/erp-tools", icon: Calculator, desc: "CBM, carton & export calculators", module: "logistics" },
  ],
  shared: [
    { name: "MASTER PLAN & TNA", href: "/proactive-plan?unit=all", icon: Calendar, desc: "Cross-Unit Order Flow, 30/31d TNA & Shipment Follow-Up", module: "shared" },
    { name: "DIAGRAM & CAPACITY", href: "/diagram-studio/shared", icon: GitBranch, desc: "Draw.io multi-module planning studio & capacity", module: "shared" },
    { name: "REPORT REGISTER", href: "/report-register", icon: FileText, desc: "All-Factory 12-Report Register + RowZero Studio & Pivots", module: "shared" },
    { name: "WORKFLOW ENGINE", href: "/erp-suite/shared?sub=shared-workflow", icon: GitBranch, desc: "Cross-unit approval queue", module: "shared" },
    { name: "AUDIT & NOTIFICATION", href: "/erp-suite/shared?sub=shared-audit", icon: ClipboardCheck, desc: "Stock, Cost & Handoff audit trail", module: "shared" },
    { name: "REPORT ENGINE", href: "/erp-suite/shared?sub=shared-reports", icon: FileText, desc: "Consolidated KPI rollup & CSV export", module: "shared" },
    { name: "ERP TOOLS", href: "/erp-tools", icon: Calculator, desc: "SAM/SMV, AQL, DHU & Cost calculators", module: "shared" },
  ],
};

function detectModuleFromPath(pathname: string, search = ""): PrimaryErpModule | "overview" | null {
  if (pathname === "/proactive-plan") {
    const unit = new URLSearchParams(search).get("unit");
    if (unit === "textile" || unit === "garments" || unit === "print-emb" || unit === "wash" || unit === "logistics") {
      return unit;
    }
    return null;
  }
  if (pathname.startsWith("/erp-suite/core")) return "core";
  if (pathname.startsWith("/erp-suite/textile") || pathname === "/cpl-report") return "textile";
  if (
    pathname.startsWith("/erp-suite/garments") ||
    pathname === "/mes" ||
    pathname.startsWith("/mes/") ||
    pathname === "/daily-update" ||
    pathname === "/iot-tracking"
  ) {
    return "garments";
  }
  if (pathname.startsWith("/erp-suite/print-emb")) return "print-emb";
  if (
    pathname.startsWith("/erp-suite/wash") ||
    pathname === "/wash-dashboard" ||
    pathname === "/wash-floor-live" ||
    pathname === "/new-plan" ||
    pathname === "/wash-mc-plan" ||
    pathname === "/shift-production" ||
    pathname === "/wash-rejection" ||
    pathname === "/hm-tod" ||
    pathname === "/close-order" ||
    pathname === "/data-bank"
  ) {
    return "wash";
  }
  if (pathname.startsWith("/diagram-studio/")) {
    const seg = pathname.replace("/diagram-studio/", "").split("/")[0];
    if (seg === "core" || seg === "textile" || seg === "garments" || seg === "print-emb" || seg === "wash" || seg === "logistics" || seg === "shared") {
      return seg;
    }
  }
  if (pathname === "/diagram-studio") return "overview";
  if (pathname.startsWith("/erp-suite/logistics")) return "logistics";
  if (pathname.startsWith("/erp-suite/shared")) return "shared";
  if (
    pathname === "/" ||
    pathname === "/erp-suite" ||
    pathname === "/dynamic-routing" ||
    pathname === "/flow-architecture" ||
    pathname === "/open-erp" ||
    pathname === "/admin"
  ) {
    return "overview";
  }
  return null;
}

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    isAdmin,
    isSuperAdmin,
    isModuleAdmin,
    canManageModuleUsers,
    isWashMD,
    isWashManager,
    isOperator,
    isReporter,
    accessibleModules,
    defaultHomeRoute,
    canAccessUnit,
    canViewFinancialMetrics,
    getRoleDisplayName,
    logout,
  } = useAuth();

  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSidebarFocused] = useState(false);
  const [chatMounted, setChatMounted] = useState(false);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  // Lock outer document & synchronize shell with visualViewport so mobile Chrome's
  // dynamic URL bar / soft-keyboard transitions never clip the top header even momentarily
  useLayoutEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    html.classList.add("erp-shell-locked");
    body.classList.add("erp-shell-locked");

    const syncViewport = () => {
      if (window.scrollY !== 0 || html.scrollTop !== 0 || body.scrollTop !== 0) {
        window.scrollTo(0, 0);
        html.scrollTop = 0;
        body.scrollTop = 0;
      }
      const shell = shellRef.current;
      if (!shell) return;
      const vv = window.visualViewport;
      if (vv && vv.scale <= 1.02) {
        const top = Math.max(0, Math.round(vv.offsetTop));
        const height = Math.round(vv.height);
        if (height > 200) {
          shell.style.setProperty("--erp-vv-top", `${top}px`);
          shell.style.setProperty("--erp-vv-height", `${height}px`);
        }
      } else {
        shell.style.removeProperty("--erp-vv-top");
        shell.style.removeProperty("--erp-vv-height");
      }
    };

    syncViewport();
    const rafId = window.requestAnimationFrame(syncViewport);
    const t1 = window.setTimeout(syncViewport, 80);
    const t2 = window.setTimeout(syncViewport, 250);
    const t3 = window.setTimeout(syncViewport, 500);

    const vv = window.visualViewport;
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);
    window.addEventListener("orientationchange", syncViewport);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
      html.classList.remove("erp-shell-locked");
      body.classList.remove("erp-shell-locked");
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [location.pathname, location.search]);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("erp_theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark-mode");
      return true;
    }
    return document.documentElement.classList.contains("dark-mode");
  });

  // Track active module cleanly:
  // - Non-super-admin users are locked to their assigned module(s) and NEVER see "overview" or other modules.
  // - Super Admin can switch between "overview" (Module Selector) and any specific module.
  const [lastModule, setLastModule] = useState<PrimaryErpModule | "overview">(() =>
    isSuperAdmin ? "overview" : accessibleModules[0] || "wash"
  );

  const detectedModule = detectModuleFromPath(location.pathname, location.search);

  useEffect(() => {
    if (detectedModule) {
      if (detectedModule === "overview" && !isSuperAdmin) {
        setLastModule(accessibleModules[0] || "wash");
      } else if (detectedModule !== "overview" && !canAccessUnit(detectedModule)) {
        setLastModule(accessibleModules[0] || "wash");
      } else {
        setLastModule(detectedModule);
      }
    }
  }, [detectedModule, isSuperAdmin, accessibleModules, canAccessUnit]);

  const activeModule: PrimaryErpModule | "overview" = useMemo(() => {
    if (detectedModule) {
      if (detectedModule === "overview") {
        return isSuperAdmin ? "overview" : accessibleModules[0] || "wash";
      }
      if (canAccessUnit(detectedModule)) {
        return detectedModule;
      }
    }
    if (location.pathname === "/order-booking" && lastModule !== "overview" && lastModule !== "core") {
      if (canAccessUnit("core")) return "core";
      if (isSuperAdmin) return "overview";
    }
    if (!isSuperAdmin && lastModule === "overview") {
      return accessibleModules[0] || "wash";
    }
    return lastModule;
  }, [detectedModule, isSuperAdmin, canAccessUnit, accessibleModules, lastModule, location.pathname]);

  // All authorized nav items for the top search bar (strictly scoped to permitted modules & deduplicated by href)
  const searchableNavItems = useMemo(() => {
    const byHref = new Map<string, ModuleNavItem>();
    const addItem = (item: ModuleNavItem) => {
      if (!byHref.has(item.href)) {
        byHref.set(item.href, item);
      }
    };
    for (const mod of accessibleModules) {
      for (const item of MODULE_SPECIFIC_NAV[mod] || []) {
        addItem(item);
      }
    }
    if (canManageModuleUsers) {
      addItem({
        name: isSuperAdmin ? "ALL MODULE USERS" : "MODULE USERS",
        href: "/module-users",
        icon: Users,
        desc: "Create & manage Operator, Reporter & Viewer IDs",
        module: "overview",
      });
    }
    if (isSuperAdmin) {
      const superItems: ModuleNavItem[] = [
        { name: "ORDER BOOKING", href: "/order-booking", icon: ShoppingBag, desc: "Order Booking & Master ERP", module: "overview" },
        { name: "DIAGRAM & CAPACITY STUDIO", href: "/diagram-studio", icon: GitBranch, desc: "Draw.io planning diagrams, capacity & Buyer Budget Revenue", module: "overview" },
        { name: "ERP SYSTEM - FLOW", href: "/erp-suite", icon: FolderTree, desc: "ERP Flow Overview", module: "overview" },
        { name: "ERP FLOW CHART", href: "/flow-architecture", icon: GitBranch, desc: "Flow & Sequence Diagrams", module: "overview" },
        { name: "ROUTING STUDIO", href: "/dynamic-routing", icon: Workflow, desc: "Dynamic Routing Studio", module: "overview" },
        { name: "REPORT REGISTER & ROWZERO", href: "/report-register?view=rowzero", icon: FileText, desc: "Report Register + RowZero Analytics & Pivots", module: "overview" },
        { name: "ADMIN & DB", href: "/admin", icon: ShieldCheck, desc: "Users, Roles, Database & Sia 50GB Free Backup", module: "overview" },
        { name: "ERP HUB", href: "/open-erp", icon: Globe, desc: "External ERP Bridge", module: "overview" },
      ];
      for (const item of superItems) {
        addItem(item);
      }
    }
    return Array.from(byHref.values());
  }, [accessibleModules, canManageModuleUsers, isSuperAdmin]);

  const filteredSearchItems = useMemo(
    () =>
      searchableNavItems.filter(
        (item) =>
          item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.desc.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [searchableNavItems, searchQuery]
  );

  // Active module's sidebar items ONLY (zero cross-module clutter!)
  const activeModuleItems = useMemo(() => {
    if (activeModule === "overview") return [];
    return MODULE_SPECIFIC_NAV[activeModule] || [];
  }, [activeModule]);

  // Parcel-style idle route prefetching for instant module switching
  useEffect(() => {
    const routesToWarm =
      activeModule === "overview"
        ? ["/erp-suite", "/dynamic-routing", "/module-users"]
        : activeModuleItems.map((i) => i.href);
    scheduleIdleRoutePrefetch(routesToWarm);
  }, [activeModule, activeModuleItems]);

  const closeSidebarOnMobile = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  const handleModuleSwitch = (nextValue: string) => {
    if (nextValue === "overview" && isSuperAdmin) {
      setLastModule("overview");
      navigate("/erp-suite");
      closeSidebarOnMobile();
      return;
    }
    const mod = nextValue as PrimaryErpModule;
    if (!canAccessUnit(mod)) {
      toast.error("Access restricted to your assigned module.");
      return;
    }
    setLastModule(mod);
    const targetDef = PRIMARY_ERP_MODULES.find((m) => m.key === mod);
    navigate(targetDef ? targetDef.defaultRoute : `/erp-suite/${mod}`);
    closeSidebarOnMobile();
  };

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const newMode = !prev;
      if (newMode) {
        document.documentElement.classList.add("dark-mode");
        localStorage.setItem("erp_theme", "dark");
      } else {
        document.documentElement.classList.remove("dark-mode");
        localStorage.setItem("erp_theme", "light");
      }
      return newMode;
    });
  };

  const currentTime = useRealTimeClock();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch {
      toast.error("Logout failed");
    }
  };

  const getPageTitle = () => {
    switch (location.pathname) {
      case "/": return "ERP System";
      case "/wash-dashboard": return "Wash Dashboard";
      case "/wash-floor-live": return "Wash Floor Live";
      case "/new-plan": return "NEXT ERP Plan";
      case "/cpl-report": return "CPL Report";
      case "/daily-update": return "Daily Log";
      case "/wash-mc-plan": return "Wash M/C Plan";
      case "/shift-production": return "Shift Report";
      case "/wash-rejection": return "Wash Rejection";
      case "/hm-tod": return "Working Matrix";
      case "/proactive-plan": return "Planning & TNA";
      case "/report-register": return location.search.includes("view=rowzero") ? "Report Register · RowZero" : "Report Register";
      case "/iot-tracking": return "IoT Tracking";
      case "/mes": return "Shop-Floor MES";
      case "/mes/cut": return "MES · Cut & Bundles";
      case "/mes/input": return "MES · KANBAN Input";
      case "/mes/inline": return "MES · In-Line IoT & NPT";
      case "/mes/balancing": return "MES · Line Balancing";
      case "/mes/skills": return "MES · Skill Matrix";
      case "/mes/endline": return "MES · End-Line QC";
      case "/mes/maintenance": return "MES · Maintenance & Andon";
      case "/mes/finishing": return "MES · Finishing";
      case "/mes/andon-tv": return "Floor Andon TV";
      case "/erp-tools": return "ERP Tools";
      case "/order-booking": return "Order Booking";
      case "/erp-suite": return "ERP System";
      case "/erp-suite/core": return "Core Modules";
      case "/erp-suite/textile": return "Textile Unit";
      case "/erp-suite/garments": return "Garments Unit";
      case "/erp-suite/print-emb": return "Print & Emb";
      case "/erp-suite/wash": return "Wash Unit";
      case "/erp-suite/logistics": return "Logistics";
      case "/erp-suite/shared": return "Shared Engine";
      case "/diagram-studio": return "Diagram & Capacity Studio";
      case "/diagram-studio/core": return "Core · Diagram & Capacity";
      case "/diagram-studio/textile": return "Textile · Diagram & Capacity";
      case "/diagram-studio/garments": return "Garments · Diagram & Capacity";
      case "/diagram-studio/print-emb": return "Print & Emb · Diagram & Capacity";
      case "/diagram-studio/wash": return "Wash · Diagram & Capacity";
      case "/diagram-studio/logistics": return "Logistics · Diagram & Capacity";
      case "/diagram-studio/shared": return "Shared · Diagram & Capacity";
      case "/module-users": return "Users";
      case "/dynamic-routing": return "Routing Studio";
      case "/flow-architecture": return "ERP Flow";
      case "/open-erp": return "ERP Hub";
      case "/close-order": return "Close Orders";
      case "/data-bank": return "Data Bank";
      case "/admin": return "Admin";
      default: return "ERP System";
    }
  };

  const isNavItemActive = (href: string) => {
    const [path, query] = href.split("?");
    if (query) {
      return location.pathname === path && location.search === `?${query}`;
    }
    return location.pathname === path && !location.search;
  };

  const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);
  const canSwitchModules = isSuperAdmin || accessibleModules.length > 1;

  return (
    <div
      ref={shellRef}
      className="erp-app-shell flex max-w-full bg-slate-50 text-slate-800 font-sans overflow-hidden overscroll-none"
    >
      {/* Mobile Drawer Backdrop */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="absolute inset-0 bg-slate-950/50 z-40 md:hidden touch-none overscroll-none"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation — Context-Aware Module-Isolated */}
      <aside
        className={cn(
          "bg-slate-900 flex flex-col shadow-2xl shrink-0 overflow-hidden transition-all duration-300 ease-in-out z-50 absolute inset-y-0 left-0 md:static md:h-full",
          isSidebarOpen ? "w-64 translate-x-0" : "w-0 -translate-x-full md:translate-x-0"
        )}
      >
        <div className="erp-sidebar-brand px-4 md:p-5 shrink-0 flex items-center justify-between overflow-hidden border-b border-slate-800/60">
          <Link
            to={defaultHomeRoute}
            onClick={closeSidebarOnMobile}
            className="flex items-center gap-3 group min-w-0"
            title="ERP SYSTEM — All-in-One Industrial Suite"
          >
            <ErpLogo size="md" className="shrink-0 transition-transform duration-200 group-hover:scale-105" />
            <div className="flex flex-col min-w-0">
              <h1 className="text-white font-extrabold text-[15px] tracking-[0.12em] leading-none group-hover:text-sky-100 transition-colors truncate">
                ERP <span className="text-sky-400">SYSTEM</span>
              </h1>
              <span className="text-slate-400 font-semibold text-[9.5px] tracking-[0.2em] uppercase leading-none mt-1.5 truncate">
                INDUSTRIAL SUITE
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="md:hidden text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 shrink-0"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Active Module Selector (Locked for single-module users; full selector for Super Admin) */}
        <div className="px-4 py-2.5 md:py-3 shrink-0 border-b border-slate-800/60">
          <label
            htmlFor="erp-module-selector"
            className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
          >
            {canSwitchModules ? "Active ERP Module" : "Assigned ERP Module"}
          </label>
          {canSwitchModules ? (
            <select
              id="erp-module-selector"
              value={activeModule}
              onChange={(e) => handleModuleSwitch(e.target.value)}
              className="w-full bg-slate-800/90 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-2.5 py-2 focus:outline-none focus:border-sky-400 cursor-pointer"
            >
              {isSuperAdmin && (
                <option value="overview">All Modules (Super Admin)</option>
              )}
              {PRIMARY_ERP_MODULES.filter((m) => canAccessUnit(m.key)).map((mod) => (
                <option key={mod.key} value={mod.key}>
                  {mod.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="w-full bg-slate-800/80 border border-slate-700/80 rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-bold text-white truncate">
                {getModuleLabel(activeModule === "overview" ? accessibleModules[0] || "wash" : activeModule)}
              </span>
              <Lock size={12} className="text-slate-400 shrink-0" />
            </div>
          )}
        </div>

        {/* Dynamic Module-Only Navigation */}
        <nav className="flex-1 min-h-0 px-3.5 py-2.5 space-y-1 overflow-y-auto overscroll-contain">
          {activeModule === "overview" && isSuperAdmin ? (
            <>
              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Select Module Workspace
              </div>
              <Link
                to="/order-booking"
                onClick={closeSidebarOnMobile}
                onMouseEnter={() => prefetchRoute("/order-booking")}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                  location.pathname === "/order-booking"
                    ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                    : "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-600 hover:text-white font-bold"
                )}
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span className="text-xs tracking-wide">ORDER BOOKING</span>
              </Link>

              <Link
                to="/report-register"
                onClick={closeSidebarOnMobile}
                onMouseEnter={() => prefetchRoute("/report-register")}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                  location.pathname === "/report-register"
                    ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                    : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                )}
              >
                <FileText className="h-4 w-4 shrink-0" />
                <span className="text-xs tracking-wide">REPORT REGISTER</span>
              </Link>

              <Link
                to="/erp-suite"
                onClick={closeSidebarOnMobile}
                onMouseEnter={() => prefetchRoute("/erp-suite")}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                  location.pathname === "/erp-suite"
                    ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                    : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                )}
              >
                <FolderTree className="h-4 w-4 shrink-0" />
                <span className="text-xs tracking-wide">ERP ARCHITECTURE</span>
              </Link>

              <Link
                to="/diagram-studio"
                onClick={closeSidebarOnMobile}
                onMouseEnter={() => prefetchRoute("/diagram-studio")}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                  location.pathname.startsWith("/diagram-studio")
                    ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                    : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                )}
              >
                <GitBranch className="h-4 w-4 shrink-0" />
                <span className="text-xs tracking-wide">DIAGRAM & CAPACITY</span>
              </Link>

              {MODULE_LAUNCHER_ITEMS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleModuleSwitch(item.key)}
                  onMouseEnter={() => prefetchRoute(item.href)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-all whitespace-nowrap border border-transparent text-slate-300/90 hover:bg-slate-800/90 hover:border-slate-700/70 hover:text-white font-semibold cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <item.icon className="h-4 w-4 text-slate-400 shrink-0" />
                    <span className="text-xs tracking-wide truncate">{item.name}</span>
                  </span>
                  <ChevronRight size={14} className="text-slate-500 shrink-0" />
                </button>
              ))}

              <div className="px-2 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-400/80">
                Super Admin Control
              </div>
              {[
                { name: "ERP FLOW", href: "/flow-architecture", icon: GitBranch },
                { name: "ROUTING STUDIO", href: "/dynamic-routing", icon: Workflow },
                { name: "USERS", href: "/module-users", icon: Users },
                { name: "ADMIN", href: "/admin", icon: ShieldCheck },
                { name: "ERP HUB", href: "/open-erp", icon: Globe },
              ].map((item) => {
                const isActive = isNavItemActive(item.href);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={closeSidebarOnMobile}
                    onMouseEnter={() => prefetchRoute(item.href)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                      isActive
                        ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                    )}
                  >
                    <item.icon className={cn("h-4 w-4 shrink-0", isActive ? "text-white" : "text-slate-400")} />
                    <span className="text-xs tracking-wide truncate">{item.name}</span>
                  </Link>
                );
              })}
            </>
          ) : (
            <>
              {/* Back to All Modules button — Super Admin Only */}
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => handleModuleSwitch("overview")}
                  className="w-full mb-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/70 text-xs font-bold transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>All ERP Modules</span>
                </button>
              )}

              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-sky-400">
                {getModuleLabel(activeModule === "overview" ? accessibleModules[0] || "wash" : activeModule)} Menu
              </div>

              {activeModuleItems.map((item) => {
                const active = isNavItemActive(item.href);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={closeSidebarOnMobile}
                    onMouseEnter={() => prefetchRoute(item.href.split("?")[0])}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                      active
                        ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:border-slate-700/70 hover:text-white font-semibold"
                    )}
                  >
                    <item.icon
                      className={cn("h-4 w-4 shrink-0", active ? "text-white" : "text-slate-400")}
                      aria-hidden="true"
                    />
                    <span className="text-xs tracking-wide truncate">{item.name}</span>
                  </Link>
                );
              })}

              {/* Module User Governance (Module Admin + Super Admin) */}
              {canManageModuleUsers && (
                <>
                  <div className="px-2 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Access &amp; Roles
                  </div>
                  <Link
                    to="/module-users"
                    onClick={closeSidebarOnMobile}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                      location.pathname === "/module-users"
                        ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                    )}
                  >
                    <Users className={cn("h-4 w-4 shrink-0", location.pathname === "/module-users" ? "text-white" : "text-indigo-400")} />
                    <span className="text-xs tracking-wide truncate">
                      {isSuperAdmin ? "ALL MODULE USERS" : "MODULE USERS"}
                    </span>
                  </Link>
                </>
              )}

              {/* Super Admin quick governance shortcuts */}
              {isSuperAdmin && (
                <>
                  <div className="px-2 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-400/80">
                    Super Admin
                  </div>
                  <Link
                    to="/flow-architecture"
                    onClick={closeSidebarOnMobile}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                      location.pathname === "/flow-architecture"
                        ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                    )}
                  >
                    <GitBranch className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="text-xs tracking-wide">ERP FLOW</span>
                  </Link>
                  <Link
                    to="/dynamic-routing"
                    onClick={closeSidebarOnMobile}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                      location.pathname === "/dynamic-routing"
                        ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                    )}
                  >
                    <Workflow className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="text-xs tracking-wide">ROUTING STUDIO</span>
                  </Link>
                  <Link
                    to="/admin"
                    onClick={closeSidebarOnMobile}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-xl transition-all whitespace-nowrap border",
                      location.pathname === "/admin"
                        ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:text-white font-semibold"
                    )}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="text-xs tracking-wide">ADMIN</span>
                  </Link>
                </>
              )}
            </>
          )}
        </nav>

        {/* User Profile & Logout — Pinned inside dynamic viewport height with mobile safe-area inset */}
        <div className="erp-sidebar-footer shrink-0 px-3.5 pt-3 border-t border-slate-800 bg-slate-900/95">
          <div className="flex items-center gap-2.5 px-1.5 mb-2.5">
            <div
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center text-slate-300 shrink-0",
                isSuperAdmin
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                  : isModuleAdmin
                    ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40"
                    : "bg-slate-700"
              )}
            >
              <UserIcon size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate uppercase leading-tight">{user?.username}</p>
              <div className="flex items-center gap-1 mt-0.5 min-w-0">
                <ShieldCheck
                  size={12}
                  className={cn(
                    "shrink-0",
                    isSuperAdmin
                      ? "text-amber-400"
                      : isModuleAdmin
                        ? "text-indigo-400"
                        : isWashMD
                          ? "text-emerald-400"
                          : isWashManager
                            ? "text-teal-400"
                            : isReporter
                              ? "text-teal-300"
                              : isOperator
                                ? "text-purple-400"
                                : isAdmin
                                  ? "text-red-400"
                                  : "text-blue-400"
                  )}
                />
                <div className="flex flex-col min-w-0">
                  <p
                    className={cn(
                      "text-[10px] uppercase font-bold tracking-wider truncate",
                      isSuperAdmin
                        ? "text-amber-400 font-black"
                        : isModuleAdmin
                          ? "text-indigo-300 font-black"
                          : isWashMD
                            ? "text-emerald-400 font-black"
                            : isWashManager
                              ? "text-teal-400 font-black"
                              : isReporter
                                ? "text-teal-300"
                                : isOperator
                                  ? "text-purple-400"
                                  : isAdmin
                                    ? "text-red-400"
                                    : "text-slate-400"
                    )}
                  >
                    {getRoleDisplayName()}
                  </p>
                  {canViewFinancialMetrics && (
                    <span className="text-[9px] font-bold uppercase tracking-wide text-emerald-400 truncate leading-tight">
                      Financial Clearance
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-600/20 hover:bg-rose-600 text-rose-100 hover:text-white border border-rose-500/45 hover:border-rose-400 transition-all cursor-pointer group shadow-sm"
          >
            <LogOut
              size={16}
              className="group-hover:translate-x-0.5 transition-transform text-rose-300 group-hover:text-white shrink-0"
            />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden w-full relative z-10">
        <header className="erp-top-header bg-white border-b border-slate-200 px-3 sm:px-4 md:px-6 flex items-center justify-between shrink-0 gap-2 md:gap-4 shadow-sm w-full min-w-0 relative z-20">
          <div className="flex items-center gap-2.5 md:gap-3.5 font-sans focus-within:ring-0 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              className="h-9 w-9 -ml-1 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
              aria-label="Toggle sidebar"
            >
              <Menu size={22} />
            </button>

            <h2 className="text-sm sm:text-base md:text-lg font-bold text-slate-800 uppercase tracking-wide leading-none truncate md:border-l md:border-slate-200 md:pl-3.5 min-w-0">
              {getPageTitle()}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] md:text-xs font-medium bg-emerald-500/15 border border-blue-200 text-blue-600 whitespace-nowrap shrink-0 hidden xl:inline-block">
              Auto Sync
            </span>
          </div>

          {/* Module-Scoped Search Bar (Desktop Only) */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <div className="relative flex items-center">
              <Search size={16} className="absolute left-3 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSidebarFocused(true)}
                onBlur={() => setTimeout(() => setIsSidebarFocused(false), 200)}
                placeholder="Search authorized module tools..."
                className="w-full pl-9 pr-4 py-1.5 bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs text-slate-700 rounded-lg border border-slate-200 focus:border-blue-500 focus:outline-none transition-all placeholder:text-slate-400 font-medium shadow-inner"
              />
            </div>

            {isSearchFocused && searchQuery.trim() !== "" && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden divide-y divide-slate-100">
                <div className="p-2 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Authorized Module Routes
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {filteredSearchItems.length > 0 ? (
                    filteredSearchItems.map((item) => (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => prefetchRoute(item.href.split("?")[0])}
                        onClick={() => setSearchQuery("")}
                        className="flex items-center gap-3 px-3 py-2 hover:bg-slate-100 transition-colors group"
                      >
                        <item.icon size={16} className="text-slate-400 group-hover:text-blue-600 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-slate-700 group-hover:text-blue-600 truncate transition-colors">
                            {item.name}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate">{item.desc}</span>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="p-3 text-center text-xs text-slate-400">No matching modules found</div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-colors focus:outline-none cursor-pointer"
              aria-label="Toggle Super AMOLED Night Mode"
              title={isDarkMode ? "Switch to Colorful Light Mode" : "Switch to Super AMOLED Pure Black Night Mode"}
            >
              {isDarkMode ? <Sun size={19} className="text-amber-400" /> : <Moon size={19} />}
            </button>
            <div className="flex flex-col items-end hidden sm:flex">
              <p className="text-xs text-slate-400">Real Time</p>
              <p className="text-sm font-mono font-medium text-blue-600 text-right tabular-nums">
                {formatDhakaTime(currentTime)}
              </p>
            </div>
          </div>
        </header>

        {/* Content Container — Full-Width Fluid Canvas across all Zoom-In / Zoom-Out Levels */}
        <div
          ref={contentScrollRef}
          className="erp-fluid-canvas flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3 sm:px-4 sm:py-4 md:px-6 md:py-5 w-full min-w-0"
        >
          <Outlet />
        </div>

        {/* Minimal Footer */}
        <footer className="erp-bottom-footer min-h-9 pt-1.5 bg-slate-50 px-4 md:px-6 flex items-center justify-between text-[11px] text-slate-500 shrink-0 border-t border-slate-200">
          <span className="text-emerald-600 font-semibold">Cloud Sync Active</span>
          <span className="text-slate-400 font-mono text-[10px]">ERP SYSTEM</span>
        </footer>

        {/* On-Demand Lazy-Loaded ERP Support Widget (Cleanly positioned without any overlapping FAB) */}
        {chatMounted ? (
          <Suspense fallback={null}>
            <ErpAiChatWidget />
          </Suspense>
        ) : (
          <button
            type="button"
            onClick={() => setChatMounted(true)}
            className="absolute bottom-12 right-5 z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold shadow-lg border border-slate-700 transition-colors cursor-pointer"
            title="Open ERP Live DB Support & Formula Engine"
          >
            <Headphones size={16} />
            <span className="hidden sm:inline">ERP Support</span>
          </button>
        )}
      </main>
    </div>
  );
}
