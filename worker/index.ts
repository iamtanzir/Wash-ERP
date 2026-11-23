import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { D1Database, Fetcher } from "@cloudflare/workers-types";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { CloudflareD1Adapter, sanitizeD1Bookmark } from "./d1Adapter.js";
import {
  ASSIGNABLE_ROLES,
  MODULE_ADMIN_CREATABLE_ROLES,
  areUnitsSubset,
  canAccessUnitScope,
  getRoleMeta,
  normalizeAllowedUnits,
  normalizeRole,
  type ErpUnitScope,
  type PrimaryErpModule,
} from "../src/lib/rbac.js";
import {
  getIndustrialErpState,
  createIndustrialErpRecord,
  updateIndustrialErpRecord,
  deleteIndustrialErpRecord,
  executeCrossUnitHandoff,
  decideWorkflowItem,
} from "../src/server/industrialErpEngine.js";
import {
  getDynamicRoutingState,
  saveDiagramBlueprint,
  resetDiagramBlueprint,
  upsertRouteCase,
  deleteRouteCase,
  resolveDynamicRoute,
} from "../src/server/dynamicRoutingEngine.js";
import type { DiagramPresetId } from "../src/erp-root/routingTypes.js";
import {
  collectModuleFilteredAccessBackup,
  buildAccessXmlPackage,
  buildAccessSqlScript,
  buildAccessExcelBuffer,
  buildAccessAccdbPowerShell,
  type AccessExportFormat,
} from "../src/server/accessBackupEngine.js";

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  JWT_SECRET?: string;
  DATABASE_MODE?: string;
  ERP_DEPLOYMENT_MODE?: string;
}

interface AuthedUser {
  id: string;
  username: string;
  role: ReturnType<typeof normalizeRole>;
  allowed_units: PrimaryErpModule[] | ["all"];
  status: string;
}

type AppVariables = {
  db: CloudflareD1Adapter;
  user: AuthedUser;
};

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

function getJwtSecretBytes(env: Env): Uint8Array {
  const key = env.JWT_SECRET || "erp-system-cloudflare-edge-dev-secret-change-me";
  return new TextEncoder().encode(key);
}

function isSuperAdminUser(user: any): boolean {
  if (!user) return false;
  const role = String(user.role || "").trim().toLowerCase();
  const username = String(user.username || "").trim().toLowerCase();
  return role === "super_admin" || username === "tanzirerp";
}

function sanitizeUserRecord(u: any) {
  if (!u) return null;
  const { password_hash: _pw, ...safe } = u;
  const effectiveRole = normalizeRole(safe.role, safe.username);
  return {
    ...safe,
    role: effectiveRole,
    allowed_units: normalizeAllowedUnits(safe.allowed_units, effectiveRole),
    status: safe.status || "active",
  };
}

// Attach Cloudflare D1 Sessions API adapter (Read Replication + Sequential Consistency)
// Follows: https://developers.cloudflare.com/d1/best-practices/read-replication/#use-sessions-api
const D1_BOOKMARK_COOKIE = "d1_bookmark";
const D1_BOOKMARK_HEADER = "x-d1-bookmark";

app.use("/api/*", async (c, next) => {
  if (!c.env.DB) {
    return c.json(
      {
        error: "Cloudflare D1 binding (DB) is not configured. Bind DB in wrangler.toml.",
      },
      503
    );
  }

  // 1. Read incoming bookmark from `x-d1-bookmark` header (preferred) or `d1_bookmark` cookie
  const headerBookmark = sanitizeD1Bookmark(c.req.header(D1_BOOKMARK_HEADER));
  const cookieBookmark = sanitizeD1Bookmark(getCookie(c, D1_BOOKMARK_COOKIE));
  const incomingBookmark = headerBookmark || cookieBookmark;

  // 2. Smart consistency constraint:
  //    - Auth setup/login & mutating routes without a bookmark start on `first-primary`
  //    - Standard reads start on `first-unconstrained` to hit the nearest global Read Replica
  const path = c.req.path;
  const method = c.req.method.toUpperCase();
  const isCriticalAuthOrMutation =
    method !== "GET" && method !== "HEAD" ||
    path.startsWith("/api/auth/setup") ||
    path.startsWith("/api/setup") ||
    path === "/api/login" ||
    path === "/api/auth/login";

  const constraintOrBookmark =
    incomingBookmark || (isCriticalAuthOrMutation ? "first-primary" : "first-unconstrained");

  const adapter = new CloudflareD1Adapter(c.env.DB, constraintOrBookmark);
  c.set("db", adapter);

  await next();

  // 3. Return the updated D1 session bookmark via both `x-d1-bookmark` header and HttpOnly cookie
  //    so subsequent browser & API requests remain sequentially consistent (read-your-writes).
  const latestBookmark = adapter.getBookmark();
  if (latestBookmark) {
    c.header(D1_BOOKMARK_HEADER, latestBookmark);
    c.header("Access-Control-Expose-Headers", D1_BOOKMARK_HEADER);
    try {
      c.res.headers.set(D1_BOOKMARK_HEADER, latestBookmark);
      c.res.headers.set("Access-Control-Expose-Headers", D1_BOOKMARK_HEADER);
    } catch {
      // Immutable response headers (e.g., proxied asset) — safely ignored
    }
    const isHttps = c.req.url.startsWith("https://");
    setCookie(c, D1_BOOKMARK_COOKIE, latestBookmark, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? "None" : "Lax",
      path: "/",
      maxAge: 60 * 60, // 1 hour sliding session bookmark
    });
  }
});

// Auth helper middleware
async function requireAuth(c: Context<{ Bindings: Env; Variables: AppVariables }>, next: () => Promise<void>) {
  let token = getCookie(c, "auth_token");
  if (!token) {
    const authHeader = c.req.header("Authorization") || "";
    const parts = authHeader.split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      token = parts[1];
    }
  }
  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(c.env));
    const db = c.get("db");
    const userId = String(payload.id || payload.username || "").trim().toLowerCase();
    const dbUser = userId ? await db.getDoc("users", userId).catch(() => null) : null;

    if (dbUser && dbUser.status && dbUser.status !== "active") {
      return c.json({ error: "Account deactivated" }, 403);
    }

    const effectiveRole = normalizeRole(
      dbUser?.role || (payload.role as string),
      dbUser?.username || (payload.username as string)
    );
    const effectiveUnits = normalizeAllowedUnits(
      dbUser?.allowed_units ?? payload.allowed_units,
      effectiveRole
    );

    c.set("user", {
      id: String(dbUser?.id || payload.id || userId),
      username: String(dbUser?.username || payload.username || userId),
      role: effectiveRole,
      allowed_units: effectiveUnits,
      status: String(dbUser?.status || "active"),
    });
    await next();
  } catch {
    return c.json({ error: "Invalid session" }, 401);
  }
}

function hasRoleCapability(user: AuthedUser, roles: string[]): boolean {
  if (isSuperAdminUser(user)) return true;
  const meta = getRoleMeta(user.role, user.username);
  return (
    roles.includes(user.role) ||
    (roles.includes("admin") && meta.isAdminLevel) ||
    (roles.includes("module_admin") && meta.canManageModuleUsers) ||
    (roles.includes("editor") && meta.canEdit) ||
    (roles.includes("reporter") && meta.canEditReports) ||
    (roles.includes("deleter") && meta.canDeleteRecords) ||
    (roles.includes("approver") && meta.canApprove)
  );
}

function setSessionCookie(c: Context<{ Bindings: Env; Variables: AppVariables }>, token: string) {
  const isHttps = c.req.url.startsWith("https://");
  setCookie(c, "auth_token", token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "None" : "Lax",
    path: "/",
    maxAge: 24 * 60 * 60,
  });
}

// ============================================================================
// HEALTH & TIME
// ============================================================================
app.get("/health", (c) => c.json({ status: "ok", runtime: "cloudflare-workers-d1" }));
app.get("/api/health", (c) => c.json({ status: "ok", runtime: "cloudflare-workers-d1" }));
app.get("/api/time", (c) => c.json({ time: Date.now() }));

// ============================================================================
// AUTH & FIRST-TIME SUPER USER SETUP
// ============================================================================
const handleSetupStatus = async (c: Context<{ Bindings: Env; Variables: AppVariables }>) => {
  const db = c.get("db");
  const users = await db.getDocs("users").catch(() => []);
  const needsSetup = !Array.isArray(users) || users.length === 0;
  const hasSuperUser = Array.isArray(users) && users.some((u: any) => isSuperAdminUser(u));
  return c.json({ needsSetup, hasSuperUser });
};
app.get("/api/auth/setup-status", handleSetupStatus);
app.get("/api/setup-status", handleSetupStatus);

const handleSetupSuperUser = async (c: Context<{ Bindings: Env; Variables: AppVariables }>) => {
  const db = c.get("db");
  const existingUsers = await db.getDocs("users").catch(() => []);
  if (Array.isArray(existingUsers) && existingUsers.length > 0) {
    return c.json(
      { error: "Super User setup is already completed and locked in D1. Please log in." },
      403
    );
  }

  const body = await c.req.json().catch(() => ({}));
  const rawUsername = String(body?.username || "").trim().toLowerCase();
  const password = String(body?.password || "");

  if (!rawUsername || !/^[a-z0-9._-]{3,32}$/.test(rawUsername)) {
    return c.json(
      { error: "Super User ID must be 3-32 characters (letters, numbers, dots, underscores, hyphens)." },
      400
    );
  }
  if (!password || password.length < 6) {
    return c.json({ error: "Password must be at least 6 characters long." }, 400);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const superUser = {
    id: rawUsername,
    username: rawUsername,
    password_hash: hashedPassword,
    role: "super_admin",
    allowed_units: ["all"],
    status: "active",
    created_at: now,
    updated_at: now,
  };
  await db.setDoc("users", rawUsername, superUser);

  const token = await new SignJWT({
    id: superUser.id,
    username: superUser.username,
    role: "super_admin",
    allowed_units: ["all"],
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getJwtSecretBytes(c.env));

  setSessionCookie(c, token);

  await db
    .addDoc("audit_logs", {
      action: "setup_super_user",
      userId: superUser.id,
      role: "super_admin",
      runtime: "cloudflare-d1",
    })
    .catch(() => {});

  return c.json(
    {
      success: true,
      token,
      user: {
        id: superUser.id,
        username: superUser.username,
        role: "super_admin",
        allowed_units: ["all"],
      },
    },
    201
  );
};
app.post("/api/auth/setup-super-user", handleSetupSuperUser);
app.post("/api/setup-super-user", handleSetupSuperUser);

const handleLogin = async (c: Context<{ Bindings: Env; Variables: AppVariables }>) => {
  const body = await c.req.json().catch(() => ({}));
  const username = String(body?.username || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!username || !password) {
    return c.json({ error: "Username and password required" }, 400);
  }

  const db = c.get("db");
  const userData = await db.getDoc("users", username).catch(() => null);
  if (!userData) return c.json({ error: "Invalid credentials" }, 401);
  if (userData.status !== "active") return c.json({ error: "Account deactivated" }, 403);

  const valid = await bcrypt.compare(password, userData.password_hash);
  if (!valid) return c.json({ error: "Invalid credentials" }, 401);

  const effectiveRole = normalizeRole(userData.role, userData.username);
  const allowedUnits = normalizeAllowedUnits(userData.allowed_units, effectiveRole);

  const token = await new SignJWT({
    id: userData.id,
    username: userData.username,
    role: effectiveRole,
    allowed_units: allowedUnits,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getJwtSecretBytes(c.env));

  setSessionCookie(c, token);
  await db.addDoc("audit_logs", { action: "login", userId: userData.id }).catch(() => {});

  return c.json({
    success: true,
    token,
    user: {
      id: userData.id,
      username: userData.username,
      role: effectiveRole,
      allowed_units: allowedUnits,
    },
  });
};
app.post("/api/login", handleLogin);
app.post("/api/auth/login", handleLogin);

const handleLogout = (c: Context<{ Bindings: Env; Variables: AppVariables }>) => {
  deleteCookie(c, "auth_token", { path: "/" });
  return c.json({ success: true });
};
app.post("/api/logout", handleLogout);
app.post("/api/auth/logout", handleLogout);

const handleMe = (c: Context<{ Bindings: Env; Variables: AppVariables }>) => {
  const user = c.get("user");
  return c.json({ user });
};
app.get("/api/me", requireAuth, handleMe);
app.get("/api/auth/me", requireAuth, handleMe);
app.get("/api/auth/user", requireAuth, handleMe);

// ============================================================================
// SYSTEM INFO (EDGE STATUS)
// ============================================================================
app.get("/api/system/check-online", requireAuth, (c) => {
  const sessionInfo = c.get("db").getSessionInfo();
  return c.json({
    online: true,
    mode: "cloudflare-workers-d1",
    edge: true,
    readReplicationSessionsApi: sessionInfo.sessionsApiEnabled,
    d1BookmarkConstraint: sessionInfo.initialConstraint,
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/system/host-info", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden: Super Admin only" }, 403);
  return c.json({
    hostname: "Cloudflare Edge Worker",
    platform: "cloudflare-workers",
    arch: "v8-isolate",
    nodeVersion: "Workers Runtime (nodejs_compat)",
    isRaspberryPi: false,
    localIps: [],
    port: 443,
    dbMode: "cloudflare-d1",
    localDbPath: "Cloudflare D1 (erp-system-d1)",
    dbFileExists: true,
    dbFileSize: 0,
    backupCount: 0,
    gdriveSyncPath: "",
  });
});

// ============================================================================
// USER & MODULE-ADMIN MANAGEMENT (STRICT RBAC ISOLATION)
// ============================================================================
app.get("/api/admin/users", requireAuth, async (c) => {
  const actor = c.get("user");
  if (!hasRoleCapability(actor, ["module_admin"])) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const db = c.get("db");
  const allUsers = (await db.getDocs("users").catch(() => []))
    .map(sanitizeUserRecord)
    .filter(Boolean);

  if (isSuperAdminUser(actor)) {
    return c.json(allUsers);
  }

  const scoped = allUsers.filter((u: any) => {
    if (isSuperAdminUser(u)) return false;
    return areUnitsSubset(u.allowed_units, actor.allowed_units);
  });
  return c.json(scoped);
});

app.post("/api/admin/users", requireAuth, async (c) => {
  const actor = c.get("user");
  if (!hasRoleCapability(actor, ["module_admin"])) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const body = await c.req.json().catch(() => ({}));
  const cleanUsername = String(body?.username || "").trim().toLowerCase();
  const password = String(body?.password || "");
  const requestedRole = normalizeRole(body?.role, cleanUsername);

  if (!cleanUsername || !/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return c.json({ error: "Invalid username format (3-32 chars)." }, 400);
  }
  if (!password || password.length < 6) {
    return c.json({ error: "Password must be at least 6 characters." }, 400);
  }

  const actorIsSuper = isSuperAdminUser(actor);
  if (!actorIsSuper) {
    if (!MODULE_ADMIN_CREATABLE_ROLES.includes(requestedRole)) {
      return c.json(
        { error: "Module Admin can only create Operator, Reporter, or Viewer accounts." },
        403
      );
    }
  } else if (!ASSIGNABLE_ROLES.includes(requestedRole) && requestedRole !== "super_admin") {
    return c.json({ error: "Unsupported role." }, 400);
  }

  const normalizedUnits = normalizeAllowedUnits(
    body?.allowed_units,
    requestedRole
  );
  if (!actorIsSuper && !areUnitsSubset(normalizedUnits, actor.allowed_units)) {
    return c.json(
      { error: "Module Admin can only assign users inside their own authorized module(s)." },
      403
    );
  }

  const db = c.get("db");
  const exists = await db.getDoc("users", cleanUsername).catch(() => null);
  if (exists) return c.json({ error: "Username already exists" }, 409);

  const hash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const record = {
    id: cleanUsername,
    username: cleanUsername,
    password_hash: hash,
    role: requestedRole,
    allowed_units: normalizedUnits,
    status: "active",
    created_by: actor.username,
    created_at: now,
    updated_at: now,
  };
  await db.setDoc("users", cleanUsername, record);
  return c.json({ success: true, user: sanitizeUserRecord(record) }, 201);
});

app.patch("/api/admin/users/:id", requireAuth, async (c) => {
  const actor = c.get("user");
  if (!hasRoleCapability(actor, ["module_admin"])) return c.json({ error: "Forbidden" }, 403);
  const targetId = c.req.param("id").trim().toLowerCase();
  const db = c.get("db");
  const existing = await db.getDoc("users", targetId).catch(() => null);
  if (!existing) return c.json({ error: "User not found" }, 404);

  const actorIsSuper = isSuperAdminUser(actor);
  if (!actorIsSuper) {
    if (isSuperAdminUser(existing)) return c.json({ error: "Cannot modify Super Admin" }, 403);
    const existingUnits = normalizeAllowedUnits(existing.allowed_units, normalizeRole(existing.role, existing.username));
    if (!areUnitsSubset(existingUnits, actor.allowed_units)) {
      return c.json({ error: "Forbidden: User belongs to another module" }, 403);
    }
  }

  const body = await c.req.json().catch(() => ({}));
  const updates: Record<string, any> = { updated_at: new Date().toISOString() };

  if (body.role) {
    const nextRole = normalizeRole(body.role, existing.username);
    if (!actorIsSuper && !MODULE_ADMIN_CREATABLE_ROLES.includes(nextRole)) {
      return c.json({ error: "Module Admin can only assign Operator, Reporter, or Viewer roles." }, 403);
    }
    updates.role = nextRole;
  }
  if (body.allowed_units) {
    const effectiveNextRole = updates.role || normalizeRole(existing.role, existing.username);
    const nextUnits = normalizeAllowedUnits(body.allowed_units, effectiveNextRole);
    if (!actorIsSuper && !areUnitsSubset(nextUnits, actor.allowed_units)) {
      return c.json({ error: "Cannot assign modules outside your own scope." }, 403);
    }
    updates.allowed_units = nextUnits;
  }
  if (body.status === "active" || body.status === "inactive") {
    updates.status = body.status;
  }
  if (typeof body.password === "string" && body.password.trim().length >= 6) {
    updates.password_hash = await bcrypt.hash(body.password.trim(), 10);
  }

  await db.updateDoc("users", targetId, updates);
  const updated = await db.getDoc("users", targetId);
  return c.json({ success: true, user: sanitizeUserRecord(updated) });
});

app.delete("/api/admin/users/:id", requireAuth, async (c) => {
  const actor = c.get("user");
  if (!hasRoleCapability(actor, ["module_admin"])) return c.json({ error: "Forbidden" }, 403);
  const targetId = c.req.param("id").trim().toLowerCase();
  if (targetId === actor.username.toLowerCase()) {
    return c.json({ error: "Cannot delete your own active account." }, 400);
  }
  const db = c.get("db");
  const existing = await db.getDoc("users", targetId).catch(() => null);
  if (!existing) return c.json({ error: "User not found" }, 404);
  if (isSuperAdminUser(existing)) return c.json({ error: "Cannot delete Super Admin." }, 403);

  if (!isSuperAdminUser(actor)) {
    const existingUnits = normalizeAllowedUnits(existing.allowed_units, normalizeRole(existing.role, existing.username));
    if (!areUnitsSubset(existingUnits, actor.allowed_units)) {
      return c.json({ error: "Forbidden: User belongs to another module" }, 403);
    }
  }

  await db.deleteDoc("users", targetId);
  return c.json({ success: true });
});

// ============================================================================
// INDUSTRIAL ERP SUITE (/api/erp-suite/*)
// ============================================================================
app.get("/api/erp-suite/state", requireAuth, async (c) => {
  const user = c.get("user");
  const db = c.get("db");
  const state = await getIndustrialErpState(db);
  if (isSuperAdminUser(user)) return c.json(state);

  const canSee = (u: string) => canAccessUnitScope(user.role, user.allowed_units, u as ErpUnitScope);
  const filteredRecords = state.records.filter((r: any) => canSee(r.unit));
  const filteredWorkflows = state.workflows.filter(
    (w: any) =>
      canSee("shared") ||
      canSee(String(w.sourceUnit || "").toLowerCase()) ||
      canSee(String(w.targetUnit || "").toLowerCase())
  );
  const filteredAuditLogs = state.auditLogs.filter((a: any) => {
    const pathLower = String(a.modulePath || "").toLowerCase();
    return (["core", "textile", "garments", "print-emb", "wash", "logistics"] as ErpUnitScope[]).some(
      (u) => pathLower.includes(u) && canSee(u)
    );
  });
  const unitCounts: Record<string, number> = {};
  for (const r of filteredRecords) {
    unitCounts[r.unit] = (unitCounts[r.unit] || 0) + 1;
  }

  return c.json({
    ...state,
    records: filteredRecords,
    workflows: filteredWorkflows,
    auditLogs: filteredAuditLogs,
    unitCounts,
  });
});

app.post("/api/erp-suite/records", requireAuth, async (c) => {
  const user = c.get("user");
  if (!hasRoleCapability(user, ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  if (body?.unit && !canAccessUnitScope(user.role, user.allowed_units, body.unit)) {
    return c.json({ error: "Forbidden: Module access restricted" }, 403);
  }
  const record = await createIndustrialErpRecord(c.get("db"), body, user.username);
  return c.json(record, 201);
});

app.patch("/api/erp-suite/records/:id", requireAuth, async (c) => {
  const user = c.get("user");
  if (!hasRoleCapability(user, ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const id = c.req.param("id");
  const existing = await c.get("db").getDoc("erp_suite_records", id).catch(() => null);
  if (existing?.unit && !canAccessUnitScope(user.role, user.allowed_units, existing.unit)) {
    return c.json({ error: "Forbidden: Module access restricted" }, 403);
  }
  const body = await c.req.json().catch(() => ({}));
  const updated = await updateIndustrialErpRecord(c.get("db"), id, body, user.username);
  return c.json(updated);
});

app.delete("/api/erp-suite/records/:id", requireAuth, async (c) => {
  const user = c.get("user");
  if (!hasRoleCapability(user, ["deleter"])) return c.json({ error: "Forbidden" }, 403);
  const id = c.req.param("id");
  const existing = await c.get("db").getDoc("erp_suite_records", id).catch(() => null);
  if (existing?.unit && !canAccessUnitScope(user.role, user.allowed_units, existing.unit)) {
    return c.json({ error: "Forbidden: Module access restricted" }, 403);
  }
  await deleteIndustrialErpRecord(c.get("db"), id, user.username);
  return c.json({ success: true });
});

app.post("/api/erp-suite/handoff", requireAuth, async (c) => {
  const user = c.get("user");
  if (!hasRoleCapability(user, ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const { sourceRecordId, handoffType } = body || {};
  if (!sourceRecordId || !handoffType) {
    return c.json({ error: "sourceRecordId and handoffType are required" }, 400);
  }
  const sourceRecord = await c.get("db").getDoc("erp_suite_records", String(sourceRecordId)).catch(() => null);
  if (!sourceRecord) return c.json({ error: "Source record not found" }, 404);
  if (sourceRecord.unit && !canAccessUnitScope(user.role, user.allowed_units, sourceRecord.unit)) {
    return c.json({ error: "Forbidden: Module access restricted" }, 403);
  }
  const result = await executeCrossUnitHandoff(c.get("db"), String(sourceRecordId), handoffType, user.username);
  return c.json(result, 201);
});

app.post("/api/erp-suite/workflow/:id/decide", requireAuth, async (c) => {
  const user = c.get("user");
  if (!hasRoleCapability(user, ["approver"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const result = await decideWorkflowItem(
    c.get("db"),
    c.req.param("id"),
    body?.decision === "Rejected" ? "Rejected" : "Approved",
    user.username
  );
  return c.json(result);
});

// ============================================================================
// DYNAMIC ROUTING ENGINE (SUPER ADMIN ONLY)
// ============================================================================
app.get("/api/routing-engine/state", requireAuth, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Super Admin only" }, 403);
  return c.json(await getDynamicRoutingState(c.get("db")));
});

app.put("/api/routing-engine/diagram/:diagramId", requireAuth, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Super Admin only" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const saved = await saveDiagramBlueprint(
    c.get("db"),
    c.req.param("diagramId") as DiagramPresetId,
    body,
    c.get("user").username
  );
  return c.json(saved);
});

app.post("/api/routing-engine/reset/:diagramId", requireAuth, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Super Admin only" }, 403);
  const reset = await resetDiagramBlueprint(
    c.get("db"),
    c.req.param("diagramId") as DiagramPresetId,
    c.get("user").username
  );
  return c.json(reset);
});

app.post("/api/routing-engine/cases", requireAuth, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Super Admin only" }, 403);
  const body = await c.req.json().catch(() => ({}));
  return c.json(await upsertRouteCase(c.get("db"), body), 201);
});

app.delete("/api/routing-engine/cases/:id", requireAuth, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Super Admin only" }, 403);
  await deleteRouteCase(c.get("db"), c.req.param("id"));
  return c.json({ success: true });
});

app.post("/api/routing-engine/resolve", requireAuth, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Super Admin only" }, 403);
  const state = await getDynamicRoutingState(c.get("db"));
  const body = await c.req.json().catch(() => ({}));
  const result = resolveDynamicRoute(state.routeCases, {
    sequenceMode: body?.sequenceMode === "post_wash" ? "post_wash" : "pre_wash",
    printType: body?.printType || "none",
    embType: body?.embType || "none",
    washType: body?.washType || "none",
    jobWorkMode: body?.jobWorkMode === "outsource" ? "outsource" : "inhouse",
    poRef: body?.poRef ? String(body.poRef).trim() : undefined,
  });
  return c.json(result);
});

// ============================================================================
// MICROSOFT ACCESS MODULE-FILTERED BACKUP ENGINE
// ============================================================================
app.post("/api/backup/access/preview", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { preview } = await collectModuleFilteredAccessBackup(c.get("db"), c.get("user"), {
    modules: Array.isArray(body?.modules) ? body.modules : undefined,
    tableNames: Array.isArray(body?.tableNames) ? body.tableNames : undefined,
    search: typeof body?.search === "string" ? body.search : "",
    status: typeof body?.status === "string" ? body.status : "ALL",
    dateFrom: typeof body?.dateFrom === "string" ? body.dateFrom : "",
    dateTo: typeof body?.dateTo === "string" ? body.dateTo : "",
    includeEmptyTables: body?.includeEmptyTables !== false,
  });
  return c.json(preview);
});

app.post("/api/backup/access/download", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const validFormats: AccessExportFormat[] = ["xml", "xlsx", "sql", "accdb-ps1"];
  const exportFormat: AccessExportFormat = validFormats.includes(body?.format) ? body.format : "xml";

  const { tables, preview } = await collectModuleFilteredAccessBackup(c.get("db"), c.get("user"), {
    modules: Array.isArray(body?.modules) ? body.modules : undefined,
    tableNames: Array.isArray(body?.tableNames) ? body.tableNames : undefined,
    search: typeof body?.search === "string" ? body.search : "",
    status: typeof body?.status === "string" ? body.status : "ALL",
    dateFrom: typeof body?.dateFrom === "string" ? body.dateFrom : "",
    dateTo: typeof body?.dateTo === "string" ? body.dateTo : "",
    includeEmptyTables: body?.includeEmptyTables !== false,
  });

  const scopeLabel =
    preview.selectedModules.length === preview.authorizedModules.length &&
    preview.selectedModules.length > 1
      ? "ALL_MODULES"
      : preview.selectedModules.map((m) => m.replace(/[^a-z0-9]/gi, "")).join("_").toUpperCase();
  const stamp = `${scopeLabel}_${new Date().toISOString().slice(0, 10)}`;

  if (exportFormat === "xml") {
    const xml = buildAccessXmlPackage(tables, preview);
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="ERP_SYSTEM_MSAccess_${stamp}.xml"`,
      },
    });
  }

  if (exportFormat === "sql") {
    const sql = buildAccessSqlScript(tables, preview);
    return new Response(sql, {
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="ERP_SYSTEM_MSAccess_${stamp}.sql"`,
      },
    });
  }

  if (exportFormat === "accdb-ps1") {
    const ps1 = buildAccessAccdbPowerShell(tables, preview, stamp);
    return new Response(ps1, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="Build_ERP_SYSTEM_${stamp}.ps1"`,
      },
    });
  }

  const xlsxBuf = buildAccessExcelBuffer(tables, preview);
  return new Response(new Uint8Array(xlsxBuf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="ERP_SYSTEM_MSAccess_${stamp}.xlsx"`,
    },
  });
});

app.get("/api/backup/export", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Full cross-module JSON export is restricted to Super Admin." }, 403);
  }
  const db = c.get("db");
  const [orders, logs, buyers, usersRaw, audit] = await Promise.all([
    db.getDocs("erp_orders").catch(() => []),
    db.getDocs("daily_logs").catch(() => []),
    db.getDocs("buyer_data_bank").catch(() => []),
    db.getDocs("users").catch(() => []),
    db.getDocs("audit_logs").catch(() => []),
  ]);
  const users = usersRaw.map(sanitizeUserRecord).filter(Boolean);
  const payload = {
    app: "ERP SYSTEM",
    runtime: "cloudflare-workers-d1",
    exported_at: new Date().toISOString(),
    exported_by: user.username,
    data: { erp_orders: orders, daily_logs: logs, buyer_data_bank: buyers, users, audit_logs: audit },
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="erp_system_d1_backup_${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});

// ============================================================================
// CORE ORDERS, WASH REJECTIONS & GENERIC D1 COLLECTION CRUD (/api/db/:collection)
// ============================================================================
const PROTECTED_COLLECTIONS = new Set(["users"]);

app.get("/api/orders", requireAuth, async (c) => {
  return c.json(await c.get("db").getDocs("erp_orders"));
});

app.get("/api/wash-rejections", requireAuth, async (c) => {
  const db = c.get("db");
  const [entries, configDocs] = await Promise.all([
    db.getDocs("wash_rejections").catch(() => []),
    db.getDocs("wash_rejection_config").catch(() => []),
  ]);
  return c.json({ entries, config: configDocs[0] || null });
});

app.post("/api/wash-rejections", requireAuth, async (c) => {
  if (!hasRoleCapability(c.get("user"), ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const id = await c.get("db").addDoc("wash_rejections", {
    ...body,
    updatedBy: c.get("user").username,
  });
  return c.json({ success: true, id }, 201);
});

app.delete("/api/wash-rejections/:id", requireAuth, async (c) => {
  if (!hasRoleCapability(c.get("user"), ["editor"])) return c.json({ error: "Forbidden" }, 403);
  await c.get("db").deleteDoc("wash_rejections", c.req.param("id"));
  return c.json({ success: true });
});

app.get("/api/db/:collection", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) {
    return c.json({ error: "Direct collection access denied. Use /api/admin/users." }, 403);
  }
  return c.json(await c.get("db").getDocs(collection));
});

app.get("/api/db/:collection/:id", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  const doc = await c.get("db").getDoc(collection, c.req.param("id"));
  if (!doc) return c.json({ error: "Not found" }, 404);
  return c.json(doc);
});

app.post("/api/db/:collection", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  if (!hasRoleCapability(c.get("user"), ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const id = await c.get("db").addDoc(collection, body);
  return c.json({ id, ...body }, 201);
});

app.patch("/api/db/:collection/:id", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  if (!hasRoleCapability(c.get("user"), ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  await c.get("db").updateDoc(collection, c.req.param("id"), body);
  return c.json({ success: true });
});

app.delete("/api/db/:collection/:id", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  if (!hasRoleCapability(c.get("user"), ["admin", "deleter"])) return c.json({ error: "Forbidden" }, 403);
  await c.get("db").deleteDoc(collection, c.req.param("id"));
  return c.json({ success: true });
});

app.post("/api/db/batch/:collection", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  if (!hasRoleCapability(c.get("user"), ["editor"])) return c.json({ error: "Forbidden" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const items = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
  const count = await c.get("db").batchSetDocs(collection, items);
  return c.json({ success: true, count });
});

// ============================================================================
// SPA STATIC ASSETS FALLBACK (Cloudflare Workers Assets Binding)
// ============================================================================
app.all("*", async (c) => {
  if (c.env.ASSETS) {
    const assetRes = await c.env.ASSETS.fetch(c.req.raw as unknown as Parameters<Fetcher["fetch"]>[0]);
    return assetRes as unknown as Response;
  }
  return c.json({ error: "Route not found" }, 404);
});

export default app;
