import React, { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { GitBranch, Layers } from "lucide-react";
import {
  ALL_DIAGRAM_UNITS,
  isDiagramUnitKey,
  type DiagramUnitKey,
  type ModuleDiagramBlueprint,
} from "../lib/diagramCapacityEngine";
import { ModuleDiagramDesigner } from "../components/ModuleDiagramDesigner";
import { ModuleRevenueBar } from "../components/ModuleRevenueBar";
import { useAuth } from "../contexts/AuthContext";

export const ModuleDiagramStudio: React.FC = () => {
  const { unitKey: rawUnitParam } = useParams<{ unitKey?: string }>();
  const navigate = useNavigate();
  const { canAccessUnit } = useAuth();

  const accessibleUnits = useMemo(
    () => ALL_DIAGRAM_UNITS.filter((u) => canAccessUnit(u.key)),
    [canAccessUnit]
  );

  const activeUnit: DiagramUnitKey = useMemo(() => {
    const clean = String(rawUnitParam || "").trim().toLowerCase();
    if (isDiagramUnitKey(clean) && accessibleUnits.some((u) => u.key === clean)) {
      return clean;
    }
    return accessibleUnits[0]?.key || "garments";
  }, [rawUnitParam, accessibleUnits]);

  const [liveBlueprint, setLiveBlueprint] = useState<ModuleDiagramBlueprint | null>(null);

  const handleSwitchUnit = (nextUnit: DiagramUnitKey) => {
    setLiveBlueprint(null);
    navigate(`/diagram-studio/${nextUnit}`);
  };

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Studio Top Bar & Module Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Module Diagram & Design-Driven Capacity Studio
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Draw.io-compatible operational floor designer for the Planning Team. Designing stations and section flow automatically drives each module's daily/monthly production capacity and Buyer Budget Revenue ceiling.
          </p>
        </div>

        {/* Unit Selector Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {accessibleUnits.map((u) => {
            const isActive = u.key === activeUnit;
            return (
              <button
                key={u.key}
                type="button"
                onClick={() => handleSwitchUnit(u.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isActive
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-teal-600 dark:border-teal-600"
                    : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: isActive ? "#ffffff" : u.accentColor }}
                />
                {u.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Draw.io Floor & Capacity Designer */}
      <ModuleDiagramDesigner
        unitKey={activeUnit}
        onCapacityChange={(bp) => setLiveBlueprint(bp)}
      />

      {/* Live-Linked Buyer Budget & Revenue Bar for the Selected Module */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          Live Buyer Budget & Revenue Linkage — Capacity ceiling updates automatically as you edit the diagram above
        </div>
        <ModuleRevenueBar
          unit={activeUnit}
          diagramBlueprintOverride={liveBlueprint}
        />
      </div>
    </div>
  );
};

export default ModuleDiagramStudio;
