import React, { useState } from "react";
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
  Calculator
} from "lucide-react";
import { cn } from "../lib/utils";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { useRealTimeClock, formatDhakaTime } from "../hooks/useRealTime";
import { prefetchRoute } from "../lib/routePrefetch";
import ErpAiChatWidget from "./ErpAiChatWidget";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  desc: string;
  superAdminOnly?: boolean;
}

const navItems: NavItem[] = [
  { name: "WASH DASHBOARD", href: "/", icon: LayoutDashboard, desc: "Overview, charts and live metrics" },
  { name: "WASH FLOOR LIVE", href: "/wash-floor-live", icon: Tv, desc: "Full-screen factory TV live floor & target monitor" },
  { name: "NEXT ERP PLAN", href: "/new-plan", icon: PlusCircle, desc: "Import and add new ERP plans" },
  { name: "GARMENTS R&D LOG", href: "/daily-update", icon: ClipboardCheck, desc: "Log daily received and delivered quantities" },
  { name: "WASH M/C LOAD PLAN", href: "/wash-mc-plan", icon: WashingMachine, desc: "Wet process garments washing machine load plan & recipes" },
  { name: "SHIFT REPORT (A/B/C)", href: "/shift-production", icon: ClipboardCheck, desc: "3-Shift (A, B, C) machine-wise washing production report & downtime log" },
  { name: "WASH REJECTION", href: "/wash-rejection", icon: AlertTriangle, desc: "All buyers Before & After wash rejection size list, % DB, and ERP Recv master" },
  { name: "CPL FABRIC REPORT", href: "/cpl-report", icon: FileText, desc: "Fabrics status and CPL calculations" },
  { name: "WORKING MATRIX (TOD)", href: "/hm-tod", icon: ClipboardCheck, desc: "Garment Wash Risk Analysis & TOD working matrix" },
  { name: "PROACTIVE PLAN", href: "/proactive-plan", icon: Sparkles, desc: "AI Powered Cloud-Based Apparel Planning Solution (MPS & T&A)" },
  { name: "IOT TRACKING", href: "/iot-tracking", icon: Activity, desc: "IoT-driven real-time production & critical path tracking" },
  { name: "ERP TOOLS", href: "/erp-tools", icon: Calculator, desc: "SAM/SMV, AQL, DHU, Marker, Fabric, Cost Sheet, ROI & RMG Guides" },
  { name: "ERP HUB", href: "/open-erp", icon: Globe, desc: "Odoo, ERPNext, Dolibarr hands-on lab & Oracle APEX Bridge", superAdminOnly: true },
  { name: "CLOSE ERP ORDER", href: "/close-order", icon: Lock, desc: "Archive completed ERP orders" },
  { name: "ALL BUYER BANK", href: "/data-bank", icon: Database, desc: "Historic buyer data bank archive" },
  { 
    name: "HOST & CLOUD ADMIN", 
    href: "/admin", 
    icon: ShieldCheck, 
    desc: "Local PC, Raspberry Pi hosting & Google Drive 15GB Cloud DB",
    superAdminOnly: true 
  },
];

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAdmin, isSuperAdmin, isWashMD, isWashManager, canViewFinancialMetrics, getRoleDisplayName, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSidebarFocused] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return document.documentElement.classList.contains("dark-mode");
  });

  // HOST & CLOUD ADMIN is ONLY visible to Super User (super_admin), NOT for regular admins
  const visibleNavItems = navItems.filter(item => {
    if (item.superAdminOnly && !isSuperAdmin) {
      return false;
    }
    return true;
  });

  const filteredNavItems = visibleNavItems.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleDarkMode = () => {
    setIsDarkMode(prev => {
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
    } catch (error) {
      toast.error("Logout failed");
    }
  };

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/': return 'Dashboard';
      case '/wash-floor-live': return 'Wash Floor Live';
      case '/new-plan': return 'NEXT ERP Plan';
      case '/cpl-report': return 'CPL Report (Fabrics)';
      case '/daily-update': return 'Daily Update';
      case '/wash-mc-plan': return 'Garments Wash M/C Load Plan (Wet Process)';
      case '/shift-production': return 'Daily Production Report — 3 Shift (A, B, C)';
      case '/wash-rejection': return 'All Buyers Wash Rejection Report';
      case '/hm-tod': return 'Working Matrix & Risk Analysis';
      case '/proactive-plan': return 'ProactivePlan (Zero-Setup FLM Free AI)';
      case '/iot-tracking': return 'OpenRemote IoT Smart Tracking';
      case '/erp-tools': return 'ERP Tools & Garment Engineering Suite';
      case '/open-erp': return 'ERP HUB (ODOO · ERPNEXT · DOLIBARR · APEX)';
      case '/close-order': return 'Close ERP Orders';
      case '/data-bank': return 'All Buyer Data';
      case '/admin': return 'Host & Cloud Database (PC, RPi, Google Drive)';
      default: return 'Wash ERP';
    }
  };

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className={cn(
        "bg-slate-900 flex flex-col shadow-2xl shrink-0 h-screen overflow-hidden transition-all duration-300 ease-in-out z-50",
        isSidebarOpen ? "w-64" : "w-0 md:w-0"
      )}>
        <div className="p-5 flex items-center justify-between overflow-hidden border-b border-slate-800/60">
          <Link to="/" className="flex items-center gap-3 group" title="Industrial Garment ERP">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-indigo-500 flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.4)] shrink-0 group-hover:shadow-[0_0_20px_rgba(59,130,246,0.6)] transition-all">
              <WashingMachine size={22} className="text-white" strokeWidth={2.2} />
            </div>
            <div className="flex flex-col">
              <h1 className="text-white font-black text-xl tracking-wide leading-none group-hover:text-blue-100 transition-colors">WASH</h1>
              <span className="text-[#4da2ff] font-bold text-[10px] tracking-[0.2em] leading-none mt-1">ERP SYSTEM</span>
            </div>
          </Link>
          <button 
            className="md:hidden text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto min-w-max">
            {visibleNavItems.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onMouseEnter={() => prefetchRoute(item.href)}
                    onFocus={() => prefetchRoute(item.href)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 whitespace-nowrap cursor-pointer border",
                      isActive
                        ? "bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-400/60 text-white shadow-[0_4px_16px_rgba(37,99,235,0.45)] font-bold"
                        : "border-transparent text-slate-300/85 hover:bg-slate-800/90 hover:border-slate-700/70 hover:text-white font-semibold"
                    )}
                  >
                    <item.icon
                      className={cn("flex-shrink-0 h-5 w-5", isActive ? "text-white" : "text-slate-400")}
                      aria-hidden="true"
                    />
                    <span className="text-sm tracking-wide truncate">{item.name}</span>
                  </Link>
                );
              })}
        </nav>
        
        <div className="p-4 border-t border-slate-800 bg-slate-900/50 min-w-max">
          <div className="flex items-center gap-3 px-2 mb-4">
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center text-slate-300",
              isSuperAdmin ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "bg-slate-700"
            )}>
               <UserIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate uppercase">{user?.username}</p>
              <div className="flex items-center gap-1">
                <ShieldCheck size={12} className={cn(isSuperAdmin ? "text-amber-400" : isWashMD ? "text-emerald-400" : isWashManager ? "text-teal-400" : isAdmin ? "text-red-400" : "text-blue-400")} />
                <div className="flex flex-col">
                  <p className={cn(
                    "text-[10px] uppercase font-bold tracking-wider",
                    isSuperAdmin ? "text-amber-400 font-black" :
                    isWashMD ? "text-emerald-400 font-black" :
                    isWashManager ? "text-teal-400 font-black" :
                    user?.role === "operator" ? "text-purple-400" :
                    isAdmin ? "text-red-400" : "text-slate-400"
                  )}>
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
            <LogOut size={18} className="group-hover:translate-x-1 transition-transform text-rose-300 group-hover:text-white" />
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

            <h2 className="text-base md:text-lg font-bold text-slate-800 uppercase tracking-wide truncate md:border-l md:border-slate-200 md:pl-4 drop-shadow-sm">{getPageTitle()}</h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] md:text-xs font-medium bg-emerald-500/15 border border-blue-200 text-blue-600 whitespace-nowrap hidden lg:inline-block shadow-[0_0_10px_rgba(16,185,129,0.1)]">Auto Sync</span>
          </div>

          {/* Frappe/ERPNext Desk Awesome Search Bar (Desktop Only) */}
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

            {/* Awesome Bar Search Dropdown */}
            {isSearchFocused && searchQuery.trim() !== "" && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#0B1120]/95 backdrop-blur-2xl border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden divide-y divide-slate-100">
                <div className="p-2 bg-slate-50 text-[10px] font-bold text-blue-400/80 uppercase tracking-wider">
                  ERP Modules & Actions
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {filteredNavItems.length > 0 ? (
                    filteredNavItems.map(item => (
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
                          <span className="text-xs font-semibold text-slate-600 group-hover:text-blue-600 truncate transition-colors">{item.name}</span>
                          <span className="text-[10px] text-slate-400 truncate">{item.desc}</span>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="p-3 text-center text-xs text-slate-400">
                      No matching modules found
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <button
              onClick={toggleDarkMode}
              className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-200 rounded-full transition-colors focus:outline-none"
              aria-label="Toggle dark mode"
              title="High Contrast Dark Mode"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            {isSuperAdmin && (
              <Link 
                to="/admin" 
                title="Puter.com 100% Free Cloud & Host Admin"
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 transition-all shadow-xs"
              >
                <span>Puter Cloud</span>
              </Link>
            )}
            <span className="sm:hidden px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 border border-blue-200 text-blue-600 whitespace-nowrap shadow-[0_0_10px_rgba(16,185,129,0.1)]">Auto Sync</span>
            <div className="flex flex-col items-end hidden sm:flex">
              <p className="text-xs text-slate-400">Real Time</p>
              <p className="text-sm font-mono font-medium text-blue-600 text-right ">
                {formatDhakaTime(currentTime)}
              </p>
            </div>
          </div>
        </header>

        {/* Content Container */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </div>

        {/* Clean Minimal Status Footer */}
        <footer className="h-9 bg-slate-50 px-4 md:px-6 flex items-center justify-between text-[11px] text-slate-500 shrink-0 border-t border-slate-200">
          <span className="text-emerald-600 font-semibold">
            Cloud Sync Active
          </span>
          <span className="text-slate-400 font-mono text-[10px]">WASH ERP</span>
        </footer>
        {/* Zero-Setup Built-In FLM Free AI Chat */}
        <ErpAiChatWidget />
      </main>
    </div>
  );
}
