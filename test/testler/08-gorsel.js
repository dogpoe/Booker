// Görsel kayıt: ekranlar --yaz ile temel-cizgi/ekran/ klasörüne kaydedilir; sonraki çalıştırmalar kayıtla piksel piksel karşılaştırır.
// Tasarım, renk, yazı tipi, yerleşim ve okuma ekranının görünümü değişirse burada fark çıkar.
import fs from "node:fs";
import path from "node:path";
import { yeniOturum, ac, bekle, Sonuc, guvenli, yuzSec, boyutSec, araclariAc, kutuyaSurukle, kitaplığaDon, pikselFarki, aracSec, tikla } from "../yardimci/ortam.js";

const ESIK = 0.002;   // piksellerin en çok %0,2'si farklı olabilir (yazı kenarı yumuşatma farkları için)

export default async function ({ tr, url, temelCizgi, yaz }) {
  const s = new Sonuc();
  const klasor = path.join(temelCizgi, "ekran"); fs.mkdirSync(klasor, { recursive: true });

  async function cek(sayfa, ad) {
    await bekle(700);
    // bildirim (toast) ekranda kalmışsa kaybolmasını bekle; zamanlamaya bağlı fark çıkmasın
    for (let w = 0; w < 40 && await sayfa.evaluate(() => { const t = document.getElementById("toast"); return !!t && !t.hidden && getComputedStyle(t).opacity !== "0" && t.innerText.trim() !== ""; }); w++) await bekle(250);
    await bekle(900);   // çubuk kayma animasyonları bitsin
    const png = await sayfa.screenshot({ type: "png" });
    const yol = path.join(klasor, ad + ".png");
    if (yaz || !fs.existsSync(yol)) { fs.writeFileSync(yol, png); s.kayit("gorsel:" + ad, "koruma", `Ekran: ${ad} (kayıt altına alındı)`, true, yaz ? "temel çizgi yazıldı" : "temel çizgi yoktu, yazıldı"); return; }
    const f = await pikselFarki(tr, fs.readFileSync(yol), png);
    s.kayit("gorsel:" + ad, "koruma", `Ekran: ${ad} temel çizgiyle aynı`, f.oran <= ESIK, `fark oranı=%${(f.oran * 100).toFixed(3)} (${f.boyut})`);
    if (f.oran > ESIK) fs.writeFileSync(path.join(klasor, ad + ".YENI.png"), png);
  }

  await guvenli(s, "gorsel:masaustu", "koruma", "Masaüstü ekranları", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url, { telefon: false });
    try {
      await cek(sayfa, "masaustu-bos-raf");
      for (const d of ["roman.pdf", "siir.pdf", "roman.epub", "cizgi-roman.cbz"]) { await ac(sayfa, d); await kitaplığaDon(sayfa).catch(async () => { await sayfa.click("#btnLib"); await bekle(900); }); }
      await cek(sayfa, "masaustu-raf-4-kitap");
      await sayfa.click('[data-lib="liste"]'); await bekle(800);
      await cek(sayfa, "masaustu-liste");
      await sayfa.click("#btnTema"); await bekle(500); await cek(sayfa, "masaustu-tema-2"); await sayfa.click("#btnTema"); await bekle(300); await sayfa.click("#btnTema"); await bekle(500);
    } finally { await ctx.close(); }
  });

  await guvenli(s, "gorsel:telefon", "koruma", "Telefon ekranları", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await cek(sayfa, "telefon-bos-raf");
      await ac(sayfa, "roman.pdf");
      await cek(sayfa, "telefon-roman-orijinal-s1");
      await araclariAc(sayfa); await bekle(500);
      await cek(sayfa, "telefon-roman-orijinal-araclar");
      await aracSec(sayfa, "#toolHl"); await kutuyaSurukle(sayfa, 200);
      await cek(sayfa, "telefon-roman-isaretli");
      await aracSec(sayfa, "#toolNotes"); await bekle(900);
      await cek(sayfa, "telefon-notlar");
      await sayfa.click("#nClose"); await bekle(400);
      await araclariAc(sayfa); await tikla(sayfa, "#btnAa"); await bekle(500);
      await cek(sayfa, "telefon-ayar-paneli");
      await sayfa.keyboard.press("Escape"); await bekle(300);
      await yuzSec(sayfa, "literata"); await cek(sayfa, "telefon-roman-yazi-literata");
      await boyutSec(sayfa, 3); await cek(sayfa, "telefon-roman-yazi-cok-buyuk");
      await yuzSec(sayfa, "nunito"); await cek(sayfa, "telefon-roman-yazi-nunito-buyuk");
      await araclariAc(sayfa); await tikla(sayfa, "#btnAa"); await bekle(400); await tikla(sayfa, '[data-theme="gece"]'); await bekle(1200); await sayfa.keyboard.press("Escape"); await bekle(600);
      await cek(sayfa, "telefon-roman-gece");
    } finally { await ctx.close(); }
  });

  await guvenli(s, "gorsel:siir", "koruma", "Şiir ve makale yazı görünümü", async () => {
    for (const [d, ad] of [["siir.pdf", "siir"], ["makale.pdf", "makale"]]) {
      const { sayfa, ctx } = await yeniOturum(tr, url);
      try { await ac(sayfa, d); await cek(sayfa, `telefon-${ad}-orijinal`); await yuzSec(sayfa, "literata"); await cek(sayfa, `telefon-${ad}-yazi`); }
      finally { await ctx.close(); }
    }
  });
  return s;
}
