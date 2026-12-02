// Eski veri "altın kaydı": BUGÜNKÜ uygulamayla oluşturulmuş işaret, not ve puanlar saklanır; yeni motorun bunları bozmadığı bununla kanıtlanacak.
// Kullanım:  node test/r0/altin.js uret      → test/r0/altin/*.json (sentetik, git'e girer)
//            node test/r0/altin.js dogrula   → altın kaydı taze bir oturuma yükleyip işaretlerin aynı metne oturduğunu doğrular
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, sunucuBaslat, yeniOturum, ac, bekle, yuzSec, araclariAc, aracSec, kutuyaSurukle, kitaplığaDon, raftanAc, idbOku, belgeDizini } from "../yardimci/ortam.js";

const kok = path.dirname(fileURLToPath(import.meta.url)), altinDizin = path.join(kok, "altin"), r0 = path.join(kok, "cikti");
const kaynak = f => fs.existsSync(path.join(r0, f)) ? path.join(r0, f) : path.join(belgeDizini, f);
// [kaynak dosya, ad]; PDF'ler hem orijinal hem yazı görünümünde işaretlenir
const BELGELER = [["roman.pdf", "roman-pdf"], ["makale.pdf", "makale-pdf"], ["siir.pdf", "siir-pdf"], ["makale-iki-sutun-a4.pdf", "makale-iki-sutun-a4-pdf"], ["roman.epub", "roman-epub"], ["roman.docx", "roman-docx"]];
const mod = process.argv[2];
const segMetni = (m, paras) => (m.segs || []).map(([i, a, b]) => (paras[i] ? paras[i].t.slice(a, b) : "")).join(" ").replace(/\s+/g, " ").trim();
const nn = s => String(s).replace(/\s+/g, " ").trim();

async function tamam(sayfa, f) {
  await sayfa.setInputFiles("#file", kaynak(f));
  await sayfa.waitForFunction(() => { const r = document.getElementById("reader"), n = document.getElementById("pageTotal"); return r && !r.hidden && n && /\d/.test(n.textContent); }, null, { timeout: 20000 });
  await bekle(800);
}
const pdfMi = f => f.endsWith(".pdf");

async function uret(tr, url) {
  fs.mkdirSync(altinDizin, { recursive: true });
  for (const [f, ad] of BELGELER) {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await tamam(sayfa, f);
      if (pdfMi(f)) {   // orijinal görünümde fosforlu ve altı çizili
        await araclariAc(sayfa); await aracSec(sayfa, "#toolHl"); await kutuyaSurukle(sayfa, 190); await aracSec(sayfa, "#toolUl"); await kutuyaSurukle(sayfa, 260);
        await yuzSec(sayfa, "literata");
      }
      // yazı görünümünde fosforlu ve altı çizili (EPUB/Word zaten yazı görünümünde)
      for (const [arac, y] of [["#toolHl", 330], ["#toolUl", 400], ["#toolHl", 470]]) { await araclariAc(sayfa); await aracSec(sayfa, arac); await kutuyaSurukle(sayfa, y, -140, 120); }
      await araclariAc(sayfa); await aracSec(sayfa, "#toolNotes"); await bekle(800);
      await sayfa.fill("#nText", "Altın kayıt notu: ğüşiöç İĞÜŞÖÇ"); await bekle(700);
      await sayfa.click("#nRate >> text=Puan ver").catch(() => {}); await bekle(300);
      await sayfa.evaluate(() => { const i = document.querySelector("#nRate input[type=range]"); if (i) { i.value = "7.5"; i.dispatchEvent(new Event("input", { bubbles: true })); } });
      await sayfa.locator("#nRate .feel").nth(1).click().catch(() => {}); await bekle(800);
      await sayfa.click("#nClose"); await bekle(700);
      const veri = { ad, kaynak: f, tarih: new Date().toISOString(), ekler: await idbOku(sayfa, "ekler"), raf: await idbOku(sayfa, "raf"),
        kitap: (await idbOku(sayfa, "books")).map(b => ({ key: b.key, kind: b.kind || "pdf", name: b.name, pages: b.pages, textV: b.textV, text: b.text })),
        pos: await sayfa.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith("pos:")))) };
      const m = veri.ekler[0] ? veri.ekler[0].marks : [];
      fs.writeFileSync(path.join(altinDizin, ad + ".json"), JSON.stringify(veri));
      console.log(`  ${ad}: ${m.length} işaret (pdf ${m.filter(x => x.v === "pdf").length}, yazı ${m.filter(x => x.v === "yazi").length}), ${(veri.ekler[0] ? veri.ekler[0].notes : []).length} not sayfası, puan ${veri.raf[0] && veri.raf[0].rating}`);
    } finally { await ctx.close(); }
  }
}

async function dogrula(tr, url) {
  const sonuc = [];
  for (const [f, ad] of BELGELER) {
    const yol = path.join(altinDizin, ad + ".json"); if (!fs.existsSync(yol)) { console.log("  yok: " + ad); continue; }
    const G = JSON.parse(fs.readFileSync(yol, "utf8")), gk = G.kitap[0], ge = G.ekler[0];
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await tamam(sayfa, f); await kitaplığaDon(sayfa);
      // altın kaydı yükle: işaretler/notlar + ESKİ metin sürümü (yeni motor metni yeniden üretmek ve işaretleri eşlemek zorunda kalsın)
      await sayfa.evaluate(([ek, kit]) => new Promise(res => { const r = indexedDB.open("sayfa-sayfa"); r.onsuccess = () => { const db = r.result;
        const t = db.transaction(["ekler", "books"], "readwrite"); t.objectStore("ekler").put(ek);
        const g = t.objectStore("books").get(kit.key); g.onsuccess = () => { const b = g.result; if (b) { b.text = kit.text; b.textV = 1; t.objectStore("books").put(b); } };
        t.oncomplete = () => res(); }; }), [ge, gk]);
      await sayfa.reload(); await sayfa.waitForSelector("#btnPick"); await bekle(1200);
      const baslik = (await sayfa.locator(".vol").first().getAttribute("aria-label")).split(",")[0];
      await raftanAc(sayfa, baslik);
      if (pdfMi(f)) await yuzSec(sayfa, "literata");
      let yeni = null; for (let i = 0; i < 60; i++) { const b = (await idbOku(sayfa, "books")).find(x => x.text); if (b && (!pdfMi(f) || b.textV !== 1)) { yeni = b; break; } await bekle(500); }
      await bekle(1500);
      const ek = (await idbOku(sayfa, "ekler"))[0] || { marks: [] };
      const yazi = ge.marks.filter(m => m.v === "yazi"), pdf = ge.marks.filter(m => m.v === "pdf");
      let yaziDogru = 0; const yanlis = [];
      for (const m of yazi) { const y = ek.marks.find(x => x.id === m.id); const t = y && yeni ? segMetni(y, yeni.text) : ""; if (y && nn(t) === nn(m.s)) yaziDogru++; else yanlis.push({ s: m.s && m.s.slice(0, 30), bulunan: t.slice(0, 30) }); }
      const pdfAyni = pdf.filter(m => { const y = ek.marks.find(x => x.id === m.id); return y && JSON.stringify(y.r) === JSON.stringify(m.r) && y.s === m.s; }).length;
      const notAyni = (ge.notes || []).filter(n => (ek.notes || []).some(x => x.id === n.id && x.text === n.text)).length;
      const r = { ad, yazi: yazi.length, yaziDogru, pdf: pdf.length, pdfAyni, not: (ge.notes || []).length, notAyni, metinSurumu: yeni && yeni.textV, yanlis: yanlis.slice(0, 3) };
      sonuc.push(r); console.log(`  ${ad}: yazı işareti ${yaziDogru}/${yazi.length}, pdf işareti ${pdfAyni}/${pdf.length}, not ${notAyni}/${r.not}${yanlis.length ? "  YANLIŞ: " + JSON.stringify(yanlis.slice(0, 2)) : ""}`);
    } catch (e) { sonuc.push({ ad, hata: String(e.message).split("\n")[0] }); console.log(`  ${ad}: HATA ${String(e.message).split("\n")[0]}`); }
    finally { await ctx.close(); }
  }
  fs.mkdirSync(path.join(kok, "..", "temel-cizgi", "r0"), { recursive: true });
  fs.writeFileSync(path.join(kok, "..", "temel-cizgi", "r0", "altin-dogrulama.json"), JSON.stringify({ tarih: new Date().toISOString(), sonuc }, null, 1));
}

const sv = await sunucuBaslat(), tr = await chromium.launch();
try { if (mod === "uret") await uret(tr, sv.url); else if (mod === "dogrula") await dogrula(tr, sv.url); else console.log("kullanım: node test/r0/altin.js uret|dogrula"); } finally { await tr.close(); await sv.kapat(); }
