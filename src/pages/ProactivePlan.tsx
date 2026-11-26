import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, type DailyLog, type Order } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { formatNumber, formatDate } from '../lib/utils';
import {
  Calendar,
  Cpu,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Zap,
  RefreshCw,
  Send,
  Download,
  ShieldAlert,
  WashingMachine,
  Layers,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Truck,
  Search,
  Network,
  Scissors,
  Palette,
  Factory,
} from 'lucide-react';
import { toast } from 'sonner';
import D3OrderFlowGraph from '../components/D3OrderFlowGraph';
import ErpAiChatWidget from '../components/ErpAiChatWidget';
import ResourceScheduleGantt from '../components/ResourceScheduleGantt';
import {
  UNIT_PLANNING_META,
  buildUnitCapacityAllocation,
  buildUnitSpecificMilestones,
  normalizePlanningUnit,
  type PlanningUnitKey,
  type UnitCalendarMarker,
} from '../lib/unitPlanningConfig';

interface MpsItem {
  order_id: string;
  buyer: string;
  file_no: string;
  style_no: string;
  item: string;
  order_qty: number;
  wash_type: string;
  cutting_start: string;
  sewing_line: string;
  sewing_start: string;
  sewing_end: string;
  daily_sewing_target: number;
  wash_machine_type: string;
  wash_batch_date: string;
  wash_cycle_hours: number;
  finishing_date: string;
  projected_ship_date: string;
  target_ship_date: string;
  slack_days: number;
  delay_risk: 'low' | 'medium' | 'high' | 'critical';
  risk_factors: string[];
  ai_recommendation: string;
}

interface TnaMilestone {
  order_id: string;
  buyer: string;
  style_no: string;
  file_no: string;
  milestones: {
    name: string;
    target_date: string;
    actual_date?: string;
    status: 'completed' | 'in_progress' | 'pending' | 'delayed';
    progress_pct: number;
    is_critical_path: boolean;
  }[];
}

interface MachineCapacity {
  machine_type: string;
  unit_name: string;
  max_capacity_kg: number;
  daily_batch_limit: number;
  planned_batches: number;
  allocated_qty_pcs: number;
  utilization_pct: number;
  status: 'optimal' | 'moderate' | 'near_capacity' | 'overloaded';
}

interface LineCapacity {
  line_name: string;
  assigned_orders_count: number;
  total_pcs_allocated: number;
  daily_run_rate_pcs: number;
  efficiency_pct: number;
  utilization_pct: number;
  status: 'optimal' | 'balanced' | 'overloaded';
}

interface PlanData {
  id: string;
  generated_at: string;
  provider_used: string;
  model_name: string;
  latency_ms: number;
  summary: {
    total_orders: number;
    total_volume_pcs: number;
    on_time_delivery_probability: number;
    critical_risk_orders: number;
    avg_slack_days: number;
    factory_efficiency_score: number;
    executive_overview: string;
  };
  bottlenecks: {
    severity: 'high' | 'medium' | 'low';
    area: 'Sewing' | 'Washing' | 'Fabric' | 'Finishing';
    description: string;
    suggested_action: string;
  }[];
  mps: MpsItem[];
  tna: TnaMilestone[];
  machine_capacity: MachineCapacity[];
  line_capacity: LineCapacity[];
}

type CalendarMilestoneMarker = UnitCalendarMarker;

interface UnifiedPlanningOrder {
  id: string;
  orderRef: string;
  source: 'ERP' | 'Order Booking';
  buyer: string;
  styleNo: string;
  color: string;
  item: string;
  washType: string;
  orderQty: number;
  totalRecv: number;
  totalDel: number;
  wip: number;
  unit: string;
  currentStage: string;
  status: string;
  shipDate: string; // YYYY-MM-DD
  daysLeft: number;
  shipmentRisk: 'overdue' | 'critical' | 'tight' | 'on_track' | 'shipped';
  milestones: CalendarMilestoneMarker[];
  asErpOrder: Order;
}

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ALL_UNIT_OPTIONS: PlanningUnitKey[] = ['all', 'textile', 'garments', 'print-emb', 'wash', 'logistics'];

function toIsoDate(val?: string | null): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function diffDaysFromToday(targetIso: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const t = new Date(`${targetIso}T00:00:00Z`);
  if (Number.isNaN(t.getTime())) return 0;
  return Math.round((t.getTime() - todayUtc) / 86400000);
}

function classifyMilestoneCode(name: string): CalendarMilestoneMarker['code'] | null {
  const n = name.toLowerCase();
  if (n.includes('ship') || n.includes('ex-factory') || n.includes('export')) return 'SHP';
  if (n.includes('finish') || n.includes('pack') || n.includes('final')) return 'FIN';
  if (n.includes('wash') || n.includes('wet')) return 'WSH';
  if (n.includes('print') || n.includes('emb')) return 'PRT';
  if (n.includes('sew') || n.includes('line')) return 'SEW';
  if (n.includes('cut')) return 'CUT';
  if (n.includes('yarn') || n.includes('fabric') || n.includes('knit') || n.includes('dye') || n.includes('trim')) return 'FAB';
  return null;
}

function getCurrentMonthValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function shiftMonthValue(monthVal: string, delta: number): string {
  const [yStr, mStr] = monthVal.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function ProactivePlan() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isSuperAdmin, accessibleModules } = useAuth();

  // Compute allowed unit scopes based on RBAC
  const allowedUnitOptions = useMemo<PlanningUnitKey[]>(() => {
    if (isSuperAdmin) return ALL_UNIT_OPTIONS;
    const list: PlanningUnitKey[] = [];
    if (accessibleModules.includes('textile')) list.push('textile');
    if (accessibleModules.includes('garments')) list.push('garments');
    if (accessibleModules.includes('print-emb')) list.push('print-emb');
    if (accessibleModules.includes('wash')) list.push('wash');
    if (accessibleModules.includes('logistics')) list.push('logistics');
    if (list.length > 1 || accessibleModules.includes('core') || accessibleModules.includes('shared')) {
      return ['all', ...list];
    }
    return list.length > 0 ? list : ['garments'];
  }, [isSuperAdmin, accessibleModules]);

  const activeUnit: PlanningUnitKey = useMemo(() => {
    const paramRaw = searchParams.get('unit');
    if (paramRaw) {
      const normalized = normalizePlanningUnit(paramRaw);
      if (allowedUnitOptions.includes(normalized)) return normalized;
    }
    if (allowedUnitOptions.length === 1) return allowedUnitOptions[0];
    return allowedUnitOptions.includes('garments') && !isSuperAdmin ? 'garments' : allowedUnitOptions[0];
  }, [searchParams, allowedUnitOptions, isSuperAdmin]);

  const unitMeta = UNIT_PLANNING_META[activeUnit];
  const activeMilestoneStyles = unitMeta.milestoneStyles;

  const handleSelectUnit = (nextUnit: PlanningUnitKey) => {
    const next = new URLSearchParams(searchParams);
    next.set('unit', nextUnit);
    setSearchParams(next, { replace: true });
    setSelectedMarkerDetail(null);
  };

  const {
    data: planningOverview,
    isLoading: isOrdersLoading,
    isFetching: isRefreshingOverview,
    dataUpdatedAt,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['planningOverview'],
    queryFn: () => api.getPlanningOverview(),
    refetchInterval: 5 * 60 * 1000,
  });

  // Navigation & Filter States
  const [activeTab, setActiveTab] = useState<'schedule' | 'flow' | 'tna' | 'shipment' | 'mps' | 'capacity' | 'simulate'>('schedule');
  const [selectedBuyerFilter, setSelectedBuyerFilter] = useState<string>('all');
  const [selectedRiskFilter, setSelectedRiskFilter] = useState<string>('all');
  const [shipmentStatusFilter, setShipmentStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
  const [selectedMarkerDetail, setSelectedMarkerDetail] = useState<{
    orderRef: string;
    buyer: string;
    styleNo: string;
    marker: CalendarMilestoneMarker;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<'auto' | 'flm' | 'omniroute'>('auto');
  const [planData, setPlanData] = useState<PlanData | null>(null);

  // What-If Simulator State
  const [scenarioPrompt, setScenarioPrompt] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState<{
    impactAnalysis: string;
    suggestedAdjustments: string[];
    affectedOrders: string[];
    rescheduledMpsSummary: string;
    confidenceScore: number;
    engineUsed: string;
  } | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Build unified Planning order list combining ERP Orders + Merchandising Booked Orders + Live Daily Logs
  const { unifiedOrders, erpOrdersForGraph, dailyLogs, workOrders } = useMemo(() => {
    const rawErpOrders: Order[] = Array.isArray(planningOverview?.erpOrders) ? planningOverview!.erpOrders : [];
    const rawMerchOrders: any[] = Array.isArray(planningOverview?.merchandisingOrders) ? planningOverview!.merchandisingOrders : [];
    const logs: DailyLog[] = Array.isArray(planningOverview?.dailyLogs) ? planningOverview!.dailyLogs : [];
    const wos: any[] = Array.isArray(planningOverview?.workOrders) ? planningOverview!.workOrders : [];

    // Aggregate daily logs by erp_order id
    const logStats = new Map<string, { recv: number; del: number; unit: string }>();
    logs.forEach((l) => {
      const key = String(l.erp_order || '');
      if (!key) return;
      const prev = logStats.get(key) || { recv: 0, del: 0, unit: l.unit || 'INCTL' };
      prev.recv += Number(l.received_qty || 0);
      prev.del += Number(l.delivered_qty || 0);
      if (l.unit) prev.unit = l.unit;
      logStats.set(key, prev);
    });

    // Index MPS & TNA from generated plan by order_id / file_no
    const mpsByRef = new Map<string, MpsItem>();
    const tnaByRef = new Map<string, TnaMilestone>();
    (planData?.mps || []).forEach((m) => {
      mpsByRef.set(String(m.order_id), m);
      if (m.file_no) mpsByRef.set(m.file_no.toUpperCase(), m);
    });
    (planData?.tna || []).forEach((t) => {
      tnaByRef.set(String(t.order_id), t);
      if (t.file_no) tnaByRef.set(t.file_no.toUpperCase(), t);
    });

    const buildDefaultMilestones = (shipIso: string, status: string, hasRecv: boolean, hasDel: boolean): CalendarMilestoneMarker[] =>
      buildUnitSpecificMilestones({
        unit: activeUnit,
        shipIso,
        todayIso,
        status,
        hasRecv,
        hasDel,
      });

    const computeShipmentRisk = (daysLeft: number, status: string): UnifiedPlanningOrder['shipmentRisk'] => {
      const st = status.toLowerCase();
      if (st === 'shipped' || st === 'closed' || st === 'delivered') return 'shipped';
      if (daysLeft < 0) return 'overdue';
      if (daysLeft <= 7) return 'critical';
      if (daysLeft <= 14) return 'tight';
      return 'on_track';
    };

    const mergedByRef = new Map<string, UnifiedPlanningOrder>();

    // 1. Add ERP Orders
    rawErpOrders.forEach((o) => {
      if (!o || o.status === 'Closed') return;
      const ref = String(o.file_no || o.id || '').trim();
      if (!ref) return;
      const agg = logStats.get(String(o.id)) || { recv: 0, del: 0, unit: o.sew_floor || 'INCTL' };
      const mps = mpsByRef.get(String(o.id)) || mpsByRef.get(ref.toUpperCase());
      const tna = tnaByRef.get(String(o.id)) || tnaByRef.get(ref.toUpperCase());

      const rawShip = toIsoDate(o.erp_ship_date) || toIsoDate(mps?.target_ship_date) || (toIsoDate(o.erp_date) ? addDaysIso(toIsoDate(o.erp_date), 25) : addDaysIso(todayIso, 18));
      const daysLeft = diffDaysFromToday(rawShip);

      let milestones: CalendarMilestoneMarker[] = [];
      if (activeUnit === 'all' && tna?.milestones?.length) {
        const seen = new Set<string>();
        tna.milestones.forEach((m) => {
          const code = classifyMilestoneCode(m.name);
          const iso = toIsoDate(m.target_date);
          if (code && iso && !seen.has(code)) {
            seen.add(code);
            milestones.push({ code, label: m.name, date: iso, status: m.status });
          }
        });
      }
      if (milestones.length === 0) {
        milestones = buildDefaultMilestones(rawShip, o.status || 'Running', agg.recv > 0, agg.del > 0);
      }

      const stage =
        o.status === 'Shipped'
          ? 'Shipped'
          : agg.del > 0
          ? 'Wash / Finishing'
          : agg.recv > 0
          ? 'In Production'
          : 'Planned';

      mergedByRef.set(ref.toUpperCase(), {
        id: String(o.id),
        orderRef: ref,
        source: 'ERP',
        buyer: o.buyer || 'Unassigned',
        styleNo: o.style_no || '-',
        color: o.color || '-',
        item: o.item || 'Garment',
        washType: o.wash_type || 'Standard',
        orderQty: Number(o.order_qty || 0),
        totalRecv: agg.recv,
        totalDel: agg.del,
        wip: Math.max(0, agg.recv - agg.del),
        unit: agg.unit || o.sew_floor || 'INCTL',
        currentStage: stage,
        status: o.status || 'Running',
        shipDate: rawShip,
        daysLeft,
        shipmentRisk: computeShipmentRisk(daysLeft, o.status || 'Running'),
        milestones,
        asErpOrder: o,
      });
    });

    // 2. Merge Merchandising Booked Orders (from Order Booking)
    rawMerchOrders.forEach((mo) => {
      if (!mo) return;
      const ref = String(mo.orderNo || mo.poNo || mo.id || '').trim();
      if (!ref) return;
      const key = ref.toUpperCase();
      const shipIso = toIsoDate(mo.shipDate) || addDaysIso(todayIso, 24);
      const daysLeft = diffDaysFromToday(shipIso);
      const status = String(mo.status || 'Booked');
      const qty = Number(mo.totalQty || mo.orderQty || 0);
      const firstColor = Array.isArray(mo.colorSizes) && mo.colorSizes[0]?.color ? mo.colorSizes[0].color : (mo.color || '-');

      let merchMilestones: CalendarMilestoneMarker[] = [];
      if (activeUnit === 'all' && Array.isArray(mo.tna) && mo.tna.length > 0) {
        const seen = new Set<string>();
        mo.tna.forEach((t: any) => {
          const code = classifyMilestoneCode(String(t.task || t.name || t.ownerUnit || ''));
          const iso = toIsoDate(t.plannedDate || t.target_date);
          if (code && iso && !seen.has(code)) {
            seen.add(code);
            const rawSt = String(t.status || 'pending').toLowerCase();
            const mappedSt: CalendarMilestoneMarker['status'] =
              rawSt === 'done' || rawSt === 'completed'
                ? 'completed'
                : rawSt === 'delayed' || (iso < todayIso && rawSt !== 'completed')
                ? 'delayed'
                : rawSt === 'in_progress' || rawSt === 'active'
                ? 'in_progress'
                : 'pending';
            merchMilestones.push({ code, label: String(t.task || t.name || code), date: iso, status: mappedSt });
          }
        });
      }
      if (merchMilestones.length <= 1) {
        merchMilestones = buildDefaultMilestones(shipIso, status, false, false);
      }

      if (mergedByRef.has(key)) {
        // Enrich existing ERP order with booked shipDate / stage / TNA
        const existing = mergedByRef.get(key)!;
        if (toIsoDate(mo.shipDate)) {
          existing.shipDate = shipIso;
          existing.daysLeft = daysLeft;
          existing.shipmentRisk = computeShipmentRisk(daysLeft, existing.status);
          if (activeUnit !== 'all') {
            existing.milestones = buildDefaultMilestones(shipIso, existing.status, existing.totalRecv > 0, existing.totalDel > 0);
          }
        }
        if (mo.currentStage) existing.currentStage = String(mo.currentStage);
        if (activeUnit === 'all' && merchMilestones.length > existing.milestones.length) {
          existing.milestones = merchMilestones;
        }
      } else {
        const syntheticOrder: Order = {
          id: String(mo.id || ref),
          buyer: String(mo.buyer || 'Unassigned'),
          file_no: ref,
          style_no: String(mo.styleNo || '-'),
          order_qty: qty,
          wash_type: String(mo.washType || 'Garment Wash'),
          sew_floor: String(mo.currentStage || 'Order Booking'),
          status: status === 'Confirmed' || status === 'In Production' ? 'Running' : status,
          color: String(firstColor),
          erp_date: toIsoDate(mo.createdAt) || todayIso,
          erp_ship_date: shipIso,
          item: String(mo.itemDescription || mo.season || 'Garment'),
        };
        mergedByRef.set(key, {
          id: String(mo.id || ref),
          orderRef: ref,
          source: 'Order Booking',
          buyer: syntheticOrder.buyer,
          styleNo: syntheticOrder.style_no,
          color: syntheticOrder.color,
          item: syntheticOrder.item || 'Garment',
          washType: syntheticOrder.wash_type,
          orderQty: qty,
          totalRecv: 0,
          totalDel: 0,
          wip: 0,
          unit: String(mo.currentStage || 'Merchandising'),
          currentStage: String(mo.currentStage || 'Order Booking'),
          status,
          shipDate: shipIso,
          daysLeft,
          shipmentRisk: computeShipmentRisk(daysLeft, status),
          milestones: merchMilestones,
          asErpOrder: syntheticOrder,
        });
      }
    });

    const list = Array.from(mergedByRef.values()).sort((a, b) => a.shipDate.localeCompare(b.shipDate));
    return {
      unifiedOrders: list,
      erpOrdersForGraph: list.map((u) => u.asErpOrder),
      dailyLogs: logs,
      workOrders: wos,
    };
  }, [planningOverview, planData, todayIso, activeUnit]);

  // Unique buyers across all ERP & Booked orders
  const uniqueBuyers = useMemo(
    () => Array.from(new Set(unifiedOrders.map((o) => o.buyer).filter(Boolean))).sort(),
    [unifiedOrders]
  );

  // Filtered orders by global buyer + search
  const filteredUnifiedOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return unifiedOrders.filter((o) => {
      if (selectedBuyerFilter !== 'all' && o.buyer !== selectedBuyerFilter) return false;
      if (!q) return true;
      return (
        o.orderRef.toLowerCase().includes(q) ||
        o.buyer.toLowerCase().includes(q) ||
        o.styleNo.toLowerCase().includes(q) ||
        o.color.toLowerCase().includes(q) ||
        o.currentStage.toLowerCase().includes(q)
      );
    });
  }, [unifiedOrders, selectedBuyerFilter, searchTerm]);

  // Dynamic 30/31-day calendar days for selectedMonth
  const calendarMeta = useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = Number(yearStr) || new Date().getFullYear();
    const month = Number(monthStr) || new Date().getMonth() + 1;
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

    const days = Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dow = new Date(year, month - 1, day).getDay();
      return {
        day,
        iso,
        weekday: WEEKDAY_SHORT[dow],
        isFriday: dow === 5,
        isToday: iso === todayIso,
      };
    });

    return { year, month, daysInMonth, monthLabel, days };
  }, [selectedMonth, todayIso]);

  // Count how many milestones fall inside the currently viewed month
  const milestonesInSelectedMonth = useMemo(() => {
    const prefix = `${selectedMonth}-`;
    let count = 0;
    filteredUnifiedOrders.forEach((o) => {
      o.milestones.forEach((m) => {
        if (m.date.startsWith(prefix)) count += 1;
      });
    });
    return count;
  }, [filteredUnifiedOrders, selectedMonth]);

  // First month that has a milestone (helpful jump button)
  const firstActiveMonth = useMemo(() => {
    const dates: string[] = [];
    filteredUnifiedOrders.forEach((o) => {
      o.milestones.forEach((m) => {
        if (m.date) dates.push(m.date);
      });
    });
    dates.sort();
    return dates[0] ? dates[0].slice(0, 7) : null;
  }, [filteredUnifiedOrders]);

  // Shipment Follow-Up filtered list & KPIs
  const shipmentFilteredOrders = useMemo(() => {
    return filteredUnifiedOrders.filter((o) => {
      if (shipmentStatusFilter === 'all') return true;
      return o.shipmentRisk === shipmentStatusFilter;
    });
  }, [filteredUnifiedOrders, shipmentStatusFilter]);

  const shipmentSummary = useMemo(() => {
    let totalQty = 0;
    let overdue = 0;
    let critical = 0;
    let tight = 0;
    let onTrack = 0;
    filteredUnifiedOrders.forEach((o) => {
      totalQty += o.orderQty;
      if (o.shipmentRisk === 'overdue') overdue += 1;
      else if (o.shipmentRisk === 'critical') critical += 1;
      else if (o.shipmentRisk === 'tight') tight += 1;
      else if (o.shipmentRisk === 'on_track') onTrack += 1;
    });
    return { totalQty, overdue, critical, tight, onTrack };
  }, [filteredUnifiedOrders]);

  // Load existing saved AI plan
  useEffect(() => {
    let isMounted = true;
    api.getLatestProactivePlan()
      .then((cached) => {
        if (isMounted && cached && cached.mps) {
          setPlanData(cached);
        }
      })
      .catch(() => {
        // Optional saved plan — user can click Auto-Plan anytime
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleGeneratePlan = async (notify = true) => {
    if (erpOrdersForGraph.length === 0) {
      toast.info('No active orders found to schedule.');
      return;
    }
    setIsGenerating(true);
    try {
      const plan = await api.generateProactivePlan({
        orders: erpOrdersForGraph,
        provider: selectedProvider,
      });
      setPlanData(plan);
      if (notify) toast.success('Master plan updated');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunSimulation = async (promptText?: string) => {
    const textToRun = promptText || scenarioPrompt;
    if (!textToRun.trim()) {
      toast.info('Enter a scenario prompt');
      return;
    }
    setIsSimulating(true);
    try {
      const result = await api.simulatePlanningScenario({
        prompt: textToRun,
        orders: erpOrdersForGraph,
        currentPlan: planData,
        provider: selectedProvider,
      });
      setSimulationResult(result);
      toast.success('Simulation complete');
    } catch (err: any) {
      toast.error(err?.message || 'Simulation failed');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleExportShipmentCsv = () => {
    if (shipmentFilteredOrders.length === 0) {
      toast.info('No orders to export');
      return;
    }
    const headers = [
      'ERP / Order No',
      'Source',
      'Buyer',
      'Style',
      'Color',
      'Order Qty',
      'Received',
      'Delivered',
      'WIP',
      'Current Stage',
      'Ship Date',
      'Days Left',
      'Status',
    ];
    const rows = shipmentFilteredOrders.map((o) => [
      `"${o.orderRef}"`,
      `"${o.source}"`,
      `"${o.buyer}"`,
      `"${o.styleNo}"`,
      `"${o.color}"`,
      o.orderQty,
      o.totalRecv,
      o.totalDel,
      o.wip,
      `"${o.currentStage}"`,
      o.shipDate,
      o.daysLeft,
      o.shipmentRisk.toUpperCase(),
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Shipment_FollowUp_${todayIso}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Shipment Follow-Up CSV exported');
  };

  const handleExportMpsCsv = () => {
    if (!unitMpsRows.length) {
      handleExportShipmentCsv();
      return;
    }
    let headers: string[];
    let rows: Array<Array<string | number>>;

    if (activeUnit === 'textile') {
      headers = ['Order Ref', 'Buyer', 'Style', 'Req Fabric (Kg)', 'Yarn In-House', 'Knitting M/C', 'Dyeing Vessel', 'Stenter / QC', 'Issue to Cut', 'Slack Days', 'Risk'];
      rows = unitMpsRows.map((m) => [
        `"${m.orderRef}"`, `"${m.buyer}"`, `"${m.styleNo}"`, m.fabricKg, m.yarnInHouse,
        `"${m.knitMachine}"`, `"${m.dyeVessel}"`, m.stenterQcDate, m.fabricIssueDate, m.slackDays, m.risk.toUpperCase(),
      ]);
    } else if (activeUnit === 'print-emb') {
      headers = ['Order Ref', 'Buyer', 'Style', 'Panel Qty', 'Strike-Off', 'Screen / CAD', 'Print / Emb M/C', 'Curing & QC', 'Return to Sew', 'Slack Days', 'Risk'];
      rows = unitMpsRows.map((m) => [
        `"${m.orderRef}"`, `"${m.buyer}"`, `"${m.styleNo}"`, m.orderQty, m.strikeOffDate,
        m.screenPrepDate, `"${m.printMachine}"`, m.curingQcDate, m.returnToSewDate, m.slackDays, m.risk.toUpperCase(),
      ]);
    } else if (activeUnit === 'wash') {
      headers = ['Order Ref', 'Buyer', 'Style', 'Qty', 'Wash Type', 'Sew Recv', 'Washing M/C', 'Wash Batch', 'Cycle Hrs', 'Deliv to Finish', 'Slack Days', 'Risk'];
      rows = unitMpsRows.map((m) => [
        `"${m.orderRef}"`, `"${m.buyer}"`, `"${m.styleNo}"`, m.orderQty, `"${m.washType}"`,
        m.washRecvDate, `"${m.washMachine}"`, m.washBatchDate, m.washCycleHours, m.finishingDate, m.slackDays, m.risk.toUpperCase(),
      ]);
    } else if (activeUnit === 'logistics') {
      headers = ['Order Ref', 'Buyer', 'Style', 'Export Qty', 'Carton Pack', 'Final AQL', 'Container Bay', 'Ex-Factory', 'Slack Days', 'Risk'];
      rows = unitMpsRows.map((m) => [
        `"${m.orderRef}"`, `"${m.buyer}"`, `"${m.styleNo}"`, m.orderQty, m.packDate,
        m.finalAqlDate, '"CNT-01 · 40ft HQ"', m.targetShipDate, m.slackDays, m.risk.toUpperCase(),
      ]);
    } else {
      headers = ['Order Ref', 'Buyer', 'Style', 'Order Qty', 'Cutting Start', 'Sewing Floor & Line', 'Daily Target', 'Sewing Start', 'Sewing End', 'Finishing / Poly', 'Ex-Factory', 'Slack Days', 'Risk'];
      rows = unitMpsRows.map((m) => [
        `"${m.orderRef}"`, `"${m.buyer}"`, `"${m.styleNo}"`, m.orderQty, m.cuttingStart,
        `"${m.sewingFloorLine}"`, m.dailySewTarget, m.sewingStart, m.sewingEnd, m.finishingDate, m.targetShipDate, m.slackDays, m.risk.toUpperCase(),
      ]);
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `${activeUnit.toUpperCase()}_Plan_MPS_${todayIso}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`${unitMeta.shortLabel} CSV exported`);
  };

  const unitCapacity = useMemo(
    () =>
      buildUnitCapacityAllocation(
        activeUnit,
        filteredUnifiedOrders.map((o) => ({
          orderRef: o.orderRef,
          buyer: o.buyer,
          styleNo: o.styleNo,
          orderQty: o.orderQty,
          unit: o.unit,
          washType: o.washType,
          shipDate: o.shipDate,
          daysLeft: o.daysLeft,
        }))
      ),
    [activeUnit, filteredUnifiedOrders]
  );

  // Build Unit-Specific MPS Schedule rows (combines live orders with AI CPM plan if generated)
  const unitMpsRows = useMemo(() => {
    const mpsLookup = new Map<string, MpsItem>();
    (planData?.mps || []).forEach((m) => {
      mpsLookup.set(String(m.order_id), m);
      if (m.file_no) mpsLookup.set(m.file_no.toUpperCase(), m);
    });

    const sewingFloors = [
      'Floor A · Line 01',
      'Floor A · Line 02',
      'Floor A · Line 03',
      'Floor B · Line 04',
      'Floor B · Line 05',
      'Floor B · Line 06',
    ];
    const knitMachines = ['KNT-01 (30" S/J)', 'KNT-02 (34" Rib)', 'KNT-03 (32" Fleece)'];
    const dyeVessels = ['DYE-01 (HT Jet 600kg)', 'DYE-02 (Softflow 450kg)', 'DYE-03 (Reactive 250kg)'];
    const printMachines = ['PRT-01 (MHM 12-Col)', 'PRT-02 (Auto 8-Col)', 'EMB-01 (Tajima 15H)', 'DTG-01 (Digital)'];
    const washMachines = ['BW-01 (300kg)', 'BW-02 (300kg)', 'Tonello FL-01 (150kg)', 'OZONE-X1 (200kg)'];

    return filteredUnifiedOrders
      .map((ord, idx) => {
        const ai = mpsLookup.get(ord.id) || mpsLookup.get(ord.orderRef.toUpperCase());
        const qty = Math.max(0, ord.orderQty);
        const fabricKg = Math.max(120, Math.round(qty * 0.24));
        const dailySewTarget = ai?.daily_sewing_target || Math.max(850, Math.min(1650, Math.round(qty / Math.max(3, Math.ceil(qty / 1200)))));
        const risk: 'low' | 'medium' | 'high' | 'critical' =
          ai?.delay_risk ||
          (ord.shipmentRisk === 'overdue'
            ? 'critical'
            : ord.shipmentRisk === 'critical'
            ? 'high'
            : ord.shipmentRisk === 'tight'
            ? 'medium'
            : 'low');
        const slackDays = ai?.slack_days ?? ord.daysLeft;

        return {
          id: ord.id,
          orderRef: ord.orderRef,
          buyer: ord.buyer,
          styleNo: ord.styleNo,
          item: ord.item,
          orderQty: qty,
          fabricKg,
          washType: ord.washType,
          // Garments / Sewing
          cuttingStart: ai?.cutting_start || addDaysIso(ord.shipDate, -15),
          sewingFloorLine: sewingFloors[idx % sewingFloors.length],
          sewingStart: ai?.sewing_start || addDaysIso(ord.shipDate, -12),
          sewingEnd: ai?.sewing_end || addDaysIso(ord.shipDate, -6),
          dailySewTarget,
          finishingDate: ai?.finishing_date || addDaysIso(ord.shipDate, -3),
          // Fabric / Textile
          yarnInHouse: addDaysIso(ord.shipDate, -30),
          knitMachine: knitMachines[idx % knitMachines.length],
          knitDate: addDaysIso(ord.shipDate, -27),
          dyeVessel: dyeVessels[idx % dyeVessels.length],
          dyeDate: addDaysIso(ord.shipDate, -23),
          stenterQcDate: addDaysIso(ord.shipDate, -19),
          fabricIssueDate: addDaysIso(ord.shipDate, -17),
          // Print & Emb
          strikeOffDate: addDaysIso(ord.shipDate, -19),
          screenPrepDate: addDaysIso(ord.shipDate, -16),
          printMachine: printMachines[idx % printMachines.length],
          printRunDate: addDaysIso(ord.shipDate, -11),
          curingQcDate: addDaysIso(ord.shipDate, -9),
          returnToSewDate: addDaysIso(ord.shipDate, -8),
          // Wash
          washRecvDate: addDaysIso(ord.shipDate, -8),
          washMachine: ai?.wash_machine_type || washMachines[idx % washMachines.length],
          washBatchDate: ai?.wash_batch_date || addDaysIso(ord.shipDate, -6),
          washCycleHours: ai?.wash_cycle_hours || 2.5,
          // Export / Logistics
          packDate: addDaysIso(ord.shipDate, -4),
          finalAqlDate: addDaysIso(ord.shipDate, -3),
          containerDate: addDaysIso(ord.shipDate, -1),
          targetShipDate: ai?.target_ship_date || ord.shipDate,
          slackDays,
          risk,
        };
      })
      .filter((row) => selectedRiskFilter === 'all' || row.risk === selectedRiskFilter);
  }, [filteredUnifiedOrders, planData, selectedRiskFilter]);

  const graphOrders = useMemo(() => {
    if (selectedBuyerFilter === 'all') return erpOrdersForGraph;
    return erpOrdersForGraph.filter((o) => o.buyer === selectedBuyerFilter);
  }, [erpOrdersForGraph, selectedBuyerFilter]);

  return (
    <div className="space-y-5 w-full max-w-[1600px] mx-auto pb-12 font-sans">
      {/* Compact Header Bar + Unit-Wise Planning Switcher */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-3.5">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {unitMeta.label} &amp; TNA
              </h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                {unitMeta.headerBadge}
              </span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                {filteredUnifiedOrders.length} Orders
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {unitMeta.subtitle}
            </p>
          </div>

          {/* Global Buyer Filter + Sync + Auto-Plan */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <select
              value={selectedBuyerFilter}
              onChange={(e) => setSelectedBuyerFilter(e.target.value)}
              className="text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              aria-label="Filter by Buyer"
            >
              <option value="all">All Buyers ({uniqueBuyers.length})</option>
              {uniqueBuyers.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => refetchOverview()}
              disabled={isRefreshingOverview}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={isRefreshingOverview ? 'animate-spin' : ''} />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={activeTab === 'shipment' ? handleExportShipmentCsv : handleExportMpsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => handleGeneratePlan(true)}
              disabled={isGenerating || erpOrdersForGraph.length === 0}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold py-2 px-4 rounded-lg text-xs transition-colors cursor-pointer"
            >
              {isGenerating ? <RefreshCw className="animate-spin" size={14} /> : <Cpu size={14} />}
              <span>{isGenerating ? 'Planning...' : 'Auto-Plan'}</span>
            </button>
          </div>
        </div>

        {/* Unit-Wise Planning Selector Bar (Garments Sewing vs Fabric vs Print vs Wash vs Logistics) */}
        {allowedUnitOptions.length > 1 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mr-1.5 flex items-center gap-1">
              <Factory size={12} /> Unit Plan Mode:
            </span>
            {allowedUnitOptions.map((uKey) => {
              const meta = UNIT_PLANNING_META[uKey];
              const isSelected = activeUnit === uKey;
              return (
                <button
                  key={uKey}
                  type="button"
                  onClick={() => handleSelectUnit(uKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:text-indigo-800 hover:border-indigo-200'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Volume</p>
          <p className="text-xl font-black font-mono tabular-nums text-slate-900 mt-1">
            {formatNumber(shipmentSummary.totalQty)} <span className="text-xs font-semibold text-slate-400">pcs</span>
          </p>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active Orders</p>
          <p className="text-xl font-black font-mono tabular-nums text-indigo-700 mt-1">
            {filteredUnifiedOrders.length}
          </p>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Overdue / Critical</p>
          <p className="text-xl font-black font-mono tabular-nums text-rose-600 mt-1">
            {shipmentSummary.overdue + shipmentSummary.critical}
          </p>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Tight (≤14d)</p>
          <p className="text-xl font-black font-mono tabular-nums text-amber-600 mt-1">
            {shipmentSummary.tight}
          </p>
        </div>
        <div className="col-span-2 md:col-span-1 bg-white p-3.5 rounded-xl border border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">On Track</p>
          <p className="text-xl font-black font-mono tabular-nums text-emerald-600 mt-1">
            {shipmentSummary.onTrack}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-200 gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'schedule' as const, label: 'Resource Schedule', icon: Layers },
            { id: 'flow' as const, label: 'Order Flow Graph', icon: Network },
            { id: 'tna' as const, label: `TNA Calendar (${calendarMeta.daysInMonth}d)`, icon: Calendar },
            { id: 'shipment' as const, label: 'Shipment Follow-Up', icon: Truck },
            { id: 'mps' as const, label: 'MPS Schedule', icon: Clock },
            { id: 'capacity' as const, label: 'Capacity', icon: Cpu },
            { id: 'simulate' as const, label: 'Simulator', icon: Zap },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-xs font-bold uppercase tracking-wide transition-colors border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(activeTab === 'tna' || activeTab === 'shipment') && (
          <div className="relative pb-1.5">
            <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ERP / Order / Style..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 w-52"
            />
          </div>
        )}
      </div>

      {/* Main Content */}
      {isOrdersLoading ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-slate-200">
          <RefreshCw className="animate-spin text-indigo-600 mb-2" size={28} />
          <p className="text-xs font-bold text-slate-600">Loading Planning Data...</p>
        </div>
      ) : (
        <div>
          {/* TAB 0: INTERACTIVE UNIT-WISE RESOURCE SCHEDULE GANTT BOARD */}
          {activeTab === 'schedule' && (
            <ResourceScheduleGantt
              unitScope={activeUnit}
              orders={filteredUnifiedOrders.map((o) => ({
                id: o.id,
                orderRef: o.orderRef,
                buyer: o.buyer,
                styleNo: o.styleNo,
                orderQty: o.orderQty,
                washType: o.washType,
                unit: o.unit,
                shipDate: o.shipDate,
                status: o.status,
              }))}
            />
          )}

          {/* TAB 1: LIVE ORDER FLOW DIRECTED GRAPH (Moved from Wash Dashboard to Planning Dept) */}
          {activeTab === 'flow' && (
            <div className="space-y-4">
              <D3OrderFlowGraph
                orders={graphOrders}
                logs={dailyLogs}
                workOrders={workOrders}
                isLoading={isOrdersLoading}
                isRefreshing={isRefreshingOverview}
                dataUpdatedAt={dataUpdatedAt}
                onRefresh={() => refetchOverview()}
              />
            </div>
          )}

          {/* TAB 2: 30/31-DAY FULL MONTHLY TNA CALENDAR */}
          {activeTab === 'tna' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {/* Month Controls + Legend */}
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMonth((m) => shiftMonthValue(m, -1))}
                      className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title="Previous Month"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <input
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedMonth((m) => shiftMonthValue(m, 1))}
                      className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                      title="Next Month"
                    >
                      <ChevronRight size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMonth(getCurrentMonthValue())}
                      className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Today
                    </button>
                    <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                      {calendarMeta.monthLabel} • {calendarMeta.daysInMonth} Days
                    </span>
                    {milestonesInSelectedMonth === 0 && firstActiveMonth && firstActiveMonth !== selectedMonth && (
                      <button
                        type="button"
                        onClick={() => setSelectedMonth(firstActiveMonth)}
                        className="text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        Jump to {firstActiveMonth}
                      </button>
                    )}
                  </div>

                  {/* Unit-Specific Milestone Color Legend */}
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                    {Object.values(activeMilestoneStyles).map((st) => (
                      <span
                        key={st.code}
                        className={`px-2 py-0.5 rounded border ${st.badge}`}
                      >
                        {st.code}: {st.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Clicked Milestone Inspector */}
                {selectedMarkerDetail && (
                  <div className="px-4 py-2.5 bg-indigo-50 border-b border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-indigo-700">{selectedMarkerDetail.orderRef}</span>
                      <span className="font-bold text-slate-800">{selectedMarkerDetail.buyer}</span>
                      <span className="text-slate-500">({selectedMarkerDetail.styleNo})</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                          activeMilestoneStyles[selectedMarkerDetail.marker.code]?.badge ||
                          'bg-slate-100 text-slate-800 border-slate-300'
                        }`}
                      >
                        {selectedMarkerDetail.marker.label}
                      </span>
                      <span className="font-mono text-slate-700">Target: {formatDate(selectedMarkerDetail.marker.date)}</span>
                      <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                        {selectedMarkerDetail.marker.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedMarkerDetail(null)}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                )}

                {/* 30/31-Day Horizontal TNA Matrix */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                        <th className="sticky left-0 z-20 bg-slate-100 px-3 py-2 border-r border-slate-200 min-w-[210px] font-bold uppercase text-[10px]">
                          ERP / Order • Buyer • Ship
                        </th>
                        {calendarMeta.days.map((d) => (
                          <th
                            key={d.iso}
                            className={`px-1 py-1.5 text-center border-r border-slate-200 min-w-[36px] font-mono ${
                              d.isToday
                                ? 'bg-indigo-600 text-white'
                                : d.isFriday
                                ? 'bg-rose-50 text-rose-700'
                                : 'text-slate-700'
                            }`}
                          >
                            <div className="text-[11px] font-black leading-tight">{d.day}</div>
                            <div className={`text-[9px] font-semibold ${d.isToday ? 'text-indigo-100' : 'text-slate-400'}`}>
                              {d.weekday}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredUnifiedOrders.length === 0 ? (
                        <tr>
                          <td colSpan={calendarMeta.daysInMonth + 1} className="p-10 text-center text-slate-400 text-xs">
                            No orders found for selected filters.
                          </td>
                        </tr>
                      ) : (
                        filteredUnifiedOrders.map((ord) => {
                          const markerByDate = new Map<string, CalendarMilestoneMarker[]>();
                          ord.milestones.forEach((m) => {
                            if (!markerByDate.has(m.date)) markerByDate.set(m.date, []);
                            markerByDate.get(m.date)!.push(m);
                          });

                          return (
                            <tr key={ord.id + ord.orderRef} className="hover:bg-slate-50/70">
                              <td className="sticky left-0 z-10 bg-white px-3 py-2 border-r border-slate-200 align-middle">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono font-bold text-indigo-700 truncate max-w-[120px]" title={ord.orderRef}>
                                    {ord.orderRef}
                                  </span>
                                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                                    {formatNumber(ord.orderQty)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1 mt-0.5">
                                  <span className="font-bold text-slate-800 truncate max-w-[115px]" title={ord.buyer}>
                                    {ord.buyer}
                                  </span>
                                  <span className="text-[10px] font-mono text-slate-500">
                                    {formatDate(ord.shipDate)}
                                  </span>
                                </div>
                              </td>

                              {calendarMeta.days.map((d) => {
                                const markers = markerByDate.get(d.iso) || [];
                                return (
                                  <td
                                    key={d.iso}
                                    className={`px-0.5 py-1.5 text-center border-r border-slate-100 align-middle ${
                                      d.isToday
                                        ? 'bg-indigo-50/70'
                                        : d.isFriday
                                        ? 'bg-rose-50/40'
                                        : ''
                                    }`}
                                  >
                                    {markers.length > 0 && (
                                      <div className="flex flex-col items-center gap-0.5">
                                        {markers.map((mk, mIdx) => {
                                          const style = activeMilestoneStyles[mk.code] || {
                                            badge: 'bg-slate-100 text-slate-800 border-slate-300',
                                          };
                                          const isDelayedTerminal =
                                            (mk.code === 'SHP' || mk.code === 'FDL' || mk.code === 'RET' || mk.code === 'WDL') &&
                                            mk.status === 'delayed';
                                          return (
                                            <button
                                              key={`${mk.code}-${mIdx}`}
                                              type="button"
                                              onClick={() =>
                                                setSelectedMarkerDetail({
                                                  orderRef: ord.orderRef,
                                                  buyer: ord.buyer,
                                                  styleNo: ord.styleNo,
                                                  marker: mk,
                                                })
                                              }
                                              title={`${ord.orderRef} (${ord.buyer}) — ${mk.label}: ${mk.date} (${mk.status})`}
                                              className={`px-1 py-0.5 rounded border text-[9px] font-extrabold leading-none tracking-tight cursor-pointer transition-transform hover:scale-105 ${
                                                isDelayedTerminal
                                                  ? 'bg-rose-600 text-white border-rose-700'
                                                  : style.badge
                                              }`}
                                            >
                                              {mk.code}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Unit-Specific Critical Path Cards (Derived directly from active unit's TNA milestones) */}
              {filteredUnifiedOrders.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredUnifiedOrders.slice(0, 9).map((ord) => (
                    <div
                      key={ord.id + ord.orderRef}
                      className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-2">
                          <div>
                            <h4 className="font-bold text-slate-900 text-xs">{ord.buyer}</h4>
                            <p className="text-[11px] text-indigo-600 font-mono">{ord.styleNo} • {ord.orderRef}</p>
                          </div>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-bold rounded">
                            {unitMeta.shortLabel} ({ord.milestones.length} Steps)
                          </span>
                        </div>
                        <div className="space-y-2">
                          {ord.milestones.map((m, mIdx) => (
                            <div key={mIdx} className="flex items-center justify-between text-xs gap-2">
                              <span className={`truncate ${m.status === 'delayed' ? 'text-rose-700 font-bold' : 'text-slate-700'}`}>
                                <span className="font-mono text-[10px] font-extrabold text-slate-500 mr-1.5">[{m.code}]</span>
                                {m.label}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                {formatDate(m.date)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SHIPMENT FOLLOW-UP (All ERP/Order-Based with Buyer Filter) */}
          {activeTab === 'shipment' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Truck size={16} className="text-indigo-600" />
                    Shipment Follow-Up (All ERP / Orders)
                  </h3>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                    {shipmentFilteredOrders.length} Orders
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={shipmentStatusFilter}
                    onChange={(e) => setShipmentStatusFilter(e.target.value)}
                    className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700"
                  >
                    <option value="all">All Status</option>
                    <option value="overdue">Overdue</option>
                    <option value="critical">Critical (≤7d)</option>
                    <option value="tight">Tight (≤14d)</option>
                    <option value="on_track">On Track</option>
                    <option value="shipped">Shipped</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleExportShipmentCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
                  >
                    <Download size={13} />
                    Export Follow-Up
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5">ERP / Order No</th>
                      <th className="px-3 py-2.5">Buyer</th>
                      <th className="px-3 py-2.5">Style / Color</th>
                      <th className="px-3 py-2.5 text-right">Order Qty</th>
                      <th className="px-3 py-2.5 text-right">Recv</th>
                      <th className="px-3 py-2.5 text-right">Deliv</th>
                      <th className="px-3 py-2.5 text-right">WIP</th>
                      <th className="px-3 py-2.5">Stage</th>
                      <th className="px-3 py-2.5">Ship Date</th>
                      <th className="px-3 py-2.5 text-center">Days Left</th>
                      <th className="px-3 py-2.5">Follow-Up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shipmentFilteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="p-10 text-center text-slate-400">
                          No orders match the selected buyer or status filter.
                        </td>
                      </tr>
                    ) : (
                      shipmentFilteredOrders.map((ord) => {
                        const pct = ord.orderQty > 0 ? Math.min(100, Math.round((ord.totalDel / ord.orderQty) * 100)) : 0;
                        return (
                          <tr key={ord.id + ord.orderRef} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5">
                              <span className="font-mono font-bold text-indigo-700 block">{ord.orderRef}</span>
                              <span className="text-[10px] text-slate-400">{ord.source}</span>
                            </td>
                            <td className="px-3 py-2.5 font-bold text-slate-900">{ord.buyer}</td>
                            <td className="px-3 py-2.5">
                              <span className="font-semibold text-slate-800 block">{ord.styleNo}</span>
                              <span className="text-[10px] text-slate-500">{ord.color}</span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                              {formatNumber(ord.orderQty)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                              {formatNumber(ord.totalRecv)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                              {formatNumber(ord.totalDel)}
                              <span className="block text-[9px] text-slate-400">{pct}%</span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700 font-semibold">
                              {formatNumber(ord.wip)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                {ord.currentStage}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                              {formatDate(ord.shipDate)}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] ${
                                  ord.shipmentRisk === 'shipped'
                                    ? 'bg-slate-100 text-slate-600'
                                    : ord.daysLeft < 0
                                    ? 'bg-rose-100 text-rose-800'
                                    : ord.daysLeft <= 7
                                    ? 'bg-orange-100 text-orange-800'
                                    : ord.daysLeft <= 14
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {ord.shipmentRisk === 'shipped'
                                  ? 'Done'
                                  : ord.daysLeft > 0
                                  ? `+${ord.daysLeft}d`
                                  : `${ord.daysLeft}d`}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              {ord.shipmentRisk === 'overdue' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                                  <AlertCircle size={11} /> Overdue
                                </span>
                              ) : ord.shipmentRisk === 'critical' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-100 text-orange-800 text-[10px] font-bold uppercase">
                                  <AlertCircle size={11} /> Critical
                                </span>
                              ) : ord.shipmentRisk === 'tight' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                                  Tight
                                </span>
                              ) : ord.shipmentRisk === 'shipped' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                                  <CheckCircle2 size={11} /> Shipped
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                                  <CheckCircle2 size={11} /> On Track
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: UNIT-SPECIFIC MASTER PRODUCTION SCHEDULE (MPS) */}
          {activeTab === 'mps' && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap justify-between items-center gap-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Calendar size={16} className="text-indigo-600" />
                  {unitMeta.mpsTitle}
                </h3>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedRiskFilter}
                    onChange={(e) => setSelectedRiskFilter(e.target.value)}
                    className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-700"
                  >
                    <option value="all">All Risk</option>
                    <option value="low">On-Track</option>
                    <option value="medium">Watch</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                  <span className="text-xs font-mono font-bold text-slate-600">
                    {unitMpsRows.length} Orders
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Order / Buyer</th>
                      <th className="p-3">Style</th>
                      {activeUnit === 'textile' ? (
                        <>
                          <th className="p-3 text-right">Req Fabric</th>
                          <th className="p-3">Yarn In-House</th>
                          <th className="p-3">Knitting M/C</th>
                          <th className="p-3">Dyeing Vessel</th>
                          <th className="p-3">Stenter / QC</th>
                          <th className="p-3">Issue to Cut</th>
                        </>
                      ) : activeUnit === 'print-emb' ? (
                        <>
                          <th className="p-3 text-right">Panel Qty</th>
                          <th className="p-3">Strike-Off</th>
                          <th className="p-3">Screen / CAD</th>
                          <th className="p-3">Print / Emb M/C</th>
                          <th className="p-3">Curing &amp; QC</th>
                          <th className="p-3">Return to Sew</th>
                        </>
                      ) : activeUnit === 'wash' ? (
                        <>
                          <th className="p-3 text-right">Qty</th>
                          <th className="p-3">Wash Type</th>
                          <th className="p-3">Sew Recv</th>
                          <th className="p-3">Washing M/C</th>
                          <th className="p-3">Wash Batch</th>
                          <th className="p-3">Deliv to Finish</th>
                        </>
                      ) : activeUnit === 'logistics' ? (
                        <>
                          <th className="p-3 text-right">Export Qty</th>
                          <th className="p-3">Carton Pack</th>
                          <th className="p-3">Final AQL</th>
                          <th className="p-3">Container Bay</th>
                          <th className="p-3">Ex-Factory</th>
                          <th className="p-3">Vessel Cut-Off</th>
                        </>
                      ) : (
                        /* Garments (Sewing) & All Units Master */
                        <>
                          <th className="p-3 text-right">Order Qty</th>
                          <th className="p-3">Cutting Start</th>
                          <th className="p-3">Sewing Floor &amp; Line</th>
                          <th className="p-3 text-right">Daily Target</th>
                          <th className="p-3">Finishing / Poly</th>
                          <th className="p-3">Ex-Factory</th>
                        </>
                      )}
                      <th className="p-3 text-center">Slack</th>
                      <th className="p-3">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unitMpsRows.map((item) => (
                      <tr key={item.id + item.orderRef} className="hover:bg-slate-50">
                        <td className="p-3">
                          <span className="font-bold text-slate-900 block">{item.buyer}</span>
                          <span className="font-mono text-indigo-600 text-[11px]">{item.orderRef}</span>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-slate-800 block">{item.styleNo}</span>
                          <span className="text-slate-500 text-[10px]">{item.item}</span>
                        </td>

                        {activeUnit === 'textile' ? (
                          <>
                            <td className="p-3 text-right font-mono font-bold tabular-nums">{formatNumber(item.fabricKg)} kg</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.yarnInHouse)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-indigo-50 text-indigo-800 text-[11px] font-bold rounded border border-indigo-200 block w-fit">
                                {item.knitMachine}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500">{formatDate(item.knitDate)}</span>
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-cyan-50 text-cyan-800 text-[11px] font-bold rounded border border-cyan-200 block w-fit">
                                {item.dyeVessel}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500">{formatDate(item.dyeDate)}</span>
                            </td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.stenterQcDate)}</td>
                            <td className="p-3 font-mono font-bold text-emerald-700">{formatDate(item.fabricIssueDate)}</td>
                          </>
                        ) : activeUnit === 'print-emb' ? (
                          <>
                            <td className="p-3 text-right font-mono font-bold tabular-nums">{formatNumber(item.orderQty)} pcs</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.strikeOffDate)}</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.screenPrepDate)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-violet-50 text-violet-800 text-[11px] font-bold rounded border border-violet-200 inline-flex items-center gap-1">
                                <Palette size={11} /> {item.printMachine}
                              </span>
                              <span className="block text-[10px] font-mono text-slate-500">{formatDate(item.printRunDate)}</span>
                            </td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.curingQcDate)}</td>
                            <td className="p-3 font-mono font-bold text-emerald-700">{formatDate(item.returnToSewDate)}</td>
                          </>
                        ) : activeUnit === 'wash' ? (
                          <>
                            <td className="p-3 text-right font-mono font-bold tabular-nums">{formatNumber(item.orderQty)} pcs</td>
                            <td className="p-3 font-semibold text-slate-700">{item.washType}</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.washRecvDate)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-sky-50 text-sky-800 text-[11px] font-bold rounded border border-sky-200 inline-flex items-center gap-1">
                                <WashingMachine size={11} /> {item.washMachine}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.washBatchDate)} ({item.washCycleHours}h)</td>
                            <td className="p-3 font-mono font-bold text-emerald-700">{formatDate(item.finishingDate)}</td>
                          </>
                        ) : activeUnit === 'logistics' ? (
                          <>
                            <td className="p-3 text-right font-mono font-bold tabular-nums">{formatNumber(item.orderQty)} pcs</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.packDate)}</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.finalAqlDate)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-blue-50 text-blue-800 text-[11px] font-bold rounded border border-blue-200">
                                CNT-01 · 40ft HQ
                              </span>
                            </td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.containerDate)}</td>
                            <td className="p-3 font-mono font-bold text-emerald-700">{formatDate(item.targetShipDate)}</td>
                          </>
                        ) : (
                          /* Garments (Sewing) & All Units Master — Sewing Floor & Line Allocation */
                          <>
                            <td className="p-3 text-right font-mono font-bold tabular-nums">{formatNumber(item.orderQty)}</td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.cuttingStart)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-blue-50 text-blue-800 text-[11px] font-bold rounded border border-blue-200 inline-flex items-center gap-1">
                                <Scissors size={11} /> {item.sewingFloorLine}
                              </span>
                              <span className="block text-[10px] font-mono text-slate-500">
                                {formatDate(item.sewingStart)} → {formatDate(item.sewingEnd)}
                              </span>
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-indigo-700 tabular-nums">
                              {formatNumber(item.dailySewTarget)}/d
                            </td>
                            <td className="p-3 font-mono text-slate-700">{formatDate(item.finishingDate)}</td>
                            <td className="p-3 font-mono font-bold text-slate-900">{formatDate(item.targetShipDate)}</td>
                          </>
                        )}

                        <td className="p-3 text-center font-mono font-bold">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] ${
                              item.slackDays > 2
                                ? 'bg-emerald-50 text-emerald-700'
                                : item.slackDays >= 0
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {item.slackDays > 0 ? `+${item.slackDays}d` : `${item.slackDays}d`}
                          </span>
                        </td>
                        <td className="p-3 uppercase text-[10px] font-bold">
                          <span
                            className={`px-2 py-0.5 rounded ${
                              item.risk === 'critical'
                                ? 'bg-rose-100 text-rose-800'
                                : item.risk === 'high'
                                ? 'bg-orange-100 text-orange-800'
                                : item.risk === 'medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {item.risk}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {unitMpsRows.length === 0 && (
                      <tr>
                        <td colSpan={10} className="p-10 text-center text-slate-400">
                          No orders match the selected buyer or risk filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: UNIT-WISE CAPACITY PLANNER (Sewing Floors/Lines for Garments, Knitting/Dyeing for Fabric, Carousels/Emb for Print, Washers ONLY for Wash) */}
          {activeTab === 'capacity' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    {activeUnit === 'wash' ? (
                      <WashingMachine size={17} className="text-sky-600" />
                    ) : activeUnit === 'print-emb' ? (
                      <Palette size={17} className="text-violet-600" />
                    ) : activeUnit === 'garments' ? (
                      <Scissors size={17} className="text-indigo-600" />
                    ) : (
                      <Layers size={17} className="text-indigo-600" />
                    )}
                    {unitMeta.capacityPrimaryTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleGeneratePlan(true)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={12} /> Recalculate
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {unitCapacity.primary.map((card) => (
                    <div key={card.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">
                            {card.subGroup}
                          </span>
                          <p className="font-bold text-slate-900 text-xs truncate">{card.code}</p>
                          <p className="text-[11px] text-slate-500 truncate">{card.name}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono shrink-0 ${
                            card.status === 'overloaded'
                              ? 'bg-rose-100 text-rose-800'
                              : card.status === 'near_capacity'
                              ? 'bg-amber-100 text-amber-800'
                              : card.status === 'balanced'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {card.utilizationPct}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-1.5 my-2 overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full ${
                            card.utilizationPct > 100
                              ? 'bg-rose-500'
                              : card.utilizationPct >= 88
                              ? 'bg-amber-500'
                              : 'bg-indigo-600'
                          }`}
                          style={{ width: `${Math.min(100, card.utilizationPct)}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-[11px] mt-2 pt-2 border-t border-slate-200">
                        <div>
                          <p className="text-[9px] text-slate-500 uppercase font-bold">{card.metric1Label}</p>
                          <p className="font-mono font-bold text-slate-800">{card.metric1Value}</p>
                        </div>
                        <div>
                          <p className="text-[9px] text-slate-500 uppercase font-bold">{card.metric2Label}</p>
                          <p className="font-mono font-bold text-indigo-700">{card.metric2Value}</p>
                        </div>
                        <div>
                          <p className="text-[9px] text-slate-500 uppercase font-bold">{card.metric3Label}</p>
                          <p className="font-mono font-bold text-emerald-700">{card.metric3Value}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {unitCapacity.secondary.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4">
                    <Cpu size={17} className="text-slate-700" />
                    {unitMeta.capacitySecondaryTitle}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {unitCapacity.secondary.map((card) => (
                      <div key={card.id} className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase text-slate-500 block">{card.subGroup}</span>
                            <p className="font-bold text-slate-900 text-xs truncate">{card.code}</p>
                            <p className="text-[11px] text-slate-500 truncate">{card.name}</p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono shrink-0 ${
                              card.status === 'overloaded'
                                ? 'bg-rose-100 text-rose-800'
                                : card.status === 'near_capacity'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {card.utilizationPct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-2.5 pt-2 border-t border-slate-100 space-y-1 font-mono">
                          <div className="flex justify-between">
                            <span className="text-slate-500">{card.metric1Label}</span>
                            <span className="font-bold text-slate-800">{card.metric1Value}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">{card.metric2Label}</span>
                            <span className="font-bold text-indigo-700">{card.metric2Value}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">{card.metric3Label}</span>
                            <span className="font-bold text-emerald-700">{card.metric3Value}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: UNIT-SPECIFIC SIMULATOR & BOTTLENECKS */}
          {activeTab === 'simulate' && (
            <div className="space-y-4">
              {unitCapacity.bottlenecks.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <ShieldAlert size={16} className="text-amber-500" />
                    Active {unitMeta.shortLabel} Bottlenecks
                  </h3>
                  <div className="space-y-2">
                    {unitCapacity.bottlenecks.map((bn, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                          bn.severity === 'high'
                            ? 'bg-rose-50 border-rose-200'
                            : bn.severity === 'medium'
                            ? 'bg-amber-50 border-amber-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <span className="font-bold uppercase text-[10px] mr-2 text-slate-700">{bn.area}</span>
                          <span className="font-semibold text-slate-800">{bn.description}</span>
                          <span className="block text-slate-600 mt-0.5">{bn.suggested_action}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('capacity')}
                          className="text-indigo-700 font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          Inspect Capacity <ArrowRight size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Zap size={16} className="text-indigo-600" />
                    {unitMeta.shortLabel} What-If Scenario Simulator
                  </h3>
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-bold">
                    {(['auto', 'flm', 'omniroute'] as const).map((p) => {
                      const label = p === 'auto' ? 'Auto' : p === 'flm' ? 'Fast' : 'Balanced';
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setSelectedProvider(p)}
                          className={`px-2.5 py-1 rounded uppercase cursor-pointer ${
                            selectedProvider === p ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {unitMeta.simulatorPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setScenarioPrompt(preset);
                        handleRunSimulation(preset);
                      }}
                      className="text-xs bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={scenarioPrompt}
                    onChange={(e) => setScenarioPrompt(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRunSimulation()}
                    placeholder={unitMeta.simulatorPlaceholder}
                    className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleRunSimulation()}
                    disabled={isSimulating || !scenarioPrompt.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSimulating ? <RefreshCw className="animate-spin" size={14} /> : <Send size={14} />}
                    <span>Run</span>
                  </button>
                </div>

                {simulationResult && (
                  <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-900">Impact Analysis</span>
                      <span className="font-mono font-bold text-indigo-700">{simulationResult.confidenceScore}%</span>
                    </div>
                    <p className="text-slate-700">{simulationResult.impactAnalysis}</p>
                    <ul className="space-y-1">
                      {simulationResult.suggestedAdjustments.map((adj, idx) => (
                        <li key={idx} className="text-slate-800 font-medium flex items-start gap-1.5">
                          <TrendingUp size={12} className="text-indigo-600 mt-0.5 shrink-0" />
                          <span>{adj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <ErpAiChatWidget embedded />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
