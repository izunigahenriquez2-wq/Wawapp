const CACHE = "wawapp-v2";
const CORE = ["/", "/manifest.webmanifest"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
});

self.addEventListener("activate", e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("wawapp-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

const save = (request, response) => {
  if (response.ok) {
    const copy = response.clone();
    caches.open(CACHE).then(c => c.put(request, copy));
  }
  return response;
};

self.addEventListener("fetch", e => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  // Los archivos de /assets/ llevan un hash en el nombre: nunca cambian.
  if (url.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(request).then(hit => hit || fetch(request).then(r => save(request, r))));
    return;
  }
  // Todo lo demás: primero la red, y la copia guardada solo si no hay conexión.
  e.respondWith(
    fetch(request, { cache: "no-cache" })
      .then(r => save(request, r))
      .catch(() => caches.match(request).then(hit => hit || (request.mode === "navigate" ? caches.match("/") : Response.error())))
  );
});
