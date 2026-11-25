import fs from "node:fs";
import { TursoAdapter } from "./adapters/turso.js";
import { SupabaseAdapter } from "./adapters/supabase.js";
import { MemoryAdapter } from "./adapters/memory.js";

export interface DatabaseAdapter {
  getDoc(collection: string, id: string): Promise<any>;
  setDoc(collection: string, id: string, data: any): Promise<void>;
  addDoc(collection: string, data: any): Promise<string>;
  updateDoc(collection: string, id: string, data: any): Promise<void>;
  deleteDoc(collection: string, id: string): Promise<void>;
  getDocs(collection: string, filters?: any[]): Promise<any[]>;
}

function hasEnvWithSuffix(suffix: string): boolean {
  return Object.keys(process.env).some((k) => k.endsWith(suffix) && Boolean(process.env[k]));
}

class LazyDatabaseAdapter implements DatabaseAdapter {
  private adapterPromise: Promise<DatabaseAdapter>;
  private resolvedAdapter: DatabaseAdapter | null = null;

  constructor() {
    this.adapterPromise = this.loadAdapter();
    this.adapterPromise.catch((err) => {
      console.error("[DB] 🚨 Critical error lazy-loading database adapter:", err.message);
    });
  }

  private async loadAdapter(): Promise<DatabaseAdapter> {
    const envDbType = process.env.DATABASE_MODE || process.env.DB_TYPE;
    let dbType = "";

    const hasTurso =
      Boolean(
        (process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || hasEnvWithSuffix("_TURSO_DATABASE_URL")) &&
        (process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || hasEnvWithSuffix("_TURSO_AUTH_TOKEN")) &&
        process.env.TURSO_DATABASE_URL !== "libsql://missing-url.turso.io"
      );

    const hasSupabase =
      Boolean(
        process.env.SUPABASE_URL ||
        process.env.NEXT_PUBLIC_SUPABASE_URL ||
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        hasEnvWithSuffix("_SUPABASE_URL")
      );

    if (!envDbType) {
      if (process.env.POLARDB_DATABASE_URL) {
        dbType = "polardb";
      } else if (hasTurso) {
        dbType = "turso";
      } else if (process.env.FIREBASE_PROJECT_ID || fs.existsSync("./firebase-applet-config.json")) {
        dbType = "firebase";
      } else if (process.env.POCKETBASE_URL) {
        dbType = "pocketbase";
      } else if (hasSupabase) {
        dbType = "supabase";
      } else {
        // Default to Turso with fallback credentials so everything works and persists automatically everywhere
        dbType = "turso";
      }
    } else {
      dbType = envDbType.toLowerCase();
    }

    console.log(`[DB] Lazy-initializing Database Mode: "${dbType}"`);

    try {
      switch (dbType) {
        case "polardb":
        case "postgres":
        case "sequelize": {
          const { PolarDBAdapter } = await import("./adapters/polardb.js");
          return new PolarDBAdapter();
        }
        case "turso": {
          return new TursoAdapter();
        }
        case "cockroach":
        case "cockroachdb": {
          const { CockroachDBAdapter } = await import("./adapters/cockroach.js");
          return new CockroachDBAdapter();
        }
        case "xata": {
          const { XataAdapter } = await import("./adapters/xata.js");
          return new XataAdapter();
        }
        case "pocketbase": {
          const { PocketBaseAdapter } = await import("./adapters/pocketbase.js");
          return new PocketBaseAdapter();
        }
        case "supabase": {
          return new SupabaseAdapter();
        }
        case "firebase": {
          const { FirebaseAdapter } = await import("./adapters/firebase.js");
          return new FirebaseAdapter();
        }
        case "parquet": {
          const { ParquetAdapter } = await import("./adapters/parquet.js");
          return new ParquetAdapter();
        }
        case "sqlite":
        case "local":
        case "pc":
        case "rpi":
        case "gdrive": {
          const { SQLiteAdapter } = await import("./adapters/sqlite.js");
          return new SQLiteAdapter();
        }
        case "memory": {
          return new MemoryAdapter();
        }
        default: {
          if (process.env.VERCEL) {
            return new MemoryAdapter();
          }
          console.warn(`[DB] Unsupported database mode "${dbType}", falling back to local SQLite`);
          const { SQLiteAdapter } = await import("./adapters/sqlite.js");
          return new SQLiteAdapter();
        }
      }
    } catch (loadErr: any) {
      console.error(`[DB] ❌ Failed to load adapter for "${dbType}":`, loadErr.message);
      if (process.env.VERCEL) {
        console.log("[DB] 💡 Vercel environment detected — falling back to MemoryAdapter");
        return new MemoryAdapter();
      }
      console.log("[DB] 💡 Falling back to SQLiteAdapter for local file persistence");
      try {
        const { SQLiteAdapter } = await import("./adapters/sqlite.js");
        return new SQLiteAdapter();
      } catch {
        return new MemoryAdapter();
      }
    }
  }

  private readonly docCache = new Map<string, { value: any; expiresAt: number }>();
  private readonly listCache = new Map<string, { value: any[]; expiresAt: number }>();
  private readonly inFlight = new Map<string, Promise<any>>();
  private static readonly MAX_CACHE_ENTRIES = 250;

  private getTtlMs(collection: string): number {
    // Keep user/auth lookups ultra-fresh (3s) while eliminating parallel auth bursts;
    // standard ERP collections stay hot for 10s and invalidate instantaneously on any write.
    return collection === "users" ? 3_000 : 10_000;
  }

  private cloneValue<T>(val: T): T {
    if (val === null || val === undefined || typeof val !== "object") return val;
    try {
      return structuredClone(val);
    } catch {
      return JSON.parse(JSON.stringify(val));
    }
  }

  private invalidateCollection(collection: string, id?: string): void {
    this.listCache.delete(collection);
    this.inFlight.delete(`list:${collection}`);
    if (id !== undefined) {
      const docKey = `${collection}::${id}`;
      this.docCache.delete(docKey);
      this.inFlight.delete(`doc:${docKey}`);
    } else {
      const prefix = `${collection}::`;
      for (const k of this.docCache.keys()) {
        if (k.startsWith(prefix)) this.docCache.delete(k);
      }
      for (const k of this.inFlight.keys()) {
        if (k.startsWith(`doc:${prefix}`)) this.inFlight.delete(k);
      }
    }
  }

  private trimCache<K, V>(map: Map<K, V>): void {
    if (map.size <= LazyDatabaseAdapter.MAX_CACHE_ENTRIES) return;
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }

  private async getAdapter(): Promise<DatabaseAdapter> {
    if (!this.resolvedAdapter) {
      this.resolvedAdapter = await this.adapterPromise;
    }
    return this.resolvedAdapter;
  }

  async getDoc(collection: string, id: string): Promise<any> {
    const cleanId = String(id);
    const cacheKey = `${collection}::${cleanId}`;
    const now = Date.now();
    const cached = this.docCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return this.cloneValue(cached.value);
    }

    const flightKey = `doc:${cacheKey}`;
    const existingFlight = this.inFlight.get(flightKey);
    if (existingFlight) {
      return this.cloneValue(await existingFlight);
    }

    const promise = (async () => {
      const adapter = await this.getAdapter();
      const result = await adapter.getDoc(collection, cleanId);
      this.docCache.set(cacheKey, {
        value: this.cloneValue(result),
        expiresAt: Date.now() + this.getTtlMs(collection),
      });
      this.trimCache(this.docCache);
      return result;
    })();

    this.inFlight.set(flightKey, promise);
    try {
      return this.cloneValue(await promise);
    } finally {
      this.inFlight.delete(flightKey);
    }
  }

  async setDoc(collection: string, id: string, data: any): Promise<void> {
    const cleanId = String(id);
    this.invalidateCollection(collection, cleanId);
    const adapter = await this.getAdapter();
    await adapter.setDoc(collection, cleanId, data);
    this.invalidateCollection(collection, cleanId);
  }

  async addDoc(collection: string, data: any): Promise<string> {
    this.invalidateCollection(collection);
    const adapter = await this.getAdapter();
    const newId = await adapter.addDoc(collection, data);
    this.invalidateCollection(collection, newId);
    return newId;
  }

  async updateDoc(collection: string, id: string, data: any): Promise<void> {
    const cleanId = String(id);
    this.invalidateCollection(collection, cleanId);
    const adapter = await this.getAdapter();
    await adapter.updateDoc(collection, cleanId, data);
    this.invalidateCollection(collection, cleanId);
  }

  async deleteDoc(collection: string, id: string): Promise<void> {
    const cleanId = String(id);
    this.invalidateCollection(collection, cleanId);
    const adapter = await this.getAdapter();
    await adapter.deleteDoc(collection, cleanId);
    this.invalidateCollection(collection, cleanId);
  }

  async getDocs(collection: string, filters?: any[]): Promise<any[]> {
    // Only cache unfiltered full-collection reads (99% of ERP reads)
    if (Array.isArray(filters) && filters.length > 0) {
      const adapter = await this.getAdapter();
      return await adapter.getDocs(collection, filters);
    }

    const now = Date.now();
    const cached = this.listCache.get(collection);
    if (cached && cached.expiresAt > now) {
      return this.cloneValue(cached.value);
    }

    const flightKey = `list:${collection}`;
    const existingFlight = this.inFlight.get(flightKey);
    if (existingFlight) {
      return this.cloneValue(await existingFlight);
    }

    const promise = (async () => {
      const adapter = await this.getAdapter();
      const rows = await adapter.getDocs(collection);
      const list = Array.isArray(rows) ? rows : [];
      this.listCache.set(collection, {
        value: this.cloneValue(list),
        expiresAt: Date.now() + this.getTtlMs(collection),
      });
      this.trimCache(this.listCache);
      return list;
    })();

    this.inFlight.set(flightKey, promise);
    try {
      return this.cloneValue(await promise);
    } finally {
      this.inFlight.delete(flightKey);
    }
  }
}

export function getDatabase(): DatabaseAdapter {
  return new LazyDatabaseAdapter();
}
