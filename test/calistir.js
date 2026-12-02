// Tüm testleri çalıştırır. Kullanım: node test/calistir.js [--tekrar N] [--yalniz 03] [--yaz]
// --yaz: sonucu test/temel-cizgi/sonuc.json ve sonuc.md dosyalarına kaydeder (Aşama 0 kaydı).
import fs from "node:fs";
import path from "node:path";
import { chromium, sunucuBaslat, kok, temelCizgi } from "./yardimci/ortam.js";

const arg = process.argv.slice(2);
const al = ad => { const i = arg.indexOf(ad); return i >= 0 ? arg[i + 1] : null; };
const tekrar = Number(al("--tekrar") || 1), yalniz = al("--yalniz"), yaz = arg.includes("--yaz");
const dir = path.join(kok, "test", "testler");
const dosyalar = fs.readdirSync(dir).filter(f => f.endsWith(".js") && (!yalniz || f.startsWith(yalniz))).sort();

// Bugünkü sürümde var olduğu ölçülmüş GERÇEK hatalar: "koruma" testi kalırsa burada listelenmişse "bilinen-hata" sayılır (kapıyı kırmaz)
const bilinenYol = path.join(temelCizgi, "bilinen-hatalar.json");
const bilinen = fs.existsSync(bilinenYol) ? JSON.parse(fs.readFileSync(bilinenYol, "utf8")) : {};
const sv = await sunucuBaslat();
const tr = await chromium.launch();
const turlar = [];
for (let t = 0; t < tekrar; t++) {
  const liste = [];
  for (const f of dosyalar) {
    const t0 = Date.now();
    try { const m = await import(path.join(dir, f)); const s = await m.default({ tr, url: sv.url, temelCizgi, yaz: yaz && t === 0 }); liste.push(...s.liste); }
    catch (e) { liste.push({ id: f, grup: "koruma", ad: "test dosyası çöktü", durum: "test-hatası", ayrinti: String(e.stack || e).split("\n").slice(0, 3).join(" | ") }); }
    console.log(`  ${f} (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);
  }
  for (const r of liste) if (r.grup === "koruma" && r.durum === "kaldı" && bilinen[r.id]) { r.grup = "bilinen-hata"; r.not = bilinen[r.id]; }
  turlar.push(liste);
}
await tr.close(); await sv.kapat();

// tekrarlarda tutarsız sonuç = kararsız (flaky) test
const ilk = turlar[0], kararsiz = new Set();
for (const t of turlar.slice(1)) for (const r of t) { const o = ilk.find(x => x.id === r.id); if (o && o.durum !== r.durum) kararsiz.add(r.id); }
const sayim = (l, g, d) => l.filter(r => r.grup === g && r.durum === d).length;
const ozet = {
  tarih: new Date().toISOString(), tekrar, kararsiz: [...kararsiz],
  koruma: { geçti: sayim(ilk, "koruma", "geçti"), kaldı: sayim(ilk, "koruma", "kaldı"), "test-hatası": sayim(ilk, "koruma", "test-hatası"), yapılamadı: sayim(ilk, "koruma", "yapılamadı") },
  "bilinen-hata": { kaldı: ilk.filter(r => r.grup === "bilinen-hata").length },
  hedef: { geçti: sayim(ilk, "hedef", "geçti"), kaldı: sayim(ilk, "hedef", "kaldı"), "test-hatası": sayim(ilk, "hedef", "test-hatası"), yapılamadı: sayim(ilk, "hedef", "yapılamadı") }
};
console.log("\n=== ÖZET ===\n" + JSON.stringify(ozet, null, 1));
for (const r of ilk.filter(r => r.durum !== "geçti")) console.log(`[${r.grup}] ${r.durum.toUpperCase()} ${r.id}: ${r.ad}${r.ayrinti ? "\n      → " + r.ayrinti.slice(0, 300) : ""}`);
if (kararsiz.size) console.log("\nKARARSIZ (tekrarlarda farklı çıktı):", [...kararsiz].join(", "));
if (yaz) {
  fs.mkdirSync(temelCizgi, { recursive: true });
  fs.writeFileSync(path.join(temelCizgi, "sonuc.json"), JSON.stringify({ ozet, sonuclar: ilk }, null, 1));
}
process.exitCode = ozet.koruma.kaldı || ozet.koruma["test-hatası"] ? 1 : 0;
