import React, { useMemo, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Crosshair, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  mesApi,
  type MesEndlineQcLog,
  type MesFloorLine,
  type MesQcDefectPoint,
} from "../../lib/mesApi";

interface Props {
  lines: MesFloorLine[];
  qcLogs: MesEndlineQcLog[];
  defectPoints: MesQcDefectPoint[];
  onRefresh: () => Promise<void>;
}

const DEFECT_CATALOG = [
  { code: "D-01", label: "Skip Stitch", op: "OP-03" },
  { code: "D-02", label: "Puckering", op: "OP-02" },
  { code: "D-03", label: "Open Seam", op: "OP-05" },
  { code: "D-04", label: "Uneven Hem", op: "OP-04" },
  { code: "D-05", label: "Oil / Dirt Spot", op: "OP-01" },
  { code: "D-06", label: "Broken Stitch", op: "OP-06" },
  { code: "D-07", label: "Measurement Out", op: "OP-04" },
];

function classifyGarmentZone(xPct: number, yPct: number, view: "front" | "back"): string {
  if (yPct < 22) return view === "front" ? "Collar / Neckline" : "Back Neck / Yoke";
  if (xPct < 27) return view === "front" ? "Left Sleeve" : "Right Sleeve (Back)";
  if (xPct > 73) return view === "front" ? "Right Sleeve" : "Left Sleeve (Back)";
  if (yPct < 45) return view === "front" ? "Placket / Upper Chest" : "Upper Back Panel";
  if (yPct > 76) return "Bottom Hem";
  if (xPct < 36 || xPct > 64) return "Side Seam";
  return view === "front" ? "Front Body" : "Back Body";
}

export default function MesEndlineQcPanel({ lines, qcLogs, defectPoints, onRefresh }: Props) {
  const [selectedLine, setSelectedLine] = useState(lines[0]?.line_code || "L-01");
  const [hourSlot, setHourSlot] = useState("H3 (10-11)");
  const [passCount, setPassCount] = useState(40);
  const [alterCount, setAlterCount] = useState(2);
  const [rejectCount, setRejectCount] = useState(0);
  const [viewSide, setViewSide] = useState<"front" | "back">("front");
  const [selectedDefect, setSelectedDefect] = useState(DEFECT_CATALOG[0]);
  const [operatorName, setOperatorName] = useState("Kamrul Hasan");
  const [saving, setSaving] = useState(false);

  const activeLineObj = useMemo(
    () => lines.find((l) => l.line_code === selectedLine) || lines[0],
    [lines, selectedLine]
  );

  const liveInspected = Math.max(1, passCount + alterCount + rejectCount);
  const liveDhu = Math.round(((alterCount + rejectCount) / liveInspected) * 10000) / 100;
  const liveLight = liveDhu <= 3 ? "green" : liveDhu <= 6 ? "yellow" : "red";

  const filteredDefects = useMemo(
    () =>
      defectPoints.filter(
        (d) =>
          d.garment_view === viewSide &&
          (selectedLine === "ALL" || d.line_code === selectedLine)
      ),
    [defectPoints, viewSide, selectedLine]
  );

  const handleSubmitQcBatch = async () => {
    setSaving(true);
    try {
      await mesApi.logEndlineQc({
        line_id: activeLineObj?.id || "LINE-A01",
        line_code: selectedLine,
        order_ref: activeLineObj?.active_order_ref || "ORD-2026",
        hour_slot: hourSlot,
        pass_qty: passCount,
        alter_qty: alterCount,
        reject_qty: rejectCount,
      });
      toast.success(`End-Line QC recorded for ${selectedLine} (DHU ${liveDhu}%)`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save QC inspection");
    } finally {
      setSaving(false);
    }
  };

  const handleGarmentMapClick = async (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    const zoneLabel = classifyGarmentZone(xPct, yPct, viewSide);

    try {
      await mesApi.logQcDefect({
        line_code: selectedLine === "ALL" ? lines[0]?.line_code || "L-01" : selectedLine,
        order_ref: activeLineObj?.active_order_ref || "ORD-2026",
        defect_code: selectedDefect.code,
        defect_label: selectedDefect.label,
        garment_view: viewSide,
        zone_label: zoneLabel,
        zone_x: xPct,
        zone_y: yPct,
        responsible_op_code: selectedDefect.op,
        operator_name: operatorName,
      });
      setAlterCount((c) => c + 1);
      toast.success(`Plotted ${selectedDefect.label} on ${zoneLabel}`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Could not log defect point");
    }
  };

  const handleReworkStep = async (defect: MesQcDefectPoint) => {
    const next: MesQcDefectPoint["rework_status"] =
      defect.rework_status === "open"
        ? "reworked"
        : defect.rework_status === "reworked"
          ? "verified"
          : "open";
    try {
      await mesApi.updateQcDefectStatus(defect.id, next);
      toast.success(`Defect ${defect.id} marked ${next}`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Status update failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Tablet End-Line Counter & Traffic Light */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">End-Line Inspection Station</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap Pass, Alter, or Reject · DHU and Traffic Light update live
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold font-mono tabular-nums">
              <span
                className={
                  liveLight === "green"
                    ? "text-emerald-700"
                    : liveLight === "yellow"
                      ? "text-amber-700"
                      : "text-rose-700"
                }
              >
                {liveLight.toUpperCase()} · {liveDhu.toFixed(2)}% DHU
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sewing Line</label>
              <select
                value={selectedLine}
                onChange={(e) => setSelectedLine(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                {lines.map((line) => (
                  <option key={line.id} value={line.line_code}>
                    {line.line_code} · {line.buyer} ({line.style_no})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hour Slot</label>
              <select
                value={hourSlot}
                onChange={(e) => setHourSlot(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-900"
              >
                {["H1 (08-09)", "H2 (09-10)", "H3 (10-11)", "H4 (11-12)", "H5 (12-13)", "H6 (14-15)", "H7 (15-16)", "H8 (16-17)"].map(
                  (slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setPassCount((v) => v + 1)}
              className="flex flex-col items-center justify-center gap-1 py-4 px-3 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              <span className="text-xs font-bold">QC Pass (+1)</span>
              <span className="text-xl font-bold font-mono tabular-nums">{passCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setAlterCount((v) => v + 1)}
              className="flex flex-col items-center justify-center gap-1 py-4 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-5 h-5 text-amber-700" />
              <span className="text-xs font-bold">Alter / Rework</span>
              <span className="text-xl font-bold font-mono tabular-nums">{alterCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setRejectCount((v) => v + 1)}
              className="flex flex-col items-center justify-center gap-1 py-4 px-3 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-900 transition-colors cursor-pointer"
            >
              <XCircle className="w-5 h-5 text-rose-700" />
              <span className="text-xs font-bold">Reject (+1)</span>
              <span className="text-xl font-bold font-mono tabular-nums">{rejectCount}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <input
              type="number"
              min={0}
              value={passCount}
              onChange={(e) => setPassCount(Math.max(0, Number(e.target.value) || 0))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono tabular-nums text-right"
              aria-label="Pass quantity"
            />
            <input
              type="number"
              min={0}
              value={alterCount}
              onChange={(e) => setAlterCount(Math.max(0, Number(e.target.value) || 0))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono tabular-nums text-right"
              aria-label="Alter quantity"
            />
            <input
              type="number"
              min={0}
              value={rejectCount}
              onChange={(e) => setRejectCount(Math.max(0, Number(e.target.value) || 0))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono tabular-nums text-right"
              aria-label="Reject quantity"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPassCount(0);
                setAlterCount(0);
                setRejectCount(0);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitQcBatch}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {saving ? "Saving..." : `Commit Batch (${liveInspected} pcs)`}
            </button>
          </div>
        </section>

        {/* Interactive SVG Garment Defect Heatmap */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Garment Defect Heatmap (Click to Plot)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedLine} · {viewSide === "front" ? "Front View" : "Back View"} · {filteredDefects.length} plotted points
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(["front", "back"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setViewSide(side)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    viewSide === side
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {side === "front" ? "Front" : "Back"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-6 flex flex-col items-center">
              <div className="w-full max-w-[280px] bg-slate-50 border border-slate-200 rounded-xl p-3">
                <svg
                  viewBox="0 0 100 100"
                  onClick={handleGarmentMapClick}
                  className="w-full h-auto cursor-crosshair select-none"
                  role="img"
                  aria-label="Interactive garment defect heatmap"
                >
                  {/* Garment Silhouette (Polo / Tee / Shirt) */}
                  <path
                    d="M34 12 L42 15 Q50 20 58 15 L66 12 L86 24 L80 42 L70 38 L70 88 L30 88 L30 38 L20 42 L14 24 Z"
                    fill="#ffffff"
                    stroke="#64748b"
                    strokeWidth="1.4"
                  />
                  {/* Collar / Placket / Seam Reference Guides */}
                  {viewSide === "front" ? (
                    <>
                      <path d="M42 15 Q50 23 58 15" fill="none" stroke="#94a3b8" strokeWidth="1" />
                      <line x1="50" y1="20" x2="50" y2="40" stroke="#94a3b8" strokeWidth="0.9" strokeDasharray="2 1.5" />
                    </>
                  ) : (
                    <line x1="30" y1="24" x2="70" y2="24" stroke="#94a3b8" strokeWidth="0.9" strokeDasharray="2 1.5" />
                  )}
                  <line x1="30" y1="83" x2="70" y2="83" stroke="#cbd5e1" strokeWidth="0.8" />

                  {/* Heatmap Density Halos & Markers */}
                  {filteredDefects.map((pt) => {
                    const color =
                      pt.rework_status === "verified"
                        ? "#16a34a"
                        : pt.rework_status === "reworked"
                          ? "#d97706"
                          : "#dc2626";
                    return (
                      <g key={pt.id}>
                        <circle cx={pt.zone_x} cy={pt.zone_y} r="7.5" fill={color} opacity="0.2" />
                        <circle cx={pt.zone_x} cy={pt.zone_y} r="3.4" fill={color} stroke="#ffffff" strokeWidth="0.9" />
                      </g>
                    );
                  })}
                </svg>
              </div>
              <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                <Crosshair className="w-3.5 h-3.5" /> Click anywhere on the garment to plot defect
              </p>
            </div>

            <div className="md:col-span-6 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Active Defect Type</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEFECT_CATALOG.map((d) => (
                    <button
                      key={d.code}
                      type="button"
                      onClick={() => setSelectedDefect(d)}
                      className={`text-left px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        selectedDefect.code === d.code
                          ? "bg-rose-50 border-rose-400 text-rose-800"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {d.code} · {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Responsible Operator</label>
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                  placeholder="Operator name"
                />
              </div>

              <div className="border-t border-slate-100 pt-2.5 space-y-1.5 max-h-48 overflow-y-auto">
                <div className="text-[11px] font-bold text-slate-600">Recent Rework Queue</div>
                {defectPoints.slice(0, 8).map((pt) => (
                  <div
                    key={pt.id}
                    className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {pt.defect_label} · {pt.zone_label}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {pt.line_code} · {pt.operator_name} ({pt.responsible_op_code})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleReworkStep(pt)}
                      className={`px-2 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer border ${
                        pt.rework_status === "verified"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : pt.rework_status === "reworked"
                            ? "bg-amber-50 border-amber-300 text-amber-800"
                            : "bg-rose-50 border-rose-300 text-rose-800"
                      }`}
                    >
                      {pt.rework_status.toUpperCase()}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* End-Line Inspection Log Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">End-Line QC Inspection Register</h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">{qcLogs.length} batches</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-bold">Date / Slot</th>
                <th className="px-4 py-2.5 font-bold">Line</th>
                <th className="px-4 py-2.5 font-bold">Order Ref</th>
                <th className="px-4 py-2.5 font-bold text-right">Inspected</th>
                <th className="px-4 py-2.5 font-bold text-right">Pass</th>
                <th className="px-4 py-2.5 font-bold text-right">Alter</th>
                <th className="px-4 py-2.5 font-bold text-right">Reject</th>
                <th className="px-4 py-2.5 font-bold text-right">DHU %</th>
                <th className="px-4 py-2.5 font-bold text-center">Traffic Light</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {qcLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-slate-700">{log.work_date} · {log.hour_slot}</td>
                  <td className="px-4 py-2.5 font-bold text-slate-900">{log.line_code}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{log.order_ref}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{log.inspected_qty}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">{log.pass_qty}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700 font-semibold">{log.alter_qty}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700 font-semibold">{log.reject_qty}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold">{log.dhu_pct.toFixed(2)}%</td>
                  <td className="px-4 py-2.5 text-center font-bold">
                    <span
                      className={
                        log.traffic_light === "green"
                          ? "text-emerald-700"
                          : log.traffic_light === "yellow"
                            ? "text-amber-700"
                            : "text-rose-700"
                      }
                    >
                      {log.traffic_light.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
