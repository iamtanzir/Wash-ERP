/**
 * ERP SYSTEM — Option 3 (Demo / Split Architecture): Cloudflare Pages API Proxy Function
 * Forwards all /api/* requests from Cloudflare Pages Frontend to your Cloud Backend
 * (Render, Railway, Google Cloud Run, Oracle Free VPS, or Cloudflare Tunnel URL).
 *
 * Configure in Cloudflare Pages Dashboard -> Settings -> Environment Variables:
 *   BACKEND_API_URL = https://your-erp-backend.example.com
 */

interface PagesEnv {
  BACKEND_API_URL?: string;
}

export const onRequest = async (context: {
  request: Request;
  env: PagesEnv;
  params: { path?: string | string[] };
}): Promise<Response> => {
  const { request, env } = context;
  const backendBase = String(env.BACKEND_API_URL || "").trim().replace(/\/+$/, "");

  if (!backendBase) {
    return new Response(
      JSON.stringify({
        mode: "cloudflare-pages-demo",
        error: "BACKEND_API_URL is not configured yet.",
        setupHint:
          "Open Cloudflare Pages -> Settings -> Environment Variables and set BACKEND_API_URL to your live ERP backend URL (e.g., https://api.yourcompany.com or https://your-tunnel.trycloudflare.com).",
      }),
      {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    );
  }

  let parsedBackend: URL;
  try {
    parsedBackend = new URL(backendBase);
    if (parsedBackend.protocol !== "https:" && parsedBackend.protocol !== "http:") {
      throw new Error("Invalid protocol");
    }
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid BACKEND_API_URL configured on Cloudflare Pages." }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, parsedBackend);

  const forwardHeaders = new Headers(request.headers);
  forwardHeaders.set("X-Forwarded-Host", incomingUrl.host);
  forwardHeaders.set("X-Forwarded-Proto", incomingUrl.protocol.replace(":", ""));
  forwardHeaders.delete("host");

  const init: RequestInit = {
    method: request.method,
    headers: forwardHeaders,
    redirect: "manual",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }

  const upstream = await fetch(targetUrl.toString(), init);
  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.set("X-ERP-Proxy", "cloudflare-pages-function");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
};
