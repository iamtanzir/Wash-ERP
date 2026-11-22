import React, { lazy, Suspense, useState } from "react";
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
  Sparkles,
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
} from "lucide-react";
import { cn } from "../lib/utils";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { useRealTimeClock, formatDhakaTime } from "../hooks/useRealTime";
import { prefetchRoute } from "../lib/routePrefetch";
import type { ErpUnitScope } from "../lib/rbac";

const ErpAiChatWidget = lazy(() => import("./ErpAiChatWidget"));

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  desc: string;
  section: "suite" | "operations";
  superAdminOnly?: boolean;
  unitScope?: ErpUnitScope;
}

const navItems: NavItem[] = [
  // All-in-One Industrial ERP Architecture (/erp-root)
  { name: "ERP ARCHITECTURE", href: "/erp-suite", icon: FolderTree, desc: "All-in-One Industrial ERP Flow & /erp-root map", section: "suite" },
  { name: "CORE MODULES", href: "/erp-suite/core", icon: Building2, desc: "Auth, Master Data, HR, Finance, Central Inventory, Purchase & Sales", section: "suite", unitScope: "core" },
  { name: "TEXTILE UNIT", href: "/erp-suite/textile", icon: Layers, desc: "Yarn Store, Knitting, Dyeing, Fabric Inspection & Fabric Store", section: "suite", unitScope: "textile" },
  { name: "GARMENTS UNIT", href: "/erp-suite/garments", icon: Scissors, desc: "Cutting, Sewing Line, Inline/Endline QC, Finishing & Costing", section: "suite", unitScope: "garments" },
  { name: "PRINT & EMB UNIT", href: "/erp-suite/print-emb", icon: Palette, desc: "Print CAD, Screen/Digital Print, Embroidery & QC Rejection", section: "suite", unitScope: "print-emb" },
  { name: "WASH UNIT HUB", href: "/erp-suite/wash", icon: WashingMachine, desc: "Wash Recipe, Wash Batch Process, Chemical Store & Wash QC", section: "suite", unitScope: "wash" },
  { name: "LOGISTICS & EXPORT", href: "/erp-suite/logistics", icon: Truck, desc: "Finished Goods Intake, Packing Lists, LC & Container Export", section: "suite", unitScope: "logistics" },
  { name: "SHARED ENGINE", href: "/erp-suite/shared", icon: GitBranch, desc: "Workflow Approvals, Audit Log & Consolidated Report Engine", section: "suite", unitScope: "shared" },
  { name: "DYNAMIC ROUTING", href: "/dynamic-routing", icon: Workflow, desc: "Super Admin DrawDB Diagram & 13-Case Dynamic Routing Engine", section: "suite", superAdminOnly: true },

  // Live Production Floor & ERP Operations
  { name: "ERP DASHBOARD", href: "/", icon: LayoutDashboard, desc: "Overview, charts and live metrics", section: "operations" },
  { name: "WASH FLOOR LIVE", href: "/wash-floor-live", icon: Tv, desc: "Full-screen factory TV live floor & target monitor", section: "operations", unitScope: "wash" },
  { name: "NEXT ERP PLAN", href: "/new-plan", icon: PlusCircle, desc: "Import and add new ERP plans", section: "operations", unitScope: "operations" },
  { name: "GARMENTS R&D LOG", href: "/daily-update", icon: ClipboardCheck, desc: "Log daily received and delivered quantities", section: "operations", unitScope: "garments" },
  { name: "WASH M/C LOAD PLAN", href: "/wash-mc-plan", icon: WashingMachine, desc: "Wet process garments washing machine load plan & recipes", section: "operations", unitScope: "wash" },
  { name: "SHIFT REPORT (A/B/C)", href: "/shift-production", icon: ClipboardCheck, desc: "3-Shift (A, B, C) machine-wise washing production report & downtime log", section: "operations", unitScope: "wash" },
  { name: "WASH REJECTION", href: "/wash-rejection", icon: AlertTriangle, desc: "All buyers Before & After wash rejection size list, % DB, and ERP Recv master", section: "operations", unitScope: "wash" },
  { name: "CPL FABRIC REPORT", href: "/cpl-report", icon: FileText, desc: "Fabrics status and CPL calculations", section: "operations", unitScope: "textile" },
  { name: "WORKING MATRIX (TOD)", href: "/hm-tod", icon: ClipboardCheck, desc: "Garment Wash Risk Analysis & TOD working matrix", section: "operations", unitScope: "operations" },
  { name: "PROACTIVE PLAN", href: "/proactive-plan", icon: Sparkles, desc: "Apparel Master Production Planning Solution (MPS & T&A)", section: "operations", unitScope: "operations" },
  { name: "IOT TRACKING", href: "/iot-tracking", icon: Activity, desc: "IoT-driven real-time production & critical path tracking", section: "operations", unitScope: "operations" },
  { name: "ERP TOOLS", href: "/erp-tools", icon: Calculator, desc: "SAM/SMV, AQL, DHU, Marker, Fabric, Cost Sheet, ROI & RMG Guides", section: "operations" },
  { name: "ERP HUB", href: "/open-erp", icon: Globe, desc: "Odoo, ERPNext, Dolibarr hands-on lab & Oracle APEX Bridge", section: "operations", superAdminOnly: true },
  { name: "CLOSE ERP ORDER", href: "/close-order", icon: Lock, desc: "Archive completed ERP orders", section: "operations", unitScope: "operations" },
  { name: "ALL BUYER BANK", href: "/data-bank", icon: Database, desc: "Historic buyer data bank archive", section: "operations", unitScope: "operations" },
  {
    name: "HOST & CLOUD ADMIN",
    href: "/admin",
    icon: ShieldCheck,
    desc: "Local PC, Raspberry Pi hosting, Users/Roles & Cloud DB",
    section: "operations",
    superAdminOnly: true,
  },
];

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    isAdmin,
    isSuperAdmin,
    isWashMD,
    isWashManager,
    canAccessUnit,
    canViewFinancialMetrics,
    getRoleDisplayName,
    logout,
  } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSidebarFocused] = useState(false);
  const [chatMounted, setChatMounted] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return document.documentElement.classList.contains("dark-mode");
  });

  // Role & Module-Unit filtered navigation
  const visibleNavItems = navItems.filter((item) => {
    if (item.superAdminOnly && !isSuperAdmin) {
      return false;
    }
    if (item.unitScope && !canAccessUnit(item.unitScope)) {
      return false;
    }
    return true;
  });

  const filteredNavItems = visibleNavItems.filter(
    (item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const newMode = !prev;
      if (newMode) {
        document.documentElement.classList.add("dark-mode");
      } else {
        document.documentElement.classList.remove("dark-mode");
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
      case "/": return "Dashboard";
      case "/wash-floor-live": return "Wash Floor Live";
      case "/new-plan": return "NEXT ERP Plan";
      case "/cpl-report": return "CPL Report (Fabrics)";
      case "/daily-update": return "Daily Update";
      case "/wash-mc-plan": return "Garments Wash M/C Load Plan (Wet Process)";
      case "/shift-production": return "Daily Production Report — 3 Shift (A, B, C)";
      case "/wash-rejection": return "All Buyers Wash Rejection Report";
      case "/hm-tod": return "Working Matrix & Risk Analysis";
      case "/proactive-plan": return "ProactivePlan (MPS & T&A)";
      case "/iot-tracking": return "OpenRemote IoT Smart Tracking";
      case "/erp-tools": return "ERP Tools & Garment Engineering Suite";
      case "/erp-suite": return "Industrial ERP Architecture";
      case "/erp-suite/core": return "Core / Shared Modules";
      case "/erp-suite/textile": return "Textile Unit";
      case "/erp-suite/garments": return "Garments Unit";
      case "/erp-suite/print-emb": return "Print & Emb Unit";
      case "/erp-suite/wash": return "Wash Unit Hub";
      case "/erp-suite/logistics": return "Logistics & Export";
      case "/erp-suite/shared": return "Shared Engine (Workflow & Audit)";
      case "/dynamic-routing": return "Dynamic Routing Engine (Super Admin)";
      case "/open-erp": return "ERP HUB (ODOO · ERPNEXT · DOLIBARR · APEX)";
      case "/close-order": return "Close ERP Orders";
      case "/data-bank": return "All Buyer Data";
      case "/admin": return "Host, Users & Cloud Database Admin";
      default: return "ERP SYSTEM";
    }
  };

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      {/* Sidebar Navigation */}
      <aside
        className={cn(
          "bg-slate-900 flex flex-col shadow-2xl shrink-0 h-screen overflow-hidden transition-all duration-300 ease-in-out z-50",
          isSidebarOpen ? "w-64" : "w-0 md:w-0"
        )}
      >
        <div className="p-5 flex items-center justify-between overflow-hidden border-b border-slate-800/60">
          <Link to="/" className="flex items-center gap-3 group" title="ERP SYSTEM — All-in-One Industrial Suite">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center shrink-0 transition-colors group-hover:bg-blue-500">
              <WashingMachine size={22} className="text-white" strokeWidth={2.2} />
            </div>
            <div className="flex flex-col">
              <h1 className="text-white font-black text-base tracking-wide leading-none group-hover:text-blue-100 transition-colors">
                ERP SYSTEM
              </h1>
              <span className="text-[#4da2ff] font-bold text-[10px] tracking-[0.18em] leading-none mt-1">
                INDUSTRIAL SUITE
              </span>
            </div>
          </Link>
          <button
            className="md:hidden text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        {/* Quick Business Unit Selector (User Role & Unit Select) */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-800/60">
          <label
            htmlFor="erp-unit-switcher"
            className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
          >
            Business Unit Select
          </label>
          <select
            id="erp-unit-switcher"
            value={
              location.pathname.startsWith("/erp-suite") || location.pathname === "/dynamic-routing"
                ? location.pathname
                : "/"
            }
            onChange={(e) => navigate(e.target.value)}
            className="w-full bg-slate-800/90 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#4da2ff] cursor-pointer"
          >
            <option value="/">ERP Dashboard (All Live)</option>
            <option value="/erp-suite">All-in-One Architecture Map</option>
            {canAccessUnit("core") && <option value="/erp-suite/core">Core / Shared Modules</option>}
            {canAccessUnit("textile") && <option value="/erp-suite/textile">Textile Unit</option>}
            {canAccessUnit("garments") && <option value="/erp-suite/garments">Garments Unit</option>}
            {canAccessUnit("print-emb") && <option value="/erp-suite/print-emb">Print &amp; Emb Unit</option>}
            {canAccessUnit("wash") && <option value="/erp-suite/wash">Wash Unit</option>}
            {canAccessUnit("logistics") && <option value="/erp-suite/logistics">Logistics &amp; Export</option>}
            {canAccessUnit("shared") && <option value="/erp-suite/shared">Shared Workflow &amp; Audit</option>}
            {isSuperAdmin && (
              <option value="/dynamic-routing">Dynamic Routing Studio (Super Admin)</option>
            )}
          </select>
        </div>

        <nav className="flex-1 px-4 py-3 space-y-1 overflow-y-auto min-w-max">
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            All-in-One Units
          </div>
          {visibleNavItems
            .filter((i) => i.section === "suite")
            .map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onMouseEnter={() => prefetchRoute(item.href)}
                  onFocus={() => prefetchRoute(item.href)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-200 whitespace-nowrap cursor-pointer border",
                    isActive
                      ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                      : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:border-slate-700/70 hover:text-white font-semibold"
                  )}
                >
                  <item.icon
                    className={cn("flex-shrink-0 h-4 w-4", isActive ? "text-white" : "text-slate-400")}
                    aria-hidden="true"
                  />
                  <span className="text-xs tracking-wide truncate">{item.name}</span>
                </Link>
              );
            })}

          <div className="px-2 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Floor &amp; Operations
          </div>
          {visibleNavItems
            .filter((i) => i.section === "operations")
            .map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onMouseEnter={() => prefetchRoute(item.href)}
                  onFocus={() => prefetchRoute(item.href)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-200 whitespace-nowrap cursor-pointer border",
                    isActive
                      ? "bg-blue-600 border-blue-400/60 text-white font-bold"
                      : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:border-slate-700/70 hover:text-white font-semibold"
                  )}
                >
                  <item.icon
                    className={cn("flex-shrink-0 h-4 w-4", isActive ? "text-white" : "text-slate-400")}
                    aria-hidden="true"
                  />
                  <span className="text-xs tracking-wide truncate">{item.name}</span>
                </Link>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-900/50 min-w-max">
          <div className="flex items-center gap-3 px-2 mb-4">
            <div
              className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center text-slate-300",
                isSuperAdmin
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                  : "bg-slate-700"
              )}
            >
              <UserIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate uppercase">{user?.username}</p>
              <div className="flex items-center gap-1">
                <ShieldCheck
                  size={12}
                  className={cn(
                    isSuperAdmin
                      ? "text-amber-400"
                      : isWashMD
                        ? "text-emerald-400"
                        : isWashManager
                          ? "text-teal-400"
                          : isAdmin
                            ? "text-red-400"
                            : "text-blue-400"
                  )}
                />
                <div className="flex flex-col">
                  <p
                    className={cn(
                      "text-[10px] uppercase font-bold tracking-wider truncate max-w-[165px]",
                      isSuperAdmin
                        ? "text-amber-400 font-black"
                        : isWashMD
                          ? "text-emerald-400 font-black"
                          : isWashManager
                            ? "text-teal-400 font-black"
                            : user?.role === "operator"
                              ? "text-purple-400"
                              : isAdmin
                                ? "text-red-400"
                                : "text-slate-400"
                    )}
                  >
                    {getRoleDisplayName()}
                  </p>
                  {canViewFinancialMetrics && (
                    <span className="text-[9px] font-bold uppercase tracking-wide text-emerald-400 flex items-center gap-1 mt-0.5 truncate max-w-[165px]">
                      <span className="truncate">Financial Clearance</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold bg-rose-500/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/35 hover:border-rose-400 transition-all cursor-pointer group shadow-sm"
          >
            <LogOut
              size={18}
              className="group-hover:translate-x-1 transition-transform text-rose-300 group-hover:text-white"
            />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Sidebar Overlay (Mobile Only) */}
      {!isSidebarOpen && (
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="fixed bottom-6 right-6 md:hidden z-50 w-14 h-14 bg-blue-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
        >
          <Menu size={28} />
        </button>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden w-full relative z-10">
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between shrink-0 gap-4 shadow-sm">
          <div className="flex items-center gap-3 md:gap-4 font-sans focus-within:ring-0 shrink-0">
            <button
              onClick={toggleSidebar}
              className="p-2 -ml-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-md transition-colors"
              aria-label="Toggle sidebar"
            >
              <Menu size={24} />
            </button>

            <h2 className="text-base md:text-lg font-bold text-slate-800 uppercase tracking-wide truncate md:border-l md:border-slate-200 md:pl-4">
              {getPageTitle()}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] md:text-xs font-medium bg-emerald-500/15 border border-blue-200 text-blue-600 whitespace-nowrap hidden lg:inline-block">
              Auto Sync
            </span>
          </div>

          {/* Desk Awesome Search Bar (Desktop Only) */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <div className="relative flex items-center">
              <Search size={16} className="absolute left-3 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSidebarFocused(true)}
                onBlur={() => setTimeout(() => setIsSidebarFocused(false), 200)}
                placeholder="Search module, order, buyer, style..."
                className="w-full pl-9 pr-4 py-1.5 bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs text-slate-700 rounded-lg border border-slate-200 focus:border-blue-500 focus:outline-none transition-all placeholder:text-slate-400 font-medium shadow-inner"
              />
            </div>

            {isSearchFocused && searchQuery.trim() !== "" && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden divide-y divide-slate-100">
                <div className="p-2 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Authorized ERP Modules
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {filteredNavItems.length > 0 ? (
                    filteredNavItems.map((item) => (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => prefetchRoute(item.href)}
                        onFocus={() => prefetchRoute(item.href)}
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

          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <button
              onClick={toggleDarkMode}
              className="p-2 text-slate-400 hover:text-blue-500 hover:bg-slate-100 rounded-full transition-colors focus:outline-none"
              aria-label="Toggle dark mode"
              title="High Contrast Dark Mode"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <div className="flex flex-col items-end hidden sm:flex">
              <p className="text-xs text-slate-400">Real Time</p>
              <p className="text-sm font-mono font-medium text-blue-600 text-right tabular-nums">
                {formatDhakaTime(currentTime)}
              </p>
            </div>
          </div>
        </header>

        {/* Content Container */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </div>

        {/* Minimal Footer */}
        <footer className="h-9 bg-slate-50 px-4 md:px-6 flex items-center justify-between text-[11px] text-slate-500 shrink-0 border-t border-slate-200">
          <span className="text-emerald-600 font-semibold">Cloud Sync Active</span>
          <span className="text-slate-400 font-mono text-[10px]">ERP SYSTEM</span>
        </footer>

        {/* On-Demand Lazy-Loaded ERP Support Widget (zero initial bundle overhead) */}
        {chatMounted ? (
          <Suspense fallback={null}>
            <ErpAiChatWidget />
          </Suspense>
        ) : (
          <button
            type="button"
            onClick={() => setChatMounted(true)}
            className="fixed bottom-12 right-5 z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold shadow-lg border border-slate-700 transition-colors cursor-pointer"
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
