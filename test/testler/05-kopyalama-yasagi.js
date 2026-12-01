// Etik kural: yayıncısı kopyalamaya izin vermeyen PDF'ten alıntı hiçbir yere gitmemeli. İzin veren PDF'ten paylaşılabilmeli.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { yeniOturum, ac, bekle, Sonuc, guvenli, araclariAc, kutuyaSurukle, pdfSayfaSayisi, aracSec, ekler } from "../yardimci/ortam.js";

async function isaretleVeAcPaylas(sayfa, dosya) {
  await ac(sayfa, dosya);
  await araclariAc(sayfa);
  await aracSec(sayfa, "#toolHl"); await kutuyaSurukle(sayfa, 190);
  await aracSec(sayfa, "#toolNotes"); await bekle(800);
  await sayfa.click("#nShare"); await bekle(900);
  const m = ((await ekler(sayfa))[0] || { marks: [] }).marks[0];
  return m && m.s ? m.s.split(/\s+/).slice(0, 2).join(" ") : "";   // işaretlenen metnin ilk iki kelimesi (aranacak iz)
}
const gonderPenceresi = sayfa => sayfa.evaluate(() => document.getElementById("send").innerText);

export default async function ({ tr, url }) {
  const s = new Sonuc();

  await guvenli(s, "yasak:uyari", "koruma", "Kopyalama yasaklı PDF: alıntı paylaşılamaz", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
      const iz = await isaretleVeAcPaylas(sayfa, "roman-kopyalama-yasak.pdf");
      s.kayit("yasak:iz-var", "koruma", "Yasaklı PDF testinde aranacak alıntı izi alınabildi (testin boşuna geçmediğinin güvencesi)", iz.length > 3, "iz=" + iz);
      const p = await gonderPenceresi(sayfa);
      s.kayit("yasak:paylasim-engeli", "koruma", "Paylaşım penceresi alıntıyı reddeder ve nedenini söyler", /kopyalamaya izin vermiyor/.test(p) && !p.includes(iz), p.replace(/\n+/g, " | ").slice(0, 200));
      const dugmeler = await sayfa.locator("#send button").allTextContents();
      s.kayit("yasak:dugme-yok", "koruma", "Gönder / Kopyala / Word düğmeleri sunulmaz", !dugmeler.some(t => /Kopyala|Gönder|Word|Paylaş/i.test(t)), dugmeler.join(","));
      const pano = await sayfa.evaluate(() => navigator.clipboard.readText()).catch(() => "");
      s.kayit("yasak:pano", "koruma", "Pano alıntı metnini içermez", !pano.includes(iz), "pano=" + JSON.stringify(pano).slice(0, 80));
    } finally { await ctx.close(); }
  });

  await guvenli(s, "serbest:paylas", "koruma", "Kopyalamaya izin veren PDF: alıntı paylaşım listesinde görünür", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      const iz = await isaretleVeAcPaylas(sayfa, "roman.pdf");
      const p = await gonderPenceresi(sayfa);
      s.kayit("serbest:liste", "koruma", "İzinli PDF'te paylaşım penceresi alıntıyı listeler", p.includes(iz) && !/kopyalamaya izin vermiyor/.test(p), p.replace(/\n+/g, " | ").slice(0, 240));
      const dugmeler = await sayfa.locator("#send button").allTextContents();
      s.kayit("serbest:dugme", "koruma", "Kopyala/Gönder ve Word seçenekleri sunulur", dugmeler.some(t => /Word/i.test(t)) && dugmeler.some(t => /Kopyala|Gönder|Paylaş/i.test(t)), dugmeler.join(","));
      // Word dosyası alıntıyı içeriyor mu
      await sayfa.locator("#send button", { hasText: /Word/ }).first().click().catch(() => {});
      const indirme = sayfa.waitForEvent("download", { timeout: 8000 }).catch(() => null);
      await sayfa.locator("#send button", { hasText: /^İndir$/ }).first().click({ timeout: 6000 }).catch(() => {});
      const d = await indirme;
      if (d) {
        const yol = path.join(os.tmpdir(), "bsofya-test-" + Date.now() + ".docx"); await d.saveAs(yol);
        const xml = execFileSync("python3", ["-I", "-c", "import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read('word/document.xml').decode('utf8'))", yol]).toString();
        fs.rmSync(yol, { force: true });
        s.kayit("serbest:word", "koruma", "İzinli PDF'ten üretilen Word dosyası alıntıyı içerir", xml.includes(iz), "iz=" + iz + ", dosya=" + d.suggestedFilename());
      } else s.yapilamadi("serbest:word", "koruma", "İzinli PDF'ten üretilen Word dosyası alıntıyı içerir", "Word indirmesi yakalanamadı");
    } finally { await ctx.close(); }
  });

  await guvenli(s, "yasak:word", "koruma", "Kopyalama yasaklı PDF'te Word dışa aktarma alıntı içermez, notları içerebilir", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman-kopyalama-yasak.pdf");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolHl"); await kutuyaSurukle(sayfa, 190);
      const iz = (((await ekler(sayfa))[0] || { marks: [] }).marks[0] || { s: "" }).s.split(/\s+/).slice(0, 2).join(" ");
      await aracSec(sayfa, "#toolNotes"); await bekle(800);
      await sayfa.fill("#nText", "kendi notum"); await bekle(800);
      await sayfa.click("#nShare"); await bekle(900);
      const p = await gonderPenceresi(sayfa);
      const dugmeler = await sayfa.locator("#send button").allTextContents();
      const word = dugmeler.some(t => /Word/i.test(t));
      let xml = "";
      if (word) {
        await sayfa.locator("#send button", { hasText: /Word/ }).first().click();
        const indirme = sayfa.waitForEvent("download", { timeout: 8000 }).catch(() => null);
        await sayfa.locator("#send button", { hasText: /^İndir$/ }).first().click({ timeout: 6000 }).catch(() => {});
        const d = await indirme;
        if (d) { const yol = path.join(os.tmpdir(), "bsofya-test-" + Date.now() + ".docx"); await d.saveAs(yol);
          xml = execFileSync("python3", ["-I", "-c", "import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read('word/document.xml').decode('utf8'))", yol]).toString(); fs.rmSync(yol, { force: true }); }
      }
      s.kayit("yasak:word-sizinti", "koruma", "Yasaklı PDF'ten alıntı Word dosyasına sızmaz", iz.length > 3 && !xml.includes(iz) && !p.includes(iz), `Word düğmesi var mı=${word}, notlar paylaşılabilir mi: ${/kendi notum|Notların/.test(p) || /kendi notum/.test(xml)}; mesaj=${p.replace(/\n+/g, " | ").slice(0, 160)}`);
    } finally { await ctx.close(); }
  });
  return s;
}
