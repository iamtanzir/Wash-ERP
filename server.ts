import dotenv from "dotenv";
if (!process.env.VERCEL) {
    dotenv.config();
}
import express from "express";
import http from "http";
import path from "path";
import os from "node:os";
import fs from "node:fs";
import zlib from "node:zlib";
import multer from "multer";
import "./src/server/xlsxRuntimePolyfill.js";
import * as XLSX from "xlsx";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { getDatabase } from "./src/server/db/index.js";
import { generateProactivePlan, simulatePlanningScenario, chatWithErpAi } from "./src/server/aiPlanner.js";
import { DEFAULT_SUPPORT_KNOWLEDGE } from "./src/server/excelSkillEngine.js";
import {
    resolveAiUserScope,
    detectCrossModuleViolation,
    loadScopedErpDataForUser,
    sanitizeBrowserCacheContext,
    getModuleExcelTemplatesForUser,
    generateModuleScopedExcelWorkbook,
    recordAiAccessAudit,
} from "./src/server/aiModuleAccessSkill.js";
import {
    checkModuleAccess,
    checkModuleAccessAny,
    checkCollectionAccess,
    createExpressModuleAccessMiddleware,
    createExpressCollectionAccessMiddleware,
    type ModuleAccessType,
} from "./src/server/moduleAccessControl.js";
import {
    buildParquetBuffer,
    writeParquetFileAtomic,
    readParquetBuffer,
    benchmarkParquetVsCsv,
    type ParquetCodec
} from "./src/server/db/parquetEngine.js";
import {
    authenticateRpcServer,
    pushBuyersToRpc,
    pullRpcRecords,
    generateErpDockerCompose,
    type RpcConnectionConfig
} from "./src/server/erpRpcConnector.js";
import {
    ensureOpenRemoteSeeded,
    simulateTelemetryPulse,
    writeAssetAttribute,
    createOpenRemoteAsset,
    syncExternalOpenRemoteManager
} from "./src/server/openRemoteIot.js";
import {
    getModuleDiagram,
    listModuleDiagrams,
    saveModuleDiagram,
    resetModuleDiagram,
    getModuleRevenue,
    listModuleRevenues,
    saveModuleRevenue,
} from "./src/server/diagramAndRevenueEngine.js";
import {
    ALL_DIAGRAM_UNITS,
    isDiagramUnitKey,
    type DiagramUnitKey,
} from "./src/lib/diagramCapacityEngine.js";
import {
    getMesState,
    createCutBundle,
    createKanbanRequisition,
    updateKanbanStatus,
    toggleIotDeviceState,
    recordInlineHourly,
    logNptEvent,
    closeNptEvent,
    saveOperatorSkill,
    saveLineBalancingLayout,
    recordEndlineQc,
    logQcDefectPoint,
    updateQcDefectStatus,
    triggerAndonAlert,
    updateAndonAlertStatus,
    recordFinishingOutput,
} from "./src/server/shopFloorMesEngine.js";
import {
    testErpNextConnection,
    pushBuyersToErpNext,
    pullErpNextDoctype,
    testDolibarrConnection,
    pushBuyersToDolibarr,
    pullDolibarrResource,
    testOnfinityConnection,
    pushBuyersToOnfinity,
    pullOnfinityResource,
    probeOracleApexServer,
    fetchOracleOrdsData,
    fetchSourceForgeErpCatalog,
    inspectSourceForgeProject,
    searchOpenSourceApexErpRepos,
    buildRealWorldErpPayload,
    generateOpenSourceErpCompose,
    type ErpNextConfig,
    type ErpNextDoctype,
    type DolibarrConfig,
    type DolibarrResource,
    type OnfinityConfig,
    type OnfinityResource,
    type OpenErpPlatform,
    type SandboxWorkflowAction
} from "./src/server/openSourceErpHub.js";
import {
    testOracleFreeSqlConnection,
    executeOracleSql,
    provisionWashErpSchema,
    syncWashErpToOracleFreeSql,
    convertQuickSqlToOracleDdl,
    executeLocalWashSqlQuery,
    type OracleFreeSqlConfig
} from "./src/server/oracleFreeSql.js";
import {
    createTransferLogEntry,
    receiveTransferLogEntry,
    computeTransferLogSummary,
    buildGlobalOrderTracker,
    type TransferLogRecord
} from "./src/server/transferLogService.js";
import {
    listRowZeroDatasetsForUser,
    loadRowZeroDatasetForUser,
} from "./src/server/rowZeroDatasetService.js";
import {
    readRowZeroApiEnv,
    INDUSTRIAL_DATASET_PRESETS,
    fetchExternalRowZeroDataset,
    commitRowZeroDatasetToErp,
} from "./src/server/rowZeroApiService.js";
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
} from "./src/server/siaStorageService.js";
import {
    getIndustrialErpState,
    createIndustrialErpRecord,
    updateIndustrialErpRecord,
    deleteIndustrialErpRecord,
    executeCrossUnitHandoff,
    decideWorkflowItem
} from "./src/server/industrialErpEngine.js";
import {
    getDynamicRoutingState,
    saveDiagramBlueprint,
    resetDiagramBlueprint,
    upsertRouteCase,
    deleteRouteCase,
    resolveDynamicRoute
} from "./src/server/dynamicRoutingEngine.js";
import {
    collectModuleFilteredAccessBackup,
    buildAccessXmlPackage,
    buildAccessSqlScript,
    buildAccessExcelBuffer,
    buildAccessAccdbPowerShell,
    type AccessExportFormat
} from "./src/server/accessBackupEngine.js";
import {
    ensureMerchandisingOrdersSeeded,
    createMerchandisingOrder,
    updateMerchandisingOrderStage,
    updateMerchandisingOrderRouting,
    closeMerchandisingOrder,
    sanitizeMerchandisingOrderForRole,
    type MasterStageKey,
} from "./src/server/merchandisingOrderEngine.js";
import {
    ERP_MODULE_LINK_TARGETS,
    getUnitMicroFlowBlueprints,
    saveUnitMicroFlowBlueprint,
    resetUnitMicroFlowBlueprint,
    hydrateOrderWithMicroFlows,
    updateOrderMicroStep,
    sanitizeTraceabilityAlertsForRole,
} from "./src/server/unitMicroFlowEngine.js";
import {
    getOrderRdbState,
    issueRdbTransferLot,
    acknowledgeSubcontractLot,
    receiveRdbTransferLot,
    recordRdbLotQc,
    updateRdbJobFlags,
    type RdbTransferJob,
} from "./src/server/rdbTransferEngine.js";
import {
    buildReportRegisterData,
    createSewingLineLog,
    deleteSewingLineLog,
} from "./src/server/reportRegisterEngine.js";
import type { DiagramPresetId } from "./src/erp-root/routingTypes.js";
import {
    ASSIGNABLE_ROLES,
    MODULE_ADMIN_CREATABLE_ROLES,
    areUnitsSubset,
    canAccessUnitScope,
    getRoleMeta,
    normalizeAllowedUnits,
    normalizeRole,
    type ErpUnitScope,
    type PrimaryErpModule
} from "./src/lib/rbac.js";

let db = getDatabase();
const app = express();
app.set("trust proxy", 1);
const RUNTIME_DATA_ROOT = process.env.VERCEL ? path.join("/tmp", "wash-erp-data") : path.resolve("./data");

let dbSeedPromise: Promise<void> | null = null;

function isSuperAdminUser(user: any): boolean {
    if (!user) return false;
    const role = String(user.role || "").trim().toLowerCase();
    const username = String(user.username || "").trim().toLowerCase();
    return role === "super_admin" || username === "tanzirerp";
}

async function seedDatabase() {
    console.log("[SEED] Checking database initialization status...");
    const existingUsers = await db.getDocs("users").catch(() => []);
    if (existingUsers.length === 0) {
        const envUsername = String(process.env.SUPER_ADMIN_USERNAME || "").trim().toLowerCase();
        const envPassword = String(process.env.SUPER_ADMIN_PASSWORD || "");
        if (envUsername && envPassword && envPassword.length >= 6) {
            console.log(`[SEED] Provisioning initial Super User (${envUsername}) from environment variables...`);
            const hashedPassword = await bcrypt.hash(envPassword, 10);
            const now = new Date().toISOString();
            await db.setDoc("users", envUsername, {
                id: envUsername,
                username: envUsername,
                password_hash: hashedPassword,
                role: "super_admin",
                status: "active",
                created_at: now,
                updated_at: now
            });
        } else {
            console.log("[SEED] Database has 0 users. First-time Super User setup is required via /login.");
        }
    }
    console.log("[SEED] Database check completed.");
}

function getSeedPromise() {
    if (!dbSeedPromise) {
        dbSeedPromise = seedDatabase().catch(err => {
            console.error("[SEED] ❌ Seeding failed:", err.message);
            dbSeedPromise = null; // Reset so next request can retry
            throw err;
        });
    }
    return dbSeedPromise;
}

const ensureDb = async (req: any, res: any, next: any) => {
    // Only intercept API calls, skip health check
    if (!req.path.startsWith("/api/") || req.path === "/api/health") {
        return next();
    }
    try {
        let changed = false;
        if (req.cookies?.turso_url && req.cookies.turso_url !== process.env.TURSO_DATABASE_URL) {
            process.env.TURSO_DATABASE_URL = req.cookies.turso_url;
            changed = true;
        }
        if (req.cookies?.turso_token && req.cookies.turso_token !== process.env.TURSO_AUTH_TOKEN) {
            process.env.TURSO_AUTH_TOKEN = req.cookies.turso_token;
            changed = true;
        }
        if (req.cookies?.db_mode && req.cookies.db_mode !== process.env.DATABASE_MODE) {
            process.env.DATABASE_MODE = req.cookies.db_mode;
            changed = true;
        }
        if (req.cookies?.local_db_path && req.cookies.local_db_path !== process.env.LOCAL_DB_PATH) {
            process.env.LOCAL_DB_PATH = req.cookies.local_db_path;
            process.env.SQLITE_PATH = req.cookies.local_db_path;
            changed = true;
        }
        if (req.cookies?.parquet_dir && req.cookies.parquet_dir !== process.env.PARQUET_DIR) {
            process.env.PARQUET_DIR = req.cookies.parquet_dir;
            changed = true;
        }
        if (changed) {
            console.log(`[DB] Database configuration updated (Mode: "${process.env.DATABASE_MODE || 'default'}"). Reinitializing db.`);
            db = getDatabase();
            dbSeedPromise = null;
        }

        await getSeedPromise();
        next();
    } catch (err: any) {
        console.warn("[DB] Non-critical database connection issue on request:", err.message);
        // Do not crash or block the request with 500, allow proceeding with fallback behavior (e.g. Memory fallback)
        next();
    }
};

const PORT = Number(process.env.PORT) || 3000;
const upload = multer({ storage: multer.memoryStorage() });

const JWT_SECRET_KEY = process.env.JWT_SECRET || "inctl-internal-security-secret-key-2024";
const JWT_SECRET = new TextEncoder().encode(JWT_SECRET_KEY);
const IS_PRODUCTION = process.env.NODE_ENV === "production";

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(JWT_SECRET_KEY));

// Zero-dependency Brotli (br) & Gzip compression middleware for JSON/API/HTML/text responses >= 1 KB
app.use((req, res, next) => {
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const useBrotli = /\bbr\b/i.test(acceptEncoding);
    const useGzip = !useBrotli && /\bgzip\b/i.test(acceptEncoding);
    if (!useBrotli && !useGzip) return next();

    const origJson = res.json.bind(res);
    res.json = ((body: any) => {
        try {
            const raw = JSON.stringify(body);
            if (!raw || raw.length < 1024 || res.headersSent || res.getHeader("Content-Encoding")) {
                return origJson(body);
            }
            const buf = Buffer.from(raw, "utf-8");
            const compressed = useBrotli
                ? zlib.brotliCompressSync(buf, {
                      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
                  })
                : zlib.gzipSync(buf, { level: 6 });

            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.setHeader("Content-Encoding", useBrotli ? "br" : "gzip");
            res.setHeader("Vary", "Accept-Encoding");
            res.setHeader("Content-Length", String(compressed.length));
            return res.end(compressed);
        } catch {
            return origJson(body);
        }
    }) as any;

    next();
});

// Health check API endpoint (First API route for container/proxy health checks)
app.get(["/api/health", "/health"], (req, res) => {
    res.json({ status: "ok" });
});

app.use(ensureDb);

// Middleware: Auth Check supporting both secure iframe cookies and Bearer headers
// Hydrates fresh role, status, and allowed_units from DB so revocations & role edits take effect immediately.
const authenticate = async (req: any, res: any, next: any) => {
    let token = req.cookies?.auth_token;
    
    if (!token && req.headers.authorization) {
        const parts = req.headers.authorization.split(" ");
        if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
            token = parts[1];
        }
    }
    
    if (!token) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        const userId = String(payload.id || payload.username || "").trim().toLowerCase();
        let dbUser: any = null;
        if (userId) {
            dbUser = await db.getDoc("users", userId).catch(() => null);
        }
        if (dbUser && dbUser.status && dbUser.status !== "active") {
            return res.status(403).json({ error: "Account deactivated" });
        }
        const effectiveRole = normalizeRole(dbUser?.role || (payload.role as string), dbUser?.username || (payload.username as string));
        const effectiveUnits = normalizeAllowedUnits(dbUser?.allowed_units ?? payload.allowed_units, effectiveRole);

        req.user = {
            id: dbUser?.id || payload.id,
            username: dbUser?.username || payload.username,
            role: effectiveRole,
            allowed_units: effectiveUnits,
            status: dbUser?.status || "active"
        };
        next();
    } catch (error) {
        res.status(401).json({ error: "Invalid session" });
    }
};

const authorize = (roles: string[]) => {
    return (req: any, res: any, next: any) => {
        if (!req.user) {
            return res.status(403).json({ error: "Forbidden: Insufficient permissions" });
        }
        if (isSuperAdminUser(req.user)) {
            return next();
        }
        const effectiveRole = normalizeRole(req.user.role, req.user.username);
        const meta = getRoleMeta(effectiveRole, req.user.username);
        const hasAccess =
            roles.includes(effectiveRole) ||
            (roles.includes("admin") && meta.isAdminLevel) ||
            (roles.includes("module_admin") && meta.canManageModuleUsers) ||
            (roles.includes("editor") && meta.canEdit) ||
            (roles.includes("deleter") && meta.canDeleteRecords) ||
            (roles.includes("approver") && meta.canApprove);

        if (!hasAccess) {
            return res.status(403).json({ error: "Forbidden: Insufficient permissions" });
        }
        next();
    };
};

const requireSuperAdmin = (req: any, res: any, next: any) => {
    if (!isSuperAdminUser(req.user)) {
        return res.status(403).json({ error: "Forbidden: Access is strictly restricted to Super User (super_admin)." });
    }
    next();
};

const requireModuleAccess = (
    moduleSpec: string | string[] | ((req: any) => string | string[]),
    accessType: ModuleAccessType = "read"
) => createExpressModuleAccessMiddleware(() => db, moduleSpec, accessType);

const requireCollectionAccess = (accessType: ModuleAccessType = "read") =>
    createExpressCollectionAccessMiddleware(() => db, accessType);

const setAuthCookie = (req: any, res: any, token: string) => {
    const isHttps = IS_PRODUCTION || Boolean(req.secure) || req.headers["x-forwarded-proto"] === "https";
    res.cookie("auth_token", token, {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? "none" : "lax",
        path: "/",
        maxAge: 24 * 60 * 60 * 1000 // 24h
    });
};

// API: Check if initial Super User setup is required (database has 0 users)
app.get(["/api/auth/setup-status", "/api/setup-status"], async (req, res) => {
    try {
        const users = await db.getDocs("users").catch(() => []);
        const needsSetup = !Array.isArray(users) || users.length === 0;
        const hasSuperUser = Array.isArray(users) && users.some((u: any) => isSuperAdminUser(u));
        res.json({ needsSetup, hasSuperUser });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to check setup status", details: error.message });
    }
});

// API: First-Time Super User Setup (permanently locked once any user exists in the database)
app.post(["/api/auth/setup-super-user", "/api/setup-super-user"], async (req: any, res: any) => {
    try {
        const existingUsers = await db.getDocs("users").catch(() => []);
        if (Array.isArray(existingUsers) && existingUsers.length > 0) {
            return res.status(403).json({
                error: "Super User setup is already completed and locked in the database. Please log in."
            });
        }

        const rawUsername = String(req.body?.username || "").trim().toLowerCase();
        const password = String(req.body?.password || "");

        if (!rawUsername || !/^[a-z0-9._-]{3,32}$/.test(rawUsername)) {
            return res.status(400).json({
                error: "Super User ID must be 3-32 characters using only letters, numbers, dots, underscores, or hyphens."
            });
        }

        if (!password || password.length < 6) {
            return res.status(400).json({
                error: "Password must be at least 6 characters long."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const now = new Date().toISOString();

        const superUserRecord = {
            id: rawUsername,
            username: rawUsername,
            password_hash: hashedPassword,
            role: "super_admin",
            status: "active",
            created_at: now,
            updated_at: now
        };

        await db.setDoc("users", rawUsername, superUserRecord);

        const token = await new SignJWT({
            id: superUserRecord.id,
            username: superUserRecord.username,
            role: superUserRecord.role
        })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("24h")
        .sign(JWT_SECRET);

        setAuthCookie(req, res, token);

        try {
            await Promise.race([
                db.addDoc("audit_logs", {
                    action: "setup_super_user",
                    userId: superUserRecord.id,
                    role: "super_admin",
                    ip: req.ip
                }),
                new Promise((resolve) => setTimeout(resolve, 1200))
            ]);
        } catch {}

        res.status(201).json({
            success: true,
            token,
            user: {
                id: superUserRecord.id,
                username: superUserRecord.username,
                role: superUserRecord.role
            }
        });
    } catch (error: any) {
        console.error("[AUTH] First-time Super User setup error:", error);
        res.status(500).json({ error: "Failed to initialize Super User", details: error.message });
    }
});

// API: Login
const handleLogin = async (req: any, res: any) => {
    const { username, password } = req.body || {};
    
    if (!username || !password) {
        return res.status(400).json({ error: "Username and password required" });
    }

    try {
        console.log(`[AUTH] Attempting login for: ${username}`);
        const lowerUsername = username.toLowerCase();
        let userData: any = null;
        try {
            userData = await db.getDoc("users", lowerUsername);
        } catch (dbErr: any) {
            console.warn("[AUTH] Warning: DB fetch failed, using fallback logic if applicable. Error:", dbErr.message);
        }
        
        if (!userData) {
            console.warn(`[AUTH] User not found: ${username}`);
            return res.status(401).json({ error: "Invalid credentials" });
        }
        
        if (userData.status !== "active") {
            console.warn(`[AUTH] Account deactivated: ${username}`);
            return res.status(403).json({ error: "Account deactivated" });
        }

        const validPassword = await bcrypt.compare(password, userData.password_hash);
        if (!validPassword) {
            console.warn(`[AUTH] Password mismatch for user: ${username}`);
            return res.status(401).json({ error: "Invalid credentials" });
        }

        console.log(`[AUTH] Login successful: ${username}`);

        const effectiveRole = normalizeRole(userData.role, userData.username);
        const allowedUnits = normalizeAllowedUnits(userData.allowed_units, effectiveRole);

        // Create JWT token
        const token = await new SignJWT({
            id: userData.id,
            username: userData.username,
            role: effectiveRole,
            allowed_units: allowedUnits
        })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("24h")
        .sign(JWT_SECRET);

        setAuthCookie(req, res, token);

        try {
            await Promise.race([
                db.addDoc("audit_logs", {
                    action: "login",
                    userId: userData.id,
                    ip: req.ip
                }),
                new Promise((resolve) => setTimeout(resolve, 1200))
            ]);
        } catch (auditErr) {
            console.error("Audit log failed:", auditErr);
        }

        res.json({
            success: true,
            token,
            user: {
                id: userData.id,
                username: userData.username,
                role: effectiveRole,
                allowed_units: allowedUnits
            }
        });

    } catch (error: any) {
        console.error("Login Error:", error);
        
        // Check for common Turso errors to give better feedback
        let errorMessage = `[DB Mode: ${process.env.DATABASE_MODE || "sqlite"}] Internal server error`;
        if (error.message?.includes("404")) {
            errorMessage = `Database Connection Error (404). Possible causes:\n1. Your TURSO_DATABASE_URL is a dashboard browser URL instead of a connection URL.\n2. The database name or organization name in the URL is slightly wrong.\n\nOriginal error: ${error.message}`;
        } else if (error.message?.includes("unauthorized") || error.message?.includes("401")) {
            errorMessage = `Database Auth Error (401): Please check your TURSO_AUTH_TOKEN.\n\nOriginal error: ${error.message}`;
        } else if (error.message?.includes("fetch")) {
            errorMessage = `Database Network Error: Failed to reach the database server.\n\nOriginal error: ${error.message}`;
        }

        res.status(500).json({ 
            error: errorMessage,
            details: error.message 
        });
    }
};

app.post(["/api/login", "/api/auth/login"], handleLogin);

const handleLogout = (req: any, res: any) => {
    const isHttps = IS_PRODUCTION || Boolean(req.secure) || req.headers["x-forwarded-proto"] === "https";
    res.clearCookie("auth_token", {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? "none" : "lax",
        path: "/"
    });
    res.json({ success: true });
};

app.post(["/api/logout", "/api/auth/logout"], handleLogout);

app.get("/api/time", (req, res) => { res.json({ time: Date.now() }); });

const handleMe = (req: any, res: any) => {
    res.json({ user: req.user });
};

app.get(["/api/me", "/api/auth/me", "/api/auth/user"], authenticate, handleMe);

// User Management API
app.post("/api/admin/config/turso", authenticate, requireSuperAdmin, async (req, res) => {
    const { url, token } = req.body;
    if (!url || !token) return res.status(400).json({ error: "Missing fields" });

    try {
        process.env.TURSO_DATABASE_URL = url;
        process.env.TURSO_AUTH_TOKEN = token;
        
        res.cookie("turso_url", url, { httpOnly: true, secure: IS_PRODUCTION, sameSite: IS_PRODUCTION ? "none" : "lax", path: '/', maxAge: 1000 * 60 * 60 * 24 * 365 });
        res.cookie("turso_token", token, { httpOnly: true, secure: IS_PRODUCTION, sameSite: IS_PRODUCTION ? "none" : "lax", path: '/', maxAge: 1000 * 60 * 60 * 24 * 365 });

        db = getDatabase();
        dbSeedPromise = null;
        await getSeedPromise();
        
        res.json({ success: true, message: "Database credentials updated and verified." });
    } catch (e: any) {
        res.status(500).json({ error: "Failed to verify new credentials", details: e.message });
    }
});

// Host & System Info API (For Local PC, Raspberry Pi, LAN IPs, Google Drive Sync - Super Admin Only)
app.get("/api/system/host-info", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const networkInterfaces = os.networkInterfaces();
        const localIps: string[] = [];
        
        for (const interfaceName of Object.keys(networkInterfaces)) {
            const ifaceList = networkInterfaces[interfaceName];
            if (ifaceList) {
                for (const iface of ifaceList) {
                    if (iface.family === "IPv4" && !iface.internal) {
                        localIps.push(iface.address);
                    }
                }
            }
        }

        const isRaspberryPi = 
            os.arch().includes("arm") || 
            fs.existsSync("/etc/rpi-issue") || 
            fs.existsSync("/proc/device-tree/model");

        const localDbPath = path.resolve(process.env.LOCAL_DB_PATH || process.env.SQLITE_PATH || path.join(RUNTIME_DATA_ROOT, "erp_database.sqlite"));
        let dbFileExists = false;
        let dbFileSize = 0;
        try {
            if (fs.existsSync(localDbPath)) {
                dbFileExists = true;
                const stats = fs.statSync(localDbPath);
                dbFileSize = stats.size;
            }
        } catch (e) {}

        const backupDir = path.join(RUNTIME_DATA_ROOT, "gdrive_backups");
        let backupCount = 0;
        try {
            if (fs.existsSync(backupDir)) {
                backupCount = fs.readdirSync(backupDir).filter(f => f.endsWith(".json")).length;
            }
        } catch (e) {}

        let publicOnlineUrl = process.env.PUBLIC_ONLINE_URL || process.env.CLOUDFLARE_TUNNEL_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
        const onlineConfigPath = path.join(RUNTIME_DATA_ROOT, "online_config.json");
        if (!publicOnlineUrl && fs.existsSync(onlineConfigPath)) {
            try {
                const conf = JSON.parse(fs.readFileSync(onlineConfigPath, "utf-8"));
                publicOnlineUrl = conf.publicUrl || "";
            } catch (e) {}
        }

        const parquetDir = path.resolve(process.env.PARQUET_DIR || path.join(RUNTIME_DATA_ROOT, "parquet"));
        let parquetFiles: { filename: string; table: string; sizeBytes: number; updatedAt: string }[] = [];
        let parquetTotalBytes = 0;
        try {
            if (fs.existsSync(parquetDir)) {
                for (const file of fs.readdirSync(parquetDir).filter(f => f.endsWith(".parquet"))) {
                    const stats = fs.statSync(path.join(parquetDir, file));
                    parquetTotalBytes += stats.size;
                    parquetFiles.push({
                        filename: file,
                        table: file.replace(/\.parquet$/, ""),
                        sizeBytes: stats.size,
                        updatedAt: stats.mtime.toISOString()
                    });
                }
            }
        } catch (e) {}

        res.json({
            hostname: os.hostname(),
            platform: os.platform(),
            arch: os.arch(),
            nodeVersion: process.version,
            isRaspberryPi,
            localIps,
            port: PORT,
            dbMode: process.env.DATABASE_MODE || "local",
            localDbPath,
            parquetDir,
            parquetFiles,
            parquetTotalBytes,
            dbFileExists,
            dbFileSize,
            backupCount,
            gdriveSyncPath: process.env.GDRIVE_DB_PATH || "",
            publicOnlineUrl,
            timestamp: Date.now()
        });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch host info", details: error.message });
    }
});

// Public Online URL Management (For Cloudflare Tunnel, Vercel, Custom Domains - Super Admin Only)
app.get("/api/system/public-url", authenticate, requireSuperAdmin, (req, res) => {
    let publicOnlineUrl = process.env.PUBLIC_ONLINE_URL || process.env.CLOUDFLARE_TUNNEL_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
    const onlineConfigPath = path.join(RUNTIME_DATA_ROOT, "online_config.json");
    if (!publicOnlineUrl && fs.existsSync(onlineConfigPath)) {
        try {
            const conf = JSON.parse(fs.readFileSync(onlineConfigPath, "utf-8"));
            publicOnlineUrl = conf.publicUrl || "";
        } catch (e) {}
    }
    res.json({ publicUrl: publicOnlineUrl });
});

app.post("/api/system/public-url", authenticate, requireSuperAdmin, (req, res) => {
    try {
        const { publicUrl } = req.body;
        const onlineConfigPath = path.join(RUNTIME_DATA_ROOT, "online_config.json");
        fs.mkdirSync(path.dirname(onlineConfigPath), { recursive: true });
        const cleanUrl = (publicUrl || "").trim();
        fs.writeFileSync(onlineConfigPath, JSON.stringify({ publicUrl: cleanUrl, updatedAt: new Date().toISOString() }, null, 2), "utf-8");
        process.env.PUBLIC_ONLINE_URL = cleanUrl;
        res.json({ success: true, publicUrl: cleanUrl });
    } catch (err: any) {
        res.status(500).json({ error: "Failed to save public URL", details: err.message });
    }
});

// Check Online and Cloud Database Connectivity
app.get("/api/system/check-online", authenticate, async (req, res) => {
    try {
        const isTursoCloud = (process.env.DATABASE_MODE || "").toLowerCase() === "turso";
        res.json({
            online: true,
            dbMode: process.env.DATABASE_MODE || "local",
            isTursoCloud,
            serverTime: new Date().toISOString()
        });
    } catch (e: any) {
        res.status(500).json({ online: false, error: e.message });
    }
});

// Database Mode Switcher (Local SQLite, Google Drive Sync, Turso, Apache Parquet, Memory - Super Admin Only)
app.post("/api/admin/config/db-mode", authenticate, requireSuperAdmin, async (req, res) => {
    const { mode, localPath, parquetDir } = req.body;
    if (!mode) return res.status(400).json({ error: "Database mode is required" });

    try {
        // When switching into Apache Parquet mode, automatically sync current data into .parquet files if target is empty
        if (mode.toLowerCase() === "parquet") {
            const targetParquetDir = path.resolve(parquetDir || (localPath && !localPath.endsWith(".sqlite") ? localPath : "") || process.env.PARQUET_DIR || path.join(RUNTIME_DATA_ROOT, "parquet"));
            fs.mkdirSync(targetParquetDir, { recursive: true });
            process.env.PARQUET_DIR = targetParquetDir;
            res.cookie("parquet_dir", targetParquetDir, { httpOnly: true, secure: IS_PRODUCTION, sameSite: IS_PRODUCTION ? "none" : "lax", path: '/', maxAge: 1000 * 60 * 60 * 24 * 365 });

            const existingFiles = fs.existsSync(targetParquetDir) ? fs.readdirSync(targetParquetDir).filter(f => f.endsWith(".parquet")) : [];
            if (existingFiles.length === 0) {
                const cols = ["users", "erp_orders", "daily_logs", "buyer_data_bank", "audit_logs", "wash_mc_load_plans"];
                for (const col of cols) {
                    const docs = await db.getDocs(col).catch(() => []);
                    if (docs.length > 0 || col === "users") {
                        await writeParquetFileAtomic(path.join(targetParquetDir, `${col}.parquet`), docs, { codec: "SNAPPY", tableName: col });
                    }
                }
            }
        }

        process.env.DATABASE_MODE = mode;
        res.cookie("db_mode", mode, { httpOnly: true, secure: IS_PRODUCTION, sameSite: IS_PRODUCTION ? "none" : "lax", path: '/', maxAge: 1000 * 60 * 60 * 24 * 365 });

        if (localPath && mode.toLowerCase() !== "parquet") {
            process.env.LOCAL_DB_PATH = localPath;
            process.env.SQLITE_PATH = localPath;
            process.env.GDRIVE_DB_PATH = localPath;
            res.cookie("local_db_path", localPath, { httpOnly: true, secure: IS_PRODUCTION, sameSite: IS_PRODUCTION ? "none" : "lax", path: '/', maxAge: 1000 * 60 * 60 * 24 * 365 });
        }

        db = getDatabase();
        dbSeedPromise = null;
        await getSeedPromise();

        res.json({ 
            success: true, 
            message: `Database switched to ${mode.toUpperCase()} mode successfully.`,
            mode,
            localPath: process.env.LOCAL_DB_PATH || path.join(RUNTIME_DATA_ROOT, "erp_database.sqlite"),
            parquetDir: process.env.PARQUET_DIR || path.join(RUNTIME_DATA_ROOT, "parquet")
        });
    } catch (e: any) {
        res.status(500).json({ error: "Failed to switch database mode", details: e.message });
    }
});

// Full Database Export (For 15 GB Google Drive Backup or Local Archiving)
app.get("/api/backup/export", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Full cross-module JSON export is restricted to Super Admin. Use Module-Filtered MS Access Backup instead." });
        }
        console.log(`[BACKUP] Export initiated by user: ${req.user.username}`);
        const [orders, logs, buyers, usersRaw, audit] = await Promise.all([
            db.getDocs("erp_orders").catch(() => []),
            db.getDocs("daily_logs").catch(() => []),
            db.getDocs("buyer_data_bank").catch(() => []),
            db.getDocs("users").catch(() => []),
            db.getDocs("audit_logs").catch(() => [])
        ]);

        const users = usersRaw.map(({ password_hash: _pw, ...safeUser }: any) => safeUser);

        const backupPayload = {
            app: "ERP SYSTEM",
            version: "2.5.0",
            exported_at: new Date().toISOString(),
            exported_by: req.user.username,
            counts: {
                erp_orders: orders.length,
                daily_logs: logs.length,
                buyer_data_bank: buyers.length,
                users: users.length,
                audit_logs: audit.length
            },
            data: {
                erp_orders: orders,
                daily_logs: logs,
                buyer_data_bank: buyers,
                users: users,
                audit_logs: audit
            }
        };

        const filename = `erp_system_backup_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Content-Type", "application/json");
        res.send(JSON.stringify(backupPayload, null, 2));
    } catch (error: any) {
        console.error("[BACKUP] Export failed:", error);
        res.status(500).json({ error: "Failed to generate database export", details: error.message });
    }
});

// Microsoft Access Module-Based Filtered Backup Preview
app.post("/api/backup/access/preview", authenticate, async (req: any, res) => {
    try {
        const { modules, tableNames, search, status, dateFrom, dateTo, includeEmptyTables } = req.body || {};
        const { preview } = await collectModuleFilteredAccessBackup(db, req.user, {
            modules: Array.isArray(modules) ? modules : undefined,
            tableNames: Array.isArray(tableNames) ? tableNames : undefined,
            search: typeof search === "string" ? search : "",
            status: typeof status === "string" ? status : "ALL",
            dateFrom: typeof dateFrom === "string" ? dateFrom : "",
            dateTo: typeof dateTo === "string" ? dateTo : "",
            includeEmptyTables: includeEmptyTables !== false
        });
        res.json(preview);
    } catch (error: any) {
        console.error("[ACCESS BACKUP] Preview failed:", error);
        res.status(500).json({ error: "Failed to build Microsoft Access backup preview", details: error.message });
    }
});

// Microsoft Access Module-Based Filtered Backup Download (.xml, .xlsx, .sql, .ps1 native .accdb builder)
app.post("/api/backup/access/download", authenticate, async (req: any, res) => {
    try {
        const {
            format = "xml",
            modules,
            tableNames,
            search,
            status,
            dateFrom,
            dateTo,
            includeEmptyTables
        } = req.body || {};

        const validFormats: AccessExportFormat[] = ["xml", "xlsx", "sql", "accdb-ps1"];
        const exportFormat: AccessExportFormat = validFormats.includes(format) ? format : "xml";

        const { tables, preview } = await collectModuleFilteredAccessBackup(db, req.user, {
            modules: Array.isArray(modules) ? modules : undefined,
            tableNames: Array.isArray(tableNames) ? tableNames : undefined,
            search: typeof search === "string" ? search : "",
            status: typeof status === "string" ? status : "ALL",
            dateFrom: typeof dateFrom === "string" ? dateFrom : "",
            dateTo: typeof dateTo === "string" ? dateTo : "",
            includeEmptyTables: includeEmptyTables !== false
        });

        const scopeLabel =
            preview.selectedModules.length === preview.authorizedModules.length && preview.selectedModules.length > 1
                ? "ALL_MODULES"
                : preview.selectedModules.map((m) => m.replace(/[^a-z0-9]/gi, "")).join("_").toUpperCase();
        const stamp = `${scopeLabel}_${new Date().toISOString().slice(0, 10)}`;

        if (exportFormat === "xml") {
            const xmlContent = buildAccessXmlPackage(tables, preview);
            res.setHeader("Content-Type", "application/xml; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="ERP_SYSTEM_MSAccess_${stamp}.xml"`);
            return res.send(xmlContent);
        }

        if (exportFormat === "sql") {
            const sqlContent = buildAccessSqlScript(tables, preview);
            res.setHeader("Content-Type", "application/sql; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="ERP_SYSTEM_MSAccess_${stamp}.sql"`);
            return res.send(sqlContent);
        }

        if (exportFormat === "accdb-ps1") {
            const ps1Content = buildAccessAccdbPowerShell(tables, preview, stamp);
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="Build_ERP_SYSTEM_${stamp}.ps1"`);
            return res.send(ps1Content);
        }

        // Default / xlsx multi-table Access workbook
        const xlsxBuffer = buildAccessExcelBuffer(tables, preview);
        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader("Content-Disposition", `attachment; filename="ERP_SYSTEM_MSAccess_${stamp}.xlsx"`);
        return res.send(xlsxBuffer);
    } catch (error: any) {
        console.error("[ACCESS BACKUP] Download failed:", error);
        res.status(500).json({ error: "Failed to generate Microsoft Access backup", details: error.message });
    }
});

// Full MySQL / MariaDB SQL Dump for XAMPP, PC & Oracle Cloud Ubuntu MySQL
app.get("/api/backup/export-sql", authenticate, async (req: any, res) => {
    try {
        console.log(`[BACKUP] SQL Export initiated by user: ${req.user.username}`);
        const [orders, logs, buyers, users] = await Promise.all([
            db.getDocs("erp_orders").catch(() => []),
            db.getDocs("daily_logs").catch(() => []),
            db.getDocs("buyer_data_bank").catch(() => []),
            db.getDocs("users").catch(() => [])
        ]);

        const escapeSql = (val: any) => {
            if (val === null || val === undefined) return "NULL";
            if (typeof val === "number") return val;
            if (typeof val === "boolean") return val ? 1 : 0;
            if (typeof val === "object") val = JSON.stringify(val);
            return `'${String(val).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
        };

        const lines: string[] = [
            `-- ========================================================`,
            `-- ERP SYSTEM - Complete MySQL Database Dump`,
            `-- Target: XAMPP / Laragon (PC) & Oracle Cloud Ubuntu MySQL`,
            `-- Generated at: ${new Date().toISOString()}`,
            `-- Exported by: ${req.user.username}`,
            `-- ========================================================\n`,
            `CREATE DATABASE IF NOT EXISTS \`erp_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`,
            `USE \`erp_db\`;\n`,
            `SET FOREIGN_KEY_CHECKS = 0;\n`,
            
            `-- Table: erp_orders`,
            `DROP TABLE IF EXISTS \`erp_orders\`;`,
            `CREATE TABLE \`erp_orders\` (`,
            `  \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,`,
            `  \`buyer\` VARCHAR(128) NULL,`,
            `  \`file_no\` VARCHAR(128) NULL,`,
            `  \`style_no\` VARCHAR(128) NULL,`,
            `  \`order_qty\` INT DEFAULT 0,`,
            `  \`wash_type\` VARCHAR(128) NULL,`,
            `  \`sew_floor\` VARCHAR(64) NULL,`,
            `  \`status\` VARCHAR(64) DEFAULT 'Running',`,
            `  \`color\` VARCHAR(64) NULL,`,
            `  \`erp_date\` VARCHAR(64) NULL,`,
            `  \`erp_ship_date\` VARCHAR(64) NULL,`,
            `  \`cpl_qty_kg\` DECIMAL(10,2) DEFAULT 0,`,
            `  \`item\` VARCHAR(128) NULL,`,
            `  \`plan\` VARCHAR(128) NULL,`,
            `  \`remarks\` TEXT NULL,`,
            `  \`created_at\` VARCHAR(64) NULL,`,
            `  \`updated_at\` VARCHAR(64) NULL,`,
            `  \`custom_values\` LONGTEXT NULL`,
            `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`
        ];

        if (orders.length > 0) {
            lines.push(`-- Data for erp_orders (${orders.length} rows)`);
            for (const o of orders) {
                lines.push(
                    `INSERT INTO \`erp_orders\` (\`id\`, \`buyer\`, \`file_no\`, \`style_no\`, \`order_qty\`, \`wash_type\`, \`sew_floor\`, \`status\`, \`color\`, \`erp_date\`, \`erp_ship_date\`, \`cpl_qty_kg\`, \`item\`, \`plan\`, \`remarks\`, \`created_at\`, \`updated_at\`, \`custom_values\`) VALUES (${escapeSql(o.id)}, ${escapeSql(o.buyer)}, ${escapeSql(o.file_no)}, ${escapeSql(o.style_no)}, ${o.order_qty || 0}, ${escapeSql(o.wash_type)}, ${escapeSql(o.sew_floor)}, ${escapeSql(o.status || 'Running')}, ${escapeSql(o.color)}, ${escapeSql(o.erp_date)}, ${escapeSql(o.erp_ship_date)}, ${o.cpl_qty_kg || 0}, ${escapeSql(o.item)}, ${escapeSql(o.plan)}, ${escapeSql(o.remarks)}, ${escapeSql(o.created_at)}, ${escapeSql(o.updated_at)}, ${escapeSql(o.custom_values)});`
                );
            }
            lines.push("");
        }

        lines.push(
            `-- Table: daily_logs`,
            `DROP TABLE IF EXISTS \`daily_logs\`;`,
            `CREATE TABLE \`daily_logs\` (`,
            `  \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,`,
            `  \`erp_order\` VARCHAR(64) NULL,`,
            `  \`log_date\` VARCHAR(64) NULL,`,
            `  \`received_qty\` INT DEFAULT 0,`,
            `  \`delivered_qty\` INT DEFAULT 0,`,
            `  \`unit\` VARCHAR(32) DEFAULT 'Pcs',`,
            `  \`ready_for_delivery_qty\` INT DEFAULT 0,`,
            `  \`remarks\` TEXT NULL,`,
            `  \`created_by\` VARCHAR(64) NULL,`,
            `  \`created_at\` VARCHAR(64) NULL`,
            `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`
        );

        if (logs.length > 0) {
            lines.push(`-- Data for daily_logs (${logs.length} rows)`);
            for (const l of logs) {
                lines.push(
                    `INSERT INTO \`daily_logs\` (\`id\`, \`erp_order\`, \`log_date\`, \`received_qty\`, \`delivered_qty\`, \`unit\`, \`ready_for_delivery_qty\`, \`remarks\`, \`created_by\`, \`created_at\`) VALUES (${escapeSql(l.id)}, ${escapeSql(l.erp_order)}, ${escapeSql(l.log_date)}, ${l.received_qty || 0}, ${l.delivered_qty || 0}, ${escapeSql(l.unit || 'Pcs')}, ${l.ready_for_delivery_qty || 0}, ${escapeSql(l.remarks)}, ${escapeSql(l.created_by)}, ${escapeSql(l.created_at)});`
                );
            }
            lines.push("");
        }

        lines.push(
            `-- Table: buyer_data_bank`,
            `DROP TABLE IF EXISTS \`buyer_data_bank\`;`,
            `CREATE TABLE \`buyer_data_bank\` (`,
            `  \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,`,
            `  \`buyer\` VARCHAR(128) NULL,`,
            `  \`file_no\` VARCHAR(128) NULL,`,
            `  \`style_no\` VARCHAR(128) NULL,`,
            `  \`order_qty\` INT DEFAULT 0,`,
            `  \`archived_at\` VARCHAR(64) NULL,`,
            `  \`total_received\` INT DEFAULT 0,`,
            `  \`total_delivered\` INT DEFAULT 0,`,
            `  \`custom_values\` LONGTEXT NULL`,
            `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`
        );

        if (buyers.length > 0) {
            lines.push(`-- Data for buyer_data_bank (${buyers.length} rows)`);
            for (const b of buyers) {
                lines.push(
                    `INSERT INTO \`buyer_data_bank\` (\`id\`, \`buyer\`, \`file_no\`, \`style_no\`, \`order_qty\`, \`archived_at\`, \`total_received\`, \`total_delivered\`, \`custom_values\`) VALUES (${escapeSql(b.id)}, ${escapeSql(b.buyer)}, ${escapeSql(b.file_no)}, ${escapeSql(b.style_no)}, ${b.order_qty || 0}, ${escapeSql(b.archived_at)}, ${b.total_received || 0}, ${b.total_delivered || 0}, ${escapeSql(b.custom_values)});`
                );
            }
            lines.push("");
        }

        lines.push(
            `-- Table: users`,
            `DROP TABLE IF EXISTS \`users\`;`,
            `CREATE TABLE \`users\` (`,
            `  \`id\` VARCHAR(64) NOT NULL PRIMARY KEY,`,
            `  \`username\` VARCHAR(64) UNIQUE,`,
            `  \`password_hash\` VARCHAR(255) NULL,`,
            `  \`role\` VARCHAR(64) DEFAULT 'viewer',`,
            `  \`allowed_units\` TEXT NULL,`,
            `  \`status\` VARCHAR(32) DEFAULT 'active',`,
            `  \`created_at\` VARCHAR(64) NULL`,
            `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`
        );

        if (users.length > 0) {
            lines.push(`-- Data for users (${users.length} rows)`);
            for (const u of users) {
                const unitsJson = Array.isArray(u.allowed_units) ? JSON.stringify(u.allowed_units) : (u.allowed_units ?? null);
                lines.push(
                    `INSERT INTO \`users\` (\`id\`, \`username\`, \`password_hash\`, \`role\`, \`allowed_units\`, \`status\`, \`created_at\`) VALUES (${escapeSql(u.id)}, ${escapeSql(u.username)}, ${escapeSql(u.password_hash)}, ${escapeSql(u.role)}, ${escapeSql(unitsJson)}, ${escapeSql(u.status)}, ${escapeSql(u.created_at)});`
                );
            }
            lines.push("");
        }

        lines.push(`SET FOREIGN_KEY_CHECKS = 1;`);
        lines.push(`-- Dump completed on ${new Date().toISOString()}`);

        const filename = `erp_db_${new Date().toISOString().replace(/[:.]/g, "-")}.sql`;
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Content-Type", "application/sql");
        res.send(lines.join("\n"));
    } catch (error: any) {
        console.error("[BACKUP] SQL Export failed:", error);
        res.status(500).json({ error: "Failed to generate SQL database dump", details: error.message });
    }
});

// Restore Database from Snapshot
app.post("/api/backup/restore", authenticate, authorize(["admin"]), upload.single("file"), async (req: any, res) => {
    try {
        let backupPayload: any = null;

        if (req.file) {
            const fileContent = req.file.buffer.toString("utf-8");
            backupPayload = JSON.parse(fileContent);
        } else if (req.body.backupData) {
            backupPayload = typeof req.body.backupData === "string" 
                ? JSON.parse(req.body.backupData) 
                : req.body.backupData;
        }

        if (!backupPayload || !backupPayload.data) {
            return res.status(400).json({ error: "Invalid backup format. Missing 'data' object." });
        }

        const counts: any = {};
        const collections = ["erp_orders", "daily_logs", "buyer_data_bank", "users", "audit_logs"];

        for (const col of collections) {
            const records = backupPayload.data[col];
            if (Array.isArray(records)) {
                let colCount = 0;
                for (const item of records) {
                    if (item && item.id) {
                        // Protect existing Super User accounts from accidental overwrite during restore
                        if (col === "users") {
                            const existingTarget = await db.getDoc("users", String(item.id).toLowerCase()).catch(() => null);
                            if (existingTarget && isSuperAdminUser(existingTarget)) {
                                continue;
                            }
                        }
                        await db.setDoc(col, item.id, item);
                        colCount++;
                    }
                }
                counts[col] = colCount;
            }
        }

        // Save record into system_backups
        try {
            await db.addDoc("system_backups", {
                filename: req.file ? req.file.originalname : "direct_restore.json",
                action: "restore",
                restored_by: req.user.username,
                counts: JSON.stringify(counts),
                created_at: new Date().toISOString()
            });
        } catch (e) {}

        res.json({
            success: true,
            message: "Database successfully restored from snapshot.",
            restoredCounts: counts
        });
    } catch (error: any) {
        console.error("[BACKUP] Restore error:", error);
        res.status(500).json({ error: "Failed to restore database", details: error.message });
    }
});

// Google Drive Cloud Sync Trigger & Auto Snapshot
app.post("/api/backup/gdrive/sync", authenticate, async (req: any, res) => {
    try {
        const backupDir = path.join(RUNTIME_DATA_ROOT, "gdrive_backups");
        if (!fs.existsSync(backupDir)) {
            fs.mkdirSync(backupDir, { recursive: true });
        }

        const [orders, logs, buyers, users] = await Promise.all([
            db.getDocs("erp_orders").catch(() => []),
            db.getDocs("daily_logs").catch(() => []),
            db.getDocs("buyer_data_bank").catch(() => []),
            db.getDocs("users").catch(() => [])
        ]);

        const timestampStr = new Date().toISOString().replace(/[:.]/g, "-");
        const filename = `inctl_erp_gdrive_snapshot_${timestampStr}.json`;
        const filePath = path.join(backupDir, filename);

        const snapshot = {
            app: "ERP SYSTEM",
            version: "2.5.0",
            target: "Google Drive Cloud 15GB Backup",
            timestamp: new Date().toISOString(),
            synced_by: req.user.username,
            counts: {
                erp_orders: orders.length,
                daily_logs: logs.length,
                buyer_data_bank: buyers.length,
                users: users.length
            },
            data: {
                erp_orders: orders,
                daily_logs: logs,
                buyer_data_bank: buyers,
                users: users
            }
        };

        const jsonContent = JSON.stringify(snapshot, null, 2);
        fs.writeFileSync(filePath, jsonContent, "utf-8");
        const fileSize = Buffer.byteLength(jsonContent);

        // If custom Google Drive local sync directory is configured (e.g. G:\My Drive\... or /mnt/gdrive/...)
        const gdrivePath = process.env.GDRIVE_DB_PATH || req.body.targetFolder;
        let syncedToExternalFolder = false;
        if (gdrivePath) {
            try {
                const targetDir = path.resolve(gdrivePath);
                if (fs.existsSync(targetDir)) {
                    fs.writeFileSync(path.join(targetDir, filename), jsonContent, "utf-8");
                    syncedToExternalFolder = true;
                }
            } catch (extErr: any) {
                console.warn("[BACKUP] Notice: external drive sync directory skipped:", extErr.message);
            }
        }

        // Record in system_backups
        try {
            await db.addDoc("system_backups", {
                filename,
                size_bytes: fileSize,
                record_counts: JSON.stringify(snapshot.counts),
                storage_target: syncedToExternalFolder ? `Google Drive (${gdrivePath})` : "Local Snapshot Archive",
                created_at: new Date().toISOString()
            });
        } catch (e) {}

        res.json({
            success: true,
            filename,
            sizeBytes: fileSize,
            syncedToExternalFolder,
            counts: snapshot.counts,
            message: `Snapshot successfully saved (${(fileSize / 1024).toFixed(1)} KB). Ready for Google Drive storage.`
        });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to create Google Drive snapshot", details: error.message });
    }
});

// List Historical Backups
app.get("/api/backup/list", authenticate, async (req, res) => {
    try {
        const backupDir = path.join(RUNTIME_DATA_ROOT, "gdrive_backups");
        const backups: any[] = [];

        if (fs.existsSync(backupDir)) {
            const files = fs.readdirSync(backupDir).filter(f => f.endsWith(".json"));
            for (const file of files) {
                try {
                    const stats = fs.statSync(path.join(backupDir, file));
                    backups.push({
                        filename: file,
                        sizeBytes: stats.size,
                        createdAt: stats.mtime.toISOString(),
                        type: "local_snapshot"
                    });
                } catch (e) {}
            }
        }

        // Sort latest first
        backups.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        res.json({ backups });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to list backups" });
    }
});

// Apache Parquet Columnar Storage & Live CSV vs Parquet Benchmark Stats
const PARQUET_TABLES = ["erp_orders", "daily_logs", "buyer_data_bank", "users", "wash_mc_load_plans", "audit_logs"] as const;

app.get("/api/backup/parquet/stats", authenticate, async (req: any, res) => {
    try {
        const parquetDir = path.resolve(process.env.PARQUET_DIR || path.join(RUNTIME_DATA_ROOT, "parquet"));
        const tableStats = await Promise.all(
            PARQUET_TABLES.map(async (table) => {
                const rows = await db.getDocs(table).catch(() => []);
                const stats = await benchmarkParquetVsCsv(table, rows);
                const diskPath = path.join(parquetDir, `${table}.parquet`);
                const savedOnDisk = fs.existsSync(diskPath);
                const diskBytes = savedOnDisk ? fs.statSync(diskPath).size : 0;
                const diskUpdatedAt = savedOnDisk ? fs.statSync(diskPath).mtime.toISOString() : null;
                return {
                    ...stats,
                    savedOnDisk,
                    diskBytes,
                    diskUpdatedAt
                };
            })
        );

        const totals = tableStats.reduce(
            (acc, s) => {
                acc.totalRows += s.rowCount;
                acc.csvBytes += s.csvBytes;
                acc.jsonBytes += s.jsonBytes;
                acc.parquetSnappyBytes += s.parquetSnappyBytes;
                acc.parquetGzipBytes += s.parquetGzipBytes;
                acc.diskBytes += s.diskBytes;
                acc.csvParseMs += s.csvParseMs;
                acc.parquetReadMs += s.parquetReadMs;
                return acc;
            },
            { totalRows: 0, csvBytes: 0, jsonBytes: 0, parquetSnappyBytes: 0, parquetGzipBytes: 0, diskBytes: 0, csvParseMs: 0, parquetReadMs: 0 }
        );

        const bestParquetTotal = Math.min(totals.parquetSnappyBytes, totals.parquetGzipBytes) || totals.parquetSnappyBytes;
        const overallCompressionVsCsv = totals.csvBytes > 0 && bestParquetTotal > 0 ? Number((totals.csvBytes / bestParquetTotal).toFixed(2)) : 1;
        const overallSpaceSavedPercent = totals.csvBytes > 0 ? Number(Math.max(0, ((totals.csvBytes - bestParquetTotal) / totals.csvBytes) * 100).toFixed(1)) : 0;
        const overallSpeedup = totals.parquetReadMs > 0 ? Number(Math.max(1, totals.csvParseMs / totals.parquetReadMs).toFixed(1)) : 1;

        res.json({
            parquetDir,
            tables: tableStats,
            summary: {
                ...totals,
                overallCompressionVsCsv,
                overallSpaceSavedPercent,
                overallSpeedup: Number(overallSpeedup)
            }
        });
    } catch (error: any) {
        console.error("[PARQUET] Stats error:", error);
        res.status(500).json({ error: "Failed to compute Parquet storage stats", details: error.message });
    }
});

// Sync All ERP Tables into Compressed .parquet Columnar Vault
app.post("/api/backup/parquet/sync", authenticate, async (req: any, res) => {
    try {
        const codecInput = String(req.body?.codec || "GZIP").toUpperCase();
        const codec: ParquetCodec = codecInput === "SNAPPY" || codecInput === "UNCOMPRESSED" ? codecInput : "GZIP";
        const customFolder = req.body?.targetFolder ? path.resolve(String(req.body.targetFolder)) : "";
        const parquetDir = path.resolve(process.env.PARQUET_DIR || path.join(RUNTIME_DATA_ROOT, "parquet"));
        fs.mkdirSync(parquetDir, { recursive: true });

        const results: { table: string; filename: string; rows: number; csvBytes: number; parquetBytes: number; savedPercent: number }[] = [];

        for (const table of PARQUET_TABLES) {
            const rows = await db.getDocs(table).catch(() => []);
            const filePath = path.join(parquetDir, `${table}.parquet`);
            const parquetBytes = await writeParquetFileAtomic(filePath, rows, { codec, tableName: table });
            const stats = await benchmarkParquetVsCsv(table, rows);

            if (customFolder && fs.existsSync(customFolder)) {
                try {
                    await writeParquetFileAtomic(path.join(customFolder, `${table}.parquet`), rows, { codec, tableName: table });
                } catch {}
            }

            results.push({
                table,
                filename: `${table}.parquet`,
                rows: rows.length,
                csvBytes: stats.csvBytes,
                parquetBytes,
                savedPercent: stats.csvBytes > 0 ? Number(Math.max(0, ((stats.csvBytes - parquetBytes) / stats.csvBytes) * 100).toFixed(1)) : 0
            });
        }

        const totalParquetBytes = results.reduce((s, r) => s + r.parquetBytes, 0);
        const totalCsvBytes = results.reduce((s, r) => s + r.csvBytes, 0);

        res.json({
            success: true,
            codec,
            parquetDir,
            results,
            totalParquetBytes,
            totalCsvBytes,
            message: `Saved ${results.length} tables into Apache Parquet (${codec}) — ${(totalParquetBytes / 1024).toFixed(1)} KB total!`
        });
    } catch (error: any) {
        console.error("[PARQUET] Sync error:", error);
        res.status(500).json({ error: "Failed to sync data to Apache Parquet", details: error.message });
    }
});

// Download Any ERP Table directly as an Apache Parquet (.parquet) Columnar File
app.get("/api/backup/parquet/export/:table", authenticate, async (req: any, res) => {
    try {
        const table = String(req.params.table || "").replace(/[^a-zA-Z0-9_-]/g, "_");
        if (!PARQUET_TABLES.includes(table as any)) {
            return res.status(400).json({ error: `Unsupported table "${table}"` });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkCollectionAccess(userId, table, { accessType: "read", db, userHint: req.user });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const codecInput = String(req.query?.codec || "GZIP").toUpperCase();
        const codec: ParquetCodec = codecInput === "SNAPPY" || codecInput === "UNCOMPRESSED" ? codecInput : "GZIP";

        const rows = await db.getDocs(table).catch(() => []);
        const parquetBuffer = buildParquetBuffer(rows, { codec, tableName: table });
        const filename = `${table}_${new Date().toISOString().slice(0, 10)}.parquet`;

        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Content-Type", "application/vnd.apache.parquet");
        res.send(parquetBuffer);
    } catch (error: any) {
        console.error("[PARQUET] Export error:", error);
        res.status(500).json({ error: "Failed to export .parquet file", details: error.message });
    }
});

// Restore / Import a .parquet File Directly into the ERP Database
app.post("/api/backup/parquet/restore", authenticate, authorize(["admin"]), upload.single("file"), async (req: any, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No .parquet file uploaded" });
        }
        const table = String(req.body?.table || "").replace(/[^a-zA-Z0-9_-]/g, "_");
        if (!PARQUET_TABLES.includes(table as any)) {
            return res.status(400).json({ error: `Invalid target table "${table}"` });
        }

        const { rows, readTimeMs } = await readParquetBuffer(req.file.buffer);
        let restored = 0;

        for (const item of rows) {
            if (item && item.id) {
                if (table === "users") {
                    const existingTarget = await db.getDoc("users", String(item.id).toLowerCase()).catch(() => null);
                    if (existingTarget && isSuperAdminUser(existingTarget)) continue;
                }
                await db.setDoc(table, String(item.id), item);
                restored++;
            }
        }

        res.json({
            success: true,
            table,
            restoredCount: restored,
            readTimeMs,
            message: `Restored ${restored} records into "${table}" from Apache Parquet in ${readTimeMs}ms!`
        });
    } catch (error: any) {
        console.error("[PARQUET] Restore error:", error);
        res.status(500).json({ error: "Failed to parse or restore .parquet file", details: error.message });
    }
});

// ============================================================================
// ROWZERO STUDIO — LIVE RBAC-SCOPED ERP DATASETS API
// ============================================================================
app.get("/api/rowzero/datasets", authenticate, async (req: any, res) => {
    try {
        const datasets = await listRowZeroDatasetsForUser(db, req.user);
        res.json({ datasets, generatedAt: new Date().toISOString() });
    } catch (error: any) {
        console.error("[ROWZERO] Dataset list error:", error);
        res.status(500).json({ error: "Failed to list RowZero ERP datasets" });
    }
});

app.get("/api/rowzero/dataset/:key", authenticate, async (req: any, res) => {
    try {
        const key = String(req.params.key || "").trim();
        if (!/^[a-z0-9_-]{2,64}$/.test(key)) {
            return res.status(400).json({ error: "Invalid dataset key" });
        }
        const loaded = await loadRowZeroDatasetForUser(db, req.user, key);
        if (!loaded) {
            return res.status(404).json({ error: "Dataset not found or access restricted to authorized units" });
        }
        res.json(loaded);
    } catch (error: any) {
        console.error("[ROWZERO] Dataset load error:", error);
        res.status(500).json({ error: "Failed to load ERP dataset" });
    }
});

app.get("/api/rowzero/status", authenticate, async (_req: any, res) => {
    const cfg = readRowZeroApiEnv(process.env);
    res.json({
        isApiConfigured: cfg.isApiConfigured,
        baseUrl: cfg.baseUrl,
        supportedFormats: ["PARQUET", "JSONL", "CSV", "TSV", "XLSX", "JSON"],
    });
});

app.get("/api/rowzero/presets", authenticate, async (_req: any, res) => {
    res.json({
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

app.post("/api/rowzero/import-api", authenticate, async (req: any, res) => {
    try {
        const mode = String(req.body?.mode || "preset") as "workbook" | "url" | "preset";
        if (mode !== "workbook" && mode !== "url" && mode !== "preset") {
            return res.status(400).json({ error: "Invalid import mode" });
        }
        const env = readRowZeroApiEnv(process.env);
        const dataset = await fetchExternalRowZeroDataset({
            mode,
            workbookId: req.body?.workbookId,
            tableId: req.body?.tableId,
            remoteUrl: req.body?.remoteUrl,
            presetId: req.body?.presetId,
            env,
        });
        res.json(dataset);
    } catch (error: any) {
        res.status(400).json({ error: error?.message || "Failed to import dataset via RowZero API" });
    }
});

app.post("/api/rowzero/commit-erp", authenticate, async (req: any, res) => {
    try {
        const targetTable = String(req.body?.targetTable || "rowzero_imported_datasets") as any;
        const datasetName = String(req.body?.datasetName || "RowZero_Imported_Dataset").trim().slice(0, 100);
        const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
        const columns = Array.isArray(req.body?.columns) ? req.body.columns : [];
        const result = await commitRowZeroDatasetToErp({
            db,
            user: req.user,
            targetTable,
            datasetName,
            rows,
            columns,
        });
        res.status(201).json(result);
    } catch (error: any) {
        const msg = String(error?.message || "Failed to commit dataset into ERP");
        const status = msg.toLowerCase().includes("permission") ? 403 : 400;
        res.status(status).json({ error: msg });
    }
});

// ============================================================================
// SIA STORAGE FREE 50GB MULTI-COMPANY ENCRYPTED DATABASE VAULT API
// ============================================================================
function resolveConfinedSiaVaultFile(companySlug: string, snapshotId: string): string {
    if (!isValidCompanySlug(companySlug) || !isValidSnapshotId(snapshotId)) {
        throw new Error("Invalid company slug or snapshot identifier");
    }
    const vaultRoot = path.resolve(RUNTIME_DATA_ROOT, "sia-vault");
    const targetPath = path.resolve(vaultRoot, companySlug, `${snapshotId}.sia.enc.json`);
    if (!targetPath.startsWith(vaultRoot + path.sep)) {
        throw new Error("Path confinement check failed");
    }
    return targetPath;
}

async function ensureDefaultSiaCompany(username: string): Promise<SiaCompanyVault[]> {
    const existing = (await db.getDocs("sia_company_vaults").catch(() => [])) as SiaCompanyVault[];
    if (existing.length > 0) return existing;
    const defaultVault: SiaCompanyVault = {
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
        storageMode: readSiaEnvConfig(process.env).isLiveCloudConfigured ? "sia-s3-cloud" : "local-encrypted-vault",
        createdAt: new Date().toISOString(),
        createdBy: username || "system",
    };
    await db.setDoc("sia_company_vaults", defaultVault.id, defaultVault);
    return [defaultVault];
}

app.get("/api/sia/status", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required for Sia Storage Database Vault" });
        }
        const envCfg = readSiaEnvConfig(process.env);
        const companies = await ensureDefaultSiaCompany(req.user?.username || "admin");
        const snapshots = ((await db.getDocs("sia_snapshots").catch(() => [])) as SiaSnapshotRecord[])
            .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

        const usedByCompany = new Map<string, { bytes: number; count: number; last: string | null }>();
        for (const s of snapshots) {
            const cur = usedByCompany.get(s.companySlug) || { bytes: 0, count: 0, last: null };
            cur.bytes += Number(s.encryptedBytes || 0);
            cur.count += 1;
            if (!cur.last || s.createdAt > cur.last) cur.last = s.createdAt;
            usedByCompany.set(s.companySlug, cur);
        }

        const enrichedCompanies = companies.map((c) => {
            const st = usedByCompany.get(c.companySlug);
            return {
                ...c,
                usedBytes: st?.bytes || 0,
                snapshotCount: st?.count || 0,
                lastSyncedAt: st?.last || c.lastSyncedAt || null,
                storageMode: envCfg.isLiveCloudConfigured ? "sia-s3-cloud" : "local-encrypted-vault",
            };
        });

        const totalUsedBytes = snapshots.reduce((sum, s) => sum + Number(s.encryptedBytes || 0), 0);
        const firstSlug = enrichedCompanies[0]?.companySlug || "primary-erp-company";

        res.json({
            status: {
                isLiveCloudConfigured: envCfg.isLiveCloudConfigured,
                bucket: envCfg.bucket,
                region: envCfg.region,
                endpointConfigured: Boolean(envCfg.endpoint),
                encryptionConfigured: Boolean(envCfg.encryptionPassphrase),
                freeTierQuotaGb: SIA_FREE_TIER_QUOTA_BYTES / (1024 * 1024 * 1024),
                companiesCount: enrichedCompanies.length,
                snapshotsCount: snapshots.length,
                totalUsedBytes,
            },
            companies: enrichedCompanies,
            snapshots,
            templates: buildSiaFreeSetupTemplates(firstSlug, envCfg.bucket),
        });
    } catch (error: any) {
        console.error("[SIA] Status error:", error);
        res.status(500).json({ error: "Failed to load Sia Storage status" });
    }
});

app.post("/api/sia/companies", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const companyName = String(req.body?.companyName || "").trim();
        if (companyName.length < 2 || companyName.length > 100) {
            return res.status(400).json({ error: "Company name must be 2–100 characters" });
        }
        const companySlug = normalizeCompanySlug(req.body?.companySlug || companyName);
        if (!isValidCompanySlug(companySlug)) {
            return res.status(400).json({ error: "Company slug must use lowercase letters, numbers, and hyphens (2–40 chars)" });
        }
        const envCfg = readSiaEnvConfig(process.env);
        const company: SiaCompanyVault = {
            id: companySlug,
            companyName,
            companySlug,
            contactEmail: String(req.body?.contactEmail || "").trim().slice(0, 120),
            industryScope: String(req.body?.industryScope || "RMG Full ERP Implementation").trim().slice(0, 160),
            siaBucketPrefix: `companies/${companySlug}/db/`,
            quotaGb: 50,
            usedBytes: 0,
            snapshotCount: 0,
            lastSyncedAt: null,
            storageMode: envCfg.isLiveCloudConfigured ? "sia-s3-cloud" : "local-encrypted-vault",
            createdAt: new Date().toISOString(),
            createdBy: req.user?.username || "admin",
        };
        await db.setDoc("sia_company_vaults", companySlug, company);
        res.status(201).json({ success: true, company });
    } catch (error: any) {
        console.error("[SIA] Register company error:", error);
        res.status(500).json({ error: "Failed to register company vault" });
    }
});

app.delete("/api/sia/companies/:slug", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const slug = String(req.params.slug || "").trim();
        if (!isValidCompanySlug(slug)) {
            return res.status(400).json({ error: "Invalid company slug" });
        }
        await db.deleteDoc("sia_company_vaults", slug);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to delete company vault" });
    }
});

app.post("/api/sia/snapshots/create", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const companySlug = normalizeCompanySlug(req.body?.companySlug || "primary-erp-company");
        if (!isValidCompanySlug(companySlug)) {
            return res.status(400).json({ error: "Invalid company slug" });
        }
        const company = (await db.getDoc("sia_company_vaults", companySlug).catch(() => null)) as SiaCompanyVault | null;
        const companyName = company?.companyName || companySlug;
        const envCfg = readSiaEnvConfig(process.env);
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

        // Always persist encrypted snapshot safely inside confined local vault directory
        const localFile = resolveConfinedSiaVaultFile(companySlug, snapshotId);
        fs.mkdirSync(path.dirname(localFile), { recursive: true });
        fs.writeFileSync(localFile, encrypted.envelopeJson, "utf-8");

        let uploadedToLiveSia = false;
        let warning: string | undefined;
        if (envCfg.isLiveCloudConfigured) {
            const uploadRes = await uploadObjectToSiaS3(envCfg, objectKey, encrypted.envelopeJson);
            if (uploadRes.ok) {
                uploadedToLiveSia = true;
            } else {
                warning = `Saved locally in AES-256 encrypted vault; Sia S3 Gateway upload failed (${uploadRes.error || uploadRes.status}).`;
            }
        }

        const record: SiaSnapshotRecord = {
            id: snapshotId,
            companySlug,
            companyName,
            objectKey,
            fileName,
            createdAt: encrypted.envelope.createdAt,
            createdBy: req.user?.username || "admin",
            plainBytes: encrypted.plainBytes,
            encryptedBytes: encrypted.encryptedBytes,
            sha256: encrypted.envelope.integrity.plainSha256,
            totalRecords: encrypted.totalRecords,
            collectionsCount: Object.keys(collectionSummary).length,
            collectionSummary,
            storageTarget: uploadedToLiveSia ? "sia-s3-cloud" : "local-encrypted-vault",
            encryptionAlgo: "AES-256-GCM",
            status: uploadedToLiveSia ? "synced" : "staged-local",
            notes: String(req.body?.notes || "").trim().slice(0, 240),
        };

        await db.setDoc("sia_snapshots", snapshotId, record);
        res.status(201).json({ success: true, snapshot: record, uploadedToLiveSia, warning });
    } catch (error: any) {
        console.error("[SIA] Snapshot creation error:", error);
        res.status(500).json({ error: "Failed to create encrypted Sia database snapshot" });
    }
});

app.get("/api/sia/snapshots/:id/download", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const snapshotId = String(req.params.id || "").trim();
        if (!isValidSnapshotId(snapshotId)) {
            return res.status(400).json({ error: "Invalid snapshot ID" });
        }
        const record = (await db.getDoc("sia_snapshots", snapshotId).catch(() => null)) as SiaSnapshotRecord | null;
        if (!record) return res.status(404).json({ error: "Snapshot not found" });

        const localFile = resolveConfinedSiaVaultFile(record.companySlug, record.id);
        let content: string | null = null;
        if (fs.existsSync(localFile)) {
            content = fs.readFileSync(localFile, "utf-8");
        } else {
            const envCfg = readSiaEnvConfig(process.env);
            if (envCfg.isLiveCloudConfigured) {
                const dl = await downloadObjectFromSiaS3(envCfg, record.objectKey);
                if (dl.ok && dl.text) content = dl.text;
            }
        }
        if (!content) {
            return res.status(404).json({ error: "Encrypted snapshot payload not found on disk or Sia S3" });
        }

        res.setHeader("Content-Disposition", `attachment; filename="${record.fileName}"`);
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.send(content);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to download encrypted Sia snapshot" });
    }
});

app.post("/api/sia/snapshots/:id/restore", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const snapshotId = String(req.params.id || "").trim();
        if (!isValidSnapshotId(snapshotId)) {
            return res.status(400).json({ error: "Invalid snapshot ID" });
        }
        const record = (await db.getDoc("sia_snapshots", snapshotId).catch(() => null)) as SiaSnapshotRecord | null;
        if (!record) return res.status(404).json({ error: "Snapshot not found" });

        const envCfg = readSiaEnvConfig(process.env);
        const localFile = resolveConfinedSiaVaultFile(record.companySlug, record.id);
        let rawEnvelopeText: string | null = null;
        if (record.storageTarget === "sia-s3-cloud" && envCfg.isLiveCloudConfigured) {
            const dl = await downloadObjectFromSiaS3(envCfg, record.objectKey);
            if (dl.ok && dl.text) rawEnvelopeText = dl.text;
        }
        if (!rawEnvelopeText && fs.existsSync(localFile)) {
            rawEnvelopeText = fs.readFileSync(localFile, "utf-8");
        }
        if (!rawEnvelopeText) {
            return res.status(404).json({ error: "Encrypted snapshot payload could not be located" });
        }

        const envelope = JSON.parse(rawEnvelopeText) as EncryptedSiaEnvelope;
        const { collections, verifiedSha256 } = await decryptCompanyDbSnapshot(envelope, envCfg.encryptionPassphrase);
        const restored = await restoreErpDatabaseFromSia(db, collections);

        res.json({
            success: true,
            snapshotId,
            companySlug: record.companySlug,
            verifiedSha256,
            ...restored,
        });
    } catch (error: any) {
        console.error("[SIA] Restore error:", error);
        res.status(500).json({ error: "Failed to decrypt or restore Sia snapshot" });
    }
});

app.post("/api/sia/backup-state", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required for Sia Disaster Recovery backup" });
        }
        const companySlug = normalizeCompanySlug(req.body?.companySlug || "primary-erp-company");
        if (!isValidCompanySlug(companySlug)) {
            return res.status(400).json({ error: "Invalid company slug" });
        }
        const company = (await db.getDoc("sia_company_vaults", companySlug).catch(() => null)) as SiaCompanyVault | null;
        const companyName = company?.companyName || "Primary RMG Factory ERP";
        const envCfg = readSiaEnvConfig(process.env);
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

        const localFile = resolveConfinedSiaVaultFile(companySlug, snapshotId);
        fs.mkdirSync(path.dirname(localFile), { recursive: true });
        fs.writeFileSync(localFile, encrypted.envelopeJson, "utf-8");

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
            warning = "Serialized & encrypted in local AES-256 vault. Set SIA_S3_* server env variables to upload directly to an S3-compatible Sia bucket.";
        }

        const record: SiaSnapshotRecord = {
            id: snapshotId,
            companySlug,
            companyName,
            objectKey,
            fileName,
            createdAt: encrypted.envelope.createdAt,
            createdBy: req.user?.username || "admin",
            plainBytes: encrypted.plainBytes,
            encryptedBytes: encrypted.encryptedBytes,
            sha256: encrypted.envelope.integrity.plainSha256,
            totalRecords: encrypted.totalRecords,
            collectionsCount: Object.keys(collectionSummary).length,
            collectionSummary,
            storageTarget: uploadedToLiveSia ? "sia-s3-cloud" : "local-encrypted-vault",
            encryptionAlgo: "AES-256-GCM",
            status: uploadedToLiveSia ? "synced" : "staged-local",
            notes: String(req.body?.notes || "Full Application State Disaster Recovery Backup").trim().slice(0, 240),
        };

        await db.setDoc("sia_snapshots", snapshotId, record);
        res.status(201).json({ success: true, snapshot: record, uploadedToLiveSia, s3Error, warning });
    } catch (error: any) {
        console.error("[SIA] Backup-to-Sia disaster recovery error:", error);
        res.status(500).json({ error: "Failed to serialize and backup application state to Sia" });
    }
});

app.post("/api/sia/test-connection", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const envCfg = readSiaEnvConfig(process.env);
        const result = await testSiaS3Connection(envCfg);
        res.json(result);
    } catch (error: any) {
        res.status(500).json({ connected: false, message: "Failed to test Sia S3 bucket connection" });
    }
});

app.get("/api/sia/s3-objects", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const rawPrefix = String(req.query?.prefix || "companies/").trim();
        if (rawPrefix.includes("..") || !/^[a-zA-Z0-9/_-]{0,120}$/.test(rawPrefix)) {
            return res.status(400).json({ error: "Invalid S3 prefix" });
        }
        const envCfg = readSiaEnvConfig(process.env);
        const result = await listObjectsInSiaS3(envCfg, rawPrefix);
        res.json({ ...result, bucket: envCfg.bucket });
    } catch (error: any) {
        res.status(500).json({ ok: false, objects: [], error: "Failed to list Sia S3 objects" });
    }
});

app.delete("/api/sia/snapshots/:id", authenticate, async (req: any, res) => {
    try {
        if (!isSuperAdminUser(req.user)) {
            return res.status(403).json({ error: "Super Admin access required" });
        }
        const snapshotId = String(req.params.id || "").trim();
        if (!isValidSnapshotId(snapshotId)) {
            return res.status(400).json({ error: "Invalid snapshot ID" });
        }
        const record = (await db.getDoc("sia_snapshots", snapshotId).catch(() => null)) as SiaSnapshotRecord | null;
        if (record) {
            const localFile = resolveConfinedSiaVaultFile(record.companySlug, record.id);
            if (fs.existsSync(localFile)) {
                try { fs.unlinkSync(localFile); } catch {}
            }
            const envCfg = readSiaEnvConfig(process.env);
            if (record.storageTarget === "sia-s3-cloud" && envCfg.isLiveCloudConfigured) {
                await deleteObjectFromSiaS3(envCfg, record.objectKey);
            }
        }
        await db.deleteDoc("sia_snapshots", snapshotId);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to delete snapshot" });
    }
});

// ============================================================================
// Enterprise JSON-RPC 2.0 External ERP Bridge & Self-Hosted Integration
// ============================================================================
app.get("/api/rpc-bridge/config", authenticate, async (req, res) => {
    try {
        const saved = await db.getDoc("erp_integrations", "rpc_bridge").catch(() => null);
        res.json({
            configured: Boolean(saved?.url && saved?.db && saved?.username),
            url: saved?.url || "http://localhost:8069",
            db: saved?.db || "rmg_wash_erp",
            username: saved?.username || "admin",
            hasPassword: Boolean(saved?.password),
            serverVersion: saved?.serverVersion || null,
            installedModules: saved?.installedModules || [],
            lastSyncAt: saved?.lastSyncAt || null,
        });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to load RPC configuration", details: error.message });
    }
});

app.post("/api/rpc-bridge/config", authenticate, authorize(["admin"]), async (req, res) => {
    try {
        const { url, db: rpcDbName, username, password } = req.body;
        if (!url || !rpcDbName || !username || !password) {
            return res.status(400).json({ error: "URL, Database name, Username, and Password/API Key are required." });
        }

        const config: RpcConnectionConfig = {
            url: String(url).trim(),
            db: String(rpcDbName).trim(),
            username: String(username).trim(),
            password: String(password),
        };

        const authResult = await authenticateRpcServer(config);

        await db.setDoc("erp_integrations", "rpc_bridge", {
            id: "rpc_bridge",
            ...config,
            uid: authResult.uid,
            serverVersion: authResult.serverVersion,
            installedModules: authResult.modules.slice(0, 30),
            lastSyncAt: new Date().toISOString(),
        });

        res.json({
            success: true,
            uid: authResult.uid,
            serverVersion: authResult.serverVersion,
            installedModules: authResult.modules,
            message: `Connected (${authResult.serverVersion}) via JSON-RPC!`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Could not connect to JSON-RPC server" });
    }
});

app.post("/api/rpc-bridge/sync/push", authenticate, authorize(["admin"]), async (req, res) => {
    try {
        const saved = await db.getDoc("erp_integrations", "rpc_bridge");
        if (!saved?.url || !saved?.db || !saved?.username || !saved?.password) {
            return res.status(400).json({ error: "Connect your JSON-RPC server first." });
        }

        const config: RpcConnectionConfig = {
            url: saved.url,
            db: saved.db,
            username: saved.username,
            password: saved.password,
        };
        const { uid } = await authenticateRpcServer(config);

        const orders = await db.getDocs("erp_orders").catch(() => []);
        const buyerNames = orders.map((o: any) => o.buyer).filter(Boolean);
        const partnerStats = await pushBuyersToRpc(config, uid, buyerNames);

        await db.setDoc("erp_integrations", "rpc_bridge", {
            ...saved,
            lastSyncAt: new Date().toISOString(),
        });

        res.json({
            success: true,
            partnerStats,
            message: `Pushed buyers to res.partner (${partnerStats.created} created, ${partnerStats.existing} already existed).`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "RPC push sync failed" });
    }
});

app.post("/api/rpc-bridge/sync/pull", authenticate, authorize(["admin"]), async (req, res) => {
    try {
        const model = String(req.body?.model || "res.partner") as any;
        const allowed = ["res.partner", "mrp.production", "purchase.order", "hr.employee", "maintenance.equipment"];
        if (!allowed.includes(model)) {
            return res.status(400).json({ error: `Unsupported RPC model "${model}"` });
        }

        const saved = await db.getDoc("erp_integrations", "rpc_bridge");
        if (!saved?.url || !saved?.db || !saved?.username || !saved?.password) {
            return res.status(400).json({ error: "Connect your JSON-RPC server first." });
        }

        const config: RpcConnectionConfig = {
            url: saved.url,
            db: saved.db,
            username: saved.username,
            password: saved.password,
        };
        const { uid } = await authenticateRpcServer(config);
        const records = await pullRpcRecords(config, uid, model, 100);

        let imported = 0;
        const targetMap: Record<string, string> = {
            "res.partner": "erp_crm_leads",
            "mrp.production": "erp_work_orders",
            "purchase.order": "erp_rfqs",
            "hr.employee": "erp_employees",
            "maintenance.equipment": "erp_maintenance",
        };
        const targetCol = targetMap[model];

        for (const rec of records) {
            const docId = `rpc_${model.replace(/\./g, "_")}_${rec.id}`;
            await db.setDoc(targetCol, docId, {
                id: docId,
                external_id: rec.id,
                external_model: model,
                name: rec.name,
                title: rec.name,
                customer_name: rec.name,
                bom_name: rec.name,
                qty_to_produce: rec.product_qty || 0,
                status: rec.state || "Active",
                email: rec.email || rec.work_email || "",
                job_title: rec.job_title || "",
                synced_from_rpc: true,
                synced_at: new Date().toISOString(),
            });
            imported++;
        }

        res.json({
            success: true,
            model,
            targetCollection: targetCol,
            importedCount: imported,
            records,
            message: `Pulled ${imported} records (${model}) into ${targetCol}.`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "RPC pull sync failed" });
    }
});

app.get("/api/rpc-bridge/docker-compose", authenticate, (req, res) => {
    const port = Number(req.query?.port) || 3000;
    const pgPass = String(req.query?.pgPass || "rmg_wash_pg_secret");
    const yaml = generateErpDockerCompose({ httpPort: port, pgPass });
    res.setHeader("Content-Disposition", 'attachment; filename="docker-compose.rmg-erp.yml"');
    res.setHeader("Content-Type", "text/yaml");
    res.send(yaml);
});

// ============================================================================
// ERP Hub (Odoo, ERPNext, Dolibarr) & Oracle APEX Bridge
// ============================================================================
app.get("/api/open-erp/configs", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const [odoo, erpnext, dolibarr, onfinity, apex, freesql, labRuns] = await Promise.all([
            db.getDoc("erp_integrations", "rpc_bridge").catch(() => null),
            db.getDoc("erp_integrations", "erpnext_bridge").catch(() => null),
            db.getDoc("erp_integrations", "dolibarr_bridge").catch(() => null),
            db.getDoc("erp_integrations", "onfinity_bridge").catch(() => null),
            db.getDoc("erp_integrations", "oracle_apex_bridge").catch(() => null),
            db.getDoc("erp_integrations", "freesql_bridge").catch(() => null),
            db.getDocs("open_erp_lab_runs").catch(() => [])
        ]);

        const sortedRuns = [...(Array.isArray(labRuns) ? labRuns : [])]
            .sort((a: any, b: any) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
            .slice(0, 25);

        res.json({
            odoo: {
                configured: Boolean(odoo?.url && odoo?.db && odoo?.username),
                url: odoo?.url || "http://localhost:8069",
                db: odoo?.db || "rmg_wash_erp",
                username: odoo?.username || "admin",
                hasPassword: Boolean(odoo?.password),
                serverVersion: odoo?.serverVersion || null,
                installedModules: odoo?.installedModules || [],
                lastSyncAt: odoo?.lastSyncAt || null,
            },
            erpnext: {
                configured: Boolean(erpnext?.url && erpnext?.apiKey),
                url: erpnext?.url || "http://localhost:8080",
                company: erpnext?.company || "Main Wash Unit",
                hasCredentials: Boolean(erpnext?.apiKey && erpnext?.apiSecret),
                loggedUser: erpnext?.loggedUser || null,
                versions: erpnext?.versions || null,
                lastSyncAt: erpnext?.lastSyncAt || null,
            },
            dolibarr: {
                configured: Boolean(dolibarr?.url && dolibarr?.apiKey),
                url: dolibarr?.url || "http://localhost:8090",
                hasApiKey: Boolean(dolibarr?.apiKey),
                dolibarrVersion: dolibarr?.dolibarrVersion || null,
                lastSyncAt: dolibarr?.lastSyncAt || null,
            },
            onfinity: {
                configured: Boolean(onfinity?.url && (onfinity?.apiToken || (onfinity?.username && onfinity?.password))),
                url: onfinity?.url || "http://localhost:8085",
                username: onfinity?.username || "SuperUser",
                clientId: onfinity?.clientId || "1000000",
                orgId: onfinity?.orgId || "0",
                roleId: onfinity?.roleId || "",
                hasPassword: Boolean(onfinity?.password),
                hasApiToken: Boolean(onfinity?.apiToken),
                frameworkVersion: onfinity?.frameworkVersion || null,
                authMode: onfinity?.authMode || null,
                lastSyncAt: onfinity?.lastSyncAt || null,
            },
            apex: {
                url: apex?.url || "",
                ordsUrl: apex?.ordsUrl || "",
                label: apex?.label || "Oracle APEX Bridge",
                lastProbe: apex?.lastProbe || null,
                lastSyncAt: apex?.lastSyncAt || null,
            },
            freesql: {
                configured: Boolean(freesql?.user && freesql?.connectString && freesql?.password),
                user: freesql?.user || "",
                connectString: freesql?.connectString || "",
                hasPassword: Boolean(freesql?.password),
                hasWalletPassword: Boolean(freesql?.walletPassword),
                lastCheck: freesql?.lastCheck || null,
                lastSync: freesql?.lastSync || null,
            },
            labRuns: sortedRuns,
        });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to load ERP Hub configuration", details: error.message });
    }
});

// ERPNext / Frappe REST Connect, Push & Pull
app.post("/api/open-erp/erpnext/connect", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const { url, apiKey, apiSecret, company } = req.body || {};
        if (!url || !apiKey || !apiSecret) {
            return res.status(400).json({ error: "ERPNext URL, API Key, and API Secret are required." });
        }
        const cfg: ErpNextConfig = {
            url: String(url).trim(),
            apiKey: String(apiKey).trim(),
            apiSecret: String(apiSecret).trim(),
            company: String(company || "Main Wash Unit").trim(),
        };
        const result = await testErpNextConnection(cfg);
        await db.setDoc("erp_integrations", "erpnext_bridge", {
            id: "erpnext_bridge",
            ...cfg,
            loggedUser: result.loggedUser,
            versions: result.versions,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            loggedUser: result.loggedUser,
            versions: result.versions,
            message: `Connected to ERPNext as ${result.loggedUser}`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to connect to ERPNext" });
    }
});

app.post("/api/open-erp/erpnext/push", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const saved = await db.getDoc("erp_integrations", "erpnext_bridge").catch(() => null);
        if (!saved?.url || !saved?.apiKey || !saved?.apiSecret) {
            return res.status(400).json({ error: "Connect ERPNext first with URL, API Key, and API Secret." });
        }
        const orders = await db.getDocs("erp_orders").catch(() => []);
        const buyerNames = orders.map((o: any) => o.buyer).filter(Boolean);
        const stats = await pushBuyersToErpNext(saved as ErpNextConfig, buyerNames);
        await db.setDoc("erp_integrations", "erpnext_bridge", {
            ...saved,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            stats,
            message: `ERPNext Customers synced (${stats.created} created, ${stats.existing} existing).`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "ERPNext push failed" });
    }
});

app.post("/api/open-erp/erpnext/pull", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const doctype = String(req.body?.doctype || "Customer") as ErpNextDoctype;
        const allowed: ErpNextDoctype[] = ["Customer", "Work Order", "Item", "Purchase Order", "Employee"];
        if (!allowed.includes(doctype)) {
            return res.status(400).json({ error: `Unsupported ERPNext DocType "${doctype}"` });
        }
        const saved = await db.getDoc("erp_integrations", "erpnext_bridge").catch(() => null);
        if (!saved?.url || !saved?.apiKey || !saved?.apiSecret) {
            return res.status(400).json({ error: "Connect ERPNext first." });
        }
        const records = await pullErpNextDoctype(saved as ErpNextConfig, doctype, 50);
        const targetMap: Record<ErpNextDoctype, string> = {
            Customer: "erp_crm_leads",
            "Work Order": "erp_work_orders",
            Item: "erp_inventory_items",
            "Purchase Order": "erp_rfqs",
            Employee: "erp_employees",
        };
        const targetCol = targetMap[doctype];
        let imported = 0;
        for (const rec of records) {
            const safeKey = String(rec.name || rec.item_code || imported).replace(/[^a-zA-Z0-9_-]/g, "_");
            const docId = `erpnext_${doctype.toLowerCase().replace(/\s+/g, "_")}_${safeKey}`;
            await db.setDoc(targetCol, docId, {
                id: docId,
                external_erp: "erpnext",
                external_doctype: doctype,
                name: rec.customer_name || rec.item_name || rec.employee_name || rec.production_item || rec.name,
                title: rec.customer_name || rec.item_name || rec.employee_name || rec.name,
                customer_name: rec.customer_name || rec.supplier || rec.name,
                qty_to_produce: Number(rec.qty) || 0,
                status: rec.status || "Active",
                raw: rec,
                synced_at: new Date().toISOString(),
            });
            imported++;
        }
        res.json({
            success: true,
            doctype,
            targetCollection: targetCol,
            importedCount: imported,
            records,
            message: `Pulled ${imported} ERPNext ${doctype} records into ${targetCol}.`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "ERPNext pull failed" });
    }
});

// Dolibarr REST Connect, Push & Pull
app.post("/api/open-erp/dolibarr/connect", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const { url, apiKey } = req.body || {};
        if (!url || !apiKey) {
            return res.status(400).json({ error: "Dolibarr URL and DOLAPIKEY are required." });
        }
        const cfg: DolibarrConfig = {
            url: String(url).trim(),
            apiKey: String(apiKey).trim(),
        };
        const result = await testDolibarrConnection(cfg);
        await db.setDoc("erp_integrations", "dolibarr_bridge", {
            id: "dolibarr_bridge",
            ...cfg,
            dolibarrVersion: result.dolibarrVersion,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            dolibarrVersion: result.dolibarrVersion,
            message: `Connected to Dolibarr (${result.dolibarrVersion})!`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to connect to Dolibarr" });
    }
});

app.post("/api/open-erp/dolibarr/push", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const saved = await db.getDoc("erp_integrations", "dolibarr_bridge").catch(() => null);
        if (!saved?.url || !saved?.apiKey) {
            return res.status(400).json({ error: "Connect Dolibarr first with URL and DOLAPIKEY." });
        }
        const orders = await db.getDocs("erp_orders").catch(() => []);
        const buyerNames = orders.map((o: any) => o.buyer).filter(Boolean);
        const stats = await pushBuyersToDolibarr(saved as DolibarrConfig, buyerNames);
        await db.setDoc("erp_integrations", "dolibarr_bridge", {
            ...saved,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            stats,
            message: `Dolibarr Thirdparties synced (${stats.created} created, ${stats.existing} existing).`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Dolibarr push failed" });
    }
});

app.post("/api/open-erp/dolibarr/pull", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const resource = String(req.body?.resource || "thirdparties") as DolibarrResource;
        const allowed: DolibarrResource[] = ["thirdparties", "products", "orders", "supplierorders", "users"];
        if (!allowed.includes(resource)) {
            return res.status(400).json({ error: `Unsupported Dolibarr resource "${resource}"` });
        }
        const saved = await db.getDoc("erp_integrations", "dolibarr_bridge").catch(() => null);
        if (!saved?.url || !saved?.apiKey) {
            return res.status(400).json({ error: "Connect Dolibarr first." });
        }
        const records = await pullDolibarrResource(saved as DolibarrConfig, resource, 50);
        const targetMap: Record<DolibarrResource, string> = {
            thirdparties: "erp_crm_leads",
            products: "erp_inventory_items",
            orders: "erp_work_orders",
            supplierorders: "erp_rfqs",
            users: "erp_employees",
        };
        const targetCol = targetMap[resource];
        let imported = 0;
        for (const rec of records) {
            const safeKey = String(rec.id || rec.ref || imported).replace(/[^a-zA-Z0-9_-]/g, "_");
            const docId = `dolibarr_${resource}_${safeKey}`;
            await db.setDoc(targetCol, docId, {
                id: docId,
                external_erp: "dolibarr",
                external_resource: resource,
                name: rec.name || rec.label || rec.ref || `${rec.firstname || ""} ${rec.lastname || ""}`.trim() || docId,
                title: rec.label || rec.name || rec.ref || docId,
                customer_name: rec.name || rec.ref || docId,
                status: String(rec.status ?? "Active"),
                raw: rec,
                synced_at: new Date().toISOString(),
            });
            imported++;
        }
        res.json({
            success: true,
            resource,
            targetCollection: targetCol,
            importedCount: imported,
            records,
            message: `Pulled ${imported} Dolibarr ${resource} records into ${targetCol}.`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Dolibarr pull failed" });
    }
});

// Onfinity / VIENNA Advantage (VAFramework 4.X) AD REST Connect, Push & Pull
app.post("/api/open-erp/onfinity/connect", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const saved = await db.getDoc("erp_integrations", "onfinity_bridge").catch(() => null);
        const { url, username, password, apiToken, clientId, orgId, roleId } = req.body || {};
        const cleanUrl = String(url || saved?.url || "").trim();
        const cleanUser = String(username ?? saved?.username ?? "").trim();
        const cleanPass = String(password || saved?.password || "");
        const cleanToken = String(apiToken || saved?.apiToken || "").trim();

        if (!cleanUrl || (!cleanToken && (!cleanUser || !cleanPass))) {
            return res.status(400).json({
                error: "Onfinity Base URL and either an API Bearer Token or Username & Password are required."
            });
        }

        const cfg: OnfinityConfig = {
            url: cleanUrl,
            ...(cleanUser ? { username: cleanUser } : {}),
            ...(cleanPass ? { password: cleanPass } : {}),
            ...(cleanToken ? { apiToken: cleanToken } : {}),
            clientId: String(clientId ?? saved?.clientId ?? "1000000").trim(),
            orgId: String(orgId ?? saved?.orgId ?? "0").trim(),
            ...(roleId || saved?.roleId ? { roleId: String(roleId ?? saved?.roleId ?? "").trim() } : {}),
        };

        const result = await testOnfinityConnection(cfg);
        await db.setDoc("erp_integrations", "onfinity_bridge", {
            id: "onfinity_bridge",
            ...cfg,
            frameworkVersion: result.frameworkVersion,
            authMode: result.authMode,
            detectedEndpoint: result.detectedEndpoint,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            frameworkVersion: result.frameworkVersion,
            authMode: result.authMode,
            latencyMs: result.latencyMs,
            message: `Connected to Onfinity (${result.frameworkVersion} · ${result.latencyMs}ms).`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to connect to Onfinity / VAFramework 4.X" });
    }
});

app.post("/api/open-erp/onfinity/push", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const saved = await db.getDoc("erp_integrations", "onfinity_bridge").catch(() => null);
        if (!saved?.url || (!saved?.apiToken && (!saved?.username || !saved?.password))) {
            return res.status(400).json({ error: "Connect Onfinity / VAFramework 4.X first." });
        }
        const orders = await db.getDocs("erp_orders").catch(() => []);
        const buyerNames = orders.map((o: any) => o.buyer).filter(Boolean);
        const stats = await pushBuyersToOnfinity(saved as OnfinityConfig, buyerNames);
        await db.setDoc("erp_integrations", "onfinity_bridge", {
            ...saved,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            stats,
            message: `Onfinity C_BPartner synced (${stats.created} created, ${stats.existing} existing).`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Onfinity push failed" });
    }
});

app.post("/api/open-erp/onfinity/pull", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const resource = String(req.body?.resource || "C_BPartner") as OnfinityResource;
        const allowed: OnfinityResource[] = ["C_BPartner", "M_Product", "C_Order", "PP_Order", "M_InOut", "AD_Workflow"];
        if (!allowed.includes(resource)) {
            return res.status(400).json({ error: `Unsupported Onfinity AD table "${resource}"` });
        }
        const saved = await db.getDoc("erp_integrations", "onfinity_bridge").catch(() => null);
        if (!saved?.url || (!saved?.apiToken && (!saved?.username || !saved?.password))) {
            return res.status(400).json({ error: "Connect Onfinity / VAFramework 4.X first." });
        }
        const records = await pullOnfinityResource(saved as OnfinityConfig, resource, 50);
        const targetMap: Record<OnfinityResource, string> = {
            C_BPartner: "erp_crm_leads",
            M_Product: "erp_inventory_items",
            C_Order: "erp_rfqs",
            PP_Order: "erp_work_orders",
            M_InOut: "erp_shipments",
            AD_Workflow: "erp_audit_logs",
        };
        const targetCol = targetMap[resource];
        let imported = 0;
        for (const rec of records) {
            const safeKey = String(
                rec.C_BPartner_ID || rec.M_Product_ID || rec.C_Order_ID || rec.PP_Order_ID || rec.M_InOut_ID || rec.AD_Workflow_ID || rec.id || rec.DocumentNo || imported
            ).replace(/[^a-zA-Z0-9_-]/g, "_");
            const docId = `onfinity_${resource.toLowerCase()}_${safeKey}`;
            await db.setDoc(targetCol, docId, {
                id: docId,
                external_erp: "onfinity",
                external_resource: resource,
                name: rec.Name || rec.name || rec.DocumentNo || rec.Value || docId,
                title: rec.Name || rec.DocumentNo || rec.Description || docId,
                customer_name: rec.Name || rec.BPartnerName || rec.DocumentNo || docId,
                qty_to_produce: Number(rec.QtyOrdered || rec.QtyEntered) || 0,
                status: String(rec.DocStatus || rec.IsActive || "Active"),
                raw: rec,
                synced_at: new Date().toISOString(),
            });
            imported++;
        }
        res.json({
            success: true,
            resource,
            targetCollection: targetCol,
            importedCount: imported,
            records,
            message: `Pulled ${imported} Onfinity ${resource} records into ${targetCol}.`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Onfinity pull failed" });
    }
});

// Oracle APEX Live Server Probe, ORDS REST Pull, & Order Bridge Import
app.post("/api/open-erp/apex/probe", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const targetUrl = String(req.body?.url || "").trim();
        if (!targetUrl) {
            return res.status(400).json({ error: "Please enter your Oracle APEX URL." });
        }
        const probe = await probeOracleApexServer(targetUrl);
        const existing = await db.getDoc("erp_integrations", "oracle_apex_bridge").catch(() => null);
        await db.setDoc("erp_integrations", "oracle_apex_bridge", {
            id: "oracle_apex_bridge",
            url: targetUrl,
            ordsUrl: existing?.ordsUrl || String(req.body?.ordsUrl || ""),
            label: existing?.label || "Oracle APEX Bridge",
            lastProbe: probe,
            lastSyncAt: new Date().toISOString(),
        });
        res.json(probe);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to probe Oracle APEX endpoint" });
    }
});

app.post("/api/open-erp/apex/ords-fetch", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const ordsUrl = String(req.body?.ordsUrl || "").trim();
        const authHeader = String(req.body?.authHeader || "").trim();
        if (!ordsUrl) {
            return res.status(400).json({ error: "ORDS REST endpoint URL is required." });
        }
        const data = await fetchOracleOrdsData({ ordsUrl, authHeader });
        const existing = await db.getDoc("erp_integrations", "oracle_apex_bridge").catch(() => null);
        await db.setDoc("erp_integrations", "oracle_apex_bridge", {
            id: "oracle_apex_bridge",
            url: existing?.url || "",
            ordsUrl,
            label: existing?.label || "Oracle APEX Bridge",
            lastProbe: existing?.lastProbe || null,
            lastSyncAt: new Date().toISOString(),
        });
        res.json({ success: true, ...data });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to fetch Oracle ORDS JSON data" });
    }
});

app.post("/api/open-erp/apex/import-rows", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
        if (rows.length === 0) {
            return res.status(400).json({ error: "Provide at least one Oracle APEX row to import." });
        }
        const now = new Date().toISOString();
        const today = new Date(Date.now() + 6 * 3600 * 1000).toISOString().split("T")[0];
        let imported = 0;

        for (const r of rows.slice(0, 200)) {
            const fileNo = String(r.file_no || r.erp_no || r.FILE_NO || r.ERP_NO || r.JOB_NO || "").trim();
            const buyer = String(r.buyer || r.BUYER || r.BUYER_NAME || "Oracle APEX").trim();
            const styleNo = String(r.style_no || r.STYLE_NO || r.STYLE || "").trim();
            const color = String(r.color || r.COLOR || r.COLOUR || "").trim();
            const orderQty = Number(r.order_qty || r.ORDER_QTY || r.QTY || r.QTY_PCS || 0) || 0;
            const washType = String(r.wash_type || r.WASH_TYPE || r.PROCESS_TYPE || "Normal Wash").trim();

            if (!fileNo && !styleNo) continue;

            const safeId = `apex_${(fileNo || styleNo).replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now().toString(36)}_${imported}`;
            await db.setDoc("erp_orders", safeId, {
                id: safeId,
                file_no: fileNo || styleNo,
                job_ref: fileNo || styleNo,
                buyer,
                style_no: styleNo || fileNo,
                color,
                order_qty: orderQty,
                wash_type: washType,
                sew_floor: String(r.sew_floor || r.FLOOR || "Wash Floor"),
                erp_date: String(r.erp_date || today),
                status: "Active",
                source_system: "ORACLE_APEX_BRIDGE",
                created_at: now,
                updated_at: now,
            });
            imported++;
        }

        res.json({
            success: true,
            importedCount: imported,
            message: `Imported ${imported} Oracle APEX order rows into ERP SYSTEM.`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to import Oracle APEX rows" });
    }
});

// SourceForge Open-Source ERP Directory (Live REST) & Open-Source Oracle APEX Search
app.get("/api/open-erp/sourceforge/catalog", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const data = await fetchSourceForgeErpCatalog();
        res.json({ success: true, ...data });
    } catch (error: any) {
        res.status(502).json({ error: error.message || "Failed to fetch SourceForge ERP catalog" });
    }
});

app.post("/api/open-erp/sourceforge/inspect", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const rawProject = String(req.body?.project || "").trim();
        const project = await inspectSourceForgeProject(rawProject);
        res.json({ success: true, project });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to inspect SourceForge project" });
    }
});

app.get("/api/open-erp/apex-oss/search", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const q = String(req.query?.q || "oracle apex erp").trim();
        const data = await searchOpenSourceApexErpRepos(q);
        res.json({ success: true, ...data });
    } catch (error: any) {
        res.status(502).json({ error: error.message || "Failed to search open-source Oracle APEX projects" });
    }
});

// Hands-On Practice Lab Execution (Odoo / ERPNext / Dolibarr / Onfinity interactive workflow)
app.post("/api/open-erp/sandbox/execute", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const platform = String(req.body?.platform || "odoo") as OpenErpPlatform;
        const action = String(req.body?.action || "create_work_order") as SandboxWorkflowAction;
        if (!["odoo", "erpnext", "dolibarr", "onfinity"].includes(platform)) {
            return res.status(400).json({ error: "Invalid platform. Choose odoo, erpnext, dolibarr, or onfinity." });
        }
        if (!["create_buyer", "create_work_order", "create_chemical_po"].includes(action)) {
            return res.status(400).json({ error: "Invalid sandbox action." });
        }

        const payload = buildRealWorldErpPayload(platform, action, {
            buyerName: String(req.body?.buyerName || "H&M Bangladesh").trim(),
            fileNo: String(req.body?.fileNo || "111-9001").trim(),
            styleNo: String(req.body?.styleNo || "8763").trim(),
            qty: Math.max(1, Number(req.body?.qty) || 1200),
            washType: String(req.body?.washType || "Enzyme Stone Wash").trim(),
            chemicalName: String(req.body?.chemicalName || "Neutral Cellulase Enzyme").trim(),
            chemicalKg: Math.max(1, Number(req.body?.chemicalKg) || 25),
        });

        // Persist into live ERP collection so hands-on actions have real effect
        await db.setDoc(payload.targetCollection, payload.localDoc.id, payload.localDoc);

        const runId = `run_${Date.now()}`;
        const runLog = {
            id: runId,
            platform,
            action,
            protocol: payload.protocol,
            endpoint: payload.endpoint,
            method: payload.method,
            targetCollection: payload.targetCollection,
            createdDocId: payload.localDoc.id,
            summary: payload.localDoc.title || payload.localDoc.name,
            user: (req as any).user?.username || "operator",
            created_at: new Date().toISOString(),
        };
        await db.setDoc("open_erp_lab_runs", runId, runLog);

        res.json({
            success: true,
            run: runLog,
            requestPreview: {
                protocol: payload.protocol,
                endpoint: payload.endpoint,
                method: payload.method,
                headers: payload.headers,
                body: payload.body,
            },
            savedRecord: payload.localDoc,
            message: `Executed ${platform.toUpperCase()} (${payload.protocol}) workflow & saved to ${payload.targetCollection}.`,
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Sandbox execution failed" });
    }
});

app.get("/api/open-erp/docker-compose", authenticate, requireSuperAdmin, (req, res) => {
    const rawStack = String(req.query?.stack || "all").toLowerCase();
    const stack = (["odoo", "erpnext", "dolibarr", "onfinity", "oracle-free", "all"].includes(rawStack) ? rawStack : "all") as
        | "odoo"
        | "erpnext"
        | "dolibarr"
        | "onfinity"
        | "oracle-free"
        | "all";
    const yaml = generateOpenSourceErpCompose(stack);
    res.setHeader("Content-Disposition", `attachment; filename="docker-compose.${stack}.yml"`);
    res.setHeader("Content-Type", "text/yaml");
    res.send(yaml);
});

// Oracle FreeSQL / Oracle Database Free Thin-Mode Bridge (Super Admin Only)
async function resolveFreeSqlConfig(body: any): Promise<OracleFreeSqlConfig> {
    const saved = await db.getDoc("erp_integrations", "freesql_bridge").catch(() => null);
    const user = String(body?.user || saved?.user || "").trim();
    const password = String(body?.password || saved?.password || "");
    const connectString = String(body?.connectString || saved?.connectString || "").trim();
    const walletPassword = String(body?.walletPassword || saved?.walletPassword || "").trim();
    if (!user || !password || !connectString) {
        throw new Error("Oracle FreeSQL Schema User, Password, and SQL*Net Connect String are required.");
    }
    return {
        user,
        password,
        connectString,
        ...(walletPassword ? { walletPassword } : {}),
    };
}

app.post("/api/open-erp/freesql/connect", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const cfg = await resolveFreeSqlConfig(req.body);
        const testResult = await testOracleFreeSqlConnection(cfg);
        const existing = await db.getDoc("erp_integrations", "freesql_bridge").catch(() => null);
        await db.setDoc("erp_integrations", "freesql_bridge", {
            id: "freesql_bridge",
            user: cfg.user,
            password: cfg.password,
            connectString: cfg.connectString,
            walletPassword: cfg.walletPassword || "",
            lastCheck: testResult,
            lastSync: existing?.lastSync || null,
            updatedAt: new Date().toISOString(),
        });
        res.json({
            success: true,
            ...testResult,
            message: `Connected to Oracle FreeSQL (${testResult.schemaUser}) in ${testResult.latencyMs}ms`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to connect to Oracle FreeSQL" });
    }
});

app.post("/api/open-erp/freesql/execute", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const sql = String(req.body?.sql || "").trim();
        if (!sql) {
            return res.status(400).json({ error: "Enter a SQL or PL/SQL statement to execute." });
        }
        const cfg = await resolveFreeSqlConfig(req.body);
        const maxRows = Math.min(500, Math.max(1, Number(req.body?.maxRows) || 200));
        const result = await executeOracleSql(cfg, sql, maxRows);
        res.json({ success: true, ...result });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Oracle FreeSQL execution failed" });
    }
});

app.post("/api/open-erp/freesql/provision", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const cfg = await resolveFreeSqlConfig(req.body);
        const result = await provisionWashErpSchema(cfg);
        res.json({
            success: true,
            ...result,
            message: `Provisioned ${result.created.length} new tables (${result.existing.length} already existed) in ${result.latencyMs}ms.`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to provision ERP SYSTEM tables in Oracle FreeSQL" });
    }
});

app.post("/api/open-erp/freesql/sync", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const cfg = await resolveFreeSqlConfig(req.body);
        const [orders, rejections, loads] = await Promise.all([
            db.getDocs("erp_orders").catch(() => []),
            db.getDocs("wash_rejections").catch(() => []),
            db.getDocs("wash_mc_loads").catch(() => []),
        ]);
        const syncStats = await syncWashErpToOracleFreeSql(cfg, { orders, rejections, loads });
        const existing = await db.getDoc("erp_integrations", "freesql_bridge").catch(() => null);
        const lastSync = { ...syncStats, syncedAt: new Date().toISOString() };
        if (existing) {
            await db.setDoc("erp_integrations", "freesql_bridge", {
                ...existing,
                lastSync,
            });
        }
        res.json({
            success: true,
            ...lastSync,
            message: `Synced ${syncStats.ordersSynced} orders, ${syncStats.rejectionsSynced} rejections, and ${syncStats.loadsSynced} machine loads to Oracle FreeSQL.`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to sync ERP SYSTEM data to Oracle FreeSQL" });
    }
});

app.post("/api/open-erp/freesql/quicksql", authenticate, requireSuperAdmin, (req, res) => {
    try {
        const quickSql = String(req.body?.quickSql || "");
        const ddl = convertQuickSqlToOracleDdl(quickSql);
        res.json({ success: true, ddl });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "QuickSQL conversion failed" });
    }
});

// Dashboard Oracle APEX SQL Workshop (Live ERP SYSTEM SQL + Optional FreeSQL for Super Admin)
app.post("/api/apex/sql-query", authenticate, requireModuleAccess(["core", "wash", "shared"], "read"), async (req, res) => {
    try {
        const sql = String(req.body?.sql || "").trim();
        const target = String(req.body?.target || "wash-erp").toLowerCase();
        if (!sql) {
            return res.status(400).json({ error: "Please enter a SQL statement." });
        }

        if (target === "freesql") {
            if (!isSuperAdminUser((req as any).user)) {
                return res.status(403).json({ error: "Forbidden: FreeSQL target requires Super Admin privileges." });
            }
            const cfg = await resolveFreeSqlConfig({});
            const oracleRes = await executeOracleSql(cfg, sql, 100);
            const headers = oracleRes.columns.length > 0 ? oracleRes.columns : ["STATUS", "ROWS_AFFECTED"];
            const rows = oracleRes.columns.length > 0
                ? oracleRes.rows.map((r) => headers.map((h) => r[h] ?? ""))
                : [["Statement executed on Oracle FreeSQL", oracleRes.rowsAffected]];
            return res.json({
                success: true,
                sourceLabel: `Oracle FreeSQL (${cfg.user.toUpperCase()})`,
                headers,
                rows,
                dbmsOutput: oracleRes.dbmsOutput,
                executionMs: oracleRes.executionMs,
            });
        }

        const [orders, loads, rejections, dailyLogs, archive] = await Promise.all([
            db.getDocs("erp_orders").catch(() => []),
            db.getDocs("wash_mc_loads").catch(() => []),
            db.getDocs("wash_rejections").catch(() => []),
            db.getDocs("daily_logs").catch(() => []),
            db.getDocs("buyer_data_bank").catch(() => []),
        ]);
        const result = executeLocalWashSqlQuery(sql, { orders, loads, rejections, dailyLogs, archive });
        res.json({ success: true, ...result });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "SQL query failed" });
    }
});

app.get("/api/admin/users", authenticate, authorize(["module_admin"]), async (req, res) => {
    try {
        const currentUser = (req as any).user;
        const isSuperAdmin = isSuperAdminUser(currentUser);
        const callerRole = normalizeRole(currentUser?.role, currentUser?.username);
        const callerUnits = normalizeAllowedUnits(currentUser?.allowed_units, callerRole);

        const users = await db.getDocs("users");
        const sanitizedUsers = users
            .map(user => {
                const { password_hash, ...rest } = user;
                const role = normalizeRole(rest.role, rest.username);
                return {
                    ...rest,
                    role,
                    allowed_units: normalizeAllowedUnits(rest.allowed_units, role)
                };
            })
            .filter(user => {
                if (isSuperAdmin) return true;
                // Module Admins NEVER see Super Admin or System Admin accounts, nor users outside their own module(s)
                if (user.role === "super_admin" || user.role === "admin") return false;
                if (user.id.toLowerCase() === String(currentUser.id || "").toLowerCase()) return true;
                return areUnitsSubset(user.allowed_units, callerUnits);
            });
        res.json(sanitizedUsers);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch users" });
    }
});

app.post("/api/admin/users", authenticate, authorize(["module_admin"]), async (req, res) => {
    const { username, password, role, allowed_units } = req.body || {};
    const normalizedUsername = String(username || "").trim().toLowerCase();
    const rawRole = String(role || "").trim().toLowerCase();
    if (!normalizedUsername || !password || !rawRole) return res.status(400).json({ error: "Missing fields" });

    if (!/^[a-z0-9._-]{3,32}$/.test(normalizedUsername)) {
        return res.status(400).json({ error: "User ID must be 3-32 characters (letters, numbers, ., _, -)." });
    }

    if (String(password).length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const currentUser = (req as any).user;
    const isSuperAdmin = isSuperAdminUser(currentUser);
    const callerRole = normalizeRole(currentUser?.role, currentUser?.username);
    const callerUnits = normalizeAllowedUnits(currentUser?.allowed_units, callerRole);

    if (rawRole === "super_admin") {
        return res.status(403).json({ error: "Super User (super_admin) role is reserved strictly for first-time initial setup." });
    }

    const canonicalRole = rawRole === "wash_md" || rawRole === "md" ? "managing_director" : rawRole;
    if (!ASSIGNABLE_ROLES.includes(canonicalRole as any)) {
        return res.status(400).json({ error: `Invalid ERP role: ${rawRole}` });
    }

    // Module Admins can ONLY create Operator, Reporter, or Viewer accounts strictly within their own module(s)
    if (!isSuperAdmin && !MODULE_ADMIN_CREATABLE_ROLES.includes(canonicalRole as any)) {
        return res.status(403).json({
            error: "Module Admins can only create Operator (Data Entry), Reporter (Report Editor), or Viewer (Read Only) accounts."
        });
    }

    const normalizedRole = normalizeRole(canonicalRole, normalizedUsername);
    const requestedUnits = normalizeAllowedUnits(allowed_units, normalizedRole);

    if (!isSuperAdmin && !areUnitsSubset(requestedUnits, callerUnits)) {
        return res.status(403).json({
            error: "Module Admins can only assign users to their own authorized module(s)."
        });
    }

    const finalUnits: PrimaryErpModule[] | ["all"] = isSuperAdmin
        ? requestedUnits
        : (requestedUnits[0] === "all" ? (callerUnits as PrimaryErpModule[]) : (requestedUnits as PrimaryErpModule[]));

    try {
        const existingUser = await db.getDoc("users", normalizedUsername);
        if (existingUser) return res.status(400).json({ error: "User already exists" });

        const hashedPassword = await bcrypt.hash(String(password), 10);
        await db.setDoc("users", normalizedUsername, {
            id: normalizedUsername,
            username: normalizedUsername,
            password_hash: hashedPassword,
            role: normalizedRole,
            allowed_units: finalUnits,
            status: "active",
            created_by: currentUser.id,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        });
        res.status(201).json({ success: true });
    } catch (error: any) {
        console.error("[ADMIN/USERS] Create user failed:", error?.message || error);
        if (String(error?.message || "").toLowerCase().includes("unique constraint")) {
            return res.status(400).json({ error: "User already exists" });
        }
        res.status(500).json({ error: "Failed to create user" });
    }
});

app.patch("/api/admin/users/:id", authenticate, authorize(["module_admin"]), async (req, res) => {
    const { id } = req.params;
    const { role, status, password, allowed_units } = req.body || {};
    
    const currentUser = (req as any).user;
    const isSuperAdmin = isSuperAdminUser(currentUser);
    const callerRole = normalizeRole(currentUser?.role, currentUser?.username);
    const callerUnits = normalizeAllowedUnits(currentUser?.allowed_units, callerRole);
    const targetUserId = id.toLowerCase();
    const rawRole = role ? String(role).trim().toLowerCase() : undefined;

    if (password !== undefined && String(password).length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    if (status !== undefined && status !== "active" && status !== "inactive") {
        return res.status(400).json({ error: "Invalid status value." });
    }

    try {
        const targetUser = await db.getDoc("users", targetUserId);
        if (!targetUser) {
            return res.status(404).json({ error: "User not found" });
        }

        // 1. Strictly forbid blocking, modifying, or overriding the Super User profile
        if (isSuperAdminUser(targetUser)) {
            return res.status(403).json({ error: "The Super User (super_admin) account is protected and cannot be modified or deactivated here." });
        }

        if (rawRole === "super_admin") {
            return res.status(403).json({ error: "Cannot assign super_admin role to additional users." });
        }

        const canonicalPatchRole = rawRole === "wash_md" || rawRole === "md" ? "managing_director" : rawRole;
        if (canonicalPatchRole && !ASSIGNABLE_ROLES.includes(canonicalPatchRole as any)) {
            return res.status(400).json({ error: `Invalid ERP role: ${rawRole}` });
        }

        const targetRole = normalizeRole(targetUser.role, targetUser.username);
        const targetUnits = normalizeAllowedUnits(targetUser.allowed_units, targetRole);

        // 2. Module Admin boundaries: can only modify Operator/Reporter/Viewer accounts strictly inside their own module(s)
        if (!isSuperAdmin) {
            if (!MODULE_ADMIN_CREATABLE_ROLES.includes(targetRole)) {
                return res.status(403).json({ error: "Only Super Admin can modify Admin or Module Admin accounts." });
            }
            if (!areUnitsSubset(targetUnits, callerUnits)) {
                return res.status(403).json({ error: "Forbidden: You cannot modify users belonging to another module." });
            }
            if (canonicalPatchRole && !MODULE_ADMIN_CREATABLE_ROLES.includes(canonicalPatchRole as any)) {
                return res.status(403).json({ error: "Module Admins can only assign Operator, Reporter, or Viewer roles." });
            }
        }

        const effectiveRole = normalizeRole(canonicalPatchRole || targetUser.role, targetUser.username);
        const nextAllowedUnits =
            allowed_units !== undefined
                ? normalizeAllowedUnits(allowed_units, effectiveRole)
                : canonicalPatchRole && isSuperAdmin
                    ? normalizeAllowedUnits(targetUser.allowed_units, effectiveRole)
                    : undefined;

        if (!isSuperAdmin && nextAllowedUnits && !areUnitsSubset(nextAllowedUnits, callerUnits)) {
            return res.status(403).json({ error: "Forbidden: Cannot assign a user outside your own module(s)." });
        }

        const passwordHash = password ? await bcrypt.hash(String(password), 10) : undefined;

        await db.updateDoc("users", targetUserId, {
            ...(canonicalPatchRole && { role: effectiveRole }),
            ...(nextAllowedUnits && { allowed_units: nextAllowedUnits }),
            ...(status && { status }),
            ...(passwordHash && { password_hash: passwordHash }),
            updated_at: new Date().toISOString()
        });
        res.json({ success: true });
    } catch (error: any) {
        console.error("[ADMIN/USERS] Update user failed:", error?.message || error);
        res.status(500).json({ error: "Update failed" });
    }
});

app.delete("/api/admin/users/:id", authenticate, authorize(["module_admin"]), async (req, res) => {
    const { id } = req.params;
    
    const currentUser = (req as any).user;
    const isSuperAdmin = isSuperAdminUser(currentUser);
    const callerRole = normalizeRole(currentUser?.role, currentUser?.username);
    const callerUnits = normalizeAllowedUnits(currentUser?.allowed_units, callerRole);
    const targetUserId = id.toLowerCase();

    try {
        const targetUser = await db.getDoc("users", targetUserId);
        if (!targetUser) {
            return res.status(404).json({ error: "User not found" });
        }

        // 1. Super User cannot be deleted
        if (isSuperAdminUser(targetUser)) {
            return res.status(403).json({ error: "Super User (super_admin) cannot be deleted." });
        }

        const targetRole = normalizeRole(targetUser.role, targetUser.username);
        const targetUnits = normalizeAllowedUnits(targetUser.allowed_units, targetRole);

        // 2. Module Admin boundaries: strictly own module + Operator/Reporter/Viewer only
        if (!isSuperAdmin) {
            if (!MODULE_ADMIN_CREATABLE_ROLES.includes(targetRole)) {
                return res.status(403).json({ error: "Only Super Admin can delete Admin or Module Admin accounts." });
            }
            if (!areUnitsSubset(targetUnits, callerUnits)) {
                return res.status(403).json({ error: "Forbidden: You cannot delete users belonging to another module." });
            }
        }

        await db.deleteDoc("users", targetUserId);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: "Deletion failed" });
    }
});

// ERP API
app.post("/api/erp/upload", authenticate, requireModuleAccess(["wash", "garments", "textile"], "write"), upload.single("file"), async (req: any, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
    
    // Find the actual header row index by scanning for 'Buyer'
    let headerRowIndex = 0;
    for (let i = 0; i < Math.min(data.length, 10); i++) {
        const rowStr = Array.isArray(data[i]) ? data[i].join("").toLowerCase() : "";
        if (rowStr.includes("buyer")) {
            headerRowIndex = i;
            break;
        }
    }

    // Improved mapping with header detection
    const headers = data[headerRowIndex].map((h: any) => String(h || "").toLowerCase().trim());
    
    const findCol = (possibleNames: string[]) => {
      const idx = headers.findIndex(h => possibleNames.some(name => h.includes(name.toLowerCase())));
      return idx;
    };

    const colMap = {
      buyer: findCol(['buyer']),
      shipDate: findCol(['ship date', 'erp date', 'date']),
      fileNo: findCol(['file', 'job ref', 'file no']),
      styleNo: findCol(['style']),
      color: findCol(['color', 'item', 'item list']),
      cplQty: findCol(['cpl qty', 'cpl']),
      orderQty: findCol(['order qty', 'qty']),
      floor: findCol(['floor', 'sew floor']),
      washType: findCol(['wash type', 'type of wash']),
      status: findCol(['status', 'wash status']),
      plan: findCol(['plan', 'p.p/ plan']),
      remarks: findCol(['remarks', '1st tod', 'remark']),
      printEmb: findCol(['print', 'emb']),
      sourceRef: findCol(['source'])
    };

    const rows = data.slice(headerRowIndex + 1).map((row: any) => {
      const getValue = (idx: number) => idx !== -1 ? String(row[idx] || "").trim() : "";
      
      return {
        buyer: getValue(colMap.buyer),
        erp_ship_date: getValue(colMap.shipDate),
        erp_date: getValue(colMap.shipDate),
        file_no: getValue(colMap.fileNo),
        style_no: getValue(colMap.styleNo),
        color: getValue(colMap.color),
        item: getValue(colMap.color),
        cpl_qty_kg: Number(getValue(colMap.cplQty).replace(/,/g, "")) || 0,
        order_qty: Number(getValue(colMap.orderQty).replace(/,/g, "")) || 0,
        floor: getValue(colMap.floor),
        sew_floor: getValue(colMap.floor),
        wash_type: getValue(colMap.washType),
        status: getValue(colMap.status) || "New",
        plan: getValue(colMap.plan),
        print_emb: getValue(colMap.printEmb),
        source_ref: getValue(colMap.sourceRef),
        remarks: getValue(colMap.remarks)
      };
    }).filter(row => row.buyer && row.file_no);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ error: "Failed to parse Excel file" });
  }
});

// All-Module Planning Department Overview (Live Order Flow, 30/31-Day TNA Calendar & Shipment Follow-Up)
const PLANNING_UNITS: PrimaryErpModule[] = [
    "core",
    "textile",
    "garments",
    "print-emb",
    "wash",
    "logistics",
    "shared",
];

function stripFinancialFieldsFromMerchOrder(order: any) {
    if (!order || typeof order !== "object") return order;
    const { costing, ...rest } = order;
    return rest;
}

app.get("/api/planning/overview", authenticate, requireModuleAccess(PLANNING_UNITS, "read"), async (req: any, res) => {
    try {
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

        const canSeeFinancials = Boolean(
            req.user &&
            (isSuperAdminUser(req.user) ||
                req.user.role === "wash_md" ||
                req.user.role === "wash_manager" ||
                req.user.role === "md" ||
                req.user.role === "manager")
        );

        const merchandisingOrders = Array.isArray(merchandisingOrdersRaw)
            ? merchandisingOrdersRaw.map((mo: any) => (canSeeFinancials ? mo : stripFinancialFieldsFromMerchOrder(mo)))
            : [];

        res.json({
            erpOrders,
            dailyLogs,
            merchandisingOrders,
            workOrders,
            syncedAt: new Date().toISOString(),
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load planning overview" });
    }
});

// Enterprise RMG Report Register (Fabric, Dyeing, Cutting, Print, Wash, Input, Sewing NPT/HP/EOD, Subcontract, Reverse, Carton, Shipment)
app.get("/api/report-register", authenticate, requireModuleAccess(PLANNING_UNITS, "read"), async (req: any, res) => {
    try {
        const data = await buildReportRegisterData(db, {
            from: typeof req.query.from === "string" ? req.query.from : undefined,
            to: typeof req.query.to === "string" ? req.query.to : undefined,
            buyer: typeof req.query.buyer === "string" ? req.query.buyer : undefined,
            unit: typeof req.query.unit === "string" ? req.query.unit : undefined,
        });
        res.json(data);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load report register" });
    }
});

app.post("/api/report-register/sewing-log", authenticate, requireModuleAccess(["garments", "core", "shared"], "write"), async (req: any, res) => {
    try {
        const created = await createSewingLineLog(db, req.body || {}, String(req.user?.username || "operator"));
        res.status(201).json(created);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save sewing line log" });
    }
});

app.delete("/api/report-register/sewing-log/:id", authenticate, requireModuleAccess(["garments", "core", "shared"], "delete"), async (req: any, res) => {
    try {
        await deleteSewingLineLog(db, req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to delete sewing line log" });
    }
});

// ProactivePlan & Built-in CPM + Cloud Engine
// Accessible to Planning teams across all 7 ERP modules via checkModuleAccess(userId, moduleId)
app.post("/api/ai/proactive-plan", authenticate, requireModuleAccess(PLANNING_UNITS, "write"), async (req: any, res) => {
    try {
        const { orders, provider, options } = req.body || {};
        let ordersToPlan = orders;
        if (!ordersToPlan || !Array.isArray(ordersToPlan) || ordersToPlan.length === 0) {
            ordersToPlan = await db.getDocs("erp_orders");
        }
        const plan = await generateProactivePlan({
            orders: ordersToPlan,
            provider,
            options
        });

        await db.setDoc("proactive_plans", "latest", plan).catch(() => {});
        res.json(plan);
    } catch (error: any) {
        console.error("[AI] Error generating proactive plan:", error);
        res.status(500).json({ error: error.message || "Failed to generate AI plan" });
    }
});

app.get("/api/ai/proactive-plan/latest", authenticate, requireModuleAccess(PLANNING_UNITS, "read"), async (req: any, res) => {
    try {
        const plan = await db.getDoc("proactive_plans", "latest");
        if (!plan) return res.status(404).json({ error: "No saved plan found" });
        res.json(plan);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/ai/scenario-simulate", authenticate, requireModuleAccess(PLANNING_UNITS, "read"), async (req: any, res) => {
    try {
        const { prompt, orders, currentPlan, provider } = req.body || {};
        if (!prompt) return res.status(400).json({ error: "Scenario prompt is required" });
        let ordersList = orders;
        if (!ordersList || !Array.isArray(ordersList)) {
            ordersList = await db.getDocs("erp_orders");
        }
        const result = await simulatePlanningScenario({
            prompt,
            orders: ordersList,
            currentPlan,
            provider
        });
        res.json(result);
    } catch (error: any) {
        console.error("[AI] Error simulating scenario:", error);
        res.status(500).json({ error: error.message || "Failed to simulate scenario" });
    }
});

// ============================================================================
// MODULE-SCOPED AI AUTO-EXCEL SKILL (STRICT USER-ID ACCESS ISOLATION)
// ============================================================================
app.get("/api/ai/excel-skill/scope", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const templates = getModuleExcelTemplatesForUser(userScope);
        res.json({
            userScope,
            templates,
            isolationMode: "strict-user-id-module-rbac",
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to resolve AI Excel skill scope" });
    }
});

app.post("/api/ai/excel-skill/generate", authenticate, async (req: any, res) => {
    try {
        const { prompt, modules, status, search } = req.body || {};
        const result = await generateModuleScopedExcelWorkbook(db, req.user, {
            prompt: typeof prompt === "string" ? prompt : "",
            modules: Array.isArray(modules) ? modules : undefined,
            status: typeof status === "string" ? status : "ALL",
            search: typeof search === "string" ? search : "",
        });

        if (!result.allowed && "violation" in result) {
            return res.status(403).json({
                accessDenied: true,
                error: result.violation.refusalMessage || "Cross-module access denied.",
                deniedModules: result.violation.deniedModules,
                deniedModuleLabels: result.violation.deniedModuleLabels,
                authorizedModules: result.userScope.authorizedModules,
                authorizedModuleLabels: result.userScope.authorizedModuleLabels,
                userId: result.userScope.username,
            });
        }
        if (!("workbookBuffer" in result)) {
            return res.status(403).json({ accessDenied: true, error: "Cross-module access denied." });
        }

        res.json({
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
    } catch (error: any) {
        console.error("[AI EXCEL SKILL] Generate error:", error);
        res.status(500).json({ error: error.message || "Failed to generate scoped Excel dataset" });
    }
});

app.post("/api/ai/excel-skill/download", authenticate, async (req: any, res) => {
    try {
        const { prompt, modules, status, search } = req.body || {};
        const result = await generateModuleScopedExcelWorkbook(db, req.user, {
            prompt: typeof prompt === "string" ? prompt : "",
            modules: Array.isArray(modules) ? modules : undefined,
            status: typeof status === "string" ? status : "ALL",
            search: typeof search === "string" ? search : "",
        });

        if (!result.allowed && "violation" in result) {
            return res.status(403).json({
                accessDenied: true,
                error: result.violation.refusalMessage || "Cross-module Excel download denied.",
                deniedModules: result.violation.deniedModules,
                authorizedModules: result.userScope.authorizedModules,
            });
        }
        if (!("workbookBuffer" in result)) {
            return res.status(403).json({ accessDenied: true, error: "Cross-module Excel download denied." });
        }

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${result.fileName}"`
        );
        res.setHeader("X-ERP-User-Scope", result.selectedModules.join(","));
        res.send(result.workbookBuffer);
    } catch (error: any) {
        console.error("[AI EXCEL SKILL] Download error:", error);
        res.status(500).json({ error: error.message || "Failed to download scoped Excel workbook" });
    }
});

// Built-in ERP Chat with Strict User-ID Module-Isolated Live ERP Database Access
app.post("/api/ai/chat", authenticate, async (req: any, res) => {
    try {
        const { messages, provider, browserCacheContext } = req.body || {};
        if (!Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({ error: "Messages array is required" });
        }

        const userScope = resolveAiUserScope(req.user);
        const lastUserText = [...messages].reverse().find((m: any) => m?.role === "user")?.content || "";

        // 1. HARD BLOCK cross-module read/export attempts BEFORE touching unauthorized collections
        const violation = detectCrossModuleViolation(lastUserText, userScope);
        if (violation.blocked) {
            await recordAiAccessAudit(db, userScope, "AI_CHAT_CROSS_MODULE_BLOCKED", {
                query: String(lastUserText).slice(0, 180),
                deniedModules: violation.deniedModules,
                authorizedModules: userScope.authorizedModules,
            });
            return res.json({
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

        // 2. Load ONLY database collections belonging to this User ID's authorized modules
        const scopedData = await loadScopedErpDataForUser(db, userScope);
        const safeBrowserCache = sanitizeBrowserCacheContext(browserCacheContext, userScope);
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
            provider,
            canViewFinancials: userScope.canViewFinancials,
            userScope,
        });

        // Auto-store Q&A fact into rolling 5-year Support memory tagged strictly with userId & allowedModules
        if (lastUserText.trim().length >= 3 && result?.reply) {
            const memId = `mem5y-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const dhakaDate = new Date(Date.now() + 6 * 3600 * 1000).toISOString().split("T")[0];
            db.setDoc("support_5yr_memory", memId, {
                id: memId,
                date: dhakaDate,
                userId: userScope.userId,
                username: userScope.username,
                allowedModules: userScope.authorizedModules,
                domain: result.intentDomain || "general",
                query: String(lastUserText).slice(0, 220),
                summary: String(result.reply).replace(/\s+/g, " ").slice(0, 320),
                createdAt: new Date().toISOString()
            }).catch(() => {});
        }

        res.json(result);
    } catch (error: any) {
        console.error("[AI CHAT] Error:", error);
        res.status(500).json({ error: error.message || "Support request failed" });
    }
});

// ============================================================================
// PERMANENT SUPPORT MEMORY, 5-YEAR HISTORY, 100MB CACHE SYNC & SKILLS (MODULE-ISOLATED)
// ============================================================================
app.get("/api/support/cache-snapshot", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const cutoffYear = (new Date(Date.now() + 6 * 3600 * 1000).getUTCFullYear() - 5);
        const minDateIso = `${cutoffYear}-01-01`;

        const scopedData = await loadScopedErpDataForUser(db, userScope);

        const logs5y = scopedData.logs.filter((l: any) => !l.log_date || String(l.log_date) >= minDateIso);
        const shift5y = scopedData.shiftReports.filter((s: any) => !s.date || String(s.date) >= minDateIso);
        const mem5y = scopedData.fiveYearMemories.filter((m: any) => !m.date || String(m.date) >= minDateIso);

        res.json({
            syncedAt: new Date().toISOString(),
            retentionWindowStart: minDateIso,
            maxBrowserCacheMb: 100,
            userId: userScope.userId,
            username: userScope.username,
            authorizedModules: userScope.authorizedModules,
            orders: scopedData.orders,
            logs: logs5y,
            archivedOrders: scopedData.archivedOrders,
            shiftReports: shift5y,
            washRejections: scopedData.washRejections,
            suiteRecords: scopedData.suiteRecords,
            cplFabricOrders: scopedData.cplFabricOrders,
            skills: scopedData.customKnowledge,
            memories: mem5y
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to build cache snapshot" });
    }
});

app.get("/api/support/memory-5yr", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const cutoffYear = (new Date(Date.now() + 6 * 3600 * 1000).getUTCFullYear() - 5);
        const minDateIso = `${cutoffYear}-01-01`;
        const scopedData = await loadScopedErpDataForUser(db, userScope);
        const filtered = scopedData.fiveYearMemories
            .filter((m: any) => !m.date || String(m.date) >= minDateIso)
            .sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        res.json({
            count: filtered.length,
            retentionStart: minDateIso,
            authorizedModules: userScope.authorizedModules,
            memories: filtered.slice(0, 100)
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load 5-year memory" });
    }
});

app.get("/api/support/history", authenticate, async (req: any, res) => {
    try {
        const key = String(req.user?.username || "default").toLowerCase();
        const doc = await db.getDoc("support_history", `thread_${key}`).catch(() => null);
        res.json({ messages: Array.isArray(doc?.messages) ? doc.messages : [] });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load support history" });
    }
});

app.post("/api/support/history", authenticate, async (req: any, res) => {
    try {
        const key = String(req.user?.username || "default").toLowerCase();
        const { messages } = req.body || {};
        if (!Array.isArray(messages)) {
            return res.status(400).json({ error: "messages array required" });
        }
        const trimmed = messages.slice(-60);
        await db.setDoc("support_history", `thread_${key}`, {
            id: `thread_${key}`,
            username: key,
            messages: trimmed,
            updatedAt: new Date().toISOString()
        });
        res.json({ success: true, count: trimmed.length });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to save support history" });
    }
});

app.delete("/api/support/history", authenticate, async (req: any, res) => {
    try {
        const key = String(req.user?.username || "default").toLowerCase();
        await db.deleteDoc("support_history", `thread_${key}`).catch(() => {});
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/support/skills", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const [scopedData, feedbackList] = await Promise.all([
            loadScopedErpDataForUser(db, userScope),
            db.getDocs("support_feedback").catch(() => [])
        ]);
        const scopedFeedback = userScope.isUnrestricted
            ? feedbackList
            : feedbackList.filter((f: any) => String(f?.username || "").toLowerCase() === userScope.username.toLowerCase());
        const upvotes = scopedFeedback.filter((f: any) => f.rating === "up").length;
        const downvotes = scopedFeedback.filter((f: any) => f.rating === "down").length;
        res.json({
            userScope,
            excelTemplates: getModuleExcelTemplatesForUser(userScope),
            builtInRules: DEFAULT_SUPPORT_KNOWLEDGE,
            learnedRules: scopedData.customKnowledge,
            stats: {
                upvotes,
                downvotes,
                learnedCount: scopedData.customKnowledge.length
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load skills" });
    }
});

app.post("/api/support/skills", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const { trigger, ruleText, category } = req.body || {};
        if (!ruleText || !String(ruleText).trim()) {
            return res.status(400).json({ error: "ruleText is required" });
        }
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
            createdAt: new Date().toISOString()
        };
        await db.setDoc("support_knowledge", id, ruleDoc);
        res.status(201).json(ruleDoc);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to save skill" });
    }
});

app.delete("/api/support/skills/:id", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const existing = await db.getDoc("support_knowledge", req.params.id).catch(() => null);
        if (existing && !userScope.isUnrestricted) {
            const owner = String(existing.createdByUserId || existing.createdBy || "").toLowerCase();
            if (owner && owner !== userScope.userId && owner !== userScope.username.toLowerCase()) {
                return res.status(403).json({ error: "Forbidden: You can only remove rules created by your User ID." });
            }
        }
        await db.deleteDoc("support_knowledge", req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/support/feedback", authenticate, async (req: any, res) => {
    try {
        const userScope = resolveAiUserScope(req.user);
        const { messageId, query, reply, rating, correctionNote } = req.body || {};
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
            createdAt: new Date().toISOString()
        });

        let learnedRule = null;
        if (correctionNote && String(correctionNote).trim()) {
            const ruleId = `skill-${Date.now()}`;
            const keywords = String(query || "")
                .toLowerCase()
                .replace(/[^\w\s-]/g, " ")
                .split(/\s+/)
                .filter(w => w.length >= 3)
                .slice(0, 4)
                .join(", ");
            learnedRule = {
                id: ruleId,
                trigger: keywords || "general",
                ruleText: String(correctionNote).trim(),
                category: "correction",
                confidenceScore: 100,
                usageCount: 1,
                moduleScope: userScope.authorizedModules,
                createdByUserId: userScope.userId,
                createdBy: userScope.username,
                createdAt: new Date().toISOString()
            };
            await db.setDoc("support_knowledge", ruleId, learnedRule);
        }

        res.json({ success: true, learnedRule });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Feedback failed" });
    }
});

// ============================================================================
// OPENREMOTE CORE IoT SMART TRACKING ENGINE (/api/iot/openremote/*)
// ============================================================================
app.get("/api/iot/openremote/state", authenticate, requireModuleAccess(["garments", "wash"], "read"), async (req, res) => {
    try {
        const state = await ensureOpenRemoteSeeded(db);
        const sortedEvents = [...state.events]
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
            .slice(0, 35);
        res.json({
            assets: state.assets,
            rules: state.rules,
            events: sortedEvents,
            config: state.config
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load OpenRemote state" });
    }
});

app.post("/api/iot/openremote/pulse", authenticate, requireModuleAccess(["garments", "wash"], "write"), async (req, res) => {
    try {
        const { assets, triggeredEvents } = await simulateTelemetryPulse(db);
        const state = await ensureOpenRemoteSeeded(db);
        const sortedEvents = [...state.events]
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
            .slice(0, 35);
        res.json({
            assets,
            triggeredEvents,
            rules: state.rules,
            events: sortedEvents
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to pulse telemetry" });
    }
});

app.post("/api/iot/openremote/asset", authenticate, requireModuleAccess(["garments", "wash"], "write"), async (req, res) => {
    try {
        const { name, type, protocol, zone, parentId, linkedOrderRef, linkedBuyer, initialAttributeName, initialAttributeValue, initialAttributeUnit } = req.body || {};
        if (!name || !String(name).trim()) {
            return res.status(400).json({ error: "Asset name is required" });
        }
        const asset = await createOpenRemoteAsset(db, {
            name: String(name),
            type: type || "WashMachineAsset",
            protocol: protocol || "MQTT",
            zone: zone || "Wash Floor",
            parentId,
            linkedOrderRef,
            linkedBuyer,
            initialAttributeName,
            initialAttributeValue,
            initialAttributeUnit
        });
        res.status(201).json(asset);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to create OpenRemote asset" });
    }
});

app.delete("/api/iot/openremote/asset/:id", authenticate, requireModuleAccess(["garments", "wash"], "delete"), async (req, res) => {
    try {
        if (req.params.id === "or-asset-plant-root") {
            return res.status(400).json({ error: "Root factory asset cannot be deleted" });
        }
        await db.deleteDoc("iot_assets", req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.patch("/api/iot/openremote/asset/:id/attribute", authenticate, requireModuleAccess(["garments", "wash"], "write"), async (req, res) => {
    try {
        const { attributeName, value, source, linkedOrderRef } = req.body || {};
        if (!attributeName) {
            return res.status(400).json({ error: "attributeName is required" });
        }
        const result = await writeAssetAttribute(db, {
            assetId: req.params.id,
            attributeName,
            value,
            source: source || "OpenRemote UI",
            linkedOrderRef
        });
        res.json(result);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to write attribute" });
    }
});

app.post("/api/iot/openremote/ingest", authenticate, requireModuleAccess(["garments", "wash"], "write"), async (req, res) => {
    try {
        const { assetId, attributeName, value, source, linkedOrderRef, autoLogBundlePcs } = req.body || {};
        if (!assetId || !attributeName) {
            return res.status(400).json({ error: "assetId and attributeName are required" });
        }
        const result = await writeAssetAttribute(db, {
            assetId,
            attributeName,
            value,
            source: source || "HTTP-Agent Ingest",
            linkedOrderRef
        });

        let loggedOrder: string | null = null;
        if (autoLogBundlePcs && Number(autoLogBundlePcs) > 0 && (linkedOrderRef || result.asset.linkedOrderRef)) {
            const targetRef = String(linkedOrderRef || result.asset.linkedOrderRef);
            const orders = await db.getDocs("erp_orders").catch(() => []);
            const matchedOrder = orders.find((o: any) =>
                String(o.file_no || "").toLowerCase() === targetRef.toLowerCase() ||
                String(o.id || "") === targetRef
            );
            if (matchedOrder) {
                const dhakaDate = new Intl.DateTimeFormat("en-CA", {
                    timeZone: "Asia/Dhaka",
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit"
                }).format(new Date());
                await db.addDoc("daily_logs", {
                    erp_order: matchedOrder.id,
                    log_date: dhakaDate,
                    received_qty: Number(autoLogBundlePcs),
                    delivered_qty: 0,
                    unit: "Pcs",
                    remarks: `Auto-logged by OpenRemote IoT Sensor (${result.asset.name})`,
                    created_by: (req as any).user?.username || "openremote-edge"
                });
                loggedOrder = matchedOrder.file_no || matchedOrder.id;
            }
        }

        res.json({ ...result, loggedOrder });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Telemetry ingest failed" });
    }
});

app.post("/api/iot/openremote/rule", authenticate, requireModuleAccess(["garments", "wash"], "write"), async (req, res) => {
    try {
        const { id, name, enabled, assetId, assetName, attributeName, operator, threshold, thenAction, severity } = req.body || {};
        if (!name || !assetId || !attributeName) {
            return res.status(400).json({ error: "Rule name, assetId and attributeName are required" });
        }
        const ruleId = id || `or-rule-${Date.now()}`;
        const existing = id ? await db.getDoc("iot_rules", id).catch(() => null) : null;
        const ruleDoc = {
            ...(existing || {}),
            id: ruleId,
            name,
            realm: "wash-factory",
            enabled: typeof enabled === "boolean" ? enabled : true,
            assetId,
            assetName: assetName || assetId,
            attributeName,
            operator: operator || ">",
            threshold,
            thenAction: thenAction || "Send Supervisor Alert",
            severity: severity || "warning",
            triggerCount: existing?.triggerCount || 0
        };
        await db.setDoc("iot_rules", ruleId, ruleDoc);
        res.json(ruleDoc);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.delete("/api/iot/openremote/rule/:id", authenticate, requireModuleAccess(["garments", "wash"], "delete"), async (req, res) => {
    try {
        await db.deleteDoc("iot_rules", req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/iot/openremote/bridge/sync", authenticate, requireModuleAccess(["garments", "wash"], "write"), async (req, res) => {
    try {
        const result = await syncExternalOpenRemoteManager(db, req.body || {});
        res.json(result);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "OpenRemote sync failed" });
    }
});

// ============================================================================
// SMART SHOP-FLOOR MES ROUTES (/api/mes/*) — GARMENTS UNIT PRODUCTION EXECUTION
// ============================================================================
app.get("/api/mes/state", authenticate, requireModuleAccess(["garments", "shared"], "read"), async (_req, res) => {
    try {
        const state = await getMesState(db);
        res.json(state);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load Shop-Floor MES state" });
    }
});

app.post("/api/mes/cut/bundles", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await createCutBundle(db, req.body || {}, req.user?.username || "Operator");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to create cut bundle" });
    }
});

app.post("/api/mes/kanban/requisitions", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await createKanbanRequisition(db, req.body || {}, req.user?.username || "Operator");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to create KANBAN requisition" });
    }
});

app.patch("/api/mes/kanban/requisitions/:id", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const nextStatus = String(req.body?.status || "").trim();
        const updated = await updateKanbanStatus(db, String(req.params.id), nextStatus, req.user?.username || "Supervisor");
        if (!updated) return res.status(404).json({ error: "Requisition not found" });
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update KANBAN requisition" });
    }
});

app.patch("/api/mes/iot/devices/:id", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const nextState = String(req.body?.state || "").trim();
        const updated = await toggleIotDeviceState(db, String(req.params.id), nextState);
        if (!updated) return res.status(404).json({ error: "IoT device not found" });
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update IoT device state" });
    }
});

app.post("/api/mes/inline/hourly", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await recordInlineHourly(db, req.body || {}, req.user?.username || "Operator");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to log hourly production" });
    }
});

app.post("/api/mes/npt", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await logNptEvent(db, req.body || {});
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to log NPT event" });
    }
});

app.patch("/api/mes/npt/:id", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const lostMins = req.body?.lost_mins !== undefined ? Number(req.body.lost_mins) : undefined;
        const updated = await closeNptEvent(db, String(req.params.id), lostMins);
        if (!updated) return res.status(404).json({ error: "NPT event not found" });
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to close NPT event" });
    }
});

app.post("/api/mes/skills", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await saveOperatorSkill(db, req.body || {});
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save operator skill" });
    }
});

app.post("/api/mes/balancing", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await saveLineBalancingLayout(db, req.body || {}, req.user?.username || "IE");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save line balancing layout" });
    }
});

app.post("/api/mes/qc/endline", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await recordEndlineQc(db, req.body || {}, req.user?.username || "QA");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to log end-line QC" });
    }
});

app.post("/api/mes/qc/defects", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await logQcDefectPoint(db, req.body || {});
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to log QC defect point" });
    }
});

app.patch("/api/mes/qc/defects/:id", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const updated = await updateQcDefectStatus(db, String(req.params.id), String(req.body?.rework_status || ""));
        if (!updated) return res.status(404).json({ error: "QC defect point not found" });
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update rework status" });
    }
});

app.post("/api/mes/andon", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await triggerAndonAlert(db, req.body || {}, req.user?.username || "Floor");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to trigger Andon alert" });
    }
});

app.patch("/api/mes/andon/:id", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const action = req.body?.action === "resolve" ? "resolve" : "acknowledge";
        const updated = await updateAndonAlertStatus(
            db,
            String(req.params.id),
            action,
            req.user?.username || "Mechanic",
            req.body?.root_cause
        );
        if (!updated) return res.status(404).json({ error: "Andon alert not found" });
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update Andon alert" });
    }
});

app.post("/api/mes/finishing", authenticate, requireModuleAccess("garments", "write"), async (req: any, res) => {
    try {
        const record = await recordFinishingOutput(db, req.body || {}, req.user?.username || "Finishing");
        res.status(201).json(record);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to record finishing output" });
    }
});

// ============================================================================
// DRAW.IO MODULE DASHBOARD DIAGRAMS & DESIGN-DRIVEN CAPACITY (/api/diagrams/*)
// ============================================================================
async function resolveAllowedDiagramUnitsForUser(req: any): Promise<DiagramUnitKey[]> {
    const userId = String(req.user?.id || req.user?.username || "");
    const allowed: DiagramUnitKey[] = [];
    for (const meta of ALL_DIAGRAM_UNITS) {
        const decision = await checkModuleAccess(userId, meta.key, {
            accessType: "read",
            db,
            userHint: req.user,
        });
        if (decision.allowed) {
            allowed.push(meta.key);
        }
    }
    return allowed;
}

app.get("/api/diagrams", authenticate, async (req: any, res) => {
    try {
        const allowedUnits = await resolveAllowedDiagramUnitsForUser(req);
        const diagrams = await listModuleDiagrams(db, allowedUnits);
        res.json({ diagrams });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load module diagrams" });
    }
});

app.get("/api/diagrams/:unitKey", authenticate, async (req: any, res) => {
    try {
        const unitKey = String(req.params.unitKey || "").trim().toLowerCase();
        if (!isDiagramUnitKey(unitKey)) {
            return res.status(400).json({ error: "Invalid ERP module unit key" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const decision = await checkModuleAccess(userId, unitKey, {
            accessType: "read",
            db,
            userHint: req.user,
        });
        if (!decision.allowed) {
            return res.status(403).json({ error: decision.reason || "Access denied to this module diagram" });
        }
        const blueprint = await getModuleDiagram(db, unitKey);
        res.json(blueprint);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load module diagram" });
    }
});

app.put("/api/diagrams/:unitKey", authenticate, async (req: any, res) => {
    try {
        const unitKey = String(req.params.unitKey || "").trim().toLowerCase();
        if (!isDiagramUnitKey(unitKey)) {
            return res.status(400).json({ error: "Invalid ERP module unit key" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const decision = await checkModuleAccess(userId, unitKey, {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!decision.allowed) {
            return res.status(403).json({ error: decision.reason || "Write access denied to this module diagram" });
        }
        const actor = req.user?.name || req.user?.username || "Planning Team";
        const saved = await saveModuleDiagram(db, unitKey, req.body || {}, actor);
        res.json(saved);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save module diagram" });
    }
});

app.post("/api/diagrams/:unitKey/reset", authenticate, async (req: any, res) => {
    try {
        const unitKey = String(req.params.unitKey || "").trim().toLowerCase();
        if (!isDiagramUnitKey(unitKey)) {
            return res.status(400).json({ error: "Invalid ERP module unit key" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const decision = await checkModuleAccess(userId, unitKey, {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!decision.allowed) {
            return res.status(403).json({ error: decision.reason || "Write access denied to reset module diagram" });
        }
        const actor = req.user?.name || req.user?.username || "Planning Team";
        const reset = await resetModuleDiagram(db, unitKey, actor);
        res.json(reset);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to reset module diagram" });
    }
});

// ============================================================================
// UNIVERSAL CROSS-MODULE BUYER BUDGET & REVENUE P&L (/api/module-revenue/*)
// ============================================================================
app.get("/api/module-revenue", authenticate, async (req: any, res) => {
    try {
        const allowedUnits = await resolveAllowedDiagramUnitsForUser(req);
        const revenues = await listModuleRevenues(db, allowedUnits);
        res.json({ revenues });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load module revenues" });
    }
});

app.get("/api/module-revenue/:unitKey", authenticate, async (req: any, res) => {
    try {
        const unitKey = String(req.params.unitKey || "").trim().toLowerCase();
        if (!isDiagramUnitKey(unitKey)) {
            return res.status(400).json({ error: "Invalid ERP module unit key" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const decision = await checkModuleAccess(userId, unitKey, {
            accessType: "read",
            db,
            userHint: req.user,
        });
        if (!decision.allowed) {
            return res.status(403).json({ error: decision.reason || "Access denied to this module revenue" });
        }
        const config = await getModuleRevenue(db, unitKey);
        res.json(config);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load module revenue" });
    }
});

app.put("/api/module-revenue/:unitKey", authenticate, async (req: any, res) => {
    try {
        const unitKey = String(req.params.unitKey || "").trim().toLowerCase();
        if (!isDiagramUnitKey(unitKey)) {
            return res.status(400).json({ error: "Invalid ERP module unit key" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const decision = await checkModuleAccess(userId, unitKey, {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!decision.allowed) {
            return res.status(403).json({ error: decision.reason || "Write access denied to update module revenue" });
        }
        const actor = req.user?.name || req.user?.username || "Finance & Planning";
        const saved = await saveModuleRevenue(db, unitKey, req.body || {}, actor);
        res.json(saved);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save module revenue" });
    }
});

// Generic Database API & Core Aliases
app.get("/api/orders", authenticate, requireModuleAccess(["wash", "textile", "garments"], "read"), async (req, res) => {
    try {
        const data = await db.getDocs("erp_orders");
        res.json(data);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================================================
// MULTI-BUYER WASH REJECTION REPORT ROUTES (/api/wash-rejections/*)
// ============================================================================
function normalizeWashDefectLabel(raw: any): string {
    const clean = String(raw || "").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    const low = clean.toLowerCase();
    const aliasMap: Record<string, string> = {
        "wash raject": "Wash Reject",
        "wash reject": "Wash Reject",
        "wash rejt": "Wash Reject",
        "neddle cut": "Needle Cut",
        "needle cut": "Needle Cut",
        "big sport": "Big Spot",
        "big spot": "Big Spot",
        "shade raject": "Shade Reject",
        "shade reject": "Shade Reject",
        "part shade": "Part Shade",
        "part & sleeve shade": "Part & Sleeve Shade",
        "part & sleeve shde": "Part & Sleeve Shade",
        "body hole": "Body Hole",
        "zipper rejection": "Zipper Rejection",
        "broken stitch": "Broken Stitch",
        "broken stich": "Broken Stitch",
        "oil spot": "Oil Spot",
        "oil sport": "Oil Spot",
    };
    return aliasMap[low] || clean;
}

function buildWashRejectionDoc(body: any, username: string) {
    const id = body.id || `rej-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let xs = Math.max(0, Number(body.xs) || 0);
    let s = Math.max(0, Number(body.s) || 0);
    let m = Math.max(0, Number(body.m) || 0);
    let l = Math.max(0, Number(body.l) || 0);
    let xl = Math.max(0, Number(body.xl) || 0);
    let xxl = Math.max(0, Number(body.xxl) || 0);
    let noSize = Math.max(0, Number(body.noSize) || 0);

    const customSizes: Record<string, number> = {};
    if (body.customSizes && typeof body.customSizes === "object" && !Array.isArray(body.customSizes)) {
        for (const [k, v] of Object.entries(body.customSizes)) {
            const label = String(k || "").trim();
            const val = Math.max(0, Number(v) || 0);
            if (!label || val <= 0) continue;
            customSizes[label] = val;
            const norm = label.toLowerCase().replace(/\s+/g, "");
            if (norm === "xs") xs = val;
            else if (norm === "s") s = val;
            else if (norm === "m") m = val;
            else if (norm === "l") l = val;
            else if (norm === "xl") xl = val;
            else if (norm === "xxl") xxl = val;
            else if (norm === "nosize") noSize = val;
        }
    }

    const customKeys = Object.keys(customSizes);
    const ttl = customKeys.length > 0
        ? Object.values(customSizes).reduce((acc, n) => acc + n, 0)
        : xs + s + m + l + xl + xxl + noSize;

    const rDateRaw = String(body.rDate || "").trim();
    const rDate = rDateRaw || new Date(Date.now() + 6 * 3600 * 1000).toISOString().split("T")[0];

    return {
        id,
        buyer: String(body.buyer || "Unknown").trim(),
        erpNo: String(body.erpNo || "").trim(),
        colour: String(body.colour || "").trim(),
        country: String(body.country || "").trim(),
        rDate,
        xs, s, m, l, xl, xxl, noSize,
        ...(customKeys.length > 0 ? { customSizes } : {}),
        ttl,
        rejectionType: String(body.rejectionType || "Before Wash Rejections").trim(),
        remarks: normalizeWashDefectLabel(body.remarks),
        updatedBy: username || "operator",
        updatedAt: new Date().toISOString()
    };
}

app.get("/api/wash-rejections", authenticate, requireModuleAccess("wash", "read"), async (req, res) => {
    try {
        const [entries, configDocs] = await Promise.all([
            db.getDocs("wash_rejections").catch(() => []),
            db.getDocs("wash_rejection_config").catch(() => [])
        ]);
        const config = configDocs.find((d: any) => d.id === "master_config") || null;
        res.json({
            entries,
            config: config ? {
                buyerSizeLists: {},
                customErpMasters: [],
                ...config
            } : {
                id: "master_config",
                sizeColumns: ["XS", "S", "M", "L", "XL", "XXL", "No Size"],
                sizeRatios: { XS: 5, S: 10, M: 20, L: 25, XL: 25, XXL: 15, "No Size": 0 },
                recvOverrides: {},
                customErpMasters: [],
                buyerSizeLists: {}
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load wash rejections" });
    }
});

app.post("/api/wash-rejections", authenticate, requireModuleAccess("wash", "write"), async (req: any, res) => {
    try {
        const doc = buildWashRejectionDoc(req.body || {}, req.user?.username || "operator");
        await db.setDoc("wash_rejections", doc.id, doc);
        res.status(201).json(doc);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to save wash rejection" });
    }
});

app.post("/api/wash-rejections/batch", authenticate, requireModuleAccess("wash", "write"), async (req: any, res) => {
    try {
        const { entries } = req.body || {};
        if (!Array.isArray(entries)) {
            return res.status(400).json({ error: "entries array is required" });
        }
        const saved: any[] = [];
        for (const item of entries) {
            const doc = buildWashRejectionDoc(item, req.user?.username || "operator");
            await db.setDoc("wash_rejections", doc.id, doc);
            saved.push(doc);
        }
        res.status(201).json({ count: saved.length, entries: saved });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Batch import failed" });
    }
});

app.post("/api/wash-rejections/config", authenticate, requireModuleAccess("wash", "write"), async (req: any, res) => {
    try {
        const body = req.body || {};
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
            updatedBy: req.user?.username || "operator",
            updatedAt: new Date().toISOString()
        };
        await db.setDoc("wash_rejection_config", "master_config", doc);
        res.json(doc);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to save rejection config" });
    }
});

app.delete("/api/wash-rejections/:id", authenticate, requireModuleAccess("wash", "delete"), async (req, res) => {
    try {
        await db.deleteDoc("wash_rejections", req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Delete failed" });
    }
});

app.get("/api/db/:collection", authenticate, requireCollectionAccess("read"), async (req, res) => {
    try {
        const data = await db.getDocs(req.params.collection);
        res.json(data);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/db/:collection/:id", authenticate, requireCollectionAccess("read"), async (req, res) => {
    try {
        const data = await db.getDoc(req.params.collection, req.params.id);
        if (!data) return res.status(404).json({ error: "Not found" });
        res.json(data);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/db/:collection", authenticate, requireCollectionAccess("write"), async (req, res) => {
    try {
        const id = await db.addDoc(req.params.collection, req.body);
        res.status(201).json({ id });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.patch("/api/db/:collection/:id", authenticate, requireCollectionAccess("write"), async (req, res) => {
    try {
        await db.updateDoc(req.params.collection, req.params.id, req.body);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.delete("/api/db/:collection/:id", authenticate, requireCollectionAccess("delete"), async (req, res) => {
    try {
        await db.deleteDoc(req.params.collection, req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/db/batch/:collection", authenticate, requireCollectionAccess("write"), async (req, res) => {
    try {
        const { operations, items } = req.body || {};
        if (Array.isArray(operations)) {
            for (const op of operations) {
                if (op.type === 'delete' && op.id) {
                    await db.deleteDoc(req.params.collection, String(op.id));
                } else if (op.type === 'set' || op.data) {
                    const docId = String(op.id || op.data?.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
                    await db.setDoc(req.params.collection, docId, { ...(op.data || {}), id: docId });
                }
            }
            return res.json({ success: true });
        }
        const rawItems = Array.isArray(req.body) ? req.body : Array.isArray(items) ? items : null;
        if (!rawItems) return res.status(400).json({ error: "Operations must be an array" });
        for (const item of rawItems) {
            if (!item || typeof item !== "object") continue;
            const docId = String(item.id || `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
            await db.setDoc(req.params.collection, docId, { ...item, id: docId });
        }
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================================================
// INDUSTRIAL ERP SYSTEM (ALL-IN-ONE) API GATEWAY (/api/erp-suite/*)
// ============================================================================
app.get("/api/erp-suite/state", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const requestedUnit = typeof req.query?.unit === "string" ? req.query.unit.trim().toLowerCase() : "";
        if (requestedUnit && requestedUnit !== "all") {
            const access = await checkModuleAccess(userId, requestedUnit, { accessType: "read", db, userHint: req.user });
            if (!access.allowed) {
                return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
            }
        }
        const state = await getIndustrialErpState(db);
        if (isSuperAdminUser(req.user)) {
            return res.json(state);
        }

        // Strict server-side module isolation via checkModuleAccess(userId, moduleId)
        const moduleCheckCache = new Map<string, boolean>();
        const canReadModule = async (mod: string) => {
            const key = String(mod || "core").toLowerCase();
            if (moduleCheckCache.has(key)) return moduleCheckCache.get(key)!;
            const decision = await checkModuleAccess(userId, key, { accessType: "read", db, userHint: req.user });
            moduleCheckCache.set(key, decision.allowed);
            return decision.allowed;
        };

        const filteredRecords: any[] = [];
        for (const r of state.records || []) {
            if (await canReadModule(String(r.unit || "core"))) {
                filteredRecords.push(r);
            }
        }

        const hasShared = await canReadModule("shared");
        const filteredWorkflows: any[] = [];
        for (const w of state.workflows || []) {
            if (
                hasShared ||
                (w.sourceUnit && (await canReadModule(String(w.sourceUnit)))) ||
                (w.targetUnit && (await canReadModule(String(w.targetUnit))))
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
            let allowedLog = false;
            for (const u of ["core", "textile", "garments", "print-emb", "wash", "logistics"]) {
                if (pathLower.includes(u) && (await canReadModule(u))) {
                    allowedLog = true;
                    break;
                }
            }
            if (allowedLog) filteredAuditLogs.push(a);
        }

        const unitCounts: Record<string, number> = {};
        for (const r of filteredRecords) {
            unitCounts[r.unit] = (unitCounts[r.unit] || 0) + 1;
        }

        res.json({
            ...state,
            records: filteredRecords,
            workflows: filteredWorkflows,
            auditLogs: filteredAuditLogs,
            unitCounts
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load Industrial ERP state" });
    }
});

app.post("/api/erp-suite/records", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const targetUnit = String(req.body?.unit || "core").toLowerCase();
        const access = await checkModuleAccess(userId, targetUnit, { accessType: "write", db, userHint: req.user });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "operator";
        const created = await createIndustrialErpRecord(db, req.body || {}, actor);
        res.status(201).json(created);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to create ERP record" });
    }
});

app.patch("/api/erp-suite/records/:id", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const existingRecord: any = await db.getDoc("erp_suite_records", req.params.id).catch(() => null);
        if (!existingRecord) {
            return res.status(404).json({ error: "Record not found" });
        }
        const existingUnit = String(existingRecord.unit || "core").toLowerCase();
        const existingAccess = await checkModuleAccess(userId, existingUnit, { accessType: "write", db, userHint: req.user });
        if (!existingAccess.allowed) {
            return res.status(existingAccess.statusCode).json({ error: existingAccess.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const targetUnit = req.body?.unit ? String(req.body.unit).toLowerCase() : null;
        if (targetUnit && targetUnit !== existingUnit) {
            const targetAccess = await checkModuleAccess(userId, targetUnit, { accessType: "write", db, userHint: req.user });
            if (!targetAccess.allowed) {
                return res.status(targetAccess.statusCode).json({ error: targetAccess.reason, code: "MODULE_ACCESS_DENIED" });
            }
        }
        const actor = req.user?.username || "operator";
        const updated = await updateIndustrialErpRecord(db, req.params.id, req.body || {}, actor);
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update ERP record" });
    }
});

app.delete("/api/erp-suite/records/:id", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const existingRecord: any = await db.getDoc("erp_suite_records", req.params.id).catch(() => null);
        if (!existingRecord) {
            return res.status(404).json({ error: "Record not found" });
        }
        const existingUnit = String(existingRecord.unit || "core").toLowerCase();
        const access = await checkModuleAccess(userId, existingUnit, { accessType: "delete", db, userHint: req.user });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "admin";
        await deleteIndustrialErpRecord(db, req.params.id, actor);
        res.json({ success: true });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to delete ERP record" });
    }
});

app.post("/api/erp-suite/handoff", authenticate, async (req: any, res) => {
    try {
        const { sourceRecordId, handoffType } = req.body || {};
        if (!sourceRecordId || !handoffType) {
            return res.status(400).json({ error: "sourceRecordId and handoffType are required" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const sourceRecord: any = await db.getDoc("erp_suite_records", String(sourceRecordId)).catch(() => null);
        if (!sourceRecord) {
            return res.status(404).json({ error: "Source record not found" });
        }
        const sourceUnit = String(sourceRecord.unit || "core").toLowerCase();
        const access = await checkModuleAccess(userId, sourceUnit, { accessType: "write", db, userHint: req.user });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "operator";
        const result = await executeCrossUnitHandoff(db, String(sourceRecordId), handoffType, actor);
        res.status(201).json(result);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Cross-unit handoff failed" });
    }
});

app.post("/api/erp-suite/workflow/:id/decide", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const workflowItem: any = await db.getDoc("erp_suite_workflows", req.params.id).catch(() => null);
        if (!workflowItem) {
            return res.status(404).json({ error: "Workflow item not found" });
        }
        const candidateUnits = [
            "shared",
            String(workflowItem.sourceUnit || "").toLowerCase(),
            String(workflowItem.targetUnit || "").toLowerCase(),
        ].filter(Boolean);
        const access = await checkModuleAccessAny(userId, candidateUnits, {
            accessType: "approve",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const decision = req.body?.decision === "Rejected" ? "Rejected" : "Approved";
        const actor = req.user?.username || "admin";
        const updated = await decideWorkflowItem(db, req.params.id, decision, actor);
        res.json(updated);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Workflow decision failed" });
    }
});

// ============================================================================
// MERCHANDISING ORDER BOOKING & 13-STAGE MASTER FLOW API (ROLE & MODULE SCOPED)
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

app.get("/api/merchandising/orders", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, ALL_MASTER_FLOW_UNITS, {
            accessType: "read",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const canViewFin = getRoleMeta(req.user?.role, req.user?.username).canViewFinancials;
        const [orders, blueprints] = await Promise.all([
            ensureMerchandisingOrdersSeeded(db),
            getUnitMicroFlowBlueprints(db),
        ]);
        res.json({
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
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load merchandising orders" });
    }
});

app.get("/api/merchandising/microflows", authenticate, async (req: any, res) => {
    try {
        const blueprints = await getUnitMicroFlowBlueprints(db);
        res.json({ blueprints, linkTargets: ERP_MODULE_LINK_TARGETS });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load unit micro-flows" });
    }
});

app.put("/api/merchandising/microflows/:stageKey", authenticate, requireSuperAdmin, async (req: any, res) => {
    try {
        const stageKey = String(req.params.stageKey || "").trim() as MasterStageKey;
        const actor = req.user?.username || "super_admin";
        const result = await saveUnitMicroFlowBlueprint(db, stageKey, req.body || {}, actor);
        res.json(result);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save micro-flow blueprint" });
    }
});

app.post("/api/merchandising/microflows/:stageKey/reset", authenticate, requireSuperAdmin, async (req: any, res) => {
    try {
        const stageKey = String(req.params.stageKey || "").trim() as MasterStageKey;
        const actor = req.user?.username || "super_admin";
        const blueprint = await resetUnitMicroFlowBlueprint(db, stageKey, actor);
        res.json({ blueprint });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to reset micro-flow blueprint" });
    }
});

app.post("/api/merchandising/orders", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, ["core", "garments", "wash"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "merchandiser";
        const [created, blueprints] = await Promise.all([
            createMerchandisingOrder(db, req.body || {}, actor),
            getUnitMicroFlowBlueprints(db),
        ]);
        const canViewFin = getRoleMeta(req.user?.role, req.user?.username).canViewFinancials;
        const hydrated = hydrateOrderWithMicroFlows(created, blueprints);
        res.status(201).json({
            ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
            traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to book merchandising order" });
    }
});

app.patch("/api/merchandising/orders/:id/routing", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, ["core", "garments", "wash"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "merchandiser";
        const [updated, blueprints] = await Promise.all([
            updateMerchandisingOrderRouting(db, req.params.id, req.body || {}, actor),
            getUnitMicroFlowBlueprints(db),
        ]);
        const canViewFin = getRoleMeta(req.user?.role, req.user?.username).canViewFinancials;
        const hydrated = hydrateOrderWithMicroFlows(updated, blueprints);
        res.json({
            ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
            traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update process routing" });
    }
});

app.patch("/api/merchandising/orders/:id/stage/:stageKey", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const existing: any = await db.getDoc("merchandising_orders", req.params.id).catch(() => null);
        if (!existing) {
            return res.status(404).json({ error: "Merchandising order not found" });
        }
        const stageKey = String(req.params.stageKey || "").trim() as MasterStageKey;
        const blueprints = await getUnitMicroFlowBlueprints(db);
        const bp = blueprints.find((b) => b.stageKey === stageKey);
        const targetStage = Array.isArray(existing.stages)
            ? existing.stages.find((s: any) => s.stageKey === stageKey)
            : null;
        if (!targetStage) {
            return res.status(404).json({ error: "Stage not found in this order's routing" });
        }
        const stageUnit = String(bp?.ownerUnit || targetStage.unit || "core").toLowerCase();
        const access = await checkModuleAccessAny(userId, [stageUnit, "core"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "operator";
        const updated = await updateMerchandisingOrderStage(db, req.params.id, stageKey, req.body || {}, actor);
        const canViewFin = getRoleMeta(req.user?.role, req.user?.username).canViewFinancials;
        const hydrated = hydrateOrderWithMicroFlows(updated, blueprints);
        res.json({
            ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
            traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update production stage" });
    }
});

app.patch("/api/merchandising/orders/:id/stage/:stageKey/micro-step/:stepId", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const existing: any = await db.getDoc("merchandising_orders", req.params.id).catch(() => null);
        if (!existing) {
            return res.status(404).json({ error: "Merchandising order not found" });
        }
        const stageKey = String(req.params.stageKey || "").trim() as MasterStageKey;
        const stepId = String(req.params.stepId || "").trim();
        const blueprints = await getUnitMicroFlowBlueprints(db);
        const hydrated = hydrateOrderWithMicroFlows(existing, blueprints);
        const targetStage = hydrated.stages.find((s) => s.stageKey === stageKey);
        if (!targetStage) {
            return res.status(404).json({ error: "Stage not found in this order's routing" });
        }
        const targetStep = (targetStage.details?.microSteps || []).find((ms: any) => ms.id === stepId);
        if (!targetStep) {
            return res.status(404).json({ error: "Micro-step not found in this unit flow" });
        }
        const allowedModules = Array.from(
            new Set([String(targetStep.linkedModule || "").toLowerCase(), String(targetStage.unit || "core").toLowerCase(), "core"].filter(Boolean))
        );
        const access = await checkModuleAccessAny(userId, allowedModules, {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "operator";
        const { order, syncedRecordId } = await updateOrderMicroStep(
            db,
            req.params.id,
            stageKey,
            stepId,
            req.body || {},
            actor,
            blueprints
        );
        const canViewFin = getRoleMeta(req.user?.role, req.user?.username).canViewFinancials;
        res.json({
            order: {
                ...sanitizeMerchandisingOrderForRole(order, canViewFin),
                traceabilityAlerts: sanitizeTraceabilityAlertsForRole(order.traceabilityAlerts, canViewFin),
            },
            syncedRecordId,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to execute micro-flow step" });
    }
});

app.post("/api/merchandising/orders/:id/close", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccess(userId, "core", {
            accessType: "approve",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = req.user?.username || "admin";
        const [closed, blueprints] = await Promise.all([
            closeMerchandisingOrder(db, req.params.id, req.body || {}, actor),
            getUnitMicroFlowBlueprints(db),
        ]);
        const canViewFin = getRoleMeta(req.user?.role, req.user?.username).canViewFinancials;
        const hydrated = hydrateOrderWithMicroFlows(closed, blueprints);
        res.json({
            ...sanitizeMerchandisingOrderForRole(hydrated, canViewFin),
            traceabilityAlerts: sanitizeTraceabilityAlertsForRole(hydrated.traceabilityAlerts, canViewFin),
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to close & reconcile order" });
    }
});

app.delete("/api/merchandising/orders/:id", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccess(userId, "core", {
            accessType: "delete",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        await db.deleteDoc("merchandising_orders", req.params.id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to delete merchandising order" });
    }
});

// ============================================================================
// RDB (RECEIVE - DELIVERY - BALANCE) DEPENDENCY LOOP & WAITING GATE ENGINE
// ============================================================================
async function loadMerchandisingOrderForRdb(orderId: string) {
    let order = await db.getDoc("merchandising_orders", orderId).catch(() => null);
    if (!order) {
        const seeded = await ensureMerchandisingOrdersSeeded(db);
        order = seeded.find((o) => o.id === orderId) || null;
    }
    return order;
}

app.get("/api/rdb/orders/:orderId/jobs", authenticate, async (req: any, res) => {
    try {
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, ALL_MASTER_FLOW_UNITS, {
            accessType: "read",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const order = await loadMerchandisingOrderForRdb(req.params.orderId);
        if (!order) {
            return res.status(404).json({ error: "Merchandising order not found" });
        }
        const state = await getOrderRdbState(db, order);
        res.json(state);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load RDB Transfer Jobs" });
    }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/issue", authenticate, async (req: any, res) => {
    try {
        const job = (await db.getDoc("rdb_transfer_jobs", req.params.jobId).catch(() => null)) as RdbTransferJob | null;
        if (!job || job.orderId !== req.params.orderId) {
            return res.status(404).json({ error: "Transfer Job not found for this order" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, [job.fromUnit, "core"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = String(req.user?.username || "admin");
        await issueRdbTransferLot(db, job.id, req.body || {}, actor);
        const order = await loadMerchandisingOrderForRdb(req.params.orderId);
        const state = await getOrderRdbState(db, order);
        res.json(state);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to issue transfer lot" });
    }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/lots/:lotId/vendor-ack", authenticate, async (req: any, res) => {
    try {
        const job = (await db.getDoc("rdb_transfer_jobs", req.params.jobId).catch(() => null)) as RdbTransferJob | null;
        if (!job || job.orderId !== req.params.orderId) {
            return res.status(404).json({ error: "Transfer Job not found for this order" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, [job.fromUnit, job.toUnit, "core"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = String(req.user?.username || "admin");
        await acknowledgeSubcontractLot(
            db,
            job.id,
            req.params.lotId,
            String(req.body?.vendorBillRef || ""),
            actor
        );
        const order = await loadMerchandisingOrderForRdb(req.params.orderId);
        const state = await getOrderRdbState(db, order);
        res.json(state);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to record vendor acknowledgement" });
    }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/lots/:lotId/receive", authenticate, async (req: any, res) => {
    try {
        const job = (await db.getDoc("rdb_transfer_jobs", req.params.jobId).catch(() => null)) as RdbTransferJob | null;
        if (!job || job.orderId !== req.params.orderId) {
            return res.status(404).json({ error: "Transfer Job not found for this order" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, [job.toUnit, "core"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = String(req.user?.username || "admin");
        const isSuperAdmin = normalizeRole(req.user?.role, req.user?.username) === "super_admin";
        await receiveRdbTransferLot(db, job.id, req.params.lotId, req.body || {}, actor, isSuperAdmin);
        const order = await loadMerchandisingOrderForRdb(req.params.orderId);
        const state = await getOrderRdbState(db, order);
        res.json(state);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to confirm lot receive" });
    }
});

app.post("/api/rdb/orders/:orderId/jobs/:jobId/lots/:lotId/qc", authenticate, async (req: any, res) => {
    try {
        const job = (await db.getDoc("rdb_transfer_jobs", req.params.jobId).catch(() => null)) as RdbTransferJob | null;
        if (!job || job.orderId !== req.params.orderId) {
            return res.status(404).json({ error: "Transfer Job not found for this order" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, [job.toUnit, "core"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        const actor = String(req.user?.username || "admin");
        await recordRdbLotQc(db, job.id, req.params.lotId, req.body || {}, actor);
        const order = await loadMerchandisingOrderForRdb(req.params.orderId);
        const state = await getOrderRdbState(db, order);
        res.json(state);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to record lot QC" });
    }
});

app.patch("/api/rdb/orders/:orderId/jobs/:jobId/flags", authenticate, async (req: any, res) => {
    try {
        const job = (await db.getDoc("rdb_transfer_jobs", req.params.jobId).catch(() => null)) as RdbTransferJob | null;
        if (!job || job.orderId !== req.params.orderId) {
            return res.status(404).json({ error: "Transfer Job not found for this order" });
        }
        const userId = String(req.user?.id || req.user?.username || "");
        const access = await checkModuleAccessAny(userId, [job.fromUnit, job.toUnit, "core"], {
            accessType: "write",
            db,
            userHint: req.user,
        });
        if (!access.allowed) {
            return res.status(access.statusCode).json({ error: access.reason, code: "MODULE_ACCESS_DENIED" });
        }
        await updateRdbJobFlags(db, job.id, req.body || {});
        const order = await loadMerchandisingOrderForRdb(req.params.orderId);
        const state = await getOrderRdbState(db, order);
        res.json(state);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to update transfer gate settings" });
    }
});

// ============================================================================
// DYNAMIC ROUTING ENGINE & DRAWDB DIAGRAM STUDIO (SUPER ADMIN ONLY)
// ============================================================================
const VALID_DIAGRAM_PRESETS = new Set<DiagramPresetId>([
    "master-erp",
    "universal-process",
    "routing-sequence"
]);

app.get("/api/routing-engine/state", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const state = await getDynamicRoutingState(db);
        res.json(state);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load Dynamic Routing Engine state" });
    }
});

app.put("/api/routing-engine/diagram/:diagramId", authenticate, requireSuperAdmin, async (req: any, res) => {
    try {
        const diagramId = String(req.params.diagramId || "") as DiagramPresetId;
        if (!VALID_DIAGRAM_PRESETS.has(diagramId)) {
            return res.status(400).json({ error: "Invalid diagram preset ID" });
        }
        const actor = req.user?.username || "super_admin";
        const saved = await saveDiagramBlueprint(db, diagramId, req.body || {}, actor);
        res.json(saved);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save diagram blueprint" });
    }
});

app.post("/api/routing-engine/reset/:diagramId", authenticate, requireSuperAdmin, async (req: any, res) => {
    try {
        const diagramId = String(req.params.diagramId || "") as DiagramPresetId;
        if (!VALID_DIAGRAM_PRESETS.has(diagramId)) {
            return res.status(400).json({ error: "Invalid diagram preset ID" });
        }
        const actor = req.user?.username || "super_admin";
        const fresh = await resetDiagramBlueprint(db, diagramId, actor);
        res.json(fresh);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to reset diagram blueprint" });
    }
});

app.post("/api/routing-engine/cases", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const saved = await upsertRouteCase(db, req.body || {});
        res.status(201).json(saved);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to save route case" });
    }
});

app.delete("/api/routing-engine/cases/:id", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "Case ID is required" });
        await deleteRouteCase(db, id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to delete route case" });
    }
});

app.post("/api/routing-engine/resolve", authenticate, requireSuperAdmin, async (req, res) => {
    try {
        const state = await getDynamicRoutingState(db);
        const body = req.body || {};
        const result = resolveDynamicRoute(state.routeCases, {
            sequenceMode: body.sequenceMode === "post_wash" ? "post_wash" : "pre_wash",
            printType: body.printType || "none",
            embType: body.embType || "none",
            washType: body.washType || "none",
            jobWorkMode: body.jobWorkMode === "outsource" ? "outsource" : "inhouse",
            poRef: body.poRef ? String(body.poRef).trim() : undefined,
        });
        res.json(result);
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to resolve dynamic route" });
    }
});

// ============================================================================
// Transfer_Log Service & Global Order Tracker (Gantt + Waiting State Alerts)
// ============================================================================
app.get("/api/transfer-logs", authenticate, async (req, res) => {
    try {
        const rawLogs = (await db.getDocs("transfer_logs").catch(() => [])) as TransferLogRecord[];
        const { logs, summary } = computeTransferLogSummary(Array.isArray(rawLogs) ? rawLogs : []);
        const orderIdQ = String(req.query?.orderId || "").trim().toLowerCase();
        const orderNoQ = String(req.query?.orderNo || "").trim().toLowerCase();
        const stageQ = String(req.query?.stage || "").trim().toLowerCase();
        const statusQ = String(req.query?.status || "").trim().toLowerCase();

        const filtered = logs.filter((l) => {
            if (orderIdQ && l.orderId.toLowerCase() !== orderIdQ) return false;
            if (orderNoQ && l.orderNo.toLowerCase() !== orderNoQ) return false;
            if (stageQ && l.fromStage !== stageQ && l.toStage !== stageQ) return false;
            if (statusQ && l.status.toLowerCase() !== statusQ) return false;
            return true;
        });

        res.json({ logs: filtered, summary });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to load Transfer_Log entries" });
    }
});

app.post("/api/transfer-logs", authenticate, async (req, res) => {
    try {
        const userRole = String((req as any).user?.role || "viewer").toLowerCase();
        if (userRole === "viewer") {
            return res.status(403).json({ error: "Read-only viewers cannot issue transfer lots." });
        }
        const existing = (await db.getDocs("transfer_logs").catch(() => [])) as TransferLogRecord[];
        const actor = String((req as any).user?.username || "operator");
        const entry = createTransferLogEntry(req.body || {}, Array.isArray(existing) ? existing : [], actor);
        await db.setDoc("transfer_logs", entry.id, entry);
        res.status(201).json({
            success: true,
            log: entry,
            message: `Issued ${entry.lotNo} (${entry.sentQty} ${entry.uom}: ${entry.fromStage.toUpperCase()} -> ${entry.toStage.toUpperCase()})`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to create Transfer_Log entry" });
    }
});

app.patch("/api/transfer-logs/:id/receive", authenticate, async (req, res) => {
    try {
        const userRole = String((req as any).user?.role || "viewer").toLowerCase();
        if (userRole === "viewer") {
            return res.status(403).json({ error: "Read-only viewers cannot receive transfer lots." });
        }
        const id = String(req.params.id || "").trim();
        const existing = (await db.getDoc("transfer_logs", id).catch(() => null)) as TransferLogRecord | null;
        if (!existing) {
            return res.status(404).json({ error: "Transfer_Log entry not found" });
        }
        const actor = String((req as any).user?.username || "operator");
        const updated = receiveTransferLogEntry(existing, req.body || {}, actor);
        await db.setDoc("transfer_logs", updated.id, updated);
        res.json({
            success: true,
            log: updated,
            message: `Received ${Number(req.body?.receiveQty || 0)} ${updated.uom} for ${updated.lotNo} (${updated.status})`,
        });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to receive Transfer_Log lot" });
    }
});

app.delete("/api/transfer-logs/:id", authenticate, async (req, res) => {
    try {
        const userRole = String((req as any).user?.role || "viewer").toLowerCase();
        if (!["super_admin", "admin", "manager", "md", "module_admin"].includes(userRole)) {
            return res.status(403).json({ error: "Admin or Manager role required to delete Transfer_Log records." });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "Transfer log ID is required" });
        await db.deleteDoc("transfer_logs", id);
        res.json({ success: true });
    } catch (error: any) {
        res.status(400).json({ error: error.message || "Failed to delete Transfer_Log entry" });
    }
});

app.get("/api/global-order-tracker", authenticate, async (req, res) => {
    try {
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
        res.json(data);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to build Global Order Tracker" });
    }
});

app.use((err: any, req: any, res: any, next: any) => {
    console.error("[EXPRESS] Unhandled route error:", err);
    if (res.headersSent) return next(err);
    res.status(err?.status || 500).json({
        error: err?.message || "Internal server error"
    });
});

async function startServer() {
    console.log("[SERVER] Initializing...");
    const httpServer = http.createServer(app);

    // Trigger seeding lazily on startup, but do not block node server initialization
    getSeedPromise().catch((err) => {
        console.warn("[SERVER] Non-critical database initialization notice during startup:", err.message);
    });

    const isProd = process.env.NODE_ENV === "production";
    const isCompiledStart = Boolean(process.argv[1]?.endsWith("server.cjs"));
    const distPath = path.join(process.cwd(), "dist");
    const distIndexExists = fs.existsSync(path.join(distPath, "index.html"));

    if ((isProd || isCompiledStart) && distIndexExists) {
        console.log("[SERVER] Mode: Production static bundle (immutable content-hash caching)");
        app.use(
            "/assets",
            express.static(path.join(distPath, "assets"), {
                maxAge: "1y",
                immutable: true,
                etag: true,
            })
        );
        app.use(
            express.static(distPath, {
                maxAge: "1h",
                setHeaders(res, filePath) {
                    if (filePath.endsWith(".html") || filePath.endsWith("sw.js")) {
                        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
                    }
                },
            })
        );
        app.get("*", (req, res) => {
            if (req.originalUrl.startsWith("/api/")) {
                return res.status(404).json({ error: "API endpoint not found" });
            }
            res.setHeader("Cache-Control", "no-cache");
            res.sendFile(path.join(distPath, "index.html"));
        });
    } else {
        console.log("[SERVER] Mode: Vite Dev Middleware with SPA fallback");
        const { createServer: createViteServer } = await import("vite");
        const vite = await createViteServer({
            server: { 
                middlewareMode: true,
                hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer }
            },
            appType: "custom",
        });
        app.use(vite.middlewares);

        // Catch-all SPA handler for dev mode to ensure all routes (/login, /cpl-report, etc.) serve index.html
        app.use("*", async (req, res, next) => {
            const url = req.originalUrl;
            if (url.startsWith("/api/")) {
                return res.status(404).json({ error: "API endpoint not found" });
            }
            try {
                const indexPath = path.resolve(process.cwd(), "index.html");
                let template = fs.readFileSync(indexPath, "utf-8");
                template = await vite.transformIndexHtml(url, template);
                res.status(200).set({ "Content-Type": "text/html" }).end(template);
            } catch (e: any) {
                vite.ssrFixStacktrace(e);
                next(e);
            }
        });
    }

    httpServer.on("error", (err: any) => {
        if (err.code === "EADDRINUSE") {
            console.error(`[SERVER] ⚠️ Port ${PORT} already in use. Retrying or binding to existing handle.`);
        } else {
            console.error("[SERVER] HTTP Server error:", err);
        }
    });

    httpServer.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

if (!process.env.VERCEL) {
    startServer();
}
export default app;
