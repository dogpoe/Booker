// R0: MEVCUT okuma motorunun başarısızlık karnesi. Uygulamayı DEĞİŞTİRMEZ; yalnız ölçer.
// Kullanım: node test/r0/karne-r0.js [--aile sutun] [--hizli] [--cikti yol]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, sunucuBaslat, yeniOturum, bekle, yuzSec, boyutSec, sayfaNo } from "../yardimci/ortam.js";
import { duzyaziOlc, duzyaziDogruMu, tabloOlc, siirOlc, baslikOlc, icindekilerOlc, norm, akan } from "./olcut.js";

const kok = path.dirname(fileURLToPath(import.meta.url)), cikti = path.join(kok, "cikti");
const arg = process.argv.slice(2), al = a => { const i = arg.indexOf(a); return i >= 0 ? arg[i + 1] : null; };
const aileSuz = al("--aile"), hizli = arg.includes("--hizli");
const hedefDizin = path.resolve(al("--cikti") || path.join(kok, "..", "temel-cizgi", "r0"));
fs.mkdirSync(hedefDizin, { recursive: true });

const adlar = fs.readdirSync(cikti).filter(f => f.endsWith(".dogru.json")).map(f => f.replace(".dogru.json", "")).sort()
  .filter(ad => !aileSuz || JSON.parse(fs.readFileSync(path.join(cikti, ad + ".dogru.json"), "utf8")).aile === aileSuz);

/* ---- 1) Çıkarma karnesi ---- */
async function cikar(tr, url, ad) {
  const { sayfa, ctx } = await yeniOturum(tr, url);
  try {
    const t0 = Date.now();
    await sayfa.setInputFiles("#file", path.join(cikti, ad + ".pdf"));
    await sayfa.waitForFunction(() => { const r = document.getElementById("reader"), n = document.getElementById("pageTotal"); return r && !r.hidden && n && /\d/.test(n.textContent); }, null, { timeout: 30000 });
    await bekle(500); await yuzSec(sayfa, "literata");
    const oku = () => sayfa.evaluate(() => new Promise(res => { const r = indexedDB.open("sayfa-sayfa"); r.onsuccess = () => { const g = r.result.transaction("books").objectStore("books").getAll(); g.onsuccess = () => { const b = g.result.find(x => x.text && x.text.length); res(b ? b.text : null); }; g.onerror = () => res(null); }; r.onerror = () => res(null); }));
    let paras = null; const t1 = Date.now();
    while (Date.now() - t1 < 60000 && !(paras = await oku())) await bekle(500);
    return { paras, sure: (Date.now() - t0) / 1000 };
  } finally { await ctx.close(); }
}

async function calistir(tr, url) {
  const sonuc = [], kuyruk = [...adlar];
  const isci = async () => { for (let ad; (ad = kuyruk.shift());) {
    const T = JSON.parse(fs.readFileSync(path.join(cikti, ad + ".dogru.json"), "utf8")); const k = { ad, aile: T.aile, tur: T.tur };
    try { const { paras, sure } = await cikar(tr, url, ad); k.sureSn = +sure.toFixed(1);
      if (!paras) { k.hata = "metin çıkarılamadı"; sonuc.push(k); continue; }
      k.paragraf = paras.length;
      if (T.aile === "siir") { k.siir = siirOlc(T, paras); k.duzyazi = T.tur === "duzyazi" ? duzyaziOlc(T, paras) : null; }
      else { k.duzyazi = duzyaziOlc(T, paras); if (T.tablolar.length || T.aile === "tablo") k.tablo = tabloOlc(T, paras); }
      k.baslik = baslikOlc(T, paras); if (T.dizin) k.icindekiler = icindekilerOlc(T, paras);
      k.imgToplam = paras.filter(p => p.c === "img").length;
      if (k.duzyazi && T.tur !== "siir") k.dogru = duzyaziDogruMu(T, k.duzyazi) && (!k.tablo || (k.tablo.tabloBulunan === k.tablo.tabloToplam && k.tablo.yanlisResim === 0));
      if (k.siir && T.tur === "siir") k.dogru = k.siir.dizeOran >= 0.95 && k.siir.kitaKarisan === 0;
    } catch (e) { k.hata = String(e.message).split("\n")[0]; }
    sonuc.push(k); process.stdout.write(`  ${ad}: ${k.hata ? "HATA " + k.hata : k.dogru === undefined ? "ölçüldü" : k.dogru ? "doğru" : "EMİN YANLIŞ"}\n`); } };
  await Promise.all([isci(), isci(), isci()]);
  return sonuc.sort((a, b) => a.ad.localeCompare(b.ad));
}

/* ---- 2) Görüntülenen sayfa karnesi: yeni bölüm yeni sayfada mı, yaslı mı, şiir yaslı mı ---- */
async function sayfaTopla(sayfa) {
  await sayfa.fill("#pageInput", "1"); await sayfa.press("#pageInput", "Enter"); await bekle(1600);
  const sayfalar = []; let onceki = -1;
  for (let k = 0; k < 60; k++) {
    const ps = await sayfa.evaluate(() => { const st = document.getElementById("stage").getBoundingClientRect();
      return [...document.querySelectorAll(".tcols p[data-i]")].filter(p => { const r = p.getBoundingClientRect(); return r.width > 0 && r.right > st.left + 2 && r.left < st.right - 2 && r.bottom > st.top && r.top < st.bottom; })
        .map(p => ({ i: +p.dataset.i, c: p.className.trim(), al: getComputedStyle(p).textAlign, n: p.textContent.length })); });
    sayfalar.push(ps);
    const no = await sayfaNo(sayfa); onceki = no;
    await sayfa.keyboard.press("ArrowRight"); let degisti = false;
    for (let w = 0; w < 12 && !degisti; w++) { await bekle(250); degisti = (await sayfaNo(sayfa)) !== no; }
    if (!degisti) break;
  }
  return sayfalar;
}

async function goruntu(tr, url) {
  const out = [];
  const belgeler = [["b1-bolumler-yeni-sayfada", true], ["b2-bolumler-akiyor", false], ["p1-ortali-kitali", false], ["p2-girintili", false], ["s3-iki-sutun-a4", false]];
  for (const [ad, yeniSayfaBekle] of belgeler) {
    const T = JSON.parse(fs.readFileSync(path.join(cikti, ad + ".dogru.json"), "utf8"));
    for (const telefon of [true, false]) for (const boyut of (hizli ? [1, 3] : [0, 1, 2, 3])) {
      const { sayfa, ctx } = await yeniOturum(tr, url, { telefon });
      try {
        await sayfa.setInputFiles("#file", path.join(cikti, ad + ".pdf"));
        await sayfa.waitForFunction(() => { const r = document.getElementById("reader"), n = document.getElementById("pageTotal"); return r && !r.hidden && n && /\d/.test(n.textContent); });
        await bekle(500); await yuzSec(sayfa, "literata"); await boyutSec(sayfa, boyut); await bekle(2500);
        const paras = await (async () => { for (let i = 0; i < 60; i++) { const p = await sayfa.evaluate(() => new Promise(res => { const r = indexedDB.open("sayfa-sayfa"); r.onsuccess = () => { const g = r.result.transaction("books").objectStore("books").getAll(); g.onsuccess = () => res((g.result.find(x => x.text && x.text.length) || {}).text || null); }; })); if (p) return p; await bekle(500); } return null; })();
        const sayfalar = await sayfaTopla(sayfa);
        const goz = new Map(); sayfalar.forEach((l, si) => l.forEach(p => { if (!goz.has(p.i)) goz.set(p.i, { ...p, sayfa: si }); }));
        const k = { ad, cihaz: telefon ? "telefon" : "masaüstü", boyut, metinSayfasi: sayfalar.length };
        // yeni bölüm yeni sayfada: her bölüm başlığı, kendi sayfasında görünen İLK paragraf mı
        const bolumler = T.bolumler.map(b => paras.findIndex(p => p.c === "h" && norm(p.t) === norm(b.metin))).filter(i => i >= 0);
        k.bolumToplam = bolumler.length;
        k.bolumSayfaBasinda = bolumler.filter(i => { const g = goz.get(i); if (!g) return false; const sl = sayfalar[g.sayfa]; return sl.length && sl[0].i === i; }).length;
        const uzun = [...goz.values()].filter(g => !g.c.includes("h") && !g.c.includes("fn") && g.n > 120);
        k.uzunParagraf = uzun.length; k.yasli = uzun.filter(g => g.al === "justify").length;
        if (T.aile === "siir") { const dz = [...goz.values()].filter(g => !g.c.includes("h")); k.siirParagraf = dz.length; k.siirYasli = dz.filter(g => g.al === "justify").length; }
        out.push(k); process.stdout.write(`  ${ad} ${k.cihaz} boyut${boyut}: bölüm sayfa başında ${k.bolumSayfaBasinda}/${k.bolumToplam}, yaslı ${k.yasli}/${k.uzunParagraf}\n`);
      } catch (e) { out.push({ ad, cihaz: telefon ? "telefon" : "masaüstü", boyut, hata: String(e.message).split("\n")[0] }); }
      finally { await ctx.close(); }
    }
  }
  return out;
}

const sv = await sunucuBaslat(), tr = await chromium.launch();
const t0 = Date.now();
console.log("== Çıkarma karnesi (" + adlar.length + " belge)");
const cikarma = await calistir(tr, sv.url);
console.log("== Görüntülenen sayfa karnesi");
const gorunum = aileSuz ? [] : await goruntu(tr, sv.url);
await tr.close(); await sv.kapat();
fs.writeFileSync(path.join(hedefDizin, "r0-karne.json"), JSON.stringify({ tarih: new Date().toISOString(), sureDk: +((Date.now() - t0) / 60000).toFixed(1), cikarma, gorunum }, null, 1));
console.log("Yazıldı: " + path.join(hedefDizin, "r0-karne.json"));
