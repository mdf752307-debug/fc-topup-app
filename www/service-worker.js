const CACHE_NAME = "fc-admin-static-v1";
const STATIC_ASSETS = [
  "./manifest.webmanifest",
  "./assets/admin-icon-192.png",
  "./assets/admin-icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("fc-admin-static-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Admin pages, scripts, API calls, and user data remain network-only.
  if (
    url.pathname.endsWith("/admin.html") ||
    url.pathname.endsWith("/admin") ||
    url.pathname.endsWith("/admin/") ||
    url.pathname.includes("/api/") ||
    url.pathname.endsWith("/admin.js")
  ) {
    event.respondWith(fetch(request));
    return;
  }

  if (STATIC_ASSETS.some((asset) => url.pathname.endsWith(asset.replace("./", "/")))) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
