// R0 ölçütleri: uygulamanın çıkardığı paragraflar, doğru cevapla (…dogru.json) karşılaştırılır.
// Cümle düzeyinde ölçülür: belgeler tekrarsız cümlelerden kurulduğu için bir cümlenin yerini ve bütünlüğünü kesin söylemek mümkündür.
import { kelimeler, kelimeFarki } from "../yardimci/olcu.js";

export const norm = s => String(s).toLocaleLowerCase("tr-TR").normalize("NFC").replace(/̇/g, "").replace(/­/g, "").replace(/\s+/g, " ").trim();
const cumleler = m => String(m).split(/(?<=[.?!])\s+/).map(s => s.trim()).filter(s => s.length > 12);

// En uzun artan alt dizi uzunluğu (sıra bozukluğunu ölçmek için)
function lis(a) { const t = []; for (const x of a) { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } t[lo] = x; } return t.length; }

// Akan metin paragrafları: tablo resmi ve dipnot hariç
export const akan = paras => paras.filter(p => p.c !== "img" && p.c !== "fn");

export function duzyaziOlc(T, paras) {
  const ak = akan(paras), metin = norm(ak.map(p => p.t).join("\n"));
  const dogruKelime = T.okumaSirasi.filter(b => b.tip !== "siir").flatMap(b => kelimeler(b.metin));
  // tablo başlıkları akışta kalabilir de, tablo listesine de taşınabilir: ikisi de hata sayılmaz (iki taraftan da çıkarılır)
  const cap = new Map(); for (const t of T.tablolar) for (const w of kelimeler(t.baslik || "")) cap.set(w, (cap.get(w) || 0) + 1);
  const capSil = liste => { const k = new Map(cap); return liste.filter(w => { if ((k.get(w) || 0) > 0) { k.set(w, k.get(w) - 1); return false; } return true; }); };
  const { eksik, fazla } = kelimeFarki(dogruKelime, capSil(ak.flatMap(p => kelimeler(p.t))));
  // cümle bütünlüğü ve sırası (ana akış: "serbest" kutu/çıkarma söz hariç sırada sayılır)
  let toplam = 0, bulunan = 0; const konumlar = [];
  for (const b of T.okumaSirasi) { if (b.tip === "siir" || (b.tip === "liste" && /\.{4,}/.test(b.metin)) || (b.tip === "baslik" && T.dizin && T.dizin.icindekiler)) continue;   // başlıklar içindekilerde de geçer: ilk geçtikleri yer yanıltır   // noktalı içindekiler satırları cümle sayılmaz
    for (const c of cumleler(b.metin)) { toplam++; const i = metin.indexOf(norm(c)); if (i >= 0) { bulunan++; if (!b.serbest) konumlar.push(i); } } }
  const sirali = konumlar.length ? lis(konumlar) / konumlar.length : 1;
  // paragraf bütünlüğü: doğru paragrafın tamamı uygulamanın TEK bir paragrafında, kesintisiz duruyor mu
  const parN = ak.map(p => norm(p.t)); const dp = T.okumaSirasi.filter(b => b.tip === "paragraf");
  const butun = dp.filter(b => parN.some(x => x.includes(norm(b.metin)))).length;
  // serbest bloklar (kutu, çıkarma söz) kesintisiz mi
  const sb = T.okumaSirasi.filter(b => b.serbest), sbButun = sb.filter(b => parN.some(x => x.includes(norm(b.metin)))).length;
  const img = paras.filter(p => p.c === "img").length;
  return { kelimeEksik: eksik.length, kelimeFazla: fazla.length, cumleToplam: toplam, cumleButun: bulunan, cumleOran: toplam ? bulunan / toplam : 1, siraOran: sirali,
    paragrafToplam: dp.length, paragrafButun: butun, serbestToplam: sb.length, serbestButun: sbButun, img, ornekEksik: eksik.slice(0, 6), ornekFazla: fazla.slice(0, 6) };
}

// Bir belge "doğru" sayılır mı: hiçbir şey kaybolmadı/eklenmedi/karışmadı. Mevcut motor belirsizlik bildirmediği için başarısızlık = "emin yanlış".
export const duzyaziDogruMu = (T, m) => m.kelimeEksik === 0 && m.kelimeFazla === 0 && m.cumleOran >= 0.99 && m.siraOran >= 0.99 && (T.tablolar.length > 0 || m.img === 0);

export function tabloOlc(T, paras) {
  const img = paras.filter(p => p.c === "img"), akanKel = new Set(akan(paras).flatMap(p => kelimeler(p.t)));
  const sayfaBasina = {}; for (const p of img) sayfaBasina[p.p] = (sayfaBasina[p.p] || 0) + 1;
  const tabloSayfa = {}; for (const t of T.tablolar) tabloSayfa[t.sayfa] = (tabloSayfa[t.sayfa] || 0) + 1;
  let bulunan = 0; for (const [s, n] of Object.entries(tabloSayfa)) bulunan += Math.min(n, sayfaBasina[s] || 0);
  const yanlis = img.length - bulunan;
  const sizan = T.tablolar.reduce((a, t) => a + t.anahtarlar.filter(k => akanKel.has(k)).length, 0), tumAnahtar = T.tablolar.reduce((a, t) => a + t.anahtarlar.length, 0);
  const baslikAkista = T.tablolar.filter(t => t.baslik && akan(paras).some(p => norm(p.t).includes(norm(t.baslik)))).length;
  return { tabloToplam: T.tablolar.length, tabloBulunan: bulunan, yanlisResim: Math.max(0, yanlis), akanaKarisanAnahtar: sizan, anahtarToplam: tumAnahtar, baslikliTablo: T.tablolar.filter(t => t.baslik).length, baslikMetinAkisinda: baslikAkista };
}

export function siirOlc(T, paras) {
  const ak = akan(paras), parN = ak.map(p => norm(p.t)), dz = T.dizeler;
  const ayri = dz.filter(d => parN.includes(norm(d.metin))).length;   // dize, uygulamada kendi paragrafı olarak duruyor
  // birleşme: bir paragrafta birden çok dize
  const birlesen = parN.filter(x => dz.filter(d => x.includes(norm(d.metin))).length >= 2).length;
  // kıta karışması: bir paragraf farklı kıtalardan dizeler içeriyor
  const karisan = parN.filter(x => new Set(dz.filter(d => x.includes(norm(d.metin))).map(d => d.kita)).size >= 2).length;
  const { eksik, fazla } = kelimeFarki(dz.flatMap(d => kelimeler(d.metin)), ak.flatMap(p => kelimeler(p.t)).filter(Boolean));
  return { dizeToplam: dz.length, dizeAyri: ayri, dizeOran: dz.length ? ayri / dz.length : 1, birlesenParagraf: birlesen, kitaKarisan: karisan, paragrafSayisi: ak.length, kelimeEksik: eksik.length };
}

export function baslikOlc(T, paras) {
  const hP = paras.filter(p => p.c === "h"), hN = hP.map(p => norm(p.t)), dogru = T.basliklar.map(b => norm(b.metin));
  const bulunan = dogru.filter(x => hN.includes(x)).length, yanlis = hN.filter(x => !dogru.includes(x)).length;
  const alanlar = new Set(paras.flatMap(p => Object.keys(p)));
  return { baslikToplam: dogru.length, baslikBulunan: bulunan, baslikYanlis: yanlis, duzeyAlaniVar: [...alanlar].some(a => /^(lv|level|dz|duzey|seviye)$/i.test(a)) };
}

export function icindekilerOlc(T, paras) {
  const toc = paras.filter(p => p.c === "toc"), girdi = (T.dizin && T.dizin.yerimiOgeleri) || [];
  return { icindekilerGirdi: girdi.length, tocParagraf: toc.length, tocOran: girdi.length ? Math.min(1, toc.length / girdi.length) : null };
}
