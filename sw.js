// Sayfa Sayfa: uygulama dosyalarını telefonda saklar, internet olmadan da açılır.
const SURUM = "sayfa-sayfa-v4";
const DOSYALAR = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "lib/pdf.min.js",
  "lib/pdf.worker.min.js",
  "simge/simge-192.png",
  "simge/simge-512.png",
  "simge/simge-maskable-512.png",
  "simge/simge-1024.png",
  "simge/favicon-32.png",
  "simge/apple-touch-icon.png",
  "simge/apple-touch-icon-167.png",
  "simge/apple-touch-icon-152.png",
  "simge/apple-touch-icon-120.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SURUM).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Sayfa: önce ağ (güncelleme gelsin), yoksa saklanan. Diğerleri: önce saklanan.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(r => {
        const kopya = r.clone();
        caches.open(SURUM).then(c => c.put("index.html", kopya));
        return r;
      }).catch(() => caches.match("index.html"))
    );
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
