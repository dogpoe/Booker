// Tohumlu rastgele sayı ve özgün (tekrarsız) Türkçe cümle üretici: sınama belgeleri her çalıştırmada AYNI üretilir.
export function rng(tohum) { let a = tohum >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const KELIME = "su çark değirmen nehir köy yol taş kapı bahçe sabah akşam gece rüzgâr bulut çocuk büyük eski yeni uzun kısa sessiz ağır hafif derin yüksek soğuk sıcak kuyu çeşme köprü dağ ova çayır orman tarla ev avlu duvar çatı pencere ışık gölge yağmur kar sis toprak ateş duman ses şarkı türkü hikâye yolcu muhtar komşu misafir pazar mevsim yaz kış bahar güz hasat tohum buğday arpa meyve ağaç yaprak dal kök çiçek kuş balık at inek koyun keçi sürü çoban yayla göl dere bent ırmak vadi tepe patika sokak meydan cami okul fırın dükkân tezgâh sepet küfe testi çömlek kilim halı soba mum lamba defter kalem kitap mektup haber söz dua yemin umut korku öfke sevinç yorgunluk bekleyiş dönüş ayrılık kavuşma düşünce hatıra rüya uyanış karanlık aydınlık sabır merak inanç alışkanlık değişim yıkım onarım yapı usta çırak emek karşılık borç armağan pay ortak ayrı birlikte yalnız önce sonra hâlâ yine bazen çoğu hiçbir".split(" ");
const ILGEC = ["ve", "ama", "çünkü", "ancak", "oysa", "üstelik", "fakat", "belki", "hem", "yine de"];
export function uretici(tohum) {
  const r = rng(tohum), al = d => d[Math.floor(r() * d.length)], kullanilan = new Set();
  const cumle = () => { for (let d = 0; d < 20; d++) { const n = 7 + Math.floor(r() * 9), k = []; for (let i = 0; i < n; i++) k.push(i > 0 && i % 6 === 0 && r() < .5 ? al(ILGEC) : al(KELIME)); let s = k.join(" "); s = s[0].toLocaleUpperCase("tr") + s.slice(1) + (r() < .12 ? "?" : "."); if (!kullanilan.has(s)) { kullanilan.add(s); return s; } } return "Nokta."; };
  const paragraf = (min = 3, max = 7) => Array.from({ length: min + Math.floor(r() * (max - min + 1)) }, cumle).join(" ");
  const kisa = (min = 2, max = 5) => { const n = min + Math.floor(r() * (max - min + 1)), k = Array.from({ length: n }, () => al(KELIME)); const s = k.join(" "); return s[0].toLocaleUpperCase("tr") + s.slice(1); };
  const sayi = (a = 1000, b = 99999) => String(a + Math.floor(r() * (b - a)));   // tekrarsız kalması beklenen sayılar
  const sayilar = new Set(), benzersizSayi = () => { for (;;) { const s = sayi(); if (!sayilar.has(s)) { sayilar.add(s); return s; } } };
  return { r, al, cumle, paragraf, kisa, benzersizSayi };
}
