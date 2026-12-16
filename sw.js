// Service worker: guarda la app para abrirla rápido y sin conexión.
// Los datos siempre van al script de Google (no se guardan aquí).
const CACHE = "mistrackers-v1";
const APP = [
  "./", "index.html", "manifest.webmanifest", "css/estilos.css",
  "js/main.js", "js/config.js", "js/util.js", "js/api.js", "js/estado.js",
  "js/hoy.js", "js/agenda.js", "js/tareas.js", "js/resumen.js", "js/ajustes.js",
  "icons/icono.svg", "icons/icono-192.png", "icons/icono-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Archivos de la app: primero la red (para tener siempre la última versión) y, sin conexión, la copia.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
