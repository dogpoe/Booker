// Etik kural: yayıncısı kopyalamaya izin vermeyen PDF'ten alıntı hiçbir yere gitmemeli. İzin veren PDF'ten paylaşılabilmeli.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { yeniOturum, ac, bekle, Sonuc, guvenli, araclariAc, kutuyaSurukle, pdfSayfaSayisi } from "../yardimci/ortam.js";

async function isaretleVeAcPaylas(sayfa, dosya) {
  await ac(sayfa, dosya);
  await araclariAc(sayfa);
  await sayfa.click("#toolHl"); await kutuyaSurukle(sayfa, 190);
  await sayfa.click("#toolNotes"); await bekle(800);
  await sayfa.click("#nShare"); await bekle(900);
}
const gonderPenceresi = sayfa => sayfa.evaluate(() => document.getElementById("send").innerText);

export default async function ({ tr, url }) {
  const s = new Sonuc();

  await guvenli(s, "yasak:uyari", "koruma", "Kopyalama yasaklı PDF: alıntı paylaşılamaz", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
      await isaretleVeAcPaylas(sayfa, "roman-kopyalama-yasak.pdf");
      const p = await gonderPenceresi(sayfa);
      s.kayit("yasak:paylasim-engeli", "koruma", "Paylaşım penceresi alıntıyı reddeder ve nedenini söyler", /kopyalamaya izin vermiyor/.test(p) && !/nehir/i.test(p), p.replace(/\n+/g, " | ").slice(0, 200));
      const dugmeler = await sayfa.locator("#send button").allTextContents();
      s.kayit("yasak:dugme-yok", "koruma", "Gönder / Kopyala / Word düğmeleri sunulmaz", !dugmeler.some(t => /Kopyala|Gönder|Word|Paylaş/i.test(t)), dugmeler.join(","));
      const pano = await sayfa.evaluate(() => navigator.clipboard.readText()).catch(() => "");
      s.kayit("yasak:pano", "koruma", "Pano alıntı metnini içermez", !/nehir/i.test(pano), "pano=" + JSON.stringify(pano).slice(0, 80));
    } finally { await ctx.close(); }
  });

  await guvenli(s, "serbest:paylas", "koruma", "Kopyalamaya izin veren PDF: alıntı paylaşım listesinde görünür", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await isaretleVeAcPaylas(sayfa, "roman.pdf");
      const p = await gonderPenceresi(sayfa);
      s.kayit("serbest:liste", "koruma", "İzinli PDF'te paylaşım penceresi alıntıyı listeler", /nehir|Fosforlu|Çizgi|Alıntı/i.test(p) && !/kopyalamaya izin vermiyor/.test(p), p.replace(/\n+/g, " | ").slice(0, 240));
      const dugmeler = await sayfa.locator("#send button").allTextContents();
      s.kayit("serbest:dugme", "koruma", "Kopyala/Gönder ve Word seçenekleri sunulur", dugmeler.some(t => /Word/i.test(t)) && dugmeler.some(t => /Kopyala|Gönder|Paylaş/i.test(t)), dugmeler.join(","));
      // Word dosyası alıntıyı içeriyor mu
      const indirme = sayfa.waitForEvent("download", { timeout: 8000 }).catch(() => null);
      await sayfa.locator("#send button", { hasText: /Word/ }).first().click().catch(() => {});
      const d = await indirme;
      if (d) {
        const yol = path.join(os.tmpdir(), "bsofya-test-" + Date.now() + ".docx"); await d.saveAs(yol);
        const xml = execFileSync("python3", ["-I", "-c", "import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read('word/document.xml').decode('utf8'))", yol]).toString();
        fs.rmSync(yol, { force: true });
        s.kayit("serbest:word", "koruma", "İzinli PDF'ten üretilen Word dosyası alıntıyı içerir", /nehir/.test(xml), "dosya=" + d.suggestedFilename());
      } else s.yapilamadi("serbest:word", "koruma", "İzinli PDF'ten üretilen Word dosyası alıntıyı içerir", "Word indirmesi yakalanamadı");
    } finally { await ctx.close(); }
  });

  await guvenli(s, "yasak:word", "koruma", "Kopyalama yasaklı PDF'te Word dışa aktarma alıntı içermez, notları içerebilir", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman-kopyalama-yasak.pdf");
      await araclariAc(sayfa);
      await sayfa.click("#toolHl"); await kutuyaSurukle(sayfa, 190);
      await sayfa.click("#toolNotes"); await bekle(800);
      await sayfa.fill("#nText", "kendi notum"); await bekle(800);
      await sayfa.click("#nShare"); await bekle(900);
      const p = await gonderPenceresi(sayfa);
      const dugmeler = await sayfa.locator("#send button").allTextContents();
      const word = dugmeler.some(t => /Word/i.test(t));
      let xml = "";
      if (word) {
        const indirme = sayfa.waitForEvent("download", { timeout: 8000 }).catch(() => null);
        await sayfa.locator("#send button", { hasText: /Word/ }).first().click();
        const d = await indirme;
        if (d) { const yol = path.join(os.tmpdir(), "bsofya-test-" + Date.now() + ".docx"); await d.saveAs(yol);
          xml = execFileSync("python3", ["-I", "-c", "import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read('word/document.xml').decode('utf8'))", yol]).toString(); fs.rmSync(yol, { force: true }); }
      }
      s.kayit("yasak:word-sizinti", "koruma", "Yasaklı PDF'ten alıntı Word dosyasına sızmaz", !/nehir/i.test(xml) && !/nehir/i.test(p), `Word düğmesi var mı=${word}, notlar paylaşılabilir mi: ${/kendi notum|Notların/.test(p) || /kendi notum/.test(xml)}; mesaj=${p.replace(/\n+/g, " | ").slice(0, 160)}`);
    } finally { await ctx.close(); }
  });
  return s;
}
