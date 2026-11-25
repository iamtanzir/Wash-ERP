import type { QueryClient } from "@tanstack/react-query";

const STORAGE_PREFIX = "erp_rq_snapshot_v1:";
const MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes max stale snapshot age
const MAX_SNAPSHOT_BYTES = 1_200_000; // ~1.2 MB ceiling to keep localStorage fast

interface CachedQueryEntry {
  queryKey: readonly unknown[];
  data: unknown;
  dataUpdatedAt: number;
}

interface SnapshotPayload {
  savedAt: number;
  entries: CachedQueryEntry[];
}

let activeQueryClient: QueryClient | null = null;
let activeUserKey: string | null = null;
let saveTimer: number | null = null;
let unsubscribeCache: (() => void) | null = null;

function storageKeyFor(userId: string): string {
  return `${STORAGE_PREFIX}${userId.toLowerCase()}`;
}

function isPersistableQueryKey(queryKey: readonly unknown[]): boolean {
  const first = String(queryKey[0] || "").toLowerCase();
  if (!first) return false;
  // Never persist auth tokens, admin user credentials, or ephemeral modals
  if (first.includes("auth") || first.includes("password") || first.includes("secret") || first.includes("token")) {
    return false;
  }
  return true;
}

function flushSnapshot(): void {
  if (typeof window === "undefined" || !activeQueryClient || !activeUserKey) return;
  try {
    const queries = activeQueryClient.getQueryCache().getAll();
    const entries: CachedQueryEntry[] = [];
    for (const q of queries) {
      if (q.state.status !== "success" || q.state.data === undefined) continue;
      if (!isPersistableQueryKey(q.queryKey)) continue;
      entries.push({
        queryKey: q.queryKey,
        data: q.state.data,
        dataUpdatedAt: q.state.dataUpdatedAt || Date.now(),
      });
    }
    if (entries.length === 0) return;

    const payload: SnapshotPayload = { savedAt: Date.now(), entries };
    let serialized = JSON.stringify(payload);
    // Trim oldest entries if payload exceeds safe localStorage budget
    if (serialized.length > MAX_SNAPSHOT_BYTES) {
      const sorted = [...entries].sort((a, b) => b.dataUpdatedAt - a.dataUpdatedAt);
      while (sorted.length > 0 && serialized.length > MAX_SNAPSHOT_BYTES) {
        sorted.pop();
        serialized = JSON.stringify({ savedAt: Date.now(), entries: sorted });
      }
      if (sorted.length === 0) return;
    }
    localStorage.setItem(storageKeyFor(activeUserKey), serialized);
  } catch {
    // Ignore storage quota or serialization errors
  }
}

function scheduleSave(): void {
  if (typeof window === "undefined") return;
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    flushSnapshot();
  }, 1400);
}

/**
 * Registers the singleton QueryClient so AuthContext can hydrate/clear
 * user-scoped cached snapshots cleanly on login/logout.
 */
export function attachQueryCachePersistence(queryClient: QueryClient): void {
  activeQueryClient = queryClient;
  if (unsubscribeCache) unsubscribeCache();
  unsubscribeCache = queryClient.getQueryCache().subscribe((event) => {
    if (event?.type === "updated" && event.query.state.status === "success" && activeUserKey) {
      scheduleSave();
    }
  });
}

/**
 * Hydrates previously cached read-only queries for the active user in 0ms
 * so reloads & revisits paint instantly without blank loading spinners,
 * while React Query silently revalidates stale entries in the background.
 */
export function hydrateUserQueryCache(userId: string): void {
  if (typeof window === "undefined" || !activeQueryClient) return;
  const cleanId = String(userId || "").trim().toLowerCase();
  if (!cleanId) return;

  // If switching from a different user, clear in-memory React Query cache first
  if (activeUserKey && activeUserKey !== cleanId) {
    activeQueryClient.clear();
  }
  activeUserKey = cleanId;

  try {
    const raw = localStorage.getItem(storageKeyFor(cleanId));
    if (!raw) return;
    const parsed = JSON.parse(raw) as SnapshotPayload;
    if (!parsed || !Array.isArray(parsed.entries)) return;
    if (Date.now() - (parsed.savedAt || 0) > MAX_AGE_MS) {
      localStorage.removeItem(storageKeyFor(cleanId));
      return;
    }

    for (const entry of parsed.entries) {
      if (!Array.isArray(entry.queryKey) || entry.data === undefined) continue;
      // Only hydrate if cache doesn't already have fresher live data
      const existing = activeQueryClient.getQueryState(entry.queryKey);
      if (existing && existing.dataUpdatedAt >= (entry.dataUpdatedAt || 0)) continue;
      activeQueryClient.setQueryData(entry.queryKey, entry.data, {
        updatedAt: entry.dataUpdatedAt || parsed.savedAt,
      });
    }
  } catch {
    // Ignore corrupted snapshot
  }
}

/**
 * Strictly clears both in-memory React Query cache and persisted localStorage
 * snapshots on logout or session expiry so no cross-account data ever lingers.
 */
export function clearPersistedQueryCache(): void {
  if (saveTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  activeUserKey = null;
  if (activeQueryClient) {
    activeQueryClient.clear();
  }
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}
