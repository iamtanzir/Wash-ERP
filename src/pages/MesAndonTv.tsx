import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, RefreshCw, Tv } from "lucide-react";
import { mesApi, type MesStatePayload } from "../lib/mesApi";
import { useRealTimeClock, formatDhakaTime } from "../hooks/useRealTime";

export default function MesAndonTv() {
  const [data, setData] = useState<MesStatePayload | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const now = useRealTimeClock();

  const fetchData = useCallback(async () => {
    try {
      const payload = await mesApi.getState();
      setData(payload);
    } catch {
      // Keep last known wallboard frame on transient error
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(fetchData, 15000);
    return () => window.clearInterval(id);
  }, [autoRefresh, fetchData]);

  const activeAlerts = data?.andonAlerts.filter((a) => a.status !== "resolved") || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 flex flex-col gap-5">
      {/* Top TV Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            to="/mes"
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to MES
          </Link>
          <div className="flex items-center gap-2">
            <Tv className="w-5 h-5 text-blue-400" />
            <h1 className="text-lg sm:text-xl font-bold text-white">
              Garments Floor Andon Wallboard
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
          <span className="text-slate-300">{formatDhakaTime(now)}</span>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer ${
              autoRefresh
                ? "border-emerald-600 bg-emerald-950 text-emerald-300"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
          >
            Auto-Sync: {autoRefresh ? "ON (15s)" : "PAUSED"}
          </button>
          <button
            type="button"
            onClick={fetchData}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync
          </button>
        </div>
      </header>

      {/* Active Andon Alert Banner */}
      {activeAlerts.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeAlerts.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 flex items-start justify-between gap-3 ${
                a.severity === "red"
                  ? "bg-rose-950/60 border-rose-700 text-rose-100"
                  : "bg-amber-950/60 border-amber-700 text-amber-100"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold uppercase">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{a.alert_type} CALL · {a.line_code} · WS-{a.workstation_no}</span>
                </div>
                <p className="text-sm font-semibold">{a.issue_summary}</p>
                <p className="text-xs opacity-80">
                  Machine: {a.machine_id} · Status: {a.status.toUpperCase()}
                </p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Factory KPI Row */}
      {data && (
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">Today Output</div>
            <div className="text-3xl font-bold font-mono tabular-nums text-white mt-1">
              {data.kpis.totalOutputToday.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 font-mono mt-1">
              Target {data.kpis.totalTargetToday.toLocaleString()} pcs
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">Avg Efficiency</div>
            <div className="text-3xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
              {data.kpis.avgEfficiencyPct.toFixed(1)}%
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">IoT Machines Active</div>
            <div className="text-3xl font-bold font-mono tabular-nums text-blue-400 mt-1">
              {data.kpis.runningDevices}/{data.kpis.totalDevices}
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">Factory DHU</div>
            <div className="text-3xl font-bold font-mono tabular-nums text-amber-400 mt-1">
              {data.kpis.factoryDhuPct.toFixed(2)}%
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">Total NPT Lost</div>
            <div className="text-3xl font-bold font-mono tabular-nums text-rose-400 mt-1">
              {data.kpis.totalNptMins}m
            </div>
          </div>
        </section>
      )}

      {/* Line-by-Line Traffic Light Grid */}
      {data && (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 flex-1">
          {data.lines.map((line) => {
            const lineHours = data.hourlyLogs.filter((h) => h.line_code === line.line_code);
            const lineOutput = lineHours.reduce((a, b) => a + b.output_pcs, 0);
            const lineTarget = lineHours.reduce((a, b) => a + b.target_pcs, 0) || line.hourly_target;
            const achPct = Math.min(100, Math.round((lineOutput / Math.max(1, lineTarget)) * 100));
            const latestQc = data.qcLogs.find((q) => q.line_code === line.line_code);
            const light = latestQc?.traffic_light || "green";

            return (
              <div
                key={line.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold font-mono text-white">{line.line_code}</div>
                    <div className="text-xs text-slate-400">{line.floor_name}</div>
                  </div>
                  <div
                    className={`px-3 py-1 rounded-lg border text-xs font-bold uppercase ${
                      light === "green"
                        ? "border-emerald-700 bg-emerald-950 text-emerald-300"
                        : light === "yellow"
                          ? "border-amber-700 bg-amber-950 text-amber-300"
                          : "border-rose-700 bg-rose-950 text-rose-300"
                    }`}
                  >
                    QC: {light}
                  </div>
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-200">{line.buyer} · {line.style_no}</div>
                  <div className="text-xs font-mono text-slate-400 mt-0.5">{line.active_order_ref}</div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-300">Output: {lineOutput} / {lineTarget}</span>
                    <span className="font-bold text-white">{achPct}%</span>
                  </div>
                  <div className="w-full h-3 bg-slate-800 rounded overflow-hidden">
                    <div
                      className={achPct >= 85 ? "h-full bg-emerald-500" : achPct >= 65 ? "h-full bg-amber-500" : "h-full bg-rose-500"}
                      style={{ width: `${achPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs font-mono tabular-nums">
                  <div>
                    <span className="text-slate-400 block text-[11px]">WIP Buffer</span>
                    <span className="text-slate-200 font-bold">{line.current_wip_pcs}/{line.wip_cap_pcs}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-[11px]">End-Line DHU</span>
                    <span className="text-slate-200 font-bold">{(latestQc?.dhu_pct ?? 0).toFixed(2)}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
