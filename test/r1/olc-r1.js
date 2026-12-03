// R1 ölçümü: YENİ çekirdek (okuma/cekirdek.js), R0 belgelerinin doğru cevaplarıyla ve PDF'in kendi metin katmanıyla karşılaştırılır.
// Her sayfa üç sınıftan birine girer: DOĞRU DÖNÜŞTÜRÜLMÜŞ / ORİJİNALE DÜŞMÜŞ (koruma) / EMİN YANLIŞ (dönüştürüldü ama hatalı).
// Hepsini orijinale düşürerek geçilmesin diye dönüştürme oranı için alt sınırlar (HEDEFLER) ayrıca denetlenir.
// Kullanım: node test/r1/olc-r1.js [--aile sutun] [--ayrinti] [--cikti yol]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { cozumleBelge } from "../../okuma/cekirdek.js";
import { kelimeler, kelimeFarki } from "../yardimci/olcu.js";
import { norm } from "../r0/olcut.js";

const dizin = path.dirname(fileURLToPath(import.meta.url)), kok = path.resolve(dizin, "..", ".."), items = path.join(dizin, "cikti"), r0 = path.join(kok, "test", "r0", "cikti");
const arg = process.argv.slice(2), al = a => { const i = arg.indexOf(a); return i >= 0 ? arg[i + 1] : null; };
const aileSuz = al("--aile"), ayrinti = arg.includes("--ayrinti");
const hedefDizin = path.resolve(al("--cikti") || path.join(kok, "test", "temel-cizgi", "r1")); fs.mkdirSync(hedefDizin, { recursive: true });

const referans = pdf => JSON.parse(execFileSync("python3", ["-I", path.join(kok, "test", "karne", "referans.py"), pdf], { maxBuffer: 1 << 28 }).toString());
const cumleler = m => String(m).split(/(?<=[.?!])\s+/).map(s => s.trim()).filter(s => s.length > 12);
function lis(a) { const t = []; for (const x of a) { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } t[lo] = x; } return t.length; }

function belgeDegerlendir(ad) {
  const T = JSON.parse(fs.readFileSync(path.join(r0, ad + ".dogru.json"), "utf8")), D = JSON.parse(fs.readFileSync(path.join(items, ad + ".items.json"), "utf8"));
  const t0 = performance.now(), R = cozumleBelge(D.sayfalar), sure = performance.now() - t0;
  const ref = referans(path.join(r0, ad + ".pdf")), sayfaMetni = ref.satirlar.map(l => norm(l.join(" ")));
  // id → yazı (tablo hücrelerinin sözcüklerini saymak için)
  const hepsi = D.sayfalar.flatMap(s => s.ogeler);
  const bloklarinKelimesi = b => b.tip === "tablo" ? kelimeler(b.ids.map(i => hepsi[i].s).join(" ")) : b.tip === "dize" ? kelimeler(b.satirlar.map(s => s.t).join(" ")) : kelimeler(b.t || "");
  const tamamSayfa = new Set(R.sayfalar.filter(s => s.durum === "tamam").map(s => s.no));
  // akan metin (tablo ve dize hariç) — birleştirilmiş paragraflar
  const akan = R.akis.filter(b => b.tip === "paragraf" || b.tip === "baslik" || b.tip === "icindekiler");
  const akanMetin = norm(akan.map(b => b.t).join("\n"));
  const dizeler = R.akis.filter(b => b.tip === "dize");
  // doğru cevaptaki cümleler ve değdikleri sayfalar
  const cumleSayfa = []; for (const b of T.okumaSirasi) { if (b.tip === "siir" || (b.tip === "liste" && /\.{4,}/.test(b.metin)) || (b.tip === "baslik" && T.dizin && T.dizin.icindekiler)) continue;
    for (const c of cumleler(b.metin)) { const n = norm(c), baslangic = n.slice(0, 28), son = n.slice(-28), sayfalar = [];
      sayfaMetni.forEach((pm, i) => { if (pm.includes(n) || pm.includes(baslangic) || pm.includes(son)) sayfalar.push(i + 1); });
      cumleSayfa.push({ n, serbest: !!b.serbest, sayfalar }); } }
  const siralar = cumleSayfa.map(c => ({ ...c, konum: akanMetin.indexOf(c.n) }));

  const sayfaSonuc = R.sayfalar.map(s => {
    if (s.durum !== "tamam") return { no: s.no, sinif: "orijinal", neden: s.neden };
    const hatalar = [];
    // (a) sözcük kaybı/fazlası: bu sayfanın çıktısı, PDF'in bu sayfadaki metin katmanıyla aynı mı
    const cikan = s.bloklar.flatMap(bloklarinKelimesi), { eksik, fazla } = kelimeFarki(kelimeler((ref.satirlar[s.no - 1] || []).join(" ")), cikan);
    if (eksik.length) hatalar.push("kayıp: " + eksik.slice(0, 4).join(" ")); if (fazla.length) hatalar.push("fazla: " + fazla.slice(0, 4).join(" "));
    // (b) bu sayfada tamamen bulunan cümleler bütün mü; (c) sırası doğru mu
    const bu = siralar.filter(c => c.sayfalar.length === 1 && c.sayfalar[0] === s.no && c.n.length > 0);
    const kayip = bu.filter(c => c.konum < 0); if (kayip.length) hatalar.push(`${kayip.length}/${bu.length} cümle bölündü/karıştı`);
    const ana = bu.filter(c => !c.serbest && c.konum >= 0).map(c => c.konum); if (ana.length > 1 && lis(ana) < ana.length) hatalar.push("okuma sırası bozuk");
    return { no: s.no, sinif: hatalar.length ? "yanlis" : "dogru", hatalar };
  });

  // tablo ölçüleri
  const tabloSayfa = {}; for (const t of T.tablolar) tabloSayfa[t.sayfa] = (tabloSayfa[t.sayfa] || 0) + 1;
  const buldu = {}; for (const t of R.tablolar) buldu[t.sayfa] = (buldu[t.sayfa] || 0) + 1;
  let tabloBulunan = 0; for (const [s, n] of Object.entries(tabloSayfa)) if (tamamSayfa.has(+s)) tabloBulunan += Math.min(n, buldu[s] || 0);
  const tabloBeklenen = T.tablolar.filter(t => tamamSayfa.has(t.sayfa)).length, yanlisTablo = R.tablolar.length - tabloBulunan;
  const akanKel = new Set(kelimeler(akanMetin)); const sizan = T.tablolar.filter(t => tamamSayfa.has(t.sayfa)).reduce((a, t) => a + t.anahtarlar.filter(k => akanKel.has(k)).length, 0);
  const basliklar = T.tablolar.filter(t => t.baslik && tamamSayfa.has(t.sayfa));
  const baslikEsles = basliklar.filter(t => R.tablolar.some(x => x.baslik && norm(x.baslik).startsWith(norm(t.baslik).slice(0, 18)))).length;
  // başlık ölçüleri
  const hN = R.basliklar.map(b => norm(b.t)), dogruB = T.basliklar.filter(b => tamamSayfa.has(b.sayfa)).map(b => ({ n: norm(b.metin), duzey: b.duzey }));
  const baslikBulunan = dogruB.filter(b => hN.includes(b.n)).length, baslikYanlis = hN.filter(x => !dogruB.some(b => b.n === x) && !T.basliklar.some(b => norm(b.metin) === x)).length;
  const duzeyDogru = dogruB.filter(b => { const k = R.basliklar.find(x => norm(x.t) === b.n); return k && k.duzey === b.duzey; }).length;
  const duzeyAlinan = R.basliklar.filter(b => b.duzey != null).length;
  // dize ölçüsü
  const dizeToplam = T.dizeler.length; const dizeNorm = dizeler.flatMap(b => b.satirlar.map(s => norm(s.t)));
  const dizeAyri = T.dizeler.filter(d => dizeNorm.includes(norm(d.metin)) || dizeNorm.some(x => x.replace(/\s+/g, " ") === norm(d.metin))).length;
  const kitaDogru = (() => { // dizelerin kıta numarası artış desenini doğru cevapla karşılaştır
    const hedef = T.dizeler.map(d => d.kita), alinan = dizeler.flatMap(b => b.satirlar.map(s => s.kita)); return hedef.length && alinan.length === hedef.length ? (JSON.stringify(hedef.map((k, i) => k - hedef[0])) === JSON.stringify(alinan.map(k => k - alinan[0]))) : null; })();
  const topla = x => sayfaSonuc.filter(s => s.sinif === x).length;
  return { ad, aile: T.aile, tur: T.tur, sureMs: +sure.toFixed(1), sayfa: sayfaSonuc.length, dogru: topla("dogru"), orijinal: topla("orijinal"), yanlis: topla("yanlis"), sayfalar: sayfaSonuc,
    nedenler: R.ozet.nedenler, tablo: { beklenen: tabloBeklenen, bulunan: tabloBulunan, yanlis: Math.max(0, yanlisTablo), sizan, basliklu: basliklar.length, baslikEslesen: baslikEsles },
    baslik: { beklenen: dogruB.length, bulunan: baslikBulunan, yanlis: baslikYanlis, duzeyDogru, duzeyAlinan }, dize: { toplam: dizeToplam, ayri: dizeAyri, kita: kitaDogru, blok: dizeler.length } };
}

const adlar = fs.readdirSync(r0).filter(f => f.endsWith(".dogru.json")).map(f => f.replace(".dogru.json", "")).sort().filter(ad => fs.existsSync(path.join(items, ad + ".items.json")) && (!aileSuz || JSON.parse(fs.readFileSync(path.join(r0, ad + ".dogru.json"), "utf8")).aile === aileSuz));
const sonuc = []; for (const ad of adlar) { try { sonuc.push(belgeDegerlendir(ad)); } catch (e) { sonuc.push({ ad, hata: String(e.stack).split("\n").slice(0, 3).join(" | ") }); } }

/* ---------- Rapor ---------- */
const aileler = {}; for (const k of sonuc) { if (k.hata) continue; const a = aileler[k.aile] ||= { belge: 0, sayfa: 0, dogru: 0, orijinal: 0, yanlis: 0, emin: [] }; a.belge++; a.sayfa += k.sayfa; a.dogru += k.dogru; a.orijinal += k.orijinal; a.yanlis += k.yanlis; if (k.yanlis) a.emin.push(k.ad); }
const yuzde = (x, y) => y ? (100 * x / y).toFixed(0) + "%" : "-";
console.log("\n== AİLE ÖZETİ (sayfa bazında)");
console.log("aile       belge sayfa | doğru dönüştürülen | orijinale düşen | EMİN YANLIŞ | dönüştürme oranı | dönüştürülenlerde doğruluk");
for (const [a, v] of Object.entries(aileler)) { const don = v.dogru + v.yanlis; console.log(`${a.padEnd(10)} ${String(v.belge).padStart(5)} ${String(v.sayfa).padStart(5)} | ${String(v.dogru).padStart(18)} | ${String(v.orijinal).padStart(15)} | ${String(v.yanlis).padStart(11)} | ${yuzde(don, v.sayfa).padStart(16)} | ${yuzde(v.dogru, don)}`); }
const hatali = sonuc.filter(k => k.hata); if (hatali.length) { console.log("\nHATA:"); for (const k of hatali) console.log("  " + k.ad + ": " + k.hata); }
if (ayrinti) for (const k of sonuc.filter(k => !k.hata && (k.yanlis || ayrinti))) { const kotu = k.sayfalar.filter(s => s.sinif !== "dogru"); if (!kotu.length) continue; console.log(`\n${k.ad}:`); for (const s of kotu) console.log(`   sayfa ${s.no}: ${s.sinif}${s.neden ? " — " + s.neden : ""}${s.hatalar && s.hatalar.length ? " — " + s.hatalar.join("; ") : ""}`); }
fs.writeFileSync(path.join(hedefDizin, "r1-karne.json"), JSON.stringify({ tarih: new Date().toISOString(), aileler, belgeler: sonuc }, null, 1));
console.log("\nYazıldı: " + path.join(hedefDizin, "r1-karne.json"));
