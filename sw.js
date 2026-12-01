// Offline support: serve the app shell from cache, refresh it in the background when online.
const CACHE = "alacaklarim-v10";
const FILES = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "pdf.min.mjs", "pdf.worker.min.mjs"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const put = r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; };
  // The page itself: newest copy from the network first, cached copy when offline or slow.
  if (e.request.mode === "navigate" || u.pathname.endsWith("/") || u.pathname.endsWith("index.html")) {
    e.respondWith(new Promise(res => {
      let done = false;
      const fall = () => caches.match(e.request).then(h => h || caches.match("index.html"));
      const t = setTimeout(() => fall().then(h => { if (h && !done) { done = true; res(h); } }), 3500);
      fetch(e.request, { cache: "no-store" }).then(r => { clearTimeout(t); put(r); if (!done) { done = true; res(r); } })
        .catch(() => { clearTimeout(t); fall().then(h => { if (!done) { done = true; res(h || Response.error()); } }); });
    }));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(put).catch(() => hit);
    return hit || net;
  }));
});
