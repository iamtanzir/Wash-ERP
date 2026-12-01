// ERP SYSTEM — Lightweight Edge-Grade Service Worker (100% Free, Zero Dependencies)
// Strategy:
//  - /api/* & non-GET requests: STRICTLY network-only (never cache auth/RBAC/ERP writes)
//  - /assets/* (Vite content-hashed immutable chunks) & Google Fonts: Cache-First (0ms repeat load)
//  - Navigation HTML: Network-First with cached app-shell fallback for resilience

const CACHE_VERSION = "erp-edge-v2";
const ASSET_CACHE = `${CACHE_VERSION}-assets`;
const FONT_CACHE = `${CACHE_VERSION}-fonts`;
const SHELL_CACHE = `${CACHE_VERSION}-shell`;

const SHELL_URLS = ["/", "/logo.svg?v=4"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const validCaches = new Set([ASSET_CACHE, FONT_CACHE, SHELL_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (validCaches.has(key) ? Promise.resolve() : caches.delete(key)))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) {
    cache.put(request, response.clone()).catch(() => undefined);
    if (maxEntries) {
      cache.keys().then((keys) => {
        if (keys.length > maxEntries) {
          cache.delete(keys[0]).catch(() => undefined);
        }
      });
    }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept API calls, health probes, or dev Vite HMR/module endpoints
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/health" ||
    url.pathname.startsWith("/@") ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/")
  ) {
    return;
  }

  // Google Fonts: Cache-First for instant typography across reloads
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(request, FONT_CACHE, 30));
    return;
  }

  // Only cache same-origin assets beyond fonts
  if (url.origin !== self.location.origin) return;

  // Content-hashed Vite production assets & brand logo: Cache-First (0ms instant load)
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/logo.svg" ||
    url.pathname === "/banner.png"
  ) {
    event.respondWith(cacheFirst(request, ASSET_CACHE, 120));
    return;
  }

  // SPA navigation requests: Network-First so latest deploys load immediately, with offline shell fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((c) => c.put("/", copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match("/")) || new Response("Offline", { status: 503 });
        })
    );
  }
});
