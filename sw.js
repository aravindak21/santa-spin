// Santa Spin service worker: makes the app installable and opens fast.
// Only the app shell is cached. /api is never cached, so the draw is always live from the server.
const CACHE = "santa-spin-v1";
const SHELL = ["/", "/favicon.svg", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/site.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // network first (always the newest version), cached copy only when offline
  e.respondWith(fetch(e.request).then(r => { if (r.ok && (SHELL.includes(url.pathname) || url.pathname === "/index.html")) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(url.pathname === "/index.html" ? "/" : url.pathname, copy)); } return r; })
    .catch(() => caches.match(url.pathname === "/" || url.pathname === "/index.html" ? "/" : url.pathname)));
});
