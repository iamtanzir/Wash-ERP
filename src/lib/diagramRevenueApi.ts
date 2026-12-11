/**
 * Typed frontend API client + cross-component reactive broadcast events
 * for Module Diagrams & Design-Driven Capacity and Universal Module Revenue Budgets.
 */

import { authFetch } from "./api";
import type {
  DiagramUnitKey,
  ModuleDiagramBlueprint,
} from "./diagramCapacityEngine";
import type { ModuleRevenueConfig } from "./moduleRevenueEngine";

export const DIAGRAM_UPDATED_EVENT = "erp:diagram-capacity-updated";
export const REVENUE_UPDATED_EVENT = "erp:module-revenue-updated";

export function broadcastDiagramUpdated(blueprint: ModuleDiagramBlueprint): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ModuleDiagramBlueprint>(DIAGRAM_UPDATED_EVENT, {
        detail: blueprint,
      })
    );
  }
}

export function broadcastRevenueUpdated(config: ModuleRevenueConfig): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ModuleRevenueConfig>(REVENUE_UPDATED_EVENT, {
        detail: config,
      })
    );
  }
}

export async function fetchAllModuleDiagrams(): Promise<ModuleDiagramBlueprint[]> {
  const res = await authFetch("/api/diagrams");
  if (!res.ok) {
    throw new Error(`Failed to load module diagrams (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data?.diagrams) ? data.diagrams : [];
}

export async function fetchModuleDiagram(unitKey: DiagramUnitKey): Promise<ModuleDiagramBlueprint> {
  const res = await authFetch(`/api/diagrams/${encodeURIComponent(unitKey)}`);
  if (!res.ok) {
    throw new Error(`Failed to load ${unitKey} diagram (${res.status})`);
  }
  return res.json();
}

export async function saveModuleDiagramBlueprint(
  unitKey: DiagramUnitKey,
  blueprint: Partial<ModuleDiagramBlueprint>
): Promise<ModuleDiagramBlueprint> {
  const res = await authFetch(`/api/diagrams/${encodeURIComponent(unitKey)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(blueprint),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Failed to save ${unitKey} diagram (${res.status})`);
  }
  const saved: ModuleDiagramBlueprint = await res.json();
  broadcastDiagramUpdated(saved);
  return saved;
}

export async function resetModuleDiagramBlueprint(
  unitKey: DiagramUnitKey
): Promise<ModuleDiagramBlueprint> {
  const res = await authFetch(`/api/diagrams/${encodeURIComponent(unitKey)}/reset`, {
    method: "POST",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Failed to reset ${unitKey} diagram (${res.status})`);
  }
  const reset: ModuleDiagramBlueprint = await res.json();
  broadcastDiagramUpdated(reset);
  return reset;
}

export async function fetchAllModuleRevenues(): Promise<ModuleRevenueConfig[]> {
  const res = await authFetch("/api/module-revenue");
  if (!res.ok) {
    throw new Error(`Failed to load module revenues (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data?.revenues) ? data.revenues : [];
}

export async function fetchModuleRevenueConfig(
  unitKey: DiagramUnitKey
): Promise<ModuleRevenueConfig> {
  const res = await authFetch(`/api/module-revenue/${encodeURIComponent(unitKey)}`);
  if (!res.ok) {
    throw new Error(`Failed to load ${unitKey} revenue (${res.status})`);
  }
  return res.json();
}

export async function saveModuleRevenueConfig(
  unitKey: DiagramUnitKey,
  config: Partial<ModuleRevenueConfig>
): Promise<ModuleRevenueConfig> {
  const res = await authFetch(`/api/module-revenue/${encodeURIComponent(unitKey)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Failed to save ${unitKey} revenue (${res.status})`);
  }
  const saved: ModuleRevenueConfig = await res.json();
  broadcastRevenueUpdated(saved);
  return saved;
}
