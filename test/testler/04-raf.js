// Kütüphane: raflar, durumlar, sürükleme, liste görünümü, ad düzenleme, kaldırma; kitap dosyasının bozulmadan saklanması.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { yeniOturum, ac, bekle, Sonuc, guvenli, idbOku, kitaplığaDon, belgeDizini } from "../yardimci/ortam.js";

const gruplar = sayfa => sayfa.evaluate(() => Object.fromEntries([...document.querySelectorAll(".case")].map(c => [c.dataset.group, [...c.querySelectorAll(".vol")].map(v => v.getAttribute("aria-label").split(",")[0])])));
async function yenile(sayfa) { await sayfa.reload(); await sayfa.waitForSelector("#btnPick"); await bekle(1500); }
const kitap = (sayfa, ad) => sayfa.locator(`.vol[aria-label^="${ad},"]`).first();

export default async function ({ tr, url }) {
  const s = new Sonuc();

  await guvenli(s, "raf", "koruma", "Raflar", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url, { telefon: false });
    try {
      for (const d of ["roman.pdf", "siir.pdf", "roman.epub"]) { await ac(sayfa, d); await kitaplığaDon(sayfa); }
      let g = await gruplar(sayfa);
      s.kayit("raf:yeni-kitaplar", "koruma", "Eklenen kitaplar 'Okuyorum' rafına girer", g.okunuyor.length === 3 && !g.sirada.length && !g.bitti.length, JSON.stringify(g));

      await kitap(sayfa, "siir").click(); await bekle(500);
      await sayfa.click("#ask >> text=Okunacaklara koy"); await bekle(700);
      g = await gruplar(sayfa);
      s.kayit("raf:menu-okunacak", "koruma", "Menüden 'Okunacaklara koy' kitabı taşır", g.sirada.includes("siir") && !g.okunuyor.includes("siir"), JSON.stringify(g));

      await kitap(sayfa, "roman").click(); await bekle(500);
      await sayfa.click("#ask >> text=Bitti olarak işaretle"); await bekle(700);
      g = await gruplar(sayfa);
      s.kayit("raf:menu-bitti", "koruma", "Menüden 'Bitti olarak işaretle' kitabı taşır", g.bitti.length === 1, JSON.stringify(g));

      // sürükle: 'Değirmenin Çarkı' (epub) → Okunacaklar
      const ad = (await gruplar(sayfa)).okunuyor[0];
      const b = await kitap(sayfa, ad).boundingBox(), h = await sayfa.locator('.case[data-group="sirada"]').boundingBox();
      await sayfa.mouse.move(b.x + 15, b.y + 70); await sayfa.mouse.down(); await bekle(900);
      await sayfa.mouse.move(h.x + 60, h.y + 60, { steps: 15 }); await bekle(300); await sayfa.mouse.up(); await bekle(900);
      g = await gruplar(sayfa);
      s.kayit("raf:surukle", "koruma", "Kitabı başka rafa sürükleyince durumu değişir", g.sirada.includes(ad), JSON.stringify(g));

      const once = JSON.stringify(g);
      await yenile(sayfa);
      s.kayit("raf:kalici", "koruma", "Raf düzeni sayfa yenilenince aynen durur", JSON.stringify(await gruplar(sayfa)) === once, JSON.stringify(await gruplar(sayfa)));

      await sayfa.click('[data-lib="liste"]'); await bekle(800);
      const satir = await sayfa.locator(".brow").count();
      s.kayit("raf:liste", "koruma", "Liste görünümü üç kitabı da gösterir", satir === 3, "satır=" + satir);
      await yenile(sayfa);
      s.kayit("raf:liste-kalici", "koruma", "Liste/raf tercihi yenilenince korunur", (await sayfa.locator(".brow").count()) === 3, "");
      await sayfa.click('[data-lib="raf"]'); await bekle(700);

      // ad düzenleme
      await kitap(sayfa, "siir").click(); await bekle(500);
      await sayfa.click("#ask >> text=Düzenle"); await bekle(500);
      await sayfa.fill("#editName", "Küçük Şiirler (düzenlendi)"); await sayfa.click("#editSave"); await bekle(900);
      s.kayit("raf:ad-duzenle", "koruma", "Kitabın adı düzenlenir", (await kitap(sayfa, "Küçük Şiirler (düzenlendi)").count()) === 1, JSON.stringify(await gruplar(sayfa)));
      await yenile(sayfa);
      s.kayit("raf:ad-kalici", "koruma", "Düzenlenen ad yenilenince durur", (await kitap(sayfa, "Küçük Şiirler (düzenlendi)").count()) === 1, "");

      // kaldır / geri getir
      await kitap(sayfa, "Küçük Şiirler (düzenlendi)").click(); await bekle(500);
      await sayfa.click("#ask >> text=Raftan kaldır"); await bekle(500);
      s.kayit("raf:kaldir", "koruma", "Raftan kaldırılan kitap raftan çıkar", (await kitap(sayfa, "Küçük Şiirler (düzenlendi)").count()) === 0, JSON.stringify(await gruplar(sayfa)));
      await sayfa.locator("#toast button").click({ timeout: 3000 }).catch(() => {}); await bekle(900);
      s.kayit("raf:geri-getir", "koruma", "'Geri getir' kitabı geri koyar", (await kitap(sayfa, "Küçük Şiirler (düzenlendi)").count()) === 1, JSON.stringify(await gruplar(sayfa)));
    } finally { await ctx.close(); }
  });

  // Masaüstünde çift tık kitabı açar: kaldığı yerden mi?
  await guvenli(s, "raf:cift-tik", "koruma", "Çift tık kitabı kaldığı yerden açar", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url, { telefon: false });
    try {
      await ac(sayfa, "roman.pdf"); await sayfa.fill("#pageInput", "3"); await sayfa.press("#pageInput", "Enter"); await bekle(1800);
      await kitaplığaDon(sayfa);
      await kitap(sayfa, "roman").dblclick(); await sayfa.waitForFunction(() => !document.getElementById("reader").hidden); await bekle(2500);
      const n = Number(await sayfa.inputValue("#pageInput"));
      s.kayit("raf:cift-tik", "koruma", "Çift tık kitabı kaldığı yerden açar", n === 3, "açılan sayfa=" + n + " (beklenen 3)");
    } finally { await ctx.close(); }
  });

  // Kitap dosyası bozulmadan, birebir saklanıyor mu?
  await guvenli(s, "dosya", "koruma", "Kitap dosyasının bütünlüğü", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url, { telefon: false });
    try {
      for (const d of ["roman.pdf", "roman.epub", "cizgi-roman.cbz"]) { await ac(sayfa, d); await kitaplığaDon(sayfa); }
      const kayitlar = await sayfa.evaluate(() => new Promise(res => { const r = indexedDB.open("sayfa-sayfa"); r.onsuccess = () => { const g = r.result.transaction("books").objectStore("books").getAll();
        g.onsuccess = async () => res(await Promise.all(g.result.map(async b => ({ kind: b.kind || "pdf", n: b.data ? b.data.byteLength : -1, sha: b.data ? [...new Uint8Array(await crypto.subtle.digest("SHA-256", b.data))].map(x => x.toString(16).padStart(2, "0")).join("") : null })))); } }));
      const sha = d => crypto.createHash("sha256").update(fs.readFileSync(path.join(belgeDizini, d))).digest("hex");
      for (const [d, tur] of [["roman.pdf", "pdf"], ["roman.epub", "epub"]]) {
        const k = kayitlar.find(x => x.sha === sha(d));
        s.kayit("dosya:birebir:" + d, "koruma", `${d} cihazda birebir aynı bayt olarak saklanır`, !!k, k ? "SHA-256 eşleşti" : `saklananlar: ${kayitlar.map(x => x.kind + ":" + x.n).join(", ")}`);
      }
      const cbz = kayitlar.find(x => x.kind === "pdf" && x.sha !== sha("roman.pdf"));
      s.kayit("dosya:cbz", "koruma", "Çizgi romandan üretilen kayıt var", !!cbz || kayitlar.length >= 3, `kayıtlar=${kayitlar.map(x => x.kind + ":" + x.n).join(", ")}`);
    } finally { await ctx.close(); }
  });
  return s;
}
