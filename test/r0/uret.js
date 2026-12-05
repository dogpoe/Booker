// R0 sınama belgeleri: her biri MAKİNE TARAFINDAN ÜRETİLMİŞ "doğru cevap" (…dogru.json) ile gelir.
// Aileler: sutun (sütun/okuma sırası), rastgele (50 tohumlu belge), tablo (+ tuzaklar), siir (+ tuzaklar), dizin, dergi, bolum.
// Kullanım: node test/r0/uret.js   (çıktı: test/r0/cikti/, git'e girmez; aynı tohum = aynı belge)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { uretici } from "./rastgele.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const kok = path.dirname(fileURLToPath(import.meta.url));
const cikti = path.join(kok, "cikti");
fs.mkdirSync(cikti, { recursive: true });
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SAYFA = { A4: ["210mm", "297mm", "20mm 18mm"], A5: ["148mm", "210mm", "18mm 15mm"] };

/* ---------- HTML ---------- */
function html(d) {
  const [w, h, kenar] = SAYFA[d.sayfa || "A4"];
  const pt = d.punto || 10.5, belirgin = d.baslikBelirgin !== false;
  const bs = { 1: belirgin ? 1.7 : 1.0, 2: belirgin ? 1.35 : 1.0, 3: belirgin ? 1.15 : 1.0 };
  const govde = d.bloklar.map(b => {
    if (b.t === "h") return `<h${b.d + 1} class="h" style="font-size:${(pt * bs[b.d]).toFixed(1)}pt;${belirgin ? "" : "font-weight:600;"}${b.d === 1 && belirgin ? "text-align:center;" : ""}${b.yeniSayfa ? "break-before:page;" : ""}${b.sutunaYay ? "column-span:all;" : ""}">${esc(b.m)}</h${b.d + 1}>`;
    if (b.t === "p") return `<p>${esc(b.m)}</p>`;
    if (b.t === "alinti") return `<blockquote>${esc(b.m)}</blockquote>`;
    if (b.t === "liste") return `<ul>${b.maddeler.map(m => `<li>${esc(m)}</li>`).join("")}</ul>`;
    if (b.t === "kutu") return `<div class="kutu" style="${b.yan ? "float:right;width:42%;margin:0 0 3mm 4mm;" : ""}">${esc(b.m)}</div>`;
    if (b.t === "cikarma") return `<div class="cikarma" style="${b.yay ? "column-span:all;" : ""}">${esc(b.m)}</div>`;
    if (b.t === "siir") return `<div class="siir" style="${b.ortala ? "text-align:center;" : ""}${b.italik ? "font-style:italic;" : ""}">${b.satirlar.map(s => `<div class="dize" style="padding-left:${(s.girinti || 0) * 1.2}em">${s.ikili ? `<span>${esc(s.m)}</span><span style="display:inline-block;width:6em"></span><span>${esc(s.ikili)}</span>` : esc(s.m) || "&nbsp;"}</div>`).join("")}</div>`;
    if (b.t === "tablo") {
      const cap = b.baslik ? `<div class="cap">${esc(b.baslik)}</div>` : "";
      const t = `<table class="${b.cizgili ? "cizgili" : "cizgisiz"}"><tr>${b.sutunlar.map(c => `<th>${esc(c)}</th>`).join("")}</tr>${b.satirlar.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
      return `<div class="tablo">${b.konum === "alt" ? t + cap : cap + t}</div>`;
    }
    if (b.t === "grup") return `<section style="column-count:${b.sutun};column-gap:${b.aralik || 6}mm;${b.cizgi ? "border-top:1pt solid #000;padding-top:3mm;margin-top:4mm;" : ""}">${b.bloklar.map(x => html({ ...d, bloklar: [x], _ic: 1 })).join("")}</section>`;
    return "";
  }).join("\n");
  if (d._ic) return govde;
  return `<!doctype html><html lang="tr"><meta charset="utf-8"><style>
    @page { size:${w} ${h}; margin:${kenar} }
    body{font-family:"Liberation Serif","Times New Roman",serif;font-size:${pt}pt;line-height:1.38;color:#111;margin:0}
    .kok{${d.sutun > 1 ? `column-count:${d.sutun};column-gap:${d.aralik || 6}mm;column-fill:balance;` : ""}}
    p{margin:0;text-indent:1em;text-align:justify;hyphens:manual} h2,h3,h4{margin:.9em 0 .35em;break-after:avoid}
    blockquote{margin:.6em 1.2em;font-style:italic} ul{margin:.4em 0 .4em 1.2em;padding:0}
    .kutu{background:#efe6cf;border:1pt solid #777;padding:2.5mm;font:${(pt * .9).toFixed(1)}pt/1.3 "Liberation Sans",sans-serif;break-inside:avoid}
    .cikarma{margin:3mm 6mm;padding:3mm;border-top:2pt solid #900;border-bottom:2pt solid #900;font:italic ${(pt * 1.5).toFixed(1)}pt/1.25 "Liberation Serif",serif;text-align:center;break-inside:avoid}
    .siir{margin:.6em 0 1em 1.5em;break-inside:avoid-column} .dize{white-space:pre-wrap;line-height:1.55}
    .tablo{margin:.7em 0;break-inside:avoid;font-size:${(pt * .92).toFixed(1)}pt} .cap{font-weight:bold;margin:.2em 0;text-indent:0}
    table{border-collapse:collapse;width:100%} th,td{padding:2px 5px;text-align:right} th:first-child,td:first-child{text-align:left}
    table.cizgili th,table.cizgili td{border:.6pt solid #000} table.cizgili{border:1pt solid #000} table.cizgisiz th{border-bottom:.8pt solid #000}
  </style><body><div class="kok">${govde}</div></body></html>`;
}

/* ---------- Doğru cevap ---------- */
// bloklardan: okuma sırası, başlıklar, tablolar, şiir dizeleri
function dogru(d) {
  const sira = [], basliklar = [], tablolar = [], dizeler = [];
  const gez = (bl, grup) => { for (const b of bl) {
    if (b.t === "grup") { gez(b.bloklar, b); continue; }
    if (b.t === "h") { sira.push({ tip: "baslik", metin: b.m, duzey: b.d }); basliklar.push({ metin: b.m, duzey: b.d, yeniSayfa: !!b.yeniSayfa }); }
    else if (b.t === "p") sira.push({ tip: "paragraf", metin: b.m });
    else if (b.t === "alinti") sira.push({ tip: "alinti", metin: b.m });
    else if (b.t === "liste") sira.push({ tip: "liste", metin: b.maddeler.join(" ") });
    else if (b.t === "kutu" || b.t === "cikarma") sira.push({ tip: b.t, metin: b.m, serbest: true });
    else if (b.t === "siir") { let kita = 0; for (const s of b.satirlar) { if (!s.m.trim() && !s.ikili) { kita++; continue; } dizeler.push({ metin: s.ikili ? s.m + " " + s.ikili : s.m.trim(), girinti: s.girinti || 0, kita }); }
      sira.push({ tip: "siir", metin: b.satirlar.map(s => s.ikili ? s.m + " " + s.ikili : s.m).filter(x => x.trim()).join(" ") }); }
    else if (b.t === "tablo") tablolar.push({ baslik: b.baslik || null, konum: b.baslik ? (b.konum || "ust") : "yok", cizgili: !!b.cizgili, anahtarlar: b.satirlar.flatMap(r => r.slice(1)).filter(x => /^\d{4,}$/.test(x)), ilkAnahtar: b.satirlar[0][1], sayfa: null });
  } };
  gez(d.bloklar);
  return { ad: d.ad, aile: d.aile, tur: d.tur || "duzyazi", sayfaBoyutu: d.sayfa || "A4", sutun: d.sutun || 1, okumaSirasi: sira, basliklar, tablolar, dizeler,
    belirgin: d.baslikBelirgin !== false, dizin: d.dizin || null, bolumler: basliklar.filter(b => b.duzey === 1) };
}

/* ---------- Belge tanımları ---------- */
const belgeler = [];
const ekle = d => belgeler.push(d);

function govdeBloklari(u, n, { baslik = true } = {}) {
  const b = [];
  for (let i = 0; i < n; i++) { if (baslik && i % 4 === 0) b.push({ t: "h", d: 2, m: u.kisa(2, 4) }); b.push({ t: "p", m: u.paragraf() }); }
  return b;
}

// --- Sütun ailesi
{ const u = uretici(11); ekle({ ad: "s1-tek-sutun", aile: "sutun", sayfa: "A4", sutun: 1, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...govdeBloklari(u, 14)] }); }
for (const [i, ar] of [[1, 5], [2, 6], [3, 8]]) { const u = uretici(20 + i); ekle({ ad: `s2-iki-sutun-dar-${i}`, aile: "sutun", sayfa: "A5", sutun: 2, aralik: ar, punto: 10.5, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...govdeBloklari(u, 14)] }); }
{ const u = uretici(31); ekle({ ad: "s3-iki-sutun-a4", aile: "sutun", sayfa: "A4", sutun: 2, aralik: 8, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...govdeBloklari(u, 22)] }); }
{ const u = uretici(41); ekle({ ad: "s4-uc-sutun", aile: "sutun", sayfa: "A4", sutun: 3, aralik: 5, punto: 9.5, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...govdeBloklari(u, 30)] }); }
{ const u = uretici(51); ekle({ ad: "s5-baslik-yayilan-iki-sutun", aile: "sutun", sayfa: "A4", sutun: 2, aralik: 7, bloklar: [{ t: "h", d: 1, m: u.kisa(4, 6), sutunaYay: true }, { t: "p", m: u.paragraf(4, 6) }, ...govdeBloklari(u, 18)] }); }
{ const u = uretici(61); const g = govdeBloklari(u, 16); g.splice(4, 0, { t: "kutu", m: u.paragraf(2, 3), yan: true }); ekle({ ad: "s6-iki-sutun-kenar-kutu", aile: "sutun", sayfa: "A4", sutun: 2, aralik: 7, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...g] }); }
{ const u = uretici(71); const g = govdeBloklari(u, 16); g.splice(6, 0, { t: "cikarma", m: u.cumle(), yay: true }); ekle({ ad: "s7-iki-sutun-cikarma-soz", aile: "sutun", sayfa: "A4", sutun: 2, aralik: 7, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...g] }); }

// --- Rastgele aile (50 belge)
for (let i = 1; i <= 50; i++) {
  const u = uretici(1000 + i), sut = 1 + Math.floor(u.r() * 3), sayfa = u.r() < .5 ? "A5" : "A4", punto = +(9 + u.r() * 3).toFixed(1);
  // dar sayfa + 3 sütun fazla zor olur: A5'te en çok 2 sütun
  const sutun = sayfa === "A5" ? Math.min(sut, 2) : sut, aralik = +(4 + u.r() * 6).toFixed(1);
  const g = govdeBloklari(u, 10 + Math.floor(u.r() * 10));
  if (sutun > 1 && u.r() < .4) g.splice(3 + Math.floor(u.r() * 4), 0, { t: "kutu", m: u.paragraf(2, 3) });
  ekle({ ad: `r-rastgele-${String(i).padStart(2, "0")}`, aile: "rastgele", sayfa, sutun, aralik, punto, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, ...g] });
}

// --- Tablo ailesi
function tablo(u, { baslik, konum, cizgili, kolon = 4, satir = 5, ad = "Köy" } = {}) {
  const sutunlar = [ad, ...Array.from({ length: kolon - 1 }, () => u.kisa(1, 1))];
  const satirlar = Array.from({ length: satir }, () => [u.kisa(1, 1), ...Array.from({ length: kolon - 1 }, () => u.benzersizSayi())]);
  return { t: "tablo", baslik, konum, cizgili, sutunlar, satirlar };
}
const tabloBelge = (ad, tur, uf) => { const u = uretici(300 + belgeler.length); ekle({ ad, aile: "tablo", tur, sayfa: "A4", sutun: 1, ...uf(u) }); };
tabloBelge("t1-cizgili-sayisal", "tablo", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, { t: "p", m: u.paragraf() }, tablo(u, { baslik: "Tablo 1. " + u.kisa(3, 5), konum: "ust", cizgili: true }), { t: "p", m: u.paragraf() }, ...govdeBloklari(u, 4)] }));
tabloBelge("t2-cizgisiz-hizali", "tablo", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, { t: "p", m: u.paragraf() }, tablo(u, { baslik: "Tablo 1. " + u.kisa(3, 5), konum: "ust", cizgili: false, kolon: 5 }), { t: "p", m: u.paragraf() }] }));
tabloBelge("t3-genis-yedi-sutun", "tablo", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, tablo(u, { baslik: "Tablo 1. " + u.kisa(3, 5), konum: "ust", cizgili: true, kolon: 7, satir: 8 }), { t: "p", m: u.paragraf() }] }));
tabloBelge("t4-baslik-ustte", "tablo", u => ({ bloklar: [{ t: "p", m: u.paragraf() }, tablo(u, { baslik: "Tablo 3. " + u.kisa(3, 5), konum: "ust", cizgili: true }), { t: "p", m: u.paragraf() }] }));
tabloBelge("t5-baslik-altta", "tablo", u => ({ bloklar: [{ t: "p", m: u.paragraf() }, tablo(u, { baslik: "Table 2. " + u.kisa(3, 5), konum: "alt", cizgili: false }), { t: "p", m: u.paragraf() }] }));
tabloBelge("t6-baslik-yok", "tablo", u => ({ bloklar: [{ t: "p", m: u.paragraf() }, tablo(u, { cizgili: true }), { t: "p", m: u.paragraf() }] }));
tabloBelge("t7-iki-sutunda-dar-tablo", "tablo", u => ({ sutun: 2, sayfa: "A5", aralik: 6, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5), sutunaYay: true }, ...govdeBloklari(u, 5), tablo(u, { baslik: "Tablo 1. " + u.kisa(2, 4), konum: "ust", cizgili: true, kolon: 3, satir: 4 }), ...govdeBloklari(u, 6)] }));
tabloBelge("t8-birden-cok-tablo", "tablo", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5) }, { t: "p", m: u.paragraf() }, tablo(u, { baslik: "Tablo 1. " + u.kisa(3, 4), konum: "ust", cizgili: true }), { t: "p", m: u.paragraf(5, 8) }, tablo(u, { baslik: "Tablo 2. " + u.kisa(3, 4), konum: "ust", cizgili: false, kolon: 5 }), { t: "p", m: u.paragraf() }, tablo(u, { cizgili: true, kolon: 3 }), { t: "p", m: u.paragraf() }] }));
// tuzaklar: tablo OLMAYAN ama tablo gibi görünebilen sayfalar (doğrusu: tablo bulunmamalı)
tabloBelge("tz1-diyalog-senaryo", "duzyazi", u => ({ bloklar: [{ t: "h", d: 1, m: "Perde Bir" }, ...Array.from({ length: 14 }, () => ({ t: "p", m: u.kisa(1, 1).toUpperCase() + ": " + u.paragraf(1, 2) }))] }));
tabloBelge("tz2-uc-sutunlu-duzyazi", "duzyazi", u => ({ sutun: 3, punto: 9, aralik: 4, bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5), sutunaYay: true }, ...govdeBloklari(u, 26)] }));
tabloBelge("tz3-madde-listesi", "duzyazi", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(2, 4) }, { t: "liste", maddeler: Array.from({ length: 12 }, () => u.cumle()) }, { t: "p", m: u.paragraf() }] }));
tabloBelge("tz4-dar-iki-sutun-yogun", "duzyazi", u => ({ sutun: 2, sayfa: "A5", aralik: 4, punto: 9.5, bloklar: [...govdeBloklari(u, 22)] }));

// --- Şiir ailesi (şiir + tuzak)
const dizeler = (u, n, op = {}) => Array.from({ length: n }, (_, i) => ({ m: u.kisa(2, 6), girinti: op.girinti ? (i % 2 ? op.girinti : 0) : 0 }));
const kitali = (u, kita, per, op) => { const s = []; for (let k = 0; k < kita; k++) { if (k) s.push({ m: "" }); s.push(...dizeler(u, per, op)); } return s; };
const siirBelge = (ad, tur, uf, extra = {}) => { const u = uretici(500 + belgeler.length); ekle({ ad, aile: "siir", tur, sayfa: "A5", sutun: 1, punto: 12, ...uf(u), ...extra }); };
siirBelge("p1-ortali-kitali", "siir", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(1, 2) }, { t: "siir", ortala: true, satirlar: kitali(u, 3, 4) }] }));
siirBelge("p2-girintili", "siir", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(1, 2) }, { t: "siir", satirlar: kitali(u, 3, 4, { girinti: 4 }) }] }));
siirBelge("p3-uzun-dizeli", "siir", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(1, 2) }, { t: "siir", satirlar: [...Array.from({ length: 4 }, () => ({ m: u.paragraf(1, 1) + " " + u.cumle() })), { m: "" }, ...dizeler(u, 4)] }] }));
siirBelge("p4-numarali", "siir", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(1, 2) }, { t: "siir", satirlar: kitali(u, 2, 5).map((s, i) => s.m ? { ...s, m: (i + 1) + "  " + s.m } : s) }] }));
siirBelge("p5-italik", "siir", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(1, 2) }, { t: "siir", italik: true, satirlar: kitali(u, 3, 3) }] }));
siirBelge("p6-siir-kitabi-10-siir", "siir", u => ({ bloklar: Array.from({ length: 10 }, (_, i) => [{ t: "h", d: 1, m: u.kisa(1, 3), yeniSayfa: true }, { t: "siir", satirlar: kitali(u, 2 + (i % 2), 4, { girinti: i % 3 === 0 ? 3 : 0 }) }]).flat() }));
siirBelge("p7-beyit-iki-yarim", "siir", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(1, 2) }, { t: "siir", satirlar: Array.from({ length: 8 }, () => ({ m: u.kisa(3, 4), ikili: u.kisa(3, 4) })) }] }));
// tuzaklar: kısa satırlı ama ŞİİR OLMAYAN metin (doğrusu: düzyazı gibi akmalı ya da orijinal kalmalı)
siirBelge("pz1-mektup", "duzyazi", u => ({ bloklar: [{ t: "p", m: u.kisa(1, 2) + "," }, ...Array.from({ length: 6 }, () => ({ t: "p", m: u.paragraf(2, 4) })), { t: "p", m: "Saygılarımla," }] }));
siirBelge("pz2-adres-ve-kunye", "duzyazi", u => ({ bloklar: [{ t: "liste", maddeler: Array.from({ length: 10 }, () => u.kisa(2, 3)) }, ...govdeBloklari(u, 6)] }));

// --- Dizin ailesi (yer imi, içindekiler, hiyerarşi)
function tezBloklari(u, { belirgin = true, numarali = true, noktali = false } = {}) {
  const b = [], bol = [];
  for (let i = 1; i <= 3; i++) {
    const m1 = (numarali ? `${i}. ` : "") + u.kisa(2, 3); b.push({ t: "h", d: 1, m: m1, yeniSayfa: true }); bol.push({ metin: m1, duzey: 1 });
    for (let j = 1; j <= 2; j++) { const m2 = (numarali ? `${i}.${j}. ` : "") + u.kisa(2, 4); b.push({ t: "h", d: 2, m: m2 }); bol.push({ metin: m2, duzey: 2 }); b.push({ t: "p", m: u.paragraf(5, 8) }); b.push({ t: "p", m: u.paragraf() });
      if (j === 2) { const m3 = (numarali ? `${i}.${j}.1. ` : "") + u.kisa(2, 4); b.push({ t: "h", d: 3, m: m3 }); bol.push({ metin: m3, duzey: 3 }); b.push({ t: "p", m: u.paragraf(5, 8) }); } }
  }
  return { bloklar: b, bol };
}
const dizinBelge = (ad, secenek, ek = {}) => { const u = uretici(700 + belgeler.length), t = tezBloklari(u, secenek);
  const onsoz = secenek.icindekiler ? [{ t: "h", d: 1, m: "İÇİNDEKİLER", yeniSayfa: true }, { t: "liste", maddeler: t.bol.map(x => x.metin + " ........ {SAYFA:" + x.metin + "}") }] : [];
  ekle({ ad, aile: "dizin", sayfa: "A4", sutun: 1, punto: 11, baslikBelirgin: secenek.belirgin !== false, bloklar: [...onsoz, ...t.bloklar], dizin: { bolumler: t.bol, yerimi: !!secenek.yerimi, icindekiler: !!secenek.icindekiler, romaOnsayfa: !!secenek.roma }, ...ek }); };
dizinBelge("d1-yerimli-belirgin-hiyerarsi", { belirgin: true, numarali: true, yerimi: true });
dizinBelge("d2-noktali-icindekiler-yerimsiz", { belirgin: true, numarali: true, icindekiler: true });
dizinBelge("d3-duz-basliklar-hiyerarsi-yok", { belirgin: false, numarali: false });
dizinBelge("d4-numarali-ama-ayni-boyut", { belirgin: false, numarali: true });
dizinBelge("d5-hicbiri-yok-roman", { belirgin: true, numarali: false });
{ const u = uretici(799); ekle({ ad: "d6-kanit-yok-liste-gosterme", aile: "dizin", sayfa: "A4", sutun: 1, bloklar: govdeBloklari(u, 14, { baslik: false }), dizin: { bolumler: [], yerimi: false, icindekiler: false } }); }

// --- Dergi ailesi
const dergiBelge = (ad, uf) => { const u = uretici(900 + belgeler.length); ekle({ ad, aile: "dergi", tur: "dergi", sayfa: "A4", sutun: 3, aralik: 5, punto: 9.5, ...uf(u) }); };
dergiBelge("g1-uc-sutun-kutu-cikarma", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5), sutunaYay: true }, { t: "p", m: u.paragraf(3, 5) }, { t: "cikarma", m: u.cumle(), yay: true }, ...govdeBloklari(u, 12), { t: "kutu", m: u.paragraf(2, 3), yan: true }, ...govdeBloklari(u, 8)] }));
dergiBelge("g2-iki-makale-bir-sayfada", u => ({ sutun: 1, bloklar: [{ t: "grup", sutun: 2, aralik: 6, bloklar: [{ t: "h", d: 2, m: u.kisa(3, 5) }, ...govdeBloklari(u, 6, { baslik: false })] }, { t: "grup", sutun: 3, aralik: 5, cizgi: true, bloklar: [{ t: "h", d: 2, m: u.kisa(3, 5) }, ...govdeBloklari(u, 8, { baslik: false })] }] }));
dergiBelge("g3-yan-kutular-ve-baslik-sarma", u => ({ bloklar: [{ t: "h", d: 1, m: u.kisa(3, 5), sutunaYay: true }, { t: "kutu", m: u.paragraf(2, 3), yan: true }, ...govdeBloklari(u, 10), { t: "kutu", m: u.paragraf(2, 3), yan: true }, ...govdeBloklari(u, 8)] }));

// --- Bölüm ailesi (yeni bölüm yeni sayfadan mı başlıyor, düz yazı yaslı mı)
const bolumBelge = (ad, yeni, tohum) => { const u = uretici(tohum), b = []; for (let i = 1; i <= 5; i++) { b.push({ t: "h", d: 1, m: `${i}. Bölüm: ${u.kisa(2, 3)}`, yeniSayfa: yeni }); for (let k = 0; k < 6; k++) b.push({ t: "p", m: u.paragraf(4, 7) }); } ekle({ ad, aile: "bolum", sayfa: "A5", sutun: 1, punto: 11.5, bloklar: b }); };
bolumBelge("b1-bolumler-yeni-sayfada", true, 1101);
bolumBelge("b2-bolumler-akiyor", false, 1102);

/* ---------- Üret ---------- */
async function pdf(tr, d) {
  const s = await tr.newPage(); await s.setContent(html(d)); await s.evaluate(() => document.fonts.ready);
  await s.pdf({ path: path.join(cikti, d.ad + ".pdf"), preferCSSPageSize: true, printBackground: true }); await s.close();
}
const tr = await chromium.launch();
try { for (const d of belgeler) { await pdf(tr, d); fs.writeFileSync(path.join(cikti, d.ad + ".dogru.json"), JSON.stringify(dogru(d), null, 1)); } } finally { await tr.close(); }

/* ---------- Sayfa numaralarını (başlık/tablo/dizin hedefi) PDF'ten bul; yer imi ve içindekiler ekle ---------- */
for (const d of belgeler) {
  const yol = path.join(cikti, d.ad + ".pdf"), dj = path.join(cikti, d.ad + ".dogru.json"), T = JSON.parse(fs.readFileSync(dj, "utf8"));
  const sorgular = [...T.basliklar.map(b => b.metin), ...T.tablolar.map(t => t.baslik || ""), ...T.tablolar.map(t => t.ilkAnahtar || "")];
  const bul = JSON.parse(execFileSync("python3", ["-I", path.join(kok, "sayfa-bul.py"), yol, JSON.stringify(sorgular)]).toString());
  T.basliklar.forEach((b, i) => b.sayfa = bul[i]); T.tablolar.forEach((t, i) => { t.sayfa = bul[T.basliklar.length + T.tablolar.length + i] || bul[T.basliklar.length + i]; });
  T.bolumler = T.basliklar.filter(b => b.duzey === 1);
  if (d.dizin && d.dizin.yerimi) {
    const ogeler = d.dizin.bolumler.map(b => ({ ad: b.metin, duzey: b.duzey, sayfa: (T.basliklar.find(x => x.metin === b.metin) || {}).sayfa }));
    execFileSync("python3", ["-I", path.join(kok, "yerimi-ekle.py"), yol, JSON.stringify(ogeler)]); T.dizin = { ...T.dizin, yerimiOgeleri: ogeler };
  } else if (d.dizin && d.dizin.bolumler.length) T.dizin = { ...T.dizin, yerimiOgeleri: d.dizin.bolumler.map(b => ({ ad: b.metin, duzey: b.duzey, sayfa: (T.basliklar.find(x => x.metin === b.metin) || {}).sayfa })) };
  fs.writeFileSync(dj, JSON.stringify(T, null, 1));
}
// içindekiler: yer tutucuları gerçek sayfalarla doldurup yeniden üret (basılı numara = PDF sayfası − 1: ön sayfa kayması)
{ const tr2 = await chromium.launch();
  try { for (const d of belgeler.filter(x => x.dizin && x.dizin.icindekiler)) {
    const T = JSON.parse(fs.readFileSync(path.join(cikti, d.ad + ".dogru.json"), "utf8"));
    for (const b of d.bloklar) if (b.t === "liste") b.maddeler = b.maddeler.map(m => m.replace(/\{SAYFA:(.*)\}$/, (_, ad) => String(((T.basliklar.find(x => x.metin === ad) || {}).sayfa || 1) - 1)));
    await pdf(tr2, d);
    const sorg = T.basliklar.map(b => b.metin), bul = JSON.parse(execFileSync("python3", ["-I", path.join(kok, "sayfa-bul.py"), path.join(cikti, d.ad + ".pdf"), JSON.stringify(sorg)]).toString());
    T.basliklar.forEach((b, i) => b.sayfa = bul[i]); T.bolumler = T.basliklar.filter(b => b.duzey === 1);
    T.dizin.yerimiOgeleri = d.dizin.bolumler.map(b => ({ ad: b.metin, duzey: b.duzey, sayfa: (T.basliklar.find(x => x.metin === b.metin) || {}).sayfa }));
    for (const o of T.okumaSirasi) if (o.tip === "liste") for (const b of d.bloklar) if (b.t === "liste") o.metin = b.maddeler.join(" ");   // doğru cevap: yer tutucular gerçek numaralarla
    T.dizin.icindekilerBasiliSayfa = Object.fromEntries(T.basliklar.map(b => [b.metin, (b.sayfa || 1) - 1]));
    fs.writeFileSync(path.join(cikti, d.ad + ".dogru.json"), JSON.stringify(T, null, 1)); } } finally { await tr2.close(); } }
console.log(`${belgeler.length} belge üretildi: ` + Object.entries(belgeler.reduce((a, d) => (a[d.aile] = (a[d.aile] || 0) + 1, a), {})).map(([k, v]) => `${k}=${v}`).join(", "));
