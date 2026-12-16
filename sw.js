// Service worker: guarda la app para abrirla rápido y sin conexión.
// Los datos siempre van al script de Google (no se guardan aquí).
// Cambia VERSION en cada subida: así la app abierta detecta la versión nueva y ofrece recargar.
const VERSION = "2026-12-16.11";
const CACHE = "mistrackers-" + VERSION;
const APP = [
  "./", "index.html", "manifest.webmanifest", "css/estilos.css",
  "js/main.js", "js/config.js", "js/util.js", "js/api.js", "js/estado.js",
  "js/google.js", "js/store.js", "js/hoy.js", "js/rutinas.js", "js/agenda.js", "js/tareas.js", "js/resumen.js", "js/ajustes.js",
  "icons/icono.svg", "icons/icono-192.png", "icons/icono-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Archivos de la app: primero la red y, sin conexión, la copia guardada.
// cache:"no-cache" obliga a preguntar a GitHub Pages si hay cambios (su caché HTTP dura 10 min).
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;
  e.respondWith(
    fetch(key, {cache: "no-cache", credentials: "same-origin"}).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return r;
    }).catch(() => caches.match(key).then(r => r || caches.match(new URL("index.html", self.registration.scope).href)))
  );
});
