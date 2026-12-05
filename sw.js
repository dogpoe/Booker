// BibloSofya: uygulama dosyalarını telefonda saklar, internet olmadan da açılır.
const SURUM = "sayfa-sayfa-v88";
const DOSYALAR = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "lib/pdf.min.js",
  "lib/pdf.worker.min.js",
  "lib/pdf-lib.min.js",
  "lib/unrar.min.js",
  "lib/unrar.wasm",
  "tema/tema.css?v=12",
  "tema/yazi.css",
  "tema/logo-640.webp",
  "tema/logo-256.webp",
  "tema/yazi/barlow-condensed-600-latin-ext.woff2",
  "tema/yazi/barlow-condensed-600-latin.woff2",
  "tema/yazi/barlow-condensed-700-latin-ext.woff2",
  "tema/yazi/barlow-condensed-700-latin.woff2",
  "tema/yazi/barlow-condensed-800-latin-ext.woff2",
  "tema/yazi/barlow-condensed-800-latin.woff2",
  "tema/yazi/inter-400-latin-ext.woff2",
  "tema/yazi/inter-400-latin.woff2",
  "tema/yazi/inter-500-latin-ext.woff2",
  "tema/yazi/inter-500-latin.woff2",
  "tema/yazi/inter-600-latin-ext.woff2",
  "tema/yazi/inter-600-latin.woff2",
  "tema/yazi/stardos-stencil-400-latin.woff2",
  "tema/yazi/stardos-stencil-700-latin.woff2",
  "simge/bs-apple-touch-icon-120.png",
  "simge/bs-apple-touch-icon-152.png",
  "simge/bs-apple-touch-icon-167.png",
  "simge/bs-apple-touch-icon.png",
  "simge/bs-favicon-32.png",
  "simge/bs-simge-1024.png",
  "simge/bs-simge-192.png",
  "simge/bs-simge-512.png",
  "simge/bs-simge-maskable-512.png",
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
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
