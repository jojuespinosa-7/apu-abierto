/* APU Abierto: service worker para abrir sin internet.
   - Archivos propios: primero la red (para recibir actualizaciones), si no hay, la copia guardada.
   - Librerías y fuentes de CDN: primero la copia guardada, si no hay, la red (y se guarda). */
const VERSION = "apu-abierto-v6";
const PROPIOS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./iconos/icono.svg", "./iconos/icono-192.png", "./iconos/icono-512.png",
  "./iconos/icono-maskable-512.png", "./iconos/apple-touch-icon.png"
];
const CDN = [
  "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js",
  "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js",
  "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
  "https://cdn.jsdelivr.net/npm/number-flow@0.6.2/+esm",
  "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  "https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Figtree:wght@400..900&family=JetBrains+Mono:wght@400..700&display=swap"
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(PROPIOS);
    // Las librerías se guardan de a una: si alguna falla, la app igual se instala.
    await Promise.allSettled(CDN.map(u => c.add(new Request(u, { mode: "cors" }))));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      try {
        const r = await fetch(req);
        if (r.ok) c.put(req, r.clone());
        return r;
      } catch {
        return (await c.match(req, { ignoreSearch: true })) ||
               (req.mode === "navigate" ? await c.match("./index.html") : undefined) ||
               Response.error();
      }
    })());
    return;
  }
  if (/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok || r.type === "opaque") c.put(req, r.clone());
        return r;
      } catch { return Response.error(); }
    })());
  }
});
