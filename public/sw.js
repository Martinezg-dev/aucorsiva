"use strict";
// Guarda la app entera para usarla sin conexión. Solo atiende archivos propios.
const CACHE = "aucorsiva-3f9ee4c3e8cb", FILES = ["./", "app.css", "app.js", "data.js", "engine.js", "fonts.css", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "live.js", "manifest.webmanifest", "map.js", "medir.html", "medir.js", "net.js", "pwa.js", "red.js", "rt.js", "store.js", "urban.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("aucorsiva-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin || new URL(e.request.url).pathname.startsWith("/api/")) return; // el directo nunca se guarda
  if (new URL(e.request.url).pathname.startsWith("/mapa/")) return e.respondWith(street(e.request)); // calles ya vistas: también sin conexión
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
async function street(req) {
  const c = await caches.open("calles-1"), old = await c.match(req); if (old) return old;
  const r = await fetch(req); if (r.ok) { await c.put(req, r.clone()); if (Math.random() < .03) { const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - 900))) await c.delete(x); } } return r;
}
