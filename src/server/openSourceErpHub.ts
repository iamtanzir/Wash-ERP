/**
 * ERP Connectors & Oracle APEX Integration Hub
 * Supports real live API protocols:
 * - ERPNext / Frappe REST API (/api/resource/*, /api/method/*)
 * - Dolibarr ERP & CRM REST API (/api/index.php/* with DOLAPIKEY)
 * - Onfinity / VIENNA Advantage (VAFramework 4.X) Application Dictionary REST API
 * - Oracle APEX Live HTTP Probe & ORDS REST Fetch
 * - Self-Hosted Docker Compose Stack Generators (Odoo 18, ERPNext v15, Dolibarr 20, Onfinity VA 4.X)
 */

export interface ErpNextConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
  company?: string;
}

export interface DolibarrConfig {
  url: string;
  apiKey: string;
}

export interface OnfinityConfig {
  url: string;
  username?: string;
  password?: string;
  apiToken?: string;
  clientId?: string;
  orgId?: string;
  roleId?: string;
}

export interface ApexConnectionConfig {
  url: string;
  ordsBaseUrl?: string;
  workspace?: string;
  appId?: string;
  pageId?: string;
  authHeader?: string;
}

export interface ApexProbeResult {
  reachable: boolean;
  url: string;
  statusCode: number | null;
  statusText: string;
  latencyMs: number;
  title: string | null;
  serverHeader: string | null;
  apexVersion: string | null;
  appId: string | null;
  pageId: string | null;
  workspace: string | null;
  xFrameOptions: string | null;
  iframeBlocked: boolean;
  checkedAt: string;
  error?: string;
}

function normalizeUrl(raw: string): string {
  let clean = String(raw || "").trim().replace(/\/+$/, "");
  if (clean && !/^https?:\/\//i.test(clean)) {
    clean = `http://${clean}`;
  }
  return clean;
}

function assertSafeHttpUrl(raw: string): URL {
  const normalized = normalizeUrl(raw);
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("Invalid URL format. Include http:// or https://");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS endpoints are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Do not embed credentials directly inside the endpoint URL.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "0.0.0.0" ||
    host === "::" ||
    host === "metadata.google.internal" ||
    host === "metadata.goog" ||
    host === "169.254.169.254" ||
    host === "100.100.100.200" ||
    host.startsWith("169.254.") ||
    host.startsWith("fe80:") ||
    host.startsWith("fc00:") ||
    host.startsWith("fd00:")
  ) {
    throw new Error("Target host is blocked for network security.");
  }
  return parsed;
}

// ============================================================================
// 1. ERPNext / Frappe REST API Connector
// ============================================================================

async function callErpNextApi<T = any>(
  config: ErpNextConfig,
  endpointPath: string,
  options: { method?: "GET" | "POST" | "PUT"; body?: any; timeoutMs?: number } = {}
): Promise<T> {
  const base = assertSafeHttpUrl(config.url).toString().replace(/\/+$/, "");
  const path = endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 12000);

  try {
    const res = await fetch(`${base}${path}`, {
      method: options.method || "GET",
      headers: {
        Authorization: `token ${config.apiKey.trim()}:${config.apiSecret.trim()}`,
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg =
        json?.exception ||
        json?._server_messages ||
        json?.message ||
        `ERPNext HTTP ${res.status}: ${res.statusText}`;
      throw new Error(String(msg).slice(0, 260));
    }

    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function testErpNextConnection(config: ErpNextConfig): Promise<{
  loggedUser: string;
  versions: Record<string, any>;
}> {
  const userRes = await callErpNextApi<{ message: string }>(
    config,
    "/api/method/frappe.auth.get_logged_user"
  );
  let versions: Record<string, any> = {};
  try {
    const verRes = await callErpNextApi<{ message: Record<string, any> }>(
      config,
      "/api/method/frappe.utils.change_log.get_versions"
    );
    versions = verRes?.message || {};
  } catch {
    versions = { erpnext: { title: "ERPNext", version: "Connected" } };
  }

  return {
    loggedUser: userRes?.message || "Authenticated User",
    versions,
  };
}

export async function pushBuyersToErpNext(
  config: ErpNextConfig,
  buyerNames: string[]
): Promise<{ created: number; existing: number; errors: string[] }> {
  const uniqueBuyers = Array.from(
    new Set(buyerNames.map((b) => String(b || "").trim()).filter(Boolean))
  );
  let created = 0;
  let existing = 0;
  const errors: string[] = [];

  for (const name of uniqueBuyers) {
    try {
      const query = encodeURIComponent(JSON.stringify([["customer_name", "=", name]]));
      const found = await callErpNextApi<{ data: any[] }>(
        config,
        `/api/resource/Customer?filters=${query}&limit_page_length=1`
      );
      if (Array.isArray(found?.data) && found.data.length > 0) {
        existing++;
      } else {
        await callErpNextApi(config, "/api/resource/Customer", {
          method: "POST",
          body: {
            customer_name: name,
            customer_type: "Company",
            customer_group: "Commercial",
            territory: "All Territories",
          },
        });
        created++;
      }
    } catch (err: any) {
      errors.push(`${name}: ${err?.message || "Failed"}`);
    }
  }

  return { created, existing, errors };
}

export type ErpNextDoctype =
  | "Customer"
  | "Work Order"
  | "Item"
  | "Purchase Order"
  | "Employee";

export async function pullErpNextDoctype(
  config: ErpNextConfig,
  doctype: ErpNextDoctype,
  limit = 50
): Promise<Record<string, any>[]> {
  const fieldsByDoctype: Record<ErpNextDoctype, string[]> = {
    Customer: ["name", "customer_name", "customer_group", "territory", "customer_type"],
    "Work Order": ["name", "production_item", "qty", "produced_qty", "status", "planned_start_date"],
    Item: ["name", "item_code", "item_name", "item_group", "stock_uom"],
    "Purchase Order": ["name", "supplier", "grand_total", "status", "transaction_date"],
    Employee: ["name", "employee_name", "designation", "department", "status"],
  };

  const fields = encodeURIComponent(JSON.stringify(fieldsByDoctype[doctype] || ["name"]));
  const encodedDoctype = encodeURIComponent(doctype);
  const res = await callErpNextApi<{ data: Record<string, any>[] }>(
    config,
    `/api/resource/${encodedDoctype}?fields=${fields}&limit_page_length=${Math.min(200, Math.max(1, limit))}`
  );

  return Array.isArray(res?.data) ? res.data : [];
}

// ============================================================================
// 2. Dolibarr ERP & CRM REST API Connector (/api/index.php/*)
// ============================================================================

async function callDolibarrApi<T = any>(
  config: DolibarrConfig,
  endpointPath: string,
  options: { method?: "GET" | "POST" | "PUT"; body?: any; timeoutMs?: number } = {}
): Promise<T> {
  const rawBase = assertSafeHttpUrl(config.url).toString().replace(/\/+$/, "");
  const apiBase = rawBase.endsWith("/api/index.php")
    ? rawBase
    : `${rawBase}/api/index.php`;
  const path = endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 12000);

  try {
    const res = await fetch(`${apiBase}${path}`, {
      method: options.method || "GET",
      headers: {
        DOLAPIKEY: config.apiKey.trim(),
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg =
        json?.error?.message ||
        json?.message ||
        `Dolibarr HTTP ${res.status}: ${res.statusText}`;
      throw new Error(String(msg).slice(0, 260));
    }

    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function testDolibarrConnection(config: DolibarrConfig): Promise<{
  dolibarrVersion: string;
  environment: string;
}> {
  const status = await callDolibarrApi<any>(config, "/status");
  return {
    dolibarrVersion: status?.success?.dolibarr_version || status?.dolibarr_version || "Dolibarr REST",
    environment: status?.success?.environment || "production",
  };
}

export async function pushBuyersToDolibarr(
  config: DolibarrConfig,
  buyerNames: string[]
): Promise<{ created: number; existing: number; errors: string[] }> {
  const uniqueBuyers = Array.from(
    new Set(buyerNames.map((b) => String(b || "").trim()).filter(Boolean))
  );
  let created = 0;
  let existing = 0;
  const errors: string[] = [];

  let existingList: any[] = [];
  try {
    const res = await callDolibarrApi<any[]>(config, "/thirdparties?limit=250");
    if (Array.isArray(res)) existingList = res;
  } catch {
    existingList = [];
  }

  const existingNames = new Set(
    existingList.map((t) => String(t?.name || "").trim().toLowerCase())
  );

  for (const name of uniqueBuyers) {
    if (existingNames.has(name.toLowerCase())) {
      existing++;
      continue;
    }
    try {
      await callDolibarrApi(config, "/thirdparties", {
        method: "POST",
        body: {
          name,
          client: "1",
          code_client: "-1",
          note_private: "Synced from ERP SYSTEM",
        },
      });
      created++;
    } catch (err: any) {
      errors.push(`${name}: ${err?.message || "Failed"}`);
    }
  }

  return { created, existing, errors };
}

export type DolibarrResource =
  | "thirdparties"
  | "products"
  | "orders"
  | "supplierorders"
  | "users";

export async function pullDolibarrResource(
  config: DolibarrConfig,
  resource: DolibarrResource,
  limit = 50
): Promise<Record<string, any>[]> {
  const res = await callDolibarrApi<Record<string, any>[]>(
    config,
    `/${resource}?limit=${Math.min(200, Math.max(1, limit))}`
  );
  return Array.isArray(res) ? res : [];
}

// ============================================================================
// 2B. Onfinity / VIENNA Advantage (VAFramework 4.X) AD REST API Connector
// ============================================================================

export type OnfinityResource =
  | "C_BPartner"
  | "M_Product"
  | "C_Order"
  | "PP_Order"
  | "M_InOut"
  | "AD_Workflow";

function buildOnfinityHeaders(
  config: OnfinityConfig,
  hasBody: boolean,
  overrideToken?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
  };
  const token = (overrideToken || config.apiToken || "").trim();
  if (token) {
    headers.Authorization = token.toLowerCase().startsWith("bearer ")
      ? token
      : `Bearer ${token}`;
  } else if (config.username && config.password) {
    const basic = Buffer.from(`${config.username.trim()}:${config.password}`).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  }
  if (config.clientId?.trim()) headers["X-AD-Client-ID"] = config.clientId.trim();
  if (config.orgId?.trim()) headers["X-AD-Org-ID"] = config.orgId.trim();
  if (config.roleId?.trim()) headers["X-AD-Role-ID"] = config.roleId.trim();
  return headers;
}

async function callOnfinityApi<T = any>(
  config: OnfinityConfig,
  endpointPath: string,
  options: { method?: "GET" | "POST" | "PUT"; body?: any; timeoutMs?: number; token?: string } = {}
): Promise<T> {
  const base = assertSafeHttpUrl(config.url).toString().replace(/\/+$/, "");
  const path = endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 12000);

  try {
    const res = await fetch(`${base}${path}`, {
      method: options.method || "GET",
      headers: buildOnfinityHeaders(config, Boolean(options.body), options.token),
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg =
        json?.Message ||
        json?.message ||
        json?.error?.message ||
        json?.error ||
        `Onfinity VAFramework HTTP ${res.status}: ${res.statusText}`;
      throw new Error(String(msg).slice(0, 260));
    }

    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveOnfinityToken(config: OnfinityConfig): Promise<{
  token?: string;
  authMode: "bearer" | "session" | "basic";
  detectedEndpoint: string;
}> {
  if (config.apiToken?.trim()) {
    return { token: config.apiToken.trim(), authMode: "bearer", detectedEndpoint: "/api" };
  }
  if (config.username?.trim() && config.password) {
    try {
      const loginRes = await callOnfinityApi<any>(config, "/api/Auth/Login", {
        method: "POST",
        body: {
          userName: config.username.trim(),
          password: config.password,
          ...(config.clientId ? { AD_Client_ID: Number(config.clientId) || config.clientId } : {}),
          ...(config.orgId ? { AD_Org_ID: Number(config.orgId) || config.orgId } : {}),
          ...(config.roleId ? { AD_Role_ID: Number(config.roleId) || config.roleId } : {}),
        },
        timeoutMs: 8000,
      });
      const sessionToken = loginRes?.token || loginRes?.Token || loginRes?.access_token;
      if (sessionToken) {
        return { token: String(sessionToken), authMode: "session", detectedEndpoint: "/api/Auth/Login" };
      }
    } catch {
      // Fallback to HTTP Basic authentication on VAFramework REST API
    }
    return { authMode: "basic", detectedEndpoint: "/api" };
  }
  throw new Error("Provide either an Onfinity API Bearer Token or Username & Password.");
}

export async function testOnfinityConnection(config: OnfinityConfig): Promise<{
  frameworkVersion: string;
  authMode: "bearer" | "session" | "basic";
  detectedEndpoint: string;
  latencyMs: number;
  clientId: string;
  orgId: string;
}> {
  const startedAt = Date.now();
  const auth = await resolveOnfinityToken(config);
  const probeEndpoints = ["/api/C_BPartner?limit=1", "/WebAPI/api/C_BPartner?limit=1", "/api/AD_Window?limit=1"];
  let lastError: Error | null = null;

  for (const ep of probeEndpoints) {
    try {
      const res = await callOnfinityApi<any>(config, ep, { token: auth.token, timeoutMs: 8000 });
      const version =
        res?.version ||
        res?.frameworkVersion ||
        res?.VAFrameworkVersion ||
        "VAFramework 4.X REST";
      return {
        frameworkVersion: String(version),
        authMode: auth.authMode,
        detectedEndpoint: ep,
        latencyMs: Date.now() - startedAt,
        clientId: config.clientId || "1000000",
        orgId: config.orgId || "0",
      };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError || new Error("Unable to reach Onfinity / VAFramework 4.X REST API.");
}

function extractOnfinityRows(payload: any): Record<string, any>[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.Result)) return payload.Result;
  if (Array.isArray(payload?.result)) return payload.result;
  return payload && typeof payload === "object" ? [payload] : [];
}

export async function pushBuyersToOnfinity(
  config: OnfinityConfig,
  buyerNames: string[]
): Promise<{ created: number; existing: number; errors: string[] }> {
  const uniqueBuyers = Array.from(
    new Set(buyerNames.map((b) => String(b || "").trim()).filter(Boolean))
  );
  const auth = await resolveOnfinityToken(config);
  let created = 0;
  let existing = 0;
  const errors: string[] = [];

  let existingRows: Record<string, any>[] = [];
  try {
    const res = await callOnfinityApi<any>(config, "/api/C_BPartner?limit=250", { token: auth.token });
    existingRows = extractOnfinityRows(res);
  } catch {
    existingRows = [];
  }

  const existingNames = new Set(
    existingRows.map((r) => String(r?.Name || r?.name || "").trim().toLowerCase())
  );

  for (const name of uniqueBuyers) {
    if (existingNames.has(name.toLowerCase())) {
      existing++;
      continue;
    }
    try {
      const valueCode = name
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 32) || `BP_${Date.now()}`;
      await callOnfinityApi(config, "/api/C_BPartner", {
        method: "POST",
        token: auth.token,
        body: {
          Value: valueCode,
          Name: name,
          IsCustomer: "Y",
          IsActive: "Y",
          ...(config.clientId ? { AD_Client_ID: Number(config.clientId) || config.clientId } : {}),
          ...(config.orgId ? { AD_Org_ID: Number(config.orgId) || config.orgId } : {}),
          Description: "Synced from ERP SYSTEM",
        },
      });
      created++;
    } catch (err: any) {
      errors.push(`${name}: ${err?.message || "Failed"}`);
    }
  }

  return { created, existing, errors };
}

export async function pullOnfinityResource(
  config: OnfinityConfig,
  resource: OnfinityResource,
  limit = 50
): Promise<Record<string, any>[]> {
  const auth = await resolveOnfinityToken(config);
  const safeLimit = Math.min(200, Math.max(1, limit));
  const res = await callOnfinityApi<any>(config, `/api/${resource}?limit=${safeLimit}`, {
    token: auth.token,
  });
  return extractOnfinityRows(res).slice(0, safeLimit);
}

// ============================================================================
// 3. Oracle APEX Live Server Probe & ORDS REST Fetcher
// ============================================================================

export async function probeOracleApexServer(rawUrl: string): Promise<ApexProbeResult> {
  const startedAt = Date.now();
  const checkedAt = new Date().toISOString();
  const parsedUrl = assertSafeHttpUrl(rawUrl);
  const targetUrl = parsedUrl.toString();

  // Extract ?p=APP:PAGE from Oracle APEX URL if present
  const pParam = parsedUrl.searchParams.get("p") || "";
  const pParts = pParam.split(":");
  let appId: string | null = pParts[0] || null;
  let pageId: string | null = pParts[1] || null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "WashERP-ApexBridge/1.0",
        Accept: "text/html,application/xhtml+xml,application/json",
      },
    });

    const html = await res.text();
    const latencyMs = Date.now() - startedAt;

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const apexVerMatch = html.match(/\/apex\/(\d+\.\d+\.\d+)\//i);
    const workspaceMatch = html.match(/r\/([a-zA-Z0-9_-]+)\/(\d+)\/files\//i);
    const flowIdMatch = html.match(/name="p_flow_id"\s+value="([^"]+)"/i);
    const stepIdMatch = html.match(/name="p_flow_step_id"\s+value="([^"]+)"/i);

    if (!appId && flowIdMatch) appId = flowIdMatch[1];
    if (!pageId && stepIdMatch) pageId = stepIdMatch[1];

    const xFrameOptions = res.headers.get("x-frame-options");
    const serverHeader = res.headers.get("server");

    return {
      reachable: res.ok || res.status < 500,
      url: targetUrl,
      statusCode: res.status,
      statusText: res.statusText || "OK",
      latencyMs,
      title: titleMatch ? titleMatch[1].trim() : null,
      serverHeader,
      apexVersion: apexVerMatch ? apexVerMatch[1] : null,
      appId,
      pageId,
      workspace: workspaceMatch ? workspaceMatch[1] : null,
      xFrameOptions,
      iframeBlocked: Boolean(xFrameOptions && /deny|sameorigin/i.test(xFrameOptions)),
      checkedAt,
    };
  } catch (err: any) {
    return {
      reachable: false,
      url: targetUrl,
      statusCode: null,
      statusText: "Unreachable",
      latencyMs: Date.now() - startedAt,
      title: null,
      serverHeader: null,
      apexVersion: null,
      appId,
      pageId,
      workspace: null,
      xFrameOptions: null,
      iframeBlocked: true,
      checkedAt,
      error: err?.name === "AbortError" ? "Connection timed out after 10s" : String(err?.message || err),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOracleOrdsData(params: {
  ordsUrl: string;
  authHeader?: string;
}): Promise<{ items: Record<string, any>[]; count: number; rawKeys: string[] }> {
  const parsed = assertSafeHttpUrl(params.ordsUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (params.authHeader && params.authHeader.trim()) {
      headers.Authorization = params.authHeader.trim();
    }

    const res = await fetch(parsed.toString(), {
      method: "GET",
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`ORDS HTTP ${res.status}: ${res.statusText}`);
    }

    const payload = await res.json();
    const items = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
      ? payload.items
      : Array.isArray(payload?.data)
      ? payload.data
      : [payload];

    return {
      items: items.slice(0, 200),
      count: items.length,
      rawKeys: items[0] && typeof items[0] === "object" ? Object.keys(items[0]) : [],
    };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// 4. Hands-On Open-Source ERP Payload Translator (Odoo / ERPNext / Dolibarr / Onfinity)
// ============================================================================

export type OpenErpPlatform = "odoo" | "erpnext" | "dolibarr" | "onfinity";
export type SandboxWorkflowAction = "create_buyer" | "create_work_order" | "create_chemical_po";

export function buildRealWorldErpPayload(
  platform: OpenErpPlatform,
  action: SandboxWorkflowAction,
  input: {
    buyerName: string;
    fileNo: string;
    styleNo: string;
    qty: number;
    washType: string;
    chemicalName: string;
    chemicalKg: number;
  }
): {
  protocol: string;
  endpoint: string;
  method: string;
  headers: Record<string, string>;
  body: Record<string, any>;
  targetCollection: string;
  localDoc: Record<string, any>;
} {
  const now = new Date().toISOString();
  const safeId = `lab_${platform}_${Date.now()}`;

  if (action === "create_buyer") {
    const localDoc = {
      id: safeId,
      customer_name: input.buyerName,
      name: input.buyerName,
      title: `${input.buyerName} (${platform.toUpperCase()} Lab)`,
      status: "Qualified",
      source_erp: platform,
      created_at: now,
    };

    if (platform === "odoo") {
      return {
        protocol: "JSON-RPC 2.0",
        endpoint: "POST /jsonrpc",
        method: "object.execute_kw -> res.partner.create",
        headers: { "Content-Type": "application/json" },
        body: {
          jsonrpc: "2.0",
          method: "call",
          params: {
            service: "object",
            method: "execute_kw",
            args: [
              "rmg_wash_erp",
              2,
              "<API_KEY>",
              "res.partner",
              "create",
              [{ name: input.buyerName, is_company: true, customer_rank: 1 }],
            ],
          },
        },
        targetCollection: "erp_crm_leads",
        localDoc,
      };
    }

    if (platform === "erpnext") {
      return {
        protocol: "Frappe REST API",
        endpoint: "POST /api/resource/Customer",
        method: "POST DocType Customer",
        headers: {
          Authorization: "token <API_KEY>:<API_SECRET>",
          "Content-Type": "application/json",
        },
        body: {
          doctype: "Customer",
          customer_name: input.buyerName,
          customer_type: "Company",
          customer_group: "Commercial",
          territory: "All Territories",
        },
        targetCollection: "erp_crm_leads",
        localDoc,
      };
    }

    if (platform === "onfinity") {
      return {
        protocol: "Onfinity VAFramework 4.X REST",
        endpoint: "POST /api/C_BPartner",
        method: "POST AD Table C_BPartner (Business Partner)",
        headers: {
          Authorization: "Bearer <VA_API_TOKEN>",
          "X-AD-Client-ID": "1000000",
          "Content-Type": "application/json",
        },
        body: {
          Value: input.buyerName.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 28),
          Name: input.buyerName,
          IsCustomer: "Y",
          IsActive: "Y",
          Description: "Created via Hands-On Lab (VAFramework 4.X)",
        },
        targetCollection: "erp_crm_leads",
        localDoc,
      };
    }

    return {
      protocol: "Dolibarr REST API",
      endpoint: "POST /api/index.php/thirdparties",
      method: "POST Thirdparty (Client)",
      headers: {
        DOLAPIKEY: "<DOLAPIKEY>",
        "Content-Type": "application/json",
      },
      body: {
        name: input.buyerName,
        client: "1",
        code_client: "-1",
        note_private: "Created via Hands-On Lab",
      },
      targetCollection: "erp_crm_leads",
      localDoc,
    };
  }

  if (action === "create_work_order") {
    const localDoc = {
      id: safeId,
      name: `${input.fileNo} - ${input.washType}`,
      bom_name: `${input.styleNo} (${input.washType})`,
      buyer: input.buyerName,
      file_no: input.fileNo,
      qty_to_produce: input.qty,
      status: "In Progress",
      source_erp: platform,
      created_at: now,
    };

    if (platform === "odoo") {
      return {
        protocol: "JSON-RPC 2.0",
        endpoint: "POST /jsonrpc",
        method: "object.execute_kw -> mrp.production.create",
        headers: { "Content-Type": "application/json" },
        body: {
          jsonrpc: "2.0",
          method: "call",
          params: {
            service: "object",
            method: "execute_kw",
            args: [
              "rmg_wash_erp",
              2,
              "<API_KEY>",
              "mrp.production",
              "create",
              [
                {
                  origin: input.fileNo,
                  product_qty: input.qty,
                  note: `${input.buyerName} | ${input.styleNo} | ${input.washType}`,
                },
              ],
            ],
          },
        },
        targetCollection: "erp_work_orders",
        localDoc,
      };
    }

    if (platform === "erpnext") {
      return {
        protocol: "Frappe REST API",
        endpoint: "POST /api/resource/Work%20Order",
        method: "POST DocType Work Order",
        headers: {
          Authorization: "token <API_KEY>:<API_SECRET>",
          "Content-Type": "application/json",
        },
        body: {
          doctype: "Work Order",
          production_item: `${input.styleNo}-${input.washType}`,
          qty: input.qty,
          sales_order: input.fileNo,
          description: `Buyer: ${input.buyerName} | Wash: ${input.washType}`,
        },
        targetCollection: "erp_work_orders",
        localDoc,
      };
    }

    if (platform === "onfinity") {
      return {
        protocol: "Onfinity VAFramework 4.X REST",
        endpoint: "POST /api/PP_Order",
        method: "POST AD Table PP_Order (Manufacturing Order)",
        headers: {
          Authorization: "Bearer <VA_API_TOKEN>",
          "X-AD-Client-ID": "1000000",
          "Content-Type": "application/json",
        },
        body: {
          DocumentNo: input.fileNo,
          Description: `${input.buyerName} | Style ${input.styleNo} | ${input.washType}`,
          QtyOrdered: input.qty,
          DocStatus: "IP",
          PriorityRule: "5",
        },
        targetCollection: "erp_work_orders",
        localDoc,
      };
    }

    return {
      protocol: "Dolibarr REST API",
      endpoint: "POST /api/index.php/mos",
      method: "POST Manufacturing Order (MRP)",
      headers: {
        DOLAPIKEY: "<DOLAPIKEY>",
        "Content-Type": "application/json",
      },
      body: {
        ref: input.fileNo,
        label: `${input.buyerName} - ${input.styleNo} (${input.washType})`,
        mrptype: 0,
        qty: input.qty,
        status: 1,
      },
      targetCollection: "erp_work_orders",
      localDoc,
    };
  }

  // create_chemical_po
  const localDoc = {
    id: safeId,
    title: `PO: ${input.chemicalName} (${input.chemicalKg} kg)`,
    supplier: "Industrial Chemical Supplier",
    item_name: input.chemicalName,
    qty: input.chemicalKg,
    unit: "kg",
    status: "Ordered",
    source_erp: platform,
    created_at: now,
  };

  if (platform === "odoo") {
    return {
      protocol: "JSON-RPC 2.0",
      endpoint: "POST /jsonrpc",
      method: "object.execute_kw -> purchase.order.create",
      headers: { "Content-Type": "application/json" },
      body: {
        jsonrpc: "2.0",
        method: "call",
        params: {
          service: "object",
          method: "execute_kw",
          args: [
            "rmg_wash_erp",
            2,
            "<API_KEY>",
            "purchase.order",
            "create",
            [
              {
                partner_ref: input.fileNo,
                notes: `${input.chemicalName} - ${input.chemicalKg} kg for ${input.washType}`,
              },
            ],
          ],
        },
      },
      targetCollection: "erp_rfqs",
      localDoc,
    };
  }

  if (platform === "erpnext") {
    return {
      protocol: "Frappe REST API",
      endpoint: "POST /api/resource/Purchase%20Order",
      method: "POST DocType Purchase Order",
      headers: {
        Authorization: "token <API_KEY>:<API_SECRET>",
        "Content-Type": "application/json",
      },
      body: {
        doctype: "Purchase Order",
        supplier: "Industrial Chemical Supplier",
        items: [
          {
            item_code: input.chemicalName,
            qty: input.chemicalKg,
            uom: "Kg",
          },
        ],
      },
      targetCollection: "erp_rfqs",
      localDoc,
    };
  }

  if (platform === "onfinity") {
    return {
      protocol: "Onfinity VAFramework 4.X REST",
      endpoint: "POST /api/C_Order",
      method: "POST AD Table C_Order (Purchase Order)",
      headers: {
        Authorization: "Bearer <VA_API_TOKEN>",
        "X-AD-Client-ID": "1000000",
        "Content-Type": "application/json",
      },
      body: {
        IsSOTrx: "N",
        POReference: input.fileNo,
        Description: `${input.chemicalName} (${input.chemicalKg} kg) — ${input.washType}`,
        DocStatus: "DR",
        OrderLines: [
          {
            ProductName: input.chemicalName,
            QtyOrdered: input.chemicalKg,
            UOMSymbol: "Kg",
          },
        ],
      },
      targetCollection: "erp_rfqs",
      localDoc,
    };
  }

  return {
    protocol: "Dolibarr REST API",
    endpoint: "POST /api/index.php/supplierorders",
    method: "POST Supplier Order",
    headers: {
      DOLAPIKEY: "<DOLAPIKEY>",
      "Content-Type": "application/json",
    },
    body: {
      ref_supplier: input.fileNo,
      note_public: `${input.chemicalName} (${input.chemicalKg} kg) — ${input.washType}`,
      lines: [
        {
          desc: input.chemicalName,
          qty: input.chemicalKg,
          product_type: 0,
        },
      ],
    },
    targetCollection: "erp_rfqs",
    localDoc,
  };
}

// ============================================================================
// 5. Self-Hosted Open-Source ERP Docker Compose Templates (Hands-On Local Lab)
// ============================================================================

export function generateOpenSourceErpCompose(
  stack: "odoo" | "erpnext" | "dolibarr" | "onfinity" | "oracle-free" | "all"
): string {
  if (stack === "onfinity") {
    return `# Onfinity ERP & CRM / VIENNA Advantage (VAFramework 4.X) - Database & Self-Host Stack
# Official Open-Source Repository:
#   https://github.com/VIENNA-Advantage-ERP-CRM/official-VAFramework-ERP-CRM-4.X
# Official Installation Packages:
#   https://onfinity.io/installation-packages.php
#
# Quick Setup Steps:
#   1. docker compose -f docker-compose.onfinity.yml up -d
#   2. git clone https://github.com/VIENNA-Advantage-ERP-CRM/official-VAFramework-ERP-CRM-4.X.git
#   3. Restore VAFramework 4.X PostgreSQL dump into database "onfinity_va" (port 5432)
#   4. Configure Web.config / IIS / .NET host pointing to localhost:5432 and connect in ERP Hub -> Onfinity / VA 4.X
services:
  onfinity-db:
    image: postgres:16-alpine
    container_name: wash-erp-onfinity-pg
    ports:
      - "5432:5432"
    environment:
      - POSTGRES_DB=onfinity_va
      - POSTGRES_USER=vienna
      - POSTGRES_PASSWORD=ChangeMeOnfinity2026!
    volumes:
      - onfinity-pg-data:/var/lib/postgresql/data
    restart: unless-stopped

volumes:
  onfinity-pg-data:
`;
  }
  if (stack === "oracle-free") {
    return `# Oracle AI Database Free (Official Oracle Container Registry)
# Registry: https://container-registry.oracle.com (database/free)
# Free License Limits: Up to 2 CPUs, 2 GB RAM, 12 GB Storage
# Run: docker compose -f docker-compose.oracle-free.yml up -d
# Connect from ERP Hub -> Oracle FreeSQL:
#   User: SYSTEM   |   Connect String: localhost:1521/FREEPDB1
services:
  oracle-free:
    image: container-registry.oracle.com/database/free:latest
    container_name: wash-erp-oracle-free
    ports:
      - "1521:1521"
    environment:
      - ORACLE_PWD=WashErpFree2026!
      - ORACLE_CHARACTERSET=AL32UTF8
    deploy:
      resources:
        limits:
          cpus: "2.0"
          memory: 2G
    volumes:
      - oracle-free-data:/opt/oracle/oradata
    restart: unless-stopped

volumes:
  oracle-free-data:
`;
  }

  if (stack === "odoo") {
    return `# Odoo 18 Community Edition - Hands-On Local Stack
# Run: docker compose -f docker-compose.odoo.yml up -d
# Open: http://localhost:8069
services:
  odoo-db:
    image: postgres:16-alpine
    environment:
      - POSTGRES_DB=postgres
      - POSTGRES_USER=odoo
      - POSTGRES_PASSWORD=odoo_dev_pass
    volumes:
      - odoo-pg-data:/var/lib/postgresql/data
    restart: unless-stopped

  odoo:
    image: odoo:18.0
    depends_on:
      - odoo-db
    ports:
      - "8069:8069"
    environment:
      - HOST=odoo-db
      - USER=odoo
      - PASSWORD=odoo_dev_pass
    volumes:
      - odoo-web-data:/var/lib/odoo
    restart: unless-stopped

volumes:
  odoo-pg-data:
  odoo-web-data:
`;
  }

  if (stack === "erpnext") {
    return `# ERPNext v15 (Frappe) - Quick Hands-On Single-Node Stack
# Run: docker compose -f docker-compose.erpnext.yml up -d
# Open: http://localhost:8080 (Default login: Administrator / admin)
services:
  mariadb:
    image: mariadb:10.6
    command: --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci --skip-character-set-client-handshake
    environment:
      - MYSQL_ROOT_PASSWORD=admin
    volumes:
      - erpnext-db:/var/lib/mysql
    restart: unless-stopped

  redis-cache:
    image: redis:7-alpine
    restart: unless-stopped

  erpnext:
    image: frappe/erpnext:v15
    depends_on:
      - mariadb
      - redis-cache
    ports:
      - "8080:8000"
    environment:
      - FRAPPE_SITE_NAME_HEADER=frontend
    volumes:
      - erpnext-sites:/home/frappe/frappe-bench/sites
    restart: unless-stopped

volumes:
  erpnext-db:
  erpnext-sites:
`;
  }

  if (stack === "dolibarr") {
    return `# Dolibarr ERP & CRM 20 - Hands-On Local Stack
# Run: docker compose -f docker-compose.dolibarr.yml up -d
# Open: http://localhost:8090 (Default login: admin / admin123)
services:
  dolibarr-db:
    image: mariadb:10.11
    environment:
      - MYSQL_ROOT_PASSWORD=doli_root_pass
      - MYSQL_DATABASE=dolibarr
      - MYSQL_USER=dolibarr
      - MYSQL_PASSWORD=doli_pass
    volumes:
      - dolibarr-db:/var/lib/mysql
    restart: unless-stopped

  dolibarr:
    image: dolibarr/dolibarr:20
    depends_on:
      - dolibarr-db
    ports:
      - "8090:80"
    environment:
      - DOLI_DB_HOST=dolibarr-db
      - DOLI_DB_NAME=dolibarr
      - DOLI_DB_USER=dolibarr
      - DOLI_DB_PASSWORD=doli_pass
      - DOLI_ADMIN_LOGIN=admin
      - DOLI_ADMIN_PASSWORD=admin123
      - DOLI_MODULES=modSociete,modProduct,modCommande,modFournisseur,modMrp,modApi
    volumes:
      - dolibarr-docs:/var/www/documents
    restart: unless-stopped

volumes:
  dolibarr-db:
  dolibarr-docs:
`;
  }

  return `# Unified Open-Source ERP Practice Lab (Odoo 18 + Dolibarr 20)
# Odoo 18:    http://localhost:8069
# Dolibarr 20: http://localhost:8090 (admin / admin123)
services:
  odoo-db:
    image: postgres:16-alpine
    environment:
      - POSTGRES_DB=postgres
      - POSTGRES_USER=odoo
      - POSTGRES_PASSWORD=odoo_dev_pass
    volumes:
      - odoo-pg-data:/var/lib/postgresql/data
    restart: unless-stopped

  odoo:
    image: odoo:18.0
    depends_on:
      - odoo-db
    ports:
      - "8069:8069"
    environment:
      - HOST=odoo-db
      - USER=odoo
      - PASSWORD=odoo_dev_pass
    volumes:
      - odoo-web-data:/var/lib/odoo
    restart: unless-stopped

  dolibarr-db:
    image: mariadb:10.11
    environment:
      - MYSQL_ROOT_PASSWORD=doli_root_pass
      - MYSQL_DATABASE=dolibarr
      - MYSQL_USER=dolibarr
      - MYSQL_PASSWORD=doli_pass
    volumes:
      - dolibarr-db:/var/lib/mysql
    restart: unless-stopped

  dolibarr:
    image: dolibarr/dolibarr:20
    depends_on:
      - dolibarr-db
    ports:
      - "8090:80"
    environment:
      - DOLI_DB_HOST=dolibarr-db
      - DOLI_DB_NAME=dolibarr
      - DOLI_DB_USER=dolibarr
      - DOLI_DB_PASSWORD=doli_pass
      - DOLI_ADMIN_LOGIN=admin
      - DOLI_ADMIN_PASSWORD=admin123
      - DOLI_MODULES=modSociete,modProduct,modCommande,modFournisseur,modMrp,modApi
    volumes:
      - dolibarr-docs:/var/www/documents
    restart: unless-stopped

volumes:
  odoo-pg-data:
  odoo-web-data:
  dolibarr-db:
  dolibarr-docs:
`;
}

// ============================================================================
// 6. SourceForge Open-Source ERP Directory (Live REST) & Oracle APEX OSS Search
// ============================================================================

export interface SourceForgeProjectInfo {
  shortname: string;
  name: string;
  url: string;
  filesUrl: string;
  homepage: string | null;
  summary: string;
  createdAt: string | null;
  categories: string[];
  downloads30d: number | null;
  dbSupport: string;
  bridgeTab?: "onfinity" | "dolibarr" | "freesql" | "apex";
}

export interface OpenSourceApexRepo {
  id: number;
  fullName: string;
  name: string;
  url: string;
  description: string;
  stars: number;
  forks: number;
  language: string;
  license: string;
  updatedAt: string;
  topics: string[];
}

const SOURCEFORGE_CURATED_SLUGS: Array<{
  slug: string;
  dbSupport: string;
  bridgeTab?: "onfinity" | "dolibarr" | "freesql" | "apex";
}> = [
  { slug: "idempiere", dbSupport: "Oracle DB & PostgreSQL (AD Engine)", bridgeTab: "onfinity" },
  { slug: "adempiere", dbSupport: "Oracle DB & PostgreSQL (AD Engine)", bridgeTab: "onfinity" },
  { slug: "compiere", dbSupport: "Oracle DB & PostgreSQL (AD Engine)", bridgeTab: "onfinity" },
  { slug: "openbravo", dbSupport: "Oracle DB & PostgreSQL", bridgeTab: "freesql" },
  { slug: "dolibarr", dbSupport: "MariaDB / MySQL / PostgreSQL", bridgeTab: "dolibarr" },
  { slug: "ofbiz", dbSupport: "Oracle DB / PostgreSQL / Derby", bridgeTab: "freesql" },
  { slug: "weberp", dbSupport: "MySQL / MariaDB (Web ERP)" },
  { slug: "frontaccounting", dbSupport: "MySQL / MariaDB (Accounting ERP)" },
  { slug: "rukovoditel", dbSupport: "MySQL / Oracle-compatible ERP/CRM" },
];

export function parseSourceForgeSlug(rawInput: string): string {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    throw new Error("Enter a SourceForge project slug or URL (e.g. idempiere).");
  }
  let slug = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error("Invalid SourceForge URL.");
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== "sourceforge.net" && host !== "www.sourceforge.net") {
      throw new Error("Only sourceforge.net project URLs are allowed.");
    }
    const match = parsed.pathname.match(/^\/(?:projects|p)\/([a-z0-9][a-z0-9._-]{0,63})/i);
    if (!match) {
      throw new Error("Could not extract project slug from SourceForge URL.");
    }
    slug = match[1];
  }
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(slug)) {
    throw new Error("Invalid SourceForge project slug.");
  }
  return slug.toLowerCase();
}

async function fetchSourceForge30dDownloads(slug: string): Promise<number | null> {
  const end = new Date();
  const start = new Date(end.getTime() - 30 * 24 * 3600 * 1000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://sourceforge.net/projects/${encodeURIComponent(slug)}/files/stats/json?start_date=${fmt(start)}&end_date=${fmt(end)}`,
      { headers: { Accept: "application/json", "User-Agent": "WashERP-OpenHub/1.0" }, signal: controller.signal }
    );
    if (!res.ok) return null;
    const data: any = await res.json();
    if (typeof data?.total === "number") return data.total;
    if (Array.isArray(data?.downloads)) {
      return data.downloads.reduce((sum: number, row: any) => sum + (Number(row?.[1]) || 0), 0);
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function inspectSourceForgeProject(
  rawSlugOrUrl: string,
  metaHint?: { dbSupport?: string; bridgeTab?: "onfinity" | "dolibarr" | "freesql" | "apex" }
): Promise<SourceForgeProjectInfo> {
  const slug = parseSourceForgeSlug(rawSlugOrUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const [metaRes, downloads30d] = await Promise.all([
      fetch(`https://sourceforge.net/rest/p/${encodeURIComponent(slug)}`, {
        headers: { Accept: "application/json", "User-Agent": "WashERP-OpenHub/1.0" },
        signal: controller.signal,
      }),
      fetchSourceForge30dDownloads(slug),
    ]);

    if (!metaRes.ok) {
      throw new Error(`SourceForge project "${slug}" not found (HTTP ${metaRes.status}).`);
    }

    const data: any = await metaRes.json();
    const categories: string[] = [];
    if (data?.categories && typeof data.categories === "object") {
      for (const group of Object.values(data.categories)) {
        if (Array.isArray(group)) {
          for (const item of group as any[]) {
            if (item?.fullname) categories.push(String(item.fullname));
          }
        }
      }
    }

    const rawDesc = String(data?.short_description || data?.summary || "").replace(/\r?\n+/g, " ").trim();
    const safeHomepage =
      typeof data?.external_homepage === "string" && /^https?:\/\//i.test(data.external_homepage)
        ? data.external_homepage
        : null;

    return {
      shortname: String(data?.shortname || slug),
      name: String(data?.name || slug),
      url: `https://sourceforge.net/projects/${encodeURIComponent(slug)}/`,
      filesUrl: `https://sourceforge.net/projects/${encodeURIComponent(slug)}/files/`,
      homepage: safeHomepage,
      summary: rawDesc.slice(0, 260) || "Open-source project hosted on SourceForge.",
      createdAt: data?.creation_date ? String(data.creation_date) : null,
      categories: categories.slice(0, 5),
      downloads30d,
      dbSupport: metaHint?.dbSupport || "Windows / Cross-Platform",
      bridgeTab: metaHint?.bridgeTab,
    };
  } finally {
    clearTimeout(timer);
  }
}

let cachedSfCatalog: { expiresAt: number; items: SourceForgeProjectInfo[] } | null = null;

export async function fetchSourceForgeErpCatalog(): Promise<{
  directoryUrl: string;
  projects: SourceForgeProjectInfo[];
  fetchedAt: string;
}> {
  const directoryUrl = "https://sourceforge.net/directory/windows/?q=oracle%20apex%20erp";
  if (cachedSfCatalog && cachedSfCatalog.expiresAt > Date.now()) {
    return {
      directoryUrl,
      projects: cachedSfCatalog.items,
      fetchedAt: new Date(cachedSfCatalog.expiresAt - 10 * 60 * 1000).toISOString(),
    };
  }

  const settled = await Promise.allSettled(
    SOURCEFORGE_CURATED_SLUGS.map((entry) =>
      inspectSourceForgeProject(entry.slug, {
        dbSupport: entry.dbSupport,
        bridgeTab: entry.bridgeTab,
      })
    )
  );

  const items = settled
    .filter((r): r is PromiseFulfilledResult<SourceForgeProjectInfo> => r.status === "fulfilled")
    .map((r) => r.value);

  cachedSfCatalog = {
    expiresAt: Date.now() + 10 * 60 * 1000,
    items,
  };

  return {
    directoryUrl,
    projects: items,
    fetchedAt: new Date().toISOString(),
  };
}

export async function searchOpenSourceApexErpRepos(rawQuery: string): Promise<{
  query: string;
  totalCount: number;
  items: OpenSourceApexRepo[];
}> {
  const cleanQuery = String(rawQuery || "oracle apex erp").trim().slice(0, 100) || "oracle apex erp";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(cleanQuery)}&sort=stars&order=desc&per_page=12`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "WashERP-OpenHub/1.0",
        },
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      throw new Error(`Open-source repository search returned HTTP ${res.status}.`);
    }

    const data: any = await res.json();
    const rawItems = Array.isArray(data?.items) ? data.items : [];
    const items: OpenSourceApexRepo[] = rawItems.map((repo: any) => ({
      id: Number(repo.id) || 0,
      fullName: String(repo.full_name || ""),
      name: String(repo.name || ""),
      url: /^https:\/\//i.test(String(repo.html_url || "")) ? String(repo.html_url) : "https://github.com",
      description: String(repo.description || "Open-source Oracle APEX / ERP repository.").slice(0, 220),
      stars: Number(repo.stargazers_count) || 0,
      forks: Number(repo.forks_count) || 0,
      language: String(repo.language || "PL/SQL / SQL"),
      license: String(repo.license?.spdx_id || repo.license?.name || "Open Source"),
      updatedAt: String(repo.updated_at || ""),
      topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 4).map(String) : [],
    }));

    return {
      query: cleanQuery,
      totalCount: Number(data?.total_count) || items.length,
      items,
    };
  } finally {
    clearTimeout(timer);
  }
}

