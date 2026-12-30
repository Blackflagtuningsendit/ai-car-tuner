const CACHE = "tuner-v22";
const ASSETS = ["./index.html", "./styles.css", "./app.js", "./data.js", "./platforms.js", "./fitment.js", "./parts.js", "./unlocks.js", "./compacts.js", "./scan.js", "./isotp.js", "./packs/gm.json", "./physics.js", "./manifest.json", "./icon.svg", "./icon.png", "./logo.svg", "./logo.png", "./data/ymm/index.json", "./data/tuning_platforms.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  event.respondWith(
    fetch(req).then((res) => {
      if (res.ok && !res.redirected) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
