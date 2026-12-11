import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Factory,
  Flame,
  Gauge,
  GitBranch,
  Layers,
  Link2,
  Maximize2,
  Monitor,
  Package,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Scissors,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
  Truck,
  Undo2,
  Upload,
  UserCheck,
  Users,
  Warehouse,
  Wind,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  computeDiagramCapacity,
  computeNodeDailyCapacity,
  computeNodeHourlyCapacity,
  DIAGRAM_STENCILS,
  DIAGRAM_UNIT_MAP,
  exportBlueprintToDrawioXml,
  getDefaultBlueprintForUnit,
  importDrawioXmlToBlueprint,
  type DiagramEdge,
  type DiagramFlowMode,
  type DiagramNode,
  type DiagramNodeKind,
  type DiagramUnitKey,
  type ModuleDiagramBlueprint,
  type StencilDefinition,
} from "../lib/diagramCapacityEngine";
import {
  DIAGRAM_UPDATED_EVENT,
  fetchModuleDiagram,
  resetModuleDiagramBlueprint,
  saveModuleDiagramBlueprint,
} from "../lib/diagramRevenueApi";
import { useAuth } from "../contexts/AuthContext";

interface ModuleDiagramDesignerProps {
  unitKey: DiagramUnitKey;
  compact?: boolean;
  onCapacityChange?: (blueprint: ModuleDiagramBlueprint) => void;
}

const GRID_SIZE = 10;

function snap(val: number): number {
  return Math.round(val / GRID_SIZE) * GRID_SIZE;
}

function getNodeIcon(kind: DiagramNodeKind) {
  switch (kind) {
    case "warehouse":
    case "store":
      return Warehouse;
    case "cutting":
      return Scissors;
    case "input":
      return Layers;
    case "sewing":
      return Factory;
    case "inline_qc":
    case "endline_qc":
    case "qms":
      return ShieldCheck;
    case "iot":
      return Cpu;
    case "manager":
      return UserCheck;
    case "server":
      return Server;
    case "dashboard":
      return Monitor;
    case "knitting":
      return Activity;
    case "dyeing":
      return Flame;
    case "stenter":
      return Wind;
    case "printing":
    case "embroidery":
      return Palette;
    case "washing":
      return Gauge;
    case "dryer":
      return Wind;
    case "packing":
      return Package;
    case "shipping":
      return Truck;
    case "office":
    default:
      return Building2;
  }
}

/**
 * Orthogonal Manhattan path between two diagram nodes, matching clean Draw.io flow routing.
 */
function buildOrthogonalPath(
  source: DiagramNode,
  target: DiagramNode
): { path: string; labelX: number; labelY: number } {
  const sx = source.x + source.width / 2;
  const sy = source.y + source.height / 2;
  const tx = target.x + target.width / 2;
  const ty = target.y + target.height / 2;

  const dx = tx - sx;
  const dy = ty - sy;

  let startX = sx;
  let startY = sy;
  let endX = tx;
  let endY = ty;

  if (Math.abs(dx) >= Math.abs(dy)) {
    // Horizontal primary flow
    if (dx >= 0) {
      startX = source.x + source.width;
      endX = target.x;
    } else {
      startX = source.x;
      endX = target.x + target.width;
    }
    const midX = Math.round((startX + endX) / 2);
    const path = `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`;
    return { path, labelX: midX, labelY: Math.round((startY + endY) / 2) - 6 };
  } else {
    // Vertical primary flow
    if (dy >= 0) {
      startY = source.y + source.height;
      endY = target.y;
    } else {
      startY = source.y;
      endY = target.y + target.height;
    }
    const midY = Math.round((startY + endY) / 2);
    const path = `M ${startX} ${startY} L ${startX} ${midY} L ${endX} ${midY} L ${endX} ${endY}`;
    return { path, labelX: Math.round((startX + endX) / 2), labelY: midY - 6 };
  }
}

const ACCENT_SWATCHES = [
  "#0f766e",
  "#10b981",
  "#0284c7",
  "#3b82f6",
  "#4f46e5",
  "#7c3aed",
  "#f59e0b",
  "#ea580c",
  "#475569",
];

export const ModuleDiagramDesigner: React.FC<ModuleDiagramDesignerProps> = ({
  unitKey,
  compact = false,
  onCapacityChange,
}) => {
  const { user } = useAuth();
  const canEdit = user?.role !== "viewer";
  const unitMeta = DIAGRAM_UNIT_MAP[unitKey];

  const [blueprint, setBlueprint] = useState<ModuleDiagramBlueprint>(() =>
    getDefaultBlueprintForUnit(unitKey)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [newEdgeStyle, setNewEdgeStyle] = useState<"solid" | "dashed">("solid");
  const [zoom, setZoom] = useState(compact ? 0.85 : 0.95);
  const [inspectorTab, setInspectorTab] = useState<"properties" | "sections">("properties");
  const [stencilFilter, setStencilFilter] = useState<"all" | StencilDefinition["category"]>("all");
  const [history, setHistory] = useState<{ nodes: DiagramNode[]; edges: DiagramEdge[] }[]>([]);

  const dragState = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    pushedUndo: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load persisted diagram for unitKey
  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setConnectMode(false);
    setConnectSourceId(null);
    setHistory([]);

    fetchModuleDiagram(unitKey)
      .then((loaded) => {
        if (!active) return;
        setBlueprint(loaded);
        setDirty(false);
        onCapacityChange?.(loaded);
      })
      .catch(() => {
        if (!active) return;
        const fallback = getDefaultBlueprintForUnit(unitKey);
        setBlueprint(fallback);
        setDirty(false);
        onCapacityChange?.(fallback);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [unitKey]);

  // Listen to external updates for the same unit
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<ModuleDiagramBlueprint>).detail;
      if (detail && detail.unitKey === unitKey && !dirty) {
        setBlueprint(detail);
        onCapacityChange?.(detail);
      }
    };
    window.addEventListener(DIAGRAM_UPDATED_EVENT, handler);
    return () => window.removeEventListener(DIAGRAM_UPDATED_EVENT, handler);
  }, [unitKey, dirty, onCapacityChange]);

  // Live capacity recomputation
  const liveCapacity = useMemo(
    () =>
      computeDiagramCapacity(
        blueprint.nodes,
        blueprint.edges,
        blueprint.flowMode,
        blueprint.workingDaysPerMonth,
        unitMeta.defaultUom
      ),
    [blueprint.nodes, blueprint.edges, blueprint.flowMode, blueprint.workingDaysPerMonth, unitMeta.defaultUom]
  );

  useEffect(() => {
    if (!loading) {
      onCapacityChange?.({ ...blueprint, computedCapacity: liveCapacity });
    }
  }, [liveCapacity, loading]);

  const pushUndo = useCallback((nodes: DiagramNode[], edges: DiagramEdge[]) => {
    setHistory((prev) => [...prev.slice(-24), { nodes: structuredClone(nodes), edges: structuredClone(edges) }]);
  }, []);

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setBlueprint((prev) => ({ ...prev, nodes: last.nodes, edges: last.edges }));
    setDirty(true);
  };

  const selectedNode = useMemo(
    () => blueprint.nodes.find((n) => n.id === selectedNodeId) || null,
    [blueprint.nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => blueprint.edges.find((e) => e.id === selectedEdgeId) || null,
    [blueprint.edges, selectedEdgeId]
  );

  const nodeMap = useMemo(
    () => new Map(blueprint.nodes.map((n) => [n.id, n])),
    [blueprint.nodes]
  );

  const updateNode = (nodeId: string, patch: Partial<DiagramNode>, recordUndo = false) => {
    if (!canEdit) return;
    setBlueprint((prev) => {
      if (recordUndo) pushUndo(prev.nodes, prev.edges);
      return {
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
      };
    });
    setDirty(true);
  };

  const updateEdge = (edgeId: string, patch: Partial<DiagramEdge>) => {
    if (!canEdit) return;
    setBlueprint((prev) => ({
      ...prev,
      edges: prev.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
    }));
    setDirty(true);
  };

  const handleAddStencil = (stencil: StencilDefinition) => {
    if (!canEdit) {
      toast.error("View-only users cannot modify planning diagrams.");
      return;
    }
    pushUndo(blueprint.nodes, blueprint.edges);
    const idx = blueprint.nodes.length + 1;
    const newNode: DiagramNode = {
      id: `${unitKey}_n_${Date.now().toString(36)}_${idx}`,
      label: stencil.label,
      subtitle: stencil.isCapacityNode ? `${stencil.defaultMachines} units active` : "Monitoring / Control",
      kind: stencil.kind,
      section: stencil.defaultSection,
      x: snap(80 + ((idx * 40) % 520)),
      y: snap(80 + ((idx * 30) % 300)),
      width: 172,
      height: 84,
      accent: stencil.accent,
      isCapacityNode: stencil.isCapacityNode,
      machineCount: stencil.defaultMachines,
      capacityPerUnitHr: stencil.defaultCapPerHr,
      shiftHours: stencil.defaultShiftHours,
      efficiencyPct: stencil.defaultEfficiency,
      manpower: stencil.defaultManpower,
      buyerRateUsd: stencil.defaultBuyerRate,
      uom: unitMeta.defaultUom,
      sequenceOrder: idx,
    };
    setBlueprint((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
    setSelectedEdgeId(null);
    setInspectorTab("properties");
    setDirty(true);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!canEdit) return;
    pushUndo(blueprint.nodes, blueprint.edges);
    setBlueprint((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== nodeId),
      edges: prev.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    }));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    setDirty(true);
  };

  const handleDeleteEdge = (edgeId: string) => {
    if (!canEdit) return;
    pushUndo(blueprint.nodes, blueprint.edges);
    setBlueprint((prev) => ({
      ...prev,
      edges: prev.edges.filter((e) => e.id !== edgeId),
    }));
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
    setDirty(true);
  };

  const handleNodeClick = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (connectMode && canEdit) {
      if (!connectSourceId) {
        setConnectSourceId(nodeId);
        return;
      }
      if (connectSourceId === nodeId) {
        setConnectSourceId(null);
        return;
      }
      const duplicate = blueprint.edges.some(
        (ed) => ed.source === connectSourceId && ed.target === nodeId
      );
      if (!duplicate) {
        pushUndo(blueprint.nodes, blueprint.edges);
        const newEdge: DiagramEdge = {
          id: `edge_${Date.now().toString(36)}`,
          source: connectSourceId,
          target: nodeId,
          label: newEdgeStyle === "dashed" ? "Live Sync" : "Material Flow",
          style: newEdgeStyle,
          bidirectional: false,
        };
        setBlueprint((prev) => ({ ...prev, edges: [...prev.edges, newEdge] }));
        setSelectedEdgeId(newEdge.id);
        setSelectedNodeId(null);
        setDirty(true);
      }
      setConnectSourceId(null);
      return;
    }

    setSelectedNodeId(nodeId);
    setSelectedEdgeId(null);
    setInspectorTab("properties");
  };

  const handlePointerDownNode = (e: React.PointerEvent, node: DiagramNode) => {
    if (connectMode || !canEdit) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      pushedUndo: false,
    };
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
  };

  const handlePointerMoveNode = (e: React.PointerEvent) => {
    const drag = dragState.current;
    if (!drag) return;
    const deltaX = (e.clientX - drag.startClientX) / zoom;
    const deltaY = (e.clientY - drag.startClientY) / zoom;
    if (Math.abs(deltaX) < 3 && Math.abs(deltaY) < 3) return;

    if (!drag.pushedUndo) {
      pushUndo(blueprint.nodes, blueprint.edges);
      drag.pushedUndo = true;
    }

    const nextX = Math.max(10, Math.min(blueprint.canvasWidth - 140, snap(drag.origX + deltaX)));
    const nextY = Math.max(10, Math.min(blueprint.canvasHeight - 70, snap(drag.origY + deltaY)));

    setBlueprint((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === drag.nodeId ? { ...n, x: nextX, y: nextY } : n
      ),
    }));
    setDirty(true);
  };

  const handlePointerUpNode = (e: React.PointerEvent) => {
    if (dragState.current) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
      dragState.current = null;
    }
  };

  const handleSave = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const saved = await saveModuleDiagramBlueprint(unitKey, {
        ...blueprint,
        computedCapacity: liveCapacity,
      });
      setBlueprint(saved);
      setDirty(false);
      onCapacityChange?.(saved);
      toast.success(
        `${unitMeta.shortLabel} diagram saved — Effective capacity: ${saved.computedCapacity.effectiveDailyCapacity.toLocaleString()} ${saved.computedCapacity.uom}/day`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to save diagram blueprint");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const reset = await resetModuleDiagramBlueprint(unitKey);
      setBlueprint(reset);
      setDirty(false);
      setHistory([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      onCapacityChange?.(reset);
      toast.success(`${unitMeta.shortLabel} diagram reset to factory template`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to reset diagram");
    } finally {
      setSaving(false);
    }
  };

  const handleExportDrawio = () => {
    const xml = exportBlueprintToDrawioXml({ ...blueprint, computedCapacity: liveCapacity });
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `toolsbd-${unitKey}-capacity-diagram.drawio`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported .drawio XML (compatible with draw.io & drawio-desktop)");
  };

  const handleExportSvg = () => {
    const safeXml = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const edgeSvg = blueprint.edges
      .map((edge) => {
        const src = nodeMap.get(edge.source);
        const tgt = nodeMap.get(edge.target);
        if (!src || !tgt) return "";
        const { path, labelX, labelY } = buildOrthogonalPath(src, tgt);
        const dash = edge.style === "dashed" ? `stroke-dasharray="6 4"` : "";
        const startM = edge.bidirectional ? `marker-start="url(#arrow-start)"` : "";
        return `<path d="${path}" fill="none" stroke="${edge.color || "#475569"}" stroke-width="1.8" ${dash} ${startM} marker-end="url(#arrow-end)" />${
          edge.label
            ? `<text x="${labelX}" y="${labelY}" text-anchor="middle" font-size="10" font-family="Inter, sans-serif" fill="#334155">${safeXml(edge.label)}</text>`
            : ""
        }`;
      })
      .join("\n");

    const nodeSvg = blueprint.nodes
      .map((n) => {
        const daily = computeNodeDailyCapacity(n);
        const capLine = n.isCapacityNode
          ? `${n.machineCount} M/C · ${daily.toLocaleString()} ${n.uom}/day`
          : n.subtitle || "Control / Telemetry";
        return `<g transform="translate(${n.x}, ${n.y})">
          <rect width="${n.width}" height="${n.height}" rx="8" fill="#ffffff" stroke="${n.accent}" stroke-width="2" />
          <rect width="${n.width}" height="6" rx="3" fill="${n.accent}" />
          <text x="12" y="28" font-size="12" font-weight="700" font-family="Inter, sans-serif" fill="#0f172a">${safeXml(n.label)}</text>
          <text x="12" y="45" font-size="10" font-family="Inter, sans-serif" fill="#475569">${safeXml(n.subtitle || n.section)}</text>
          <text x="12" y="68" font-size="10" font-weight="600" font-family="monospace" fill="#0f766e">${safeXml(capLine)}</text>
        </g>`;
      })
      .join("\n");

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${blueprint.canvasWidth}" height="${blueprint.canvasHeight}" viewBox="0 0 ${blueprint.canvasWidth} ${blueprint.canvasHeight}">
  <defs>
    <marker id="arrow-end" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
    </marker>
    <marker id="arrow-start" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 10 1 L 0 5 L 10 9 z" fill="#475569" />
    </marker>
  </defs>
  <rect width="100%" height="100%" fill="#f8fafc" />
  ${edgeSvg}
  ${nodeSvg}
</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `toolsbd-${unitKey}-diagram.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported diagram SVG");
  };

  const handleImportDrawioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const result = importDrawioXmlToBlueprint(
        text,
        unitKey,
        user?.username || "Planning Team"
      );
      if (result.error || !result.blueprint) {
        toast.error(result.error || "Could not parse .drawio XML file");
        return;
      }
      pushUndo(blueprint.nodes, blueprint.edges);
      setBlueprint(result.blueprint);
      setDirty(true);
      toast.success(
        `Imported ${result.blueprint.nodes.length} nodes & ${result.blueprint.edges.length} connectors from .drawio XML. Click Save to persist.`
      );
    } catch {
      toast.error("Failed to read .drawio file");
    }
  };

  const filteredStencils = useMemo(() => {
    if (stencilFilter === "all") return DIAGRAM_STENCILS;
    return DIAGRAM_STENCILS.filter((s) => s.category === stencilFilter);
  }, [stencilFilter]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Header & Live Capacity Telemetry Bar */}
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <GitBranch className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {blueprint.title}
            </h3>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {unitMeta.shortLabel.toUpperCase()}
            </span>
            {dirty && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                Unsaved Design Changes
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Drag blocks, connect sections, and tune machine parameters — module & section production capacity updates live.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {compact && (
            <Link
              to={`/diagram-studio/${unitKey}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Full Studio
              <ExternalLink className="w-3 h-3 opacity-60" />
            </Link>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".drawio,.xml"
            className="hidden"
            onChange={handleImportDrawioFile}
          />
          {canEdit && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Import uncompressed .drawio XML from draw.io / drawio-desktop"
            >
              <Upload className="w-3.5 h-3.5" />
              Import .drawio
            </button>
          )}
          <button
            type="button"
            onClick={handleExportDrawio}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Download .drawio XML compatible with draw.io & drawio-desktop"
          >
            <Download className="w-3.5 h-3.5" />
            Export .drawio
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            SVG
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={handleReset}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                title="Reset diagram to default module template"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Saving..." : "Save & Apply Capacity"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Design-Driven Capacity Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border-b border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Effective Daily Capacity
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {liveCapacity.effectiveDailyCapacity.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {liveCapacity.uom}/day
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {liveCapacity.effectiveHourlyCapacity.toLocaleString()} {liveCapacity.uom}/hr ·{" "}
            {liveCapacity.flowMode === "serial" ? "Bottleneck-Governed" : "Parallel Additive"}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Monthly Capacity ({liveCapacity.workingDaysPerMonth}d)
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
              {liveCapacity.effectiveMonthlyCapacity.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {liveCapacity.uom}/mo
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            Balance Efficiency: {liveCapacity.balanceEfficiencyPct}%
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Active Floor Resources
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {liveCapacity.totalMachines.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">M/C</span>
            </span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {liveCapacity.totalManpower.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">Staff</span>
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {liveCapacity.activeProductionNodes} production · {liveCapacity.controlAndTelemetryNodes} IoT/control
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Constraining Stage
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            {liveCapacity.flowMode === "serial" && liveCapacity.bottleneckSection ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {liveCapacity.bottleneckSection}
                </span>
              </>
            ) : (
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {liveCapacity.sections.length} Parallel Streams
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {liveCapacity.flowMode === "serial"
              ? `Cap: ${liveCapacity.bottleneckDailyCapacity.toLocaleString()} ${liveCapacity.uom}/day`
              : `Installed: ${liveCapacity.installedDailyCapacity.toLocaleString()} ${liveCapacity.uom}/day`}
          </div>
        </div>

        <div className="px-4 py-3 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Buyer Revenue Potential
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              ${Math.round(liveCapacity.monthlyRevenuePotentialUsd).toLocaleString()}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">/mo</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            ${Math.round(liveCapacity.dailyRevenuePotentialUsd).toLocaleString()}/day capacity ceiling
          </div>
        </div>
      </div>

      {/* Canvas Toolbar */}
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setConnectMode((v) => !v);
                  setConnectSourceId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold border transition-colors ${
                  connectMode
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                {connectMode
                  ? connectSourceId
                    ? "Click Target Block..."
                    : "Click Source Block..."
                  : "Connect Blocks"}
              </button>

              {connectMode && (
                <div className="inline-flex items-center rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setNewEdgeStyle("solid")}
                    className={`px-2 py-1 font-semibold ${
                      newEdgeStyle === "solid"
                        ? "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Solid Flow
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewEdgeStyle("dashed")}
                    className={`px-2 py-1 font-semibold ${
                      newEdgeStyle === "dashed"
                        ? "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Dashed Sync
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                title="Undo last diagram edit"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
            </>
          )}

          <div className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-300 dark:border-slate-700">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Capacity Model:</span>
            <select
              value={blueprint.flowMode}
              disabled={!canEdit}
              onChange={(e) => {
                setBlueprint((prev) => ({
                  ...prev,
                  flowMode: e.target.value as DiagramFlowMode,
                }));
                setDirty(true);
              }}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold text-xs"
            >
              <option value="serial">Serial Line (Bottleneck)</option>
              <option value="parallel">Parallel Streams (Sum)</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Days/Mo:</span>
            <input
              type="number"
              min={1}
              max={31}
              disabled={!canEdit}
              value={blueprint.workingDaysPerMonth}
              onChange={(e) => {
                setBlueprint((prev) => ({
                  ...prev,
                  workingDaysPerMonth: Math.min(31, Math.max(1, Number(e.target.value) || 26)),
                }));
                setDirty(true);
              }}
              className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-mono text-xs text-center"
            />
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
            className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(0.95)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-mono font-semibold"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
            className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main 3-Pane Draw.io Designer Workspace */}
      <div
        className={`grid grid-cols-1 xl:grid-cols-[216px_1fr_310px] divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800 ${
          compact ? "min-h-[480px]" : "min-h-[600px]"
        }`}
      >
        {/* Left Stencil Library */}
        <div className="bg-slate-50/70 dark:bg-slate-950/70 p-3 flex flex-col max-h-[620px]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Industrial Stencils
            </span>
            <span className="text-[10px] font-mono text-slate-400">Click to Add</span>
          </div>

          <div className="grid grid-cols-4 gap-1 mb-2.5 text-[10px]">
            {(["all", "production", "qc", "control"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setStencilFilter(cat)}
                className={`py-1 rounded font-semibold uppercase border ${
                  stencilFilter === cat
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800"
                }`}
              >
                {cat === "all" ? "All" : cat === "production" ? "Prod" : cat === "qc" ? "QC" : "IoT"}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 overflow-y-auto pr-0.5 flex-1">
            {filteredStencils.map((st) => {
              const Icon = getNodeIcon(st.kind);
              return (
                <button
                  key={st.kind}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => handleAddStencil(st)}
                  className="w-full text-left px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500 dark:hover:border-teal-500 flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <span
                    className="w-6 h-6 rounded flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: st.accent }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {st.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {st.isCapacityNode ? `${st.defaultSection} · Cap Node` : "Dashboard / IoT"}
                    </div>
                  </div>
                  <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Interactive Diagram Canvas */}
        <div
          className="relative overflow-auto bg-slate-100/80 dark:bg-black/90"
          style={{ maxHeight: compact ? "520px" : "620px" }}
          onClick={() => {
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
            if (connectMode) setConnectSourceId(null);
          }}
        >
          {loading ? (
            <div className="h-[460px] flex items-center justify-center text-xs font-mono text-slate-500">
              Loading module blueprint...
            </div>
          ) : (
            <div
              className="relative origin-top-left m-4 rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm"
              style={{
                width: `${blueprint.canvasWidth}px`,
                height: `${blueprint.canvasHeight}px`,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
              }}
            >
              {/* Vector Engineering Grid & Orthogonal Connectors SVG Layer */}
              <svg
                width={blueprint.canvasWidth}
                height={blueprint.canvasHeight}
                className="absolute inset-0 pointer-events-none"
              >
                <defs>
                  <pattern
                    id={`grid-${unitKey}`}
                    width="20"
                    height="20"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-200/70 dark:text-slate-800/70"
                      strokeWidth="0.7"
                    />
                  </pattern>
                  <marker
                    id={`arrow-end-${unitKey}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                  </marker>
                  <marker
                    id={`arrow-end-selected-${unitKey}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#0d9488" />
                  </marker>
                  <marker
                    id={`arrow-start-${unitKey}`}
                    viewBox="0 0 10 10"
                    refX="2"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 10 1 L 0 5 L 10 9 z" fill="#475569" />
                  </marker>
                </defs>

                <rect width="100%" height="100%" fill={`url(#grid-${unitKey})`} />

                {blueprint.edges.map((edge) => {
                  const src = nodeMap.get(edge.source);
                  const tgt = nodeMap.get(edge.target);
                  if (!src || !tgt) return null;
                  const { path, labelX, labelY } = buildOrthogonalPath(src, tgt);
                  const isSelected = selectedEdgeId === edge.id;
                  const stroke = isSelected ? "#0d9488" : edge.color || "#64748b";
                  return (
                    <g key={edge.id} className="pointer-events-auto cursor-pointer">
                      {/* Wide invisible click hitbox */}
                      <path
                        d={path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                          setInspectorTab("properties");
                        }}
                      />
                      <path
                        d={path}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isSelected ? 2.6 : 1.75}
                        strokeDasharray={edge.style === "dashed" ? "6 4" : undefined}
                        markerEnd={`url(#${isSelected ? `arrow-end-selected-${unitKey}` : `arrow-end-${unitKey}`})`}
                        markerStart={edge.bidirectional ? `url(#arrow-start-${unitKey})` : undefined}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                          setInspectorTab("properties");
                        }}
                      />
                      {edge.label && (
                        <g>
                          <rect
                            x={labelX - Math.min(60, edge.label.length * 3.4 + 8)}
                            y={labelY - 10}
                            width={Math.min(120, edge.label.length * 6.8 + 16)}
                            height={16}
                            rx={4}
                            className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700"
                            strokeWidth={0.8}
                          />
                          <text
                            x={labelX}
                            y={labelY + 1}
                            textAnchor="middle"
                            fontSize={10}
                            fontWeight={600}
                            className="fill-slate-600 dark:fill-slate-300 select-none"
                          >
                            {edge.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Draggable Industrial Node Cards */}
              {blueprint.nodes.map((node) => {
                const Icon = getNodeIcon(node.kind);
                const isSelected = selectedNodeId === node.id;
                const isConnectSource = connectSourceId === node.id;
                const dailyCap = computeNodeDailyCapacity(node);
                const isBottleneckNode =
                  liveCapacity.flowMode === "serial" &&
                  node.isCapacityNode &&
                  liveCapacity.bottleneckSection === node.section &&
                  liveCapacity.sections.length > 1;

                return (
                  <div
                    key={node.id}
                    onClick={(e) => handleNodeClick(e, node.id)}
                    onPointerDown={(e) => handlePointerDownNode(e, node)}
                    onPointerMove={handlePointerMoveNode}
                    onPointerUp={handlePointerUpNode}
                    style={{
                      left: `${node.x}px`,
                      top: `${node.y}px`,
                      width: `${node.width}px`,
                      height: `${node.height}px`,
                    }}
                    className={`absolute rounded-lg bg-white dark:bg-slate-900 border select-none flex flex-col justify-between overflow-hidden transition-shadow ${
                      connectMode ? "cursor-crosshair" : canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                    } ${
                      isConnectSource
                        ? "ring-2 ring-teal-500 border-teal-500 shadow-md z-20"
                        : isSelected
                        ? "ring-2 ring-slate-900 dark:ring-teal-400 border-slate-900 dark:border-teal-400 shadow-md z-20"
                        : isBottleneckNode
                        ? "border-amber-500 dark:border-amber-500 shadow-sm z-10"
                        : "border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 z-10"
                    }`}
                  >
                    {/* Crisp 3px Top Color Bar */}
                    <div className="h-1 w-full shrink-0" style={{ backgroundColor: node.accent }} />

                    <div className="px-2.5 pt-1.5 pb-2 flex-1 flex flex-col justify-between min-h-0">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded flex items-center justify-center text-white shrink-0 mt-0.5"
                          style={{ backgroundColor: node.accent }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                            {node.label}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate mt-0.5">
                            {node.subtitle || node.section}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                        {node.isCapacityNode ? (
                          <>
                            <span className="text-[10px] font-mono font-bold tabular-nums text-teal-700 dark:text-teal-400 truncate">
                              {dailyCap.toLocaleString()} {node.uom}/d
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                              {node.machineCount}u · {node.efficiencyPct}%
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              Control / Telemetry
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {node.manpower > 0 ? `${node.manpower} staff` : "Auto"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Inspector & Section Capacity Breakdown */}
        <div className="bg-white dark:bg-slate-900 flex flex-col max-h-[620px]">
          <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setInspectorTab("properties")}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                inspectorTab === "properties"
                  ? "border-teal-600 text-teal-700 dark:text-teal-400 bg-slate-50/50 dark:bg-slate-950/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Node Inspector
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab("sections")}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                inspectorTab === "sections"
                  ? "border-teal-600 text-teal-700 dark:text-teal-400 bg-slate-50/50 dark:bg-slate-950/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Sections ({liveCapacity.sections.length})
            </button>
          </div>

          <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
            {inspectorTab === "properties" ? (
              selectedNode ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Station Parameters
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteNode(selectedNode.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Station Title
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedNode.label}
                      onChange={(e) => updateNode(selectedNode.id, { label: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Section Name
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={selectedNode.section}
                        onChange={(e) => updateNode(selectedNode.id, { section: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Stage Order
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        disabled={!canEdit}
                        value={selectedNode.sequenceOrder}
                        onChange={(e) =>
                          updateNode(selectedNode.id, {
                            sequenceOrder: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Subtitle / Floor Role
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedNode.subtitle || ""}
                      onChange={(e) => updateNode(selectedNode.id, { subtitle: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Counts Toward Production Capacity
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={selectedNode.isCapacityNode}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { isCapacityNode: e.target.checked })
                      }
                      className="rounded border-slate-400 text-teal-600 focus:ring-teal-500"
                    />
                  </label>

                  {selectedNode.isCapacityNode && (
                    <div className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Lines / Machines
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            value={selectedNode.machineCount}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                machineCount: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Cap / Unit / Hr
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            disabled={!canEdit}
                            value={selectedNode.capacityPerUnitHr}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                capacityPerUnitHr: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Shift Hours / Day
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={24}
                            step="0.5"
                            disabled={!canEdit}
                            value={selectedNode.shiftHours}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                shiftHours: Math.min(24, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Efficiency (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!canEdit}
                            value={selectedNode.efficiencyPct}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                efficiencyPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Manpower
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            value={selectedNode.manpower}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                manpower: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Buyer $/UOM
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            disabled={!canEdit}
                            value={selectedNode.buyerRateUsd}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                buyerRateUsd: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            UOM
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={selectedNode.uom}
                            onChange={(e) => updateNode(selectedNode.id, { uom: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                          />
                        </div>
                      </div>

                      {/* Computed Live Output Box for Selected Node */}
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 font-mono tabular-nums">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-500">Hourly Output:</span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {computeNodeHourlyCapacity(selectedNode).toLocaleString()} {selectedNode.uom}/hr
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-500">Daily Output:</span>
                          <span className="font-bold text-teal-700 dark:text-teal-400">
                            {computeNodeDailyCapacity(selectedNode).toLocaleString()} {selectedNode.uom}/day
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-500">Daily Value-Add:</span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            $
                            {Math.round(
                              computeNodeDailyCapacity(selectedNode) * selectedNode.buyerRateUsd
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Color Swatch Picker */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => updateNode(selectedNode.id, { accent: hex })}
                          style={{ backgroundColor: hex }}
                          className={`w-5 h-5 rounded-full border-2 ${
                            selectedNode.accent === hex
                              ? "border-slate-900 dark:border-white scale-110"
                              : "border-transparent"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : selectedEdge ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Connector Properties
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteEdge(selectedEdge.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>

                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px]">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {nodeMap.get(selectedEdge.source)?.label || selectedEdge.source}
                    </span>
                    <span className="mx-1.5 text-slate-400">→</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {nodeMap.get(selectedEdge.target)?.label || selectedEdge.target}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Connector Label
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={selectedEdge.label || ""}
                      onChange={(e) => updateEdge(selectedEdge.id, { label: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Line Style
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => updateEdge(selectedEdge.id, { style: "solid" })}
                        className={`py-1.5 rounded-md border font-semibold ${
                          selectedEdge.style === "solid"
                            ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900"
                            : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Solid Material
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => updateEdge(selectedEdge.id, { style: "dashed" })}
                        className={`py-1.5 rounded-md border font-semibold ${
                          selectedEdge.style === "dashed"
                            ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900"
                            : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Dashed Telemetry
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      Bidirectional Arrow
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={Boolean(selectedEdge.bidirectional)}
                      onChange={(e) =>
                        updateEdge(selectedEdge.id, { bidirectional: e.target.checked })
                      }
                      className="rounded border-slate-400 text-teal-600"
                    />
                  </label>
                </div>
              ) : (
                <div className="py-8 text-center space-y-2">
                  <Sliders className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-700" />
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Select any station or connector
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 px-3">
                    Click a station block to adjust machines, hourly capacity, shift hours, efficiency, manpower, and Buyer Rate — or add new stations from the left stencil library.
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-2">
                {liveCapacity.sections.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No active production capacity stations on canvas yet.
                  </p>
                ) : (
                  liveCapacity.sections.map((sec) => (
                    <div
                      key={sec.section}
                      className={`p-2.5 rounded-lg border text-xs ${
                        sec.isBottleneck
                          ? "border-amber-400 dark:border-amber-600 bg-amber-50/60 dark:bg-amber-950/30"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                          {sec.section}
                        </span>
                        {sec.isBottleneck && (
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                            Bottleneck
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 grid grid-cols-2 gap-y-1 text-[11px] font-mono tabular-nums">
                        <span className="text-slate-500">Daily Cap:</span>
                        <span className="text-right font-bold text-teal-700 dark:text-teal-400">
                          {sec.dailyCapacity.toLocaleString()} {sec.uom}
                        </span>
                        <span className="text-slate-500">Monthly ({liveCapacity.workingDaysPerMonth}d):</span>
                        <span className="text-right font-semibold text-slate-800 dark:text-slate-200">
                          {sec.monthlyCapacity.toLocaleString()} {sec.uom}
                        </span>
                        <span className="text-slate-500">Resources:</span>
                        <span className="text-right text-slate-700 dark:text-slate-300">
                          {sec.machineCount} M/C · {sec.manpower} staff
                        </span>
                        <span className="text-slate-500">Buyer Rate:</span>
                        <span className="text-right text-emerald-700 dark:text-emerald-400 font-semibold">
                          ${sec.weightedBuyerRateUsd.toFixed(2)}/{sec.uom}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModuleDiagramDesigner;
