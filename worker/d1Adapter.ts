/**
 * Cloudflare D1 Database Adapter for ERP SYSTEM — Read Replication & Sessions API Enabled
 *
 * Follows Cloudflare D1 Best Practices:
 *   https://developers.cloudflare.com/d1/best-practices/read-replication/#use-sessions-api
 *
 * - Opens a D1 Session via `db.withSession(constraintOrBookmark)` so read queries execute
 *   on the nearest global Read Replica while preserving sequential read-your-writes consistency.
 * - Avoids running DDL (`CREATE TABLE`) on every read request so read queries stay on replicas;
 *   auto-creates the schema only if `erp_documents` does not exist yet.
 * - Exposes `getBookmark()` so the Worker returns the updated `x-d1-bookmark` header & cookie.
 */
import type {
  D1Database,
  D1DatabaseSession,
  D1PreparedStatement,
  D1SessionBookmark,
  D1SessionConstraint,
} from "@cloudflare/workers-types";

export interface WorkerDatabaseAdapter {
  getDoc(collection: string, id: string): Promise<any>;
  setDoc(collection: string, id: string, data: any): Promise<void>;
  addDoc(collection: string, data: any): Promise<string>;
  updateDoc(collection: string, id: string, data: any): Promise<void>;
  deleteDoc(collection: string, id: string): Promise<void>;
  getDocs(collection: string, filters?: any[]): Promise<any[]>;
  batchSetDocs(collection: string, docs: Array<{ id?: string; [key: string]: any }>): Promise<number>;
  getBookmark(): D1SessionBookmark | null;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function isMissingTableError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || "").toLowerCase();
  return msg.includes("no such table") && msg.includes("erp_documents");
}

export function sanitizeD1Bookmark(
  raw?: string | null
): D1SessionBookmark | D1SessionConstraint | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > 128) return null;
  if (trimmed === "first-primary" || trimmed === "first-unconstrained") {
    return trimmed;
  }
  // D1 session bookmarks are opaque ASCII tokens (alphanumeric, hyphens, underscores, colons, dots)
  if (/^[a-zA-Z0-9._:-]{6,128}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export class CloudflareD1Adapter implements WorkerDatabaseAdapter {
  private readonly rawDb: D1Database;
  private readonly session: D1DatabaseSession;
  private readonly initialConstraint: D1SessionBookmark | D1SessionConstraint;
  private schemaEnsured = false;
  private readonly docCache = new Map<string, any>();
  private readonly listCache = new Map<string, any[]>();
  private readonly inFlight = new Map<string, Promise<any>>();

  constructor(
    db: D1Database,
    constraintOrBookmark: D1SessionBookmark | D1SessionConstraint = "first-unconstrained"
  ) {
    this.rawDb = db;
    this.initialConstraint = constraintOrBookmark;
    // Use Cloudflare D1 Sessions API for global Read Replication + sequential consistency
    this.session =
      typeof db.withSession === "function"
        ? db.withSession(constraintOrBookmark)
        : (db as unknown as D1DatabaseSession);
  }

  private clone<T>(val: T): T {
    if (val === null || val === undefined || typeof val !== "object") return val;
    try {
      return structuredClone(val);
    } catch {
      return JSON.parse(JSON.stringify(val));
    }
  }

  private invalidate(collection: string, id?: string): void {
    this.listCache.delete(collection);
    this.inFlight.delete(`list:${collection}`);
    if (id !== undefined) {
      const key = `${collection}::${id}`;
      this.docCache.delete(key);
      this.inFlight.delete(`doc:${key}`);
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

  getBookmark(): D1SessionBookmark | null {
    if (typeof this.session.getBookmark === "function") {
      return this.session.getBookmark();
    }
    return null;
  }

  getSessionInfo() {
    return {
      sessionsApiEnabled: typeof this.rawDb.withSession === "function",
      initialConstraint: this.initialConstraint,
      latestBookmark: this.getBookmark(),
    };
  }

  private async ensureSchemaOnPrimary(): Promise<void> {
    if (this.schemaEnsured) return;
    await this.session.batch([
      this.session.prepare(
        `CREATE TABLE IF NOT EXISTS erp_documents (
          collection TEXT NOT NULL,
          id TEXT NOT NULL,
          data TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (collection, id)
        )`
      ),
      this.session.prepare(
        `CREATE INDEX IF NOT EXISTS idx_erp_documents_collection ON erp_documents (collection)`
      ),
      this.session.prepare(
        `CREATE INDEX IF NOT EXISTS idx_erp_documents_updated ON erp_documents (collection, updated_at DESC)`
      ),
    ]);
    this.schemaEnsured = true;
  }

  private async runWithAutoSchema<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isMissingTableError(err)) {
        await this.ensureSchemaOnPrimary();
        return await fn();
      }
      throw err;
    }
  }

  async getDoc(collection: string, id: string): Promise<any> {
    const cleanId = String(id);
    const key = `${collection}::${cleanId}`;
    if (this.docCache.has(key)) {
      return this.clone(this.docCache.get(key));
    }
    const flightKey = `doc:${key}`;
    const existing = this.inFlight.get(flightKey);
    if (existing) return this.clone(await existing);

    const promise = (async () => {
      const row = await this.runWithAutoSchema(() =>
        this.session
          .prepare(`SELECT data FROM erp_documents WHERE collection = ? AND id = ? LIMIT 1`)
          .bind(collection, cleanId)
          .first<{ data: string }>()
      );
      if (!row?.data) {
        this.docCache.set(key, null);
        return null;
      }
      try {
        const parsed = JSON.parse(row.data);
        this.docCache.set(key, this.clone(parsed));
        return parsed;
      } catch {
        return null;
      }
    })();

    this.inFlight.set(flightKey, promise);
    try {
      return this.clone(await promise);
    } finally {
      this.inFlight.delete(flightKey);
    }
  }

  async setDoc(collection: string, id: string, data: any): Promise<void> {
    const now = new Date().toISOString();
    const cleanId = String(id);
    const payload = { ...data, id: cleanId, updated_at: data?.updated_at || now };
    this.invalidate(collection, cleanId);
    await this.runWithAutoSchema(() =>
      this.session
        .prepare(
          `INSERT INTO erp_documents (collection, id, data, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(collection, id) DO UPDATE SET
             data = excluded.data,
             updated_at = excluded.updated_at`
        )
        .bind(collection, cleanId, JSON.stringify(payload), now)
        .run()
    );
    this.docCache.set(`${collection}::${cleanId}`, this.clone(payload));
  }

  async addDoc(collection: string, data: any): Promise<string> {
    const id = data?.id ? String(data.id) : makeDocId(collection.slice(0, 8));
    const now = new Date().toISOString();
    const payload = {
      ...data,
      id,
      created_at: data?.created_at || now,
      updated_at: now,
    };
    await this.setDoc(collection, id, payload);
    return id;
  }

  async updateDoc(collection: string, id: string, data: any): Promise<void> {
    const existing = (await this.getDoc(collection, id)) || {};
    const merged = {
      ...existing,
      ...data,
      id: String(id),
      updated_at: new Date().toISOString(),
    };
    await this.setDoc(collection, id, merged);
  }

  async deleteDoc(collection: string, id: string): Promise<void> {
    const cleanId = String(id);
    this.invalidate(collection, cleanId);
    await this.runWithAutoSchema(() =>
      this.session
        .prepare(`DELETE FROM erp_documents WHERE collection = ? AND id = ?`)
        .bind(collection, cleanId)
        .run()
    );
  }

  async getDocs(collection: string, _filters?: any[]): Promise<any[]> {
    if (this.listCache.has(collection)) {
      return this.clone(this.listCache.get(collection)!);
    }
    const flightKey = `list:${collection}`;
    const existing = this.inFlight.get(flightKey);
    if (existing) return this.clone(await existing);

    const promise = (async () => {
      const result = await this.runWithAutoSchema(() =>
        this.session
          .prepare(`SELECT data FROM erp_documents WHERE collection = ? ORDER BY updated_at DESC`)
          .bind(collection)
          .all<{ data: string }>()
      );
      const rows = result?.results || [];
      const docs: any[] = [];
      for (const row of rows) {
        if (!row?.data) continue;
        try {
          docs.push(JSON.parse(row.data));
        } catch {
          // Ignore malformed JSON row
        }
      }
      this.listCache.set(collection, this.clone(docs));
      return docs;
    })();

    this.inFlight.set(flightKey, promise);
    try {
      return this.clone(await promise);
    } finally {
      this.inFlight.delete(flightKey);
    }
  }

  async batchSetDocs(
    collection: string,
    docs: Array<{ id?: string; [key: string]: any }>
  ): Promise<number> {
    if (!Array.isArray(docs) || docs.length === 0) return 0;
    this.invalidate(collection);
    const now = new Date().toISOString();
    const statements: D1PreparedStatement[] = [];
    for (const item of docs) {
      const id = item?.id ? String(item.id) : makeDocId(collection.slice(0, 8));
      const payload = {
        ...item,
        id,
        created_at: item?.created_at || now,
        updated_at: now,
      };
      statements.push(
        this.session
          .prepare(
            `INSERT INTO erp_documents (collection, id, data, updated_at)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(collection, id) DO UPDATE SET
               data = excluded.data,
               updated_at = excluded.updated_at`
          )
          .bind(collection, id, JSON.stringify(payload), now)
      );
    }

    const chunkSize = 50;
    await this.runWithAutoSchema(async () => {
      for (let i = 0; i < statements.length; i += chunkSize) {
        await this.session.batch(statements.slice(i, i + chunkSize));
      }
    });
    this.invalidate(collection);
    return statements.length;
  }
}
