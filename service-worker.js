const CACHE_NAME = "jf-center-v17";
const APP_FILES = [
  "./", "./index.html", "./dashboard.html", "./styles.css",
  "./app.js", "./dashboard.js?v=12", "./system.js?v=1", "./tasks.js?v=9", "./developers.js?v=8", "./bugs.js?v=1", "./releases.js?v=1", "./support.js?v=2", "./track-ticket.html", "./track-ticket.js?v=1", "./melden.html", "./public-report.js?v=1", "./set-password.html", "./set-password.js", "./manifest.json", "./assets/icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Prefer the current GitHub Pages version; use cache only when offline.
  event.respondWith(
    fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match(event.request).then(cached => cached || Response.error()))
  );
});