import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Factory,
  GitBranch,
  Layers,
  Loader2,
  Lock,
  PackageCheck,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Scissors,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  WashingMachine,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import type {
  ColorSizeBreakdownRow,
  MasterStageKey,
  MerchandisingOrder,
  OrderProcessRouting,
  PrintEmbPlacement,
  ProcessExecutionMode,
  RoutedStageState,
  StageStatus,
} from "../server/merchandisingOrderEngine";
import type {
  ErpModuleLinkTarget,
  UnitMicroFlowBlueprint,
} from "../server/unitMicroFlowEngine";
import UnitMicroFlowPanel, {
  TraceabilityMismatchStrip,
  type HydratedMerchandisingOrder,
} from "../components/UnitMicroFlowPanel";
import SuperAdminMicroFlowStudio from "../components/SuperAdminMicroFlowStudio";
import RdbLoopControlCenter from "../components/RdbLoopControlCenter";
import ComboPositionPanel from "../components/ComboPositionPanel";

const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const UNIT_STYLE: Record<
  string,
  {
    card: string;
    activeCard: string;
    headerBg: string;
    badgeText: string;
    dotBg: string;
    label: string;
  }
> = {
  core: {
    card: "bg-blue-50 border-blue-300 hover:border-blue-500 hover:bg-blue-100/70",
    activeCard: "bg-blue-100 border-blue-700 ring-2 ring-blue-500/45 shadow-sm",
    headerBg: "bg-blue-600 text-white",
    badgeText: "text-blue-800",
    dotBg: "bg-blue-600",
    label: "Merchandising / Core",
  },
  textile: {
    card: "bg-indigo-50 border-indigo-300 hover:border-indigo-500 hover:bg-indigo-100/70",
    activeCard: "bg-indigo-100 border-indigo-700 ring-2 ring-indigo-500/45 shadow-sm",
    headerBg: "bg-indigo-600 text-white",
    badgeText: "text-indigo-800",
    dotBg: "bg-indigo-600",
    label: "Textile Unit",
  },
  garments: {
    card: "bg-emerald-50 border-emerald-300 hover:border-emerald-500 hover:bg-emerald-100/70",
    activeCard: "bg-emerald-100 border-emerald-700 ring-2 ring-emerald-500/45 shadow-sm",
    headerBg: "bg-emerald-600 text-white",
    badgeText: "text-emerald-800",
    dotBg: "bg-emerald-600",
    label: "Garments Unit",
  },
  "print-emb": {
    card: "bg-violet-50 border-violet-300 hover:border-violet-500 hover:bg-violet-100/70",
    activeCard: "bg-violet-100 border-violet-700 ring-2 ring-violet-500/45 shadow-sm",
    headerBg: "bg-violet-600 text-white",
    badgeText: "text-violet-800",
    dotBg: "bg-violet-600",
    label: "Print / Emb Unit",
  },
  wash: {
    card: "bg-cyan-50 border-cyan-300 hover:border-cyan-500 hover:bg-cyan-100/70",
    activeCard: "bg-cyan-100 border-cyan-700 ring-2 ring-cyan-500/45 shadow-sm",
    headerBg: "bg-cyan-600 text-white",
    badgeText: "text-cyan-800",
    dotBg: "bg-cyan-600",
    label: "Wash Unit",
  },
  logistics: {
    card: "bg-rose-50 border-rose-300 hover:border-rose-500 hover:bg-rose-100/70",
    activeCard: "bg-rose-100 border-rose-700 ring-2 ring-rose-500/45 shadow-sm",
    headerBg: "bg-rose-600 text-white",
    badgeText: "text-rose-800",
    dotBg: "bg-rose-600",
    label: "Logistics & Export",
  },
};

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function getStageIcon(stageKey: MasterStageKey) {
  switch (stageKey) {
    case "order_booking":
      return ShoppingBag;
    case "yarn_planning":
    case "knitting":
    case "dyeing_finishing":
    case "fabric_store":
      return Layers;
    case "cutting":
    case "input_trims":
    case "sewing":
      return Scissors;
    case "print_emb":
      return Palette;
    case "wash_unit":
      return WashingMachine;
    case "finishing_packing":
      return PackageCheck;
    case "final_shipment":
      return Truck;
    case "closing_costing":
      return DollarSign;
    default:
      return Factory;
  }
}

function statusTextClass(status: string): string {
  if (status === "Completed" || status === "Done" || status === "Closed" || status === "Shipped") {
    return "text-emerald-700 bg-emerald-50 border-emerald-200";
  }
  if (status === "In Progress" || status === "In Production" || status === "Ready for Shipment") {
    return "text-blue-700 bg-blue-50 border-blue-200";
  }
  if (status === "Hold" || status === "Delayed") {
    return "text-rose-700 bg-rose-50 border-rose-200";
  }
  return "text-slate-600 bg-slate-100 border-slate-200";
}

function buildPreviewRouteLabels(routing: OrderProcessRouting): string[] {
  const list = [
    "1. Order Booking",
    "2. Yarn Store",
    "3. Knitting",
    "4. Dyeing/Finish",
  ];
  if (routing.printEmbPlacement === "fabric_print") list.push("Fabric Print (Print/Emb)");
  list.push("Fabric Store", "Cutting", "Input/Trims");
  if (routing.printEmbPlacement === "panel_print") list.push("Panel Print/Emb (Pre-Sew)");
  list.push("Sewing");
  if (routing.printEmbPlacement === "garment_print") list.push("Garment Print/Emb (Post-Sew)");
  if (routing.washEnabled) list.push("Wash Unit");
  list.push("Finishing & Pack", "Final Shipment", "Closing & Costing");
  return list;
}

function placementSummary(routing: OrderProcessRouting): string {
  const parts: string[] = [];
  if (routing.printEmbPlacement === "fabric_print") parts.push("Fabric Print -> Store");
  else if (routing.printEmbPlacement === "panel_print") parts.push("Panel Print -> Sew");
  else if (routing.printEmbPlacement === "garment_print") parts.push("Sew -> Garment Print");
  else parts.push("No Print/Emb");
  parts.push(routing.washEnabled ? `Wash (${routing.washMode})` : "No Wash");
  return parts.join(" · ");
}

type DetailTab =
  | "execution"
  | "combo_position"
  | "rdb_loop"
  | "matrix"
  | "bom"
  | "tna"
  | "costing_routing"
  | "microflow_studio";

interface NewOrderDraft {
  buyer: string;
  buyerPoNo: string;
  orderNo: string;
  styleNo: string;
  season: string;
  shipDate: string;
  notes: string;
  colorSizeMatrix: ColorSizeBreakdownRow[];
  routing: OrderProcessRouting;
  fabricType: string;
  fabricGsm: number;
  fabricConsKgPerDoz: number;
  processLossPct: number;
  fabricPerPc: number;
  trimPerPc: number;
  cmPerPc: number;
  printEmbPerPc: number;
  washPerPc: number;
  overheadPerPc: number;
  fobPerPc: number;
}

function createInitialDraft(): NewOrderDraft {
  const defaultShip = new Date(Date.now() + 48 * 86400000).toISOString().slice(0, 10);
  return {
    buyer: "",
    buyerPoNo: "",
    orderNo: "",
    styleNo: "",
    season: "AW26",
    shipDate: defaultShip,
    notes: "",
    colorSizeMatrix: [
      { color: "Jet Black", sizes: { XS: 400, S: 800, M: 1200, L: 1200, XL: 800, XXL: 400 }, rowTotal: 4800 },
      { color: "Navy Blue", sizes: { XS: 200, S: 500, M: 800, L: 800, XL: 500, XXL: 200 }, rowTotal: 3000 },
    ],
    routing: {
      printEmbPlacement: "panel_print",
      printEmbType: "Chest Screen Print / Embroidery",
      washEnabled: true,
      washType: "Enzyme + Silicon Softener Wash",
      knittingMode: "in-house",
      dyeingMode: "in-house",
      printEmbMode: "in-house",
      washMode: "in-house",
    },
    fabricType: "100% Cotton Single Jersey",
    fabricGsm: 220,
    fabricConsKgPerDoz: 3.2,
    processLossPct: 7.5,
    fabricPerPc: 2.6,
    trimPerPc: 0.65,
    cmPerPc: 1.35,
    printEmbPerPc: 0.55,
    washPerPc: 0.45,
    overheadPerPc: 0.4,
    fobPerPc: 7.25,
  };
}

export default function OrderBookingFlow() {
  const {
    isSuperAdmin,
    isEditor,
    canDeleteRecords,
    canApproveWorkflows,
    canAccessUnit,
    canViewFinancialMetrics,
  } = useAuth();

  const [orders, setOrders] = useState<HydratedMerchandisingOrder[]>([]);
  const [blueprints, setBlueprints] = useState<UnitMicroFlowBlueprint[]>([]);
  const [linkTargets, setLinkTargets] = useState<ErpModuleLinkTarget[]>([]);
  const [serverFinancialClearance, setServerFinancialClearance] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("");
  const [selectedStageKey, setSelectedStageKey] = useState<MasterStageKey>("order_booking");
  const [activeTab, setActiveTab] = useState<DetailTab>("execution");

  // Stage editor local state
  const [stageForm, setStageForm] = useState<{
    status: StageStatus;
    executionMode: ProcessExecutionMode;
    inputQty: number;
    outputQty: number;
    lossOrRejectQty: number;
    reworkQty: number;
    actualCostUsd: number;
    referenceDoc: string;
    details: Record<string, any>;
  } | null>(null);
  const [savingStage, setSavingStage] = useState(false);

  // Closing & Costing form state
  const [closingForm, setClosingForm] = useState({
    lcSettled: true,
    lcRef: "",
    onTimeDelivery: true,
    reviewNotes: "",
  });
  const [closingBusy, setClosingBusy] = useState(false);

  // Live routing editor state
  const [routingEdit, setRoutingEdit] = useState<OrderProcessRouting | null>(null);
  const [savingRouting, setSavingRouting] = useState(false);

  // Create New Order modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [draft, setDraft] = useState<NewOrderDraft>(createInitialDraft);
  const [creatingOrder, setCreatingOrder] = useState(false);

  const showFinancials = canViewFinancialMetrics && serverFinancialClearance;
  const canBookOrders =
    isSuperAdmin || (isEditor && (canAccessUnit("core") || canAccessUnit("garments") || canAccessUnit("wash")));
  const canCloseOrders = isSuperAdmin || (canApproveWorkflows && canAccessUnit("core"));
  const canDeleteOrders = isSuperAdmin || (canDeleteRecords && canAccessUnit("core"));

  const loadOrders = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch("/api/merchandising/orders", {
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load Merchandising Orders");
      }
      const data = await res.json();
      const list: HydratedMerchandisingOrder[] = Array.isArray(data?.orders) ? data.orders : [];
      setOrders(list);
      if (Array.isArray(data?.blueprints)) setBlueprints(data.blueprints);
      if (Array.isArray(data?.linkTargets)) setLinkTargets(data.linkTargets);
      setServerFinancialClearance(Boolean(data?.canViewFinancials));
      setSelectedOrderId((prev) => {
        if (prev && list.some((o) => o.id === prev)) return prev;
        return list[0]?.id || "";
      });
    } catch (err: any) {
      toast.error(err?.message || "Could not load merchandising orders");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(false);
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNo.toLowerCase().includes(q) ||
        o.buyerPoNo.toLowerCase().includes(q) ||
        o.buyer.toLowerCase().includes(q) ||
        o.styleNo.toLowerCase().includes(q) ||
        o.season.toLowerCase().includes(q)
      );
    });
  }, [orders, searchTerm, statusFilter]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null,
    [orders, selectedOrderId, filteredOrders]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    setRoutingEdit({ ...selectedOrder.routing });
    setClosingForm({
      lcSettled: selectedOrder.closingSummary?.lcSettled ?? true,
      lcRef: selectedOrder.closingSummary?.lcRef || "",
      onTimeDelivery: selectedOrder.closingSummary?.onTimeDelivery ?? true,
      reviewNotes: selectedOrder.closingSummary?.reviewNotes || "",
    });
    if (!selectedOrder.stages.some((s) => s.stageKey === selectedStageKey)) {
      setSelectedStageKey(selectedOrder.currentStageKey || selectedOrder.stages[0]?.stageKey || "order_booking");
    }
  }, [selectedOrder?.id, selectedOrder?.updatedAt]);

  const activeStage: RoutedStageState | null = useMemo(() => {
    if (!selectedOrder) return null;
    return (
      selectedOrder.stages.find((s) => s.stageKey === selectedStageKey) ||
      selectedOrder.stages[0] ||
      null
    );
  }, [selectedOrder, selectedStageKey]);

  useEffect(() => {
    if (!activeStage) {
      setStageForm(null);
      return;
    }
    setStageForm({
      status: activeStage.status,
      executionMode: activeStage.executionMode || "in-house",
      inputQty: activeStage.inputQty,
      outputQty: activeStage.outputQty,
      lossOrRejectQty: activeStage.lossOrRejectQty,
      reworkQty: activeStage.reworkQty,
      actualCostUsd: activeStage.actualCostUsd,
      referenceDoc: activeStage.referenceDoc || "",
      details: { ...(activeStage.details || {}) },
    });
  }, [activeStage?.stageKey, activeStage?.updatedAt, selectedOrder?.id]);

  const canEditActiveStage = useMemo(() => {
    if (!activeStage || !selectedOrder) return false;
    if (selectedOrder.status === "Closed") return false;
    if (isSuperAdmin) return true;
    if (!isEditor) return false;
    return canAccessUnit(activeStage.unit) || canAccessUnit("core");
  }, [activeStage, selectedOrder, isSuperAdmin, isEditor, canAccessUnit]);

  const kpis = useMemo(() => {
    const totalOrders = orders.length;
    const totalQty = orders.reduce((s, o) => s + (o.orderQty || 0), 0);
    const inProd = orders.filter((o) => o.status === "In Production" || o.status === "Booked").length;
    const closedCount = orders.filter((o) => o.status === "Closed").length;
    const withPrintWash = orders.filter(
      (o) => o.routing.printEmbPlacement !== "none" || o.routing.washEnabled
    ).length;
    return { totalOrders, totalQty, inProd, closedCount, withPrintWash };
  }, [orders]);

  // Live calculations for New Order modal
  const draftSummary = useMemo(() => {
    const totalQty = draft.colorSizeMatrix.reduce((sum, row) => {
      const rTotal = DEFAULT_SIZES.reduce((rs, sz) => rs + (Number(row.sizes[sz]) || 0), 0);
      return sum + rTotal;
    }, 0);
    const fabricReqKg = Math.round((totalQty / 12) * draft.fabricConsKgPerDoz * 100) / 100;
    const yarnReqKg = Math.round(fabricReqKg * (1 + draft.processLossPct / 100) * 100) / 100;
    const printCost = draft.routing.printEmbPlacement === "none" ? 0 : draft.printEmbPerPc;
    const washCost = draft.routing.washEnabled ? draft.washPerPc : 0;
    const totalCostPerPc =
      Math.round(
        (draft.fabricPerPc +
          draft.trimPerPc +
          draft.cmPerPc +
          printCost +
          washCost +
          draft.overheadPerPc) *
          100
      ) / 100;
    const marginPerPc = Math.round((draft.fobPerPc - totalCostPerPc) * 100) / 100;
    const marginPct = draft.fobPerPc > 0 ? Math.round((marginPerPc / draft.fobPerPc) * 1000) / 10 : 0;
    const previewChain = buildPreviewRouteLabels(draft.routing);
    return {
      totalQty,
      fabricReqKg,
      yarnReqKg,
      totalCostPerPc,
      marginPerPc,
      marginPct,
      previewChain,
    };
  }, [draft]);

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !activeStage || !stageForm) return;
    setSavingStage(true);
    try {
      const res = await fetch(
        `/api/merchandising/orders/${selectedOrder.id}/stage/${activeStage.stageKey}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: getAuthHeaders(),
          body: JSON.stringify(stageForm),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update stage");
      }
      const updated: MerchandisingOrder = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      toast.success(`Saved ${activeStage.label} (${updated.orderNo})`);
    } catch (err: any) {
      toast.error(err?.message || "Could not save stage update");
    } finally {
      setSavingStage(false);
    }
  };

  const handleSaveRouting = async () => {
    if (!selectedOrder || !routingEdit) return;
    setSavingRouting(true);
    try {
      const res = await fetch(`/api/merchandising/orders/${selectedOrder.id}/routing`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify(routingEdit),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update process routing");
      }
      const updated: MerchandisingOrder = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      toast.success(`Process routing updated for ${updated.orderNo} (${updated.stages.length} stages)`);
    } catch (err: any) {
      toast.error(err?.message || "Could not update process routing");
    } finally {
      setSavingRouting(false);
    }
  };

  const handleCloseOrder = async () => {
    if (!selectedOrder) return;
    setClosingBusy(true);
    try {
      const res = await fetch(`/api/merchandising/orders/${selectedOrder.id}/close`, {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify(closingForm),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to close order");
      }
      const closed: MerchandisingOrder = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === closed.id ? closed : o)));
      toast.success(`Order ${closed.orderNo} closed & archived into Buyer Data Bank.`);
    } catch (err: any) {
      toast.error(err?.message || "Order closing failed");
    } finally {
      setClosingBusy(false);
    }
  };

  const handleDeleteOrder = async (order: MerchandisingOrder) => {
    try {
      const res = await fetch(`/api/merchandising/orders/${order.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete order");
      }
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      toast.success(`Deleted ${order.orderNo}`);
    } catch (err: any) {
      toast.error(err?.message || "Delete failed");
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.buyer.trim() || !draft.styleNo.trim()) {
      toast.error("Buyer Name and Style No are required.");
      return;
    }
    if (draftSummary.totalQty <= 0) {
      toast.error("Enter at least 1 piece in the Color × Size Breakdown.");
      return;
    }
    setCreatingOrder(true);
    try {
      const res = await fetch("/api/merchandising/orders", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          buyer: draft.buyer.trim(),
          buyerPoNo: draft.buyerPoNo.trim(),
          orderNo: draft.orderNo.trim(),
          styleNo: draft.styleNo.trim(),
          season: draft.season.trim() || "AW26",
          shipDate: draft.shipDate,
          notes: draft.notes.trim(),
          sizeColumns: DEFAULT_SIZES,
          colorSizeMatrix: draft.colorSizeMatrix,
          routing: draft.routing,
          bom: {
            fabricType: draft.fabricType,
            fabricGsm: draft.fabricGsm,
            fabricConsKgPerDoz: draft.fabricConsKgPerDoz,
            processLossPct: draft.processLossPct,
          },
          plannedCosting: {
            fabricPerPc: draft.fabricPerPc,
            trimPerPc: draft.trimPerPc,
            cmPerPc: draft.cmPerPc,
            printEmbPerPc: draft.routing.printEmbPlacement === "none" ? 0 : draft.printEmbPerPc,
            washPerPc: draft.routing.washEnabled ? draft.washPerPc : 0,
            overheadPerPc: draft.overheadPerPc,
            fobPerPc: draft.fobPerPc,
          },
          fobPriceUsd: draft.fobPerPc,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to book order");
      }
      const created: MerchandisingOrder = await res.json();
      setOrders((prev) => [created, ...prev]);
      setSelectedOrderId(created.id);
      setSelectedStageKey("yarn_planning");
      setActiveTab("execution");
      setShowCreateModal(false);
      setDraft(createInitialDraft());
      toast.success(
        `Booked ${created.orderNo} (${created.orderQty.toLocaleString()} pcs) — synced to Yarn, Sales & Live Orders!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Order booking failed");
    } finally {
      setCreatingOrder(false);
    }
  };

  const updateMatrixCell = (rowIdx: number, size: string, rawVal: string) => {
    const qty = Math.max(0, Math.round(Number(rawVal) || 0));
    setDraft((prev) => {
      const nextRows = prev.colorSizeMatrix.map((row, idx) => {
        if (idx !== rowIdx) return row;
        const nextSizes = { ...row.sizes, [size]: qty };
        const rowTotal = DEFAULT_SIZES.reduce((s, sz) => s + (Number(nextSizes[sz]) || 0), 0);
        return { ...row, sizes: nextSizes, rowTotal };
      });
      return { ...prev, colorSizeMatrix: nextRows };
    });
  };

  const updateMatrixColor = (rowIdx: number, color: string) => {
    setDraft((prev) => ({
      ...prev,
      colorSizeMatrix: prev.colorSizeMatrix.map((row, idx) =>
        idx === rowIdx ? { ...row, color } : row
      ),
    }));
  };

  const addMatrixColorRow = () => {
    setDraft((prev) => ({
      ...prev,
      colorSizeMatrix: [
        ...prev.colorSizeMatrix,
        {
          color: `Color ${prev.colorSizeMatrix.length + 1}`,
          sizes: { XS: 0, S: 200, M: 400, L: 400, XL: 200, XXL: 0 },
          rowTotal: 1200,
        },
      ],
    }));
  };

  const removeMatrixColorRow = (rowIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      colorSizeMatrix:
        prev.colorSizeMatrix.length > 1
          ? prev.colorSizeMatrix.filter((_, idx) => idx !== rowIdx)
          : prev.colorSizeMatrix,
    }));
  };

  const updateStageDetail = (key: string, value: any) => {
    setStageForm((prev) =>
      prev ? { ...prev, details: { ...prev.details, [key]: value } } : prev
    );
  };

  return (
    <div className="space-y-5 w-full max-w-full min-w-0">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <ShoppingBag size={16} />
          </span>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 whitespace-nowrap">
            Order Booking
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {canBookOrders && (
            <button
              type="button"
              onClick={() => {
                setDraft(createInitialDraft());
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>New Order</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => loadOrders(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Section-Colored KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-blue-700">Total Orders</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {kpis.totalOrders}
          </p>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-emerald-700">Booked Qty</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {kpis.totalQty.toLocaleString()} Pcs
          </p>
        </div>
        <div className="bg-violet-50/70 border border-violet-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-violet-700">Print / Wash</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {kpis.withPrintWash} / {kpis.totalOrders}
          </p>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
          <p className="text-xs font-semibold text-amber-700">Closed</p>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {kpis.closedCount}
          </p>
        </div>
      </div>

      {/* Master ERP Orders Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-slate-50/60">
          <div className="flex items-center gap-2">
            <ClipboardList size={15} className="text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Master ERP</h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search PO, Buyer, Style..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 w-48"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="Booked">Booked</option>
              <option value="In Production">In Production</option>
              <option value="Ready for Shipment">Ready for Shipment</option>
              <option value="Shipped">Shipped</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <span className="text-xs text-slate-500">Loading Merchandising Orders...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">No booked orders match your filter.</p>
            {canBookOrders && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
              >
                + Book First Order
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px] font-bold">
                  <th className="px-4 py-2.5">Order / Buyer PO</th>
                  <th className="px-4 py-2.5">Buyer &amp; Style</th>
                  <th className="px-4 py-2.5 text-right">Order Qty</th>
                  <th className="px-4 py-2.5">Ship Date</th>
                  <th className="px-4 py-2.5">Configured Process Routing</th>
                  <th className="px-4 py-2.5">Active Stage</th>
                  <th className="px-4 py-2.5">Status</th>
                  {canDeleteOrders && <th className="px-3 py-2.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((ord) => {
                  const isSelected = selectedOrder?.id === ord.id;
                  const activeSt = ord.stages.find((s) => s.stageKey === ord.currentStageKey);
                  return (
                    <tr
                      key={ord.id}
                      onClick={() => {
                        setSelectedOrderId(ord.id);
                        setSelectedStageKey(ord.currentStageKey || "order_booking");
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-blue-100 ring-1 ring-inset ring-blue-500"
                          : "bg-white even:bg-slate-50 hover:bg-blue-50/70"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900">{ord.orderNo}</div>
                        <div className="font-mono text-[11px] text-slate-500">{ord.buyerPoNo}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{ord.buyer}</div>
                        <div className="text-slate-600">
                          {ord.styleNo} · <span className="font-mono">{ord.season}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {ord.orderQty.toLocaleString()} Pcs
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {ord.shipDate}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{placementSummary(ord.routing)}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {ord.stages.length} routed stages
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-800">
                          {activeSt ? `${activeSt.stageNumber}. ${activeSt.shortLabel}` : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${statusTextClass(
                            ord.status
                          )}`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      {canDeleteOrders && (
                        <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(ord)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete order"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Selected Order: 13-Stage Master Flow Pipeline & Workbench */}
      {selectedOrder && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
          {/* Selected Order Summary Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-sm font-extrabold text-blue-700">
                  {selectedOrder.orderNo}
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-sm font-bold text-slate-900">
                  {selectedOrder.buyer} — {selectedOrder.styleNo} ({selectedOrder.season})
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold ${statusTextClass(
                    selectedOrder.status
                  )}`}
                >
                  {selectedOrder.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                Buyer PO: {selectedOrder.buyerPoNo} · Qty: {selectedOrder.orderQty.toLocaleString()} Pcs · Ship Date: {selectedOrder.shipDate}
                {showFinancials ? ` · FOB: $${selectedOrder.fobPriceUsd.toFixed(2)}/pc` : ""}
              </p>
            </div>

            {/* Sub-Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: "execution", label: "Master Flow" },
                  { id: "combo_position", label: "Combo Position" },
                  { id: "rdb_loop", label: "RDB Loop" },
                  { id: "matrix", label: "Color × Size" },
                  { id: "bom", label: "BOM" },
                  { id: "tna", label: "TNA" },
                  { id: "costing_routing", label: "Routing & P&L" },
                  {
                    id: "microflow_studio",
                    label: isSuperAdmin ? "Flow Linkup" : "ERP Map",
                  },
                ] as Array<{ id: DetailTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? tab.id === "microflow_studio" && isSuperAdmin
                        ? "bg-amber-600 text-white"
                        : tab.id === "rdb_loop"
                          ? "bg-blue-600 text-white"
                          : tab.id === "combo_position"
                            ? "bg-emerald-700 text-white"
                            : "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Real-Time Order-No Traceability & Mismatch Detection Guard */}
          {Array.isArray(selectedOrder.traceabilityAlerts) &&
            selectedOrder.traceabilityAlerts.length > 0 && (
              <TraceabilityMismatchStrip
                orderNo={selectedOrder.orderNo}
                alerts={selectedOrder.traceabilityAlerts}
                onJumpToStage={(sk) => {
                  setSelectedStageKey(sk);
                  setActiveTab("execution");
                }}
              />
            )}

          {/* Interactive Dynamically-Ordered Master Flow Pipeline */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <GitBranch size={14} className="text-blue-600" />
                <span>Master Flow ({selectedOrder.stages.length} Units)</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {placementSummary(selectedOrder.routing)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
              {selectedOrder.stages.map((st) => {
                const style = UNIT_STYLE[st.unit] || UNIT_STYLE.core;
                const Icon = getStageIcon(st.stageKey);
                const isSelected = activeStage?.stageKey === st.stageKey;
                const mSteps: any[] = Array.isArray(st.details?.microSteps) ? st.details.microSteps : [];
                const mDone = mSteps.filter((ms) => ms.status === "Done").length;
                return (
                  <button
                    key={st.stageKey}
                    type="button"
                    onClick={() => {
                      setSelectedStageKey(st.stageKey);
                      setActiveTab("execution");
                    }}
                    className={`text-left border rounded-xl p-2.5 transition-all cursor-pointer flex flex-col justify-between gap-1.5 min-w-0 ${
                      isSelected ? style.activeCard : style.card
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${style.headerBg}`}
                      >
                        {st.stageNumber}
                      </span>
                      <Icon size={13} className={style.badgeText} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-tight truncate">
                        {st.shortLabel}
                      </p>
                      <p className={`text-[10px] font-semibold truncate ${style.badgeText}`}>
                        {st.executionMode ? `${st.executionMode.toUpperCase()} · ` : ""}
                        {st.status}
                      </p>
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-600 border-t border-slate-200/70 pt-1 flex items-center justify-between gap-1">
                      <span className="truncate">
                        {st.outputQty.toLocaleString()} {st.uom}
                      </span>
                      {mSteps.length > 0 && (
                        <span className="font-bold text-slate-700 shrink-0">
                          {mDone}/{mSteps.length}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TAB 1: UNIT MICRO-FLOW CHAIN + STAGE EXECUTION WORKBENCH */}
          {activeTab === "execution" && activeStage && stageForm && (
            <div className="space-y-4">
              <UnitMicroFlowPanel
                order={selectedOrder}
                stage={activeStage}
                showFinancials={showFinancials}
                onOrderUpdated={(updated) =>
                  setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
                }
              />

              <form
                onSubmit={handleSaveStage}
                className="border border-slate-200 rounded-xl p-4 sm:p-5 bg-slate-50/50 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold ${
                        (UNIT_STYLE[activeStage.unit] || UNIT_STYLE.core).headerBg
                      }`}
                    >
                      Stage {activeStage.stageNumber}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">{activeStage.label}</h4>
                    <span className="text-xs font-mono text-slate-500">
                      Owner: {(UNIT_STYLE[activeStage.unit] || UNIT_STYLE.core).label}
                    </span>
                  </div>
                  {activeStage.placementNote && (
                    <p className="text-xs font-semibold text-violet-700 mt-1">
                      Routing Placement: {activeStage.placementNote}
                    </p>
                  )}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  Last updated by {activeStage.updatedBy}
                </div>
              </div>

              {!canEditActiveStage && selectedOrder.status !== "Closed" && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <Lock size={14} className="shrink-0" />
                  <span>
                    Read-only for your module role. Only <strong>{(UNIT_STYLE[activeStage.unit] || UNIT_STYLE.core).label}</strong> editors, Merchandising (Core), or Super Admin can update this stage.
                  </span>
                </div>
              )}

              {/* Common Stage Quantities & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Stage Status
                  </label>
                  <select
                    disabled={!canEditActiveStage}
                    value={stageForm.status}
                    onChange={(e) =>
                      setStageForm({ ...stageForm, status: e.target.value as StageStatus })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed (Auto-Advance Next)</option>
                    <option value="Hold">Hold / Blocked</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Input Qty ({activeStage.uom})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={!canEditActiveStage}
                    value={stageForm.inputQty}
                    onChange={(e) =>
                      setStageForm({ ...stageForm, inputQty: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Output / Received Qty ({activeStage.uom})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={!canEditActiveStage}
                    value={stageForm.outputQty}
                    onChange={(e) =>
                      setStageForm({ ...stageForm, outputQty: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Reference Doc / Challan / PO
                  </label>
                  <input
                    type="text"
                    disabled={!canEditActiveStage}
                    value={stageForm.referenceDoc}
                    onChange={(e) => setStageForm({ ...stageForm, referenceDoc: e.target.value })}
                    placeholder="PO / GRN / Challan No"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Loss / Rejection ({activeStage.uom})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={!canEditActiveStage}
                    value={stageForm.lossOrRejectQty}
                    onChange={(e) =>
                      setStageForm({
                        ...stageForm,
                        lossOrRejectQty: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Rework / Reprint ({activeStage.uom})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={!canEditActiveStage}
                    value={stageForm.reworkQty}
                    onChange={(e) =>
                      setStageForm({ ...stageForm, reworkQty: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                {(activeStage.stageKey === "knitting" ||
                  activeStage.stageKey === "dyeing_finishing" ||
                  activeStage.stageKey === "print_emb" ||
                  activeStage.stageKey === "wash_unit") && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Execution Mode
                    </label>
                    <select
                      disabled={!canEditActiveStage}
                      value={stageForm.executionMode}
                      onChange={(e) =>
                        setStageForm({
                          ...stageForm,
                          executionMode: e.target.value as ProcessExecutionMode,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
                    >
                      <option value="in-house">In-House Unit</option>
                      <option value="subcontract">Subcontract / Job-Work</option>
                    </select>
                  </div>
                )}

                {showFinancials && (
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-700 uppercase mb-1">
                      Stage Actual Cost (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      disabled={!canEditActiveStage}
                      value={stageForm.actualCostUsd}
                      onChange={(e) =>
                        setStageForm({
                          ...stageForm,
                          actualCostUsd: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-emerald-200 rounded-lg"
                    />
                  </div>
                )}
              </div>

              {/* Stage-Specific Operational Fields */}
              <div className="pt-3 border-t border-slate-200">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Stage-Specific Operational Ledger Fields ({activeStage.shortLabel})
                </p>

                {activeStage.stageKey === "yarn_planning" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Spinner PO No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.spinnerPoNo || ""}
                        onChange={(e) => updateStageDetail("spinnerPoNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lot / Batch No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.lotBatchNo || ""}
                        onChange={(e) => updateStageDetail("lotBatchNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">GRN Received (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.grnReceivedKg ?? 0}
                        onChange={(e) => updateStageDetail("grnReceivedKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Issued to Knitting (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.issuedToKnittingKg ?? 0}
                        onChange={(e) => updateStageDetail("issuedToKnittingKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "knitting" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Knitting Order No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.knittingOrderNo || ""}
                        onChange={(e) => updateStageDetail("knittingOrderNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Greige Fabric Receipt (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.greigeReceivedKg ?? 0}
                        onChange={(e) => updateStageDetail("greigeReceivedKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Roll Count (Traceability)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.rollCount ?? 0}
                        onChange={(e) => updateStageDetail("rollCount", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Knitting Loss / Waste (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.lossWasteKg ?? 0}
                        onChange={(e) => updateStageDetail("lossWasteKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "dyeing_finishing" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dyeing Batch / Order No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.dyeingOrderNo || ""}
                        onChange={(e) => updateStageDetail("dyeingOrderNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Finished Fabric Receipt (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.finishedReceivedKg ?? 0}
                        onChange={(e) => updateStageDetail("finishedReceivedKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dyeing Loss (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.dyeLossKg ?? 0}
                        onChange={(e) => updateStageDetail("dyeLossKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rework / Re-dye (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.reworkKg ?? 0}
                        onChange={(e) => updateStageDetail("reworkKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "fabric_store" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Stock Rolls</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.stockRolls ?? 0}
                        onChange={(e) => updateStageDetail("stockRolls", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Finished Stock (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.stockKg ?? 0}
                        onChange={(e) => updateStageDetail("stockKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Issued to Cutting (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.issuedToCuttingKg ?? 0}
                        onChange={(e) => updateStageDetail("issuedToCuttingKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Remnant / Shortage (Kg)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.remnantShortageKg ?? 0}
                        onChange={(e) => updateStageDetail("remnantShortageKg", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "cutting" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lay Plan No (Size Ratio)</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.layPlanNo || ""}
                        onChange={(e) => updateStageDetail("layPlanNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Cut Panels (Pcs)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.cutPanelsPcs ?? 0}
                        onChange={(e) => updateStageDetail("cutPanelsPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Cut-to-Sew Ratio (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.cutToSewRatioPct ?? 100}
                        onChange={(e) => updateStageDetail("cutToSewRatioPct", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Issued to Input / Panel Print (Pcs)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.issuedToInputPcs ?? 0}
                        onChange={(e) => updateStageDetail("issuedToInputPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "input_trims" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Trim PO / GRN Ref</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.trimPoRef || ""}
                        onChange={(e) => updateStageDetail("trimPoRef", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">GRN Status</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.grnStatus || ""}
                        onChange={(e) => updateStageDetail("grnStatus", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kitted Panel + Trim Sets</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.kittedSetsPcs ?? 0}
                        onChange={(e) => updateStageDetail("kittedSetsPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Shortage / Bottleneck Remarks</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.shortageRemarks || ""}
                        onChange={(e) => updateStageDetail("shortageRemarks", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "sewing" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Allocated Lines</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.lineNo || ""}
                        onChange={(e) => updateStageDetail("lineNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Daily Input (Pcs)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.dailyInputPcs ?? 0}
                        onChange={(e) => updateStageDetail("dailyInputPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">WIP (Pcs)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.wipPcs ?? 0}
                        onChange={(e) => updateStageDetail("wipPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Line Efficiency (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.efficiencyPct ?? 0}
                        onChange={(e) => updateStageDetail("efficiencyPct", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Next Routed Unit</label>
                      <input
                        disabled
                        value={stageForm.details.nextTarget || "Finishing & Packing"}
                        className="w-full px-3 py-1.5 text-xs font-semibold bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "print_emb" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Print / Emb Type</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.printType || ""}
                        onChange={(e) => updateStageDetail("printType", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Challan / Issue Slip No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.challanNo || ""}
                        onChange={(e) => updateStageDetail("challanNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Ink / Thread / Chem Cost ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.inkThreadChemCostUsd ?? 0}
                        onChange={(e) => updateStageDetail("inkThreadChemCostUsd", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Reprint / Rework Qty</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.reprintQty ?? 0}
                        onChange={(e) => updateStageDetail("reprintQty", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "wash_unit" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Wash Order No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.washOrderNo || ""}
                        onChange={(e) => updateStageDetail("washOrderNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Wash Recipe Ref</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.recipeRef || ""}
                        onChange={(e) => updateStageDetail("recipeRef", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Chemical Consumption ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.chemicalCostUsd ?? 0}
                        onChange={(e) => updateStageDetail("chemicalCostUsd", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Shrinkage (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.shrinkagePct ?? 0}
                        onChange={(e) => updateStageDetail("shrinkagePct", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "finishing_packing" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">QC Pass (Pcs)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.qcPassPcs ?? 0}
                        onChange={(e) => updateStageDetail("qcPassPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Carton Count</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.cartonCount ?? 0}
                        onChange={(e) => updateStageDetail("cartonCount", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">UCC / Carton Label Range</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.uccLabelRange || ""}
                        onChange={(e) => updateStageDetail("uccLabelRange", e.target.value)}
                        placeholder="UCC-0001 to UCC-1000"
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">FG Stock Transfer (Pcs)</label>
                      <input
                        type="number"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.fgStockTransferPcs ?? 0}
                        onChange={(e) => updateStageDetail("fgStockTransferPcs", Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "final_shipment" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Commercial Invoice No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.commercialInvoiceNo || ""}
                        onChange={(e) => updateStageDetail("commercialInvoiceNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">BL / AWB No</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.blAwbNo || ""}
                        onChange={(e) => updateStageDetail("blAwbNo", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">LC Ref</label>
                      <input
                        disabled={!canEditActiveStage}
                        value={stageForm.details.lcRef || ""}
                        onChange={(e) => updateStageDetail("lcRef", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Actual Shipment Date</label>
                      <input
                        type="date"
                        disabled={!canEditActiveStage}
                        value={stageForm.details.shipmentDate || ""}
                        onChange={(e) => updateStageDetail("shipmentDate", e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {activeStage.stageKey === "order_booking" && (
                  <p className="text-xs text-slate-600">
                    Buyer PO confirmed, Color × Size matrix locked, BOM Yarn &amp; Fabric requirements calculated, TNA calendar generated, and process routing deployed to all units.
                  </p>
                )}

                {activeStage.stageKey === "closing_costing" && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-bold text-amber-900">
                      Stage 13 — Final Closing, Actual vs Planned Reconciliation &amp; Buyer Data Bank Archival
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          LC / Payment Settlement Ref
                        </label>
                        <input
                          disabled={selectedOrder.status === "Closed" || !canCloseOrders}
                          value={closingForm.lcRef}
                          onChange={(e) => setClosingForm({ ...closingForm, lcRef: e.target.value })}
                          placeholder="LC-2026-SETTLED"
                          className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-amber-200 rounded-lg"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-5">
                        <input
                          type="checkbox"
                          disabled={selectedOrder.status === "Closed" || !canCloseOrders}
                          checked={closingForm.lcSettled}
                          onChange={(e) =>
                            setClosingForm({ ...closingForm, lcSettled: e.target.checked })
                          }
                        />
                        Buyer Payment / LC Settled
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-5">
                        <input
                          type="checkbox"
                          disabled={selectedOrder.status === "Closed" || !canCloseOrders}
                          checked={closingForm.onTimeDelivery}
                          onChange={(e) =>
                            setClosingForm({ ...closingForm, onTimeDelivery: e.target.checked })
                          }
                        />
                        On-Time Delivery Achieved
                      </label>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Performance Review &amp; Closing Notes
                      </label>
                      <input
                        disabled={selectedOrder.status === "Closed" || !canCloseOrders}
                        value={closingForm.reviewNotes}
                        onChange={(e) =>
                          setClosingForm({ ...closingForm, reviewNotes: e.target.value })
                        }
                        placeholder="On-time delivery, defect %, margin reconciliation remarks..."
                        className="w-full px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-lg"
                      />
                    </div>
                    {selectedOrder.status === "Closed" ? (
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                        <CheckCircle2 size={15} />
                        <span>
                          Order Closed &amp; Archived in Buyer Data Bank by{" "}
                          {selectedOrder.closingSummary?.closedBy} (Defect:{" "}
                          {selectedOrder.closingSummary?.defectPct ?? 0}%).
                        </span>
                      </div>
                    ) : (
                      canCloseOrders && (
                        <button
                          type="button"
                          onClick={handleCloseOrder}
                          disabled={closingBusy}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {closingBusy ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={14} />
                          )}
                          <span>Close Order &amp; Archive to Buyer Data Bank</span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {canEditActiveStage && activeStage.stageKey !== "closing_costing" && (
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingStage}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingStage ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Save Stage {activeStage.stageNumber} Update</span>
                  </button>
                </div>
              )}
              </form>
            </div>
          )}

          {/* TAB 2: COLOR × SIZE BREAKDOWN */}
          {activeTab === "matrix" && (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="px-4 py-2.5">Colorway</th>
                    {selectedOrder.sizeColumns.map((sz) => (
                      <th key={sz} className="px-3 py-2.5 text-right font-mono">
                        {sz}
                      </th>
                    ))}
                    <th className="px-4 py-2.5 text-right font-mono text-slate-900">Row Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedOrder.colorSizeMatrix.map((row, idx) => (
                    <tr key={`${row.color}-${idx}`}>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{row.color}</td>
                      {selectedOrder.sizeColumns.map((sz) => (
                        <td
                          key={sz}
                          className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700"
                        >
                          {(row.sizes[sz] || 0).toLocaleString()}
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-blue-700">
                        {row.rowTotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-blue-50/70 border-t border-blue-200 font-bold">
                    <td className="px-4 py-2.5 text-blue-950">Grand Total</td>
                    {selectedOrder.sizeColumns.map((sz) => {
                      const colTotal = selectedOrder.colorSizeMatrix.reduce(
                        (s, r) => s + (r.sizes[sz] || 0),
                        0
                      );
                      return (
                        <td
                          key={sz}
                          className="px-3 py-2.5 text-right font-mono tabular-nums text-blue-900"
                        >
                          {colTotal.toLocaleString()}
                        </td>
                      );
                    })}
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-950">
                      {selectedOrder.orderQty.toLocaleString()} Pcs
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* TAB 3: BOM & TRIM BOOKING */}
          {activeTab === "bom" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-indigo-700">Fabric Specification</p>
                  <p className="text-xs font-bold text-slate-900 mt-1">
                    {selectedOrder.bom.fabricType}
                  </p>
                  <p className="text-[11px] font-mono text-slate-600">
                    {selectedOrder.bom.fabricGsm} GSM
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Consumption</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {selectedOrder.bom.fabricConsKgPerDoz} Kg/Doz
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Process Loss %</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {selectedOrder.bom.processLossPct}%
                  </p>
                </div>
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-emerald-700">Fabric Requirement</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {selectedOrder.bom.fabricRequirementKg.toLocaleString()} Kg
                  </p>
                </div>
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5">
                  <p className="text-[11px] font-semibold text-blue-700">Yarn Requirement</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {selectedOrder.bom.yarnRequirementKg.toLocaleString()} Kg
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="px-4 py-2.5">Trim / Accessory Item</th>
                      <th className="px-4 py-2.5">UOM</th>
                      <th className="px-4 py-2.5 text-right">Cons / Pc</th>
                      <th className="px-4 py-2.5 text-right">Total Req</th>
                      <th className="px-4 py-2.5 text-right">Booked Qty</th>
                      <th className="px-4 py-2.5">Approved Supplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.bom.trims.map((trm) => (
                      <tr key={trm.id}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{trm.name}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-600">{trm.uom}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{trm.consPerPc}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                          {trm.totalReq.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                          {trm.bookedQty.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{trm.supplier}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: TNA CALENDAR */}
          {activeTab === "tna" && (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="px-4 py-2.5">TNA Milestone</th>
                    <th className="px-4 py-2.5">Responsible Unit</th>
                    <th className="px-4 py-2.5">Planned Date</th>
                    <th className="px-4 py-2.5">Actual Date</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedOrder.tna.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 flex items-center gap-2">
                        <Calendar size={13} className="text-blue-600 shrink-0" />
                        <span>{item.milestone}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono uppercase text-[11px] text-slate-600">
                        {item.ownerUnit}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-800">
                        {item.plannedDate}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500">
                        {item.actualDate || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${statusTextClass(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 5: LIVE PROCESS ROUTING & COSTING RECONCILIATION */}
          {activeTab === "costing_routing" && routingEdit && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* Left: Dynamic Process Routing Control */}
              <div className="border border-violet-200 bg-violet-50/40 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-violet-950">
                    Dynamic Process Routing (Print/Emb &amp; Wash Position)
                  </h4>
                  <span className="text-[11px] font-mono text-violet-700">Live Re-Orderable</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">
                      Print / Embroidery Placement
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          { id: "none", label: "No Print / Emb" },
                          { id: "fabric_print", label: "Fabric Print (Before Fabric Store)" },
                          { id: "panel_print", label: "Panel Print/Emb (After Cut -> Pre-Sew)" },
                          { id: "garment_print", label: "Garment Print/Emb (After Sew -> Pre-Wash)" },
                        ] as Array<{ id: PrintEmbPlacement; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!canBookOrders || selectedOrder.status === "Closed"}
                          onClick={() =>
                            setRoutingEdit({ ...routingEdit, printEmbPlacement: opt.id })
                          }
                          className={`text-left px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            routingEdit.printEmbPlacement === opt.id
                              ? "bg-violet-600 text-white border-violet-600"
                              : "bg-white text-slate-700 border-slate-200 hover:border-violet-400"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canBookOrders || selectedOrder.status === "Closed"}
                        checked={routingEdit.washEnabled}
                        onChange={(e) =>
                          setRoutingEdit({ ...routingEdit, washEnabled: e.target.checked })
                        }
                      />
                      Enable Wash Unit (After Sewing)
                    </label>
                    <input
                      disabled={!canBookOrders || selectedOrder.status === "Closed" || !routingEdit.washEnabled}
                      value={routingEdit.washType}
                      onChange={(e) => setRoutingEdit({ ...routingEdit, washType: e.target.value })}
                      placeholder="Wash Type (e.g. Enzyme, Stone, Acid)"
                      className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { key: "knittingMode", label: "Knitting" },
                        { key: "dyeingMode", label: "Dyeing" },
                        { key: "printEmbMode", label: "Print/Emb" },
                        { key: "washMode", label: "Wash Unit" },
                      ] as const
                    ).map((m) => (
                      <div key={m.key}>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                          {m.label}
                        </label>
                        <select
                          disabled={!canBookOrders || selectedOrder.status === "Closed"}
                          value={routingEdit[m.key]}
                          onChange={(e) =>
                            setRoutingEdit({
                              ...routingEdit,
                              [m.key]: e.target.value as ProcessExecutionMode,
                            })
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold"
                        >
                          <option value="in-house">In-House</option>
                          <option value="subcontract">Subcontract</option>
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-violet-200 rounded-lg p-3">
                    <p className="text-[10px] font-bold uppercase text-violet-700 mb-1.5">
                      Resulting Master Flow Sequence
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                      {buildPreviewRouteLabels(routingEdit).map((lbl, idx, arr) => (
                        <React.Fragment key={`${lbl}-${idx}`}>
                          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                            {lbl}
                          </span>
                          {idx < arr.length - 1 && (
                            <ArrowRight size={11} className="text-slate-400 shrink-0" />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {canBookOrders && selectedOrder.status !== "Closed" && (
                    <button
                      type="button"
                      onClick={handleSaveRouting}
                      disabled={savingRouting}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {savingRouting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      <span>Apply Updated Process Routing</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Planned vs Actual Costing & P&L Reconciliation */}
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-emerald-950">
                    Order Costing &amp; Actual vs Planned P&amp;L Reconciliation
                  </h4>
                  <DollarSign size={16} className="text-emerald-700" />
                </div>

                {!showFinancials ? (
                  <div className="bg-white border border-emerald-200 rounded-lg p-6 text-center space-y-2">
                    <Lock size={20} className="mx-auto text-slate-400" />
                    <p className="text-xs font-bold text-slate-700">Financial Clearance Required</p>
                    <p className="text-[11px] text-slate-500">
                      FOB pricing, stage costs, variance, and net order margin are hidden for operational roles without Financial Clearance.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-white border border-emerald-200 rounded-lg p-2.5">
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Order Revenue</p>
                        <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          ${selectedOrder.actualCosting.revenueUsd.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-white border border-emerald-200 rounded-lg p-2.5">
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Planned Cost</p>
                        <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          ${selectedOrder.actualCosting.totalPlannedUsd.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-white border border-emerald-200 rounded-lg p-2.5">
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Actual Booked</p>
                        <p className="text-sm font-bold font-mono tabular-nums text-blue-700">
                          ${selectedOrder.actualCosting.totalActualUsd.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-white border border-emerald-200 rounded-lg p-2.5">
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Net Profit / Margin</p>
                        <p
                          className={`text-sm font-bold font-mono tabular-nums ${
                            selectedOrder.actualCosting.netProfitUsd >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          ${selectedOrder.actualCosting.netProfitUsd.toLocaleString()} (
                          {selectedOrder.actualCosting.actualMarginPct}%)
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px]">
                            <th className="px-3 py-2 text-left">Cost Center</th>
                            <th className="px-3 py-2 text-right">Planned ($/pc)</th>
                            <th className="px-3 py-2 text-right">Actual Logged ($)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                          <tr>
                            <td className="px-3 py-1.5 font-sans font-semibold text-slate-800">
                              Yarn + Knitting + Dyeing (Fabric)
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.plannedCosting.fabricPerPc.toFixed(2)}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              $
                              {(
                                selectedOrder.actualCosting.yarnUsd +
                                selectedOrder.actualCosting.fabricUsd
                              ).toLocaleString()}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1.5 font-sans font-semibold text-slate-800">
                              Trims &amp; Accessories
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.plannedCosting.trimPerPc.toFixed(2)}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.actualCosting.trimUsd.toLocaleString()}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1.5 font-sans font-semibold text-slate-800">
                              Cutting + Sewing + Finishing (CM)
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.plannedCosting.cmPerPc.toFixed(2)}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.actualCosting.sewingCmUsd.toLocaleString()}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1.5 font-sans font-semibold text-slate-800">
                              Print / Embroidery Unit
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.plannedCosting.printEmbPerPc.toFixed(2)}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.actualCosting.printEmbUsd.toLocaleString()}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1.5 font-sans font-semibold text-slate-800">
                              Wash Unit (Garment Wash)
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.plannedCosting.washPerPc.toFixed(2)}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.actualCosting.washUsd.toLocaleString()}
                            </td>
                          </tr>
                          <tr>
                            <td className="px-3 py-1.5 font-sans font-semibold text-slate-800">
                              Overhead / Logistics / Subcontract
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              ${selectedOrder.plannedCosting.overheadPerPc.toFixed(2)}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              $
                              {(
                                selectedOrder.actualCosting.laborOverheadUsd +
                                selectedOrder.actualCosting.subcontractUsd
                              ).toLocaleString()}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB: COMBO POSITION + GLOBAL ORDER TRACKER + ORDER CONTROL LOG */}
          {activeTab === "combo_position" && (
            <ComboPositionPanel
              order={selectedOrder}
              showFinancials={showFinancials}
              onJumpToStage={(sk) => {
                setSelectedStageKey(sk);
                setActiveTab("execution");
              }}
              onOpenRdbLoop={() => setActiveTab("rdb_loop")}
            />
          )}

          {/* TAB: RDB DEPENDENCY LOOP, WAITING GATES & 6-RULE STUCK POINT ENGINE */}
          {activeTab === "rdb_loop" && (
            <RdbLoopControlCenter
              orderId={selectedOrder.id}
              orderNo={selectedOrder.orderNo}
              onMutated={() => loadOrders(true)}
            />
          )}

          {/* TAB 6: 13-UNIT ERP MAPPING MATRIX & SUPER ADMIN MICRO-FLOW MODULE LINKUP STUDIO */}
          {activeTab === "microflow_studio" && (
            <SuperAdminMicroFlowStudio
              blueprints={blueprints}
              linkTargets={linkTargets}
              isSuperAdmin={isSuperAdmin}
              onBlueprintsUpdated={() => loadOrders(true)}
            />
          )}
        </section>
      )}

      {/* BOOK NEW ORDER MODAL */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-5"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingBag size={16} className="text-sky-400" />
                <h3 className="text-sm font-bold">New Order Booking</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="p-5 overflow-y-auto space-y-5">
              {/* Section 1: Buyer PO & Style */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  1. Buyer PO &amp; Sales Order Identity
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Buyer Name *
                    </label>
                    <input
                      required
                      value={draft.buyer}
                      onChange={(e) => setDraft({ ...draft, buyer: e.target.value })}
                      placeholder="e.g. H&M Global, Zara, Uniqlo"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Style No *
                    </label>
                    <input
                      required
                      value={draft.styleNo}
                      onChange={(e) => setDraft({ ...draft, styleNo: e.target.value })}
                      placeholder="e.g. HM-TEE-2026-A"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Buyer PO No
                    </label>
                    <input
                      value={draft.buyerPoNo}
                      onChange={(e) => setDraft({ ...draft, buyerPoNo: e.target.value })}
                      placeholder="Auto-generated if blank"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Season
                    </label>
                    <input
                      value={draft.season}
                      onChange={(e) => setDraft({ ...draft, season: e.target.value })}
                      placeholder="AW26 / SS27"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Shipment Date (Drives TNA) *
                    </label>
                    <input
                      type="date"
                      required
                      value={draft.shipDate}
                      onChange={(e) => setDraft({ ...draft, shipDate: e.target.value })}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Internal Sales Order No
                    </label>
                    <input
                      value={draft.orderNo}
                      onChange={(e) => setDraft({ ...draft, orderNo: e.target.value })}
                      placeholder="Auto: MO-2026-XXX"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Color × Size Breakdown */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    2. Color × Size Breakdown (Total: {draftSummary.totalQty.toLocaleString()} Pcs)
                  </h4>
                  <button
                    type="button"
                    onClick={addMatrixColorRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
                  >
                    <Plus size={12} /> Add Color Row
                  </button>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="px-3 py-2 text-left">Color</th>
                        {DEFAULT_SIZES.map((sz) => (
                          <th key={sz} className="px-2 py-2 text-right font-mono">
                            {sz}
                          </th>
                        ))}
                        <th className="px-3 py-2 text-right font-mono">Total</th>
                        <th className="px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {draft.colorSizeMatrix.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="px-2 py-1.5">
                            <input
                              value={row.color}
                              onChange={(e) => updateMatrixColor(rIdx, e.target.value)}
                              className="w-32 px-2 py-1 text-xs border border-slate-200 rounded"
                            />
                          </td>
                          {DEFAULT_SIZES.map((sz) => (
                            <td key={sz} className="px-1.5 py-1.5">
                              <input
                                type="number"
                                min={0}
                                value={row.sizes[sz] ?? 0}
                                onChange={(e) => updateMatrixCell(rIdx, sz, e.target.value)}
                                className="w-16 px-1.5 py-1 text-right font-mono tabular-nums text-xs border border-slate-200 rounded"
                              />
                            </td>
                          ))}
                          <td className="px-3 py-1.5 text-right font-mono font-bold tabular-nums text-blue-700">
                            {row.rowTotal.toLocaleString()}
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            {draft.colorSizeMatrix.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeMatrixColorRow(rIdx)}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 3: Process Routing Configuration */}
              <div className="bg-violet-50/50 border border-violet-200 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-violet-800">
                  3. Process Routing — Configure Print/Emb &amp; Wash Unit Position
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {(
                    [
                      { id: "none", title: "No Print/Emb", sub: "Standard Cut -> Sew" },
                      { id: "fabric_print", title: "Fabric Print (AOP)", sub: "Before Fabric Store" },
                      { id: "panel_print", title: "Panel Print/Emb", sub: "After Cutting -> Before Sewing" },
                      { id: "garment_print", title: "Garment Print/Emb", sub: "After Sewing -> Before Wash" },
                    ] as Array<{ id: PrintEmbPlacement; title: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          routing: { ...draft.routing, printEmbPlacement: opt.id },
                        })
                      }
                      className={`text-left p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        draft.routing.printEmbPlacement === opt.id
                          ? "bg-violet-600 text-white border-violet-600"
                          : "bg-white text-slate-800 border-slate-200 hover:border-violet-400"
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.title}</div>
                      <div
                        className={`text-[10px] ${
                          draft.routing.printEmbPlacement === opt.id
                            ? "text-violet-100"
                            : "text-slate-500"
                        }`}
                      >
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Print / Emb Specification
                    </label>
                    <input
                      disabled={draft.routing.printEmbPlacement === "none"}
                      value={draft.routing.printEmbType}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          routing: { ...draft.routing, printEmbType: e.target.value },
                        })
                      }
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer self-end">
                    <input
                      type="checkbox"
                      checked={draft.routing.washEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          routing: { ...draft.routing, washEnabled: e.target.checked },
                        })
                      }
                    />
                    Include Wash Unit (Garment Wash)
                  </label>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Wash Type / Recipe
                    </label>
                    <input
                      disabled={!draft.routing.washEnabled}
                      value={draft.routing.washType}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          routing: { ...draft.routing, washType: e.target.value },
                        })
                      }
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                {/* Live Sequence Preview */}
                <div className="bg-white border border-violet-200 rounded-lg p-2.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-slate-700">
                  {draftSummary.previewChain.map((lbl, idx, arr) => (
                    <React.Fragment key={`${lbl}-${idx}`}>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                        {lbl}
                      </span>
                      {idx < arr.length - 1 && <ArrowRight size={11} className="text-slate-400" />}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Section 4 & 5: BOM + Pre-Costing */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="border border-indigo-200 bg-indigo-50/40 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                    4. BOM &amp; Fabric / Yarn Consumption
                  </h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Fabric Type
                      </label>
                      <input
                        value={draft.fabricType}
                        onChange={(e) => setDraft({ ...draft, fabricType: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">GSM</label>
                      <input
                        type="number"
                        value={draft.fabricGsm}
                        onChange={(e) =>
                          setDraft({ ...draft, fabricGsm: Number(e.target.value) || 200 })
                        }
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Cons (Kg / Doz)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={draft.fabricConsKgPerDoz}
                        onChange={(e) =>
                          setDraft({ ...draft, fabricConsKgPerDoz: Number(e.target.value) || 1 })
                        }
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Process Loss (%)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={draft.processLossPct}
                        onChange={(e) =>
                          setDraft({ ...draft, processLossPct: Number(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="bg-white border border-indigo-200 rounded-lg p-2 flex flex-col justify-center">
                      <span className="text-[10px] font-bold text-indigo-700 uppercase">
                        Auto Yarn Req
                      </span>
                      <span className="text-xs font-mono font-bold tabular-nums text-slate-900">
                        {draftSummary.yarnReqKg.toLocaleString()} Kg
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      5. Pre-Costing ($ / Pc)
                    </h4>
                    <span className="text-xs font-mono font-bold text-emerald-800 tabular-nums">
                      Margin: ${draftSummary.marginPerPc.toFixed(2)} ({draftSummary.marginPct}%)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { key: "fabricPerPc", label: "Fabric" },
                        { key: "trimPerPc", label: "Trims" },
                        { key: "cmPerPc", label: "CM / Sew" },
                        { key: "printEmbPerPc", label: "Print/Emb" },
                        { key: "washPerPc", label: "Wash" },
                        { key: "overheadPerPc", label: "Overhead" },
                      ] as const
                    ).map((c) => (
                      <div key={c.key}>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                          {c.label} ($)
                        </label>
                        <input
                          type="number"
                          step="0.05"
                          min={0}
                          value={draft[c.key]}
                          onChange={(e) =>
                            setDraft({ ...draft, [c.key]: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                    ))}
                    <div className="col-span-3 pt-1 flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold text-emerald-800 uppercase mb-0.5">
                          Buyer FOB Price ($ / Pc)
                        </label>
                        <input
                          type="number"
                          step="0.05"
                          min={0}
                          value={draft.fobPerPc}
                          onChange={(e) =>
                            setDraft({ ...draft, fobPerPc: Number(e.target.value) || 0 })
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono font-bold tabular-nums bg-white border border-emerald-300 rounded-lg"
                        />
                      </div>
                      <div className="bg-white border border-emerald-200 rounded-lg px-3 py-1.5 text-right">
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Total Cost</p>
                        <p className="text-xs font-mono font-bold tabular-nums text-slate-900">
                          ${draftSummary.totalCostPerPc.toFixed(2)} / pc
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOrder}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {creatingOrder ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  <span>Confirm &amp; Book Order into 13-Stage Master Flow</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
