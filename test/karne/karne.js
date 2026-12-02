// Belge karnesi: bir klasördeki belgeleri uygulamada açar, "Yazı" görünümü için çıkarılan metni PDF'in kendi metin katmanıyla
// (uygulamadan bağımsız, pypdf) sayfa sayfa karşılaştırır ve her sayfa için "rahat okuma mı, orijinal mı" kararı verir.
// Uygulamayı DEĞİŞTİRMEZ. Gerçek belgelerin içeriği raporlara yazılmaz (yalnız sayılar ve sayfa numaraları); çıktı git'e girmez.
//
// Kullanım: node test/karne/karne.js [--klasor yol] [--dosya parça] [--cikti yol]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium, sunucuBaslat, yeniOturum, bekle, belgeEkle, yuzSec, idbOku } from "../yardimci/ortam.js";
import { kelimeler, kelimeFarki, norm } from "../yardimci/olcu.js";

const kok = path.dirname(fileURLToPath(import.meta.url));
const arg = process.argv.slice(2), al = a => { const i = arg.indexOf(a); return i >= 0 ? arg[i + 1] : null; };
const klasor = path.resolve(al("--klasor") || path.join(kok, "..", "belgeler", "cikti"));
const parca = al("--dosya");
const ciktiDizini = path.resolve(al("--cikti") || path.join(kok, "cikti"));
fs.mkdirSync(ciktiDizini, { recursive: true });

// Karar eşikleri (rapordaki "kural" bölümünde sade dille açıklanır)
// %4'ün altı: fark yok sayılır; %4-%10: "küçük fark" (referans aracın kendi payı ~%6'ya kadar çıkabiliyor); %10 üstü: metin güvenilmez
const ESIK_KUCUK = 0.04, ESIK_KAYIP = 0.10, ESIK_FAZLA = 0.10, ESIK_SIIR = 0.9, MIN_KELIME = 5;

function referans(dosya) {
  return JSON.parse(execFileSync("python3", ["-I", path.join(kok, "referans.py"), dosya], { maxBuffer: 1 << 29 }).toString());
}

// Referans satırlarından "şiir benzeri sayfa" tahmini: çok sayıda kısa satır
function siirBenzeri(satirlar) {
  if (satirlar.length < 6 || satirlar.length > 32) return false;   // sütunlu sayfalarda satır sayısı 45-70, şiir sayfalarında genelde azdır (tahmin)
  const u = satirlar.map(s => s.length).sort((a, b) => a - b), med = u[Math.floor(u.length / 2)];
  return med < 42 && satirlar.filter(s => s.length < 55).length / satirlar.length > 0.8;
}

async function belgeKarnesi(tr, url, dosya) {
  const ad = path.basename(dosya), uzanti = path.extname(ad).toLowerCase().slice(1);
  const k = { ad, uzanti, boyutKB: Math.round(fs.statSync(dosya).size / 1024) };
  const { sayfa, ctx, hatalar } = await yeniOturum(tr, url);
  try {
    const t0 = Date.now();
    await sayfa.setInputFiles("#file", dosya);
    const acildi = await sayfa.waitForFunction(() => { const r = document.getElementById("reader"), n = document.getElementById("pageTotal"); return r && !r.hidden && n && /\d/.test(n.textContent); }, null, { timeout: 120000 }).then(() => true).catch(() => false);
    k.acildi = acildi; k.acilisSn = +((Date.now() - t0) / 1000).toFixed(1);
    k.sayfa = acildi ? Number((await sayfa.textContent("#pageTotal")).replace(/\D/g, "")) : null;
    if (!acildi) { k.hatalar = hatalar.slice(0, 3); return k; }
    if (uzanti !== "pdf") { k.not = "PDF dışı biçim: metin zaten yapılandırılmış olarak okunur; karne yalnız açılışı ölçer."; return k; }

    // Yazı görünümüne geç ve metin çıkarma süresini ölç
    const t1 = Date.now();
    await yuzSec(sayfa, "literata").catch(() => {});
    let uzunluk = 0, dolu = false;
    while (Date.now() - t1 < 240000) {
      uzunluk = await sayfa.evaluate(() => new Promise(res => { const r = indexedDB.open("sayfa-sayfa"); r.onsuccess = () => { const g = r.result.transaction("books").objectStore("books").getAll(); g.onsuccess = () => res(Math.max(0, ...g.result.map(b => b.text ? b.text.length : 0))); g.onerror = () => res(0); }; r.onerror = () => res(0); }));
      if (uzunluk > 0) { dolu = true; break; }
      const bos = await sayfa.evaluate(() => { const t = document.getElementById("toast"); return t && !t.hidden ? t.innerText : ""; });
      if (/okunabilir metin yok|taranmış/i.test(bos)) { k.uyari = bos; break; }
      await bekle(1000);
    }
    k.cikarmaSn = +((Date.now() - t1) / 1000).toFixed(1);
    const ref = referans(dosya);
    k.yerimi = ref.yerimi; k.sifreli = ref.sifreli;
    const paras = dolu ? (await idbOku(sayfa, "books")).map(b => b.text).filter(Boolean).sort((a, b) => b.length - a.length)[0] : null;
    k.paragraf = paras ? paras.length : 0;

    // Sayfa sayfa karşılaştırma. Uygulama bir paragrafı başladığı sayfaya yazar; paragraf sayfa sınırını aşınca kelimeler komşu sayfaya kayar.
    // Bu yüzden 4 kelimelik dizilerle, komşu sayfaları da içeren bir pencerede karşılaştırılır (kayıp: PDF'te olup uygulamada olmayan; fazla: tersi).
    // İkili kelime dizileri (bigram). Uygulama tarafı paragraf içinde, referans tarafı satır içinde ve (sonraki satır küçük harfle başlıyorsa) satırlar arasında kurulur;
    // böylece başlık/paragraf geçişlerindeki sıralama farkları hata sayılmaz, ama eksik ya da karışık cümleler yakalanır.
    const gramlar = kel => { const g = []; for (let i = 0; i + 2 <= kel.length; i++) g.push(kel[i] + " " + kel[i + 1]); return g; };
    const refGram = satirlar => { const g = []; let onceki = null; for (const s of satirlar) { const k = kelimeler(s); g.push(...gramlar(k)); if (onceki && k.length && /^\p{Ll}|^\d/u.test(s.trim())) g.push(onceki + " " + k[0]); onceki = k.length ? k[k.length - 1] : null; } return g; };
    const appGram = paragraflar => paragraflar.flatMap(p => gramlar(kelimeler(p.t)));
    const refKel = [], appKel = [], imgSay = [], refG = [], appG = [], tocSay = [];
    for (let i = 1; i <= ref.sayfa; i++) {
      refKel.push(kelimeler((ref.satirlar[i - 1] || []).join(" ")));
      const bu = paras ? paras.filter(p => p.p === i) : [];
      const metinli = bu.filter(p => p.c !== "img");
      appKel.push(kelimeler(metinli.map(p => p.t).join(" ")));
      refG.push(refGram(ref.satirlar[i - 1] || [])); appG.push(appGram(metinli));
      imgSay.push(bu.filter(p => p.c === "img").length); tocSay.push(bu.filter(p => p.c === "toc").length);
    }
    const pencere = (liste, i) => { const set = new Set(); for (let j = Math.max(0, i - 1); j <= Math.min(liste.length - 1, i + 1); j++) for (const g of liste[j]) set.add(g); return set; };
    const sayfalar = [];
    for (let i = 0; i < ref.sayfa; i++) {
      const rs = ref.satirlar[i] || [], img = imgSay[i];
      const rg = refG[i], ag = appG[i];
      const appPen = pencere(appG, i), refPen = pencere(refG, i);
      const kayip = rg.length ? rg.filter(g => !appPen.has(g)).length / rg.length : 0;
      const fazlalik = ag.length ? ag.filter(g => !refPen.has(g)).length / ag.length : 0;
      const ornek = { fazla: ag.filter(g => !refPen.has(g)).slice(0, 4), kayip: rg.filter(g => !appPen.has(g)).slice(0, 4) };   // yalnız karne.json'da (git dışı); rapora yazılmaz
      const siir = siirBenzeri(rs);
      const normBu = new Set((paras ? paras.filter(p => p.p === i + 1) : []).map(p => norm(p.t)));
      const dizeKorunma = siir ? rs.filter(s => normBu.has(norm(s))).length / rs.length : null;
      let karar, neden;
      if (refKel[i].length < MIN_KELIME) { karar = "orijinal"; neden = img ? "sayfada yazı yok, resim/tablo" : "sayfada okunabilir yazı yok (taranmış ya da boş)"; }
      else if (tocSay[i] >= 3) { karar = "rahat"; neden = "içindekiler sayfası (uygulama özel biçimde gösterir; sayfa numaraları satırdan ayrılır)"; }
      else if (fazlalik > ESIK_FAZLA) { karar = "orijinal"; neden = `uygulama PDF'te olmayan sözcük/dizi üretiyor (fazla %${(fazlalik * 100).toFixed(0)}, kayıp %${(kayip * 100).toFixed(0)})`; }
      else if (img && kayip > ESIK_KAYIP) { karar = "dikkat"; neden = `${img} tablo/şekil resim olarak gösteriliyor (yazısı aranamaz/işaretlenemez); resme dönen yazı sayfanın %${(kayip * 100).toFixed(0)}'i`; }
      else if (kayip > ESIK_KAYIP) { karar = "orijinal"; neden = `metin eksik/karışık (kayıp %${(kayip * 100).toFixed(0)}, fazla %${(fazlalik * 100).toFixed(0)})`; }
      else if (siir && dizeKorunma < ESIK_SIIR) { karar = "orijinal"; neden = `şiir benzeri sayfa: dizelerin %${((1 - dizeKorunma) * 100).toFixed(0)}'i birleşiyor`; }
      else if (img) { karar = "dikkat"; neden = `${img} tablo/şekil resim olarak gösteriliyor`; }
      else if (kayip > ESIK_KUCUK || fazlalik > ESIK_KUCUK) { karar = "dikkat"; neden = `küçük metin farkı (kayıp %${(kayip * 100).toFixed(0)}, fazla %${(fazlalik * 100).toFixed(0)}); ölçüm payı olabilir, gözle kontrol önerilir`; }
      else { karar = "rahat"; neden = ""; }
      sayfalar.push({ no: i + 1, karar, neden, ornek, kelime: refKel[i].length, kayipOran: +kayip.toFixed(3), fazlaOran: +fazlalik.toFixed(3), img, siirBenzeri: siir, dizeKorunma: dizeKorunma == null ? null : +dizeKorunma.toFixed(2) });
    }
    k.sayfalar = sayfalar;
    const say = x => sayfalar.filter(s => s.karar === x).length;
    k.ozet = { rahat: say("rahat"), dikkat: say("dikkat"), orijinal: say("orijinal"), toplam: sayfalar.length };
    k.siirSayfa = sayfalar.filter(s => s.siirBenzeri).length;
    k.imgSayfa = sayfalar.filter(s => s.img).length;
    const oran = k.ozet.toplam ? (k.ozet.rahat + k.ozet.dikkat) / k.ozet.toplam : 0;
    k.oneri = !dolu ? "orijinal (yazı çıkarılamadı)" : oran >= 0.9 && k.ozet.orijinal / k.ozet.toplam <= 0.1 ? "rahat okuma" : oran >= 0.5 ? "karışık: sayfa sayfa karar" : "orijinal";
    k.hatalar = hatalar.slice(0, 3);
  } finally { await ctx.close(); }
  return k;
}

const ATLA = /heceli/;   // yapay tireli sınama dosyası: referans araç yapay tireleri boşlukla ayırıyor, güvenilir karşılaştırma vermiyor
const dosyalar = fs.readdirSync(klasor).filter(f => /\.(pdf|epub|docx|odt|txt|cbz|cbr)$/i.test(f) && !ATLA.test(f) && (!parca || f.includes(parca))).sort();
if (!dosyalar.length) { console.log("Belge bulunamadı: " + klasor); process.exit(1); }
const sv = await sunucuBaslat(), tr = await chromium.launch();
const sonuc = [];
for (const f of dosyalar) {
  process.stdout.write(`  ${f} ... `);
  try { const k = await belgeKarnesi(tr, sv.url, path.join(klasor, f)); sonuc.push(k); console.log(k.oneri || (k.acildi ? "açıldı" : "AÇILAMADI"), k.ozet ? `(rahat ${k.ozet.rahat}, dikkat ${k.ozet.dikkat}, orijinal ${k.ozet.orijinal})` : ""); }
  catch (e) { sonuc.push({ ad: f, hata: String(e.message).split("\n")[0] }); console.log("HATA: " + String(e.message).split("\n")[0]); }
}
await tr.close(); await sv.kapat();
fs.writeFileSync(path.join(ciktiDizini, "karne.json"), JSON.stringify({ tarih: new Date().toISOString(), klasor: path.basename(klasor), esikler: { kayip: ESIK_KAYIP, fazla: ESIK_FAZLA, siir: ESIK_SIIR }, belgeler: sonuc }, null, 1));
console.log("\nYazıldı: " + path.join(ciktiDizini, "karne.json"));
