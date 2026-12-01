import React, { useMemo, useState } from "react";
import { Plus, Save, Trash2, AlertTriangle, Users } from "lucide-react";
import { toast } from "sonner";
import {
  mesApi,
  type MesBalancingOp,
  type MesFloorLine,
  type MesLineBalancingLayout,
  type MesOperatorSkill,
} from "../../lib/mesApi";

interface BalancingProps {
  lines: MesFloorLine[];
  layouts: MesLineBalancingLayout[];
  onRefresh: () => Promise<void>;
}

export function MesLineBalancingPanel({ lines, layouts, onRefresh }: BalancingProps) {
  const initialLayout = layouts[0];
  const [lineCode, setLineCode] = useState(initialLayout?.line_code || lines[0]?.line_code || "L-01");
  const [styleNo, setStyleNo] = useState(initialLayout?.style_no || "HM-POLO-882");
  const [orderRef, setOrderRef] = useState(initialLayout?.order_ref || "ORD-2026-HM-410");
  const [ops, setOps] = useState<MesBalancingOp[]>(
    initialLayout?.ops?.length
      ? initialLayout.ops
      : [
          { op_code: "OP-01", op_name: "Shoulder Join", machine_type: "4T-OL", smv: 0.52, operators: 2, capacity_hr: 230.8 },
          { op_code: "OP-02", op_name: "Placket Fuse & Box", machine_type: "SNLS", smv: 1.45, operators: 3, capacity_hr: 124.1 },
          { op_code: "OP-03", op_name: "Collar Attach", machine_type: "SNLS", smv: 1.18, operators: 3, capacity_hr: 152.5 },
        ]
  );
  const [saving, setSaving] = useState(false);

  const computed = useMemo(() => {
    const withCap = ops.map((op) => {
      const safeSmv = Math.max(0.05, Number(op.smv) || 0.5);
      const safeOps = Math.max(1, Math.round(Number(op.operators) || 1));
      const capacity_hr = Math.round(((60 / safeSmv) * safeOps) * 10) / 10;
      return { ...op, smv: safeSmv, operators: safeOps, capacity_hr };
    });
    const totalSmv = Math.round(withCap.reduce((a, b) => a + b.smv, 0) * 100) / 100;
    const totalOperators = withCap.reduce((a, b) => a + b.operators, 0);
    const bottleneck = withCap.reduce(
      (min, item) => (item.capacity_hr < min.capacity_hr ? item : min),
      withCap[0] || { op_code: "-", op_name: "-", capacity_hr: 0 }
    );
    const pitchTime = totalOperators > 0 ? Math.round((totalSmv / totalOperators) * 100) / 100 : 0;
    const sumCaps = withCap.reduce((a, b) => a + b.capacity_hr, 0);
    const balEff = sumCaps > 0 ? Math.round(((bottleneck.capacity_hr * withCap.length) / sumCaps) * 1000) / 10 : 0;
    return { withCap, totalSmv, totalOperators, bottleneck, pitchTime, balEff };
  }, [ops]);

  const updateOpField = (idx: number, field: keyof MesBalancingOp, value: string | number) => {
    setOps((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addOperation = () => {
    const nextIdx = ops.length + 1;
    setOps((prev) => [
      ...prev,
      {
        op_code: `OP-${String(nextIdx).padStart(2, "0")}`,
        op_name: "New Operation",
        machine_type: "SNLS",
        smv: 0.85,
        operators: 2,
        capacity_hr: 141.2,
      },
    ]);
  };

  const removeOperation = (idx: number) => {
    if (ops.length <= 1) return;
    setOps((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveLayout = async () => {
    setSaving(true);
    try {
      const matchedLine = lines.find((l) => l.line_code === lineCode);
      await mesApi.saveBalancing({
        id: initialLayout?.id,
        line_id: matchedLine?.id || "LINE-A01",
        line_code: lineCode,
        order_ref: orderRef,
        style_no: styleNo,
        ops: computed.withCap,
      });
      toast.success(`Saved Line Balancing layout for ${lineCode} (Cap: ${Math.floor(computed.bottleneck.capacity_hr)} pcs/hr)`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save balancing layout");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Balancing Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Total Style SMV</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {computed.totalSmv.toFixed(2)} <span className="text-xs font-normal text-slate-500">min</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Allocated Manpower</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {computed.totalOperators} <span className="text-xs font-normal text-slate-500">ops</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Line Capacity / Hr</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {Math.floor(computed.bottleneck.capacity_hr)} <span className="text-xs font-normal text-slate-500">pcs</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 font-medium">Balance Efficiency</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {computed.balEff.toFixed(1)}%
          </div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-rose-700 font-semibold flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Bottleneck Station
          </div>
          <div className="text-sm font-bold text-rose-900 mt-1 truncate">
            {computed.bottleneck.op_code} · {computed.bottleneck.op_name}
          </div>
          <div className="text-[11px] font-mono text-rose-700 tabular-nums">
            Pitch: {computed.pitchTime}m · Cap: {computed.bottleneck.capacity_hr}/hr
          </div>
        </div>
      </div>

      {/* Operation Allocation Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={lineCode}
              onChange={(e) => setLineCode(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-900"
            >
              {lines.map((l) => (
                <option key={l.id} value={l.line_code}>{l.line_code} · {l.floor_name}</option>
              ))}
            </select>
            <input
              type="text"
              value={styleNo}
              onChange={(e) => setStyleNo(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-900 w-36"
              placeholder="Style No"
            />
            <input
              type="text"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900 w-44"
              placeholder="Order Ref"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addOperation}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Operation
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveLayout}
              className="px-4 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Layout"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-bold w-24">Op Code</th>
                <th className="px-4 py-2.5 font-bold">Operation Breakdown</th>
                <th className="px-4 py-2.5 font-bold w-32">Machine Type</th>
                <th className="px-4 py-2.5 font-bold text-right w-28">SMV (min)</th>
                <th className="px-4 py-2.5 font-bold text-right w-28">Operators</th>
                <th className="px-4 py-2.5 font-bold text-right w-32">Capacity / Hr</th>
                <th className="px-4 py-2.5 font-bold w-40">Load Visual</th>
                <th className="px-3 py-2.5 text-center w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {computed.withCap.map((op, idx) => {
                const isBottleneck = op.op_code === computed.bottleneck.op_code && op.capacity_hr === computed.bottleneck.capacity_hr;
                const maxCap = Math.max(...computed.withCap.map((o) => o.capacity_hr), 1);
                const widthPct = Math.round((op.capacity_hr / maxCap) * 100);
                return (
                  <tr key={`${op.op_code}-${idx}`} className={isBottleneck ? "bg-rose-50/70" : "hover:bg-slate-50"}>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={op.op_code}
                        onChange={(e) => updateOpField(idx, "op_code", e.target.value)}
                        className="w-20 px-2 py-1 rounded border border-slate-300 font-mono text-xs bg-white"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={op.op_name}
                        onChange={(e) => updateOpField(idx, "op_name", e.target.value)}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs font-medium bg-white"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={op.machine_type}
                        onChange={(e) => updateOpField(idx, "machine_type", e.target.value)}
                        className="w-28 px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        type="number"
                        step="0.05"
                        min="0.05"
                        value={op.smv}
                        onChange={(e) => updateOpField(idx, "smv", Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded border border-slate-300 font-mono tabular-nums text-right bg-white"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        type="number"
                        min="1"
                        value={op.operators}
                        onChange={(e) => updateOpField(idx, "operators", Number(e.target.value))}
                        className="w-16 px-2 py-1 rounded border border-slate-300 font-mono tabular-nums text-right bg-white"
                      />
                    </td>
                    <td className={`px-4 py-2 text-right font-mono tabular-nums font-bold ${isBottleneck ? "text-rose-700" : "text-slate-900"}`}>
                      {op.capacity_hr.toFixed(1)} {isBottleneck ? "(BN)" : ""}
                    </td>
                    <td className="px-4 py-2">
                      <div className="w-full h-2.5 bg-slate-200 rounded overflow-hidden">
                        <div
                          className={isBottleneck ? "h-full bg-rose-600" : "h-full bg-blue-600"}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeOperation(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remove operation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

interface SkillsProps {
  lines: MesFloorLine[];
  skills: MesOperatorSkill[];
  onRefresh: () => Promise<void>;
}

export function MesSkillMatrixPanel({ lines, skills, onRefresh }: SkillsProps) {
  const [gradeFilter, setGradeFilter] = useState<string>("ALL");
  const [form, setForm] = useState({
    operator_id: "",
    operator_name: "",
    line_code: lines[0]?.line_code || "L-01",
    machine_type: "SNLS",
    op_code: "OP-02",
    op_name: "Collar Attach",
    rated_smv: 0.85,
    avg_efficiency_pct: 86,
    multi_skill_count: 3,
  });
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () => (gradeFilter === "ALL" ? skills : skills.filter((s) => s.skill_grade === gradeFilter)),
    [skills, gradeFilter]
  );

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.operator_name.trim()) {
      toast.error("Operator name is required");
      return;
    }
    setSaving(true);
    try {
      await mesApi.saveSkill(form);
      toast.success(`Skill profile saved for ${form.operator_name}`);
      setForm((prev) => ({ ...prev, operator_id: "", operator_name: "" }));
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Could not save skill profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Add / Evaluate Operator Skill Form */}
      <form
        onSubmit={handleSaveSkill}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Operator Name</label>
          <input
            type="text"
            value={form.operator_name}
            onChange={(e) => setForm({ ...form, operator_name: e.target.value })}
            placeholder="e.g. Shirin Akter"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
            required
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Line & Machine</label>
          <div className="flex gap-1.5">
            <select
              value={form.line_code}
              onChange={(e) => setForm({ ...form, line_code: e.target.value })}
              className="w-24 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white"
            >
              {lines.map((l) => (
                <option key={l.id} value={l.line_code}>{l.line_code}</option>
              ))}
            </select>
            <select
              value={form.machine_type}
              onChange={(e) => setForm({ ...form, machine_type: e.target.value })}
              className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white"
            >
              {["SNLS", "4T-OL", "Flatlock", "FOA", "Auto-Pocket", "Kansai", "BH/BA"].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Primary Operation</label>
          <input
            type="text"
            value={form.op_name}
            onChange={(e) => setForm({ ...form, op_name: e.target.value })}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Avg Eff %</label>
            <input
              type="number"
              min={10}
              max={150}
              step="0.5"
              value={form.avg_efficiency_pct}
              onChange={(e) => setForm({ ...form, avg_efficiency_pct: Number(e.target.value) })}
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Multi-Ops</label>
            <input
              type="number"
              min={1}
              max={15}
              value={form.multi_skill_count}
              onChange={(e) => setForm({ ...form, multi_skill_count: Number(e.target.value) })}
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Users className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Record Skill"}
        </button>
      </form>

      {/* Skill Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">Operator Skill Matrix & Grade Directory</h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {["ALL", "A", "B", "C", "Trainee"].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  gradeFilter === g ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {g === "ALL" ? "All Grades" : `Grade ${g}`}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-bold">Operator ID</th>
                <th className="px-4 py-2.5 font-bold">Name</th>
                <th className="px-4 py-2.5 font-bold">Line</th>
                <th className="px-4 py-2.5 font-bold">Machine</th>
                <th className="px-4 py-2.5 font-bold">Operation</th>
                <th className="px-4 py-2.5 font-bold text-right">Rated SMV</th>
                <th className="px-4 py-2.5 font-bold text-right">Avg Eff %</th>
                <th className="px-4 py-2.5 font-bold text-center">Multi-Skill</th>
                <th className="px-4 py-2.5 font-bold text-center">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-slate-600">{s.operator_id}</td>
                  <td className="px-4 py-2.5 font-bold text-slate-900">{s.operator_name}</td>
                  <td className="px-4 py-2.5 font-semibold text-slate-700">{s.line_code}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{s.machine_type}</td>
                  <td className="px-4 py-2.5 text-slate-800">{s.op_code} · {s.op_name}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s.rated_smv.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                    {s.avg_efficiency_pct.toFixed(1)}%
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono tabular-nums">{s.multi_skill_count} ops</td>
                  <td className="px-4 py-2.5 text-center font-bold">
                    <span
                      className={
                        s.skill_grade === "A"
                          ? "text-emerald-700"
                          : s.skill_grade === "B"
                            ? "text-blue-700"
                            : s.skill_grade === "C"
                              ? "text-amber-700"
                              : "text-rose-700"
                      }
                    >
                      Grade {s.skill_grade}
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
