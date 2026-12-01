// Çevrimdışı çalışma: uygulama bir kez açıldıktan sonra internet kesilince açılıyor mu, kitap okunuyor mu?
import { yeniOturum, ac, bekle, Sonuc, guvenli, kitaplığaDon, araclariAc, sayfaNo, sayfayaGit } from "../yardimci/ortam.js";

export default async function ({ tr, url }) {
  const s = new Sonuc();
  await guvenli(s, "cevrimdisi", "koruma", "Çevrimdışı çalışma", async () => {
    const { sayfa, ctx, hatalar } = await yeniOturum(tr, url, { telefon: false });
    try {
      const sw = await sayfa.evaluate(async () => { try { const r = await navigator.serviceWorker.ready; return !!r.active; } catch { return false; } });
      s.kayit("cevrimdisi:sw", "koruma", "Çevrimdışı önbellek (service worker) etkinleşir", sw);
      await bekle(2500);   // önbelleğe alma bitsin
      const onbellek = await sayfa.evaluate(async () => { const k = await caches.keys(); let n = 0; for (const a of k) n += (await (await caches.open(a)).keys()).length; return { anahtarlar: k, dosya: n }; });
      s.kayit("cevrimdisi:onbellek", "koruma", "Uygulama dosyaları önbelleğe alınır (40'tan fazla dosya)", onbellek.dosya >= 40, JSON.stringify(onbellek));
      await ac(sayfa, "roman.pdf"); await sayfayaGit(sayfa, 3); await kitaplığaDon(sayfa);
      await ac(sayfa, "roman.epub"); await kitaplığaDon(sayfa);

      await ctx.setOffline(true);
      await sayfa.reload({ waitUntil: "domcontentloaded" }).catch(e => { hatalar.push("yenileme: " + e.message); });
      const acildi = await sayfa.waitForSelector("#btnPick", { timeout: 8000 }).then(() => true).catch(() => false);
      s.kayit("cevrimdisi:acilis", "koruma", "İnternet yokken uygulama açılır", acildi, hatalar.join(" ; "));
      if (acildi) {
        await bekle(1500);
        const kitaplar = await sayfa.locator(".vol").count();
        s.kayit("cevrimdisi:raf", "koruma", "İnternet yokken raf ve kitaplar görünür", kitaplar === 2, "kitap sayısı=" + kitaplar);
        await sayfa.locator('.vol[aria-label^="roman,"]').first().click(); await bekle(500);
        if (await sayfa.evaluate(() => !document.getElementById("ask").hidden)) await sayfa.click("#ask >> text=/Okumaya|Devam/");
        await sayfa.waitForFunction(() => !document.getElementById("reader").hidden, null, { timeout: 8000 }).catch(() => {});
        await bekle(2000);
        s.kayit("cevrimdisi:okuma", "koruma", "İnternet yokken PDF açılır ve kaldığı sayfada başlar", (await sayfaNo(sayfa)) === 3, "sayfa=" + await sayfaNo(sayfa));
        await sayfa.keyboard.press("ArrowRight"); await bekle(1800);
        s.kayit("cevrimdisi:sayfa-cevir", "koruma", "İnternet yokken sayfa çevrilir", (await sayfaNo(sayfa)) === 4, "sayfa=" + await sayfaNo(sayfa));
      }
      await ctx.setOffline(false);
    } finally { await ctx.close(); }
  });
  return s;
}
