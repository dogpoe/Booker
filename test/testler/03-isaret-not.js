// Altını çizme, fosforlu kalem, not sayfası ve puan: kaydediliyor mu, kapatıp açınca duruyor mu?
import fs from "node:fs";
import path from "node:path";
import { yeniOturum, ac, bekle, Sonuc, guvenli, ekler, idbOku, araclariAc, kutuyaSurukle, yuzSec, kitaplığaDon, raftanAc, aracSec, pdfSayfaSayisi, belgeDizini, sayfayaGit } from "../yardimci/ortam.js";

const norm = s => String(s).toLowerCase().replace(/[\s­]+/g, " ").trim();

async function yenileVeAc(sayfa, ad) {
  await sayfa.reload(); await sayfa.waitForSelector("#btnPick"); await bekle(1200);
  await raftanAc(sayfa, ad);
}

export default async function ({ tr, url }) {
  const s = new Sonuc();
  const roman = norm(fs.readFileSync(path.join(belgeDizini, "roman.txt"), "utf8"));

  await guvenli(s, "isaret:pdf", "koruma", "Orijinal PDF'te fosforlu ve altını çizme", async () => {
    const { sayfa, ctx, hatalar } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman.pdf");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolHl"); await kutuyaSurukle(sayfa, 190);
      await aracSec(sayfa, "#toolUl"); await kutuyaSurukle(sayfa, 260);
      const e = (await ekler(sayfa))[0] || { marks: [] };
      const hl = e.marks.find(m => m.t === "hl"), ul = e.marks.find(m => m.t === "ul");
      s.kayit("isaret:hl-kayit", "koruma", "Fosforlu işaret kaydedilir", !!hl && hl.p === 1 && hl.r && hl.r.length > 0, JSON.stringify(hl || null).slice(0, 200));
      s.kayit("isaret:ul-kayit", "koruma", "Altı çizili işaret kaydedilir", !!ul && ul.p === 1 && ul.r && ul.r.length > 0, JSON.stringify(ul || null).slice(0, 200));
      s.kayit("isaret:metin-dogru", "koruma", "İşaretlenen metin kitabın gerçek metninden", !!hl && !!ul && roman.includes(norm(hl.s)) && roman.includes(norm(ul.s)), `hl="${hl && hl.s}", ul="${ul && ul.s}"`);
      s.kayit("isaret:konum", "koruma", "İşaret, sürüklenen satırın bulunduğu yükseklikte", !!hl && hl.r[0][1] > 0.1 && hl.r[0][3] < 0.5 && hl.r[0][3] - hl.r[0][1] < 0.08, JSON.stringify(hl && hl.r[0]));
      const once = JSON.stringify(e.marks.map(m => [m.p, m.t, m.s, m.r]));
      await yenileVeAc(sayfa, "roman");
      const e2 = (await ekler(sayfa))[0] || { marks: [] };
      s.kayit("isaret:kalici", "koruma", "İşaretler sayfa yenilenince aynen durur", JSON.stringify(e2.marks.map(m => [m.p, m.t, m.s, m.r])) === once, `önce ${e.marks.length}, sonra ${e2.marks.length}`);
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolNotes"); await bekle(800);
      const liste = await sayfa.evaluate(() => document.getElementById("nMarksHead").innerText);
      s.kayit("isaret:notlar-ekrani", "koruma", "İşaretler notlar ekranında listelenir", /2/.test(liste), liste);
      await sayfa.click("#nClose"); await bekle(400);
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolHl"); await aracSec(sayfa, "#toolUndo"); await bekle(700);
      const e3 = (await ekler(sayfa))[0];
      s.kayit("isaret:geri-al", "koruma", "Geri al son işareti kaldırır", e3.marks.length === 1, "işaret sayısı=" + e3.marks.length);
      s.kayit("isaret:hata-yok", "koruma", "İşaretleme sırasında konsol hatası yok", !hatalar.length, hatalar.join(" ; "));
    } finally { await ctx.close(); }
  });

  await guvenli(s, "isaret:yazi", "koruma", "Yazı görünümünde işaret, orijinal sayfaya eşlenir", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman.pdf");
      await yuzSec(sayfa, "literata");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolHl"); await kutuyaSurukle(sayfa, 330, -140, 120);
      const e = (await ekler(sayfa))[0] || { marks: [] };
      const m = e.marks[0];
      const toplam = pdfSayfaSayisi("roman.pdf");
      s.kayit("isaret:yazi-kayit", "koruma", "Yazı görünümünde işaret kaydedilir", !!m && !!m.s, JSON.stringify(m || null).slice(0, 220));
      s.kayit("isaret:yazi-sayfa", "koruma", "Yazı görünümündeki işaretin PDF sayfa numarası geçerli", !!m && m.p >= 1 && m.p <= toplam, "p=" + (m && m.p));
      s.kayit("isaret:yazi-metin", "koruma", "Yazı görünümünde işaretlenen metin gerçek metinden", !!m && roman.includes(norm(m.s)), `s="${m && m.s}"`);
      await yuzSec(sayfa, "orijinal");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolNotes"); await bekle(800);
      const satir = await sayfa.evaluate(() => document.getElementById("nMarks").innerText);
      s.kayit("isaret:yazi-orijinalde", "koruma", "Yazı görünümünde alınan işaret orijinal görünümde de listelenir", !!m && satir.includes(m.s.slice(0, 12)), satir.slice(0, 160));
    } finally { await ctx.close(); }
  });

  await guvenli(s, "not:yaz", "koruma", "Not sayfası yazılır ve kalıcıdır", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman.pdf");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolNotes"); await bekle(800);
      const metin = "Deneme notu: ğüşiöç İĞÜŞÖÇ — ikinci satır\nüçüncü satır";
      await sayfa.fill("#nText", metin); await bekle(900);
      await sayfa.click("#nClose"); await bekle(700);
      const n1 = ((await ekler(sayfa))[0] || { notes: [] }).notes;
      s.kayit("not:kayit", "koruma", "Yazılan not veritabanına kaydedilir", n1.length >= 1 && n1[0].text === metin, JSON.stringify(n1.map(x => x.text)).slice(0, 200));
      await yenileVeAc(sayfa, "roman");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolNotes"); await bekle(900);
      const geri = await sayfa.inputValue("#nText");
      s.kayit("not:kalici", "koruma", "Not, sayfa yenilenince notlar ekranında aynen durur (Türkçe karakter dahil)", geri === metin, geri);
      await sayfa.click("#nTabs >> text=+ Yeni sayfa"); await bekle(500);
      await sayfa.fill("#nText", "ikinci sayfa"); await bekle(900); await sayfa.click("#nClose"); await bekle(600);
      const n2 = ((await ekler(sayfa))[0] || { notes: [] }).notes;
      s.kayit("not:ikinci-sayfa", "koruma", "Birden çok not sayfası tutulur", n2.length === 2 && n2[0].text === metin, `sayfa sayısı=${n2.length}`);
    } finally { await ctx.close(); }
  });

  await guvenli(s, "puan", "koruma", "Puan ve his yüzü kaydedilir", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman.pdf");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolNotes"); await bekle(800);
      await sayfa.click("#nRate >> text=Puan ver"); await bekle(400);
      await sayfa.evaluate(() => { const i = document.querySelector("#nRate input[type=range]"); i.value = "8.5"; i.dispatchEvent(new Event("input", { bubbles: true })); });
      await sayfa.locator("#nRate .feel").nth(2).click(); await bekle(900);
      await sayfa.click("#nClose"); await bekle(500);
      const m = (await idbOku(sayfa, "raf"))[0];
      s.kayit("puan:kayit", "koruma", "Puan ve his yüzü raf kaydına yazılır", !!m && m.rating === 8.5 && m.feel === 3, JSON.stringify(m && { rating: m.rating, feel: m.feel }));
      await yenileVeAc(sayfa, "roman");
      await araclariAc(sayfa);
      await aracSec(sayfa, "#toolNotes"); await bekle(900);
      const deger = await sayfa.inputValue("#nRate input[type=range]").catch(() => null);
      s.kayit("puan:kalici", "koruma", "Puan sayfa yenilenince duruyor", deger === "8.5", "değer=" + deger);
    } finally { await ctx.close(); }
  });
  return s;
}
