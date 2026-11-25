import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { Link } from "react-router-dom";
import {
  GitBranch,
  Network,
  Play,
  Pause,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  AlertTriangle,
  ArrowRight,
  Layers,
  X,
} from "lucide-react";
import type { DailyLog, Order } from "../lib/api";
import { formatNumber } from "../lib/utils";

export interface D3OrderFlowGraphProps {
  orders: Order[];
  logs: DailyLog[];
  workOrders?: any[];
  isLoading?: boolean;
  isRefreshing?: boolean;
  dataUpdatedAt?: number;
  onRefresh?: () => void;
}

type HealthState = "nominal" | "active" | "warning" | "bottleneck" | "idle";
type LayoutMode = "pipeline" | "force";
type GranularityMode = "units" | "subunits";
type StatusFilter = "all" | "running" | "pending" | "ready";

interface ComputedOrderState {
  order: Order;
  unit: string;
  orderQty: number;
  totalRcv: number;
  totalDel: number;
  todayRcv: number;
  todayDel: number;
  balance: number;
  ready: number;
  hasPrintEmb: boolean;
  hasWash: boolean;
  hasCpl: boolean;
  isOverdue: boolean;
  stageStatus: "pending" | "running" | "ready" | "delivered";
  currentStageId: string;
}

interface FlowNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  subtitle: string;
  column: number; // 0..5 horizontal rank for structured DAG
  row: number; // vertical slot index
  accent: string;
  orderCount: number;
  activeHereCount: number;
  totalOrderQty: number;
  receivedQty: number;
  deliveredQty: number;
  wipQty: number;
  readyQty: number;
  todayFlowQty: number;
  overdueCount: number;
  completionPct: number;
  wipRatioPct: number;
  health: HealthState;
  orders: ComputedOrderState[];
}

interface FlowEdge extends d3.SimulationLinkDatum<FlowNode> {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
  condition: string;
  orderCount: number;
  pieceVolume: number;
  todayVolume: number;
  kind: "primary" | "conditional" | "bypass";
}

function isNonEmptyProcess(val?: string | null): boolean {
  if (!val) return false;
  const clean = String(val).trim().toLowerCase();
  return clean !== "" && clean !== "none" && clean !== "no" && clean !== "-" && clean !== "n/a";
}

function compactQty(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function healthLabel(health: HealthState): string {
  switch (health) {
    case "bottleneck":
      return "Bottleneck";
    case "warning":
      return "High WIP";
    case "active":
      return "Flowing";
    case "nominal":
      return "On Track";
    default:
      return "Idle";
  }
}

function healthColor(health: HealthState): string {
  switch (health) {
    case "bottleneck":
      return "#DC2626";
    case "warning":
      return "#D97706";
    case "active":
      return "#2563EB";
    case "nominal":
      return "#16A34A";
    default:
      return "#64748B";
  }
}

export default function D3OrderFlowGraph({
  orders,
  logs,
  workOrders = [],
  isLoading = false,
  isRefreshing = false,
  dataUpdatedAt,
  onRefresh,
}: D3OrderFlowGraphProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simulationRef = useRef<d3.Simulation<FlowNode, FlowEdge> | null>(null);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>("pipeline");
  const [granularity, setGranularity] = useState<GranularityMode>("units");
  const [buyerFilter, setBuyerFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [liveAutoSync, setLiveAutoSync] = useState<boolean>(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : false
  );
  const [containerWidth, setContainerWidth] = useState<number>(960);

  // Watch html.dark class changes so SVG redraws with proper contrast
  useEffect(() => {
    if (typeof document === "undefined") return;
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  // Responsive ResizeObserver for D3 canvas width
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 240) setContainerWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Live 15-second polling when enabled
  useEffect(() => {
    if (!liveAutoSync || !onRefresh) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        onRefresh();
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [liveAutoSync, onRefresh]);

  // Buyer filter list
  const buyers = useMemo(() => {
    const set = new Set<string>();
    orders.forEach((o) => {
      if (o.buyer && o.buyer.trim()) set.add(o.buyer.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [orders]);

  // Compute live per-order status from orders + daily logs
  const computedOrders = useMemo<ComputedOrderState[]>(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    const nowTime = Date.now();
    const map = new Map<string, ComputedOrderState>();

    orders.forEach((o) => {
      if (!o.id) return;
      const shipTs = o.erp_ship_date ? Date.parse(o.erp_ship_date) : NaN;
      const hasPrintEmb = isNonEmptyProcess(o.print_emb);
      const hasWash = isNonEmptyProcess(o.wash_type);
      const hasCpl = Number(o.cpl_qty_kg || 0) > 0;

      map.set(o.id, {
        order: o,
        unit: "INCTL",
        orderQty: Math.max(0, Number(o.order_qty || 0)),
        totalRcv: 0,
        totalDel: 0,
        todayRcv: 0,
        todayDel: 0,
        balance: 0,
        ready: 0,
        hasPrintEmb,
        hasWash,
        hasCpl,
        isOverdue: !Number.isNaN(shipTs) && shipTs < nowTime,
        stageStatus: "pending",
        currentStageId: "intake",
      });
    });

    const sortedLogs = [...logs].sort(
      (a, b) => new Date(a.log_date || 0).getTime() - new Date(b.log_date || 0).getTime()
    );

    sortedLogs.forEach((log) => {
      const rec = map.get(log.erp_order);
      if (!rec) return;
      const rcv = Number(log.received_qty || 0);
      const del = Number(log.delivered_qty || 0);
      rec.totalRcv += rcv;
      rec.totalDel += del;
      if (log.log_date && log.log_date.startsWith(todayStr)) {
        rec.todayRcv += rcv;
        rec.todayDel += del;
      }
      rec.balance = Math.max(0, rec.totalRcv - rec.totalDel);
      if (log.unit && log.unit.trim()) rec.unit = log.unit.trim();
      if (log.ready_for_delivery_qty !== undefined && log.ready_for_delivery_qty !== null) {
        rec.ready = Number(log.ready_for_delivery_qty || 0);
      }
    });

    const result: ComputedOrderState[] = [];
    map.forEach((rec) => {
      const statusLower = String(rec.order.status || "").toLowerCase();
      if (
        (rec.orderQty > 0 && rec.totalDel >= rec.orderQty * 0.95) ||
        statusLower === "completed" ||
        statusLower === "delivered"
      ) {
        rec.stageStatus = "delivered";
        rec.currentStageId = "logistics";
        rec.isOverdue = false;
      } else if (rec.ready > 0) {
        rec.stageStatus = "ready";
        rec.currentStageId = "finishing";
      } else if (rec.totalRcv > 0 || statusLower === "running") {
        rec.stageStatus = "running";
        rec.currentStageId = rec.hasWash || rec.totalRcv > 0 ? "wash" : "garments";
      } else if (rec.hasPrintEmb) {
        rec.stageStatus = "pending";
        rec.currentStageId = "print_emb";
      } else if (isNonEmptyProcess(rec.order.sew_floor || rec.order.floor)) {
        rec.stageStatus = "pending";
        rec.currentStageId = "garments";
      } else if (rec.hasCpl) {
        rec.stageStatus = "pending";
        rec.currentStageId = "textile";
      } else {
        rec.stageStatus = "pending";
        rec.currentStageId = "intake";
      }

      if (buyerFilter !== "all" && (rec.order.buyer || "").trim() !== buyerFilter) {
        return;
      }
      if (statusFilter === "running" && rec.stageStatus !== "running") return;
      if (statusFilter === "pending" && rec.stageStatus !== "pending") return;
      if (statusFilter === "ready" && rec.stageStatus !== "ready" && rec.stageStatus !== "delivered") {
        return;
      }
      result.push(rec);
    });

    return result;
  }, [orders, logs, buyerFilter, statusFilter]);

  // Build directed graph nodes & edges from live order states
  const graphData = useMemo<{ nodes: FlowNode[]; edges: FlowEdge[] }>(() => {
    const computeHealth = (
      orderCount: number,
      wipQty: number,
      totalOrderQty: number,
      overdueCount: number,
      todayFlow: number,
      isTerminal = false
    ): HealthState => {
      if (orderCount === 0) return "idle";
      if (isTerminal) return todayFlow > 0 ? "active" : "nominal";
      const wipRatio = totalOrderQty > 0 ? wipQty / totalOrderQty : 0;
      if (overdueCount > 0 || wipRatio > 0.72) return "bottleneck";
      if (wipRatio > 0.45) return "warning";
      if (todayFlow > 0) return "active";
      return "nominal";
    };

    const makeNode = (
      id: string,
      label: string,
      subtitle: string,
      column: number,
      row: number,
      accent: string,
      items: ComputedOrderState[],
      metricMode: "intake" | "textile" | "garments" | "print" | "wash" | "finishing" | "logistics" | "subunit"
    ): FlowNode => {
      const totalOrderQty = items.reduce((s, r) => s + r.orderQty, 0);
      const receivedQty = items.reduce((s, r) => s + r.totalRcv, 0);
      const deliveredQty = items.reduce((s, r) => s + r.totalDel, 0);
      const readyQty = items.reduce((s, r) => s + r.ready, 0);
      const todayFlowQty = items.reduce((s, r) => s + r.todayRcv + r.todayDel, 0);
      const overdueCount = items.filter((r) => r.isOverdue).length;

      let wipQty = items.reduce((s, r) => s + r.balance, 0);
      if (metricMode === "intake") {
        wipQty = items.filter((r) => r.totalRcv === 0).reduce((s, r) => s + r.orderQty, 0);
      } else if (metricMode === "textile" || metricMode === "garments" || metricMode === "print") {
        wipQty = items.reduce((s, r) => s + Math.max(0, r.orderQty - r.totalRcv), 0);
      } else if (metricMode === "finishing") {
        wipQty = readyQty;
      } else if (metricMode === "logistics") {
        wipQty = 0;
      }

      const completionPct =
        totalOrderQty > 0
          ? Math.min(
              100,
              Math.round(
                ((metricMode === "logistics" || metricMode === "finishing"
                  ? deliveredQty + (metricMode === "finishing" ? readyQty : 0)
                  : receivedQty) /
                  totalOrderQty) *
                  100
              )
            )
          : 0;
      const wipRatioPct =
        totalOrderQty > 0 ? Math.min(100, Math.round((wipQty / totalOrderQty) * 100)) : 0;

      const activeHereCount = items.filter((r) =>
        metricMode === "subunit" ? r.balance > 0 || r.stageStatus === "running" : r.currentStageId === id
      ).length;

      return {
        id,
        label,
        subtitle,
        column,
        row,
        accent,
        orderCount: items.length,
        activeHereCount,
        totalOrderQty,
        receivedQty,
        deliveredQty,
        wipQty,
        readyQty,
        todayFlowQty,
        overdueCount,
        completionPct,
        wipRatioPct,
        health: computeHealth(
          items.length,
          wipQty,
          totalOrderQty,
          overdueCount,
          todayFlowQty,
          metricMode === "logistics"
        ),
        orders: items,
      };
    };

    const intakeOrders = computedOrders;
    const textileOrders = computedOrders.filter((r) => r.hasCpl);
    const garmentsOrders = computedOrders.filter(
      (r) => isNonEmptyProcess(r.order.sew_floor || r.order.floor) || r.totalRcv > 0 || !r.hasCpl
    );
    const printEmbOrders = computedOrders.filter((r) => r.hasPrintEmb);
    const washOrders = computedOrders.filter((r) => r.hasWash || r.totalRcv > 0);
    const finishingOrders = computedOrders.filter((r) => r.ready > 0 || r.totalDel > 0);
    const logisticsOrders = computedOrders.filter((r) => r.totalDel > 0 || r.stageStatus === "delivered");

    const sumQty = (arr: ComputedOrderState[], field: "orderQty" | "totalRcv" | "totalDel" | "ready") =>
      arr.reduce((s, r) => s + r[field], 0);
    const sumToday = (arr: ComputedOrderState[]) => arr.reduce((s, r) => s + r.todayRcv + r.todayDel, 0);

    if (granularity === "subunits") {
      // Dynamic Sub-Factory / Floor Unit Directed Graph
      const unitMap = new Map<string, ComputedOrderState[]>();
      computedOrders.forEach((r) => {
        const key = r.unit || "INCTL";
        if (!unitMap.has(key)) unitMap.set(key, []);
        unitMap.get(key)!.push(r);
      });
      if (unitMap.size === 0) {
        unitMap.set("INCTL", []);
      }

      const unitEntries = Array.from(unitMap.entries()).sort((a, b) => b[1].length - a[1].length);
      const midOffset = (unitEntries.length - 1) / 2;

      const nodes: FlowNode[] = [
        makeNode("intake", "Order Intake", "ERP Plan & Buyer PO", 0, 0, "#475569", intakeOrders, "intake"),
        makeNode("garments", "Garments / Sew", "Pre-Wash Floor Supply", 1, 0, "#0284C7", garmentsOrders, "garments"),
        ...unitEntries.map(([unitName, unitItems], idx) =>
          makeNode(
            `unit:${unitName}`,
            unitName,
            "Active Production / Wash Unit",
            2,
            idx - midOffset,
            "#2563EB",
            unitItems,
            "subunit"
          )
        ),
        makeNode("finishing", "Finishing & Ready", "QC Pass & Ready Stock", 3, 0, "#0D9488", finishingOrders, "finishing"),
        makeNode("logistics", "Delivered / Export", "Dispatched Volume", 4, 0, "#16A34A", logisticsOrders, "logistics"),
      ];

      const edges: FlowEdge[] = [
        {
          id: "intake->garments",
          source: "intake",
          target: "garments",
          sourceId: "intake",
          targetId: "garments",
          label: "Plan Issue",
          condition: "Active orders assigned to cutting & sewing floors",
          orderCount: garmentsOrders.length,
          pieceVolume: sumQty(garmentsOrders, "orderQty"),
          todayVolume: sumToday(garmentsOrders),
          kind: "primary",
        },
        ...unitEntries.flatMap(([unitName, unitItems]) => {
          const uid = `unit:${unitName}`;
          const rcvVol = sumQty(unitItems, "totalRcv") || sumQty(unitItems, "orderQty");
          const outOrders = unitItems.filter((r) => r.ready > 0 || r.totalDel > 0);
          const outVol = sumQty(outOrders, "totalDel") + sumQty(outOrders, "ready");
          return [
            {
              id: `garments->${uid}`,
              source: "garments",
              target: uid,
              sourceId: "garments",
              targetId: uid,
              label: "Receive",
              condition: `Garments received by ${unitName}`,
              orderCount: unitItems.length,
              pieceVolume: rcvVol,
              todayVolume: unitItems.reduce((s, r) => s + r.todayRcv, 0),
              kind: "primary" as const,
            },
            {
              id: `${uid}->finishing`,
              source: uid,
              target: "finishing",
              sourceId: uid,
              targetId: "finishing",
              label: "Output",
              condition: `Completed & ready garments from ${unitName}`,
              orderCount: outOrders.length,
              pieceVolume: outVol,
              todayVolume: outOrders.reduce((s, r) => s + r.todayDel, 0),
              kind: "primary" as const,
            },
          ];
        }),
        {
          id: "finishing->logistics",
          source: "finishing",
          target: "logistics",
          sourceId: "finishing",
          targetId: "logistics",
          label: "Dispatch",
          condition: "Delivered garments shipped to buyers",
          orderCount: logisticsOrders.length,
          pieceVolume: sumQty(logisticsOrders, "totalDel"),
          todayVolume: logisticsOrders.reduce((s, r) => s + r.todayDel, 0),
          kind: "primary",
        },
      ];

      return { nodes, edges };
    }

    // Standard End-to-End 7-Unit Industrial Pipeline DAG
    const woCountText =
      workOrders.length > 0 ? `${workOrders.length} Mfg WOs` : "Cut, Sew & Inline QC";

    const nodes: FlowNode[] = [
      makeNode("intake", "Order Intake", "ERP Plan & Buyer PO", 0, 0, "#475569", intakeOrders, "intake"),
      makeNode("textile", "Textile & CPL", "Fabric Store & CPL Kg", 1, -0.75, "#0891B2", textileOrders, "textile"),
      makeNode("garments", "Garments Unit", woCountText, 2, 0, "#0284C7", garmentsOrders, "garments"),
      makeNode("print_emb", "Print & Emb", "Screen / Digital / Emb", 3, -0.85, "#7C3AED", printEmbOrders, "print"),
      makeNode("wash", "Wash Unit", "Wet Process & Batch QC", 3, 0.75, "#2563EB", washOrders, "wash"),
      makeNode("finishing", "Finishing & Ready", "Ready for Delivery", 4, 0, "#0D9488", finishingOrders, "finishing"),
      makeNode("logistics", "Delivered / Export", "Buyer Dispatch", 5, 0, "#16A34A", logisticsOrders, "logistics"),
    ];

    const directToGarments = computedOrders.filter((r) => !r.hasCpl);
    const printToWash = computedOrders.filter((r) => r.hasPrintEmb && (r.hasWash || r.totalRcv > 0));
    const printToFinish = computedOrders.filter((r) => r.hasPrintEmb && !r.hasWash && r.totalRcv === 0);
    const garmentsDirectWash = computedOrders.filter((r) => !r.hasPrintEmb && (r.hasWash || r.totalRcv > 0));
    const solidBypass = computedOrders.filter((r) => !r.hasPrintEmb && !r.hasWash && r.totalRcv === 0);
    const washToFinish = washOrders.filter((r) => r.ready > 0 || r.totalDel > 0);

    const edges: FlowEdge[] = [
      {
        id: "intake->textile",
        source: "intake",
        target: "textile",
        sourceId: "intake",
        targetId: "textile",
        label: "Fabric Req",
        condition: "Orders with CPL fabric weight (cpl_qty_kg > 0)",
        orderCount: textileOrders.length,
        pieceVolume: sumQty(textileOrders, "orderQty"),
        todayVolume: sumToday(textileOrders),
        kind: "primary",
      },
      {
        id: "intake->garments",
        source: "intake",
        target: "garments",
        sourceId: "intake",
        targetId: "garments",
        label: "Direct Cut",
        condition: "Orders routed directly to Garments without CPL weight",
        orderCount: directToGarments.length,
        pieceVolume: sumQty(directToGarments, "orderQty"),
        todayVolume: sumToday(directToGarments),
        kind: "conditional",
      },
      {
        id: "textile->garments",
        source: "textile",
        target: "garments",
        sourceId: "textile",
        targetId: "garments",
        label: "Fabric Issue",
        condition: "Inspected fabric issued from CPL store to Cutting",
        orderCount: textileOrders.length,
        pieceVolume: sumQty(textileOrders, "orderQty"),
        todayVolume: sumToday(textileOrders),
        kind: "primary",
      },
      {
        id: "garments->print_emb",
        source: "garments",
        target: "print_emb",
        sourceId: "garments",
        targetId: "print_emb",
        label: "Print / Emb",
        condition: "Orders requiring Print or Embroidery (print_emb active)",
        orderCount: printEmbOrders.length,
        pieceVolume: sumQty(printEmbOrders, "orderQty"),
        todayVolume: sumToday(printEmbOrders),
        kind: "conditional",
      },
      {
        id: "garments->wash",
        source: "garments",
        target: "wash",
        sourceId: "garments",
        targetId: "wash",
        label: "Wash In",
        condition: "Sewn garments sent directly to Wash (no Print/Emb)",
        orderCount: garmentsDirectWash.length,
        pieceVolume: sumQty(garmentsDirectWash, "totalRcv") || sumQty(garmentsDirectWash, "orderQty"),
        todayVolume: garmentsDirectWash.reduce((s, r) => s + r.todayRcv, 0),
        kind: "primary",
      },
      {
        id: "print_emb->wash",
        source: "print_emb",
        target: "wash",
        sourceId: "print_emb",
        targetId: "wash",
        label: "Printed Body",
        condition: "Print/Emb passed garments entering Wash batch",
        orderCount: printToWash.length,
        pieceVolume: sumQty(printToWash, "totalRcv") || sumQty(printToWash, "orderQty"),
        todayVolume: printToWash.reduce((s, r) => s + r.todayRcv, 0),
        kind: "conditional",
      },
      {
        id: "print_emb->finishing",
        source: "print_emb",
        target: "finishing",
        sourceId: "print_emb",
        targetId: "finishing",
        label: "Skip Wash",
        condition: "Printed/Emb orders skipping Wash (wash_type = none)",
        orderCount: printToFinish.length,
        pieceVolume: sumQty(printToFinish, "orderQty"),
        todayVolume: sumToday(printToFinish),
        kind: "bypass",
      },
      {
        id: "garments->finishing",
        source: "garments",
        target: "finishing",
        sourceId: "garments",
        targetId: "finishing",
        label: "Solid Bypass",
        condition: "Solid basic orders skipping Print & Wash",
        orderCount: solidBypass.length,
        pieceVolume: sumQty(solidBypass, "orderQty"),
        todayVolume: sumToday(solidBypass),
        kind: "bypass",
      },
      {
        id: "wash->finishing",
        source: "wash",
        target: "finishing",
        sourceId: "wash",
        targetId: "finishing",
        label: "Washed Out",
        condition: "Washed garments ready or delivered to Finishing",
        orderCount: washToFinish.length,
        pieceVolume: sumQty(washToFinish, "totalDel") + sumQty(washToFinish, "ready"),
        todayVolume: washToFinish.reduce((s, r) => s + r.todayDel, 0),
        kind: "primary",
      },
      {
        id: "finishing->logistics",
        source: "finishing",
        target: "logistics",
        sourceId: "finishing",
        targetId: "logistics",
        label: "Export / Del",
        condition: "Final delivered garment quantity dispatched",
        orderCount: logisticsOrders.length,
        pieceVolume: sumQty(logisticsOrders, "totalDel"),
        todayVolume: logisticsOrders.reduce((s, r) => s + r.todayDel, 0),
        kind: "primary",
      },
    ];

    return { nodes, edges };
  }, [computedOrders, granularity, workOrders.length]);

  // Keep selected node/edge synced if switching granularity
  useEffect(() => {
    if (selectedNodeId && !graphData.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    if (selectedEdgeId && !graphData.edges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
    }
  }, [graphData, selectedNodeId, selectedEdgeId]);

  const selectedNode = useMemo(
    () => graphData.nodes.find((n) => n.id === selectedNodeId) || null,
    [graphData.nodes, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => graphData.edges.find((e) => e.id === selectedEdgeId) || null,
    [graphData.edges, selectedEdgeId]
  );

  // Main D3 Directed Graph Render & Live Transitions
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const width = Math.max(760, containerWidth);
    const height = granularity === "subunits" && graphData.nodes.length > 7 ? 470 : 410;
    const nodeW = 148;
    const nodeH = 74;

    svg.attr("viewBox", `0 0 ${width} ${height}`);

    const palette = isDark
      ? {
          bgGrid: "#1E293B",
          cardFill: "#0F172A",
          cardBorder: "#334155",
          textPrimary: "#F8FAFC",
          textMuted: "#94A3B8",
          edgeIdle: "#334155",
          edgeActive: "#38BDF8",
          edgeCond: "#A78BFA",
          edgeBypass: "#64748B",
          labelBg: "#020617",
          barBg: "#1E293B",
        }
      : {
          bgGrid: "#E2E8F0",
          cardFill: "#FFFFFF",
          cardBorder: "#CBD5E1",
          textPrimary: "#0F172A",
          textMuted: "#64748B",
          edgeIdle: "#CBD5E1",
          edgeActive: "#2563EB",
          edgeCond: "#7C3AED",
          edgeBypass: "#94A3B8",
          labelBg: "#F8FAFC",
          barBg: "#E2E8F0",
        };

    const defs = svg.append("defs");

    // Subtle dot grid pattern
    const pattern = defs
      .append("pattern")
      .attr("id", "d3-erp-dot-grid")
      .attr("width", 22)
      .attr("height", 22)
      .attr("patternUnits", "userSpaceOnUse");
    pattern
      .append("circle")
      .attr("cx", 1.5)
      .attr("cy", 1.5)
      .attr("r", 1)
      .attr("fill", palette.bgGrid)
      .attr("opacity", isDark ? 0.45 : 0.7);

    // Directional arrowheads for each edge category
    const markerSpecs: Array<{ id: string; color: string }> = [
      { id: "arrow-primary", color: palette.edgeActive },
      { id: "arrow-conditional", color: palette.edgeCond },
      { id: "arrow-bypass", color: palette.edgeBypass },
      { id: "arrow-idle", color: palette.edgeIdle },
      { id: "arrow-selected", color: "#F59E0B" },
    ];

    markerSpecs.forEach((m) => {
      defs
        .append("marker")
        .attr("id", m.id)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 9)
        .attr("refY", 0)
        .attr("markerWidth", 6)
        .attr("markerHeight", 6)
        .attr("orient", "auto")
        .append("path")
        .attr("d", "M0,-4.5L9.5,0L0,4.5Z")
        .attr("fill", m.color);
    });

    // Subtle card shadow filter
    const dropShadow = defs
      .append("filter")
      .attr("id", "d3-node-shadow")
      .attr("x", "-15%")
      .attr("y", "-15%")
      .attr("width", "130%")
      .attr("height", "130%");
    dropShadow
      .append("feDropShadow")
      .attr("dx", 0)
      .attr("dy", 2)
      .attr("stdDeviation", 3)
      .attr("flood-color", isDark ? "#000000" : "#0F172A")
      .attr("flood-opacity", isDark ? 0.55 : 0.08);

    // Click empty background to clear selection
    svg
      .append("rect")
      .attr("width", width)
      .attr("height", height)
      .attr("fill", "url(#d3-erp-dot-grid)")
      .on("click", () => {
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
      });

    const viewport = svg.append("g").attr("class", "d3-viewport");

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.55, 2.2])
      .on("zoom", (event) => {
        viewport.attr("transform", event.transform.toString());
      });
    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    // Clone nodes and edges so D3 force/drag can safely mutate coordinates
    const maxCol = Math.max(1, ...graphData.nodes.map((n) => n.column));
    const padX = 96;
    const usableW = Math.max(540, width - padX * 2);
    const colStep = usableW / maxCol;
    const centerY = height / 2;
    const rowStep = Math.min(120, Math.max(92, (height - 110) / Math.max(2, graphData.nodes.length * 0.45)));

    const simNodes: FlowNode[] = graphData.nodes.map((n) => ({
      ...n,
      x: padX + n.column * colStep,
      y: centerY + n.row * rowStep,
    }));
    const nodeById = new Map(simNodes.map((n) => [n.id, n]));

    const simEdges: FlowEdge[] = graphData.edges
      .filter((e) => nodeById.has(e.sourceId) && nodeById.has(e.targetId))
      .map((e) => ({
        ...e,
        source: nodeById.get(e.sourceId)!,
        target: nodeById.get(e.targetId)!,
      }));

    const maxEdgeVol = Math.max(1, ...simEdges.map((e) => e.pieceVolume));
    const widthScale = d3.scaleSqrt().domain([0, maxEdgeVol]).range([1.5, 5.5]);

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const edgeLayer = viewport.append("g").attr("class", "d3-edges");
    const particleLayer = viewport.append("g").attr("class", "d3-particles");
    const edgeLabelLayer = viewport.append("g").attr("class", "d3-edge-labels");
    const nodeLayer = viewport.append("g").attr("class", "d3-nodes");

    const computeEdgePath = (e: FlowEdge): { d: string; mx: number; my: number } => {
      const s = e.source as FlowNode;
      const t = e.target as FlowNode;
      const sx = (s.x || 0) + nodeW / 2;
      const sy = s.y || 0;
      const tx = (t.x || 0) - nodeW / 2 - 4;
      const ty = t.y || 0;

      // Vertical curve if stacked in same column (e.g., Print & Emb -> Wash)
      if (Math.abs((s.x || 0) - (t.x || 0)) < nodeW * 0.7) {
        const sTop = (s.y || 0) < (t.y || 0);
        const vx1 = s.x || 0;
        const vy1 = (s.y || 0) + (sTop ? nodeH / 2 : -nodeH / 2);
        const vx2 = t.x || 0;
        const vy2 = (t.y || 0) + (sTop ? -nodeH / 2 - 5 : nodeH / 2 + 5);
        const ctrlX = vx1 + 36;
        const midY = (vy1 + vy2) / 2;
        return {
          d: `M${vx1},${vy1} Q${ctrlX},${midY} ${vx2},${vy2}`,
          mx: (vx1 + ctrlX) / 2 + 12,
          my: midY,
        };
      }

      const dx = Math.max(42, Math.abs(tx - sx) * 0.45);
      // Slight arc offset for bypass edges so they never collide with middle nodes
      const bypassLift = e.kind === "bypass" ? (sy <= centerY ? -42 : 42) : 0;
      const c1x = sx + dx;
      const c1y = sy + bypassLift;
      const c2x = tx - dx;
      const c2y = ty + bypassLift;
      const mx = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
      const my = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ty;

      return {
        d: `M${sx},${sy} C${c1x},${c1y} ${c2x},${c2y} ${tx},${ty}`,
        mx,
        my,
      };
    };

    const getEdgeColor = (e: FlowEdge) => {
      if (selectedEdgeId === e.id) return "#F59E0B";
      if (e.orderCount === 0) return palette.edgeIdle;
      if (e.kind === "conditional") return palette.edgeCond;
      if (e.kind === "bypass") return palette.edgeBypass;
      return palette.edgeActive;
    };

    const getEdgeMarker = (e: FlowEdge) => {
      if (selectedEdgeId === e.id) return "url(#arrow-selected)";
      if (e.orderCount === 0) return "url(#arrow-idle)";
      if (e.kind === "conditional") return "url(#arrow-conditional)";
      if (e.kind === "bypass") return "url(#arrow-bypass)";
      return "url(#arrow-primary)";
    };

    // Draw visible edge paths
    const edgePaths = edgeLayer
      .selectAll<SVGPathElement, FlowEdge>("path.flow-edge")
      .data(simEdges, (d) => d.id)
      .join("path")
      .attr("class", "flow-edge")
      .attr("fill", "none")
      .attr("stroke", (d) => getEdgeColor(d))
      .attr("stroke-width", (d) => (d.orderCount > 0 ? widthScale(d.pieceVolume) : 1.4))
      .attr("stroke-opacity", (d) => {
        if (selectedEdgeId === d.id) return 1;
        if (selectedNodeId && d.sourceId !== selectedNodeId && d.targetId !== selectedNodeId) {
          return 0.22;
        }
        return d.orderCount > 0 ? 0.82 : 0.4;
      })
      .attr("stroke-dasharray", (d) => (d.kind === "bypass" || d.orderCount === 0 ? "5 4" : null))
      .attr("marker-end", (d) => getEdgeMarker(d))
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        event.stopPropagation();
        setSelectedNodeId(null);
        setSelectedEdgeId((prev) => (prev === d.id ? null : d.id));
      });

    // Wider invisible hit area for easy edge clicking
    const edgeHits = edgeLayer
      .selectAll<SVGPathElement, FlowEdge>("path.flow-edge-hit")
      .data(simEdges, (d) => d.id)
      .join("path")
      .attr("class", "flow-edge-hit")
      .attr("fill", "none")
      .attr("stroke", "transparent")
      .attr("stroke-width", 14)
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        event.stopPropagation();
        setSelectedNodeId(null);
        setSelectedEdgeId((prev) => (prev === d.id ? null : d.id));
      });

    // Edge midpoint labels (only for active edges or selected edge to keep canvas airy)
    const edgeLabels = edgeLabelLayer
      .selectAll<SVGGElement, FlowEdge>("g.edge-label")
      .data(
        simEdges.filter((e) => e.orderCount > 0 || selectedEdgeId === e.id),
        (d) => d.id
      )
      .join("g")
      .attr("class", "edge-label")
      .style("cursor", "pointer")
      .on("click", (event, d) => {
        event.stopPropagation();
        setSelectedNodeId(null);
        setSelectedEdgeId((prev) => (prev === d.id ? null : d.id));
      });

    edgeLabels
      .append("rect")
      .attr("x", -42)
      .attr("y", -10)
      .attr("width", 84)
      .attr("height", 20)
      .attr("rx", 5)
      .attr("fill", palette.labelBg)
      .attr("stroke", (d) => (selectedEdgeId === d.id ? "#F59E0B" : palette.cardBorder))
      .attr("stroke-width", 1);

    edgeLabels
      .append("text")
      .attr("text-anchor", "middle")
      .attr("y", 3.5)
      .attr("font-size", "9.5px")
      .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
      .attr("font-weight", "600")
      .attr("fill", palette.textPrimary)
      .text((d) => `${compactQty(d.pieceVolume)} · ${d.orderCount}o`);

    // Animated live flow particles along active edges (using SVG animateMotion)
    const particleGroups = particleLayer
      .selectAll<SVGGElement, FlowEdge>("g.edge-particle")
      .data(
        prefersReducedMotion ? [] : simEdges.filter((e) => e.orderCount > 0 && e.pieceVolume > 0),
        (d) => d.id
      )
      .join("g")
      .attr("class", "edge-particle")
      .style("pointer-events", "none");

    particleGroups.each(function (d) {
      const g = d3.select(this);
      const durSec = d.todayVolume > 0 ? 2.1 : 3.6;
      const circle = g
        .append("circle")
        .attr("r", d.todayVolume > 0 ? 3.5 : 2.5)
        .attr("fill", getEdgeColor(d))
        .attr("opacity", 0.9);
      circle
        .append("animateMotion")
        .attr("dur", `${durSec}s`)
        .attr("repeatCount", "indefinite")
        .attr("class", "particle-motion");
    });

    // Draw Nodes
    const nodeGroups = nodeLayer
      .selectAll<SVGGElement, FlowNode>("g.flow-node")
      .data(simNodes, (d) => d.id)
      .join("g")
      .attr("class", "flow-node")
      .style("cursor", "grab")
      .on("click", (event, d) => {
        event.stopPropagation();
        setSelectedEdgeId(null);
        setSelectedNodeId((prev) => (prev === d.id ? null : d.id));
      });

    // Main node rectangle (single-elevation crisp border, no thick left bar)
    nodeGroups
      .append("rect")
      .attr("x", -nodeW / 2)
      .attr("y", -nodeH / 2)
      .attr("width", nodeW)
      .attr("height", nodeH)
      .attr("rx", 10)
      .attr("fill", palette.cardFill)
      .attr("stroke", (d) => {
        if (selectedNodeId === d.id) return "#2563EB";
        if (d.health === "bottleneck") return "#DC2626";
        if (d.health === "warning") return "#D97706";
        return palette.cardBorder;
      })
      .attr("stroke-width", (d) => (selectedNodeId === d.id || d.health === "bottleneck" ? 2 : 1.25))
      .attr("filter", "url(#d3-node-shadow)");

    // Top thin status bar inside clip
    nodeGroups
      .append("rect")
      .attr("x", -nodeW / 2 + 1)
      .attr("y", -nodeH / 2 + 1)
      .attr("width", nodeW - 2)
      .attr("height", 3.5)
      .attr("rx", 2)
      .attr("fill", (d) => (d.orderCount > 0 ? d.accent : palette.edgeIdle));

    // Title
    nodeGroups
      .append("text")
      .attr("x", -nodeW / 2 + 10)
      .attr("y", -nodeH / 2 + 20)
      .attr("font-size", "11.5px")
      .attr("font-weight", "700")
      .attr("fill", palette.textPrimary)
      .text((d) => (d.label.length > 18 ? `${d.label.slice(0, 17)}…` : d.label));

    // Explicit health text label (never hue-only)
    nodeGroups
      .append("text")
      .attr("x", nodeW / 2 - 10)
      .attr("y", -nodeH / 2 + 20)
      .attr("text-anchor", "end")
      .attr("font-size", "9px")
      .attr("font-weight", "700")
      .attr("fill", (d) => healthColor(d.health))
      .text((d) => healthLabel(d.health));

    // Live order count & piece volume (tabular mono)
    nodeGroups
      .append("text")
      .attr("x", -nodeW / 2 + 10)
      .attr("y", 4)
      .attr("font-size", "13px")
      .attr("font-weight", "800")
      .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
      .attr("fill", palette.textPrimary)
      .text((d) => `${d.orderCount} ord`);

    nodeGroups
      .append("text")
      .attr("x", nodeW / 2 - 10)
      .attr("y", 4)
      .attr("text-anchor", "end")
      .attr("font-size", "11px")
      .attr("font-weight", "600")
      .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
      .attr("fill", palette.textMuted)
      .text((d) =>
        d.wipQty > 0
          ? `WIP ${compactQty(d.wipQty)}`
          : d.deliveredQty > 0
          ? `${compactQty(d.deliveredQty)} pcs`
          : `${compactQty(d.totalOrderQty)} pcs`
      );

    // Progress track & animated fill bar
    const barW = nodeW - 20;
    nodeGroups
      .append("rect")
      .attr("x", -nodeW / 2 + 10)
      .attr("y", 16)
      .attr("width", barW)
      .attr("height", 5)
      .attr("rx", 2.5)
      .attr("fill", palette.barBg);

    nodeGroups
      .append("rect")
      .attr("x", -nodeW / 2 + 10)
      .attr("y", 16)
      .attr("width", 0)
      .attr("height", 5)
      .attr("rx", 2.5)
      .attr("fill", (d) => healthColor(d.health))
      .transition()
      .duration(prefersReducedMotion ? 0 : 450)
      .attr("width", (d) => Math.max(d.orderCount > 0 ? 4 : 0, (barW * d.completionPct) / 100));

    // Subtle footer row inside node
    nodeGroups
      .append("text")
      .attr("x", -nodeW / 2 + 10)
      .attr("y", nodeH / 2 - 6)
      .attr("font-size", "9px")
      .attr("fill", palette.textMuted)
      .text((d) => (d.todayFlowQty > 0 ? `Today +${compactQty(d.todayFlowQty)}` : d.subtitle.slice(0, 20)));

    nodeGroups
      .append("text")
      .attr("x", nodeW / 2 - 10)
      .attr("y", nodeH / 2 - 6)
      .attr("text-anchor", "end")
      .attr("font-size", "9px")
      .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
      .attr("fill", palette.textMuted)
      .text((d) => `${d.completionPct}%`);

    // Position updater shared by both Pipeline Drag & Force Simulation
    const renderPositions = () => {
      nodeGroups.attr("transform", (d) => `translate(${d.x || 0},${d.y || 0})`);

      edgePaths.attr("d", (d) => computeEdgePath(d).d);
      edgeHits.attr("d", (d) => computeEdgePath(d).d);

      edgeLabels.attr("transform", (d) => {
        const { mx, my } = computeEdgePath(d);
        return `translate(${mx},${my})`;
      });

      particleGroups.each(function (d) {
        const { d: pathStr } = computeEdgePath(d);
        d3.select(this).select("animateMotion").attr("path", pathStr);
      });
    };

    if (layoutMode === "force") {
      const sim = d3
        .forceSimulation<FlowNode>(simNodes)
        .force(
          "link",
          d3
            .forceLink<FlowNode, FlowEdge>(simEdges)
            .id((d) => d.id)
            .distance(185)
            .strength(0.35)
        )
        .force("charge", d3.forceManyBody().strength(-520))
        .force("collide", d3.forceCollide<FlowNode>(92))
        .force(
          "x",
          d3.forceX<FlowNode>((d) => padX + d.column * colStep).strength(0.65)
        )
        .force(
          "y",
          d3.forceY<FlowNode>((d) => centerY + d.row * rowStep).strength(0.38)
        )
        .on("tick", renderPositions);

      simulationRef.current = sim;

      const dragForce = d3
        .drag<SVGGElement, FlowNode>()
        .on("start", (event, d) => {
          if (!event.active) sim.alphaTarget(0.25).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on("end", (event, d) => {
          if (!event.active) sim.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        });

      nodeGroups.call(dragForce);
    } else {
      // Structured Pipeline DAG with smooth interactive node dragging
      renderPositions();

      const dragPipeline = d3
        .drag<SVGGElement, FlowNode>()
        .on("drag", (event, d) => {
          d.x = event.x;
          d.y = event.y;
          renderPositions();
        });

      nodeGroups.call(dragPipeline);
    }

    return () => {
      if (simulationRef.current) {
        simulationRef.current.stop();
        simulationRef.current = null;
      }
    };
  }, [graphData, layoutMode, granularity, isDark, containerWidth, selectedNodeId, selectedEdgeId]);

  const handleZoom = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current).transition().duration(200).call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const handleResetZoom = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(250)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  const summary = useMemo(() => {
    const totalOrders = computedOrders.length;
    const totalWip = computedOrders.reduce((s, r) => s + r.balance, 0);
    const totalDelivered = computedOrders.reduce((s, r) => s + r.totalDel, 0);
    const bottlenecks = graphData.nodes.filter((n) => n.health === "bottleneck").length;
    return { totalOrders, totalWip, totalDelivered, bottlenecks };
  }, [computedOrders, graphData.nodes]);

  const lastSyncLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "Synced";

  return (
    <section
      aria-label="Live D3 Order Flow Directed Graph"
      className="bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
    >
      {/* Top Toolbar */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Live Order Flow Directed Graph
            </h3>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {summary.totalOrders} orders · WIP {formatNumber(summary.totalWip)} pcs · Delivered{" "}
              {formatNumber(summary.totalDelivered)} pcs
              {summary.bottlenecks > 0 ? ` · ${summary.bottlenecks} bottleneck` : ""}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Drag units to rearrange, scroll to zoom, or click any unit or route arrow to inspect live orders. Updated {lastSyncLabel}.
          </p>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Buyer Filter */}
          <select
            aria-label="Filter flow graph by buyer"
            value={buyerFilter}
            onChange={(e) => setBuyerFilter(e.target.value)}
            className="h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Buyers</option>
            {buyers.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {/* Status Segmented Control */}
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800">
            {(
              [
                { id: "all", label: "All" },
                { id: "running", label: "Running" },
                { id: "pending", label: "Pending" },
                { id: "ready", label: "Ready" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === opt.id
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Granularity Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setGranularity("units")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                granularity === "units"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              <Layers size={13} />
              <span>ERP Units</span>
            </button>
            <button
              type="button"
              onClick={() => setGranularity("subunits")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                granularity === "subunits"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              <GitBranch size={13} />
              <span>Sub-Factories</span>
            </button>
          </div>

          {/* Layout Toggle */}
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setLayoutMode("pipeline")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === "pipeline"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              Pipeline
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode("force")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === "force"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              <Network size={13} />
              <span>Force</span>
            </button>
          </div>

          {/* Live Auto-Sync Toggle + Manual Sync */}
          <button
            type="button"
            onClick={() => setLiveAutoSync((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              liveAutoSync
                ? "bg-blue-600 text-white border-blue-600 hover:bg-blue-700"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
            }`}
            title="Toggle automatic 15-second live polling"
          >
            {liveAutoSync ? <Pause size={12} /> : <Play size={12} />}
            <span>{liveAutoSync ? "Live 15s" : "Paused"}</span>
          </button>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              title="Sync flow graph now"
            >
              <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            </button>
          )}
        </div>
      </div>

      {/* Main Graph Viewport + Optional Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div
          ref={containerRef}
          className={`relative bg-slate-50/40 dark:bg-black/60 ${
            selectedNode || selectedEdge ? "lg:col-span-8 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800" : "lg:col-span-12"
          }`}
        >
          {isLoading ? (
            <div className="h-[410px] flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <RefreshCw size={18} className="animate-spin text-blue-600" />
              <span>Building live unit graph...</span>
            </div>
          ) : (
            <>
              <svg
                ref={svgRef}
                className="w-full h-[410px] block select-none"
                role="img"
                aria-label="Directed flow graph of ERP orders moving across units"
              />

              {/* Zoom Controls (bottom-right) */}
              <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => handleZoom(1.2)}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
                  title="Zoom in"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom(0.84)}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
                  title="Zoom out"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
                  title="Reset view"
                >
                  <Maximize2 size={14} />
                </button>
              </div>

              {/* Clean Legend (bottom-left) */}
              <div className="absolute bottom-3 left-3 hidden sm:flex items-center gap-4 px-3 py-1.5 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-blue-600 inline-block" />
                  Primary Route
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-violet-600 inline-block" />
                  Conditional
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block" />
                  Bypass / Idle
                </span>
              </div>

              {/* Empty state overlay banner when 0 active orders */}
              {orders.length === 0 && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 flex items-center gap-3 shadow-xs">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    No active ERP orders loaded yet. Import an order plan to stream live unit volumes.
                  </span>
                  <Link
                    to="/new-plan"
                    className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    Import Plan
                  </Link>
                </div>
              )}
            </>
          )}
        </div>

        {/* Interactive Node / Edge Inspector Panel */}
        {(selectedNode || selectedEdge) && (
          <div className="lg:col-span-4 p-5 bg-white dark:bg-slate-950 flex flex-col justify-between max-h-[410px] overflow-y-auto">
            {selectedNode && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {selectedNode.label}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedNode.subtitle} ·{" "}
                      <span style={{ color: healthColor(selectedNode.health) }} className="font-semibold">
                        {healthLabel(selectedNode.health)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
                    aria-label="Close inspector"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* Tabular Unit Metrics */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <div className="text-slate-400">Orders in Stage</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 text-base">
                      {formatNumber(selectedNode.orderCount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Active WIP Balance</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 text-base">
                      {formatNumber(selectedNode.wipQty)} pcs
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Received</div>
                    <div className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                      {formatNumber(selectedNode.receivedQty)} pcs
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Delivered</div>
                    <div className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                      {formatNumber(selectedNode.deliveredQty)} pcs
                    </div>
                  </div>
                </div>

                {selectedNode.overdueCount > 0 && (
                  <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>{selectedNode.overdueCount} order(s) past ERP ship date in this unit.</span>
                  </div>
                )}

                {/* Orders Table inside Unit */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                    <span>Orders ({selectedNode.orders.length})</span>
                    <Link to="/daily-entry" className="text-blue-600 hover:underline inline-flex items-center gap-1">
                      Daily Entry <ArrowRight size={12} />
                    </Link>
                  </div>
                  {selectedNode.orders.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No orders currently matching this stage.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                      {selectedNode.orders.slice(0, 8).map((item) => (
                        <div key={item.order.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {item.order.file_no || item.order.style_no || item.order.id}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.order.buyer} · {item.order.wash_type || item.unit}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {formatNumber(item.balance > 0 ? item.balance : item.orderQty)} pcs
                            </div>
                            <div className="text-[10px] text-slate-400 capitalize">{item.stageStatus}</div>
                          </div>
                        </div>
                      ))}
                      {selectedNode.orders.length > 8 && (
                        <div className="pt-2 text-[11px] text-slate-400 text-center">
                          +{selectedNode.orders.length - 8} more orders in report below
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedEdge && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Route Transition: {selectedEdge.label}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedEdge.sourceId.replace("unit:", "")} → {selectedEdge.targetId.replace("unit:", "")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEdgeId(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
                    aria-label="Close inspector"
                  >
                    <X size={15} />
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedEdge.condition}
                </p>

                <div className="grid grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-slate-400">Orders on Route</div>
                    <div className="font-mono tabular-nums font-bold text-lg text-slate-900 dark:text-slate-100">
                      {formatNumber(selectedEdge.orderCount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Volume Transferred</div>
                    <div className="font-mono tabular-nums font-bold text-lg text-slate-900 dark:text-slate-100">
                      {formatNumber(selectedEdge.pieceVolume)} pcs
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Today's Movement</div>
                    <div className="font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                      +{formatNumber(selectedEdge.todayVolume)} pcs
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Route Class</div>
                    <div className="font-semibold capitalize text-slate-700 dark:text-slate-300">
                      {selectedEdge.kind}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
