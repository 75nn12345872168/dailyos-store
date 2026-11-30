const CACHE_NAME = "dailyos-pwa-v1";
const CORE_ROUTES = [
  "/",
  "/quickvoice",
  "/spendsnap",
  "/focusblock",
  "/habitgrid",
  "/linkvault",
  "/manifest.json",
  "/manifests/quickvoice.webmanifest",
  "/manifests/spendsnap.webmanifest",
  "/manifests/focusblock.webmanifest",
  "/manifests/habitgrid.webmanifest",
  "/manifests/linkvault.webmanifest",
  "/icons/dailyos.svg",
  "/icons/quickvoice.svg",
  "/icons/spendsnap.svg",
  "/icons/focusblock.svg",
  "/icons/habitgrid.svg",
  "/icons/linkvault.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ROUTES).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Skip cross-origin requests (e.g. OpenAI API)
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so fresh builds load immediately, fallback to cache offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match("/"))
        )
    );
    return;
  }

  // Stale-while-revalidate for static assets & manifests
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
