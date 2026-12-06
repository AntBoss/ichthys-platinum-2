/* Maison Zair service worker. Bump VERSION to roll caches on each release. */
const VERSION = "mz-2026-12-06-1";
const CORE = `${VERSION}-core`;
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const PRECACHE = ["/offline.html", "/manifest.webmanifest", "/favicon.ico", "/icons/icon-192.png", "/og-image.jpg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CORE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const networkFirst = async (req, cacheName) => {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
};

const staleWhileRevalidate = async (req) => {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(req);
  const fresh = fetch(req).then((res) => {
    if (res.ok || res.type === "opaque") cache.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || fresh;
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.includes("hot-update") || url.pathname.startsWith("/sockjs-node") || url.pathname.startsWith("/ws")) return;
  if (url.pathname.startsWith("/admin")) return;

  if (url.pathname.startsWith("/api/")) {
    if (url.pathname.startsWith("/api/media/")) return e.respondWith(staleWhileRevalidate(req));
    if (url.pathname === "/api/content") {
      // Editorial content: always network; offline copy is flagged so availability is never shown from stale data.
      return e.respondWith(
        fetch(req).then((res) => {
          if (res.ok) caches.open(PAGES).then((c) => c.put("/api/content", res.clone()));
          return res;
        }).catch(async () => {
          const hit = await caches.match("/api/content");
          if (!hit) throw new Error("offline");
          const body = await hit.text();
          return new Response(body, { headers: { "Content-Type": "application/json", "x-mz-offline": "1" } });
        }),
      );
    }
    return; // enquiries, auth and admin APIs are never cached
  }

  if (req.mode === "navigate") {
    e.respondWith(networkFirst(req, PAGES).catch(() => caches.match("/offline.html")));
    return;
  }

  if (req.destination === "script" || req.destination === "style") {
    e.respondWith(networkFirst(req, ASSETS));
    return;
  }

  if (req.destination === "image" || req.destination === "font" || url.hostname.includes("fonts.g")) {
    e.respondWith(staleWhileRevalidate(req));
  }
});
