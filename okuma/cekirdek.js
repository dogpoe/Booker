// BibloSofya yeni okuma çekirdeği (R1): PDF sayfalarını BÖLGELERE ayırır, doğru okuma sırasını kurar, blokları (başlık, paragraf, dize,
// tablo, dipnot, içindekiler) üretir. Emin olunamayan sayfa için "orijinal" der.
//
// SAF İŞLEVLER: ekrana, veritabanına, tarayıcıya dokunmaz. Girdi ve çıktı düz veridir; Node'da da tarayıcıda da çalışır.
// Henüz uygulamaya BAĞLI DEĞİL (index.html bu dosyayı kullanmıyor).
//
// Girdi (sayfa): { w, h, ogeler: [{ s, x, y, w, sz, f, d }] }   — pdf.js yazı parçaları (x,y: taban çizgisi, sz: punto, f: yazı tipi adı, d: dönük mü)
// Çıktı: cozumleBelge(sayfalar) → { sayfalar: [{no, durum: "tamam"|"orijinal", neden, bloklar}], akis, tablolar, basliklar, ozet }

export const CEKIRDEK_SURUM = 1;

const ESIK = {
  dikeyBosluk: 0.75,     // sütun arası boşluk (gövde punto katı)
  yatayBosluk: 0.6,      // yatay kesme için en az boşluk
  hucreBosluk: 1.2,      // tablo hücreleri arası boşluk
  minSatirKes: 6,        // sütun kesmek için en az satır
  buyukBaslik: 1.18,     // başlık sayılan punto oranı
  yasliOran: 0.5,        // satırların sağ kenara dayanma oranı: altı = sağa yaslı değil (şiir ya da sola yaslı)
};

const medyan = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹", ustSayi = d => d.replace(/\d/g, c => SUP[+c]);
const SON_NOKTA = /[.!?:;…"”»)][⁰¹²³⁴⁵⁶⁷⁸⁹]*$/;
const yaziAilesi = f => String(f || "").replace(/^[A-Z]{6}\+/, "").replace(/[-,](bold|italic|bolditalic|regular|oblique|medium|light|semibold).*$/i, "").toLowerCase();
const harfler = s => s.toLocaleLowerCase("tr").replace(/[^a-zçğıöşüâîûéèäëïü]/g, "");

/* ---------------- Satır kurma ---------------- */
// Parçaları taban çizgisine göre satırlara toplar; her satır soldan sağa sıralı parçalar içerir.
function satirKur(ogeler) {
  const s = [...ogeler].sort((a, b) => (b.y - a.y) || (a.x - b.x)), satirlar = [];
  for (const o of s) { const L = satirlar[satirlar.length - 1];
    if (L && Math.abs(L.y - o.y) < Math.max(L.sz, o.sz) * 0.5) { L.ogeler.push(o); if (o.sz > L.sz) { L.sz = o.sz; } }
    else satirlar.push({ y: o.y, sz: o.sz, ogeler: [o] }); }
  for (const L of satirlar) { L.ogeler.sort((a, b) => a.x - b.x); L.x0 = L.ogeler[0].x; L.x1 = Math.max(...L.ogeler.map(o => o.x1));
    L.y = L.ogeler.reduce((m, o) => o.sz >= m.sz ? o : m, L.ogeler[0]).y; L.kalin = L.ogeler.every(o => o.kalin); }
  return satirlar;
}

// Bir satırın metni: bitişik parçalar arasında gerekirse boşluk; küçük rakam = üst simge (dipnot göndermesi)
function satirMetni(L, govde) {
  let t = "", onceki = null;
  for (const o of L.ogeler) {
    if (o.sz < govde * 0.8 && /^\d{1,3}$/.test(o.s.trim())) { t = t.replace(/\s+$/, "") + ustSayi(o.s.trim()); onceki = o; continue; }
    if (onceki && o.x - onceki.x1 > o.sz * 0.15 && !/\s$/.test(t) && !/^\s/.test(o.s)) t += " ";
    t += o.s; onceki = o;
  }
  return t.replace(/\s+/g, " ").trim();
}
const idler = satirlar => satirlar.flatMap(L => L.ogeler.map(o => o.id));

/* ---------------- Boşluk bulma (XY kesmesi için) ---------------- */
// eksen "x": sütun araları; "y": yatay bantlar. Dönen: kesme konumları (boşluğun ortası), x için soldan sağa, y için yukarıdan aşağıya
function bosluklar(ogeler, eksen, enAz) {
  const aralik = ogeler.map(o => eksen === "x" ? [o.x, o.x1] : [o.y - o.sz * 0.22, o.y + o.sz * 0.78]).sort((a, b) => a[0] - b[0]);
  const kes = []; let bitis = aralik[0][1];
  for (let i = 1; i < aralik.length; i++) { if (aralik[i][0] - bitis >= enAz) kes.push((aralik[i][0] + bitis) / 2); bitis = Math.max(bitis, aralik[i][1]); }
  return eksen === "y" ? kes.reverse() : kes;
}
function parcala(ogeler, eksen, kes) {   // x: sola göre artan; y: yukarıdan aşağı (y büyükten küçüğe)
  const gruplar = Array.from({ length: kes.length + 1 }, () => []);
  for (const o of ogeler) { const m = eksen === "x" ? o.x + o.w / 2 : o.y + o.sz * 0.28; let k = 0;
    if (eksen === "x") { while (k < kes.length && m > kes[k]) k++; } else { while (k < kes.length && m < kes[k]) k++; }
    gruplar[k].push(o); }
  return gruplar.filter(g => g.length);
}

/* ---------------- Tablo ---------------- */
// Satırı hücrelere böl (hücre arası ≥ hucreBosluk × punto)
function hucreler(L, govde) {
  const h = []; let c = null;
  for (const o of L.ogeler) { if (c && o.x - c.x1 < Math.max(c.sz, o.sz) * ESIK.hucreBosluk) { c.s += " " + o.s; c.x1 = Math.max(c.x1, o.x1); } else { c = { s: o.s, x0: o.x, x1: o.x1, sz: o.sz }; h.push(c); } }
  return h;
}
// Tablo benzeri satır: en az 3 KISA hücre (ya da çoğunlukla sayı)
function tabloSatiriMi(L, govde) {
  const h = hucreler(L, govde); if (h.length < 3) return false;
  const uz = h.map(c => c.s.trim().length), say = h.filter(c => /^[\d.,%\-–+\s]+$/.test(c.s.trim())).length;
  return medyan(uz) <= 22 || say / h.length >= 0.5;
}
// Ardışık tablo benzeri satırlar ve hücre sütunları aynı hizada ise bir tablo bandı
function tabloBandi(satirlar, govde) {
  const tab = satirlar.map(L => tabloSatiriMi(L, govde));
  let en = null;
  for (let i = 0; i < satirlar.length;) {
    if (!tab[i]) { i++; continue; }
    let j = i; while (j + 1 < satirlar.length && (tab[j + 1] || (!tab[j + 1] && j + 2 < satirlar.length && tab[j + 2] && satirlar[j + 1].ogeler.length >= 2))) j++;
    const grup = satirlar.slice(i, j + 1).filter((_, k) => tab[i + k]);
    if (grup.length >= 3 && sutunHizali(grup, govde) && (!en || grup.length > en.n)) en = { i, j, n: grup.length };
    i = j + 1;
  }
  return en;
}
// Hücre başlangıçları ya da bitişleri satırlar arasında aynı konumda mı (tablonun sütunları)
function sutunHizali(grup, govde) {
  const tol = govde * 0.6, konum = [];
  for (const L of grup) for (const c of hucreler(L, govde)) { konum.push(c.x0); konum.push(c.x1); }
  // en az bir konum kümesi grubun çoğunda tekrar etmeli
  let en = 0; for (const k of konum) en = Math.max(en, new Set(grup.filter(L => hucreler(L, govde).some(c => Math.abs(c.x0 - k) < tol || Math.abs(c.x1 - k) < tol)).map(L => L.y)).size);
  return en >= Math.max(3, grup.length * 0.7);
}

// Beyit: her satırı iki kısa yarım olan, ikinci yarımları aynı yerden başlayan satırlar (iki sütun sanılmasın)
function beyitSatiri(satirlar, govde) {
  const g = satirlar.filter(L => L.sz <= govde * ESIK.buyukBaslik); if (g.length < 4) return false;
  const h = g.map(L => hucreler(L, govde)); if (!h.every(x => x.length === 2 && (x[1].x0 - x[0].x1) > govde * 2.5 && x.every(c => c.s.trim().length <= 40))) return false;
  const sag = h.map(x => x[1].x0); return Math.max(...sag) - Math.min(...sag) <= govde * 1.2;
}

// Kayan pencere: ~4 satır yüksekliğindeki parçalar arasında, solunda ve sağında en az 3 parça bulunan ≥0.9 punto genişliğinde dikey boşluk var mı
function yanYanaVarMi(satirlar, govde) {
  const og = satirlar.flatMap(L => L.ogeler); if (og.length < 12) return false;
  const yuk = govde * 6.5;   // ≈ 5 satır
  const ys = [...new Set(satirlar.map(L => L.y))];
  for (const y0 of ys) {
    const pencere = og.filter(o => o.y <= y0 + govde * 0.5 && o.y >= y0 - yuk); if (pencere.length < 12) continue;
    const aralik = pencere.map(o => [o.x, o.x1]).sort((a, b) => a[0] - b[0]); let bitis = aralik[0][1];
    for (let i = 1; i < aralik.length; i++) { const bosluk = aralik[i][0] - bitis;
      if (bosluk >= govde * 0.9) { const sol = pencere.filter(o => o.x1 <= bitis + 0.5).length, sag = pencere.filter(o => o.x >= aralik[i][0] - 0.5).length; if (sol >= 3 && sag >= 3) return true; }
      bitis = Math.max(bitis, aralik[i][1]); }
  }
  return false;
}

/* ---------------- Yaprak bölge: paragraf, başlık, dize ---------------- */
const BAGLI_NUMARA = /^(\d+(?:\.\d+)*)\.?\s/;
function yaprak(satirlar, B) {
  const govde = B.govde, bloklar = [];
  if (!satirlar.length) return { bloklar };
  // çözülemeyen yan yana düzen (metnin yanında kutu vb.): birkaç satır yüksekliğinde bir pencerede, iki yanında da yazı olan KALICI bir dikey boşluk.
  // (Satır tabanlarına bakmaz: kutu satırları gövde satırlarıyla hizalı olmasa da yakalanır. İki yana yaslı sözcük aralıkları pencerede kalıcı olmaz.)
  const beyit = beyitSatiri(satirlar, govde);
  if (!beyit && yanYanaVarMi(satirlar, govde)) return { belirsiz: "yan yana bloklar (kutu, kenar yazısı vb.) çözülemedi" };
  const satir = satirlar.map(L => ({ L, t: satirMetni(L, govde), sz: L.sz, x0: L.x0, x1: L.x1, y: L.y, kalin: L.kalin }));
  const gov = satir.filter(l => Math.abs(l.sz - govde) < govde * 0.15);
  const sol = gov.length ? Math.min(...gov.map(l => l.x0)) : Math.min(...satir.map(l => l.x0)), sag = gov.length ? Math.max(...gov.map(l => l.x1)) : Math.max(...satir.map(l => l.x1));
  const farklar = []; for (let k = 1; k < satir.length; k++) { const d = satir[k - 1].y - satir[k].y; if (Math.abs(satir[k].sz - govde) < govde * .15 && Math.abs(satir[k - 1].sz - govde) < govde * .15 && d > 0 && d < govde * 3) farklar.push(d); }
  const adim = farklar.length > 4 ? medyan(farklar) : 0;
  // başlık satırları
  const ortali = l => Math.abs((l.x0 + l.x1) / 2 - (sol + sag) / 2) < govde * 1.2 && (l.x1 - l.x0) < (sag - sol) * 0.7 && (l.x0 - sol) > govde * 2;
  const ortaliSerisi = new Set(); { let ser = []; satir.forEach((l, k) => { if (ortali(l) && Math.abs(l.sz - govde) < govde * .15) ser.push(k); else { if (ser.length >= 3) ser.forEach(x => ortaliSerisi.add(x)); ser = []; } }); if (ser.length >= 3) ser.forEach(x => ortaliSerisi.add(x)); }
  const bosluk = k => k === 0 ? Infinity : satir[k - 1].y - satir[k].y;
  const baslikMi = k => { const l = satir[k];
    if (l.sz > govde * ESIK.buyukBaslik) return true;
    if (ortaliSerisi.has(k)) return false;
    if (ortali(l) && l.t.length < 90) return true;
    const kel = l.t.split(/\s+/).length;
    if (l.kalin && kel <= 14 && !/[.;,]$/.test(l.t) && (k === 0 || bosluk(k) > (adim ? adim * 1.15 : govde * 1.6))) return true;
    return false; };
  const turler = satir.map((_, k) => baslikMi(k) ? "h" : "g");
  // çalışmalar: ardışık başlık satırları birleşir; ardışık gövde satırları bir "koşu" olur
  let k = 0;
  while (k < satir.length) {
    if (turler[k] === "h") { let j = k; while (j + 1 < satir.length && turler[j + 1] === "h" && Math.abs(satir[j + 1].sz - satir[k].sz) < satir[k].sz * 0.12 && bosluk(j + 1) <= (adim ? adim * 1.7 : satir[k].sz * 2.1)) j++;
      const grup = satir.slice(k, j + 1); bloklar.push({ tip: "baslik", t: grup.map(l => l.t).join(" ").replace(/\s+/g, " "), duzey: null, sz: satir[k].sz, kalin: satir[k].kalin, ids: idler(grup.map(l => l.L)), x0: Math.min(...grup.map(l => l.x0)), x1: Math.max(...grup.map(l => l.x1)), y: grup[0].y }); k = j + 1; continue; }
    let j = k; while (j + 1 < satir.length && turler[j + 1] === "g") j++;
    const kosu = satir.slice(k, j + 1), r = kosuBloklari(kosu, { govde, sol, sag, adim, sayfa: B }); if (r.belirsiz) return r; bloklar.push(...r.bloklar); k = j + 1;
  }
  return { bloklar };
}

// Gövde satırı koşusu: dize mi, paragraf mı, belirsiz mi
function kosuBloklari(kosu, C) {
  const { govde, sol, sag, adim } = C, W = C.sayfa.metinGenisligi;
  if (C.beyit) return { bloklar: [dizeBlogu(kosu, C)] };
  // gövdeden farklı yazı tipi ya da puntoyla dizilmiş üç satırdan uzun blok: kutu/yan yazı olabilir (şiir ve paragraf gövdeyle aynı yazı tipindedir)
  const farkli = kosu.filter(l => l.L.ogeler.every(o => yaziAilesi(o.f) !== C.sayfa.govdeAilesi) || Math.abs(l.sz - govde) > govde * 0.12).length;
  if (kosu.length >= 3 && farkli >= kosu.length * 0.6) return { belirsiz: "gövdeden farklı yazı tipi/punto ile dizilmiş bir blok (kutu ya da yan yazı olabilir)" };
  const tocSay = kosu.filter(l => /(?:[.…·]\s?){4,}/.test(l.t)).length;   // içindekiler satırları şiir sayılmaz
  if (kosu.length >= 5 && tocSay < kosu.length * 0.5) {
    const genis = kosu.map(l => l.x1 - l.x0), enSag = Math.max(...kosu.map(l => l.x1));
    const yasli = kosu.filter(l => l.x1 >= enSag - govde * 0.6).length / kosu.length;
    const kisa = medyan(genis) < W * 0.55;
    const merkez = kosu.map(l => (l.x0 + l.x1) / 2), mm = medyan(merkez), ortaliBlok = merkez.every(m => Math.abs(m - mm) < govde * 0.7) && (Math.max(...genis) - Math.min(...genis)) > govde * 1.5;
    const kitalar = kosu.filter((l, i) => i > 0 && adim && (kosu[i - 1].y - l.y) > adim * 1.5).length;
    const x0lar = [...new Set(kosu.map(l => Math.round(l.x0 / (govde * 0.6))))].length, girinti = x0lar >= 2;
    if (yasli < ESIK.yasliOran && kisa) {
      if (ortaliBlok || kitalar >= 1 || girinti) return { bloklar: [dizeBlogu(kosu, C)] };
      if (kosu.length >= 8) return { belirsiz: "kısa ve sağa yaslı olmayan satırlar: şiir mi düzyazı mı emin değil" };
    }
  }
  return { bloklar: paragraflar(kosu, C) };
}

// Dize bloğu: her satır bir dize; kıta boşlukları ve girinti korunur
function dizeBlogu(kosu, C) {
  const { govde, adim } = C, enSol = Math.min(...kosu.map(l => l.x0)), satirlar = []; let kita = 0;
  kosu.forEach((l, i) => { if (i > 0 && adim && (kosu[i - 1].y - l.y) > adim * 1.5) kita++;
    // beyit: satırda iki ayrı yarım (aralarında geniş boşluk)
    const h = hucreler(l.L, govde); const ikili = h.length === 2 && (h[1].x0 - h[0].x1) > govde * 2.5;
    satirlar.push({ t: ikili ? h[0].s.trim() + "   " + h[1].s.trim() : l.t, girinti: +((l.x0 - enSol) / govde).toFixed(1), kita, ikili: ikili ? [h[0].s.trim(), h[1].s.trim()] : null }); });
  return { tip: "dize", satirlar, ids: idler(kosu.map(l => l.L)), y: kosu[0].y, x0: enSol, x1: Math.max(...kosu.map(l => l.x1)) };
}

// Paragraf kurma (mevcut motorun doğrulanmış kuralları: girinti, boşluk, kısa son satır, tire birleştirme)
function paragraflar(kosu, C) {
  const { govde, sol, sag, adim } = C, out = []; let cur = null, onceki = null, oncekiX = null, blokta = false, oncekiToc = false, oncekiKisa = false;
  for (const l of kosu) {
    let t = l.t; if (!t) continue;
    const toc = /(?:[.…·]\s?){4,}\s*(?:[0-9]{1,4}|[ivxlcdm]{1,6})?\s*$/i.test(t) || /…{2,}\s*(?:[0-9]{1,4}|[ivxlcdm]{1,6})?\s*$/i.test(t);
    if (toc) t = t.replace(/\s*(?:[.…·]\s?){3,}\s*/g, " — ").replace(/ — $/, "").trim();
    const sonrakiToc = oncekiToc; oncekiToc = toc;
    const girinti = l.x0 - sol, genis = l.x1 - l.x0;
    const sonKisa = oncekiKisa; oncekiKisa = genis < (sag - sol) - govde * 4 && SON_NOKTA.test(t);
    const aralik = onceki != null && (adim ? (onceki - l.y) > adim * 1.3 : (onceki - l.y) > l.sz * 2.1); onceki = l.y;
    const lx = oncekiX; oncekiX = l.x0;
    const girintili = girinti > govde * 0.9 && (lx == null || l.x0 - lx > govde * 0.5), disari = blokta && lx - l.x0 > govde * 0.9;
    const yeni = toc || sonrakiToc || sonKisa || girintili || disari || (/^[—–-]\s/.test(t) && girinti > govde * 0.3) || aralik || !cur;
    blokta = !yeni && lx != null && Math.abs(l.x0 - lx) < govde * 0.3 && girinti > govde * 0.9;
    if (yeni) { cur = { tip: toc ? "icindekiler" : "paragraf", t, ids: [...idler([l.L])], girintili, y: l.y, x0: l.x0, x1: l.x1 }; out.push(cur); }
    else { cur.t = /[a-zçğıöşüâîû]\s?[-‐­]$/i.test(cur.t) && /^[a-zçğıöşüâîû]/.test(t) ? cur.t.replace(/\s?[-‐­]$/, "") + t : cur.t + " " + t; cur.ids.push(...idler([l.L])); cur.x1 = Math.max(cur.x1, l.x1); }
  }
  for (const p of out) p.sonNokta = SON_NOKTA.test(p.t);
  return out;
}

/* ---------------- XY-kesme: bölgeler ve okuma sırası ---------------- */
function bolge(ogeler, B, derin = 0) {
  if (!ogeler.length) return { bloklar: [] };
  if (derin > 12) return { belirsiz: "düzen çok parçalı" };
  const govde = B.govde, satirlar = satirKur(ogeler);
  const dikeyDene = (og, satirSay) => { if (satirSay < ESIK.minSatirKes) return null; const k = bosluklar(og, "x", govde * ESIK.dikeyBosluk); if (!k.length) return null;
    const g = parcala(og, "x", k); return g.length > 1 && g.every(x => satirKur(x).length >= 3) ? g : null; };
  const birlestir = parcalar => { const bloklar = []; for (const g of parcalar) { const r = bolge(g, B, derin + 1); if (r.belirsiz) return r;
      r.bloklar.forEach((b, k) => { const son = bloklar[bloklar.length - 1];
        // bir sütunun sonundaki bitmemiş paragraf sonraki sütunun başında sürer
        if (k === 0 && son && son.tip === "paragraf" && b.tip === "paragraf" && !b.girintili && !son.sonNokta) {
          son.t = /[a-zçğıöşüâîû]\s?[-‐­]$/i.test(son.t) && /^[a-zçğıöşüâîû]/.test(b.t) ? son.t.replace(/\s?[-‐­]$/, "") + b.t : son.t + " " + b.t; son.ids = [...son.ids, ...b.ids]; son.sonNokta = b.sonNokta; son.x1 = Math.max(son.x1, b.x1); }
        else bloklar.push(b); }); } return { bloklar }; };

  // (a) bölgenin çoğu tablo ise önce tablo bandı
  let tb = tabloBandi(satirlar, govde);
  const tabloKes = tb => { const ust = satirlar.slice(0, tb.i), band = satirlar.slice(tb.i, tb.j + 1), alt = satirlar.slice(tb.j + 1); const parcalar = [];
    const r1 = ust.length ? bolge(ust.flatMap(L => L.ogeler), B, derin + 1) : { bloklar: [] }; if (r1.belirsiz) return r1;
    const r2 = alt.length ? bolge(alt.flatMap(L => L.ogeler), B, derin + 1) : { bloklar: [] }; if (r2.belirsiz) return r2;
    const hucre = Math.max(...band.map(L => hucreler(L, govde).length));
    return { bloklar: [...r1.bloklar, { tip: "tablo", ids: idler(band), satirSayisi: band.length, hucreSayisi: hucre, x0: Math.min(...band.map(L => L.x0)), x1: Math.max(...band.map(L => L.x1)), yUst: band[0].y + band[0].sz, yAlt: band[band.length - 1].y - band[band.length - 1].sz * 0.3, y: band[0].y }, ...r2.bloklar] }; };
  if (tb && (tb.j - tb.i + 1) >= satirlar.length * 0.6) return tabloKes(tb);

  // beyit: her satırı iki yarım olan kısa satırlar sütun sanılmasın
  if (satirlar.length <= 18 && beyitSatiri(satirlar, govde)) return yaprak(satirlar, B);

  // (b) sütun kesmesi
  const dk = dikeyDene(ogeler, satirlar.length); if (dk) return birlestir(dk);
  // (c) tablo bandı (bölgenin bir kısmı)
  if (tb) return tabloKes(tb);
  // (d) yatay kesme: yalnız bir tarafında sütun yapısı olan boşluklarda (başlık / çıkarma söz / sütunlu gövde)
  const yk = bosluklar(ogeler, "y", govde * ESIK.yatayBosluk);
  for (const konum of yk) { const ust = ogeler.filter(o => o.y + o.sz * 0.28 > konum), alt = ogeler.filter(o => o.y + o.sz * 0.28 <= konum);
    if (!ust.length || !alt.length) continue;
    if (dikeyDene(ust, satirKur(ust).length) || dikeyDene(alt, satirKur(alt).length)) return birlestir([ust, alt]); }
  // (e) yaprak
  return yaprak(satirlar, B);
}

/* ---------------- Sayfa ve belge ---------------- */
function govdeBoyutu(sayfalar) {
  const f = {}; for (const p of sayfalar) for (const o of p.ogeler) { const k = Math.round(o.sz * 2) / 2; f[k] = (f[k] || 0) + o.s.length; }
  return +Object.keys(f).sort((a, b) => f[b] - f[a])[0] || 10;
}

function govdeAilesi(sayfalar) {   // gövde yazısının yazı tipi ailesi (harf sayısına göre en çok kullanılan)
  const f = {}; for (const p of sayfalar) for (const o of p.ogeler) { const k = yaziAilesi(o.f); f[k] = (f[k] || 0) + o.s.length; }
  return Object.keys(f).sort((a, b) => f[b] - f[a])[0] || "";
}

// Her sayfada tekrar eden üst/alt bilgi ve yalnız sayfa numarası olan satırlar atılır (kayıp sayılmaz)
function kenarAyikla(sayfalar, govde) {
  const kenar = sayfalar.map(p => { const satirlar = satirKur(p.ogeler), top = p.h * 0.91, alt = p.h * 0.09;
    return satirlar.filter(L => L.y > top || L.y < alt).map(L => ({ L, t: satirMetni(L, govde) })); });
  const anahtar = t => /^[\d\s]+$|^[ivxlcdm]{1,7}$/i.test(t.trim()) ? "#sayfa" : harfler(t);
  const say = {}; for (const k of kenar) for (const a of new Set(k.map(x => anahtar(x.t)).filter(Boolean))) say[a] = (say[a] || 0) + 1;
  const esik = Math.max(2, sayfalar.length * 0.15);
  return kenar.map(k => new Set(k.filter(x => { const a = anahtar(x.t); return a && (a === "#sayfa" || (say[a] >= esik && x.L.sz <= govde * 1.15 && x.t.length < 160)); }).flatMap(x => x.L.ogeler.map(o => o.id))));
}

function dipnotAyir(ogeler, B, p) {   // sayfanın altındaki küçük yazılı satırlar: dipnotlar
  const satirlar = satirKur(ogeler); let i = satirlar.length; while (i > 0 && satirlar[i - 1].sz < B.govde * 0.88) i--;
  const foot = satirlar.slice(i); if (!foot.length || foot.length >= Math.max(3, satirlar.length * 0.3)) return { govde: ogeler, dipnotlar: [] };
  const sol = Math.min(...foot.map(l => l.x0)), notlar = []; let cur = null;
  const isaret = t => /^(\d{1,3}|[*†‡])(\s|[.)]|$)/.test(t) || /^[¹²³⁴⁵⁶⁷⁸⁹⁰]/.test(t), numarali = foot.some(L => isaret(satirMetni(L, B.govde)));
  for (const L of foot) { const t = satirMetni(L, B.govde); if (!t) continue;
    if (!cur || isaret(t) || (!numarali && L.x0 - sol > L.sz * 0.8)) { cur = { tip: "dipnot", t, ids: [...L.ogeler.map(o => o.id)] }; notlar.push(cur); }
    else { cur.t = /[a-zçğıöşü][-‐­]$/i.test(cur.t) ? cur.t.slice(0, -1) + t : cur.t + " " + t; cur.ids.push(...L.ogeler.map(o => o.id)); } }
  return { govde: satirlar.slice(0, i).flatMap(L => L.ogeler), dipnotlar: notlar };
}

export function cozumleSayfa(p, no, B, atilan = new Set()) {
  const tum = p.ogeler, kalan = tum.filter(o => !atilan.has(o.id));
  const sonuc = { no, durum: "tamam", neden: null, bloklar: [], ogeSayisi: tum.length };
  const kelime = kalan.reduce((a, o) => a + o.s.trim().split(/\s+/).length, 0);
  if (kelime < 5) { sonuc.durum = "orijinal"; sonuc.neden = tum.length ? "sayfada okunabilir yazı yok" : "sayfada yazı yok (resim ya da boş)"; return sonuc; }
  if (kalan.filter(o => o.d).length > kalan.length * 0.05) { sonuc.durum = "orijinal"; sonuc.neden = "döndürülmüş ya da dikey yazı"; return sonuc; }
  const { govde, dipnotlar } = dipnotAyir(kalan, B, p);
  const r = bolge(govde, { ...B, sayfaGenislik: p.w, sayfaYukseklik: p.h });
  if (r.belirsiz) { sonuc.durum = "orijinal"; sonuc.neden = r.belirsiz; return sonuc; }
  sonuc.bloklar = [...r.bloklar, ...dipnotlar];
  // koruma kontrolü: her yazı parçası ya bir blokta tam bir kez bulunur ya da bilerek atılmıştır
  const sayac = new Map(); for (const b of sonuc.bloklar) for (const id of b.ids || []) sayac.set(id, (sayac.get(id) || 0) + 1);
  const eksik = kalan.filter(o => !sayac.has(o.id)).length, fazla = [...sayac.values()].filter(v => v > 1).length;
  if (eksik || fazla) { sonuc.durum = "orijinal"; sonuc.neden = `koruma kontrolü: ${eksik} parça eksik, ${fazla} parça tekrar`; sonuc.bloklar = []; }
  return sonuc;
}

// Başlık düzeyleri: yalnız belgede BELİRGİN bir ayrım varsa (numaralama derinliği ya da punto/kalın farkı); yoksa null
function baslikDuzeyleri(basliklar) {
  if (!basliklar.length) return;
  const derinlik = b => { const m = BAGLI_NUMARA.exec(b.t); return m ? m[1].split(".").length : 0; };
  const numarali = basliklar.filter(b => derinlik(b) > 0);
  if (numarali.length >= basliklar.length * 0.7 && new Set(numarali.map(derinlik)).size >= 2) { for (const b of basliklar) b.duzey = derinlik(b) || null; return; }
  const stil = b => (Math.round(b.sz * 2) / 2) + "|" + (b.kalin ? 1 : 0);
  const stiller = [...new Set(basliklar.map(stil))].map(s => { const [sz, k] = s.split("|"); return { s, sz: +sz, k: +k }; }).sort((a, b) => (b.sz - a.sz) || (b.k - a.k));
  const belirgin = stiller.length >= 2 && stiller.slice(1).every((s, i) => stiller[i].sz / s.sz >= 1.1 || (stiller[i].sz === s.sz && stiller[i].k > s.k));
  if (belirgin) { for (const b of basliklar) b.duzey = Math.min(stiller.findIndex(s => s.s === stil(b)) + 1, 6); }
}

const TABLO_BASLIK = /^(tablo|table|çizelge|cizelge)\s*\d+/i;

export function cozumleBelge(sayfalar, secenek = {}) {
  let id = 0;
  const S = sayfalar.map(p => ({ w: p.w, h: p.h, ogeler: p.ogeler.map(o => ({ ...o, id: id++, x1: o.x + o.w, kalin: /bold|black|heavy|semibold|demi/i.test(o.f || "") })) }));
  const govde = govdeBoyutu(S), B = { govde, metinGenisligi: (S[0] ? S[0].w : 595) * 0.78, govdeAilesi: govdeAilesi(S) };
  const atilanlar = kenarAyikla(S, govde);
  const sonuclar = S.map((p, i) => ({ ...cozumleSayfa(p, i + 1, B, atilanlar[i]), atilan: [...atilanlar[i]] }));
  // belge düzeyi: başlık düzeyleri ve sayfa sınırını aşan paragrafların birleştirilmesi
  const basliklar = sonuclar.filter(s => s.durum === "tamam").flatMap(s => s.bloklar.filter(b => b.tip === "baslik").map(b => (b.sayfa = s.no, b)));
  baslikDuzeyleri(basliklar);
  const akis = [], tablolar = []; let onceki = null;
  for (const s of sonuclar) {
    if (s.durum !== "tamam") { onceki = null; continue; }
    s.bloklar.forEach((b, k) => {
      const kopya = { ...b, sayfa: s.no };
      if (b.tip === "tablo") {
        const komsu = [s.bloklar[k - 1], s.bloklar[k + 1]].filter(x => x && x.tip === "paragraf" && TABLO_BASLIK.test(x.t));
        kopya.baslik = komsu.length ? komsu[0].t : null; tablolar.push(kopya);
      }
      if (b.tip === "paragraf" && onceki && onceki.tip === "paragraf" && onceki.sayfa === s.no - 1 && !b.girintili && k === 0 && !onceki.sonNokta) {
        onceki.t = /[a-zçğıöşüâîû]\s?[-‐­]$/i.test(onceki.t) && /^[a-zçğıöşüâîû]/.test(b.t) ? onceki.t.replace(/\s?[-‐­]$/, "") + b.t : onceki.t + " " + b.t; onceki.sonNokta = b.sonNokta; onceki.sayfaSonu = s.no; return; }
      akis.push(kopya); onceki = akis[akis.length - 1];
    });
  }
  const nedenler = {}; for (const s of sonuclar.filter(s => s.durum !== "tamam")) nedenler[s.neden] = (nedenler[s.neden] || 0) + 1;
  return { surum: CEKIRDEK_SURUM, govde, sayfalar: sonuclar, akis, tablolar, basliklar: akis.filter(b => b.tip === "baslik"),
    ozet: { toplam: sonuclar.length, tamam: sonuclar.filter(s => s.durum === "tamam").length, orijinal: sonuclar.filter(s => s.durum !== "tamam").length, nedenler } };
}
