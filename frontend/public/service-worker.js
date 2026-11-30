const STATIC_CACHE = "iris-static-v4";
const CONTENT_CACHE = "iris-public-content-v2";
const MAX_CONTENT_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOWED_API = [
  /^\/api\/backend\/api\/v1\/content\/home$/,
  /^\/api\/backend\/api\/v1\/examinations\/protocol$/,
  /^\/api\/backend\/api\/v1\/insights\/(categories|articles|featured|search|recommended)(\/[^/]+)?$/,
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll([
    "/offline.html",
    "/content/home-content.snapshot.json",
    "/content/insights-content.snapshot.json",
  ])));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("iris-") && ![STATIC_CACHE, CONTENT_CACHE].includes(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function publicContent(request) {
  const cache = await caches.open(CONTENT_CACHE);
  const url = new URL(request.url);
  const isSearchQuery = url.pathname.endsWith("/insights/search");
  try {
    const response = await fetch(request);
    const cacheControl = response.headers.get("Cache-Control") || "";
    if (!isSearchQuery && response.ok && !/private|no-store/i.test(cacheControl)) {
      const headers = new Headers(response.headers);
      headers.set("X-IRIS-Cached-At", String(Date.now()));
      await cache.put(request, new Response(await response.clone().arrayBuffer(), { status: response.status, statusText: response.statusText, headers }));
    }
    return response;
  } catch {
    const cached = isSearchQuery ? null : await cache.match(request);
    const savedAt = Number(cached?.headers.get("X-IRIS-Cached-At") || 0);
    if (cached && Date.now() - savedAt <= MAX_CONTENT_AGE_MS) {
      void notifyOfflineContent(request.url);
      return markAsOfflineCopy(cached);
    }
    if (cached) await cache.delete(request);
    const snapshot = await offlineSnapshotResponse(request);
    if (snapshot) {
      void notifyOfflineContent(request.url);
      return snapshot;
    }
    return new Response(JSON.stringify({ error: { code: "OFFLINE_CONTENT_UNAVAILABLE", message: "Connect to read the latest content." } }), { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
}

async function notifyOfflineContent(url) {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of clients) client.postMessage({ type: "IRIS_OFFLINE_PUBLIC_COPY", url });
}

async function markAsOfflineCopy(response) {
  const headers = new Headers(response.headers);
  headers.set("X-IRIS-Offline-Snapshot", "true");
  return new Response(await response.clone().arrayBuffer(), { status: response.status, statusText: response.statusText, headers });
}

async function offlineSnapshotResponse(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/backend\/api\/v1/, "");
  const staticCache = await caches.open(STATIC_CACHE);
  if (path === "/content/home") {
    const homeResponse = await staticCache.match("/content/home-content.snapshot.json");
    if (!homeResponse) return null;
    try {
      const homeSnapshot = await homeResponse.json();
      return new Response(JSON.stringify(homeSnapshot.home), { status: 200, headers: offlineHeaders() });
    } catch { return null; }
  }
  const snapshotResponse = await staticCache.match("/content/insights-content.snapshot.json");
  if (!snapshotResponse) return null;
  let snapshot;
  try { snapshot = await snapshotResponse.json(); } catch { return null; }

  let payload;
  if (path === "/insights/categories") {
    payload = snapshot.categories;
  } else if (path === "/insights/featured") {
    payload = snapshot.featured;
  } else if (path.startsWith("/insights/articles/")) {
    payload = snapshot.details[url.pathname.split("/").at(-1)] ?? null;
  } else if (path === "/insights/articles" || path === "/insights/search") {
    const params = url.searchParams;
    const query = (params.get("q") || "").trim().toLocaleLowerCase();
    const category = params.get("category") || "";
    const sort = params.get("sort") || "newest";
    const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(params.get("page_size") || "9", 10) || 9));
    let items = snapshot.articles.filter((article) => (!category || article.category?.slug === category) && (!query || `${article.title} ${article.summary}`.toLocaleLowerCase().includes(query)));
    if (sort === "title") items = items.slice().sort((a, b) => a.title.localeCompare(b.title));
    else items = items.slice().sort((a, b) => b.published_at.localeCompare(a.published_at));
    payload = { items: items.slice((page - 1) * pageSize, page * pageSize), page, page_size: pageSize, total: items.length, pages: Math.ceil(items.length / pageSize) };
  } else if (path === "/insights/recommended") {
    const slug = url.searchParams.get("article_slug") || "";
    const category = url.searchParams.get("category") || "";
    const limit = Math.min(12, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "3", 10) || 3));
    const related = slug ? (snapshot.details[slug]?.related || []) : [];
    const candidates = related.length ? related : snapshot.articles.filter((article) => !category || article.category?.slug === category);
    payload = candidates.slice(0, limit);
  } else {
    return null;
  }

  if (payload === null) return new Response(JSON.stringify({ error: { code: "OFFLINE_ARTICLE_UNAVAILABLE", message: "This guide is not in the saved public reading copy." } }), { status: 404, headers: offlineHeaders() });
  return new Response(JSON.stringify(payload), { status: 200, headers: offlineHeaders() });
}

function offlineHeaders() {
  return { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-IRIS-Offline-Snapshot": "true" };
}

async function staticAsset(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  // Only content-addressed build assets can be reused online without checking the server.
  const builtAsset = new URL(request.url).pathname.startsWith("/_next/static/");
  if (builtAsset && cached && /\bimmutable\b/i.test(cached.headers.get("Cache-Control") || "")) {
    return cached;
  }
  let response;
  try {
    response = await fetch(request, { cache: "no-cache" });
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
  if (response.ok && !/no-store|private/i.test(response.headers.get("Cache-Control") || "")) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== "GET") return;
  if (ALLOWED_API.some((pattern) => pattern.test(url.pathname))) {
    event.respondWith(publicContent(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/images/") || url.pathname.startsWith("/content/")) {
    event.respondWith(staticAsset(request));
    return;
  }
  if (url.pathname.startsWith("/mediapipe/")) {
    event.respondWith(staticAsset(request));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => (await caches.open(STATIC_CACHE)).match("/offline.html")));
  }
});
