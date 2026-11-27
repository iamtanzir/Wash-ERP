export type ErpDomain = 'core' | 'units' | 'shared';

export type BusinessUnitKey =
  | 'all'
  | 'core'
  | 'textile'
  | 'garments'
  | 'print-emb'
  | 'wash'
  | 'logistics'
  | 'shared';

export type ErpSubModuleKey =
  // /core
  | 'core-auth'
  | 'core-master-data'
  | 'core-hr'
  | 'core-attendance'
  | 'core-finance'
  | 'core-inventory'
  | 'core-general-store'
  | 'core-purchase'
  | 'core-crm'
  | 'core-sales'
  // /units/textile
  | 'textile-yarn-store'
  | 'textile-knitting'
  | 'textile-dyeing'
  | 'textile-inspection'
  | 'textile-fabric-store'
  | 'textile-finishing'
  // /units/garments
  | 'garments-accessories'
  | 'garments-cutting'
  | 'garments-sewing'
  | 'garments-qc'
  | 'garments-finishing'
  | 'garments-costing'
  // /units/print-emb
  | 'print-cad'
  | 'print-screen-digital'
  | 'print-embroidery'
  | 'print-qc'
  // /units/wash
  | 'wash-recipe'
  | 'wash-batch'
  | 'wash-chemical-store'
  | 'wash-qc'
  // /units/logistics
  | 'logistics-commercial-lc'
  | 'logistics-export'
  // /shared
  | 'shared-workflow'
  | 'shared-notifications'
  | 'shared-audit'
  | 'shared-reports';

export interface ErpUnitRecord {
  id: string;
  unit: Exclude<BusinessUnitKey, 'all'>;
  subModule: ErpSubModuleKey;
  code: string;
  title: string;
  partyOrDept: string;
  quantity: number;
  unitOfMeasure: string;
  amountUsd: number;
  status: string;
  stageRef?: string;
  linkedFromId?: string;
  notes?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ErpWorkflowItem {
  id: string;
  title: string;
  sourceUnit: string;
  targetUnit: string;
  requestedBy: string;
  referenceCode: string;
  amountOrQty: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
  decidedBy?: string;
  decidedAt?: string;
}

export interface ErpAuditEntry {
  id: string;
  action: string;
  modulePath: string;
  referenceCode: string;
  actor: string;
  details: string;
  timestamp: string;
}

export interface ErpSuiteState {
  records: ErpUnitRecord[];
  workflows: ErpWorkflowItem[];
  auditLogs: ErpAuditEntry[];
  syncSummary: {
    centralYarnKg: number;
    centralFabricKg: number;
    centralFinishedPcs: number;
    financeCostPerPcUsd: number;
    activeTransfers: number;
    pendingApprovals: number;
    liveOrdersCount: number;
    liveWashLoadsCount: number;
  };
}

export type HandoffType =
  | 'stock-sync-yarn'
  | 'stock-sync-fabric'
  | 'fabric-issue-to-cutting'
  | 'trims-issue-to-sewing'
  | 'trims-issue-to-finishing'
  | 'semi-finished-to-print'
  | 'printed-body-to-wash'
  | 'washed-to-finishing'
  | 'qc-pass-to-finishing'
  | 'finished-goods-to-logistics'
  | 'lc-to-shipment-dispatch'
  | 'lc-realization-to-finance'
  | 'general-store-reorder-po'
  | 'crm-convert-to-sales'
  | 'payroll-sync-to-finance'
  | 'cost-sync-to-costing';
