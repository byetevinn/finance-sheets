/* global self, caches, fetch, URL */
/*
 * Finance Sheets service worker.
 * Caches ONLY the public application shell (same-origin GET static files). It never touches
 * cross-origin requests (Google APIs, OAuth), requests carrying credentials, or responses marked
 * no-store, so tokens and financial data are never persisted.
 */
const CACHE = "fs-shell-v1";
const SHELL = [
  "./",
  "./manifest.webmanifest",
  "./offline.html",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isCacheable(request, response) {
  if (request.method !== "GET") return false;
  if (new URL(request.url).origin !== self.location.origin) return false;
  if (request.headers.has("Authorization")) return false;
  if (!response || response.status !== 200 || response.type !== "basic")
    return false;
  const cc = response.headers.get("Cache-Control") || "";
  return !/no-store|private/i.test(cc);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return; // Google APIs etc.: not handled
  if (request.headers.has("Authorization")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isCacheable(request, response)) {
            const copy = response.clone();
            caches.open(CACHE).then((c) => c.put("./", copy));
          }
          return response;
        })
        .catch(() =>
          caches.match("./").then((r) => r || caches.match("./offline.html")),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (isCacheable(request, response)) {
            const copy = response.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
