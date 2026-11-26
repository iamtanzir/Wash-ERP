import "../src/server/xlsxRuntimePolyfill.js";
import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { D1Database, Fetcher } from "@cloudflare/workers-types";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { CloudflareD1Adapter, sanitizeD1Bookmark } from "./d1Adapter.js";
import {
  checkModuleAccess,
  checkModuleAccessAny,
  checkCollectionAccess,
  type ModuleAccessType,
} from "../src/server/moduleAccessControl.js";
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
  createTransferLogEntry,
  receiveTransferLogEntry,
  computeTransferLogSummary,
  buildGlobalOrderTracker,
  type TransferLogRecord,
} from "../src/server/transferLogService.js";
import {
  collectModuleFilteredAccessBackup,
  buildAccessXmlPackage,
  buildAccessSqlScript,
  buildAccessExcelBuffer,
  buildAccessAccdbPowerShell,
  type AccessExportFormat,
} from "../src/server/accessBackupEngine.js";
import { chatWithErpAi } from "../src/server/aiPlanner.js";
import { DEFAULT_SUPPORT_KNOWLEDGE } from "../src/server/excelSkillEngine.js";
import {
  resolveAiUserScope,
  detectCrossModuleViolation,
  loadScopedErpDataForUser,
  sanitizeBrowserCacheContext,
  getModuleExcelTemplatesForUser,
  generateModuleScopedExcelWorkbook,
  recordAiAccessAudit,
} from "../src/server/aiModuleAccessSkill.js";
import {
  ensureMerchandisingOrdersSeeded,
  createMerchandisingOrder,
  updateMerchandisingOrderStage,
  updateMerchandisingOrderRouting,
  closeMerchandisingOrder,
  sanitizeMerchandisingOrderForRole,
  type MasterStageKey,
} from "../src/server/merchandisingOrderEngine.js";
import {
  ERP_MODULE_LINK_TARGETS,
  getUnitMicroFlowBlueprints,
  saveUnitMicroFlowBlueprint,
  resetUnitMicroFlowBlueprint,
  hydrateOrderWithMicroFlows,
  updateOrderMicroStep,
  sanitizeTraceabilityAlertsForRole,
} from "../src/server/unitMicroFlowEngine.js";
import {
  getOrderRdbState,
  issueRdbTransferLot,
  acknowledgeSubcontractLot,
  receiveRdbTransferLot,
  recordRdbLotQc,
  updateRdbJobFlags,
  type RdbTransferJob,
} from "../src/server/rdbTransferEngine.js";
import {
  generateProactivePlan,
  simulatePlanningScenario,
} from "../src/server/aiPlanner.js";
import {
  ensureOpenRemoteSeeded,
  simulateTelemetryPulse,
  writeAssetAttribute,
  createOpenRemoteAsset,
  syncExternalOpenRemoteManager,
} from "../src/server/openRemoteIot.js";
import {
  buildReportRegisterData,
  createSewingLineLog,
  deleteSewingLineLog,
} from "../src/server/reportRegisterEngine.js";
import {
  listRowZeroDatasetsForUser,
  loadRowZeroDatasetForUser,
} from "../src/server/rowZeroDatasetService.js";
import {
  readRowZeroApiEnv,
  INDUSTRIAL_DATASET_PRESETS,
  fetchExternalRowZeroDataset,
  commitRowZeroDatasetToErp,
} from "../src/server/rowZeroApiService.js";
import {
  SIA_FREE_TIER_QUOTA_BYTES,
  readSiaEnvConfig,
  normalizeCompanySlug,
  isValidCompanySlug,
  isValidSnapshotId,
  collectErpDatabaseForSia,
  restoreErpDatabaseFromSia,
  encryptCompanyDbSnapshot,
  decryptCompanyDbSnapshot,
  uploadObjectToSiaS3,
  downloadObjectFromSiaS3,
  deleteObjectFromSiaS3,
  testSiaS3Connection,
  listObjectsInSiaS3,
  buildSiaFreeSetupTemplates,
  type SiaCompanyVault,
  type SiaSnapshotRecord,
  type EncryptedSiaEnvelope,
} from "../src/server/siaStorageService.js";

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  JWT_SECRET?: string;
  DATABASE_MODE?: string;
  ERP_DEPLOYMENT_MODE?: string;
  SIA_S3_ENDPOINT?: string;
  SIA_S3_BUCKET?: string;
  SIA_S3_REGION?: string;
  SIA_S3_ACCESS_KEY?: string;
  SIA_S3_SECRET_KEY?: string;
  SIA_ENCRYPTION_PASSPHRASE?: string;
  ROWZERO_API_BASE_URL?: string;
  ROWZERO_API_KEY?: string;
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

async function enforceWorkerModuleAccess(
  c: Context<{ Bindings: Env; Variables: AppVariables }>,
  moduleSpec: string | string[],
  accessType: ModuleAccessType = "read"
): Promise<Response | null> {
  const user = c.get("user");
  const userId = String(user?.id || user?.username || "").trim();
  const db = c.get("db");
  const decision = Array.isArray(moduleSpec)
    ? await checkModuleAccessAny(userId, moduleSpec, { accessType, db, userHint: user })
    : await checkModuleAccess(userId, moduleSpec, { accessType, db, userHint: user });

  if (!decision.allowed) {
    return c.json(
      {
        error: decision.reason,
        code: "MODULE_ACCESS_DENIED",
        requestedModule: moduleSpec,
        accessType,
        authorizedModules: decision.allowedModules,
      },
      decision.statusCode
    );
  }
  return null;
}

async function enforceWorkerCollectionAccess(
  c: Context<{ Bindings: Env; Variables: AppVariables }>,
  collection: string,
  accessType: ModuleAccessType = "read"
): Promise<Response | null> {
  const user = c.get("user");
  const userId = String(user?.id || user?.username || "").trim();
  const decision = await checkCollectionAccess(userId, collection, {
    accessType,
    db: c.get("db"),
    userHint: user,
  });
  if (!decision.allowed) {
    return c.json(
      {
        error: decision.reason,
        code: "MODULE_ACCESS_DENIED",
        collection,
        accessType,
        authorizedModules: decision.allowedModules,
      },
      decision.statusCode
    );
  }
  return null;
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
  const userId = String(user.id || user.username);
  const db = c.get("db");
  const requestedUnit = String(c.req.query("unit") || "").trim().toLowerCase();
  if (requestedUnit && requestedUnit !== "all") {
    const denied = await enforceWorkerModuleAccess(c, requestedUnit, "read");
    if (denied) return denied;
  }

  const state = await getIndustrialErpState(db);
  if (isSuperAdminUser(user)) return c.json(state);

  const cache = new Map<string, boolean>();
  const canRead = async (u: string) => {
    const key = String(u || "core").toLowerCase();
    if (cache.has(key)) return cache.get(key)!;
    const dec = await checkModuleAccess(userId, key, { accessType: "read", db, userHint: user });
    cache.set(key, dec.allowed);
    return dec.allowed;
  };

  const filteredRecords: any[] = [];
  for (const r of state.records || []) {
    if (await canRead(r.unit)) filteredRecords.push(r);
  }
  const hasShared = await canRead("shared");
  const filteredWorkflows: any[] = [];
  for (const w of state.workflows || []) {
    if (
      hasShared ||
      (w.sourceUnit && (await canRead(w.sourceUnit))) ||
      (w.targetUnit && (await canRead(w.targetUnit)))
    ) {
      filteredWorkflows.push(w);
    }
  }
  const filteredAuditLogs: any[] = [];
  for (const a of state.auditLogs || []) {
    if (hasShared) {
      filteredAuditLogs.push(a);
      continue;
    }
    const pathLower = String(a.modulePath || "").toLowerCase();
    for (const u of ["core", "textile", "garments", "print-emb", "wash", "logistics"]) {
      if (pathLower.includes(u) && (await canRead(u))) {
        filteredAuditLogs.push(a);
        break;
      }
    }
  }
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
  const body = await c.req.json().catch(() => ({}));
  const targetUnit = String(body?.unit || "core").toLowerCase();
  const denied = await enforceWorkerModuleAccess(c, targetUnit, "write");
  if (denied) return denied;
  const record = await createIndustrialErpRecord(c.get("db"), body, user.username);
  return c.json(record, 201);
});

app.patch("/api/erp-suite/records/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const existing = await c.get("db").getDoc("erp_suite_records", id).catch(() => null);
  if (!existing) return c.json({ error: "Record not found" }, 404);
  const existingUnit = String(existing.unit || "core").toLowerCase();
  const deniedExisting = await enforceWorkerModuleAccess(c, existingUnit, "write");
  if (deniedExisting) return deniedExisting;
  const body = await c.req.json().catch(() => ({}));
  if (body?.unit && String(body.unit).toLowerCase() !== existingUnit) {
    const deniedTarget = await enforceWorkerModuleAccess(c, String(body.unit).toLowerCase(), "write");
    if (deniedTarget) return deniedTarget;
  }
  const updated = await updateIndustrialErpRecord(c.get("db"), id, body, user.username);
  return c.json(updated);
});

app.delete("/api/erp-suite/records/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const existing = await c.get("db").getDoc("erp_suite_records", id).catch(() => null);
  if (!existing) return c.json({ error: "Record not found" }, 404);
  const denied = await enforceWorkerModuleAccess(c, String(existing.unit || "core").toLowerCase(), "delete");
  if (denied) return denied;
  await deleteIndustrialErpRecord(c.get("db"), id, user.username);
  return c.json({ success: true });
});

app.post("/api/erp-suite/handoff", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => ({}));
  const { sourceRecordId, handoffType } = body || {};
  if (!sourceRecordId || !handoffType) {
    return c.json({ error: "sourceRecordId and handoffType are required" }, 400);
  }
  const sourceRecord = await c.get("db").getDoc("erp_suite_records", String(sourceRecordId)).catch(() => null);
  if (!sourceRecord) return c.json({ error: "Source record not found" }, 404);
  const denied = await enforceWorkerModuleAccess(c, String(sourceRecord.unit || "core").toLowerCase(), "write");
  if (denied) return denied;
  const result = await executeCrossUnitHandoff(c.get("db"), String(sourceRecordId), handoffType, user.username);
  return c.json(result, 201);
});

app.post("/api/erp-suite/workflow/:id/decide", requireAuth, async (c) => {
  const user = c.get("user");
  const wf = await c.get("db").getDoc("erp_suite_workflows", c.req.param("id")).catch(() => null);
  if (!wf) return c.json({ error: "Workflow item not found" }, 404);
  const candidateUnits = [
    "shared",
    String(wf.sourceUnit || "").toLowerCase(),
    String(wf.targetUnit || "").toLowerCase(),
  ].filter(Boolean);
  const denied = await enforceWorkerModuleAccess(c, candidateUnits, "approve");
  if (denied) return denied;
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

// ============================================================================
// MODULE-SCOPED AI AUTO-EXCEL SKILL & AI CHAT (STRICT USER-ID ACCESS ISOLATION)
// ============================================================================
app.get("/api/ai/excel-skill/scope", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  return c.json({
    userScope,
    templates: getModuleExcelTemplatesForUser(userScope),
    isolationMode: "strict-user-id-module-rbac",
  });
});

app.post("/api/ai/excel-skill/generate", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const result = await generateModuleScopedExcelWorkbook(c.get("db"), c.get("user"), {
    prompt: typeof body?.prompt === "string" ? body.prompt : "",
    modules: Array.isArray(body?.modules) ? body.modules : undefined,
    status: typeof body?.status === "string" ? body.status : "ALL",
    search: typeof body?.search === "string" ? body.search : "",
  });

  if (!result.allowed && "violation" in result) {
    return c.json(
      {
        accessDenied: true,
        error: result.violation.refusalMessage || "Cross-module access denied.",
        deniedModules: result.violation.deniedModules,
        deniedModuleLabels: result.violation.deniedModuleLabels,
        authorizedModules: result.userScope.authorizedModules,
        authorizedModuleLabels: result.userScope.authorizedModuleLabels,
        userId: result.userScope.username,
      },
      403
    );
  }
  if (!("workbookBuffer" in result)) {
    return c.json({ accessDenied: true, error: "Cross-module access denied." }, 403);
  }

  return c.json({
    accessDenied: false,
    generatedAt: result.generatedAt,
    fileName: result.fileName,
    userScope: result.userScope,
    selectedModules: result.selectedModules,
    totalRows: result.totalRows,
    sheetCount: result.tables.length,
    sheets: result.tables.map((t) => ({
      sheetName: t.sheetName,
      module: t.module,
      moduleLabel: t.moduleLabel,
      title: t.title,
      rowCount: t.rowCount,
      columns: t.columns,
      sampleRows: t.rows.slice(0, 15),
      summaryRow: t.summaryRow,
    })),
    previewSheet: result.previewSheet,
  });
});

app.post("/api/ai/excel-skill/download", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const result = await generateModuleScopedExcelWorkbook(c.get("db"), c.get("user"), {
    prompt: typeof body?.prompt === "string" ? body.prompt : "",
    modules: Array.isArray(body?.modules) ? body.modules : undefined,
    status: typeof body?.status === "string" ? body.status : "ALL",
    search: typeof body?.search === "string" ? body.search : "",
  });

  if (!result.allowed && "violation" in result) {
    return c.json(
      {
        accessDenied: true,
        error: result.violation.refusalMessage || "Cross-module Excel download denied.",
        deniedModules: result.violation.deniedModules,
        authorizedModules: result.userScope.authorizedModules,
      },
      403
    );
  }
  if (!("workbookBuffer" in result)) {
    return c.json({ accessDenied: true, error: "Cross-module Excel download denied." }, 403);
  }

  return new Response(new Uint8Array(result.workbookBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${result.fileName}"`,
      "X-ERP-User-Scope": result.selectedModules.join(","),
    },
  });
});

app.post("/api/ai/chat", requireAuth, async (c) => {
  const db = c.get("db");
  const body = await c.req.json().catch(() => ({}));
  const messages = body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return c.json({ error: "Messages array is required" }, 400);
  }

  const userScope = resolveAiUserScope(c.get("user"));
  const lastUserText = [...messages].reverse().find((m: any) => m?.role === "user")?.content || "";

  const violation = detectCrossModuleViolation(lastUserText, userScope);
  if (violation.blocked) {
    await recordAiAccessAudit(db, userScope, "AI_CHAT_CROSS_MODULE_BLOCKED", {
      query: String(lastUserText).slice(0, 180),
      deniedModules: violation.deniedModules,
      authorizedModules: userScope.authorizedModules,
    });
    return c.json({
      reply: violation.refusalMessage,
      engineUsed: "RBAC Module Isolation Guard",
      model: "access-guard",
      matchedOrdersCount: 0,
      latencyMs: 2,
      appliedRulesCount: 0,
      intentDomain: "access_denied",
      fiveYearHitsCount: 0,
      authorizedModules: userScope.authorizedModules,
      accessDenied: true,
    });
  }

  const scopedData = await loadScopedErpDataForUser(db, userScope);
  const safeBrowserCache = sanitizeBrowserCacheContext(body?.browserCacheContext, userScope);
  const knowledgeRules = [...DEFAULT_SUPPORT_KNOWLEDGE, ...scopedData.customKnowledge];

  const result = await chatWithErpAi({
    messages,
    orders: scopedData.orders,
    logs: scopedData.logs,
    archivedOrders: scopedData.archivedOrders,
    mcPlans: scopedData.mcPlans,
    iotAssets: scopedData.iotAssets,
    iotEvents: scopedData.iotEvents,
    shiftReports: scopedData.shiftReports,
    washRejections: scopedData.washRejections,
    suiteRecords: scopedData.suiteRecords,
    suiteWorkflows: scopedData.suiteWorkflows,
    cplFabricOrders: scopedData.cplFabricOrders,
    knowledgeRules,
    fiveYearMemories: scopedData.fiveYearMemories,
    browserCacheContext: safeBrowserCache,
    provider: body?.provider,
    canViewFinancials: userScope.canViewFinancials,
    userScope,
  });

  return c.json(result);
});

app.get("/api/support/cache-snapshot", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  const cutoffYear = new Date(Date.now() + 6 * 3600 * 1000).getUTCFullYear() - 5;
  const minDateIso = `${cutoffYear}-01-01`;
  const scopedData = await loadScopedErpDataForUser(c.get("db"), userScope);
  return c.json({
    syncedAt: new Date().toISOString(),
    retentionWindowStart: minDateIso,
    maxBrowserCacheMb: 100,
    userId: userScope.userId,
    username: userScope.username,
    authorizedModules: userScope.authorizedModules,
    orders: scopedData.orders,
    logs: scopedData.logs.filter((l: any) => !l.log_date || String(l.log_date) >= minDateIso),
    archivedOrders: scopedData.archivedOrders,
    shiftReports: scopedData.shiftReports.filter((s: any) => !s.date || String(s.date) >= minDateIso),
    washRejections: scopedData.washRejections,
    suiteRecords: scopedData.suiteRecords,
    cplFabricOrders: scopedData.cplFabricOrders,
    skills: scopedData.customKnowledge,
    memories: scopedData.fiveYearMemories.filter((m: any) => !m.date || String(m.date) >= minDateIso),
  });
});

app.get("/api/support/skills", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  const scopedData = await loadScopedErpDataForUser(c.get("db"), userScope);
  return c.json({
    userScope,
    excelTemplates: getModuleExcelTemplatesForUser(userScope),
    builtInRules: DEFAULT_SUPPORT_KNOWLEDGE,
    learnedRules: scopedData.customKnowledge,
    stats: { upvotes: 0, downvotes: 0, learnedCount: scopedData.customKnowledge.length },
  });
});

app.get("/api/support/memory-5yr", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  const cutoffYear = new Date(Date.now() + 6 * 3600 * 1000).getUTCFullYear() - 5;
  const minDateIso = `${cutoffYear}-01-01`;
  const scopedData = await loadScopedErpDataForUser(c.get("db"), userScope);
  const filtered = scopedData.fiveYearMemories.filter((m: any) => !m.date || String(m.date) >= minDateIso);
  return c.json({
    count: filtered.length,
    retentionStart: minDateIso,
    authorizedModules: userScope.authorizedModules,
    memories: filtered.slice(0, 100),
  });
});

app.get("/api/support/history", requireAuth, async (c) => {
  const key = String(c.get("user")?.username || "default").toLowerCase();
  const doc = await c.get("db").getDoc("support_history", `thread_${key}`).catch(() => null);
  return c.json({ messages: Array.isArray(doc?.messages) ? doc.messages : [] });
});

app.post("/api/support/history", requireAuth, async (c) => {
  const key = String(c.get("user")?.username || "default").toLowerCase();
  const body = await c.req.json().catch(() => ({}));
  const messages = Array.isArray(body?.messages) ? body.messages.slice(-60) : [];
  await c.get("db").setDoc("support_history", `thread_${key}`, {
    id: `thread_${key}`,
    username: key,
    messages,
    updatedAt: new Date().toISOString(),
  });
  return c.json({ success: true, count: messages.length });
});

app.delete("/api/support/history", requireAuth, async (c) => {
  const key = String(c.get("user")?.username || "default").toLowerCase();
  await c.get("db").deleteDoc("support_history", `thread_${key}`).catch(() => {});
  return c.json({ success: true });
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
  const denied = await enforceWorkerModuleAccess(c, ["wash", "textile", "garments"], "read");
  if (denied) return denied;
  return c.json(await c.get("db").getDocs("erp_orders"));
});

// ============================================================================
// MERCHANDISING ORDER BOOKING & 13-STAGE MASTER FLOW API (CLOUDFLARE D1)
// ============================================================================
const ALL_MASTER_FLOW_UNITS: PrimaryErpModule[] = [
  "core",
  "textile",
  "garments",
  "print-emb",
  "wash",
  "logistics",
  "shared",
];

app.get("/api/merchandising/orders", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "read");
  if (denied) return denied;
  const user = c.get("user");
  const canViewFin = getRoleMeta(user.role, user.username).canViewFinancials;
  const db = c.get("db");
  const [orders, blueprints] = await Promise.all([
    ensureMerchandisingOrdersSeeded(db),
    getUnitMicroFlowBlueprints(db),
  ]);
  return c.json({
    orders: orders.map((o) => {
      const hydrated = hydrateOrderWithMicroFlows(o, blueprints);
      return {
        ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
        traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
      };
    }),
    blueprints,
    linkTargets: ERP_MODULE_LINK_TARGETS,
    canViewFinancials: canViewFin,
  });
});

app.get("/api/merchandising/microflows", requireAuth, async (c) => {
  const blueprints = await getUnitMicroFlowBlueprints(c.get("db"));
  return c.json({ blueprints, linkTargets: ERP_MODULE_LINK_TARGETS });
});

app.put("/api/merchandising/microflows/:stageKey", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Super Admin permission required to modify unit micro-flows." }, 403);
  }
  try {
    const stageKey = String(c.req.param("stageKey") || "").trim() as MasterStageKey;
    const body = await c.req.json().catch(() => ({}));
    const result = await saveUnitMicroFlowBlueprint(
      c.get("db"),
      stageKey,
      body,
      user.username || "super_admin"
    );
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to save micro-flow blueprint" }, 400);
  }
});

app.post("/api/merchandising/microflows/:stageKey/reset", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Super Admin permission required to reset unit micro-flows." }, 403);
  }
  try {
    const stageKey = String(c.req.param("stageKey") || "").trim() as MasterStageKey;
    const blueprint = await resetUnitMicroFlowBlueprint(
      c.get("db"),
      stageKey,
      user.username || "super_admin"
    );
    return c.json({ blueprint });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to reset micro-flow blueprint" }, 400);
  }
});

app.post("/api/merchandising/orders", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["core", "garments", "wash"], "write");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    const db = c.get("db");
    const [created, blueprints] = await Promise.all([
      createMerchandisingOrder(db, body, user.username || "merchandiser"),
      getUnitMicroFlowBlueprints(db),
    ]);
    const canViewFin = getRoleMeta(user.role, user.username).canViewFinancials;
    const hydrated = hydrateOrderWithMicroFlows(created, blueprints);
    return c.json(
      {
        ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
        traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
      },
      201
    );
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to book merchandising order" }, 400);
  }
});

app.patch("/api/merchandising/orders/:id/routing", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["core", "garments", "wash"], "write");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    const db = c.get("db");
    const [updated, blueprints] = await Promise.all([
      updateMerchandisingOrderRouting(db, c.req.param("id"), body, user.username || "merchandiser"),
      getUnitMicroFlowBlueprints(db),
    ]);
    const canViewFin = getRoleMeta(user.role, user.username).canViewFinancials;
    const hydrated = hydrateOrderWithMicroFlows(updated, blueprints);
    return c.json({
      ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
      traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
    });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to update process routing" }, 400);
  }
});

app.patch("/api/merchandising/orders/:id/stage/:stageKey", requireAuth, async (c) => {
  try {
    const db = c.get("db");
    const user = c.get("user");
    const existing: any = await db.getDoc("merchandising_orders", c.req.param("id")).catch(() => null);
    if (!existing) {
      return c.json({ error: "Merchandising order not found" }, 404);
    }
    const stageKey = String(c.req.param("stageKey") || "").trim() as MasterStageKey;
    const blueprints = await getUnitMicroFlowBlueprints(db);
    const bp = blueprints.find((b) => b.stageKey === stageKey);
    const targetStage = Array.isArray(existing.stages)
      ? existing.stages.find((s: any) => s.stageKey === stageKey)
      : null;
    if (!targetStage) {
      return c.json({ error: "Stage not found in this order's routing" }, 404);
    }
    const stageUnit = String(bp?.ownerUnit || targetStage.unit || "core").toLowerCase();
    const denied = await enforceWorkerModuleAccess(c, [stageUnit, "core"], "write");
    if (denied) return denied;

    const body = await c.req.json().catch(() => ({}));
    const updated = await updateMerchandisingOrderStage(
      db,
      c.req.param("id"),
      stageKey,
      body,
      user.username || "operator"
    );
    const canViewFin = getRoleMeta(user.role, user.username).canViewFinancials;
    const hydrated = hydrateOrderWithMicroFlows(updated, blueprints);
    return c.json({
      ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
      traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
    });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to update production stage" }, 400);
  }
});

app.patch("/api/merchandising/orders/:id/stage/:stageKey/micro-step/:stepId", requireAuth, async (c) => {
  try {
    const db = c.get("db");
    const user = c.get("user");
    const existing: any = await db.getDoc("merchandising_orders", c.req.param("id")).catch(() => null);
    if (!existing) {
      return c.json({ error: "Merchandising order not found" }, 404);
    }
    const stageKey = String(c.req.param("stageKey") || "").trim() as MasterStageKey;
    const stepId = String(c.req.param("stepId") || "").trim();
    const blueprints = await getUnitMicroFlowBlueprints(db);
    const hydrated = hydrateOrderWithMicroFlows(existing, blueprints);
    const targetStage = hydrated.stages.find((s) => s.stageKey === stageKey);
    if (!targetStage) {
      return c.json({ error: "Stage not found in this order's routing" }, 404);
    }
    const targetStep = (targetStage.details?.microSteps || []).find((ms: any) => ms.id === stepId);
    if (!targetStep) {
      return c.json({ error: "Micro-step not found in this unit flow" }, 404);
    }
    const allowedModules = Array.from(
      new Set([String(targetStep.linkedModule || "").toLowerCase(), String(targetStage.unit || "core").toLowerCase(), "core"].filter(Boolean))
    );
    const denied = await enforceWorkerModuleAccess(c, allowedModules, "write");
    if (denied) return denied;

    const body = await c.req.json().catch(() => ({}));
    const { order, syncedRecordId } = await updateOrderMicroStep(
      db,
      c.req.param("id"),
      stageKey,
      stepId,
      body,
      user.username || "operator",
      blueprints
    );
    const canViewFin = getRoleMeta(user.role, user.username).canViewFinancials;
    return c.json({
      order: {
        ...sanitizeMerchandisingOrderForRole(order, canViewFin),
        traceabilityAlerts: sanitizeTraceabilityAlertsForRole(order.traceabilityAlerts, canViewFin),
      },
      syncedRecordId,
    });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to execute micro-flow step" }, 400);
  }
});

app.post("/api/merchandising/orders/:id/close", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "core", "approve");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    const db = c.get("db");
    const [closed, blueprints] = await Promise.all([
      closeMerchandisingOrder(db, c.req.param("id"), body, user.username || "admin"),
      getUnitMicroFlowBlueprints(db),
    ]);
    const canViewFin = getRoleMeta(user.role, user.username).canViewFinancials;
    const hydrated = hydrateOrderWithMicroFlows(closed, blueprints);
    return c.json({
      ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
      traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
    });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to close & reconcile order" }, 400);
  }
});

app.delete("/api/merchandising/orders/:id", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "core", "delete");
  if (denied) return denied;
  await c.get("db").deleteDoc("merchandising_orders", c.req.param("id"));
  return c.json({ success: true });
});

async function loadWorkerOrderForRdb(db: any, orderId: string) {
  let order = await db.getDoc("merchandising_orders", orderId).catch(() => null);
  if (!order) {
    const seeded = await ensureMerchandisingOrdersSeeded(db);
    order = seeded.find((o) => o.id === orderId) || null;
  }
  return order;
}

app.get("/api/rdb/orders/:orderId/jobs", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "read");
  if (denied) return denied;
  try {
    const db = c.get("db");
    const order = await loadWorkerOrderForRdb(db, c.req.param("orderId"));
    if (!order) return c.json({ error: "Merchandising order not found" }, 404);
    const state = await getOrderRdbState(db, order);
    return c.json(state);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to load RDB Transfer Jobs" }, 500);
  }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/issue", requireAuth, async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("orderId");
  const job = (await db.getDoc("rdb_transfer_jobs", c.req.param("jobId")).catch(() => null)) as RdbTransferJob | null;
  if (!job || job.orderId !== orderId) {
    return c.json({ error: "Transfer Job not found for this order" }, 404);
  }
  const denied = await enforceWorkerModuleAccess(c, [job.fromUnit, "core"], "write");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    await issueRdbTransferLot(db, job.id, body, user.username || "admin");
    const order = await loadWorkerOrderForRdb(db, orderId);
    const state = await getOrderRdbState(db, order);
    return c.json(state);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to issue transfer lot" }, 400);
  }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/lots/:lotId/vendor-ack", requireAuth, async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("orderId");
  const job = (await db.getDoc("rdb_transfer_jobs", c.req.param("jobId")).catch(() => null)) as RdbTransferJob | null;
  if (!job || job.orderId !== orderId) {
    return c.json({ error: "Transfer Job not found for this order" }, 404);
  }
  const denied = await enforceWorkerModuleAccess(c, [job.fromUnit, job.toUnit, "core"], "write");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    await acknowledgeSubcontractLot(
      db,
      job.id,
      c.req.param("lotId"),
      String(body?.vendorBillRef || ""),
      user.username || "admin"
    );
    const order = await loadWorkerOrderForRdb(db, orderId);
    const state = await getOrderRdbState(db, order);
    return c.json(state);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to record vendor acknowledgement" }, 400);
  }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/lots/:lotId/receive", requireAuth, async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("orderId");
  const job = (await db.getDoc("rdb_transfer_jobs", c.req.param("jobId")).catch(() => null)) as RdbTransferJob | null;
  if (!job || job.orderId !== orderId) {
    return c.json({ error: "Transfer Job not found for this order" }, 404);
  }
  const denied = await enforceWorkerModuleAccess(c, [job.toUnit, "core"], "write");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    const isSuperAdmin = normalizeRole(user.role, user.username) === "super_admin";
    await receiveRdbTransferLot(
      db,
      job.id,
      c.req.param("lotId"),
      body,
      user.username || "admin",
      isSuperAdmin
    );
    const order = await loadWorkerOrderForRdb(db, orderId);
    const state = await getOrderRdbState(db, order);
    return c.json(state);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to confirm lot receive" }, 400);
  }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/lots/:lotId/qc", requireAuth, async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("orderId");
  const job = (await db.getDoc("rdb_transfer_jobs", c.req.param("jobId")).catch(() => null)) as RdbTransferJob | null;
  if (!job || job.orderId !== orderId) {
    return c.json({ error: "Transfer Job not found for this order" }, 404);
  }
  const denied = await enforceWorkerModuleAccess(c, [job.toUnit, "core"], "write");
  if (denied) return denied;
  try {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    await recordRdbLotQc(db, job.id, c.req.param("lotId"), body, user.username || "admin");
    const order = await loadWorkerOrderForRdb(db, orderId);
    const state = await getOrderRdbState(db, order);
    return c.json(state);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to record lot QC" }, 400);
  }
});

app.patch("/api/rdb/orders/:orderId/jobs/:jobId/flags", requireAuth, async (c) => {
  const db = c.get("db");
  const orderId = c.req.param("orderId");
  const job = (await db.getDoc("rdb_transfer_jobs", c.req.param("jobId")).catch(() => null)) as RdbTransferJob | null;
  if (!job || job.orderId !== orderId) {
    return c.json({ error: "Transfer Job not found for this order" }, 404);
  }
  const denied = await enforceWorkerModuleAccess(c, [job.fromUnit, job.toUnit, "core"], "write");
  if (denied) return denied;
  try {
    const body = await c.req.json().catch(() => ({}));
    await updateRdbJobFlags(db, job.id, body);
    const order = await loadWorkerOrderForRdb(db, orderId);
    const state = await getOrderRdbState(db, order);
    return c.json(state);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to update transfer gate settings" }, 400);
  }
});

// Transfer_Log Service & Global Order Tracker (Cloudflare D1 Edge Parity)
app.get("/api/transfer-logs", requireAuth, async (c) => {
  const db = c.get("db");
  const rawLogs = (await db.getDocs("transfer_logs").catch(() => [])) as TransferLogRecord[];
  const { logs, summary } = computeTransferLogSummary(Array.isArray(rawLogs) ? rawLogs : []);
  const orderIdQ = String(c.req.query("orderId") || "").trim().toLowerCase();
  const orderNoQ = String(c.req.query("orderNo") || "").trim().toLowerCase();
  const stageQ = String(c.req.query("stage") || "").trim().toLowerCase();
  const statusQ = String(c.req.query("status") || "").trim().toLowerCase();

  const filtered = logs.filter((l) => {
    if (orderIdQ && l.orderId.toLowerCase() !== orderIdQ) return false;
    if (orderNoQ && l.orderNo.toLowerCase() !== orderNoQ) return false;
    if (stageQ && l.fromStage !== stageQ && l.toStage !== stageQ) return false;
    if (statusQ && l.status.toLowerCase() !== statusQ) return false;
    return true;
  });

  return c.json({ logs: filtered, summary });
});

app.post("/api/transfer-logs", requireAuth, async (c) => {
  const user = c.get("user");
  if (String(user?.role || "viewer").toLowerCase() === "viewer") {
    return c.json({ error: "Read-only viewers cannot issue transfer lots." }, 403);
  }
  try {
    const db = c.get("db");
    const body = await c.req.json().catch(() => ({}));
    const existing = (await db.getDocs("transfer_logs").catch(() => [])) as TransferLogRecord[];
    const entry = createTransferLogEntry(body, Array.isArray(existing) ? existing : [], user.username || "operator");
    await db.setDoc("transfer_logs", entry.id, entry);
    return c.json(
      {
        success: true,
        log: entry,
        message: `Issued ${entry.lotNo} (${entry.sentQty} ${entry.uom}: ${entry.fromStage.toUpperCase()} -> ${entry.toStage.toUpperCase()})`,
      },
      201
    );
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to create Transfer_Log entry" }, 400);
  }
});

app.patch("/api/transfer-logs/:id/receive", requireAuth, async (c) => {
  const user = c.get("user");
  if (String(user?.role || "viewer").toLowerCase() === "viewer") {
    return c.json({ error: "Read-only viewers cannot receive transfer lots." }, 403);
  }
  try {
    const db = c.get("db");
    const id = String(c.req.param("id") || "").trim();
    const existing = (await db.getDoc("transfer_logs", id).catch(() => null)) as TransferLogRecord | null;
    if (!existing) {
      return c.json({ error: "Transfer_Log entry not found" }, 404);
    }
    const body = await c.req.json().catch(() => ({}));
    const updated = receiveTransferLogEntry(existing, body, user.username || "operator");
    await db.setDoc("transfer_logs", updated.id, updated);
    return c.json({
      success: true,
      log: updated,
      message: `Received ${Number(body?.receiveQty || 0)} ${updated.uom} for ${updated.lotNo} (${updated.status})`,
    });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to receive Transfer_Log lot" }, 400);
  }
});

app.delete("/api/transfer-logs/:id", requireAuth, async (c) => {
  const role = String(c.get("user")?.role || "viewer").toLowerCase();
  if (!["super_admin", "admin", "manager", "md", "module_admin"].includes(role)) {
    return c.json({ error: "Admin or Manager role required to delete Transfer_Log records." }, 403);
  }
  const id = String(c.req.param("id") || "").trim();
  if (!id) return c.json({ error: "Transfer log ID is required" }, 400);
  await c.get("db").deleteDoc("transfer_logs", id);
  return c.json({ success: true });
});

app.get("/api/global-order-tracker", requireAuth, async (c) => {
  const db = c.get("db");
  const [erpOrders, masterOrders, transferLogs, dailyLogs] = await Promise.all([
    db.getDocs("erp_orders").catch(() => []),
    db.getDocs("master_erp_orders").catch(() => []),
    db.getDocs("transfer_logs").catch(() => []),
    db.getDocs("daily_logs").catch(() => []),
  ]);
  const data = buildGlobalOrderTracker(
    Array.isArray(erpOrders) ? erpOrders : [],
    Array.isArray(masterOrders) ? masterOrders : [],
    Array.isArray(transferLogs) ? (transferLogs as TransferLogRecord[]) : [],
    Array.isArray(dailyLogs) ? dailyLogs : []
  );
  return c.json(data);
});

app.get("/api/wash-rejections", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "wash", "read");
  if (denied) return denied;
  const db = c.get("db");
  const [entries, configDocs] = await Promise.all([
    db.getDocs("wash_rejections").catch(() => []),
    db.getDocs("wash_rejection_config").catch(() => []),
  ]);
  return c.json({ entries, config: configDocs[0] || null });
});

app.post("/api/wash-rejections", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "wash", "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const id = body.id || `rej-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const doc = {
    ...body,
    id,
    updatedBy: c.get("user").username,
    updatedAt: new Date().toISOString(),
  };
  await c.get("db").setDoc("wash_rejections", id, doc);
  return c.json(doc, 201);
});

app.post("/api/wash-rejections/batch", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "wash", "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const entries = Array.isArray(body?.entries) ? body.entries : [];
  const db = c.get("db");
  const username = c.get("user").username || "operator";
  const saved: any[] = [];
  for (const item of entries) {
    const id = item.id || `rej-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const doc = { ...item, id, updatedBy: username, updatedAt: new Date().toISOString() };
    await db.setDoc("wash_rejections", id, doc);
    saved.push(doc);
  }
  return c.json({ count: saved.length, entries: saved }, 201);
});

app.post("/api/wash-rejections/config", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "wash", "write");
  if (denied) return denied;
  const db = c.get("db");
  const body = await c.req.json().catch(() => ({}));
  const existing = await db.getDoc("wash_rejection_config", "master_config").catch(() => null);
  const doc = {
    id: "master_config",
    sizeColumns: Array.isArray(body.sizeColumns) ? body.sizeColumns : (existing?.sizeColumns || ["XS", "S", "M", "L", "XL", "XXL", "No Size"]),
    sizeRatios: body.sizeRatios || existing?.sizeRatios || { XS: 5, S: 10, M: 20, L: 25, XL: 25, XXL: 15, "No Size": 0 },
    recvOverrides: body.recvOverrides || existing?.recvOverrides || {},
    customErpMasters: Array.isArray(body.customErpMasters) ? body.customErpMasters : (existing?.customErpMasters || []),
    buyerSizeLists: body.buyerSizeLists && typeof body.buyerSizeLists === "object"
      ? body.buyerSizeLists
      : (existing?.buyerSizeLists || {}),
    updatedBy: c.get("user").username || "operator",
    updatedAt: new Date().toISOString(),
  };
  await db.setDoc("wash_rejection_config", "master_config", doc);
  return c.json(doc);
});

app.delete("/api/wash-rejections/:id", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, "wash", "delete");
  if (denied) return denied;
  await c.get("db").deleteDoc("wash_rejections", c.req.param("id"));
  return c.json({ success: true });
});

// All-Module Planning Department Overview (Worker parity)
app.get("/api/planning/overview", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "read");
  if (denied) return denied;
  try {
    const db = c.get("db");
    const [erpOrdersRaw, dailyLogsRaw, merchandisingOrdersRaw, workOrdersRaw] = await Promise.all([
      db.getDocs("erp_orders").catch(() => []),
      db.getDocs("daily_logs").catch(() => []),
      db.getDocs("merchandising_orders").catch(() => []),
      db.getDocs("erp_work_orders").catch(() => []),
    ]);

    const erpOrders = Array.isArray(erpOrdersRaw)
      ? erpOrdersRaw.filter((o: any) => o && o.status !== "Closed")
      : [];
    const dailyLogs = Array.isArray(dailyLogsRaw) ? dailyLogsRaw : [];
    const workOrders = Array.isArray(workOrdersRaw) ? workOrdersRaw : [];

    const user: any = c.get("user");
    const role = String(user?.role || "").toLowerCase();
    const canSeeFinancials =
      isSuperAdminUser(user) ||
      role === "wash_md" ||
      role === "wash_manager" ||
      role === "md" ||
      role === "manager";

    const merchandisingOrders = Array.isArray(merchandisingOrdersRaw)
      ? merchandisingOrdersRaw.map((mo: any) => {
          if (canSeeFinancials || !mo || typeof mo !== "object") return mo;
          const { costing, ...rest } = mo;
          return rest;
        })
      : [];

    return c.json({
      erpOrders,
      dailyLogs,
      merchandisingOrders,
      workOrders,
      syncedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to load planning overview" }, 500);
  }
});

// Enterprise RMG Report Register (Worker parity)
app.get("/api/report-register", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "read");
  if (denied) return denied;
  try {
    const data = await buildReportRegisterData(c.get("db"), {
      from: c.req.query("from"),
      to: c.req.query("to"),
      buyer: c.req.query("buyer"),
      unit: c.req.query("unit"),
    });
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to load report register" }, 500);
  }
});

app.post("/api/report-register/sewing-log", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "core", "shared"], "write");
  if (denied) return denied;
  try {
    const body = await c.req.json().catch(() => ({}));
    const user: any = c.get("user");
    const created = await createSewingLineLog(c.get("db"), body, String(user?.username || "operator"));
    return c.json(created, 201);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to save sewing line log" }, 400);
  }
});

app.delete("/api/report-register/sewing-log/:id", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "core", "shared"], "delete");
  if (denied) return denied;
  try {
    await deleteSewingLineLog(c.get("db"), c.req.param("id"));
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to delete sewing line log" }, 400);
  }
});

// ProactivePlan & Scenario Simulation (Worker parity — All 7 ERP Modules)
app.post("/api/ai/proactive-plan", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "write");
  if (denied) return denied;
  try {
    const db = c.get("db");
    const { orders, provider, options } = await c.req.json().catch(() => ({}));
    let ordersToPlan = orders;
    if (!Array.isArray(ordersToPlan) || ordersToPlan.length === 0) {
      ordersToPlan = await db.getDocs("erp_orders");
    }
    const plan = await generateProactivePlan({ orders: ordersToPlan, provider, options });
    await db.setDoc("proactive_plans", "latest", plan).catch(() => {});
    return c.json(plan);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to generate AI plan" }, 500);
  }
});

app.get("/api/ai/proactive-plan/latest", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "read");
  if (denied) return denied;
  const plan = await c.get("db").getDoc("proactive_plans", "latest").catch(() => null);
  if (!plan) return c.json({ error: "No saved plan found" }, 404);
  return c.json(plan);
});

app.post("/api/ai/scenario-simulate", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ALL_MASTER_FLOW_UNITS, "read");
  if (denied) return denied;
  try {
    const db = c.get("db");
    const { prompt, orders, currentPlan, provider } = await c.req.json().catch(() => ({}));
    if (!prompt) return c.json({ error: "Scenario prompt is required" }, 400);
    const ordersList = Array.isArray(orders) ? orders : await db.getDocs("erp_orders");
    const result = await simulatePlanningScenario({ prompt, orders: ordersList, currentPlan, provider });
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to simulate scenario" }, 500);
  }
});

// Support Skills & Feedback (Worker parity with User ID isolation)
app.post("/api/support/skills", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  const { trigger, ruleText, category } = await c.req.json().catch(() => ({}));
  if (!ruleText || !String(ruleText).trim()) return c.json({ error: "ruleText is required" }, 400);
  const id = `skill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ruleDoc = {
    id,
    trigger: String(trigger || "general").trim(),
    ruleText: String(ruleText).trim(),
    category: category || "buyer_rule",
    confidenceScore: 95,
    usageCount: 0,
    moduleScope: userScope.authorizedModules,
    createdByUserId: userScope.userId,
    createdBy: userScope.username,
    createdAt: new Date().toISOString(),
  };
  await c.get("db").setDoc("support_knowledge", id, ruleDoc);
  return c.json(ruleDoc, 201);
});

app.delete("/api/support/skills/:id", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  const db = c.get("db");
  const existing = await db.getDoc("support_knowledge", c.req.param("id")).catch(() => null);
  if (existing && !userScope.isUnrestricted) {
    const owner = String(existing.createdByUserId || existing.createdBy || "").toLowerCase();
    if (owner && owner !== userScope.userId && owner !== userScope.username.toLowerCase()) {
      return c.json({ error: "Forbidden: You can only remove rules created by your User ID." }, 403);
    }
  }
  await db.deleteDoc("support_knowledge", c.req.param("id"));
  return c.json({ success: true });
});

app.post("/api/support/feedback", requireAuth, async (c) => {
  const userScope = resolveAiUserScope(c.get("user"));
  const db = c.get("db");
  const { messageId, query, reply, rating, correctionNote } = await c.req.json().catch(() => ({}));
  const fbId = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await db.setDoc("support_feedback", fbId, {
    id: fbId,
    messageId: messageId || "",
    query: query || "",
    reply: reply || "",
    rating: rating === "down" ? "down" : "up",
    correctionNote: correctionNote || "",
    userId: userScope.userId,
    username: userScope.username,
    moduleScope: userScope.authorizedModules,
    createdAt: new Date().toISOString(),
  });
  return c.json({ success: true, learnedRule: null });
});

// OpenRemote IoT Smart Tracking Engine (Worker parity)
app.get("/api/iot/openremote/state", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "read");
  if (denied) return denied;
  const state = await ensureOpenRemoteSeeded(c.get("db") as any);
  const sortedEvents = [...state.events].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 35);
  return c.json({ assets: state.assets, rules: state.rules, events: sortedEvents, config: state.config });
});

app.post("/api/iot/openremote/pulse", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "write");
  if (denied) return denied;
  const db = c.get("db") as any;
  const { assets, triggeredEvents } = await simulateTelemetryPulse(db);
  const state = await ensureOpenRemoteSeeded(db);
  const sortedEvents = [...state.events].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 35);
  return c.json({ assets, triggeredEvents, rules: state.rules, events: sortedEvents });
});

app.post("/api/iot/openremote/asset", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  if (!body?.name || !String(body.name).trim()) return c.json({ error: "Asset name is required" }, 400);
  const asset = await createOpenRemoteAsset(c.get("db") as any, {
    name: String(body.name),
    type: body.type || "WashMachineAsset",
    protocol: body.protocol || "MQTT",
    zone: body.zone || "Wash Floor",
    parentId: body.parentId,
    linkedOrderRef: body.linkedOrderRef,
    linkedBuyer: body.linkedBuyer,
    initialAttributeName: body.initialAttributeName,
    initialAttributeValue: body.initialAttributeValue,
    initialAttributeUnit: body.initialAttributeUnit,
  });
  return c.json(asset, 201);
});

app.delete("/api/iot/openremote/asset/:id", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "delete");
  if (denied) return denied;
  if (c.req.param("id") === "or-asset-plant-root") return c.json({ error: "Root factory asset cannot be deleted" }, 400);
  await c.get("db").deleteDoc("iot_assets", c.req.param("id"));
  return c.json({ success: true });
});

app.patch("/api/iot/openremote/asset/:id/attribute", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  if (!body?.attributeName) return c.json({ error: "attributeName is required" }, 400);
  try {
    const result = await writeAssetAttribute(c.get("db") as any, {
      assetId: c.req.param("id"),
      attributeName: body.attributeName,
      value: body.value,
      source: body.source || "OpenRemote UI",
      linkedOrderRef: body.linkedOrderRef,
    });
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to write attribute" }, 400);
  }
});

app.post("/api/iot/openremote/ingest", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  if (!body?.assetId || !body?.attributeName) return c.json({ error: "assetId and attributeName are required" }, 400);
  try {
    const result = await writeAssetAttribute(c.get("db") as any, {
      assetId: body.assetId,
      attributeName: body.attributeName,
      value: body.value,
      source: body.source || "HTTP-Agent Ingest",
      linkedOrderRef: body.linkedOrderRef,
    });
    return c.json({ ...result, loggedOrder: null });
  } catch (err: any) {
    return c.json({ error: err?.message || "Telemetry ingest failed" }, 400);
  }
});

app.post("/api/iot/openremote/rule", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  if (!body?.name || !body?.assetId || !body?.attributeName) {
    return c.json({ error: "Rule name, assetId and attributeName are required" }, 400);
  }
  const db = c.get("db");
  const ruleId = body.id || `or-rule-${Date.now()}`;
  const existing = body.id ? await db.getDoc("iot_rules", body.id).catch(() => null) : null;
  const ruleDoc = {
    ...(existing || {}),
    id: ruleId,
    name: body.name,
    realm: "wash-factory",
    enabled: typeof body.enabled === "boolean" ? body.enabled : true,
    assetId: body.assetId,
    assetName: body.assetName || body.assetId,
    attributeName: body.attributeName,
    operator: body.operator || ">",
    threshold: body.threshold,
    thenAction: body.thenAction || "Send Supervisor Alert",
    severity: body.severity || "warning",
    triggerCount: existing?.triggerCount || 0,
  };
  await db.setDoc("iot_rules", ruleId, ruleDoc);
  return c.json(ruleDoc);
});

app.delete("/api/iot/openremote/rule/:id", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "delete");
  if (denied) return denied;
  await c.get("db").deleteDoc("iot_rules", c.req.param("id"));
  return c.json({ success: true });
});

app.post("/api/iot/openremote/bridge/sync", requireAuth, async (c) => {
  const denied = await enforceWorkerModuleAccess(c, ["garments", "wash"], "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const result = await syncExternalOpenRemoteManager(c.get("db") as any, body);
  return c.json(result);
});

// System Public URL (Super Admin, Worker parity)
app.get("/api/system/public-url", requireAuth, async (c) => {
  const user = c.get("user");
  if (normalizeRole(user.role, user.username) !== "super_admin") return c.json({ error: "Super Admin required" }, 403);
  const doc = await c.get("db").getDoc("system_settings", "public_url").catch(() => null);
  return c.json({ url: doc?.url || new URL(c.req.url).origin });
});

app.post("/api/system/public-url", requireAuth, async (c) => {
  const user = c.get("user");
  if (normalizeRole(user.role, user.username) !== "super_admin") return c.json({ error: "Super Admin required" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const url = String(body?.url || "").trim();
  await c.get("db").setDoc("system_settings", "public_url", { id: "public_url", url, updatedAt: new Date().toISOString() });
  return c.json({ success: true, url });
});

app.get("/api/db/:collection", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) {
    return c.json({ error: "Direct collection access denied. Use /api/admin/users." }, 403);
  }
  const denied = await enforceWorkerCollectionAccess(c, collection, "read");
  if (denied) return denied;
  return c.json(await c.get("db").getDocs(collection));
});

app.get("/api/db/:collection/:id", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  const denied = await enforceWorkerCollectionAccess(c, collection, "read");
  if (denied) return denied;
  const doc = await c.get("db").getDoc(collection, c.req.param("id"));
  if (!doc) return c.json({ error: "Not found" }, 404);
  return c.json(doc);
});

app.post("/api/db/:collection", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  const denied = await enforceWorkerCollectionAccess(c, collection, "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  const id = await c.get("db").addDoc(collection, body);
  return c.json({ id, ...body }, 201);
});

app.patch("/api/db/:collection/:id", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  const denied = await enforceWorkerCollectionAccess(c, collection, "write");
  if (denied) return denied;
  const body = await c.req.json().catch(() => ({}));
  await c.get("db").updateDoc(collection, c.req.param("id"), body);
  return c.json({ success: true });
});

app.delete("/api/db/:collection/:id", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  const denied = await enforceWorkerCollectionAccess(c, collection, "delete");
  if (denied) return denied;
  await c.get("db").deleteDoc(collection, c.req.param("id"));
  return c.json({ success: true });
});

app.post("/api/db/batch/:collection", requireAuth, async (c) => {
  const collection = c.req.param("collection");
  if (PROTECTED_COLLECTIONS.has(collection)) return c.json({ error: "Forbidden" }, 403);
  const denied = await enforceWorkerCollectionAccess(c, collection, "write");
  if (denied) return denied;
  const db = c.get("db");
  const body = await c.req.json().catch(() => ({}));
  if (Array.isArray(body?.operations)) {
    let count = 0;
    for (const op of body.operations) {
      if (op.type === "delete" && op.id) {
        await db.deleteDoc(collection, String(op.id));
        count++;
      } else if (op.data) {
        const docId = String(op.id || op.data.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        await db.setDoc(collection, docId, { ...op.data, id: docId });
        count++;
      }
    }
    return c.json({ success: true, count });
  }
  const items = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
  const count = await db.batchSetDocs(collection, items);
  return c.json({ success: true, count });
});

// ============================================================================
// ROWZERO STUDIO — LIVE RBAC-SCOPED ERP DATASETS (Cloudflare Worker)
// ============================================================================
app.get("/api/rowzero/datasets", requireAuth, async (c) => {
  const user = c.get("user");
  const db = c.get("db");
  const datasets = await listRowZeroDatasetsForUser(db, user);
  return c.json({ datasets, generatedAt: new Date().toISOString() });
});

app.get("/api/rowzero/dataset/:key", requireAuth, async (c) => {
  const key = String(c.req.param("key") || "").trim();
  if (!/^[a-z0-9_-]{2,64}$/.test(key)) {
    return c.json({ error: "Invalid dataset key" }, 400);
  }
  const loaded = await loadRowZeroDatasetForUser(c.get("db"), c.get("user"), key);
  if (!loaded) {
    return c.json({ error: "Dataset not found or access restricted" }, 404);
  }
  return c.json(loaded);
});

app.get("/api/rowzero/status", requireAuth, async (c) => {
  const cfg = readRowZeroApiEnv({
    ROWZERO_API_BASE_URL: c.env.ROWZERO_API_BASE_URL,
    ROWZERO_API_KEY: c.env.ROWZERO_API_KEY,
  });
  return c.json({
    isApiConfigured: cfg.isApiConfigured,
    baseUrl: cfg.baseUrl,
    supportedFormats: ["PARQUET", "JSONL", "CSV", "TSV", "XLSX", "JSON"],
  });
});

app.get("/api/rowzero/presets", requireAuth, async (c) => {
  return c.json({
    presets: INDUSTRIAL_DATASET_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      recommendedErpTable: p.recommendedErpTable,
      description: p.description,
      rowCount: p.rows.length,
      columnCount: p.columns.length,
    })),
  });
});

app.post("/api/rowzero/import-api", requireAuth, async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const mode = String(body?.mode || "preset") as "workbook" | "url" | "preset";
    if (mode !== "workbook" && mode !== "url" && mode !== "preset") {
      return c.json({ error: "Invalid import mode" }, 400);
    }
    const envCfg = readRowZeroApiEnv({
      ROWZERO_API_BASE_URL: c.env.ROWZERO_API_BASE_URL,
      ROWZERO_API_KEY: c.env.ROWZERO_API_KEY,
    });
    const dataset = await fetchExternalRowZeroDataset({
      mode,
      workbookId: body?.workbookId,
      tableId: body?.tableId,
      remoteUrl: body?.remoteUrl,
      presetId: body?.presetId,
      env: envCfg,
    });
    return c.json(dataset);
  } catch (err: any) {
    return c.json({ error: err?.message || "Failed to import dataset via RowZero API" }, 400);
  }
});

app.post("/api/rowzero/commit-erp", requireAuth, async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const targetTable = String(body?.targetTable || "rowzero_imported_datasets") as any;
    const datasetName = String(body?.datasetName || "RowZero_Imported_Dataset").trim().slice(0, 100);
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    const columns = Array.isArray(body?.columns) ? body.columns : [];
    const result = await commitRowZeroDatasetToErp({
      db: c.get("db"),
      user: c.get("user"),
      targetTable,
      datasetName,
      rows,
      columns,
    });
    return c.json(result, 201);
  } catch (err: any) {
    const msg = String(err?.message || "Failed to commit dataset into ERP");
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return c.json({ error: msg }, status);
  }
});

// ============================================================================
// SIA STORAGE FREE 50GB MULTI-COMPANY ENCRYPTED DB VAULT (Cloudflare Worker)
// ============================================================================
function readWorkerSiaConfig(env: Env) {
  return readSiaEnvConfig({
    SIA_S3_ENDPOINT: env.SIA_S3_ENDPOINT,
    SIA_S3_BUCKET: env.SIA_S3_BUCKET,
    SIA_S3_REGION: env.SIA_S3_REGION,
    SIA_S3_ACCESS_KEY: env.SIA_S3_ACCESS_KEY,
    SIA_S3_SECRET_KEY: env.SIA_S3_SECRET_KEY,
    SIA_ENCRYPTION_PASSPHRASE: env.SIA_ENCRYPTION_PASSPHRASE,
  });
}

app.get("/api/sia/status", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const db = c.get("db");
  const envCfg = readWorkerSiaConfig(c.env);

  let companies = (await db.getDocs("sia_company_vaults").catch(() => [])) as SiaCompanyVault[];
  if (companies.length === 0) {
    const def: SiaCompanyVault = {
      id: "primary-erp-company",
      companyName: "Primary RMG Factory ERP",
      companySlug: "primary-erp-company",
      contactEmail: "",
      industryScope: "Full Vertical RMG (Textile + Garments + Print + Wash + Logistics)",
      siaBucketPrefix: "companies/primary-erp-company/db/",
      quotaGb: 50,
      usedBytes: 0,
      snapshotCount: 0,
      lastSyncedAt: null,
      storageMode: envCfg.isLiveCloudConfigured ? "sia-s3-cloud" : "local-encrypted-vault",
      createdAt: new Date().toISOString(),
      createdBy: user.username,
    };
    await db.setDoc("sia_company_vaults", def.id, def);
    companies = [def];
  }

  const snapshots = ((await db.getDocs("sia_snapshots").catch(() => [])) as SiaSnapshotRecord[])
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

  const usedMap = new Map<string, { bytes: number; count: number; last: string | null }>();
  for (const s of snapshots) {
    const cur = usedMap.get(s.companySlug) || { bytes: 0, count: 0, last: null };
    cur.bytes += Number(s.encryptedBytes || 0);
    cur.count += 1;
    if (!cur.last || s.createdAt > cur.last) cur.last = s.createdAt;
    usedMap.set(s.companySlug, cur);
  }

  const enriched = companies.map((comp) => {
    const st = usedMap.get(comp.companySlug);
    return {
      ...comp,
      usedBytes: st?.bytes || 0,
      snapshotCount: st?.count || 0,
      lastSyncedAt: st?.last || comp.lastSyncedAt || null,
      storageMode: envCfg.isLiveCloudConfigured ? "sia-s3-cloud" : "local-encrypted-vault",
    };
  });

  const totalUsedBytes = snapshots.reduce((sum, s) => sum + Number(s.encryptedBytes || 0), 0);
  const firstSlug = enriched[0]?.companySlug || "primary-erp-company";

  return c.json({
    status: {
      isLiveCloudConfigured: envCfg.isLiveCloudConfigured,
      bucket: envCfg.bucket,
      region: envCfg.region,
      endpointConfigured: Boolean(envCfg.endpoint),
      encryptionConfigured: Boolean(envCfg.encryptionPassphrase),
      freeTierQuotaGb: SIA_FREE_TIER_QUOTA_BYTES / (1024 * 1024 * 1024),
      companiesCount: enriched.length,
      snapshotsCount: snapshots.length,
      totalUsedBytes,
    },
    companies: enriched,
    snapshots,
    templates: buildSiaFreeSetupTemplates(firstSlug, envCfg.bucket),
  });
});

app.post("/api/sia/companies", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const companyName = String(body?.companyName || "").trim();
  if (companyName.length < 2 || companyName.length > 100) {
    return c.json({ error: "Company name must be 2–100 characters" }, 400);
  }
  const companySlug = normalizeCompanySlug(body?.companySlug || companyName);
  if (!isValidCompanySlug(companySlug)) {
    return c.json({ error: "Invalid company slug" }, 400);
  }
  const envCfg = readWorkerSiaConfig(c.env);
  const company: SiaCompanyVault = {
    id: companySlug,
    companyName,
    companySlug,
    contactEmail: String(body?.contactEmail || "").trim().slice(0, 120),
    industryScope: String(body?.industryScope || "RMG Full ERP Implementation").trim().slice(0, 160),
    siaBucketPrefix: `companies/${companySlug}/db/`,
    quotaGb: 50,
    usedBytes: 0,
    snapshotCount: 0,
    lastSyncedAt: null,
    storageMode: envCfg.isLiveCloudConfigured ? "sia-s3-cloud" : "local-encrypted-vault",
    createdAt: new Date().toISOString(),
    createdBy: user.username,
  };
  await c.get("db").setDoc("sia_company_vaults", companySlug, company);
  return c.json({ success: true, company }, 201);
});

app.delete("/api/sia/companies/:slug", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const slug = String(c.req.param("slug") || "").trim();
  if (!isValidCompanySlug(slug)) return c.json({ error: "Invalid company slug" }, 400);
  await c.get("db").deleteDoc("sia_company_vaults", slug);
  return c.json({ success: true });
});

app.post("/api/sia/snapshots/create", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const db = c.get("db");
  const body = await c.req.json().catch(() => ({}));
  const companySlug = normalizeCompanySlug(body?.companySlug || "primary-erp-company");
  if (!isValidCompanySlug(companySlug)) return c.json({ error: "Invalid company slug" }, 400);

  const company = (await db.getDoc("sia_company_vaults", companySlug).catch(() => null)) as SiaCompanyVault | null;
  const companyName = company?.companyName || companySlug;
  const envCfg = readWorkerSiaConfig(c.env);
  const snapshotId = `sia_${companySlug}_${Date.now()}`;
  const fileName = `${snapshotId}.sia.enc.json`;
  const objectKey = `companies/${companySlug}/db/${fileName}`;

  const { collectionsData, collectionSummary } = await collectErpDatabaseForSia(db);
  const encrypted = await encryptCompanyDbSnapshot({
    companySlug,
    companyName,
    snapshotId,
    collectionsData,
    passphrase: envCfg.encryptionPassphrase,
  });

  await db.setDoc("sia_snapshot_blobs", snapshotId, {
    id: snapshotId,
    companySlug,
    envelopeJson: encrypted.envelopeJson,
    createdAt: encrypted.envelope.createdAt,
  });

  let uploadedToLiveSia = false;
  let warning: string | undefined;
  if (envCfg.isLiveCloudConfigured) {
    const uploadRes = await uploadObjectToSiaS3(envCfg, objectKey, encrypted.envelopeJson);
    if (uploadRes.ok) {
      uploadedToLiveSia = true;
    } else {
      warning = `Saved in encrypted vault; Sia S3 Gateway upload failed (${uploadRes.error || uploadRes.status}).`;
    }
  }

  const record: SiaSnapshotRecord = {
    id: snapshotId,
    companySlug,
    companyName,
    objectKey,
    fileName,
    createdAt: encrypted.envelope.createdAt,
    createdBy: user.username,
    plainBytes: encrypted.plainBytes,
    encryptedBytes: encrypted.encryptedBytes,
    sha256: encrypted.envelope.integrity.plainSha256,
    totalRecords: encrypted.totalRecords,
    collectionsCount: Object.keys(collectionSummary).length,
    collectionSummary,
    storageTarget: uploadedToLiveSia ? "sia-s3-cloud" : "local-encrypted-vault",
    encryptionAlgo: "AES-256-GCM",
    status: uploadedToLiveSia ? "synced" : "staged-local",
    notes: String(body?.notes || "").trim().slice(0, 240),
  };

  await db.setDoc("sia_snapshots", snapshotId, record);
  return c.json({ success: true, snapshot: record, uploadedToLiveSia, warning }, 201);
});

app.get("/api/sia/snapshots/:id/download", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const snapshotId = String(c.req.param("id") || "").trim();
  if (!isValidSnapshotId(snapshotId)) return c.json({ error: "Invalid snapshot ID" }, 400);
  const db = c.get("db");
  const record = (await db.getDoc("sia_snapshots", snapshotId).catch(() => null)) as SiaSnapshotRecord | null;
  if (!record) return c.json({ error: "Snapshot not found" }, 404);

  let content: string | null = null;
  const blobDoc = (await db.getDoc("sia_snapshot_blobs", snapshotId).catch(() => null)) as any;
  if (blobDoc?.envelopeJson) {
    content = String(blobDoc.envelopeJson);
  } else {
    const envCfg = readWorkerSiaConfig(c.env);
    if (envCfg.isLiveCloudConfigured) {
      const dl = await downloadObjectFromSiaS3(envCfg, record.objectKey);
      if (dl.ok && dl.text) content = dl.text;
    }
  }
  if (!content) return c.json({ error: "Encrypted snapshot payload not found" }, 404);

  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${record.fileName}"`,
    },
  });
});

app.post("/api/sia/snapshots/:id/restore", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const snapshotId = String(c.req.param("id") || "").trim();
  if (!isValidSnapshotId(snapshotId)) return c.json({ error: "Invalid snapshot ID" }, 400);
  const db = c.get("db");
  const record = (await db.getDoc("sia_snapshots", snapshotId).catch(() => null)) as SiaSnapshotRecord | null;
  if (!record) return c.json({ error: "Snapshot not found" }, 404);

  const envCfg = readWorkerSiaConfig(c.env);
  let rawText: string | null = null;
  if (record.storageTarget === "sia-s3-cloud" && envCfg.isLiveCloudConfigured) {
    const dl = await downloadObjectFromSiaS3(envCfg, record.objectKey);
    if (dl.ok && dl.text) rawText = dl.text;
  }
  if (!rawText) {
    const blobDoc = (await db.getDoc("sia_snapshot_blobs", snapshotId).catch(() => null)) as any;
    if (blobDoc?.envelopeJson) rawText = String(blobDoc.envelopeJson);
  }
  if (!rawText) return c.json({ error: "Encrypted snapshot payload not found" }, 404);

  const envelope = JSON.parse(rawText) as EncryptedSiaEnvelope;
  const { collections, verifiedSha256 } = await decryptCompanyDbSnapshot(envelope, envCfg.encryptionPassphrase);
  const restored = await restoreErpDatabaseFromSia(db, collections);
  return c.json({ success: true, snapshotId, companySlug: record.companySlug, verifiedSha256, ...restored });
});

app.post("/api/sia/backup-state", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const db = c.get("db");
  const body = await c.req.json().catch(() => ({}));
  const companySlug = normalizeCompanySlug(body?.companySlug || "primary-erp-company");
  if (!isValidCompanySlug(companySlug)) return c.json({ error: "Invalid company slug" }, 400);

  const company = (await db.getDoc("sia_company_vaults", companySlug).catch(() => null)) as SiaCompanyVault | null;
  const companyName = company?.companyName || "Primary RMG Factory ERP";
  const envCfg = readWorkerSiaConfig(c.env);
  const snapshotId = `sia_dr_${companySlug}_${Date.now()}`;
  const fileName = `${snapshotId}.sia.enc.json`;
  const objectKey = `companies/${companySlug}/disaster-recovery/${fileName}`;

  const { collectionsData, collectionSummary } = await collectErpDatabaseForSia(db);
  const encrypted = await encryptCompanyDbSnapshot({
    companySlug,
    companyName,
    snapshotId,
    collectionsData,
    passphrase: envCfg.encryptionPassphrase,
  });

  await db.setDoc("sia_snapshot_blobs", snapshotId, {
    id: snapshotId,
    companySlug,
    envelopeJson: encrypted.envelopeJson,
    createdAt: encrypted.envelope.createdAt,
  });

  let uploadedToLiveSia = false;
  let s3Error: string | undefined;
  let warning: string | undefined;
  if (envCfg.isLiveCloudConfigured) {
    const uploadRes = await uploadObjectToSiaS3(envCfg, objectKey, encrypted.envelopeJson);
    if (uploadRes.ok) {
      uploadedToLiveSia = true;
    } else {
      s3Error = uploadRes.error || `HTTP ${uploadRes.status}`;
      warning = `Serialized & encrypted locally; Sia S3 bucket upload returned an error (${s3Error}).`;
    }
  } else {
    warning = "Serialized & encrypted in AES-256 vault. Set SIA_S3_* secrets in Cloudflare Worker to upload directly to an S3-compatible Sia bucket.";
  }

  const record: SiaSnapshotRecord = {
    id: snapshotId,
    companySlug,
    companyName,
    objectKey,
    fileName,
    createdAt: encrypted.envelope.createdAt,
    createdBy: user.username,
    plainBytes: encrypted.plainBytes,
    encryptedBytes: encrypted.encryptedBytes,
    sha256: encrypted.envelope.integrity.plainSha256,
    totalRecords: encrypted.totalRecords,
    collectionsCount: Object.keys(collectionSummary).length,
    collectionSummary,
    storageTarget: uploadedToLiveSia ? "sia-s3-cloud" : "local-encrypted-vault",
    encryptionAlgo: "AES-256-GCM",
    status: uploadedToLiveSia ? "synced" : "staged-local",
    notes: String(body?.notes || "Full Application State Disaster Recovery Backup").trim().slice(0, 240),
  };

  await db.setDoc("sia_snapshots", snapshotId, record);
  return c.json({ success: true, snapshot: record, uploadedToLiveSia, s3Error, warning }, 201);
});

app.post("/api/sia/test-connection", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const envCfg = readWorkerSiaConfig(c.env);
  const result = await testSiaS3Connection(envCfg);
  return c.json(result);
});

app.get("/api/sia/s3-objects", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const rawPrefix = String(c.req.query("prefix") || "companies/").trim();
  if (rawPrefix.includes("..") || !/^[a-zA-Z0-9/_-]{0,120}$/.test(rawPrefix)) {
    return c.json({ error: "Invalid S3 prefix" }, 400);
  }
  const envCfg = readWorkerSiaConfig(c.env);
  const result = await listObjectsInSiaS3(envCfg, rawPrefix);
  return c.json({ ...result, bucket: envCfg.bucket });
});

app.delete("/api/sia/snapshots/:id", requireAuth, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Super Admin access required" }, 403);
  const snapshotId = String(c.req.param("id") || "").trim();
  if (!isValidSnapshotId(snapshotId)) return c.json({ error: "Invalid snapshot ID" }, 400);
  const db = c.get("db");
  const record = (await db.getDoc("sia_snapshots", snapshotId).catch(() => null)) as SiaSnapshotRecord | null;
  if (record?.storageTarget === "sia-s3-cloud") {
    const envCfg = readWorkerSiaConfig(c.env);
    if (envCfg.isLiveCloudConfigured) {
      await deleteObjectFromSiaS3(envCfg, record.objectKey);
    }
  }
  await db.deleteDoc("sia_snapshot_blobs", snapshotId).catch(() => {});
  await db.deleteDoc("sia_snapshots", snapshotId);
  return c.json({ success: true });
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
