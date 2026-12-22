const CACHE_NAME = "filmspace-shell-v11";
const MEDIA_CACHE = "filmspace-media-v2";
const MAX_MEDIA_ENTRIES = 24;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./FilmSpace.css",
  "./authorization.html",
  "./authorization.css",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./favicon.png",
  "./logo.webp",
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

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)));
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([CACHE_NAME, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Bounded cache-first for local posters & icons (keeps browser cache tiny)
  if (url.pathname.includes("/posters/") || url.pathname.includes("/icons/")) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone()).then(() => trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES));
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // Network-first with strict navigation-only HTML fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("", { status: 503, statusText: "Offline" });
        })
      )
  );
});
