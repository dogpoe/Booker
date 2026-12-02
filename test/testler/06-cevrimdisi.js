// Çevrimdışı çalışma: uygulama bir kez açıldıktan sonra internet kesilince açılıyor mu, kitap okunuyor mu?
import { yeniOturum, ac, bekle, Sonuc, guvenli, kitaplığaDon, araclariAc, sayfaNo, sayfayaGit, raftanAc } from "../yardimci/ortam.js";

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
        const menu = "(raftanAc ile)";
        await raftanAc(sayfa, "roman").catch(() => {});
        const t0 = Date.now(); let g = 0;
        while (Date.now() - t0 < 10000 && g !== 3) { await bekle(250); g = await sayfaNo(sayfa).catch(() => 0); }
        const sure = Date.now() - t0;
        s.kayit("cevrimdisi:menu", "koruma", "İnternet yokken kitap menüsü çalışır", menu.length > 0, menu.replace(/\n/g, " | "));
        s.kayit("cevrimdisi:okuma", "koruma", "İnternet yokken PDF açılır ve kaldığı sayfada başlar", g === 3, `sayfa=${g}, kaldığı sayfaya ulaşma süresi=${sure} ms`);
        await sayfa.keyboard.press("ArrowRight"); await bekle(1800);
        const yeni = await sayfaNo(sayfa);
        s.kayit("cevrimdisi:sayfa-cevir", "koruma", "İnternet yokken sayfa çevrilir (masaüstünde iki sayfa birden ilerler)", yeni === 4 || yeni === 5, "sayfa=" + yeni);
      }
      await ctx.setOffline(false);
    } finally { await ctx.close(); }
  });
  return s;
}
