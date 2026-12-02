/**
 * Server-side persistence & authoritative recomputation engine for:
 *  1. module_diagram_blueprints (Draw.io-compatible floor/dashboard diagrams + capacity)
 *  2. module_revenue_budgets    (Per-module Buyer Budget, Earned Revenue & P&L)
 */

import type { DatabaseAdapter } from "./db/index.js";
import {
  ALL_DIAGRAM_UNITS,
  computeDiagramCapacity,
  getDefaultBlueprintForUnit,
  isDiagramUnitKey,
  sanitizeBlueprintInput,
  type DiagramUnitKey,
  type ModuleDiagramBlueprint,
} from "../lib/diagramCapacityEngine.js";
import {
  getDefaultModuleRevenueConfig,
  sanitizeModuleRevenueInput,
  type ModuleRevenueConfig,
} from "../lib/moduleRevenueEngine.js";

export const DIAGRAM_COLLECTION = "module_diagram_blueprints";
export const MODULE_REVENUE_COLLECTION = "module_revenue_budgets";

function hydrateBlueprint(
  stored: Partial<ModuleDiagramBlueprint> | null | undefined,
  unitKey: DiagramUnitKey
): ModuleDiagramBlueprint {
  if (!stored || !Array.isArray(stored.nodes) || stored.nodes.length === 0) {
    return getDefaultBlueprintForUnit(unitKey);
  }
  const hydrated = sanitizeBlueprintInput(stored, unitKey, stored.updatedBy || "Planning Team");
  // Preserve stored updatedAt when hydrating
  if (typeof stored.updatedAt === "string" && stored.updatedAt) {
    hydrated.updatedAt = stored.updatedAt;
  }
  hydrated.computedCapacity = computeDiagramCapacity(
    hydrated.nodes,
    hydrated.edges,
    hydrated.flowMode,
    hydrated.workingDaysPerMonth,
    hydrated.computedCapacity.uom
  );
  return hydrated;
}

function hydrateRevenue(
  stored: Partial<ModuleRevenueConfig> | null | undefined,
  unitKey: DiagramUnitKey
): ModuleRevenueConfig {
  if (!stored || !Array.isArray(stored.categories) || stored.categories.length === 0) {
    return getDefaultModuleRevenueConfig(unitKey);
  }
  const hydrated = sanitizeModuleRevenueInput(
    stored,
    unitKey,
    stored.updatedBy || "Finance & Planning"
  );
  if (typeof stored.updatedAt === "string" && stored.updatedAt) {
    hydrated.updatedAt = stored.updatedAt;
  }
  return hydrated;
}

export async function getModuleDiagram(
  db: DatabaseAdapter,
  unitKey: DiagramUnitKey
): Promise<ModuleDiagramBlueprint> {
  const docId = `diagram_${unitKey}`;
  try {
    const existing = await db.getDoc(DIAGRAM_COLLECTION, docId);
    if (existing) {
      return hydrateBlueprint(existing, unitKey);
    }
  } catch (err: any) {
    console.warn(`[DIAGRAM] getDoc fallback for ${unitKey}:`, err?.message);
  }
  const fallback = getDefaultBlueprintForUnit(unitKey);
  try {
    await db.setDoc(DIAGRAM_COLLECTION, docId, fallback);
  } catch {
    // Non-blocking seed if DB is read-only
  }
  return fallback;
}

export async function listModuleDiagrams(
  db: DatabaseAdapter,
  allowedUnits?: DiagramUnitKey[]
): Promise<ModuleDiagramBlueprint[]> {
  const targetUnits =
    allowedUnits && allowedUnits.length > 0
      ? allowedUnits.filter((u) => isDiagramUnitKey(u))
      : ALL_DIAGRAM_UNITS.map((u) => u.key);

  let storedDocs: any[] = [];
  try {
    storedDocs = await db.getDocs(DIAGRAM_COLLECTION);
  } catch (err: any) {
    console.warn("[DIAGRAM] list fallback:", err?.message);
  }

  const mapByUnit = new Map<string, any>();
  for (const doc of storedDocs) {
    if (doc?.unitKey) {
      mapByUnit.set(doc.unitKey, doc);
    }
  }

  return targetUnits.map((u) => hydrateBlueprint(mapByUnit.get(u), u));
}

export async function saveModuleDiagram(
  db: DatabaseAdapter,
  unitKey: DiagramUnitKey,
  payload: Partial<ModuleDiagramBlueprint>,
  actor: string
): Promise<ModuleDiagramBlueprint> {
  const sanitized = sanitizeBlueprintInput(payload, unitKey, actor);
  await db.setDoc(DIAGRAM_COLLECTION, sanitized.id, sanitized);
  return sanitized;
}

export async function resetModuleDiagram(
  db: DatabaseAdapter,
  unitKey: DiagramUnitKey,
  actor: string
): Promise<ModuleDiagramBlueprint> {
  const reset = getDefaultBlueprintForUnit(unitKey);
  reset.updatedBy = actor || "Planning Team";
  reset.updatedAt = new Date().toISOString();
  await db.setDoc(DIAGRAM_COLLECTION, reset.id, reset);
  return reset;
}

export async function getModuleRevenue(
  db: DatabaseAdapter,
  unitKey: DiagramUnitKey
): Promise<ModuleRevenueConfig> {
  const docId = `revenue_${unitKey}`;
  try {
    const existing = await db.getDoc(MODULE_REVENUE_COLLECTION, docId);
    if (existing) {
      return hydrateRevenue(existing, unitKey);
    }
  } catch (err: any) {
    console.warn(`[REVENUE] getDoc fallback for ${unitKey}:`, err?.message);
  }
  const fallback = getDefaultModuleRevenueConfig(unitKey);
  try {
    await db.setDoc(MODULE_REVENUE_COLLECTION, docId, fallback);
  } catch {
    // Non-blocking seed
  }
  return fallback;
}

export async function listModuleRevenues(
  db: DatabaseAdapter,
  allowedUnits?: DiagramUnitKey[]
): Promise<ModuleRevenueConfig[]> {
  const targetUnits =
    allowedUnits && allowedUnits.length > 0
      ? allowedUnits.filter((u) => isDiagramUnitKey(u))
      : ALL_DIAGRAM_UNITS.map((u) => u.key);

  let storedDocs: any[] = [];
  try {
    storedDocs = await db.getDocs(MODULE_REVENUE_COLLECTION);
  } catch (err: any) {
    console.warn("[REVENUE] list fallback:", err?.message);
  }

  const mapByUnit = new Map<string, any>();
  for (const doc of storedDocs) {
    if (doc?.unitKey) {
      mapByUnit.set(doc.unitKey, doc);
    }
  }

  return targetUnits.map((u) => hydrateRevenue(mapByUnit.get(u), u));
}

export async function saveModuleRevenue(
  db: DatabaseAdapter,
  unitKey: DiagramUnitKey,
  payload: Partial<ModuleRevenueConfig>,
  actor: string
): Promise<ModuleRevenueConfig> {
  const sanitized = sanitizeModuleRevenueInput(payload, unitKey, actor);
  await db.setDoc(MODULE_REVENUE_COLLECTION, sanitized.id, sanitized);
  return sanitized;
}
