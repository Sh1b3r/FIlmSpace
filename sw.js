const CACHE_NAME = "filmspace-shell-v8";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./FilmSpace.css",
  "./authorization.html",
  "./authorization.css",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./favicon.png",
  "./logo.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./js/supabase-config.js",
  "./js/movies.js",
  "./js/trivia.js",
  "./js/storage.js",
  "./js/i18n.js",
  "./js/catalog-api.js",
  "./js/search-engine.js",
  "./js/app.js",
  "./js/auth.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never intercept Supabase, YouTube, TMDB, or external API requests
  if (url.origin !== self.location.origin) return;

  // Cache-first for posters & icons
  if (url.pathname.includes("/posters/") || url.pathname.includes("/icons/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for HTML / CSS / JS
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
  );
});
