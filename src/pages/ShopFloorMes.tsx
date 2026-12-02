import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Gauge,
  Layers,
  Package,
  RefreshCw,
  Scissors,
  SlidersHorizontal,
  Tv,
  Users,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { mesApi, type MesStatePayload } from "../lib/mesApi";
import MesEndlineQcPanel from "../components/mes/MesEndlineQcPanel";
import {
  MesLineBalancingPanel,
  MesSkillMatrixPanel,
} from "../components/mes/MesBalancingAndSkillsPanel";
import ModuleRevenueBar from "../components/ModuleRevenueBar";

type MesSection =
  | "portal"
  | "cut"
  | "input"
  | "inline"
  | "balancing"
  | "skills"
  | "endline"
  | "maintenance"
  | "finishing";

const MES_TABS: Array<{
  key: MesSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "portal", label: "Executive Portal", icon: Gauge },
  { key: "cut", label: "Cut & Bundles", icon: Scissors },
  { key: "input", label: "KANBAN Input", icon: Layers },
  { key: "inline", label: "In-Line IoT & NPT", icon: Cpu },
  { key: "balancing", label: "Line Balancing", icon: SlidersHorizontal },
  { key: "skills", label: "Skill Matrix", icon: Users },
  { key: "endline", label: "End-Line QC", icon: ClipboardCheck },
  { key: "maintenance", label: "Maintenance & Andon", icon: Wrench },
  { key: "finishing", label: "Finishing", icon: Package },
];

const VALID_SECTIONS = new Set<MesSection>(MES_TABS.map((t) => t.key));

export default function ShopFloorMes() {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();

  const activeSection: MesSection =
    section && VALID_SECTIONS.has(section as MesSection)
      ? (section as MesSection)
      : "portal";

  const [data, setData] = useState<MesStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Forms state
  const [cutForm, setCutForm] = useState({
    order_ref: "ORD-2026-HM-410",
    buyer: "H&M",
    style_no: "HM-POLO-882",
    lay_no: "LAY-015",
    color: "Navy",
    size: "XL",
    shade_band: "A2",
    cut_qty: 200,
    marker_eff_pct: 86.8,
  });

  const [kanbanForm, setKanbanForm] = useState({
    line_code: "L-02",
    bundle_qr: "QR-CUT-219-001",
    item_desc: "Cut Panel Bundle + Matching Collar Rib",
    req_qty: 200,
  });

  const [hourlyForm, setHourlyForm] = useState({
    line_code: "L-01",
    hour_slot: "H4 (11-12)",
    output_pcs: 142,
    target_pcs: 140,
    manpower: 32,
    smv: 11.4,
  });

  const [nptForm, setNptForm] = useState({
    line_code: "L-01",
    machine_id: "JUKI-DDL-8700-01",
    operator_name: "Nasrin Akter",
    reason_code: "material_wait" as const,
    lost_mins: 12,
    notes: "Waiting for next bundle scan",
  });

  const [andonForm, setAndonForm] = useState({
    alert_type: "maintenance" as "input" | "quality" | "maintenance",
    severity: "red" as "amber" | "red",
    line_code: "L-01",
    workstation_no: 4,
    machine_id: "PEGASUS-W500-02",
    issue_summary: "Looper tension drift on bottom hem",
  });

  const [finForm, setFinForm] = useState({
    order_ref: "ORD-2026-HM-410",
    stage: "poly" as "thread_trim" | "iron" | "metal_check" | "poly" | "carton",
    input_qty: 465,
    output_qty: 463,
    reject_qty: 2,
  });

  const loadState = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const payload = await mesApi.getState();
      setData(payload);
    } catch (err: any) {
      toast.error(err?.message || "Could not load Shop-Floor MES data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const hourlyChartData = useMemo(() => {
    if (!data) return [];
    const byLine = new Map<string, { line: string; output: number; target: number; effSum: number; count: number }>();
    for (const row of data.hourlyLogs) {
      const cur = byLine.get(row.line_code) || {
        line: row.line_code,
        output: 0,
        target: 0,
        effSum: 0,
        count: 0,
      };
      cur.output += row.output_pcs;
      cur.target += row.target_pcs;
      cur.effSum += row.efficiency_pct;
      cur.count += 1;
      byLine.set(row.line_code, cur);
    }
    return Array.from(byLine.values()).map((r) => ({
      line: r.line,
      Output: r.output,
      Target: r.target,
      Efficiency: r.count ? Math.round((r.effSum / r.count) * 10) / 10 : 0,
    }));
  }, [data]);

  const nptPareto = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, number>();
    for (const e of data.nptEvents) {
      map.set(e.reason_code, (map.get(e.reason_code) || 0) + e.lost_mins);
    }
    return Array.from(map.entries())
      .map(([reason, mins]) => ({ reason: reason.replace("_", " "), mins }))
      .sort((a, b) => b.mins - a.mins);
  }, [data]);

  const switchSection = (key: MesSection) => {
    navigate(key === "portal" ? "/mes" : `/mes/${key}`);
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-14 rounded-xl bg-white border border-slate-200" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-700">Unable to load Shop-Floor MES data.</p>
        <button
          type="button"
          onClick={() => loadState()}
          className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Smart Shop-Floor MES · Garments Execution Suite
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Cut Bundles · KANBAN Input · IoT In-Line · NPT · Auto Balancing · Skill Matrix · End-Line QC Heatmap · Andon TV
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadState(true)}
            disabled={refreshing}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/mes/andon-tv"
            className="px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Tv className="w-3.5 h-3.5" />
            Floor Andon TV
          </Link>
        </div>
      </div>

      {/* Horizontal Module Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
        {MES_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchSection(tab.key)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: EXECUTIVE PORTAL */}
      {activeSection === "portal" && (
        <div className="space-y-5">
          {/* 6 KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">Today Output</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {kpis.totalOutputToday.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                Target: {kpis.totalTargetToday.toLocaleString()} pcs
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">Avg Line Efficiency</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {kpis.avgEfficiencyPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Earned vs Available min</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">IoT Machines</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                {kpis.runningDevices}/{kpis.totalDevices}
              </div>
              <div className="text-[11px] text-rose-600 font-semibold mt-0.5">
                {kpis.breakdownDevices} breakdown
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">NPT Lost Time</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                {kpis.totalNptMins} <span className="text-xs font-normal">min</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Logged today</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">End-Line DHU</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {kpis.factoryDhuPct.toFixed(2)}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Target ≤ 3.00%</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500 font-medium">Open Andon Calls</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                {kpis.openAndonCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {kpis.pendingKanban} KANBAN pending
              </div>
            </div>
          </div>

          {/* Garments Module Buyer Budget & Revenue P&L Bar (synced with Garments Diagram Capacity) */}
          <ModuleRevenueBar unit="garments" />

          {/* Floor Line Matrix + Output Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Live Sewing Line Monitor</h2>
                <span className="text-xs text-slate-500">{data.lines.length} Active Lines</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">Line / Floor</th>
                      <th className="px-4 py-2.5 font-bold">Buyer · Style</th>
                      <th className="px-4 py-2.5 font-bold text-right">SMV</th>
                      <th className="px-4 py-2.5 font-bold text-right">Target/Hr</th>
                      <th className="px-4 py-2.5 font-bold">WIP vs Cap</th>
                      <th className="px-4 py-2.5 font-bold text-center">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.lines.map((line) => {
                      const wipPct = Math.min(100, Math.round((line.current_wip_pcs / Math.max(1, line.wip_cap_pcs)) * 100));
                      const lowWip = wipPct < 45;
                      return (
                        <tr key={line.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5">
                            <div className="font-bold text-slate-900">{line.line_code}</div>
                            <div className="text-[11px] text-slate-500">{line.floor_name}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-900">{line.buyer} · {line.style_no}</div>
                            <div className="text-[11px] font-mono text-slate-500">{line.active_order_ref}</div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{line.target_smv.toFixed(1)}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold">{line.hourly_target}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                              <span className={lowWip ? "text-amber-700 font-bold" : "text-slate-700"}>
                                {line.current_wip_pcs} / {line.wip_cap_pcs}
                              </span>
                              <span>{wipPct}%</span>
                            </div>
                            <div className="w-28 h-2 bg-slate-200 rounded overflow-hidden">
                              <div
                                className={lowWip ? "h-full bg-amber-500" : "h-full bg-emerald-600"}
                                style={{ width: `${wipPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-center font-bold">
                            <span
                              className={
                                line.status === "running"
                                  ? "text-emerald-700"
                                  : line.status === "changeover"
                                    ? "text-amber-700"
                                    : "text-slate-500"
                              }
                            >
                              {line.status.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-900">Line Output vs Target (Today)</h2>
                <span className="text-xs text-slate-500 font-mono">pcs</span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="line" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="Target" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Output" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SECTION 2: CUT & BUNDLES */}
      {activeSection === "cut" && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await mesApi.createCutBundle(cutForm);
                toast.success("Cut bundle QR generated");
                await loadState(true);
              } catch (err: any) {
                toast.error(err?.message || "Failed to create bundle");
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Order Ref</label>
              <input value={cutForm.order_ref} onChange={(e) => setCutForm({ ...cutForm, order_ref: e.target.value })} className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Buyer</label>
              <input value={cutForm.buyer} onChange={(e) => setCutForm({ ...cutForm, buyer: e.target.value })} className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lay No</label>
              <input value={cutForm.lay_no} onChange={(e) => setCutForm({ ...cutForm, lay_no: e.target.value })} className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Color</label>
              <input value={cutForm.color} onChange={(e) => setCutForm({ ...cutForm, color: e.target.value })} className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Size / Shade</label>
              <div className="flex gap-1">
                <input value={cutForm.size} onChange={(e) => setCutForm({ ...cutForm, size: e.target.value })} className="w-1/2 px-2 py-2 text-xs rounded-lg border border-slate-300" />
                <input value={cutForm.shade_band} onChange={(e) => setCutForm({ ...cutForm, shade_band: e.target.value })} className="w-1/2 px-2 py-2 text-xs font-mono rounded-lg border border-slate-300" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Cut Qty</label>
              <input type="number" min={1} value={cutForm.cut_qty} onChange={(e) => setCutForm({ ...cutForm, cut_qty: Number(e.target.value) })} className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Marker Eff %</label>
              <input type="number" step="0.1" value={cutForm.marker_eff_pct} onChange={(e) => setCutForm({ ...cutForm, marker_eff_pct: Number(e.target.value) })} className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="px-3 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer whitespace-nowrap">
              + Generate Bundle
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Cut Panel Bundle QR Ledger</h2>
              <span className="text-xs text-slate-500 font-mono">{data.bundles.length} bundles</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Bundle QR</th>
                    <th className="px-4 py-2.5 font-bold">Order / Buyer</th>
                    <th className="px-4 py-2.5 font-bold">Lay · Color · Size</th>
                    <th className="px-4 py-2.5 font-bold">Shade</th>
                    <th className="px-4 py-2.5 font-bold text-right">Cut Qty</th>
                    <th className="px-4 py-2.5 font-bold text-right">Marker %</th>
                    <th className="px-4 py-2.5 font-bold">Stage</th>
                    <th className="px-4 py-2.5 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.bundles.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-bold text-blue-700">{b.bundle_qr}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">{b.order_ref}</div>
                        <div className="text-[11px] text-slate-500">{b.buyer} · {b.style_no}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-800">{b.lay_no} · {b.color} · {b.size}</td>
                      <td className="px-4 py-2.5 font-mono">{b.shade_band}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold">{b.cut_qty}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.marker_eff_pct.toFixed(1)}%</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 uppercase">{b.current_stage.replace("_", " ")}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await mesApi.createKanbanReq({
                                line_code: data.lines[0]?.line_code || "L-01",
                                order_ref: b.order_ref,
                                bundle_qr: b.bundle_qr,
                                item_desc: `${b.color} Size-${b.size} (${b.lay_no})`,
                                req_qty: b.cut_qty,
                              });
                              toast.success(`Pushed ${b.bundle_qr} to KANBAN Input queue`);
                              await loadState(true);
                            } catch (err: any) {
                              toast.error(err?.message || "Handoff failed");
                            }
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Push to KANBAN
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: KANBAN INPUT & WIP CONTROL */}
      {activeSection === "input" && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await mesApi.createKanbanReq(kanbanForm);
                toast.success(`KANBAN requisition raised for ${kanbanForm.line_code}`);
                await loadState(true);
              } catch (err: any) {
                toast.error(err?.message || "Requisition failed");
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target Line</label>
              <select value={kanbanForm.line_code} onChange={(e) => setKanbanForm({ ...kanbanForm, line_code: e.target.value })} className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white">
                {data.lines.map((l) => (
                  <option key={l.id} value={l.line_code}>{l.line_code} (WIP {l.current_wip_pcs}/{l.wip_cap_pcs})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bundle QR</label>
              <input value={kanbanForm.bundle_qr} onChange={(e) => setKanbanForm({ ...kanbanForm, bundle_qr: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Cut Panel / Trims Description</label>
              <input value={kanbanForm.item_desc} onChange={(e) => setKanbanForm({ ...kanbanForm, item_desc: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Req Qty (pcs)</label>
              <input type="number" min={1} value={kanbanForm.req_qty} onChange={(e) => setKanbanForm({ ...kanbanForm, req_qty: Number(e.target.value) })} className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer whitespace-nowrap">
              + Raise Requisition
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Digital KANBAN Pull Queue & Approval Workflow</h2>
              <span className="text-xs text-slate-500">{data.kanbanReqs.length} requisitions</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Req No</th>
                    <th className="px-4 py-2.5 font-bold">Line / Order</th>
                    <th className="px-4 py-2.5 font-bold">Bundle QR & Material</th>
                    <th className="px-4 py-2.5 font-bold text-right">Qty</th>
                    <th className="px-4 py-2.5 font-bold">Status</th>
                    <th className="px-4 py-2.5 font-bold text-right">Workflow Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.kanbanReqs.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{req.req_no}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-bold text-slate-900">{req.line_code}</span> · <span className="font-mono text-slate-600">{req.order_ref}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-blue-700 font-semibold">{req.bundle_qr}</div>
                        <div className="text-[11px] text-slate-600">{req.item_desc}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold">{req.req_qty}</td>
                      <td className="px-4 py-2.5 font-bold uppercase text-slate-800">{req.status}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {req.status === "requested" && (
                            <button
                              type="button"
                              onClick={async () => {
                                await mesApi.updateKanbanStatus(req.id, "approved");
                                toast.success(`${req.req_no} approved`);
                                await loadState(true);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold rounded bg-blue-600 text-white cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {req.status === "approved" && (
                            <button
                              type="button"
                              onClick={async () => {
                                await mesApi.updateKanbanStatus(req.id, "issued");
                                toast.success(`${req.req_no} issued to ${req.line_code}`);
                                await loadState(true);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold rounded bg-emerald-600 text-white cursor-pointer"
                            >
                              Issue to Line
                            </button>
                          )}
                          {req.status === "issued" && (
                            <button
                              type="button"
                              onClick={async () => {
                                await mesApi.updateKanbanStatus(req.id, "received");
                                toast.success(`${req.req_no} received on floor`);
                                await loadState(true);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold rounded border border-emerald-400 bg-emerald-50 text-emerald-800 cursor-pointer"
                            >
                              Confirm Recv
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 4: IN-LINE IoT TELEMETRY, HOURLY PRODUCTION & NPT */}
      {activeSection === "inline" && (
        <div className="space-y-5">
          {/* IoT Machine Terminal Status Grid */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Machine-Mounted IoT Terminals</h2>
                <p className="text-xs text-slate-500">
                  Live workstation telemetry · Click a state button to simulate or override machine signal
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600 tabular-nums">
                {kpis.runningDevices} running / {kpis.totalDevices} nodes
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {data.devices.map((dev) => (
                <div key={dev.id} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold font-mono text-slate-900">{dev.line_code} · WS-{dev.workstation_no}</span>
                    <span
                      className={`text-[11px] font-bold uppercase ${
                        dev.state === "running"
                          ? "text-emerald-700"
                          : dev.state === "breakdown"
                            ? "text-rose-700"
                            : "text-amber-700"
                      }`}
                    >
                      {dev.state}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 truncate">{dev.op_code} · {dev.op_name}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {dev.machine_id} · {dev.operator_name}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 pt-1 border-t border-slate-200">
                    <span>Stitches: {dev.stitch_count_today.toLocaleString()}</span>
                    <span>{dev.cycle_sec}s/pc</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 pt-1">
                    {(["running", "idle", "breakdown"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await mesApi.toggleIotDevice(dev.id, st);
                          toast.success(`${dev.machine_id} set to ${st}`);
                          await loadState(true);
                        }}
                        className={`py-1 text-[10px] font-bold rounded border cursor-pointer uppercase ${
                          dev.state === st
                            ? "bg-slate-900 border-slate-900 text-white"
                            : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {st === "breakdown" ? "Down" : st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Hourly Output Logger + NPT Logger */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Hourly Sewing Output Log</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await mesApi.logInlineHourly(hourlyForm);
                  toast.success(`Hourly production logged for ${hourlyForm.line_code}`);
                  await loadState(true);
                }}
                className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Line</label>
                  <select value={hourlyForm.line_code} onChange={(e) => setHourlyForm({ ...hourlyForm, line_code: e.target.value })} className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white">
                    {data.lines.map((l) => <option key={l.id} value={l.line_code}>{l.line_code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Slot</label>
                  <input value={hourlyForm.hour_slot} onChange={(e) => setHourlyForm({ ...hourlyForm, hour_slot: e.target.value })} className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Output</label>
                  <input type="number" min={0} value={hourlyForm.output_pcs} onChange={(e) => setHourlyForm({ ...hourlyForm, output_pcs: Number(e.target.value) })} className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target</label>
                  <input type="number" min={1} value={hourlyForm.target_pcs} onChange={(e) => setHourlyForm({ ...hourlyForm, target_pcs: Number(e.target.value) })} className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">SMV</label>
                  <input type="number" step="0.1" value={hourlyForm.smv} onChange={(e) => setHourlyForm({ ...hourlyForm, smv: Number(e.target.value) })} className="w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
                </div>
                <button type="submit" className="px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 text-white cursor-pointer whitespace-nowrap">
                  + Log Hour
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-bold">Slot</th>
                      <th className="px-3 py-2 font-bold">Line</th>
                      <th className="px-3 py-2 font-bold text-right">Output</th>
                      <th className="px-3 py-2 font-bold text-right">Target</th>
                      <th className="px-3 py-2 font-bold text-right">Eff %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.hourlyLogs.map((h) => (
                      <tr key={h.id}>
                        <td className="px-3 py-2 font-mono">{h.hour_slot}</td>
                        <td className="px-3 py-2 font-bold">{h.line_code}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-bold">{h.output_pcs}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">{h.target_pcs}</td>
                        <td className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${h.efficiency_pct >= 80 ? "text-emerald-700" : "text-amber-700"}`}>
                          {h.efficiency_pct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* NPT Analysis & Event Logger */}
            <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Non-Productive Time (NPT) Log</h3>
                <span className="text-xs font-mono font-bold text-amber-700 tabular-nums">{kpis.totalNptMins} min lost</span>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await mesApi.logNptEvent(nptForm);
                  toast.success("NPT event recorded");
                  await loadState(true);
                }}
                className="grid grid-cols-2 gap-2.5"
              >
                <select value={nptForm.line_code} onChange={(e) => setNptForm({ ...nptForm, line_code: e.target.value })} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white">
                  {data.lines.map((l) => <option key={l.id} value={l.line_code}>{l.line_code}</option>)}
                </select>
                <select value={nptForm.reason_code} onChange={(e) => setNptForm({ ...nptForm, reason_code: e.target.value as any })} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white">
                  <option value="material_wait">Material Wait</option>
                  <option value="machine_down">Machine Down</option>
                  <option value="style_change">Style Change</option>
                  <option value="power">Power / Utility</option>
                  <option value="qc_hold">QC Hold</option>
                  <option value="absent">Operator Absent</option>
                </select>
                <input type="number" min={1} value={nptForm.lost_mins} onChange={(e) => setNptForm({ ...nptForm, lost_mins: Number(e.target.value) })} placeholder="Lost mins" className="px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
                <button type="submit" className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white cursor-pointer">
                  + Log NPT
                </button>
              </form>

              {/* Root-Cause Pareto */}
              <div className="space-y-1.5 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-bold text-slate-600">Top NPT Causes</div>
                {nptPareto.map((p) => (
                  <div key={p.reason} className="flex items-center justify-between text-xs">
                    <span className="capitalize text-slate-700">{p.reason}</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">{p.mins} min</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 max-h-52 overflow-y-auto">
                {data.nptEvents.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900">
                        {ev.line_code} · {ev.reason_code.replace("_", " ")} ({ev.lost_mins}m)
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{ev.notes || ev.machine_id}</div>
                    </div>
                    {ev.status === "active" ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await mesApi.closeNptEvent(ev.id);
                          toast.success(`Closed NPT ${ev.id}`);
                          await loadState(true);
                        }}
                        className="px-2 py-1 text-[11px] font-bold rounded bg-slate-900 text-white shrink-0 cursor-pointer"
                      >
                        Close
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700 shrink-0">CLOSED</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SECTION 5: AUTO LINE BALANCING */}
      {activeSection === "balancing" && (
        <MesLineBalancingPanel
          lines={data.lines}
          layouts={data.balancingLayouts}
          onRefresh={() => loadState(true)}
        />
      )}

      {/* SECTION 6: OPERATOR SKILL MATRIX */}
      {activeSection === "skills" && (
        <MesSkillMatrixPanel
          lines={data.lines}
          skills={data.skills}
          onRefresh={() => loadState(true)}
        />
      )}

      {/* SECTION 7: END-LINE QC & DEFECT HEATMAP */}
      {activeSection === "endline" && (
        <MesEndlineQcPanel
          lines={data.lines}
          qcLogs={data.qcLogs}
          defectPoints={data.defectPoints}
          onRefresh={() => loadState(true)}
        />
      )}

      {/* SECTION 8: MAINTENANCE CALLING & ANDON QUEUE */}
      {activeSection === "maintenance" && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await mesApi.triggerAndon(andonForm);
              toast.success(`Andon ${andonForm.alert_type} alert raised on ${andonForm.line_code}`);
              await loadState(true);
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Call Type</label>
              <select value={andonForm.alert_type} onChange={(e) => setAndonForm({ ...andonForm, alert_type: e.target.value as any })} className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white">
                <option value="maintenance">Maintenance / Mechanic</option>
                <option value="input">Input Starvation</option>
                <option value="quality">Quality Escalation</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Line & WS</label>
              <div className="flex gap-1.5">
                <select value={andonForm.line_code} onChange={(e) => setAndonForm({ ...andonForm, line_code: e.target.value })} className="w-1/2 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                  {data.lines.map((l) => <option key={l.id} value={l.line_code}>{l.line_code}</option>)}
                </select>
                <input type="number" min={1} value={andonForm.workstation_no} onChange={(e) => setAndonForm({ ...andonForm, workstation_no: Number(e.target.value) })} className="w-1/2 px-2 py-2 text-xs font-mono rounded-lg border border-slate-300" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Machine ID</label>
              <input value={andonForm.machine_id} onChange={(e) => setAndonForm({ ...andonForm, machine_id: e.target.value })} className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Issue Summary</label>
              <input value={andonForm.issue_summary} onChange={(e) => setAndonForm({ ...andonForm, issue_summary: e.target.value })} className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer whitespace-nowrap">
              Trigger Andon Call
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Andon Escalation & Mechanic Ticket Queue</h2>
              <span className="text-xs text-rose-700 font-bold">{kpis.openAndonCount} active</span>
            </div>
            <div className="divide-y divide-slate-100">
              {data.andonAlerts.map((alert) => (
                <div key={alert.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <AlertTriangle className={`w-4 h-4 shrink-0 ${alert.status === "resolved" ? "text-emerald-600" : alert.severity === "red" ? "text-rose-600" : "text-amber-600"}`} />
                      <span className="text-slate-900">{alert.line_code} · WS-{alert.workstation_no} ({alert.machine_id})</span>
                      <span className="text-slate-400">·</span>
                      <span className="uppercase text-slate-600">{alert.alert_type}</span>
                      <span className="text-slate-400">·</span>
                      <span className={alert.status === "resolved" ? "text-emerald-700" : "text-rose-700"}>
                        {alert.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{alert.issue_summary}</p>
                    <p className="text-[11px] text-slate-500">
                      Raised by {alert.triggered_by}
                      {alert.ack_by ? ` · Ack: ${alert.ack_by}` : ""}
                      {alert.resolved_by ? ` · Resolved: ${alert.resolved_by} (MTTR ${alert.mttr_mins}m)` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {alert.status === "open" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await mesApi.updateAndon(alert.id, "acknowledge");
                          toast.success(`Acknowledged ${alert.id}`);
                          await loadState(true);
                        }}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg border border-amber-400 bg-amber-50 text-amber-900 cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                    {alert.status !== "resolved" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await mesApi.updateAndon(alert.id, "resolve", "Verified and restored on floor");
                          toast.success(`Resolved ${alert.id}`);
                          await loadState(true);
                        }}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 9: FINISHING & CUT-TO-PACK RECONCILIATION */}
      {activeSection === "finishing" && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await mesApi.logFinishing(finForm);
              toast.success(`Finishing ${finForm.stage} logged`);
              await loadState(true);
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Order Ref</label>
              <input value={finForm.order_ref} onChange={(e) => setFinForm({ ...finForm, order_ref: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Finishing Stage</label>
              <select value={finForm.stage} onChange={(e) => setFinForm({ ...finForm, stage: e.target.value as any })} className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white">
                <option value="thread_trim">1. Thread Trim</option>
                <option value="iron">2. Steam Ironing</option>
                <option value="metal_check">3. Metal Detection</option>
                <option value="poly">4. Poly & Tagging</option>
                <option value="carton">5. Export Carton Pack</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Input Qty</label>
              <input type="number" min={0} value={finForm.input_qty} onChange={(e) => setFinForm({ ...finForm, input_qty: Number(e.target.value) })} className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Output Qty</label>
              <input type="number" min={0} value={finForm.output_qty} onChange={(e) => setFinForm({ ...finForm, output_qty: Number(e.target.value) })} className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Reject Qty</label>
              <input type="number" min={0} value={finForm.reject_qty} onChange={(e) => setFinForm({ ...finForm, reject_qty: Number(e.target.value) })} className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer whitespace-nowrap">
              + Record Stage
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Finishing Pipeline & Cut-to-Pack Reconciliation</h2>
              <span className="text-xs text-slate-500">Preserves First Recv & Last Delivery</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Date</th>
                    <th className="px-4 py-2.5 font-bold">Order / Buyer</th>
                    <th className="px-4 py-2.5 font-bold">Stage</th>
                    <th className="px-4 py-2.5 font-bold text-right">Cut Ref</th>
                    <th className="px-4 py-2.5 font-bold text-right">Input</th>
                    <th className="px-4 py-2.5 font-bold text-right">Output</th>
                    <th className="px-4 py-2.5 font-bold text-right">Reject</th>
                    <th className="px-4 py-2.5 font-bold text-right">Cut-to-Pack Var</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.finishingOutputs.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-slate-600">{f.work_date}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-slate-900">{f.order_ref}</div>
                        <div className="text-[11px] text-slate-500">{f.buyer} · {f.style_no}</div>
                      </td>
                      <td className="px-4 py-2.5 font-semibold uppercase text-slate-800">{f.stage.replace("_", " ")}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{f.cut_qty_ref}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{f.input_qty}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700">{f.output_qty}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700">{f.reject_qty}</td>
                      <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-bold ${Math.abs(f.cut_to_pack_variance_pct) <= 3 ? "text-emerald-700" : "text-amber-700"}`}>
                        {f.cut_to_pack_variance_pct > 0 ? "+" : ""}
                        {f.cut_to_pack_variance_pct.toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
