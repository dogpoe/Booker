// K.Ü.N.T.: uygulama dosyalarını telefonda saklar, internet olmadan da açılır.
const SURUM = "sayfa-sayfa-v54";
const DOSYALAR = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "lib/pdf.min.js",
  "lib/pdf.worker.min.js",
  "lib/pdf-lib.min.js",
  "lib/unrar.min.js",
  "lib/unrar.wasm",
  "simge/his-1.webp",
  "simge/his-2.webp",
  "simge/his-3.webp",
  "simge/his-4.webp",
  "simge/his-5.webp",
  "simge/his-6.webp",
  "simge/his-7.webp",
  "simge/his-8.webp",
  "simge/his-9.webp",
  "simge/his-10.webp",
  "simge/his-11.webp",
  "simge/his-12.webp",
  "simge/his-19.webp",
  "simge/his-20.webp",
  "simge/his-21.webp",
  "simge/his-22.webp",
  "simge/his-23.webp",
  "simge/his-24.webp",
  "simge/his-25.webp",
  "simge/his-26.webp",
  "simge/his-27.webp",
  "simge/his-28.webp",
  "simge/his-29.webp",
  "simge/his-30.webp",
  "simge/k-apple-touch-icon-120.png",
  "simge/k-apple-touch-icon-152.png",
  "simge/k-apple-touch-icon-167.png",
  "simge/k-apple-touch-icon.png",
  "simge/k-favicon-32.png",
  "simge/k-simge-1024.png",
  "simge/k-simge-192.png",
  "simge/k-simge-512.png",
  "simge/k-simge-maskable-512.png",
  "yazi/fonts.css",
  "yazi/literata-italic-latin-ext.woff2",
  "yazi/literata-italic-latin.woff2",
  "yazi/literata-normal-latin-ext.woff2",
  "yazi/literata-normal-latin.woff2",
  "yazi/lora-italic-latin-ext.woff2",
  "yazi/lora-italic-latin.woff2",
  "yazi/lora-normal-latin-ext.woff2",
  "yazi/lora-normal-latin.woff2",
  "yazi/nunito-italic-latin-ext.woff2",
  "yazi/nunito-italic-latin.woff2",
  "yazi/nunito-normal-latin-ext.woff2",
  "yazi/nunito-normal-latin.woff2"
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
      // ask the server every time (not the browser's 10-minute copy), so a new version shows at once
      fetch(req, { cache: "no-cache" }).then(r => {
        const kopya = r.clone();
        caches.open(SURUM).then(c => c.put("index.html", kopya));
        return r;
      }).catch(() => caches.match("index.html"))
    );
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
