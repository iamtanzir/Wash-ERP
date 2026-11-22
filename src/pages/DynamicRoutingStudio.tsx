import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  GitBranch,
  Key,
  Layers,
  Link2,
  Loader2,
  Maximize2,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Trash2,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import type {
  DiagramBlueprint,
  DiagramEdge,
  DiagramField,
  DiagramNode,
  DiagramPresetId,
  DynamicRouteCase,
  DynamicRoutingState,
  EmbType,
  JobWorkMode,
  NodeCategory,
  PrintType,
  RouteResolutionResult,
  SequenceMode,
  WashType,
} from "../erp-root/routingTypes";

const CATEGORY_STYLE: Record<
  NodeCategory,
  { headerBg: string; border: string; badge: string; label: string; dot: string }
> = {
  auth: {
    headerBg: "bg-slate-800",
    border: "border-slate-600",
    badge: "bg-slate-700 text-slate-100",
    label: "Auth / Entry",
    dot: "#94a3b8",
  },
  decision: {
    headerBg: "bg-amber-600",
    border: "border-amber-500/70",
    badge: "bg-amber-950/70 text-amber-200",
    label: "Decision / Gate",
    dot: "#f59e0b",
  },
  core: {
    headerBg: "bg-indigo-600",
    border: "border-indigo-500/70",
    badge: "bg-indigo-950/70 text-indigo-200",
    label: "Core / Shared",
    dot: "#6366f1",
  },
  unit: {
    headerBg: "bg-sky-600",
    border: "border-sky-500/70",
    badge: "bg-sky-950/70 text-sky-200",
    label: "Business Unit Hub",
    dot: "#0ea5e9",
  },
  textile: {
    headerBg: "bg-cyan-700",
    border: "border-cyan-500/70",
    badge: "bg-cyan-950/70 text-cyan-200",
    label: "Textile Unit",
    dot: "#06b6d4",
  },
  garments: {
    headerBg: "bg-emerald-700",
    border: "border-emerald-500/70",
    badge: "bg-emerald-950/70 text-emerald-200",
    label: "Garments Unit",
    dot: "#10b981",
  },
  "print-emb": {
    headerBg: "bg-violet-700",
    border: "border-violet-500/70",
    badge: "bg-violet-950/70 text-violet-200",
    label: "Print & Emb",
    dot: "#8b5cf6",
  },
  wash: {
    headerBg: "bg-blue-700",
    border: "border-blue-500/70",
    badge: "bg-blue-950/70 text-blue-200",
    label: "Wash Unit",
    dot: "#3b82f6",
  },
  finishing: {
    headerBg: "bg-teal-700",
    border: "border-teal-500/70",
    badge: "bg-teal-950/70 text-teal-200",
    label: "Finishing & Pack",
    dot: "#14b8a6",
  },
  logistics: {
    headerBg: "bg-rose-700",
    border: "border-rose-500/70",
    badge: "bg-rose-950/70 text-rose-200",
    label: "Logistics & Export",
    dot: "#f43f5e",
  },
  process: {
    headerBg: "bg-orange-600",
    border: "border-orange-500/70",
    badge: "bg-orange-950/70 text-orange-200",
    label: "Universal Process",
    dot: "#f97316",
  },
};

const PRESET_TABS: Array<{ id: DiagramPresetId; shortLabel: string; subtitle: string }> = [
  { id: "master-erp", shortLabel: "Master ERP Flowchart", subtitle: "Core C1–C9 + Units U1–U6 + Syncs" },
  { id: "universal-process", shortLabel: "Core & Universal Process", subtitle: "5-Step Pipeline & Job Work?" },
  { id: "routing-sequence", shortLabel: "Dynamic Routing (13 Cases)", subtitle: "Pre-Wash 1–8 vs Post-Wash 9–13" },
];

const ALL_CATEGORIES = Object.keys(CATEGORY_STYLE) as NodeCategory[];

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function estimateNodeHeight(node: DiagramNode): number {
  const fieldRows = Math.max(1, node.fields?.length || 0);
  return 38 + fieldRows * 24 + 8;
}

function computeEdgeGeometry(source: DiagramNode, target: DiagramNode) {
  const sw = source.width || 210;
  const sh = estimateNodeHeight(source);
  const tw = target.width || 210;
  const th = estimateNodeHeight(target);

  const scx = source.x + sw / 2;
  const scy = source.y + sh / 2;
  const tcx = target.x + tw / 2;
  const tcy = target.y + th / 2;

  const dx = tcx - scx;
  const dy = tcy - scy;

  let sx: number, sy: number, tx: number, ty: number;
  let c1x: number, c1y: number, c2x: number, c2y: number;

  if (Math.abs(dx) > Math.abs(dy) * 1.15) {
    // Horizontal connection
    if (dx >= 0) {
      sx = source.x + sw;
      sy = scy;
      tx = target.x;
      ty = tcy;
    } else {
      sx = source.x;
      sy = scy;
      tx = target.x + tw;
      ty = tcy;
    }
    const bend = Math.max(48, Math.min(180, Math.abs(tx - sx) * 0.45));
    c1x = dx >= 0 ? sx + bend : sx - bend;
    c1y = sy;
    c2x = dx >= 0 ? tx - bend : tx + bend;
    c2y = ty;
  } else {
    // Vertical connection
    if (dy >= 0) {
      sx = scx;
      sy = source.y + sh;
      tx = tcx;
      ty = target.y;
    } else {
      sx = scx;
      sy = source.y;
      tx = tcx;
      ty = target.y + th;
    }
    const bend = Math.max(42, Math.min(150, Math.abs(ty - sy) * 0.48));
    c1x = sx;
    c1y = dy >= 0 ? sy + bend : sy - bend;
    c2x = tx;
    c2y = dy >= 0 ? ty - bend : ty + bend;
  }

  const path = `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;
  // Cubic Bezier midpoint at t = 0.5
  const midX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
  const midY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ty;

  return { path, midX, midY };
}

function generateMermaidFromBlueprint(bp: DiagramBlueprint): string {
  const lines: string[] = ["flowchart TD"];
  for (const n of bp.nodes) {
    const safeLabel = n.label.replace(/"/g, "'");
    if (n.shape === "diamond") {
      lines.push(`    ${n.id}{"${safeLabel}"}`);
    } else {
      lines.push(`    ${n.id}["${safeLabel}"]`);
    }
  }
  lines.push("");
  for (const e of bp.edges) {
    const arrow = e.style === "dashed" ? "-.->" : "-->";
    if (e.label) {
      lines.push(`    ${e.source} ${arrow}|"${e.label.replace(/"/g, "'")}"| ${e.target}`);
    } else {
      lines.push(`    ${e.source} ${arrow} ${e.target}`);
    }
  }
  return lines.join("\n");
}

function generateAllCasesSql(cases: DynamicRouteCase[]): string {
  const header = [
    "-- ERP SYSTEM Dynamic Routing Engine (route_steps schema & 13+ rules)",
    "CREATE TABLE IF NOT EXISTS route_steps (",
    "  case_number INT NOT NULL,",
    "  route_name VARCHAR(120) NOT NULL,",
    "  sequence_mode VARCHAR(20) NOT NULL,",
    "  step_order INT NOT NULL,",
    "  stage_key VARCHAR(24) NOT NULL,",
    "  stage_label VARCHAR(48) NOT NULL,",
    "  skipped BOOLEAN DEFAULT FALSE,",
    "  job_work_mode VARCHAR(20) DEFAULT 'inhouse'",
    ");",
    "",
  ];

  const rows: string[] = [];
  for (const c of cases) {
    for (const step of c.steps) {
      rows.push(
        `INSERT INTO route_steps VALUES (${c.caseNumber}, '${c.routeName.replace(/'/g, "''")}', '${c.sequenceMode}', ${step.stepOrder}, '${step.stageKey}', '${step.label.replace(/'/g, "''")}', ${step.skipped ? "TRUE" : "FALSE"}, '${c.jobWorkMode}');`
      );
    }
  }
  return [...header, ...rows].join("\n");
}

export default function DynamicRoutingStudio() {
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();

  // Studio data state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [diagrams, setDiagrams] = useState<Record<DiagramPresetId, DiagramBlueprint> | null>(null);
  const [routeCases, setRouteCases] = useState<DynamicRouteCase[]>([]);
  const [activePreset, setActivePreset] = useState<DiagramPresetId>("master-erp");
  const [dirtyPresets, setDirtyPresets] = useState<Record<DiagramPresetId, boolean>>({
    "master-erp": false,
    "universal-process": false,
    "routing-sequence": false,
  });

  // DrawDB Canvas Viewport state
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.76);
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  // Node dragging state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    nodeX: number;
    nodeY: number;
  } | null>(null);

  // Interaction & Selection state
  const [toolMode, setToolMode] = useState<"select" | "connect">("select");
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<"nodes" | "edges" | "cases">("cases");
  const [nodeSearch, setNodeSearch] = useState("");
  const [bottomDrawerOpen, setBottomDrawerOpen] = useState(true);

  // Edge creator inputs
  const [newEdgeSource, setNewEdgeSource] = useState("");
  const [newEdgeTarget, setNewEdgeTarget] = useState("");
  const [newEdgeLabel, setNewEdgeLabel] = useState("");
  const [newEdgeStyle, setNewEdgeStyle] = useState<"solid" | "dashed">("solid");

  // New field input for selected node
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState("VARCHAR");
  const [newFieldKey, setNewFieldKey] = useState<"" | "PK" | "FK" | "SYNC">("");

  // Dynamic Route Simulator & Resolver state
  const [simSequence, setSimSequence] = useState<SequenceMode>("pre_wash");
  const [simPrint, setSimPrint] = useState<PrintType>("screen");
  const [simEmb, setSimEmb] = useState<EmbType>("none");
  const [simWash, setSimWash] = useState<WashType>("enzyme");
  const [simJobWork, setSimJobWork] = useState<JobWorkMode>("inhouse");
  const [simPoRef, setSimPoRef] = useState("PO-2026-8841");
  const [resolving, setResolving] = useState(false);
  const [resolution, setResolution] = useState<RouteResolutionResult | null>(null);
  const [highlightActive, setHighlightActive] = useState(false);

  // New Route Case modal/form state
  const [showNewCaseForm, setShowNewCaseForm] = useState(false);
  const [caseNameInput, setCaseNameInput] = useState("");
  const [caseNotesInput, setCaseNotesInput] = useState("");
  const [savingCase, setSavingCase] = useState(false);

  // Export modal state
  const [exportModal, setExportModal] = useState<{ title: string; content: string; ext: string } | null>(
    null
  );
  const [copiedExport, setCopiedExport] = useState(false);

  const activeDiagram: DiagramBlueprint | null = diagrams ? diagrams[activePreset] : null;

  // Load state from Super Admin backend
  const loadState = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/routing-engine/state", {
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load Dynamic Routing Engine");
      }
      const data: DynamicRoutingState = await res.json();
      setDiagrams(data.diagrams);
      setRouteCases(data.routeCases || []);
    } catch (err: any) {
      toast.error(err.message || "Unable to load Dynamic Routing Engine");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  // Fit diagram cleanly into viewport
  const fitCanvasToView = useCallback(
    (bp?: DiagramBlueprint | null) => {
      const target = bp || activeDiagram;
      const el = canvasRef.current;
      if (!target || !el || target.nodes.length === 0) return;

      const rect = el.getBoundingClientRect();
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;

      for (const n of target.nodes) {
        const w = n.width || 210;
        const h = estimateNodeHeight(n);
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + w);
        maxY = Math.max(maxY, n.y + h);
      }

      const contentW = Math.max(400, maxX - minX + 90);
      const contentH = Math.max(300, maxY - minY + 90);
      const scaleX = (rect.width - 48) / contentW;
      const scaleY = (rect.height - 48) / contentH;
      const nextZoom = Math.max(0.38, Math.min(1.05, Math.min(scaleX, scaleY)));

      const offsetX = (rect.width - (maxX - minX) * nextZoom) / 2 - minX * nextZoom;
      const offsetY = Math.max(20, (rect.height - (maxY - minY) * nextZoom) / 2 - minY * nextZoom);

      setZoom(Number(nextZoom.toFixed(2)));
      setPan({ x: Math.round(offsetX), y: Math.round(offsetY) });
    },
    [activeDiagram]
  );

  // Auto-fit when switching presets or initial load completes
  useEffect(() => {
    if (!loading && activeDiagram) {
      const t = setTimeout(() => fitCanvasToView(activeDiagram), 60);
      return () => clearTimeout(t);
    }
  }, [activePreset, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Helper to mutate active blueprint locally
  const updateActiveDiagram = useCallback(
    (updater: (prev: DiagramBlueprint) => DiagramBlueprint) => {
      setDiagrams((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          [activePreset]: updater(prev[activePreset]),
        };
      });
      setDirtyPresets((prev) => ({ ...prev, [activePreset]: true }));
    },
    [activePreset]
  );

  // Pointer drag / pan global listeners
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (draggingNodeId && dragStartRef.current) {
        const dx = (e.clientX - dragStartRef.current.clientX) / zoom;
        const dy = (e.clientY - dragStartRef.current.clientY) / zoom;
        const nextX = Math.round((dragStartRef.current.nodeX + dx) / 5) * 5;
        const nextY = Math.round((dragStartRef.current.nodeY + dy) / 5) * 5;

        setDiagrams((prev) => {
          if (!prev) return prev;
          const bp = prev[activePreset];
          return {
            ...prev,
            [activePreset]: {
              ...bp,
              nodes: bp.nodes.map((n) => (n.id === draggingNodeId ? { ...n, x: nextX, y: nextY } : n)),
            },
          };
        });
        setDirtyPresets((prev) => (prev[activePreset] ? prev : { ...prev, [activePreset]: true }));
      } else if (isPanning && panStartRef.current) {
        const dx = e.clientX - panStartRef.current.x;
        const dy = e.clientY - panStartRef.current.y;
        setPan({
          x: panStartRef.current.panX + dx,
          y: panStartRef.current.panY + dy,
        });
      }
    };

    const handleMouseUp = () => {
      if (draggingNodeId) {
        setDraggingNodeId(null);
        dragStartRef.current = null;
      }
      if (isPanning) {
        setIsPanning(false);
        panStartRef.current = null;
      }
    };

    if (draggingNodeId || isPanning) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingNodeId, isPanning, zoom, activePreset]);

  // Save active diagram to backend
  const handleSaveBlueprint = async () => {
    if (!activeDiagram) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/routing-engine/diagram/${activePreset}`, {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify(activeDiagram),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save blueprint");
      }
      const saved: DiagramBlueprint = await res.json();
      setDiagrams((prev) => (prev ? { ...prev, [activePreset]: saved } : prev));
      setDirtyPresets((prev) => ({ ...prev, [activePreset]: false }));
      toast.success(`Saved "${saved.name}" to database`);
    } catch (err: any) {
      toast.error(err.message || "Failed to save diagram");
    } finally {
      setSaving(false);
    }
  };

  // Reset active preset to factory topology
  const handleResetBlueprint = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/routing-engine/reset/${activePreset}`, {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Failed to reset diagram");
      const fresh: DiagramBlueprint = await res.json();
      setDiagrams((prev) => (prev ? { ...prev, [activePreset]: fresh } : prev));
      setDirtyPresets((prev) => ({ ...prev, [activePreset]: false }));
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setTimeout(() => fitCanvasToView(fresh), 40);
      toast.success("Diagram reset to factory ERP layout");
    } catch (err: any) {
      toast.error(err.message || "Reset failed");
    } finally {
      setSaving(false);
    }
  };

  // Resolve Dynamic Route via backend API
  const runResolveRoute = useCallback(
    async (overrides?: {
      sequenceMode?: SequenceMode;
      printType?: PrintType;
      embType?: EmbType;
      washType?: WashType;
      jobWorkMode?: JobWorkMode;
      poRef?: string;
    }) => {
      const payload = {
        sequenceMode: overrides?.sequenceMode ?? simSequence,
        printType: overrides?.printType ?? simPrint,
        embType: overrides?.embType ?? simEmb,
        washType: overrides?.washType ?? simWash,
        jobWorkMode: overrides?.jobWorkMode ?? simJobWork,
        poRef: overrides?.poRef ?? simPoRef,
      };
      setResolving(true);
      try {
        const res = await fetch("/api/routing-engine/resolve", {
          method: "POST",
          credentials: "include",
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Route resolution failed");
        const result: RouteResolutionResult = await res.json();
        setResolution(result);
        setHighlightActive(true);
      } catch (err: any) {
        toast.error(err.message || "Failed to resolve route");
      } finally {
        setResolving(false);
      }
    },
    [simSequence, simPrint, simEmb, simWash, simJobWork, simPoRef]
  );

  // Trigger clicking a case row in the 13-case table
  const handleSelectCaseRow = (c: DynamicRouteCase) => {
    setSimSequence(c.sequenceMode);
    setSimPrint(c.printType);
    setSimEmb(c.embType);
    setSimWash(c.washType);
    setSimJobWork(c.jobWorkMode);
    runResolveRoute({
      sequenceMode: c.sequenceMode,
      printType: c.printType,
      embType: c.embType,
      washType: c.washType,
      jobWorkMode: c.jobWorkMode,
      poRef: simPoRef,
    });
    toast.success(`Illuminated Case #${c.caseNumber}: ${c.routeName}`);
  };

  // Add new custom route case
  const handleCreateRouteCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseNameInput.trim()) {
      toast.error("Please enter a Route Name");
      return;
    }
    setSavingCase(true);
    try {
      const res = await fetch("/api/routing-engine/cases", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          routeName: caseNameInput.trim(),
          sequenceMode: simSequence,
          printType: simPrint,
          embType: simEmb,
          washType: simWash,
          jobWorkMode: simJobWork,
          notes: caseNotesInput.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to create route case");
      const saved: DynamicRouteCase = await res.json();
      setRouteCases((prev) => [...prev, saved].sort((a, b) => a.caseNumber - b.caseNumber));
      setCaseNameInput("");
      setCaseNotesInput("");
      setShowNewCaseForm(false);
      toast.success(`Saved Case #${saved.caseNumber}: ${saved.routeName}`);
    } catch (err: any) {
      toast.error(err.message || "Unable to save route case");
    } finally {
      setSavingCase(false);
    }
  };

  const handleDeleteRouteCase = async (c: DynamicRouteCase) => {
    try {
      const res = await fetch(`/api/routing-engine/cases/${encodeURIComponent(c.id)}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Failed to delete case");
      setRouteCases((prev) => prev.filter((item) => item.id !== c.id));
      toast.success(`Deleted Case #${c.caseNumber}`);
    } catch (err: any) {
      toast.error(err.message || "Delete failed");
    }
  };

  // Node CRUD on canvas
  const handleAddNode = () => {
    if (!activeDiagram) return;
    const idx = activeDiagram.nodes.length + 1;
    const id = `N${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const newNode: DiagramNode = {
      id,
      code: `MOD-${idx}`,
      label: `New ERP Node ${idx}`,
      category: "unit",
      x: Math.round((-pan.x + 280) / zoom),
      y: Math.round((-pan.y + 180) / zoom),
      width: 210,
      shape: "table",
      fields: [
        { name: "record_id", type: "UUID", key: "PK" },
        { name: "status_sync", type: "ENUM", key: "SYNC" },
      ],
    };
    updateActiveDiagram((bp) => ({ ...bp, nodes: [...bp.nodes, newNode] }));
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    setSidebarTab("nodes");
    setSidebarOpen(true);
    toast.success(`Added node ${newNode.code}`);
  };

  const handleUpdateSelectedNode = (patch: Partial<DiagramNode>) => {
    if (!selectedNodeId) return;
    updateActiveDiagram((bp) => ({
      ...bp,
      nodes: bp.nodes.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)),
    }));
  };

  const handleDeleteSelectedNode = () => {
    if (!selectedNodeId) return;
    updateActiveDiagram((bp) => ({
      ...bp,
      nodes: bp.nodes.filter((n) => n.id !== selectedNodeId),
      edges: bp.edges.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId),
    }));
    setSelectedNodeId(null);
    toast.success("Removed node & attached edges");
  };

  const handleAddFieldToNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNodeId || !newFieldName.trim()) return;
    const field: DiagramField = {
      name: newFieldName.trim(),
      type: newFieldType.trim() || "VARCHAR",
      ...(newFieldKey ? { key: newFieldKey } : {}),
    };
    updateActiveDiagram((bp) => ({
      ...bp,
      nodes: bp.nodes.map((n) =>
        n.id === selectedNodeId ? { ...n, fields: [...(n.fields || []), field] } : n
      ),
    }));
    setNewFieldName("");
    setNewFieldKey("");
  };

  const handleRemoveFieldFromNode = (fieldIdx: number) => {
    if (!selectedNodeId) return;
    updateActiveDiagram((bp) => ({
      ...bp,
      nodes: bp.nodes.map((n) =>
        n.id === selectedNodeId
          ? { ...n, fields: n.fields.filter((_, idx) => idx !== fieldIdx) }
          : n
      ),
    }));
  };

  // Edge CRUD on canvas
  const handleAddEdge = (source: string, target: string, label?: string, style: "solid" | "dashed" = "solid") => {
    if (!source || !target || source === target) {
      toast.error("Select two different nodes to connect");
      return;
    }
    const id = `edge-${Date.now().toString(36).slice(-5)}`;
    const edge: DiagramEdge = {
      id,
      source,
      target,
      label: label?.trim() || undefined,
      style,
    };
    updateActiveDiagram((bp) => ({ ...bp, edges: [...bp.edges, edge] }));
    setSelectedEdgeId(id);
    setSelectedNodeId(null);
    setNewEdgeLabel("");
    toast.success(`Connected ${source} → ${target}`);
  };

  const handleUpdateSelectedEdge = (patch: Partial<DiagramEdge>) => {
    if (!selectedEdgeId) return;
    updateActiveDiagram((bp) => ({
      ...bp,
      edges: bp.edges.map((e) => (e.id === selectedEdgeId ? { ...e, ...patch } : e)),
    }));
  };

  const handleDeleteEdge = (edgeId: string) => {
    updateActiveDiagram((bp) => ({
      ...bp,
      edges: bp.edges.filter((e) => e.id !== edgeId),
    }));
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
    toast.success("Deleted edge");
  };

  // Canvas node click (handles Select vs Connect Mode)
  const handleNodeMouseDown = (e: React.MouseEvent, node: DiagramNode) => {
    e.stopPropagation();

    if (toolMode === "connect") {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
        toast.info(`Source selected: ${node.code}. Click target node to connect.`);
      } else if (connectSourceId === node.id) {
        setConnectSourceId(null);
      } else {
        handleAddEdge(connectSourceId, node.id, "", "solid");
        setConnectSourceId(null);
        setToolMode("select");
      }
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    setDraggingNodeId(node.id);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      nodeX: node.x,
      nodeY: node.y,
    };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleCanvasWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((z) => Number(Math.max(0.35, Math.min(1.6, z + delta)).toFixed(2)));
    }
  };

  const nodeMap = useMemo(() => {
    const map = new Map<string, DiagramNode>();
    if (activeDiagram) {
      for (const n of activeDiagram.nodes) map.set(n.id, n);
    }
    return map;
  }, [activeDiagram]);

  const highlightedNodeSet = useMemo(
    () => new Set(highlightActive && resolution ? resolution.highlightedNodeIds : []),
    [highlightActive, resolution]
  );

  const highlightedEdgeSet = useMemo(
    () => new Set(highlightActive && resolution ? resolution.highlightedEdgeIds : []),
    [highlightActive, resolution]
  );

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) || null : null;
  const selectedEdge =
    selectedEdgeId && activeDiagram
      ? activeDiagram.edges.find((e) => e.id === selectedEdgeId) || null
      : null;

  const filteredNodes = useMemo(() => {
    if (!activeDiagram) return [];
    const q = nodeSearch.trim().toLowerCase();
    if (!q) return activeDiagram.nodes;
    return activeDiagram.nodes.filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.code.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [activeDiagram, nodeSearch]);

  const openExport = (kind: "mermaid" | "sql" | "json") => {
    if (!activeDiagram) return;
    setCopiedExport(false);
    if (kind === "mermaid") {
      setExportModal({
        title: `Mermaid Flowchart — ${activeDiagram.name}`,
        content: generateMermaidFromBlueprint(activeDiagram),
        ext: "mmd",
      });
    } else if (kind === "sql") {
      setExportModal({
        title: "Dynamic Routing Engine — route_steps SQL Schema & 13 Cases",
        content: generateAllCasesSql(routeCases),
        ext: "sql",
      });
    } else {
      setExportModal({
        title: `DrawDB Blueprint JSON — ${activeDiagram.id}`,
        content: JSON.stringify(activeDiagram, null, 2),
        ext: "json",
      });
    }
  };

  const handleCopyExport = async () => {
    if (!exportModal) return;
    await navigator.clipboard.writeText(exportModal.content);
    setCopiedExport(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedExport(false), 1800);
  };

  const handleDownloadExport = () => {
    if (!exportModal) return;
    const blob = new Blob([exportModal.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `erp-routing-${activePreset}.${exportModal.ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // STRICT SUPER ADMIN ACCESS GATE
  if (!isSuperAdmin) {
    return (
      <div className="max-w-xl mx-auto mt-16 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert size={28} />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Super Admin Access Required</h1>
        <p className="text-sm text-slate-600">
          The DrawDB Dynamic Routing Engine &amp; Master ERP Topology Studio is restricted exclusively to{" "}
          <span className="font-semibold text-slate-900">Super Admin</span> accounts.
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
        >
          Return to ERP Dashboard
        </button>
      </div>
    );
  }

  if (loading || !activeDiagram) {
    return (
      <div className="h-[78vh] bg-[#0b1120] rounded-xl border border-slate-800 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-300">
          <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
          <span className="text-xs font-mono uppercase tracking-wider">
            Initializing DrawDB Dynamic Routing Engine...
          </span>
        </div>
      </div>
    );
  }

  const isDirty = dirtyPresets[activePreset];

  return (
    <div className="-m-4 md:-m-8 flex flex-col h-[calc(100vh-6.25rem)] bg-[#0b1120] text-slate-100 overflow-hidden select-none">
      {/* ================================================================= */}
      {/* TOP DRAWDB STUDIO TOOLBAR                                         */}
      {/* ================================================================= */}
      <div className="bg-[#0f172a] border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Left: Brand & Diagram Preset Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
            title={sidebarOpen ? "Collapse Inspector" : "Open Inspector"}
          >
            {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>

          <div className="flex items-center gap-2 pr-2 border-r border-slate-800">
            <div className="w-7 h-7 rounded-md bg-sky-600 flex items-center justify-center text-white shrink-0">
              <Workflow size={15} />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white tracking-wide">DYNAMIC ROUTING STUDIO</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  SUPER ADMIN
                </span>
              </div>
              <p className="text-[10px] text-slate-400">DrawDB Visual Architecture &amp; 13-Case Route Engine</p>
            </div>
          </div>

          {/* 3 Diagram Preset Switcher */}
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            {PRESET_TABS.map((tab) => {
              const active = activePreset === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActivePreset(tab.id);
                    setSelectedNodeId(null);
                    setSelectedEdgeId(null);
                    setConnectSourceId(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-sky-600 text-white"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  }`}
                  title={tab.subtitle}
                >
                  {tab.shortLabel}
                  {dirtyPresets[tab.id] && <span className="ml-1 text-amber-300">*</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: DrawDB Tools, Zoom, Export & Save */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Select / Connect toggle */}
          <div className="flex items-center bg-slate-900 p-0.5 rounded-md border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setToolMode("select");
                setConnectSourceId(null);
              }}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                toolMode === "select" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
              }`}
              title="Select & Drag Nodes"
            >
              <MousePointer2 size={13} />
              <span>Select</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setToolMode((m) => (m === "connect" ? "select" : "connect"));
                setConnectSourceId(null);
              }}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                toolMode === "connect" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
              }`}
              title="Click Source Node then Target Node to wire an arrow"
            >
              <Link2 size={13} />
              <span>Connect</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddNode}
            className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} />
            <span>Node</span>
          </button>

          {/* Zoom Controls */}
          <div className="flex items-center bg-slate-900 rounded-md border border-slate-800">
            <button
              type="button"
              onClick={() => setZoom((z) => Number(Math.max(0.35, z - 0.1).toFixed(2)))}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="px-1.5 text-[11px] font-mono tabular-nums text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Number(Math.min(1.6, z + 0.1).toFixed(2)))}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              onClick={() => fitCanvasToView()}
              className="p-1.5 text-slate-400 hover:text-white border-l border-slate-800 cursor-pointer"
              title="Fit Diagram to Screen"
            >
              <Maximize2 size={13} />
            </button>
          </div>

          {/* Export buttons */}
          <div className="flex items-center bg-slate-900 rounded-md border border-slate-800">
            <button
              type="button"
              onClick={() => openExport("mermaid")}
              className="px-2 py-1.5 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-slate-800 rounded-l-md cursor-pointer"
              title="Export Mermaid Flowchart"
            >
              Mermaid
            </button>
            <button
              type="button"
              onClick={() => openExport("sql")}
              className="px-2 py-1.5 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-slate-800 border-l border-slate-800 cursor-pointer"
              title="Export route_steps SQL"
            >
              SQL
            </button>
            <button
              type="button"
              onClick={() => openExport("json")}
              className="px-2 py-1.5 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-slate-800 border-l border-slate-800 rounded-r-md cursor-pointer"
              title="Export DrawDB Blueprint JSON"
            >
              JSON
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetBlueprint}
            disabled={saving}
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer disabled:opacity-50"
            title="Reset Current Diagram to Default Layout"
          >
            <RotateCcw size={14} />
          </button>

          <button
            type="button"
            onClick={handleSaveBlueprint}
            disabled={saving}
            className={`px-3 py-1.5 rounded-md text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
              isDirty
                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "bg-sky-600 hover:bg-sky-500 text-white"
            }`}
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{isDirty ? "Save Changes" : "Saved"}</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MAIN STUDIO WORKSPACE (LEFT INSPECTOR + RIGHT CANVAS + DRAWER)    */}
      {/* ================================================================= */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT DRAWDB INSPECTOR SIDEBAR */}
        {sidebarOpen && (
          <aside className="w-80 lg:w-[340px] bg-[#0f172a] border-r border-slate-800 flex flex-col shrink-0 overflow-hidden">
            {/* 3 Inspector Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 shrink-0">
              <button
                type="button"
                onClick={() => setSidebarTab("cases")}
                className={`py-2.5 text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                  sidebarTab === "cases"
                    ? "border-sky-400 text-sky-300 bg-slate-900"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <GitBranch size={13} />
                <span>Engine</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab("nodes")}
                className={`py-2.5 text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                  sidebarTab === "nodes"
                    ? "border-sky-400 text-sky-300 bg-slate-900"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Table2 size={13} />
                <span>Nodes ({activeDiagram.nodes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab("edges")}
                className={`py-2.5 text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                  sidebarTab === "edges"
                    ? "border-sky-400 text-sky-300 bg-slate-900"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Link2 size={13} />
                <span>Edges ({activeDiagram.edges.length})</span>
              </button>
            </div>

            {/* SIDEBAR BODY */}
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {/* TAB 1: DYNAMIC ROUTING ENGINE SIMULATOR */}
              {sidebarTab === "cases" && (
                <>
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                          Order Route Simulator
                        </h3>
                        <p className="text-[10px] text-slate-400">
                          Auto-evaluates step_order (10..50) &amp; skip rules
                        </p>
                      </div>
                      {highlightActive && (
                        <button
                          type="button"
                          onClick={() => setHighlightActive(false)}
                          className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                        >
                          Clear Glow
                        </button>
                      )}
                    </div>

                    {/* Sequence Mode Toggle */}
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">
                        Wash Sequence Branch
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSimSequence("pre_wash")}
                          className={`py-1.5 px-2 rounded text-[11px] font-semibold border cursor-pointer ${
                            simSequence === "pre_wash"
                              ? "bg-sky-600/20 border-sky-500 text-sky-200"
                              : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          Pre-Wash (1–8)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSimSequence("post_wash")}
                          className={`py-1.5 px-2 rounded text-[11px] font-semibold border cursor-pointer ${
                            simSequence === "post_wash"
                              ? "bg-amber-600/20 border-amber-500 text-amber-200"
                              : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          Post-Wash (9–13)
                        </button>
                      </div>
                    </div>

                    {/* Attributes Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 mb-1">print_type</label>
                        <select
                          value={simPrint}
                          onChange={(e) => setSimPrint(e.target.value as PrintType)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                        >
                          <option value="none">none (Skip)</option>
                          <option value="screen">screen</option>
                          <option value="digital">digital</option>
                          <option value="puff">puff</option>
                          <option value="all-over">all-over</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 mb-1">emb_type</label>
                        <select
                          value={simEmb}
                          onChange={(e) => setSimEmb(e.target.value as EmbType)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                        >
                          <option value="none">none (Skip)</option>
                          <option value="flat">flat</option>
                          <option value="3d-puff">3d-puff</option>
                          <option value="applique">applique</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 mb-1">wash_type</label>
                        <select
                          value={simWash}
                          onChange={(e) => setSimWash(e.target.value as WashType)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                        >
                          <option value="none">none (Skip)</option>
                          <option value="enzyme">enzyme</option>
                          <option value="stone">stone</option>
                          <option value="acid">acid</option>
                          <option value="garment-dye">garment-dye</option>
                          <option value="rinse">rinse</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 mb-1">job_work</label>
                        <select
                          value={simJobWork}
                          onChange={(e) => setSimJobWork(e.target.value as JobWorkMode)}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                        >
                          <option value="inhouse">inhouse</option>
                          <option value="outsource">outsource</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 mb-1">
                        PO / Order Override Ref
                      </label>
                      <input
                        type="text"
                        value={simPoRef}
                        onChange={(e) => setSimPoRef(e.target.value)}
                        placeholder="e.g. PO-2026-8841"
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => runResolveRoute()}
                        disabled={resolving}
                        className="flex-1 py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {resolving ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                        <span>Resolve &amp; Trace on Diagram</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowNewCaseForm((v) => !v)}
                        className="px-2.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer"
                        title="Save current attributes as a new route_steps case"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    {/* Save Custom Case Inline Form */}
                    {showNewCaseForm && (
                      <form
                        onSubmit={handleCreateRouteCase}
                        className="pt-2.5 border-t border-slate-800 space-y-2"
                      >
                        <p className="text-[11px] font-bold text-emerald-300">
                          Save as New Route Rule (DB Persistent)
                        </p>
                        <input
                          type="text"
                          value={caseNameInput}
                          onChange={(e) => setCaseNameInput(e.target.value)}
                          placeholder="Route Name (e.g. Acid Wash + Digital Print)"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <input
                          type="text"
                          value={caseNotesInput}
                          onChange={(e) => setCaseNotesInput(e.target.value)}
                          placeholder="Rule notes (optional)"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={savingCase}
                            className="flex-1 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            {savingCase ? "Saving..." : "Save Route Case"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowNewCaseForm(false)}
                            className="px-3 py-1.5 rounded bg-slate-800 text-slate-300 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Resolution Result Panel */}
                  {resolution && (
                    <div className="bg-slate-900 border border-sky-500/40 rounded-lg p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-300 truncate">
                          {resolution.matchedCaseNumber
                            ? `Matched Case #${resolution.matchedCaseNumber}: ${resolution.routeName}`
                            : resolution.routeName}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                          {resolution.jobWorkMode}
                        </span>
                      </div>

                      {/* Ordered Active Steps Chain */}
                      <div className="flex flex-wrap items-center gap-1">
                        {resolution.activeSteps.map((st, idx) => (
                          <React.Fragment key={`${st.stepOrder}-${st.stageKey}`}>
                            <span className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-[10px] font-mono">
                              {st.stepOrder}: {st.label}
                            </span>
                            {idx < resolution.activeSteps.length - 1 && (
                              <ArrowRight size={11} className="text-slate-500 shrink-0" />
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      {resolution.skippedSteps.length > 0 && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          Auto-Skipped:{" "}
                          {resolution.skippedSteps
                            .map((s) => `${s.label} [${s.skipReason || "none"}]`)
                            .join(" · ")}
                        </div>
                      )}

                      {/* Live SQL Preview */}
                      <div className="bg-slate-950 border border-slate-800 rounded p-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                            <Code2 size={11} />
                            route_steps SQL Output
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(resolution.sqlPreview);
                              toast.success("Copied SQL preview");
                            }}
                            className="text-[10px] text-sky-400 hover:text-sky-300 cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                        <pre className="text-[10px] font-mono text-emerald-300/90 overflow-x-auto whitespace-pre-wrap leading-relaxed select-text">
                          {resolution.sqlPreview}
                        </pre>
                      </div>
                    </div>
                  )}

                  {/* Quick Jump Note */}
                  <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-[11px] text-slate-400 space-y-1">
                    <p className="font-semibold text-slate-200">
                      Rule: <code className="text-sky-300">route_steps.step_order</code>
                    </p>
                    <p>
                      Click any row in the bottom <strong className="text-slate-200">13-Case Matrix</strong> to
                      trace Pre-Wash (1–8) or Post-Wash (9–13) live across all 3 DrawDB diagrams.
                    </p>
                  </div>
                </>
              )}

              {/* TAB 2: DRAWDB NODES / TABLES INSPECTOR */}
              {sidebarTab === "nodes" && (
                <>
                  {/* Selected Node Schema Editor */}
                  {selectedNode ? (
                    <div className="bg-slate-900 border border-sky-500/40 rounded-lg p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-sky-300 font-mono">
                          Edit Table / Node: {selectedNode.id}
                        </span>
                        <button
                          type="button"
                          onClick={handleDeleteSelectedNode}
                          className="p-1 rounded text-rose-400 hover:bg-rose-950/70 cursor-pointer"
                          title="Delete Node"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Code</label>
                          <input
                            type="text"
                            value={selectedNode.code}
                            onChange={(e) => handleUpdateSelectedNode({ code: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Shape</label>
                          <select
                            value={selectedNode.shape || "table"}
                            onChange={(e) =>
                              handleUpdateSelectedNode({ shape: e.target.value as "table" | "diamond" })
                            }
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                          >
                            <option value="table">DrawDB Table Card</option>
                            <option value="diamond">Decision Gate</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-400 mb-0.5">Display Label</label>
                        <input
                          type="text"
                          value={selectedNode.label}
                          onChange={(e) => handleUpdateSelectedNode({ label: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Category Color</label>
                          <select
                            value={selectedNode.category}
                            onChange={(e) =>
                              handleUpdateSelectedNode({ category: e.target.value as NodeCategory })
                            }
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                          >
                            {ALL_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {CATEGORY_STYLE[cat].label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Width (px)</label>
                          <input
                            type="number"
                            min={160}
                            max={420}
                            step={5}
                            value={selectedNode.width || 210}
                            onChange={(e) =>
                              handleUpdateSelectedNode({ width: Math.max(160, Number(e.target.value) || 210) })
                            }
                            className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-400 mb-0.5">Live ERP Route</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={selectedNode.unitRoute || ""}
                            onChange={(e) => handleUpdateSelectedNode({ unitRoute: e.target.value })}
                            placeholder="/erp-suite/wash"
                            className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white"
                          />
                          {selectedNode.unitRoute && (
                            <button
                              type="button"
                              onClick={() => navigate(selectedNode.unitRoute!)}
                              className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] cursor-pointer"
                              title="Open Live ERP Module"
                            >
                              <ExternalLink size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* DrawDB Schema Columns / Fields */}
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Schema Fields ({selectedNode.fields.length})
                        </p>
                        <div className="space-y-1">
                          {selectedNode.fields.map((f, idx) => (
                            <div
                              key={`${f.name}-${idx}`}
                              className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] font-mono"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {f.key && (
                                  <span
                                    className={`text-[9px] px-1 rounded font-bold ${
                                      f.key === "PK"
                                        ? "bg-amber-500/20 text-amber-300"
                                        : f.key === "FK"
                                          ? "bg-sky-500/20 text-sky-300"
                                          : "bg-emerald-500/20 text-emerald-300"
                                    }`}
                                  >
                                    {f.key}
                                  </span>
                                )}
                                <span className="text-slate-200 truncate">{f.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-slate-400 text-[10px]">{f.type}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFieldFromNode(idx)}
                                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                >
                                  <X size={11} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <form onSubmit={handleAddFieldToNode} className="grid grid-cols-12 gap-1 pt-1">
                          <input
                            type="text"
                            value={newFieldName}
                            onChange={(e) => setNewFieldName(e.target.value)}
                            placeholder="column"
                            className="col-span-5 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-white"
                          />
                          <input
                            type="text"
                            value={newFieldType}
                            onChange={(e) => setNewFieldType(e.target.value)}
                            placeholder="TYPE"
                            className="col-span-3 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-white"
                          />
                          <select
                            value={newFieldKey}
                            onChange={(e) => setNewFieldKey(e.target.value as any)}
                            className="col-span-2 bg-slate-950 border border-slate-700 rounded px-1 py-1 text-[10px] font-mono text-white"
                          >
                            <option value="">—</option>
                            <option value="PK">PK</option>
                            <option value="FK">FK</option>
                            <option value="SYNC">SY</option>
                          </select>
                          <button
                            type="submit"
                            className="col-span-2 bg-sky-600 hover:bg-sky-500 text-white rounded flex items-center justify-center cursor-pointer"
                            title="Add Field"
                          >
                            <Plus size={13} />
                          </button>
                        </form>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 bg-slate-900/60 border border-slate-800 rounded-lg p-3">
                      Click any table card on the canvas or from the list below to edit its schema, color, or
                      ERP module link.
                    </div>
                  )}

                  {/* Search & All Nodes List */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search size={13} className="absolute left-2.5 top-2 text-slate-500" />
                      <input
                        type="text"
                        value={nodeSearch}
                        onChange={(e) => setNodeSearch(e.target.value)}
                        placeholder="Filter nodes (e.g. T5, Wash, C6)..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-md pl-8 pr-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div className="space-y-1">
                      {filteredNodes.map((n) => {
                        const style = CATEGORY_STYLE[n.category] || CATEGORY_STYLE.core;
                        const isSel = selectedNodeId === n.id;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setSelectedNodeId(n.id);
                              setSelectedEdgeId(null);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-md border flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                              isSel
                                ? "bg-sky-950/60 border-sky-500/60 text-white"
                                : "bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-800"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: style.dot }}
                              />
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">{n.code}</span>
                              <span className="truncate font-medium">{n.label}</span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              {n.fields.length}f
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 3: EDGES / FLOWS & SYNC CONNECTIONS */}
              {sidebarTab === "edges" && (
                <>
                  {/* Selected Edge Editor */}
                  {selectedEdge && (
                    <div className="bg-slate-900 border border-sky-500/40 rounded-lg p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-sky-300 font-mono">
                          {selectedEdge.source} → {selectedEdge.target}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEdge(selectedEdge.id)}
                          className="p-1 rounded text-rose-400 hover:bg-rose-950/70 cursor-pointer"
                          title="Delete Edge"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-0.5">Arrow Label</label>
                        <input
                          type="text"
                          value={selectedEdge.label || ""}
                          onChange={(e) => handleUpdateSelectedEdge({ label: e.target.value })}
                          placeholder="e.g. Fabric Issue, Stock Sync"
                          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Line Style</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateSelectedEdge({ style: "solid" })}
                            className={`py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                              selectedEdge.style === "solid"
                                ? "bg-sky-600/20 border-sky-500 text-sky-200"
                                : "bg-slate-950 border-slate-800 text-slate-400"
                            }`}
                          >
                            Solid (Flow)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateSelectedEdge({ style: "dashed" })}
                            className={`py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                              selectedEdge.style === "dashed"
                                ? "bg-amber-600/20 border-amber-500 text-amber-200"
                                : "bg-slate-950 border-slate-800 text-slate-400"
                            }`}
                          >
                            Dashed (Sync)
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Quick Create Edge Form */}
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-2">
                    <h4 className="text-[11px] font-bold text-slate-200 uppercase tracking-wide">
                      + Wire New Flow / Sync Edge
                    </h4>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={newEdgeSource}
                        onChange={(e) => setNewEdgeSource(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                      >
                        <option value="">Source Node...</option>
                        {activeDiagram.nodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.code}: {n.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newEdgeTarget}
                        onChange={(e) => setNewEdgeTarget(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                      >
                        <option value="">Target Node...</option>
                        {activeDiagram.nodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.code}: {n.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newEdgeLabel}
                        onChange={(e) => setNewEdgeLabel(e.target.value)}
                        placeholder="Label (e.g. Stock Sync)"
                        className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                      />
                      <select
                        value={newEdgeStyle}
                        onChange={(e) => setNewEdgeStyle(e.target.value as "solid" | "dashed")}
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddEdge(newEdgeSource, newEdgeTarget, newEdgeLabel, newEdgeStyle)}
                      className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Add Connection
                    </button>
                  </div>

                  {/* All Edges List */}
                  <div className="space-y-1">
                    {activeDiagram.edges.map((edge) => {
                      const isSel = selectedEdgeId === edge.id;
                      return (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => {
                            setSelectedEdgeId(edge.id);
                            setSelectedNodeId(null);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-md border flex items-center justify-between gap-2 text-[11px] cursor-pointer ${
                            isSel
                              ? "bg-sky-950/60 border-sky-500/60 text-white"
                              : "bg-slate-900/50 border-slate-800 text-slate-300 hover:bg-slate-800"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0 font-mono">
                            <span className="text-sky-300">{edge.source}</span>
                            <span className="text-slate-500">{edge.style === "dashed" ? "-.->" : "-->"}</span>
                            <span className="text-emerald-300">{edge.target}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 truncate max-w-[115px]">
                            {edge.label || (edge.style === "dashed" ? "sync" : "flow")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </aside>
        )}

        {/* RIGHT COLUMN: DRAWDB INTERACTIVE CANVAS + BOTTOM 13-CASE ROUTE_STEPS DRAWER */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* INTERACTIVE DRAWDB DOT-GRID CANVAS */}
          <div
            ref={canvasRef}
            onMouseDown={handleCanvasMouseDown}
            onWheel={handleCanvasWheel}
            className={`flex-1 relative overflow-hidden ${
              isPanning ? "cursor-grabbing" : toolMode === "connect" ? "cursor-crosshair" : "cursor-grab"
            }`}
            style={{
              backgroundColor: "#0b1120",
              backgroundImage: "radial-gradient(#1e293b 1.25px, transparent 1.25px)",
              backgroundSize: `${Math.max(14, 24 * zoom)}px ${Math.max(14, 24 * zoom)}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
            }}
          >
            {/* Top-left floating status strip */}
            <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
              <div className="pointer-events-auto bg-slate-900/90 border border-slate-700/80 rounded-lg px-3 py-1.5 flex items-center gap-2.5 text-[11px]">
                <Layers size={13} className="text-sky-400 shrink-0" />
                <span className="font-bold text-white">{activeDiagram.name}</span>
                <span className="text-slate-400 font-mono tabular-nums">
                  {activeDiagram.nodes.length} nodes · {activeDiagram.edges.length} edges
                </span>
              </div>

              {toolMode === "connect" && (
                <div className="bg-sky-600/90 border border-sky-400 text-white rounded-lg px-2.5 py-1 text-[11px] font-semibold">
                  {connectSourceId
                    ? `Connect Mode: Pick target for [${connectSourceId}]`
                    : "Connect Mode: Click source node"}
                </div>
              )}

              {highlightActive && resolution && (
                <div className="pointer-events-auto bg-emerald-950/95 border border-emerald-500/60 text-emerald-200 rounded-lg px-2.5 py-1 text-[11px] font-mono flex items-center gap-2">
                  <ShieldCheck size={13} className="text-emerald-400" />
                  <span>
                    Active Trace:{" "}
                    {resolution.matchedCaseNumber ? `Case #${resolution.matchedCaseNumber} — ` : ""}
                    {resolution.routeName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHighlightActive(false)}
                    className="text-emerald-300 hover:text-white ml-1 cursor-pointer"
                    title="Clear trace highlight"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>

            {/* Bottom-right Legend */}
            <div className="absolute bottom-3 right-3 z-20 bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-3 text-[10px] font-mono text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-5 h-0.5 bg-sky-400 inline-block" /> Solid: Material Flow
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-5 border-t border-dashed border-amber-400 inline-block" /> Dashed: Core Sync
              </span>
              <span className="text-slate-500 hidden sm:inline">Drag canvas to pan · Drag cards to arrange</span>
            </div>

            {/* TRANSFORMED DIAGRAM STAGE */}
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                width: 2400,
                height: 1600,
              }}
            >
              {/* SVG EDGE LAYER */}
              <svg
                width="2400"
                height="1600"
                className="absolute inset-0 overflow-visible pointer-events-none"
              >
                <defs>
                  <marker
                    id="arrow-solid"
                    markerWidth="9"
                    markerHeight="9"
                    refX="8"
                    refY="4.5"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M 0 1 L 8 4.5 L 0 8 z" fill="#64748b" />
                  </marker>
                  <marker
                    id="arrow-dashed"
                    markerWidth="9"
                    markerHeight="9"
                    refX="8"
                    refY="4.5"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M 0 1 L 8 4.5 L 0 8 z" fill="#f59e0b" />
                  </marker>
                  <marker
                    id="arrow-highlight"
                    markerWidth="10"
                    markerHeight="10"
                    refX="8.5"
                    refY="5"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#38bdf8" />
                  </marker>
                </defs>

                {activeDiagram.edges.map((edge) => {
                  const src = nodeMap.get(edge.source);
                  const tgt = nodeMap.get(edge.target);
                  if (!src || !tgt) return null;

                  const { path, midX, midY } = computeEdgeGeometry(src, tgt);
                  const isSel = selectedEdgeId === edge.id;
                  const isHighlighted = highlightedEdgeSet.has(edge.id);
                  const dimmed = highlightActive && !isHighlighted;

                  const strokeColor = isHighlighted
                    ? "#38bdf8"
                    : isSel
                      ? "#34d399"
                      : edge.style === "dashed"
                        ? "#f59e0b"
                        : "#64748b";

                  const markerId = isHighlighted
                    ? "url(#arrow-highlight)"
                    : edge.style === "dashed"
                      ? "url(#arrow-dashed)"
                      : "url(#arrow-solid)";

                  return (
                    <g key={edge.id} opacity={dimmed ? 0.18 : 1}>
                      {/* Invisible wider click target */}
                      <path
                        d={path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        className="pointer-events-auto cursor-pointer"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                          setSidebarTab("edges");
                        }}
                      />
                      <path
                        d={path}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isHighlighted ? 3 : isSel ? 2.8 : edge.label ? 2.1 : 1.6}
                        strokeDasharray={edge.style === "dashed" ? "6 4" : undefined}
                        markerEnd={markerId}
                      />
                      {edge.label && (
                        <g
                          transform={`translate(${midX}, ${midY})`}
                          className="pointer-events-auto cursor-pointer"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedEdgeId(edge.id);
                            setSelectedNodeId(null);
                            setSidebarTab("edges");
                          }}
                        >
                          <rect
                            x={-Math.max(42, edge.label.length * 3.4 + 10)}
                            y={-10}
                            width={Math.max(84, edge.label.length * 6.8 + 20)}
                            height={20}
                            rx={5}
                            fill={isHighlighted ? "#0c4a6e" : "#0f172a"}
                            stroke={isHighlighted ? "#38bdf8" : edge.style === "dashed" ? "#d97706" : "#334155"}
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={isHighlighted ? "#e0f2fe" : edge.style === "dashed" ? "#fde68a" : "#cbd5e1"}
                            fontSize={10}
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontWeight={600}
                          >
                            {edge.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* DRAWDB TABLE / NODE CARDS LAYER */}
              {activeDiagram.nodes.map((node) => {
                const style = CATEGORY_STYLE[node.category] || CATEGORY_STYLE.core;
                const isSelected = selectedNodeId === node.id;
                const isConnectSrc = connectSourceId === node.id;
                const isHighlighted = highlightedNodeSet.has(node.id);
                const dimmed = highlightActive && !isHighlighted;
                const w = node.width || 210;

                return (
                  <div
                    key={node.id}
                    onMouseDown={(e) => handleNodeMouseDown(e, node)}
                    style={{
                      transform: `translate(${node.x}px, ${node.y}px)`,
                      width: w,
                    }}
                    className={`absolute top-0 left-0 rounded-lg bg-[#111827] border transition-shadow ${
                      isConnectSrc
                        ? "border-sky-400 ring-2 ring-sky-400/70 z-30"
                        : isHighlighted
                          ? "border-sky-400 ring-2 ring-sky-400/80 shadow-[0_0_24px_rgba(56,189,248,0.28)] z-20"
                          : isSelected
                            ? "border-emerald-400 ring-2 ring-emerald-400/50 z-30"
                            : `${style.border} hover:border-slate-400 z-10`
                    } ${dimmed ? "opacity-30" : "opacity-100"}`}
                  >
                    {/* DrawDB Port Handles (visual anchors) */}
                    <span className="w-2 h-2 rounded-full bg-slate-600 border border-slate-900 absolute -top-1 left-1/2 -translate-x-1/2 pointer-events-none" />
                    <span className="w-2 h-2 rounded-full bg-slate-600 border border-slate-900 absolute -bottom-1 left-1/2 -translate-x-1/2 pointer-events-none" />
                    <span className="w-2 h-2 rounded-full bg-slate-600 border border-slate-900 absolute top-1/2 -left-1 -translate-y-1/2 pointer-events-none" />
                    <span className="w-2 h-2 rounded-full bg-slate-600 border border-slate-900 absolute top-1/2 -right-1 -translate-y-1/2 pointer-events-none" />

                    {/* DrawDB Colored Table Header */}
                    <div
                      className={`${style.headerBg} px-2.5 py-1.5 rounded-t-[7px] flex items-center justify-between gap-1.5`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${style.badge}`}
                        >
                          {node.shape === "diamond" ? `◆ ${node.code}` : node.code}
                        </span>
                        <span className="text-[11px] font-bold text-white truncate" title={node.label}>
                          {node.label}
                        </span>
                      </div>

                      {node.unitRoute && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(node.unitRoute!);
                          }}
                          className="p-0.5 rounded bg-black/25 hover:bg-black/50 text-white/90 shrink-0 cursor-pointer"
                          title={`Open live ERP module (${node.unitRoute})`}
                        >
                          <ExternalLink size={10} />
                        </button>
                      )}
                    </div>

                    {/* DrawDB Schema Field Rows */}
                    <div className="divide-y divide-slate-800/80 px-2.5 py-1">
                      {node.fields.map((f, idx) => (
                        <div
                          key={`${node.id}-f-${idx}`}
                          className="flex items-center justify-between gap-2 py-0.5 text-[10px] font-mono"
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            {f.key === "PK" ? (
                              <Key size={9} className="text-amber-400 shrink-0" />
                            ) : f.key === "FK" ? (
                              <span className="text-[8px] font-bold text-sky-400 shrink-0">FK</span>
                            ) : f.key === "SYNC" ? (
                              <span className="text-[8px] font-bold text-emerald-400 shrink-0">SY</span>
                            ) : (
                              <span className="w-2 inline-block shrink-0" />
                            )}
                            <span className="text-slate-200 truncate">{f.name}</span>
                          </div>
                          <span className="text-slate-400 shrink-0">{f.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* =============================================================== */}
          {/* BOTTOM DRAWER: 13-CASE route_steps DATABASE MATRIX              */}
          {/* =============================================================== */}
          <div className="bg-[#0f172a] border-t border-slate-800 shrink-0 flex flex-col">
            <div className="px-4 py-2 flex items-center justify-between gap-3 border-b border-slate-800/80">
              <button
                type="button"
                onClick={() => setBottomDrawerOpen((v) => !v)}
                className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer"
              >
                <Database size={14} className="text-sky-400" />
                <span>
                  Dynamic Routing Matrix (<code className="text-sky-300 font-mono">route_steps</code> ·{" "}
                  {routeCases.length} Rules)
                </span>
                <span className="text-[10px] font-normal text-slate-400 hidden md:inline">
                  — Click any Case row to trace Pre-Wash (1–8) or Post-Wash (9–13) live on the canvas
                </span>
              </button>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-slate-400 hidden lg:inline">
                  Auto-Skip when <code className="text-amber-300">print_type=none</code> or{" "}
                  <code className="text-amber-300">wash_type=none</code>
                </span>
                <button
                  type="button"
                  onClick={() => setBottomDrawerOpen((v) => !v)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  {bottomDrawerOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              </div>
            </div>

            {bottomDrawerOpen && (
              <div className="max-h-56 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-950 text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2 px-3 font-mono">Case</th>
                      <th className="py-2 px-3">Route Name</th>
                      <th className="py-2 px-3 font-mono">Step 10</th>
                      <th className="py-2 px-3 font-mono">Step 20</th>
                      <th className="py-2 px-3 font-mono">Step 30</th>
                      <th className="py-2 px-3 font-mono">Step 40</th>
                      <th className="py-2 px-3 font-mono">Step 50</th>
                      <th className="py-2 px-3 font-mono">Branch</th>
                      <th className="py-2 px-3 font-mono text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {routeCases.map((c) => {
                      const isActiveMatch =
                        highlightActive && resolution?.matchedCaseNumber === c.caseNumber;
                      const stepByOrder = (ord: number) => c.steps.find((s) => s.stepOrder === ord);

                      return (
                        <tr
                          key={c.id}
                          onClick={() => handleSelectCaseRow(c)}
                          className={`cursor-pointer transition-colors ${
                            isActiveMatch
                              ? "bg-sky-950/70 text-white"
                              : "hover:bg-slate-800/70 text-slate-200"
                          }`}
                        >
                          <td className="py-1.5 px-3 font-mono tabular-nums font-bold text-sky-300">
                            {c.caseNumber}
                          </td>
                          <td className="py-1.5 px-3 font-semibold whitespace-nowrap">{c.routeName}</td>
                          {[10, 20, 30, 40, 50].map((ord) => {
                            const st = stepByOrder(ord);
                            if (!st) {
                              return (
                                <td key={ord} className="py-1.5 px-3 text-slate-500 font-mono">
                                  —
                                </td>
                              );
                            }
                            return (
                              <td
                                key={ord}
                                className={`py-1.5 px-3 whitespace-nowrap ${
                                  st.skipped
                                    ? "italic text-slate-500"
                                    : ord === 30 || ord === 40
                                      ? "font-bold text-emerald-300"
                                      : "text-slate-200"
                                }`}
                              >
                                {st.label}
                              </td>
                            );
                          })}
                          <td className="py-1.5 px-3 font-mono text-[10px] whitespace-nowrap">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                c.sequenceMode === "post_wash"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-sky-500/20 text-sky-300"
                              }`}
                            >
                              {c.sequenceMode === "post_wash" ? "Post-Wash" : "Pre-Wash"}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectCaseRow(c);
                                }}
                                className="px-2 py-0.5 rounded bg-sky-600/20 hover:bg-sky-600 text-sky-300 hover:text-white text-[10px] font-semibold cursor-pointer"
                              >
                                Trace
                              </button>
                              {c.caseNumber > 13 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteRouteCase(c);
                                  }}
                                  className="p-1 rounded text-rose-400 hover:bg-rose-950 cursor-pointer"
                                  title="Delete custom route case"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* EXPORT MODAL (MERMAID / SQL / JSON)                               */}
      {/* ================================================================= */}
      {exportModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#0f172a] border border-slate-700 rounded-xl w-full max-w-3xl max-h-[82vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-white">{exportModal.title}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyExport}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedExport ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                  <span>{copiedExport ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExport}
                  className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                >
                  <Download size={13} />
                  <span>Download .{exportModal.ext}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExportModal(null)}
                  className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-emerald-300 bg-slate-950 select-text leading-relaxed">
              {exportModal.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
