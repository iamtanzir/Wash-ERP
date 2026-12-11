import React, { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";
import {
  SamSmvCalculator,
  AqlAndDhuCalculators,
  FabricMarkerAndCostCalculators,
} from "../components/ErpToolsCalculators";
import {
  FactoryRoiCalculator,
  ErpComparisonMatrixSection,
  BangladeshRmgAndMesSection,
  GuidesLibrarySection,
} from "../components/ErpToolsRoiAndSuites";

import TexfilesBdSuite from "../components/TexfilesBdSuite";

const ErpCoffeeScriptEngine = lazy(() => import("../components/ErpCoffeeScriptEngine"));

type ToolsTab =
  | "overview"
  | "texfiles-bd"
  | "sam-smv"
  | "quality"
  | "fabric-cost"
  | "coffeescript"
  | "roi-compare"
  | "bangladesh-mes"
  | "guides";

export default function ErpTools() {
  const [activeTab, setActiveTab] = useState<ToolsTab>("overview");
  const [selectedGuideId, setSelectedGuideId] = useState("smv-guide");

  const openGuide = (guideId: string) => {
    setSelectedGuideId(guideId);
    setActiveTab("guides");
  };

  const navTabs: { id: ToolsTab; label: string; sub: string }[] = [
    { id: "overview", label: "All ERP Tools", sub: "Directory & Quick Launch" },
    { id: "texfiles-bd", label: "Tools BD", sub: "Yarn, Dyeing, 4-Pt, CBM & SOPs" },
    { id: "sam-smv", label: "SAM / SMV & Balance", sub: "Single-Op & 31-Op Builder" },
    { id: "quality", label: "AQL & DHU Quality", sub: "ISO 2859-1 & Defect Rate" },
    { id: "fabric-cost", label: "Marker, Fabric & Cost", sub: "GSM, Waste & FOB Sheet" },
    { id: "coffeescript", label: "CoffeeScript Studio", sub: "Live ERP Formula Engine" },
    { id: "roi-compare", label: "Factory ROI & Compare", sub: "Savings & Free ERP Matrix" },
    { id: "bangladesh-mes", label: "Bangladesh RMG & MES", sub: "2026 CMT, Hubs & Post-LDC" },
    { id: "guides", label: "Guides & Blog (126)", sub: "Formulas & Raw Blog Data" },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500">
            Industrial Engineering, Quality Control &amp; Factory Intelligence
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">
            ERP Tools &amp; Garment Engineering Suite
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Complete SAM/SMV calculators, ISO 2859-1 AQL &amp; DHU inspectors, marker &amp; fabric consumption sheets, FOB costing templates, Bangladesh RMG benchmarks, and factory ROI modeling — embedded directly in your ERP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/report-register?view=rowzero"
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Report Register &amp; RowZero Studio</span>
            <ArrowUpRight size={13} />
          </Link>
          <button
            type="button"
            onClick={() => setActiveTab("texfiles-bd")}
            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Open Tools BD
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sam-smv")}
            className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-lg cursor-pointer whitespace-nowrap"
          >
            SAM / SMV Calculator
          </button>
        </div>
      </div>

      {/* Segmented Navigation Bar */}
      <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-1">
        {navTabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer",
                active
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              )}
            >
              <div className="text-xs font-bold truncate">{t.label}</div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">{t.sub}</div>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW DIRECTORY + EMBEDDED ROI & COMPARISON */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* 3-Column Master Directory */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Column 1: Product & Floor Modules */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
                  Platform &amp; Floor Modules
                </h2>
                <div className="flex flex-col space-y-2 text-sm">
                  <button
                    type="button"
                    onClick={() => setActiveTab("roi-compare")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Features &amp; Capabilities
                  </button>
                  <Link
                    to="/wash-floor-live"
                    className="text-slate-700 hover:text-blue-700 font-medium py-0.5 inline-flex items-center gap-1"
                  >
                    <span>Live Floor Demo</span>
                    <ArrowUpRight size={13} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveTab("roi-compare")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Compare (Excel vs Generic ERP vs ERP SYSTEM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("bangladesh-mes")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Operator Leaderboard
                  </button>
                  <Link
                    to="/shift-production"
                    className="text-slate-700 hover:text-blue-700 font-medium py-0.5 inline-flex items-center gap-1"
                  >
                    <span>Production Management Software</span>
                    <ArrowUpRight size={13} />
                  </Link>
                  <Link
                    to="/wash-mc-plan"
                    className="text-slate-700 hover:text-blue-700 font-medium py-0.5 inline-flex items-center gap-1"
                  >
                    <span>Garment MES Software</span>
                    <ArrowUpRight size={13} />
                  </Link>
                  <Link
                    to="/iot-tracking"
                    className="text-slate-700 hover:text-blue-700 font-medium py-0.5 inline-flex items-center gap-1"
                  >
                    <span>Factory Automation &amp; IoT</span>
                    <ArrowUpRight size={13} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveTab("bangladesh-mes")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Bangladesh RMG Factory Benchmarks
                  </button>
                </div>
              </div>

              {/* Column 2: Engineering Tools */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
                  Engineering &amp; Costing Tools
                </h2>
                <div className="flex flex-col space-y-2 text-sm">
                  <button
                    type="button"
                    onClick={() => setActiveTab("texfiles-bd")}
                    className="text-left text-blue-700 hover:text-blue-900 font-bold py-0.5 cursor-pointer"
                  >
                    Tools BD — Textile &amp; RMG Suite (Yarn, Dyeing, Thread, 4-Point, CBM &amp; 6-Sector SOPs)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("sam-smv")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    SAM / SMV &amp; Line Balancing Calculator
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("quality")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    AQL Calculator (ISO 2859-1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("fabric-cost")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Marker Efficiency Calculator
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("fabric-cost")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Fabric Consumption Calculator
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("fabric-cost")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Cost Sheet Template (.xlsx Export)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("roi-compare")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Free &amp; Open-Source Garment ERP
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("coffeescript")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    CoffeeScript Live ERP Formula &amp; Rule Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("bangladesh-mes")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Factory Efficiency Diagnostic
                  </button>
                </div>
              </div>

              {/* Column 3: Guides & Raw Blog Archive */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
                  Guides &amp; Raw Blog Archive
                </h2>
                <div className="flex flex-col space-y-2 text-sm">
                  <button
                    type="button"
                    onClick={() => setActiveTab("guides")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    All 126 Garment Engineering Blog Articles
                  </button>
                  <button
                    type="button"
                    onClick={() => openGuide("dhu-guide")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    DHU Formula &amp; Quality Targets
                  </button>
                  <button
                    type="button"
                    onClick={() => openGuide("smv-guide")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    SMV / SAM Calculation Manual &amp; 5-Step Study
                  </button>
                  <button
                    type="button"
                    onClick={() => openGuide("line-balancing-guide")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Line Balancing Playbook
                  </button>
                  <button
                    type="button"
                    onClick={() => openGuide("garment-erp-guide")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Garment ERP Implementation Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("bangladesh-mes")}
                    className="text-left text-slate-700 hover:text-blue-700 font-medium py-0.5 cursor-pointer"
                  >
                    Bangladesh 2026 RMG &amp; CMT Rates Data
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Embedded Factory ROI Calculator */}
          <FactoryRoiCalculator />

          {/* Embedded Comparison Matrix */}
          <ErpComparisonMatrixSection />
        </div>
      )}

      {activeTab === "texfiles-bd" && <TexfilesBdSuite />}

      {activeTab === "sam-smv" && <SamSmvCalculator />}

      {activeTab === "quality" && <AqlAndDhuCalculators />}

      {activeTab === "fabric-cost" && <FabricMarkerAndCostCalculators />}

      {activeTab === "coffeescript" && (
        <Suspense
          fallback={
            <div className="bg-white border border-slate-200 rounded-xl py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              Loading CoffeeScript Formula Compiler...
            </div>
          }
        >
          <ErpCoffeeScriptEngine />
        </Suspense>
      )}

      {activeTab === "roi-compare" && (
        <div className="space-y-8">
          <FactoryRoiCalculator />
          <ErpComparisonMatrixSection />
        </div>
      )}

      {activeTab === "bangladesh-mes" && <BangladeshRmgAndMesSection />}

      {activeTab === "guides" && (
        <GuidesLibrarySection
          selectedGuideId={selectedGuideId}
          onSelectGuide={setSelectedGuideId}
          onJumpToTool={(tab) => setActiveTab(tab as ToolsTab)}
        />
      )}
    </div>
  );
}
