// Ölçü fonksiyonları: çıkarılan metin, doğru cevapla (icerik.js) karşılaştırılır.
export const norm = s => String(s).toLowerCase().replace(/­/g, "").replace(/\s+/g, " ").trim();
export const kelimeler = s => String(s).toLowerCase().replace(/­/g, "").replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);

// Çoklu küme farkı: doğruda olup çıkarılanda olmayan (eksik) ve çıkarılanda olup doğruda olmayan (fazla) kelimeler
export function kelimeFarki(dogru, cikan) {
  const say = l => { const m = new Map(); for (const k of l) m.set(k, (m.get(k) || 0) + 1); return m; };
  const d = say(dogru), c = say(cikan), eksik = [], fazla = [];
  for (const [k, n] of d) { const f = n - (c.get(k) || 0); if (f > 0) eksik.push(k + (f > 1 ? "×" + f : "")); }
  for (const [k, n] of c) { const f = n - (d.get(k) || 0); if (f > 0) fazla.push(k + (f > 1 ? "×" + f : "")); }
  return { eksik, fazla };
}

// Doğru cevaptan beklenen birimler
export function beklenen(b) {
  const basliklar = b.bloklar.filter(x => x.t === "baslik");
  const paragraflar = b.bloklar.filter(x => x.t === "paragraf" && x.h === "yasli");
  const dizeler = b.bloklar.filter(x => x.t === "dize").flatMap(x => x.satirlar.filter(s => s.trim()).map(s => s.trim()));
  const tumKelimeler = kelimeler(b.bloklar.flatMap(x => x.t === "dize" ? x.satirlar : [x.t === "dipnot" ? x.m : x.m]).join(" "));
  return { basliklar, paragraflar, dizeler, tumKelimeler };
}

// Çıkarılan paragraf listesinden ölçüler
export function olc(b, paras) {
  const be = beklenen(b);
  const metin = paras.map(p => p.t).join(" ");
  const { eksik, fazla } = kelimeFarki(be.tumKelimeler, kelimeler(metin));
  const normPar = paras.map(p => ({ ...p, n: norm(p.t) }));
  const baslikBulunan = be.basliklar.filter(h => normPar.some(p => p.c === "h" && p.n === norm(h.m)));
  const paragrafBulunan = be.paragraflar.filter(h => normPar.some(p => p.c !== "h" && p.n === norm(h.m)));
  const dizeBulunan = be.dizeler.filter(d => normPar.some(p => p.n === norm(d)));
  const yanlisBaslik = normPar.filter(p => p.c === "h" && !be.basliklar.some(h => norm(h.m) === p.n)).map(p => p.t.slice(0, 40));
  const alanlar = new Set(); for (const p of paras) for (const k of Object.keys(p)) alanlar.add(k);
  return { be, eksik, fazla, baslikBulunan: baslikBulunan.length, baslikToplam: be.basliklar.length, paragrafBulunan: paragrafBulunan.length, paragrafToplam: be.paragraflar.length,
    dizeBulunan: dizeBulunan.length, dizeToplam: be.dizeler.length, yanlisBaslik, alanlar: [...alanlar].sort(), paragrafSayisi: paras.length };
}
