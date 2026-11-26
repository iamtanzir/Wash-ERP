/**
 * Client-Side RowZero API Service Module
 * Interfaces with server-side RowZero API endpoints to:
 *  - Inspect RowZero API connectivity & available ERP datasets
 *  - Fetch remote RowZero workbooks/tables, HTTPS CSV/JSON/JSONL datasets, or industrial RMG presets
 *  - Commit imported datasets directly into ERP production tables or custom RowZero ERP tables
 *  - Load datasets directly into RowZero Reactive Pivot Studio
 */

import type { DataRow } from "./rowZeroEngine";

export interface RowZeroApiStatus {
  isApiConfigured: boolean;
  baseUrl: string;
  supportedFormats: string[];
}

export interface ErpDatasetCatalogEntry {
  key: string;
  name: string;
  module: string;
  category: string;
  description: string;
  rowCount: number;
  columnCount: number;
  suggestedPivot: {
    rowField: string;
    columnField: string;
    valueField: string;
    aggregation: "SUM" | "AVG" | "COUNT";
  };
  suggestedComputedColumns: Array<{ name: string; formula: string }>;
}

export interface IndustrialPresetMeta {
  id: string;
  name: string;
  category: string;
  recommendedErpTable: "erp_orders" | "sewing_line_logs" | "erp_suite_records" | "rowzero_imported_datasets";
  description: string;
  rowCount: number;
  columnCount: number;
}

export interface ImportedDatasetPayload {
  name: string;
  format: string;
  source: string;
  recommendedErpTable: "erp_orders" | "sewing_line_logs" | "erp_suite_records" | "rowzero_imported_datasets";
  suggestedPivot?: {
    rowField: string;
    columnField: string;
    valueField: string;
    aggregation: "SUM" | "AVG" | "COUNT";
  };
  columns: string[];
  rows: DataRow[];
}

function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  return {
    ...(extra || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function getRowZeroApiStatus(): Promise<RowZeroApiStatus> {
  const res = await fetch("/api/rowzero/status", {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch RowZero API status");
  return data;
}

export async function listRowZeroErpDatasets(): Promise<ErpDatasetCatalogEntry[]> {
  const res = await fetch("/api/rowzero/datasets", {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to list ERP datasets");
  return data.datasets || [];
}

export async function loadRowZeroErpDataset(key: string): Promise<{
  meta: ErpDatasetCatalogEntry;
  columns: string[];
  rows: DataRow[];
  loadedAt: string;
}> {
  const res = await fetch(`/api/rowzero/dataset/${encodeURIComponent(key)}`, {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load ERP dataset");
  return data;
}

export async function listRowZeroIndustrialPresets(): Promise<IndustrialPresetMeta[]> {
  const res = await fetch("/api/rowzero/presets", {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load industrial presets");
  return data.presets || [];
}

export async function importDatasetFromRowZeroApi(params: {
  mode: "workbook" | "url" | "preset";
  workbookId?: string;
  tableId?: string;
  remoteUrl?: string;
  presetId?: string;
}): Promise<ImportedDatasetPayload> {
  const res = await fetch("/api/rowzero/import-api", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "RowZero API import failed");
  return data;
}

export async function commitDatasetDirectlyToErp(params: {
  targetTable: "erp_orders" | "sewing_line_logs" | "erp_suite_records" | "rowzero_imported_datasets";
  datasetName: string;
  columns: string[];
  rows: DataRow[];
}): Promise<{
  success: boolean;
  targetTable: string;
  datasetKey: string;
  importedCount: number;
}> {
  const res = await fetch("/api/rowzero/commit-erp", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to commit dataset into ERP");
  return data;
}
