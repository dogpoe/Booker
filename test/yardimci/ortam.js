// Test ortamı: uygulamayı yalnız-okunur bir yerel sunucudan sunar ve her test için TAZE, boş bir tarayıcı oturumu açar.
// Gerçek kütüphaneye, gerçek kullanıcı verisine hiçbir yoldan ulaşılamaz.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");
export const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const belgeDizini = path.join(kok, "test", "belgeler", "cikti");
export const temelCizgi = path.join(kok, "test", "temel-cizgi");

const TUR = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp",
  ".woff2": "font/woff2", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".json": "application/json" };

export function sunucuBaslat() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let yol = decodeURIComponent(q.url.split("?")[0]);
      if (yol.endsWith("/")) yol += "index.html";
      const dosya = path.join(kok, yol);
      if (!dosya.startsWith(kok) || dosya.includes(path.sep + "test" + path.sep) || !fs.existsSync(dosya) || fs.statSync(dosya).isDirectory()) { r.writeHead(404); return r.end("yok"); }
      r.writeHead(200, { "Content-Type": TUR[path.extname(dosya)] || "application/octet-stream" });
      fs.createReadStream(dosya).pipe(r);
    });
    s.listen(0, "127.0.0.1", () => res({ url: `http://127.0.0.1:${s.address().port}/`, kapat: () => new Promise(k => s.close(k)) }));
  });
}

// Taze oturum: boş IndexedDB / LocalStorage, ekran boyutu seçilebilir. Dışarıya (internete) çıkış yok.
export async function yeniOturum(tarayici, url, { telefon = true, cevrimdisi = false } = {}) {
  const ctx = await tarayici.newContext(telefon
    ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: "allow" }
    : { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, serviceWorkers: "allow" });
  const hatalar = [];
  await ctx.route(u => !u.href.startsWith(url) && !u.href.startsWith("blob:") && !u.href.startsWith("data:"), r => r.abort());
  ctx.setDefaultTimeout(8000);
  const sayfa = await ctx.newPage();
  sayfa.on("pageerror", e => hatalar.push("pageerror: " + e.message));
  sayfa.on("console", m => { if (m.type() === "error") hatalar.push("console: " + m.text()); });
  await sayfa.goto(url);
  await sayfa.waitForSelector("#btnPick");
  return { ctx, sayfa, hatalar };
}

export const bekle = ms => new Promise(r => setTimeout(r, ms));

// Belge ekle (gizli dosya girişine verilir, uygulamanın kendi yoluyla)
export async function belgeEkle(sayfa, ad) {
  await sayfa.setInputFiles("#file", path.join(belgeDizini, ad));
}

// ---- ortak yardımcılar ----
// Belgeyi ekler ve okuyucunun hazır olmasını bekler (başlık yazılır, sayfa sayısı görünür).
export async function ac(sayfa, ad, { bekleMs = 15000 } = {}) {
  await belgeEkle(sayfa, ad);
  await sayfa.waitForFunction(() => {
    const r = document.getElementById("reader"), t = document.getElementById("bookTitle"), n = document.getElementById("pageTotal");
    return r && !r.hidden && t && t.textContent.trim() && n && /\d/.test(n.textContent);
  }, null, { timeout: bekleMs });
  await bekle(600);
}

// Uygulamanın kendi IndexedDB'sini SALT OKUNUR okur (uygulama koduna dokunmadan).
export function idbOku(sayfa, depo) {
  return sayfa.evaluate(d => new Promise(res => {
    const r = indexedDB.open("sayfa-sayfa");
    r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains(d)) return res([]); const g = db.transaction(d).objectStore(d).getAll(); g.onsuccess = () => res(g.result); g.onerror = () => res([]); };
    r.onerror = () => res([]);
  }), depo);
}

export async function ekler(sayfa) {   // işaretler ve notlar: tek kayıt
  const l = await idbOku(sayfa, "ekler"); return l;
}

// Playwright'ın tıklama öncesi "kaydır" adımı bazen takılır (uygulama canlı, test aracı sorunu): o durumda düğmenin kendi tıklaması çağrılır
export async function tikla(sayfa, secici) {
  await sayfa.click(secici, { timeout: 2500 }).catch(() => sayfa.evaluate(q => document.querySelector(q).click(), secici));
}
// Aa menüsünden yazı tipini seçer ("orijinal" | "literata" | "lora" | "nunito")
export async function yuzSec(sayfa, yuz) {
  if (!(await sayfa.isVisible("#btnAa"))) await araclariAc(sayfa);
  await tikla(sayfa, "#btnAa"); await bekle(300);
  await tikla(sayfa, `[data-face="${yuz}"]`); await bekle(1200);
  await sayfa.keyboard.press("Escape"); await bekle(400);
}
export async function boyutSec(sayfa, i) {
  if (!(await sayfa.isVisible("#btnAa"))) await araclariAc(sayfa);
  await tikla(sayfa, "#btnAa"); await bekle(300);
  await tikla(sayfa, `[data-size="${i}"]`); await bekle(1200);
  await sayfa.keyboard.press("Escape"); await bekle(400);
}

// Yazı görünümüne geçip uygulamanın çıkardığı metin yapısını (paragraflar) alır.
export async function cikarilanMetin(sayfa, { zaman = 40000 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < zaman) {
    const k = (await idbOku(sayfa, "books")).find(b => b.text && b.text.length);
    if (k) return k.text;
    await bekle(500);
  }
  return null;
}

export async function kutuyaSurukle(sayfa, y, x0 = -150, x1 = 100) {   // sayfa üzerinde yatay sürükleme (kalemle işaretleme)
  const b = await sayfa.locator("#stage").boundingBox();
  const cx = b.x + b.width / 2;
  await sayfa.mouse.move(cx + x0, b.y + y); await sayfa.mouse.down();
  await sayfa.mouse.move(cx + x1, b.y + y, { steps: 12 }); await sayfa.mouse.up(); await bekle(700);
}

// Sonuç kaydı: grup "koruma" (bugün çalışan, hep çalışmalı) | "hedef" (vizyonun gerektirdiği, bugünkü durumu ölçülür)
export class Sonuc {
  constructor() { this.liste = []; }
  kayit(id, grup, ad, kosul, ayrinti = "") { this.liste.push({ id, grup, ad, durum: kosul ? "geçti" : "kaldı", ayrinti: String(ayrinti || "") }); return !!kosul; }
  yapilamadi(id, grup, ad, neden) { this.liste.push({ id, grup, ad, durum: "yapılamadı", ayrinti: neden }); }
}

// Beklenmeyen hata: testin kendisi çöktüyse bunu "test hatası" diye ayırt etmek için
export async function guvenli(sonuc, id, grup, ad, fn) {
  try { await fn(); } catch (e) { sonuc.liste.push({ id, grup, ad, durum: "test-hatası", ayrinti: String(e.message || e).split("\n").map(x => x.trim()).filter(Boolean).slice(0, 3).join(" | ") }); }
}

import { execFileSync } from "node:child_process";
// PDF'in gerçek sayfa sayısı (uygulamadan bağımsız, pypdf ile)
export function pdfSayfaSayisi(ad) {
  return Number(execFileSync("python3", ["-I", "-c", "import sys;from pypdf import PdfReader;print(len(PdfReader(sys.argv[1]).pages))", path.join(belgeDizini, ad)]).toString().trim());
}
export async function sayfaNo(sayfa) { return Number(await sayfa.inputValue("#pageInput")); }
export async function sayfayaGit(sayfa, n) {
  await sayfa.fill("#pageInput", String(n)); await sayfa.press("#pageInput", "Enter"); await bekle(1800);
}
export async function kitaplığaDon(sayfa) { await araclariAc(sayfa); await sayfa.click("#btnLib"); await bekle(900); }
export async function raftanAc(sayfa, ad) {
  // Dokunmatikte kitaba dokunmak doğrudan açar; fare ile tek tık menü açar (menüden "Okumaya başla/devam")
  await sayfa.locator(`.vol[aria-label^="${ad},"]`).first().click(); await bekle(600);
  const menu = await sayfa.evaluate(() => !document.getElementById("ask").hidden);
  if (menu) await sayfa.locator("#ask button", { hasText: /okumaya|devam|başla|aç/i }).last().click();
  await sayfa.waitForFunction(() => !document.getElementById("reader").hidden); await bekle(1500);
}

// Okuma ekranında araç çubuğunu açar (sayfanın ortasına dokunur)
export async function araclariAc(sayfa) {
  const sinif = await sayfa.getAttribute("#app", "class");
  if (!/\bui\b/.test(sinif)) { const b = await sayfa.locator("#stage").boundingBox(); await sayfa.mouse.click(b.x + b.width / 2, b.y + b.height * 0.55); await bekle(600); }
}
export async function metinNormal(s) { return String(s).toLowerCase().replace(/[\s­]+/g, " ").trim(); }

// İki PNG'yi piksel piksel karşılaştırır (tarayıcının kendi canvas'ı ile); farklı piksellerin oranını döner.
export async function pikselFarki(tr, a, b) {
  const sayfa = await tr.newPage();
  try {
    return await sayfa.evaluate(async ([x, y]) => {
      const yukle = d => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = "data:image/png;base64," + d; });
      const [A, B] = await Promise.all([yukle(x), yukle(y)]);
      if (A.width !== B.width || A.height !== B.height) return { oran: 1, boyut: `${A.width}x${A.height} ≠ ${B.width}x${B.height}` };
      const al = i => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
      const da = al(A), db = al(B); let fark = 0;
      for (let k = 0; k < da.length; k += 4) if (Math.abs(da[k] - db[k]) + Math.abs(da[k + 1] - db[k + 1]) + Math.abs(da[k + 2] - db[k + 2]) > 48) fark++;
      return { oran: fark / (da.length / 4), boyut: `${A.width}x${A.height}` };
    }, [a.toString("base64"), b.toString("base64")]);
  } finally { await sayfa.close(); }
}

// Bir araç düğmesine basar. Kalem seçiliyken öteki araçlar gizlenir (uygulamanın tasarımı); önce seçili kalem bırakılır.
export async function aracSec(sayfa, secici) {
  if (await sayfa.isVisible("#panel")) { await sayfa.keyboard.press("Escape"); await bekle(300); if (await sayfa.isVisible("#panel")) { await tikla(sayfa, "#btnAa"); await bekle(300); } }   // açık Aa paneli tıklamayı engeller
  for (let k = 0; k < 3 && !(await sayfa.isVisible(secici)); k++) {
    const basili = sayfa.locator('#tools .tool[aria-pressed="true"]');
    if (await basili.count() && await basili.first().isVisible()) await basili.first().click(); else await araclariAc(sayfa);
    await bekle(400);
  }
  if (!(await sayfa.isVisible(secici))) throw new Error(`${secici} görünmüyor (app sınıfı: ${await sayfa.getAttribute("#app", "class")})`);
  // Playwright'ın "kaydırarak görünür kıl" adımı bazen takılır (uygulama değil, test aracı); o durumda düğmenin kendi tıklaması çağrılır
  await sayfa.click(secici, { timeout: 2500 }).catch(() => sayfa.evaluate(q => document.querySelector(q).click(), secici));
}
