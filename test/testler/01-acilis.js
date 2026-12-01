// Her biçim açılıyor mu? Bozuk / desteklenmeyen dosyalarda uygulama çökmeden haber veriyor mu?
import fs from "node:fs";
import path from "node:path";
import { yeniOturum, ac, belgeEkle, bekle, Sonuc, guvenli, belgeDizini, idbOku } from "../yardimci/ortam.js";

const ACILACAKLAR = [
  ["roman.pdf", "PDF (roman)"], ["makale.pdf", "PDF (makale)"], ["makale-iki-sutun.pdf", "PDF (iki sütun)"], ["siir.pdf", "PDF (şiir)"],
  ["taranmis.pdf", "PDF (taranmış, yalnız resim)"], ["roman-kopyalama-yasak.pdf", "PDF (kopyalama yasaklı)"],
  ["roman.epub", "EPUB"], ["roman.docx", "Word (.docx)"], ["roman.odt", "ODT"], ["roman.txt", "TXT"], ["cizgi-roman.cbz", "CBZ (çizgi roman)"]
];

export default async function ({ tr, url }) {
  const s = new Sonuc();
  for (const [dosya, ad] of ACILACAKLAR) {
    await guvenli(s, "acilis:" + dosya, "koruma", ad + " açılır", async () => {
      const { sayfa, ctx, hatalar } = await yeniOturum(tr, url);
      try {
        await ac(sayfa, dosya);
        const baslik = (await sayfa.textContent("#bookTitle")).trim();
        const toplam = Number((await sayfa.textContent("#pageTotal")).replace(/\D/g, ""));
        s.kayit("acilis:" + dosya, "koruma", ad + " açılır", baslik && toplam > 0 && !hatalar.length,
          `başlık="${baslik}", sayfa=${toplam}${hatalar.length ? ", hata=" + hatalar.join(" ; ") : ""}`);
      } finally { await ctx.close(); }
    });
  }

  // CBR: RAR dosyası üretilemiyor (ortamda RAR yazıcı yok)
  const cbr = path.join(belgeDizini, "cizgi-roman.cbr");
  if (fs.existsSync(cbr)) {
    await guvenli(s, "acilis:cbr", "koruma", "CBR açılır", async () => {
      const { sayfa, ctx, hatalar } = await yeniOturum(tr, url);
      try { await ac(sayfa, "cizgi-roman.cbr"); s.kayit("acilis:cbr", "koruma", "CBR açılır", !hatalar.length, hatalar.join(";")); } finally { await ctx.close(); }
    });
  } else s.yapilamadi("acilis:cbr", "koruma", "CBR açılır", "Ortamda RAR dosyası üretilemiyor; telifsiz küçük bir .cbr örneği gerekli (test/belgeler/cikti/cizgi-roman.cbr)");

  // Bozuk ve desteklenmeyen dosyalar: çökmemeli, kullanıcıya haber vermeli, rafa kırık kayıt eklememeli
  const gecici = fs.mkdtempSync(path.join(path.dirname(belgeDizini), "gecici-"));
  try {
    const kotu = [["bozuk.pdf", Buffer.from("bu bir pdf degil")], ["bozuk.epub", Buffer.from("zip degil")], ["bozuk.docx", Buffer.from("PK\x03\x04bozuk")],
      ["eski.doc", Buffer.from("eski word")], ["bilinmeyen.xyz", Buffer.from("x")], ["bos.txt", Buffer.from("")]];
    for (const [ad, veri] of kotu) {
      fs.writeFileSync(path.join(gecici, ad), veri);
      await guvenli(s, "bozuk:" + ad, "koruma", `Bozuk/desteklenmeyen dosya (${ad}) çökertmez, haber verir`, async () => {
        const { sayfa, ctx, hatalar } = await yeniOturum(tr, url);
        try {
          await sayfa.setInputFiles("#file", path.join(gecici, ad)); await bekle(3500);
          const toast = await sayfa.evaluate(() => document.getElementById("toast").innerText);
          const kitaplar = (await idbOku(sayfa, "books")).length;
          const okuyucuAcik = await sayfa.evaluate(() => !document.getElementById("reader").hidden);
          s.kayit("bozuk:" + ad, "koruma", `Bozuk/desteklenmeyen dosya (${ad}) çökertmez, haber verir`, !okuyucuAcik && kitaplar === 0 && /açılam|bulunamad|desteklen|hazırlan/i.test(toast) && !hatalar.some(h => /pageerror/.test(h)),
            `mesaj="${toast.replace(/\n/g, " ")}", kayıtlı kitap=${kitaplar}, okuyucu açık=${okuyucuAcik}`);
        } finally { await ctx.close(); }
      });
    }
  } finally { fs.rmSync(gecici, { recursive: true, force: true }); }
  return s;
}
