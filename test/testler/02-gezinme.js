// Sayfa gezinme ve okuma ilerlemesi: kapatıp açınca, sayfayı yenileyince kaldığın yerde mi?
import { yeniOturum, ac, bekle, Sonuc, guvenli, pdfSayfaSayisi, sayfaNo, sayfayaGit, kitaplığaDon, raftanAc } from "../yardimci/ortam.js";

export default async function ({ tr, url }) {
  const s = new Sonuc();

  await guvenli(s, "gezinme:pdf", "koruma", "PDF'te sayfa gezinme", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman.pdf");
      const gercek = pdfSayfaSayisi("roman.pdf");
      const toplam = Number((await sayfa.textContent("#pageTotal")).replace(/\D/g, ""));
      s.kayit("gezinme:sayfa-sayisi", "koruma", "Sayfa sayısı PDF'in gerçek sayfa sayısıyla aynı", toplam === gercek, `uygulama=${toplam}, pdf=${gercek}`);
      s.kayit("gezinme:ilk-sayfa", "koruma", "Yeni kitap 1. sayfada açılır", (await sayfaNo(sayfa)) === 1);
      await sayfa.keyboard.press("ArrowRight"); await bekle(1800);
      s.kayit("gezinme:ileri", "koruma", "Sağ ok / ileri sayfayı 2 yapar", (await sayfaNo(sayfa)) === 2, "sayfa=" + await sayfaNo(sayfa));
      await sayfa.keyboard.press("ArrowLeft"); await bekle(1800);
      s.kayit("gezinme:geri", "koruma", "Sol ok / geri sayfayı 1'e döndürür", (await sayfaNo(sayfa)) === 1, "sayfa=" + await sayfaNo(sayfa));
      await sayfayaGit(sayfa, 5);
      s.kayit("gezinme:git", "koruma", "Sayfa numarası yazınca o sayfaya gider", (await sayfaNo(sayfa)) === 5, "sayfa=" + await sayfaNo(sayfa));
      await sayfayaGit(sayfa, toplam);
      s.kayit("gezinme:son", "koruma", "Son sayfaya gidilir", (await sayfaNo(sayfa)) === toplam, "sayfa=" + await sayfaNo(sayfa));
      await sayfa.keyboard.press("ArrowRight"); await bekle(1200);
      s.kayit("gezinme:son-asma", "koruma", "Son sayfadan ileri gidilmez", (await sayfaNo(sayfa)) === toplam);
      await sayfayaGit(sayfa, 1); await sayfa.keyboard.press("ArrowLeft"); await bekle(1200);
      s.kayit("gezinme:ilk-asma", "koruma", "İlk sayfadan geri gidilmez", (await sayfaNo(sayfa)) === 1);
    } finally { await ctx.close(); }
  });

  for (const [dosya, ad] of [["roman.pdf", "PDF"], ["roman.epub", "EPUB"], ["roman.docx", "Word"], ["roman.txt", "TXT"], ["cizgi-roman.cbz", "CBZ"]]) {
    await guvenli(s, "ilerleme:" + dosya, "koruma", `${ad}: okuma ilerlemesi korunur`, async () => {
      const { sayfa, ctx } = await yeniOturum(tr, url);
      try {
        await ac(sayfa, dosya);
        const toplam = Number((await sayfa.textContent("#pageTotal")).replace(/\D/g, ""));
        const hedef = Math.min(3, toplam);
        await sayfayaGit(sayfa, hedef);
        const once = await sayfaNo(sayfa);
        await kitaplığaDon(sayfa);
        const baslik = (await sayfa.locator(".vol").first().getAttribute("aria-label")).split(",")[0];
        await raftanAc(sayfa, baslik);
        const sonra = await sayfaNo(sayfa);
        s.kayit("ilerleme:kapat-ac:" + dosya, "koruma", `${ad}: kapatıp açınca kaldığı sayfa`, once === hedef && sonra === once, `gidilen=${hedef}, kapatmadan önce=${once}, açınca=${sonra}`);
        // sayfayı yenile (uygulama baştan yüklenir, veri aynı tarayıcı depolarında)
        await sayfa.reload(); await sayfa.waitForSelector("#btnPick"); await bekle(1500);
        const etiket = await sayfa.locator(".vol").first().getAttribute("aria-label");
        await raftanAc(sayfa, baslik);
        const yenile = await sayfaNo(sayfa);
        s.kayit("ilerleme:yenile:" + dosya, "koruma", `${ad}: sayfa yenilenince kaldığı sayfa`, yenile === hedef, `beklenen=${hedef}, açınca=${yenile}, raf="${etiket}"`);
      } finally { await ctx.close(); }
    });
  }
  return s;
}
