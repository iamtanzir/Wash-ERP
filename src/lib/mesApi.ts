import { authFetch } from "./api";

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

export interface MesStatePayload {
  kpis: {
    totalOutputToday: number;
    totalTargetToday: number;
    avgEfficiencyPct: number;
    totalDevices: number;
    runningDevices: number;
    breakdownDevices: number;
    totalNptMins: number;
    openAndonCount: number;
    factoryDhuPct: number;
    totalCutBundles: number;
    pendingKanban: number;
  };
  lines: MesFloorLine[];
  devices: MesIotDevice[];
  bundles: MesCutBundle[];
  kanbanReqs: MesKanbanRequisition[];
  andonAlerts: MesAndonAlert[];
  hourlyLogs: MesInlineHourlyLog[];
  nptEvents: MesNptEvent[];
  skills: MesOperatorSkill[];
  balancingLayouts: MesLineBalancingLayout[];
  qcLogs: MesEndlineQcLog[];
  defectPoints: MesQcDefectPoint[];
  finishingOutputs: MesFinishingOutput[];
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const mesApi = {
  getState: async () => parseJson<MesStatePayload>(await authFetch("/api/mes/state")),

  createCutBundle: async (payload: Partial<MesCutBundle>) =>
    parseJson<MesCutBundle>(
      await authFetch("/api/mes/cut/bundles", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  createKanbanReq: async (payload: Partial<MesKanbanRequisition>) =>
    parseJson<MesKanbanRequisition>(
      await authFetch("/api/mes/kanban/requisitions", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  updateKanbanStatus: async (id: string, status: MesKanbanRequisition["status"]) =>
    parseJson<MesKanbanRequisition>(
      await authFetch(`/api/mes/kanban/requisitions/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      })
    ),

  toggleIotDevice: async (id: string, state: MesIotDevice["state"]) =>
    parseJson<MesIotDevice>(
      await authFetch(`/api/mes/iot/devices/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ state }),
      })
    ),

  logInlineHourly: async (payload: Partial<MesInlineHourlyLog>) =>
    parseJson<MesInlineHourlyLog>(
      await authFetch("/api/mes/inline/hourly", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  logNptEvent: async (payload: Partial<MesNptEvent>) =>
    parseJson<MesNptEvent>(
      await authFetch("/api/mes/npt", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  closeNptEvent: async (id: string, lost_mins?: number) =>
    parseJson<MesNptEvent>(
      await authFetch(`/api/mes/npt/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ lost_mins }),
      })
    ),

  saveSkill: async (payload: Partial<MesOperatorSkill>) =>
    parseJson<MesOperatorSkill>(
      await authFetch("/api/mes/skills", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  saveBalancing: async (payload: Partial<MesLineBalancingLayout>) =>
    parseJson<MesLineBalancingLayout>(
      await authFetch("/api/mes/balancing", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  logEndlineQc: async (payload: Partial<MesEndlineQcLog>) =>
    parseJson<MesEndlineQcLog>(
      await authFetch("/api/mes/qc/endline", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  logQcDefect: async (payload: Partial<MesQcDefectPoint>) =>
    parseJson<MesQcDefectPoint>(
      await authFetch("/api/mes/qc/defects", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  updateQcDefectStatus: async (id: string, rework_status: MesQcDefectPoint["rework_status"]) =>
    parseJson<MesQcDefectPoint>(
      await authFetch(`/api/mes/qc/defects/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ rework_status }),
      })
    ),

  triggerAndon: async (payload: Partial<MesAndonAlert>) =>
    parseJson<MesAndonAlert>(
      await authFetch("/api/mes/andon", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),

  updateAndon: async (id: string, action: "acknowledge" | "resolve", root_cause?: string) =>
    parseJson<MesAndonAlert>(
      await authFetch(`/api/mes/andon/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ action, root_cause }),
      })
    ),

  logFinishing: async (payload: Partial<MesFinishingOutput>) =>
    parseJson<MesFinishingOutput>(
      await authFetch("/api/mes/finishing", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    ),
};
