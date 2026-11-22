export type DiagramPresetId = "master-erp" | "universal-process" | "routing-sequence";

export type NodeCategory =
  | "auth"
  | "decision"
  | "core"
  | "unit"
  | "textile"
  | "garments"
  | "print-emb"
  | "wash"
  | "finishing"
  | "logistics"
  | "process";

export interface DiagramField {
  name: string;
  type: string;
  key?: "PK" | "FK" | "SYNC";
}

export interface DiagramNode {
  id: string;
  code: string;
  label: string;
  category: NodeCategory;
  x: number;
  y: number;
  width?: number;
  shape?: "table" | "diamond";
  unitRoute?: string;
  fields: DiagramField[];
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  style: "solid" | "dashed";
  activeRouteTag?: string;
}

export interface DiagramBlueprint {
  id: DiagramPresetId;
  name: string;
  description: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  updatedAt: string;
  updatedBy: string;
}

export type PrintType = "none" | "screen" | "digital" | "puff" | "all-over";
export type EmbType = "none" | "flat" | "3d-puff" | "applique";
export type WashType = "none" | "enzyme" | "stone" | "acid" | "garment-dye" | "rinse";
export type SequenceMode = "pre_wash" | "post_wash";
export type JobWorkMode = "inhouse" | "outsource";

export interface RouteStepDef {
  stepOrder: number; // 10, 20, 30, 40, 50, 60
  stageKey: "CUT" | "SEW" | "PRINT" | "EMB" | "PRINT_EMB" | "WASH" | "FINISH" | "EXPORT";
  label: string;
  skipped: boolean;
  skipReason?: string;
  diagramNodeIds: string[];
}

export interface DynamicRouteCase {
  id: string;
  caseNumber: number;
  routeName: string;
  sequenceMode: SequenceMode;
  printType: PrintType;
  embType: EmbType;
  washType: WashType;
  jobWorkMode: JobWorkMode;
  steps: RouteStepDef[];
  active: boolean;
  notes?: string;
  updatedAt: string;
}

export interface RouteResolutionResult {
  matchedCaseNumber: number | null;
  routeName: string;
  sequenceMode: SequenceMode;
  jobWorkMode: JobWorkMode;
  activeSteps: RouteStepDef[];
  skippedSteps: RouteStepDef[];
  highlightedNodeIds: string[];
  highlightedEdgeIds: string[];
  sqlPreview: string;
}

export interface DynamicRoutingState {
  diagrams: Record<DiagramPresetId, DiagramBlueprint>;
  routeCases: DynamicRouteCase[];
  lastUpdated: string;
}
