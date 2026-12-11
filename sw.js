/* Service worker: deja la app lista para usarse sin conexión. Con red siempre sirve lo más nuevo. */
'use strict';
const VERSION = '1.5.0';
const CACHE = `project-flow-${VERSION}`;
const FILES = ['./', 'styles.css', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'js/theme.js', 'js/guides.js', 'js/model.js', 'js/export.js', 'js/prompts.js', 'js/ai.js', 'js/store.js', 'js/ui.js', 'js/views-project.js',
  'js/views-procedures.js', 'js/views-other.js', 'js/views-ai.js', 'js/views-guides.js', 'js/palette.js', 'js/pwa.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('project-flow-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* La página pide el cambio cuando la persona pulsa «Actualizar». */
self.addEventListener('message', (event) => { if (event.data === 'actualizar') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok && !response.redirected) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request, { ignoreSearch: true })
      .then((cached) => cached || (request.mode === 'navigate' ? caches.match('./') : Response.error())))
  );
});
