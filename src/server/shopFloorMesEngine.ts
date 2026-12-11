/**
 * Smart Shop-Floor MES Engine (Garments Production Execution System)
 *
 * 12 Normalized Collections (SQLite / Turso / CockroachDB / Supabase compatible):
 *  1. mes_floors_lines
 *  2. mes_iot_devices
 *  3. mes_cut_bundles            (preserves first_recv_at & last_delivery_at)
 *  4. mes_kanban_requisitions
 *  5. mes_andon_alerts
 *  6. mes_inline_hourly_logs
 *  7. mes_npt_events
 *  8. mes_operator_skills
 *  9. mes_line_balancing_layouts
 * 10. mes_endline_qc_logs
 * 11. mes_qc_defect_points       (garment front/back X-Y coordinates for heatmap)
 * 12. mes_finishing_outputs      (cut-to-pack variance reconciliation)
 */
import crypto from "node:crypto";
import type { DatabaseAdapter } from "./db/index.js";

export const MES_COLLECTIONS = {
  LINES: "mes_floors_lines",
  IOT_DEVICES: "mes_iot_devices",
  CUT_BUNDLES: "mes_cut_bundles",
  KANBAN_REQS: "mes_kanban_requisitions",
  ANDON_ALERTS: "mes_andon_alerts",
  INLINE_HOURLY: "mes_inline_hourly_logs",
  NPT_EVENTS: "mes_npt_events",
  OPERATOR_SKILLS: "mes_operator_skills",
  BALANCING_LAYOUTS: "mes_line_balancing_layouts",
  ENDLINE_QC: "mes_endline_qc_logs",
  QC_DEFECTS: "mes_qc_defect_points",
  FINISHING: "mes_finishing_outputs",
} as const;

export interface MesFloorLine {
  id: string;
  unit_id: string;
  floor_name: string;
  line_code: string;
  active_order_ref: string;
  buyer: string;
  style_no: string;
  target_smv: number;
  hourly_target: number;
  manpower_plan: number;
  wip_cap_pcs: number;
  current_wip_pcs: number;
  status: "running" | "changeover" | "idle";
  updated_at: string;
}

export interface MesIotDevice {
  id: string;
  device_uid: string;
  machine_id: string;
  machine_type: string;
  line_id: string;
  line_code: string;
  workstation_no: number;
  op_code: string;
  op_name: string;
  operator_name: string;
  state: "running" | "idle" | "breakdown" | "offline";
  stitch_count_today: number;
  cycle_sec: number;
  last_heartbeat_at: string;
}

export interface MesCutBundle {
  id: string;
  bundle_qr: string;
  order_ref: string;
  buyer: string;
  style_no: string;
  lay_no: string;
  color: string;
  size: string;
  shade_band: string;
  cut_qty: number;
  marker_eff_pct: number;
  current_stage: "cut_ready" | "kanban_issued" | "in_sewing" | "endline_qc" | "finishing" | "packed";
  first_recv_at: string;
  last_delivery_at: string;
}

export interface MesKanbanRequisition {
  id: string;
  req_no: string;
  line_id: string;
  line_code: string;
  order_ref: string;
  bundle_qr: string;
  item_desc: string;
  req_qty: number;
  wip_cap_qty: number;
  status: "requested" | "approved" | "issued" | "received" | "rejected";
  requested_by: string;
  approved_by: string;
  requested_at: string;
  issued_at: string;
}

export interface MesAndonAlert {
  id: string;
  alert_type: "input" | "quality" | "maintenance";
  severity: "amber" | "red";
  line_id: string;
  line_code: string;
  workstation_no: number;
  machine_id: string;
  issue_summary: string;
  triggered_by: string;
  triggered_at: string;
  ack_at: string;
  ack_by: string;
  resolved_at: string;
  resolved_by: string;
  mttr_mins: number;
  root_cause: string;
  status: "open" | "acknowledged" | "resolved";
}

export interface MesInlineHourlyLog {
  id: string;
  work_date: string;
  hour_slot: string;
  line_id: string;
  line_code: string;
  order_ref: string;
  op_code: string;
  smv: number;
  manpower: number;
  output_pcs: number;
  target_pcs: number;
  efficiency_pct: number;
  logged_by: string;
  created_at: string;
}

export interface MesNptEvent {
  id: string;
  work_date: string;
  line_id: string;
  line_code: string;
  machine_id: string;
  operator_name: string;
  reason_code: "material_wait" | "machine_down" | "style_change" | "power" | "qc_hold" | "absent";
  start_at: string;
  end_at: string;
  lost_mins: number;
  status: "active" | "closed";
  notes: string;
}

export interface MesOperatorSkill {
  id: string;
  operator_id: string;
  operator_name: string;
  line_code: string;
  machine_type: string;
  op_code: string;
  op_name: string;
  rated_smv: number;
  avg_efficiency_pct: number;
  skill_grade: "A" | "B" | "C" | "Trainee";
  multi_skill_count: number;
  last_evaluated_at: string;
}

export interface MesBalancingOp {
  op_code: string;
  op_name: string;
  machine_type: string;
  smv: number;
  operators: number;
  capacity_hr: number;
}

export interface MesLineBalancingLayout {
  id: string;
  order_ref: string;
  style_no: string;
  line_id: string;
  line_code: string;
  version: number;
  total_smv: number;
  total_operators: number;
  bottleneck_op: string;
  line_capacity_hr: number;
  balance_efficiency_pct: number;
  ops: MesBalancingOp[];
  updated_at: string;
  updated_by: string;
}

export interface MesEndlineQcLog {
  id: string;
  work_date: string;
  hour_slot: string;
  line_id: string;
  line_code: string;
  order_ref: string;
  bundle_qr: string;
  inspector: string;
  inspected_qty: number;
  pass_qty: number;
  alter_qty: number;
  reject_qty: number;
  dhu_pct: number;
  traffic_light: "green" | "yellow" | "red";
  created_at: string;
}

export interface MesQcDefectPoint {
  id: string;
  qc_log_id: string;
  line_code: string;
  order_ref: string;
  defect_code: string;
  defect_label: string;
  garment_view: "front" | "back";
  zone_label: string;
  zone_x: number;
  zone_y: number;
  responsible_op_code: string;
  operator_name: string;
  rework_status: "open" | "reworked" | "verified";
  created_at: string;
}

export interface MesFinishingOutput {
  id: string;
  work_date: string;
  order_ref: string;
  buyer: string;
  style_no: string;
  stage: "thread_trim" | "iron" | "metal_check" | "poly" | "carton";
  input_qty: number;
  output_qty: number;
  reject_qty: number;
  cut_qty_ref: number;
  cut_to_pack_variance_pct: number;
  first_recv_at: string;
  last_delivery_at: string;
  logged_by: string;
}

function cleanStr(val: unknown, maxLen = 120): string {
  return String(val ?? "").trim().slice(0, maxLen);
}

function cleanNum(val: unknown, fallback = 0, min = 0, max = 1_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function computeTrafficLight(dhuPct: number): "green" | "yellow" | "red" {
  if (dhuPct <= 3.0) return "green";
  if (dhuPct <= 6.0) return "yellow";
  return "red";
}

export function computeBalancingMetrics(ops: Array<{ op_code: string; op_name: string; machine_type: string; smv: number; operators: number }>) {
  const normalized: MesBalancingOp[] = ops.map((op) => {
    const smv = cleanNum(op.smv, 0.5, 0.05, 60);
    const operators = Math.max(1, Math.round(cleanNum(op.operators, 1, 1, 50)));
    const capacity_hr = Math.round(((60 / smv) * operators) * 10) / 10;
    return {
      op_code: cleanStr(op.op_code, 24) || "OP-01",
      op_name: cleanStr(op.op_name, 80) || "Operation",
      machine_type: cleanStr(op.machine_type, 40) || "SNLS",
      smv,
      operators,
      capacity_hr,
    };
  });

  if (normalized.length === 0) {
    return {
      ops: [],
      total_smv: 0,
      total_operators: 0,
      bottleneck_op: "-",
      line_capacity_hr: 0,
      balance_efficiency_pct: 0,
    };
  }

  const total_smv = Math.round(normalized.reduce((acc, o) => acc + o.smv, 0) * 100) / 100;
  const total_operators = normalized.reduce((acc, o) => acc + o.operators, 0);
  const bottleneck = normalized.reduce((min, o) => (o.capacity_hr < min.capacity_hr ? o : min), normalized[0]);
  const line_capacity_hr = Math.floor(bottleneck.capacity_hr);
  const theoreticalTotalCap = normalized.reduce((acc, o) => acc + o.capacity_hr, 0);
  const balance_efficiency_pct =
    theoreticalTotalCap > 0
      ? Math.round(((bottleneck.capacity_hr * normalized.length) / theoreticalTotalCap) * 1000) / 10
      : 0;

  return {
    ops: normalized,
    total_smv,
    total_operators,
    bottleneck_op: `${bottleneck.op_code} (${bottleneck.op_name})`,
    line_capacity_hr,
    balance_efficiency_pct,
  };
}

let seedDone = false;

export async function ensureMesSeedData(db: DatabaseAdapter): Promise<void> {
  if (seedDone) return;
  const existingLines = await db.getDocs(MES_COLLECTIONS.LINES).catch(() => []);
  if (existingLines.length > 0) {
    seedDone = true;
    return;
  }

  const now = new Date().toISOString();
  const today = todayIso();

  const lines: MesFloorLine[] = [
    {
      id: "LINE-A01",
      unit_id: "garments",
      floor_name: "Floor A (Knit)",
      line_code: "L-01",
      active_order_ref: "ORD-2026-HM-410",
      buyer: "H&M",
      style_no: "HM-POLO-882",
      target_smv: 11.4,
      hourly_target: 140,
      manpower_plan: 32,
      wip_cap_pcs: 420,
      current_wip_pcs: 360,
      status: "running",
      updated_at: now,
    },
    {
      id: "LINE-A02",
      unit_id: "garments",
      floor_name: "Floor A (Knit)",
      line_code: "L-02",
      active_order_ref: "ORD-2026-ZR-219",
      buyer: "Zara",
      style_no: "ZR-TEE-114",
      target_smv: 8.2,
      hourly_target: 185,
      manpower_plan: 28,
      wip_cap_pcs: 500,
      current_wip_pcs: 190,
      status: "running",
      updated_at: now,
    },
    {
      id: "LINE-B01",
      unit_id: "garments",
      floor_name: "Floor B (Denim)",
      line_code: "L-03",
      active_order_ref: "ORD-2026-CA-507",
      buyer: "C&A",
      style_no: "CA-5PKT-901",
      target_smv: 21.6,
      hourly_target: 95,
      manpower_plan: 42,
      wip_cap_pcs: 320,
      current_wip_pcs: 305,
      status: "running",
      updated_at: now,
    },
    {
      id: "LINE-B02",
      unit_id: "garments",
      floor_name: "Floor B (Denim)",
      line_code: "L-04",
      active_order_ref: "ORD-2026-NX-332",
      buyer: "Next",
      style_no: "NX-CHINO-440",
      target_smv: 19.5,
      hourly_target: 105,
      manpower_plan: 38,
      wip_cap_pcs: 350,
      current_wip_pcs: 120,
      status: "changeover",
      updated_at: now,
    },
  ];

  const devices: MesIotDevice[] = [
    { id: "IOT-01", device_uid: "ESP32-L01-WS01", machine_id: "JUKI-DDL-8700-01", machine_type: "SNLS", line_id: "LINE-A01", line_code: "L-01", workstation_no: 1, op_code: "OP-01", op_name: "Shoulder Join", operator_name: "Nasrin Akter", state: "running", stitch_count_today: 42850, cycle_sec: 22, last_heartbeat_at: now },
    { id: "IOT-02", device_uid: "ESP32-L01-WS02", machine_id: "JUKI-MO-6714-04", machine_type: "4T-OL", line_id: "LINE-A01", line_code: "L-01", workstation_no: 2, op_code: "OP-02", op_name: "Collar Attach", operator_name: "Ruma Begum", state: "running", stitch_count_today: 39120, cycle_sec: 31, last_heartbeat_at: now },
    { id: "IOT-03", device_uid: "ESP32-L01-WS03", machine_id: "BROTHER-S7300-09", machine_type: "SNLS", line_id: "LINE-A01", line_code: "L-01", workstation_no: 3, op_code: "OP-03", op_name: "Placket Topstitch", operator_name: "Kamrul Hasan", state: "breakdown", stitch_count_today: 24500, cycle_sec: 38, last_heartbeat_at: now },
    { id: "IOT-04", device_uid: "ESP32-L01-WS04", machine_id: "PEGASUS-W500-02", machine_type: "Flatlock", line_id: "LINE-A01", line_code: "L-01", workstation_no: 4, op_code: "OP-04", op_name: "Sleeve & Bottom Hem", operator_name: "Salma Khatun", state: "running", stitch_count_today: 46100, cycle_sec: 24, last_heartbeat_at: now },
    { id: "IOT-05", device_uid: "ESP32-L02-WS01", machine_id: "JUKI-MO-6714-12", machine_type: "4T-OL", line_id: "LINE-A02", line_code: "L-02", workstation_no: 1, op_code: "OP-01", op_name: "Neck Rib Join", operator_name: "Farjana Yasmin", state: "running", stitch_count_today: 51200, cycle_sec: 19, last_heartbeat_at: now },
    { id: "IOT-06", device_uid: "ESP32-L02-WS02", machine_id: "PEGASUS-W500-07", machine_type: "Flatlock", line_id: "LINE-A02", line_code: "L-02", workstation_no: 2, op_code: "OP-02", op_name: "Side Seam Close", operator_name: "Mizanur Rahman", state: "idle", stitch_count_today: 31400, cycle_sec: 26, last_heartbeat_at: now },
    { id: "IOT-07", device_uid: "ESP32-L03-WS01", machine_id: "BROTHER-BAS-311-01", machine_type: "Auto-Pocket", line_id: "LINE-B01", line_code: "L-03", workstation_no: 1, op_code: "OP-05", op_name: "Back Pocket Setter", operator_name: "Sohag Mia", state: "running", stitch_count_today: 28900, cycle_sec: 44, last_heartbeat_at: now },
    { id: "IOT-08", device_uid: "ESP32-L03-WS02", machine_id: "JUKI-MS-1261-03", machine_type: "FOA", line_id: "LINE-B01", line_code: "L-03", workstation_no: 2, op_code: "OP-06", op_name: "Inseam Feed-off-Arm", operator_name: "Jannat Ara", state: "running", stitch_count_today: 33100, cycle_sec: 41, last_heartbeat_at: now },
  ];

  const bundles: MesCutBundle[] = [
    { id: "BND-1001", bundle_qr: "QR-CUT-410-001", order_ref: "ORD-2026-HM-410", buyer: "H&M", style_no: "HM-POLO-882", lay_no: "LAY-014", color: "Navy", size: "M", shade_band: "A1", cut_qty: 240, marker_eff_pct: 86.4, current_stage: "in_sewing", first_recv_at: now, last_delivery_at: now },
    { id: "BND-1002", bundle_qr: "QR-CUT-410-002", order_ref: "ORD-2026-HM-410", buyer: "H&M", style_no: "HM-POLO-882", lay_no: "LAY-014", color: "Navy", size: "L", shade_band: "A1", cut_qty: 240, marker_eff_pct: 86.4, current_stage: "kanban_issued", first_recv_at: now, last_delivery_at: now },
    { id: "BND-1003", bundle_qr: "QR-CUT-219-001", order_ref: "ORD-2026-ZR-219", buyer: "Zara", style_no: "ZR-TEE-114", lay_no: "LAY-021", color: "Optic White", size: "S", shade_band: "B2", cut_qty: 300, marker_eff_pct: 88.1, current_stage: "cut_ready", first_recv_at: now, last_delivery_at: now },
    { id: "BND-1004", bundle_qr: "QR-CUT-507-001", order_ref: "ORD-2026-CA-507", buyer: "C&A", style_no: "CA-5PKT-901", lay_no: "LAY-009", color: "Indigo Raw", size: "32", shade_band: "D1", cut_qty: 180, marker_eff_pct: 83.7, current_stage: "endline_qc", first_recv_at: now, last_delivery_at: now },
  ];

  const kanbanReqs: MesKanbanRequisition[] = [
    { id: "KBN-201", req_no: "REQ-L01-081", line_id: "LINE-A01", line_code: "L-01", order_ref: "ORD-2026-HM-410", bundle_qr: "QR-CUT-410-002", item_desc: "Navy Size-L Cut Panel + Collar Rib", req_qty: 240, wip_cap_qty: 420, status: "approved", requested_by: "Line Chief L-01", approved_by: "IE Supervisor", requested_at: now, issued_at: "" },
    { id: "KBN-202", req_no: "REQ-L02-082", line_id: "LINE-A02", line_code: "L-02", order_ref: "ORD-2026-ZR-219", bundle_qr: "QR-CUT-219-001", item_desc: "Optic White Size-S Bundle + Care Label", req_qty: 300, wip_cap_qty: 500, status: "requested", requested_by: "Line Chief L-02", approved_by: "", requested_at: now, issued_at: "" },
    { id: "KBN-203", req_no: "REQ-L03-083", line_id: "LINE-B01", line_code: "L-03", order_ref: "ORD-2026-CA-507", bundle_qr: "QR-CUT-507-001", item_desc: "Indigo 32 Cut Panel + YKK Brass Zip", req_qty: 180, wip_cap_qty: 320, status: "issued", requested_by: "Line Chief L-03", approved_by: "Store Lead", requested_at: now, issued_at: now },
  ];

  const andonAlerts: MesAndonAlert[] = [
    { id: "AND-301", alert_type: "maintenance", severity: "red", line_id: "LINE-A01", line_code: "L-01", workstation_no: 3, machine_id: "BROTHER-S7300-09", issue_summary: "Thread trimmer knife jamming on Placket Topstitch", triggered_by: "Kamrul Hasan", triggered_at: now, ack_at: now, ack_by: "Mechanic Rafiq", resolved_at: "", resolved_by: "", mttr_mins: 0, root_cause: "", status: "acknowledged" },
    { id: "AND-302", alert_type: "input", severity: "amber", line_id: "LINE-A02", line_code: "L-02", workstation_no: 1, machine_id: "FEED-POINT-L02", issue_summary: "Line WIP below 40% threshold — requesting bundle QR-CUT-219-001", triggered_by: "Line Chief L-02", triggered_at: now, ack_at: "", ack_by: "", resolved_at: "", resolved_by: "", mttr_mins: 0, root_cause: "", status: "open" },
    { id: "AND-303", alert_type: "quality", severity: "amber", line_id: "LINE-B01", line_code: "L-03", workstation_no: 2, machine_id: "JUKI-MS-1261-03", issue_summary: "Skip stitch spike detected at Inseam FOA (2 consecutive pcs)", triggered_by: "End-Line QA", triggered_at: now, ack_at: now, ack_by: "QA Incharge", resolved_at: now, resolved_by: "Mechanic Kabir", mttr_mins: 11, root_cause: "Looper timing recalibrated & needle replaced", status: "resolved" },
  ];

  const hourlyLogs: MesInlineHourlyLog[] = [
    { id: "HRL-401", work_date: today, hour_slot: "H1 (08-09)", line_id: "LINE-A01", line_code: "L-01", order_ref: "ORD-2026-HM-410", op_code: "END-OUT", smv: 11.4, manpower: 32, output_pcs: 132, target_pcs: 140, efficiency_pct: 78.4, logged_by: "IE Floor", created_at: now },
    { id: "HRL-402", work_date: today, hour_slot: "H2 (09-10)", line_id: "LINE-A01", line_code: "L-01", order_ref: "ORD-2026-HM-410", op_code: "END-OUT", smv: 11.4, manpower: 32, output_pcs: 146, target_pcs: 140, efficiency_pct: 86.7, logged_by: "IE Floor", created_at: now },
    { id: "HRL-403", work_date: today, hour_slot: "H3 (10-11)", line_id: "LINE-A01", line_code: "L-01", order_ref: "ORD-2026-HM-410", op_code: "END-OUT", smv: 11.4, manpower: 32, output_pcs: 128, target_pcs: 140, efficiency_pct: 76.0, logged_by: "IE Floor", created_at: now },
    { id: "HRL-404", work_date: today, hour_slot: "H1 (08-09)", line_id: "LINE-A02", line_code: "L-02", order_ref: "ORD-2026-ZR-219", op_code: "END-OUT", smv: 8.2, manpower: 28, output_pcs: 178, target_pcs: 185, efficiency_pct: 86.9, logged_by: "IE Floor", created_at: now },
    { id: "HRL-405", work_date: today, hour_slot: "H2 (09-10)", line_id: "LINE-A02", line_code: "L-02", order_ref: "ORD-2026-ZR-219", op_code: "END-OUT", smv: 8.2, manpower: 28, output_pcs: 192, target_pcs: 185, efficiency_pct: 93.7, logged_by: "IE Floor", created_at: now },
    { id: "HRL-406", work_date: today, hour_slot: "H1 (08-09)", line_id: "LINE-B01", line_code: "L-03", order_ref: "ORD-2026-CA-507", op_code: "END-OUT", smv: 21.6, manpower: 42, output_pcs: 91, target_pcs: 95, efficiency_pct: 78.0, logged_by: "IE Floor", created_at: now },
    { id: "HRL-407", work_date: today, hour_slot: "H2 (09-10)", line_id: "LINE-B01", line_code: "L-03", order_ref: "ORD-2026-CA-507", op_code: "END-OUT", smv: 21.6, manpower: 42, output_pcs: 97, target_pcs: 95, efficiency_pct: 83.1, logged_by: "IE Floor", created_at: now },
  ];

  const nptEvents: MesNptEvent[] = [
    { id: "NPT-501", work_date: today, line_id: "LINE-A01", line_code: "L-01", machine_id: "BROTHER-S7300-09", operator_name: "Kamrul Hasan", reason_code: "machine_down", start_at: now, end_at: "", lost_mins: 18, status: "active", notes: "Thread trimmer knife stuck; mechanic assigned" },
    { id: "NPT-502", work_date: today, line_id: "LINE-A02", line_code: "L-02", machine_id: "PEGASUS-W500-07", operator_name: "Mizanur Rahman", reason_code: "material_wait", start_at: now, end_at: now, lost_mins: 14, status: "closed", notes: "Waiting for Size-S rib bundle from KANBAN input" },
    { id: "NPT-503", work_date: today, line_id: "LINE-B02", line_code: "L-04", machine_id: "LINE-WIDE", operator_name: "Line L-04 Team", reason_code: "style_change", start_at: now, end_at: now, lost_mins: 35, status: "closed", notes: "Folder & gauge changeover for NX-CHINO-440" },
  ];

  const skills: MesOperatorSkill[] = [
    { id: "SKL-601", operator_id: "OPR-101", operator_name: "Nasrin Akter", line_code: "L-01", machine_type: "SNLS", op_code: "OP-01", op_name: "Shoulder Join", rated_smv: 0.48, avg_efficiency_pct: 94.2, skill_grade: "A", multi_skill_count: 4, last_evaluated_at: today },
    { id: "SKL-602", operator_id: "OPR-102", operator_name: "Ruma Begum", line_code: "L-01", machine_type: "4T-OL", op_code: "OP-02", op_name: "Collar Attach", rated_smv: 0.86, avg_efficiency_pct: 88.5, skill_grade: "A", multi_skill_count: 3, last_evaluated_at: today },
    { id: "SKL-603", operator_id: "OPR-103", operator_name: "Kamrul Hasan", line_code: "L-01", machine_type: "SNLS", op_code: "OP-03", op_name: "Placket Topstitch", rated_smv: 1.25, avg_efficiency_pct: 79.4, skill_grade: "B", multi_skill_count: 2, last_evaluated_at: today },
    { id: "SKL-604", operator_id: "OPR-104", operator_name: "Salma Khatun", line_code: "L-01", machine_type: "Flatlock", op_code: "OP-04", op_name: "Sleeve & Bottom Hem", rated_smv: 0.62, avg_efficiency_pct: 91.0, skill_grade: "A", multi_skill_count: 3, last_evaluated_at: today },
    { id: "SKL-605", operator_id: "OPR-105", operator_name: "Farjana Yasmin", line_code: "L-02", machine_type: "4T-OL", op_code: "OP-01", op_name: "Neck Rib Join", rated_smv: 0.55, avg_efficiency_pct: 86.1, skill_grade: "A", multi_skill_count: 3, last_evaluated_at: today },
    { id: "SKL-606", operator_id: "OPR-106", operator_name: "Mizanur Rahman", line_code: "L-02", machine_type: "Flatlock", op_code: "OP-02", op_name: "Side Seam Close", rated_smv: 0.72, avg_efficiency_pct: 71.8, skill_grade: "C", multi_skill_count: 1, last_evaluated_at: today },
    { id: "SKL-607", operator_id: "OPR-107", operator_name: "Sohag Mia", line_code: "L-03", machine_type: "Auto-Pocket", op_code: "OP-05", op_name: "Back Pocket Setter", rated_smv: 1.15, avg_efficiency_pct: 90.4, skill_grade: "A", multi_skill_count: 4, last_evaluated_at: today },
    { id: "SKL-608", operator_id: "OPR-108", operator_name: "Jannat Ara", line_code: "L-03", machine_type: "FOA", op_code: "OP-06", op_name: "Inseam Feed-off-Arm", rated_smv: 1.32, avg_efficiency_pct: 82.6, skill_grade: "B", multi_skill_count: 2, last_evaluated_at: today },
  ];

  const baseBalancingOps = [
    { op_code: "OP-01", op_name: "Shoulder Join", machine_type: "4T-OL", smv: 0.52, operators: 2 },
    { op_code: "OP-02", op_name: "Placket Fuse & Box", machine_type: "SNLS", smv: 1.45, operators: 3 },
    { op_code: "OP-03", op_name: "Collar Attach & Tape", machine_type: "SNLS", smv: 1.18, operators: 3 },
    { op_code: "OP-04", op_name: "Sleeve Attach", machine_type: "4T-OL", smv: 0.94, operators: 2 },
    { op_code: "OP-05", op_name: "Side Seam Close", machine_type: "4T-OL", smv: 1.05, operators: 3 },
    { op_code: "OP-06", op_name: "Sleeve & Bottom Hem", machine_type: "Flatlock", smv: 0.85, operators: 2 },
    { op_code: "OP-07", op_name: "Buttonhole & Button Attach", machine_type: "Auto-BH/BA", smv: 0.78, operators: 2 },
  ];
  const calcBal = computeBalancingMetrics(baseBalancingOps);

  const balancingLayouts: MesLineBalancingLayout[] = [
    {
      id: "BAL-701",
      order_ref: "ORD-2026-HM-410",
      style_no: "HM-POLO-882",
      line_id: "LINE-A01",
      line_code: "L-01",
      version: 1,
      ...calcBal,
      updated_at: now,
      updated_by: "IE Lead",
    },
  ];

  const qcLogs: MesEndlineQcLog[] = [
    { id: "QC-801", work_date: today, hour_slot: "H2 (09-10)", line_id: "LINE-A01", line_code: "L-01", order_ref: "ORD-2026-HM-410", bundle_qr: "QR-CUT-410-001", inspector: "QA Shila", inspected_qty: 146, pass_qty: 139, alter_qty: 6, reject_qty: 1, dhu_pct: 4.79, traffic_light: "yellow", created_at: now },
    { id: "QC-802", work_date: today, hour_slot: "H2 (09-10)", line_id: "LINE-A02", line_code: "L-02", order_ref: "ORD-2026-ZR-219", bundle_qr: "QR-CUT-219-001", inspector: "QA Tania", inspected_qty: 192, pass_qty: 188, alter_qty: 4, reject_qty: 0, dhu_pct: 2.08, traffic_light: "green", created_at: now },
    { id: "QC-803", work_date: today, hour_slot: "H2 (09-10)", line_id: "LINE-B01", line_code: "L-03", order_ref: "ORD-2026-CA-507", bundle_qr: "QR-CUT-507-001", inspector: "QA Mahmud", inspected_qty: 97, pass_qty: 89, alter_qty: 6, reject_qty: 2, dhu_pct: 8.25, traffic_light: "red", created_at: now },
  ];

  const defectPoints: MesQcDefectPoint[] = [
    { id: "DEF-901", qc_log_id: "QC-801", line_code: "L-01", order_ref: "ORD-2026-HM-410", defect_code: "D-01", defect_label: "Skip Stitch", garment_view: "front", zone_label: "Placket / Center Front", zone_x: 50, zone_y: 34, responsible_op_code: "OP-03", operator_name: "Kamrul Hasan", rework_status: "open", created_at: now },
    { id: "DEF-902", qc_log_id: "QC-801", line_code: "L-01", order_ref: "ORD-2026-HM-410", defect_code: "D-02", defect_label: "Puckering", garment_view: "front", zone_label: "Collar / Neckline", zone_x: 50, zone_y: 17, responsible_op_code: "OP-02", operator_name: "Ruma Begum", rework_status: "reworked", created_at: now },
    { id: "DEF-903", qc_log_id: "QC-801", line_code: "L-01", order_ref: "ORD-2026-HM-410", defect_code: "D-04", defect_label: "Uneven Hem", garment_view: "front", zone_label: "Bottom Hem", zone_x: 52, zone_y: 84, responsible_op_code: "OP-04", operator_name: "Salma Khatun", rework_status: "verified", created_at: now },
    { id: "DEF-904", qc_log_id: "QC-803", line_code: "L-03", order_ref: "ORD-2026-CA-507", defect_code: "D-01", defect_label: "Broken Stitch", garment_view: "back", zone_label: "Back Yoke / Shoulder", zone_x: 49, zone_y: 25, responsible_op_code: "OP-05", operator_name: "Sohag Mia", rework_status: "open", created_at: now },
    { id: "DEF-905", qc_log_id: "QC-803", line_code: "L-03", order_ref: "ORD-2026-CA-507", defect_code: "D-03", defect_label: "Open Seam", garment_view: "back", zone_label: "Left Sleeve Cuff", zone_x: 22, zone_y: 44, responsible_op_code: "OP-06", operator_name: "Jannat Ara", rework_status: "open", created_at: now },
  ];

  const finishingOutputs: MesFinishingOutput[] = [
    { id: "FIN-1001", work_date: today, order_ref: "ORD-2026-HM-410", buyer: "H&M", style_no: "HM-POLO-882", stage: "thread_trim", input_qty: 470, output_qty: 468, reject_qty: 2, cut_qty_ref: 480, cut_to_pack_variance_pct: -2.5, first_recv_at: now, last_delivery_at: now, logged_by: "Finishing Lead" },
    { id: "FIN-1002", work_date: today, order_ref: "ORD-2026-HM-410", buyer: "H&M", style_no: "HM-POLO-882", stage: "iron", input_qty: 468, output_qty: 465, reject_qty: 3, cut_qty_ref: 480, cut_to_pack_variance_pct: -3.13, first_recv_at: now, last_delivery_at: now, logged_by: "Finishing Lead" },
    { id: "FIN-1003", work_date: today, order_ref: "ORD-2026-HM-410", buyer: "H&M", style_no: "HM-POLO-882", stage: "carton", input_qty: 465, output_qty: 464, reject_qty: 1, cut_qty_ref: 480, cut_to_pack_variance_pct: -3.33, first_recv_at: now, last_delivery_at: now, logged_by: "Packing Desk" },
  ];

  await Promise.all([
    ...lines.map((r) => db.setDoc(MES_COLLECTIONS.LINES, r.id, r)),
    ...devices.map((r) => db.setDoc(MES_COLLECTIONS.IOT_DEVICES, r.id, r)),
    ...bundles.map((r) => db.setDoc(MES_COLLECTIONS.CUT_BUNDLES, r.id, r)),
    ...kanbanReqs.map((r) => db.setDoc(MES_COLLECTIONS.KANBAN_REQS, r.id, r)),
    ...andonAlerts.map((r) => db.setDoc(MES_COLLECTIONS.ANDON_ALERTS, r.id, r)),
    ...hourlyLogs.map((r) => db.setDoc(MES_COLLECTIONS.INLINE_HOURLY, r.id, r)),
    ...nptEvents.map((r) => db.setDoc(MES_COLLECTIONS.NPT_EVENTS, r.id, r)),
    ...skills.map((r) => db.setDoc(MES_COLLECTIONS.OPERATOR_SKILLS, r.id, r)),
    ...balancingLayouts.map((r) => db.setDoc(MES_COLLECTIONS.BALANCING_LAYOUTS, r.id, r)),
    ...qcLogs.map((r) => db.setDoc(MES_COLLECTIONS.ENDLINE_QC, r.id, r)),
    ...defectPoints.map((r) => db.setDoc(MES_COLLECTIONS.QC_DEFECTS, r.id, r)),
    ...finishingOutputs.map((r) => db.setDoc(MES_COLLECTIONS.FINISHING, r.id, r)),
  ]);

  seedDone = true;
}

export async function getMesState(db: DatabaseAdapter) {
  await ensureMesSeedData(db);

  const [
    lines,
    devices,
    bundles,
    kanbanReqs,
    andonAlerts,
    hourlyLogs,
    nptEvents,
    skills,
    balancingLayouts,
    qcLogs,
    defectPoints,
    finishingOutputs,
  ] = await Promise.all([
    db.getDocs(MES_COLLECTIONS.LINES).catch(() => []) as Promise<MesFloorLine[]>,
    db.getDocs(MES_COLLECTIONS.IOT_DEVICES).catch(() => []) as Promise<MesIotDevice[]>,
    db.getDocs(MES_COLLECTIONS.CUT_BUNDLES).catch(() => []) as Promise<MesCutBundle[]>,
    db.getDocs(MES_COLLECTIONS.KANBAN_REQS).catch(() => []) as Promise<MesKanbanRequisition[]>,
    db.getDocs(MES_COLLECTIONS.ANDON_ALERTS).catch(() => []) as Promise<MesAndonAlert[]>,
    db.getDocs(MES_COLLECTIONS.INLINE_HOURLY).catch(() => []) as Promise<MesInlineHourlyLog[]>,
    db.getDocs(MES_COLLECTIONS.NPT_EVENTS).catch(() => []) as Promise<MesNptEvent[]>,
    db.getDocs(MES_COLLECTIONS.OPERATOR_SKILLS).catch(() => []) as Promise<MesOperatorSkill[]>,
    db.getDocs(MES_COLLECTIONS.BALANCING_LAYOUTS).catch(() => []) as Promise<MesLineBalancingLayout[]>,
    db.getDocs(MES_COLLECTIONS.ENDLINE_QC).catch(() => []) as Promise<MesEndlineQcLog[]>,
    db.getDocs(MES_COLLECTIONS.QC_DEFECTS).catch(() => []) as Promise<MesQcDefectPoint[]>,
    db.getDocs(MES_COLLECTIONS.FINISHING).catch(() => []) as Promise<MesFinishingOutput[]>,
  ]);

  const totalOutputToday = hourlyLogs.reduce((acc, h) => acc + (Number(h.output_pcs) || 0), 0);
  const totalTargetToday = hourlyLogs.reduce((acc, h) => acc + (Number(h.target_pcs) || 0), 0);
  const avgEfficiencyPct =
    hourlyLogs.length > 0
      ? Math.round((hourlyLogs.reduce((acc, h) => acc + (Number(h.efficiency_pct) || 0), 0) / hourlyLogs.length) * 10) / 10
      : 0;
  const runningDevices = devices.filter((d) => d.state === "running").length;
  const breakdownDevices = devices.filter((d) => d.state === "breakdown").length;
  const totalNptMins = nptEvents.reduce((acc, e) => acc + (Number(e.lost_mins) || 0), 0);
  const openAndonCount = andonAlerts.filter((a) => a.status !== "resolved").length;
  const totalInspected = qcLogs.reduce((acc, q) => acc + (Number(q.inspected_qty) || 0), 0);
  const totalDefects = qcLogs.reduce((acc, q) => acc + (Number(q.alter_qty) || 0) + (Number(q.reject_qty) || 0), 0);
  const factoryDhuPct = totalInspected > 0 ? Math.round((totalDefects / totalInspected) * 10000) / 100 : 0;

  return {
    kpis: {
      totalOutputToday,
      totalTargetToday,
      avgEfficiencyPct,
      totalDevices: devices.length,
      runningDevices,
      breakdownDevices,
      totalNptMins,
      openAndonCount,
      factoryDhuPct,
      totalCutBundles: bundles.length,
      pendingKanban: kanbanReqs.filter((k) => k.status === "requested" || k.status === "approved").length,
    },
    lines,
    devices,
    bundles,
    kanbanReqs,
    andonAlerts,
    hourlyLogs,
    nptEvents,
    skills,
    balancingLayouts,
    qcLogs,
    defectPoints,
    finishingOutputs,
  };
}

export async function createCutBundle(db: DatabaseAdapter, body: any, username: string): Promise<MesCutBundle> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `BND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const order_ref = cleanStr(body?.order_ref, 48) || "ORD-2026-NEW";
  const bundle_qr = cleanStr(body?.bundle_qr, 48) || `QR-CUT-${Date.now().toString().slice(-6)}`;
  const record: MesCutBundle = {
    id,
    bundle_qr,
    order_ref,
    buyer: cleanStr(body?.buyer, 60) || "Buyer",
    style_no: cleanStr(body?.style_no, 60) || "STYLE-01",
    lay_no: cleanStr(body?.lay_no, 32) || "LAY-001",
    color: cleanStr(body?.color, 40) || "Standard",
    size: cleanStr(body?.size, 16) || "M",
    shade_band: cleanStr(body?.shade_band, 16) || "A1",
    cut_qty: Math.round(cleanNum(body?.cut_qty, 100, 1, 100_000)),
    marker_eff_pct: Math.round(cleanNum(body?.marker_eff_pct, 85, 10, 100) * 10) / 10,
    current_stage: "cut_ready",
    first_recv_at: now,
    last_delivery_at: now,
  };
  await db.setDoc(MES_COLLECTIONS.CUT_BUNDLES, id, record);
  return record;
}

export async function createKanbanRequisition(db: DatabaseAdapter, body: any, username: string): Promise<MesKanbanRequisition> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `KBN-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const line_code = cleanStr(body?.line_code, 24) || "L-01";
  const lines = (await db.getDocs(MES_COLLECTIONS.LINES).catch(() => [])) as MesFloorLine[];
  const matchedLine = lines.find((l) => l.line_code === line_code || l.id === body?.line_id);
  const record: MesKanbanRequisition = {
    id,
    req_no: cleanStr(body?.req_no, 36) || `REQ-${line_code}-${Date.now().toString().slice(-4)}`,
    line_id: matchedLine?.id || cleanStr(body?.line_id, 32) || "LINE-A01",
    line_code: matchedLine?.line_code || line_code,
    order_ref: cleanStr(body?.order_ref, 48) || matchedLine?.active_order_ref || "ORD-2026",
    bundle_qr: cleanStr(body?.bundle_qr, 48) || "MANUAL-TRIM",
    item_desc: cleanStr(body?.item_desc, 120) || "Cut Bundle & Trims Requisition",
    req_qty: Math.round(cleanNum(body?.req_qty, 150, 1, 50_000)),
    wip_cap_qty: matchedLine?.wip_cap_pcs || Math.round(cleanNum(body?.wip_cap_qty, 400, 10, 50_000)),
    status: "requested",
    requested_by: username,
    approved_by: "",
    requested_at: now,
    issued_at: "",
  };
  await db.setDoc(MES_COLLECTIONS.KANBAN_REQS, id, record);
  return record;
}

export async function updateKanbanStatus(
  db: DatabaseAdapter,
  id: string,
  nextStatus: string,
  username: string
): Promise<MesKanbanRequisition | null> {
  const existing = (await db.getDoc(MES_COLLECTIONS.KANBAN_REQS, id).catch(() => null)) as MesKanbanRequisition | null;
  if (!existing) return null;
  const allowedStatuses = new Set(["requested", "approved", "issued", "received", "rejected"]);
  if (!allowedStatuses.has(nextStatus)) return existing;
  const now = new Date().toISOString();
  const updated: MesKanbanRequisition = {
    ...existing,
    status: nextStatus as MesKanbanRequisition["status"],
    approved_by: nextStatus === "approved" || nextStatus === "rejected" ? username : existing.approved_by,
    issued_at: nextStatus === "issued" || nextStatus === "received" ? existing.issued_at || now : existing.issued_at,
  };
  await db.setDoc(MES_COLLECTIONS.KANBAN_REQS, id, updated);

  // Sync line WIP & bundle stage ("First Recv and Last Delivery" preserved)
  if (nextStatus === "issued" || nextStatus === "received") {
    const line = (await db.getDoc(MES_COLLECTIONS.LINES, updated.line_id).catch(() => null)) as MesFloorLine | null;
    if (line) {
      await db.setDoc(MES_COLLECTIONS.LINES, line.id, {
        ...line,
        current_wip_pcs: Math.min(line.wip_cap_pcs + 200, (Number(line.current_wip_pcs) || 0) + updated.req_qty),
        updated_at: now,
      });
    }
    const bundles = (await db.getDocs(MES_COLLECTIONS.CUT_BUNDLES).catch(() => [])) as MesCutBundle[];
    const matchBundle = bundles.find((b) => b.bundle_qr === updated.bundle_qr);
    if (matchBundle) {
      await db.setDoc(MES_COLLECTIONS.CUT_BUNDLES, matchBundle.id, {
        ...matchBundle,
        current_stage: nextStatus === "received" ? "in_sewing" : "kanban_issued",
        first_recv_at: matchBundle.first_recv_at || now,
        last_delivery_at: now,
      });
    }
  }
  return updated;
}

export async function toggleIotDeviceState(db: DatabaseAdapter, id: string, nextState: string): Promise<MesIotDevice | null> {
  const existing = (await db.getDoc(MES_COLLECTIONS.IOT_DEVICES, id).catch(() => null)) as MesIotDevice | null;
  if (!existing) return null;
  const allowed = new Set(["running", "idle", "breakdown", "offline"]);
  const state = allowed.has(nextState) ? (nextState as MesIotDevice["state"]) : existing.state;
  const updated: MesIotDevice = {
    ...existing,
    state,
    stitch_count_today: state === "running" ? existing.stitch_count_today + 450 : existing.stitch_count_today,
    last_heartbeat_at: new Date().toISOString(),
  };
  await db.setDoc(MES_COLLECTIONS.IOT_DEVICES, id, updated);
  return updated;
}

export async function recordInlineHourly(db: DatabaseAdapter, body: any, username: string): Promise<MesInlineHourlyLog> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `HRL-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const line_code = cleanStr(body?.line_code, 24) || "L-01";
  const lines = (await db.getDocs(MES_COLLECTIONS.LINES).catch(() => [])) as MesFloorLine[];
  const matchedLine = lines.find((l) => l.line_code === line_code || l.id === body?.line_id);
  const smv = cleanNum(body?.smv, matchedLine?.target_smv || 10, 0.2, 120);
  const manpower = Math.max(1, Math.round(cleanNum(body?.manpower, matchedLine?.manpower_plan || 30, 1, 200)));
  const output_pcs = Math.round(cleanNum(body?.output_pcs, 0, 0, 10_000));
  const target_pcs = Math.round(cleanNum(body?.target_pcs, matchedLine?.hourly_target || 120, 1, 10_000));
  const efficiency_pct = Math.round(((output_pcs * smv) / (manpower * 60)) * 1000) / 10;

  const record: MesInlineHourlyLog = {
    id,
    work_date: cleanStr(body?.work_date, 16) || todayIso(),
    hour_slot: cleanStr(body?.hour_slot, 24) || "H3 (10-11)",
    line_id: matchedLine?.id || cleanStr(body?.line_id, 32) || "LINE-A01",
    line_code: matchedLine?.line_code || line_code,
    order_ref: cleanStr(body?.order_ref, 48) || matchedLine?.active_order_ref || "ORD-2026",
    op_code: cleanStr(body?.op_code, 24) || "END-OUT",
    smv,
    manpower,
    output_pcs,
    target_pcs,
    efficiency_pct,
    logged_by: username,
    created_at: now,
  };
  await db.setDoc(MES_COLLECTIONS.INLINE_HOURLY, id, record);
  return record;
}

export async function logNptEvent(db: DatabaseAdapter, body: any): Promise<MesNptEvent> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `NPT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const validReasons = new Set(["material_wait", "machine_down", "style_change", "power", "qc_hold", "absent"]);
  const reason = validReasons.has(body?.reason_code) ? body.reason_code : "material_wait";
  const record: MesNptEvent = {
    id,
    work_date: cleanStr(body?.work_date, 16) || todayIso(),
    line_id: cleanStr(body?.line_id, 32) || "LINE-A01",
    line_code: cleanStr(body?.line_code, 24) || "L-01",
    machine_id: cleanStr(body?.machine_id, 48) || "LINE-WIDE",
    operator_name: cleanStr(body?.operator_name, 60) || "Floor Team",
    reason_code: reason,
    start_at: now,
    end_at: body?.status === "closed" ? now : "",
    lost_mins: Math.round(cleanNum(body?.lost_mins, 10, 1, 600)),
    status: body?.status === "closed" ? "closed" : "active",
    notes: cleanStr(body?.notes, 200),
  };
  await db.setDoc(MES_COLLECTIONS.NPT_EVENTS, id, record);
  return record;
}

export async function closeNptEvent(db: DatabaseAdapter, id: string, lostMins?: number): Promise<MesNptEvent | null> {
  const existing = (await db.getDoc(MES_COLLECTIONS.NPT_EVENTS, id).catch(() => null)) as MesNptEvent | null;
  if (!existing) return null;
  const updated: MesNptEvent = {
    ...existing,
    status: "closed",
    end_at: new Date().toISOString(),
    lost_mins: lostMins !== undefined ? Math.round(cleanNum(lostMins, existing.lost_mins, 1, 600)) : existing.lost_mins,
  };
  await db.setDoc(MES_COLLECTIONS.NPT_EVENTS, id, updated);
  return updated;
}

export async function saveOperatorSkill(db: DatabaseAdapter, body: any): Promise<MesOperatorSkill> {
  await ensureMesSeedData(db);
  const id = cleanStr(body?.id, 36) || `SKL-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const eff = Math.round(cleanNum(body?.avg_efficiency_pct, 80, 10, 150) * 10) / 10;
  const grade: MesOperatorSkill["skill_grade"] =
    eff >= 85 ? "A" : eff >= 75 ? "B" : eff >= 65 ? "C" : "Trainee";
  const record: MesOperatorSkill = {
    id,
    operator_id: cleanStr(body?.operator_id, 24) || `OPR-${Date.now().toString().slice(-3)}`,
    operator_name: cleanStr(body?.operator_name, 60) || "Operator",
    line_code: cleanStr(body?.line_code, 24) || "L-01",
    machine_type: cleanStr(body?.machine_type, 36) || "SNLS",
    op_code: cleanStr(body?.op_code, 24) || "OP-01",
    op_name: cleanStr(body?.op_name, 80) || "Operation",
    rated_smv: Math.round(cleanNum(body?.rated_smv, 0.75, 0.05, 30) * 100) / 100,
    avg_efficiency_pct: eff,
    skill_grade: grade,
    multi_skill_count: Math.round(cleanNum(body?.multi_skill_count, 2, 1, 15)),
    last_evaluated_at: todayIso(),
  };
  await db.setDoc(MES_COLLECTIONS.OPERATOR_SKILLS, id, record);
  return record;
}

export async function saveLineBalancingLayout(db: DatabaseAdapter, body: any, username: string): Promise<MesLineBalancingLayout> {
  await ensureMesSeedData(db);
  const id = cleanStr(body?.id, 36) || `BAL-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const existing = (await db.getDoc(MES_COLLECTIONS.BALANCING_LAYOUTS, id).catch(() => null)) as MesLineBalancingLayout | null;
  const rawOps = Array.isArray(body?.ops) ? body.ops : [];
  const metrics = computeBalancingMetrics(rawOps);
  const record: MesLineBalancingLayout = {
    id,
    order_ref: cleanStr(body?.order_ref, 48) || existing?.order_ref || "ORD-2026-HM-410",
    style_no: cleanStr(body?.style_no, 60) || existing?.style_no || "STYLE-01",
    line_id: cleanStr(body?.line_id, 32) || existing?.line_id || "LINE-A01",
    line_code: cleanStr(body?.line_code, 24) || existing?.line_code || "L-01",
    version: (existing?.version || 0) + 1,
    ...metrics,
    updated_at: new Date().toISOString(),
    updated_by: username,
  };
  await db.setDoc(MES_COLLECTIONS.BALANCING_LAYOUTS, id, record);
  return record;
}

export async function recordEndlineQc(db: DatabaseAdapter, body: any, username: string): Promise<MesEndlineQcLog> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `QC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const pass_qty = Math.round(cleanNum(body?.pass_qty, 0, 0, 10_000));
  const alter_qty = Math.round(cleanNum(body?.alter_qty, 0, 0, 10_000));
  const reject_qty = Math.round(cleanNum(body?.reject_qty, 0, 0, 10_000));
  const inspected_qty = Math.max(1, pass_qty + alter_qty + reject_qty);
  const dhu_pct = Math.round(((alter_qty + reject_qty) / inspected_qty) * 10000) / 100;

  const record: MesEndlineQcLog = {
    id,
    work_date: cleanStr(body?.work_date, 16) || todayIso(),
    hour_slot: cleanStr(body?.hour_slot, 24) || "H3 (10-11)",
    line_id: cleanStr(body?.line_id, 32) || "LINE-A01",
    line_code: cleanStr(body?.line_code, 24) || "L-01",
    order_ref: cleanStr(body?.order_ref, 48) || "ORD-2026-HM-410",
    bundle_qr: cleanStr(body?.bundle_qr, 48) || "QR-CUT-410-001",
    inspector: username,
    inspected_qty,
    pass_qty,
    alter_qty,
    reject_qty,
    dhu_pct,
    traffic_light: computeTrafficLight(dhu_pct),
    created_at: now,
  };
  await db.setDoc(MES_COLLECTIONS.ENDLINE_QC, id, record);
  return record;
}

export async function logQcDefectPoint(db: DatabaseAdapter, body: any): Promise<MesQcDefectPoint> {
  await ensureMesSeedData(db);
  const id = `DEF-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const record: MesQcDefectPoint = {
    id,
    qc_log_id: cleanStr(body?.qc_log_id, 36) || "LIVE-TABLET",
    line_code: cleanStr(body?.line_code, 24) || "L-01",
    order_ref: cleanStr(body?.order_ref, 48) || "ORD-2026-HM-410",
    defect_code: cleanStr(body?.defect_code, 24) || "D-01",
    defect_label: cleanStr(body?.defect_label, 60) || "Skip Stitch",
    garment_view: body?.garment_view === "back" ? "back" : "front",
    zone_label: cleanStr(body?.zone_label, 60) || "Chest / Body",
    zone_x: Math.round(cleanNum(body?.zone_x, 50, 5, 95) * 10) / 10,
    zone_y: Math.round(cleanNum(body?.zone_y, 50, 5, 95) * 10) / 10,
    responsible_op_code: cleanStr(body?.responsible_op_code, 24) || "OP-01",
    operator_name: cleanStr(body?.operator_name, 60) || "Unassigned",
    rework_status: "open",
    created_at: new Date().toISOString(),
  };
  await db.setDoc(MES_COLLECTIONS.QC_DEFECTS, id, record);
  return record;
}

export async function updateQcDefectStatus(db: DatabaseAdapter, id: string, status: string): Promise<MesQcDefectPoint | null> {
  const existing = (await db.getDoc(MES_COLLECTIONS.QC_DEFECTS, id).catch(() => null)) as MesQcDefectPoint | null;
  if (!existing) return null;
  const allowed = new Set(["open", "reworked", "verified"]);
  const nextStatus = allowed.has(status) ? (status as MesQcDefectPoint["rework_status"]) : existing.rework_status;
  const updated: MesQcDefectPoint = { ...existing, rework_status: nextStatus };
  await db.setDoc(MES_COLLECTIONS.QC_DEFECTS, id, updated);
  return updated;
}

export async function triggerAndonAlert(db: DatabaseAdapter, body: any, username: string): Promise<MesAndonAlert> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `AND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const validTypes = new Set(["input", "quality", "maintenance"]);
  const alert_type = validTypes.has(body?.alert_type) ? body.alert_type : "maintenance";
  const severity = body?.severity === "amber" ? "amber" : "red";
  const record: MesAndonAlert = {
    id,
    alert_type,
    severity,
    line_id: cleanStr(body?.line_id, 32) || "LINE-A01",
    line_code: cleanStr(body?.line_code, 24) || "L-01",
    workstation_no: Math.round(cleanNum(body?.workstation_no, 1, 1, 99)),
    machine_id: cleanStr(body?.machine_id, 48) || "STATION-01",
    issue_summary: cleanStr(body?.issue_summary, 180) || "Floor escalation triggered",
    triggered_by: username,
    triggered_at: now,
    ack_at: "",
    ack_by: "",
    resolved_at: "",
    resolved_by: "",
    mttr_mins: 0,
    root_cause: "",
    status: "open",
  };
  await db.setDoc(MES_COLLECTIONS.ANDON_ALERTS, id, record);
  return record;
}

export async function updateAndonAlertStatus(
  db: DatabaseAdapter,
  id: string,
  action: "acknowledge" | "resolve",
  username: string,
  rootCause?: string
): Promise<MesAndonAlert | null> {
  const existing = (await db.getDoc(MES_COLLECTIONS.ANDON_ALERTS, id).catch(() => null)) as MesAndonAlert | null;
  if (!existing) return null;
  const now = new Date().toISOString();
  if (action === "acknowledge") {
    const updated: MesAndonAlert = {
      ...existing,
      status: "acknowledged",
      ack_at: existing.ack_at || now,
      ack_by: existing.ack_by || username,
    };
    await db.setDoc(MES_COLLECTIONS.ANDON_ALERTS, id, updated);
    return updated;
  }
  const triggeredMs = new Date(existing.triggered_at).getTime();
  const mttr_mins = Number.isFinite(triggeredMs) ? Math.max(1, Math.round((Date.now() - triggeredMs) / 60000)) : 5;
  const updated: MesAndonAlert = {
    ...existing,
    status: "resolved",
    ack_at: existing.ack_at || now,
    ack_by: existing.ack_by || username,
    resolved_at: now,
    resolved_by: username,
    mttr_mins,
    root_cause: cleanStr(rootCause, 180) || existing.root_cause || "Resolved on floor",
  };
  await db.setDoc(MES_COLLECTIONS.ANDON_ALERTS, id, updated);
  return updated;
}

export async function recordFinishingOutput(db: DatabaseAdapter, body: any, username: string): Promise<MesFinishingOutput> {
  await ensureMesSeedData(db);
  const now = new Date().toISOString();
  const id = `FIN-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const validStages = new Set(["thread_trim", "iron", "metal_check", "poly", "carton"]);
  const stage = validStages.has(body?.stage) ? body.stage : "poly";
  const order_ref = cleanStr(body?.order_ref, 48) || "ORD-2026-HM-410";

  // Auto-lookup cumulative cut qty for this order_ref for Cut-to-Pack reconciliation
  const bundles = (await db.getDocs(MES_COLLECTIONS.CUT_BUNDLES).catch(() => [])) as MesCutBundle[];
  const orderBundles = bundles.filter((b) => b.order_ref === order_ref);
  const cutSum = orderBundles.reduce((acc, b) => acc + (Number(b.cut_qty) || 0), 0);
  const cut_qty_ref = Math.max(1, Math.round(cleanNum(body?.cut_qty_ref, cutSum || 500, 1, 1_000_000)));
  const input_qty = Math.round(cleanNum(body?.input_qty, 100, 0, 1_000_000));
  const output_qty = Math.round(cleanNum(body?.output_qty, 98, 0, 1_000_000));
  const reject_qty = Math.round(cleanNum(body?.reject_qty, Math.max(0, input_qty - output_qty), 0, 1_000_000));
  const cut_to_pack_variance_pct = Math.round(((output_qty - cut_qty_ref) / cut_qty_ref) * 10000) / 100;

  const existingOrderFin = ((await db.getDocs(MES_COLLECTIONS.FINISHING).catch(() => [])) as MesFinishingOutput[])
    .filter((f) => f.order_ref === order_ref);
  const earliestRecv = existingOrderFin.reduce(
    (min, f) => (f.first_recv_at && f.first_recv_at < min ? f.first_recv_at : min),
    now
  );

  const record: MesFinishingOutput = {
    id,
    work_date: cleanStr(body?.work_date, 16) || todayIso(),
    order_ref,
    buyer: cleanStr(body?.buyer, 60) || orderBundles[0]?.buyer || "Buyer",
    style_no: cleanStr(body?.style_no, 60) || orderBundles[0]?.style_no || "STYLE-01",
    stage,
    input_qty,
    output_qty,
    reject_qty,
    cut_qty_ref,
    cut_to_pack_variance_pct,
    first_recv_at: earliestRecv,
    last_delivery_at: now,
    logged_by: username,
  };
  await db.setDoc(MES_COLLECTIONS.FINISHING, id, record);
  return record;
}
