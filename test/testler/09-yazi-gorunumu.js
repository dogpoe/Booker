// Yazı görünümünde gerçekten ekranda görünen: hizalama (iki yana yaslı / sola / ortalı) ve yazı tipi/punto değişince metnin bütünlüğü.
import { belgeler } from "../belgeler/icerik.js";
import { norm } from "../yardimci/olcu.js";
import { yeniOturum, ac, bekle, Sonuc, guvenli, yuzSec, boyutSec, cikarilanMetin, sayfaNo, idbOku } from "../yardimci/ortam.js";

async function topla(sayfa) {   // yazı görünümünde bütün sayfaları gezip görünen paragrafları toplar
  await sayfa.fill("#pageInput", "1"); await sayfa.press("#pageInput", "Enter"); await bekle(1800);   // başa dön (yazı tipi değişince okuma yeri başta kalmaz)
  const goz = new Map(); let onceki = -1, ayni = 0, sayfalar = 0;
  const toplam = Number((await sayfa.textContent("#pageTotal")).replace(/\D/g, "")) || 1;
  for (let k = 0; k < 80; k++) {
    const ps = await sayfa.evaluate(() => { const st = document.getElementById("stage").getBoundingClientRect();
      return [...document.querySelectorAll(".tcols p[data-i]")].filter(p => { const r = p.getBoundingClientRect(); return r.width > 0 && r.right > st.left + 2 && r.left < st.right - 2 && r.bottom > st.top && r.top < st.bottom; })
        .map(p => ({ i: +p.dataset.i, c: p.className.trim(), al: getComputedStyle(p).textAlign, t: p.textContent })); });
    for (const p of ps) { const o = goz.get(p.i); if (!o || p.t.length > o.t.length) goz.set(p.i, p); }
    const no = await sayfaNo(sayfa); if (no !== onceki) sayfalar++; onceki = no;
    await sayfa.keyboard.press("ArrowRight");
    let degisti = false;   // sayfa numarası değişene kadar (en çok 3,5 sn) bekle; değişmezse son sayfadayız
    for (let w = 0; w < 14 && !degisti; w++) { await bekle(250); degisti = (await sayfaNo(sayfa)) !== no; }
    if (!degisti) break;
  }
  return { goz, sayfalar };
}
const yasliMi = a => a === "justify";
const solaMi = a => a === "left" || a === "start";

function beklenenHizalama(b, paras) {   // model paragrafı → doğru cevaptaki hizalama
  const out = new Map();
  paras.forEach((p, j) => {
    const n = norm(p.t);
    for (const x of b.bloklar) {
      if (x.t === "baslik" && norm(x.m) === n) { out.set(j, { tur: x.s <= 1 ? "baslik-ortali" : "baslik-sola", hiza: x.s <= 1 ? "center" : "left" }); break; }
      if (x.t === "paragraf" && norm(x.m) === n) { out.set(j, { tur: x.h === "yasli" ? "govde-yasli" : "sola-yasli-degil", hiza: x.h === "yasli" ? "justify" : "left" }); break; }
      if (x.t === "dize" && x.satirlar.some(s => s.trim() && n.startsWith(norm(s)))) { out.set(j, { tur: "dize-sola", hiza: "left" }); break; }
    }
  });
  return out;
}

export default async function ({ tr, url }) {
  const s = new Sonuc();
  for (const [dosya, ad, etiket] of [["roman.pdf", "roman", "roman"], ["makale.pdf", "makale", "makale"], ["siir.pdf", "siir", "şiir"], ["makale-iki-sutun-a4.pdf", "makale", "iki sütunlu makale (A4)"]]) {
    await guvenli(s, "hiza:" + dosya, "koruma", `Hizalama (${etiket})`, async () => {
      const { sayfa, ctx } = await yeniOturum(tr, url, { telefon: false });   // geniş ekran: uygulama bu durumda iki yana yaslar
      try {
        await ac(sayfa, dosya); await yuzSec(sayfa, "literata");
        const paras = await cikarilanMetin(sayfa); if (!paras) { s.yapilamadi("hiza:" + dosya, "koruma", `Hizalama (${etiket})`, "metin çıkarılamadı"); return; }
        const { goz, sayfalar } = await topla(sayfa);
        const bek = beklenenHizalama(belgeler[ad], paras);
        const say = {};
        for (const [j, b] of bek) { const g = goz.get(j); if (!g) continue; const d = say[b.tur] ||= { dogru: 0, toplam: 0, yanlis: [] }; d.toplam++;
          const ok = b.hiza === "justify" ? yasliMi(g.al) : b.hiza === "center" ? g.al === "center" : solaMi(g.al); if (ok) d.dogru++; else d.yanlis.push(`"${g.t.slice(0, 22)}" ${g.al}`); }
        const rapor = t => { const d = say[t]; return d ? `${d.dogru}/${d.toplam}${d.yanlis.length ? " yanlış: " + d.yanlis.slice(0, 3).join("; ") : ""}` : "bulunamadı"; };
        const tam = t => say[t] && say[t].dogru === say[t].toplam;
        if (say["govde-yasli"]) s.kayit(`hiza:${dosya}:govde`, "koruma", `${etiket}: geniş ekranda düz yazı paragrafları iki yana yaslı kalır`, tam("govde-yasli"), rapor("govde-yasli"));
        if (say["baslik-ortali"]) s.kayit(`hiza:${dosya}:baslik-ortali`, "koruma", `${etiket}: orijinalde ortalı başlıklar ortalı kalır`, tam("baslik-ortali"), rapor("baslik-ortali"));
        if (say["baslik-sola"]) s.kayit(`hiza:${dosya}:alt-baslik`, "hedef", `${etiket}: orijinalde sola yaslı başlıklar sola yaslı kalır`, tam("baslik-sola"), rapor("baslik-sola"));
        if (say["sola-yasli-degil"]) s.kayit(`hiza:${dosya}:sola`, "hedef", `${etiket}: orijinalde sola yaslı satır iki yana yaslanmaz`, tam("sola-yasli-degil"), rapor("sola-yasli-degil"));
        if (say["dize-sola"]) s.kayit(`hiza:${dosya}:dize`, "koruma", `${etiket}: şiir dizeleri iki yana yaslanmaz`, tam("dize-sola"), rapor("dize-sola"));
        // her paragraf ekranda görünüyor mu, metni aynı mı
        const kayip = [], degisen = [];
        paras.forEach((p, j) => { if (p.c === "img") return; const g = goz.get(j); if (!g) kayip.push(j); else if (norm(g.t) !== norm(p.t) && !p.c) degisen.push(`#${j}`); });
        s.kayit(`hiza:${dosya}:gorunur`, "koruma", `${etiket}: çıkarılan her paragraf yazı görünümünde bir yerde görünür (${sayfalar} sayfa gezildi)`, kayip.length === 0, kayip.length ? "ekranda hiç görünmeyen paragraf #: " + kayip.slice(0, 10).join(",") : "");
        s.kayit(`hiza:${dosya}:ayni-metin`, "koruma", `${etiket}: ekrandaki paragraf metni çıkarılan metinle aynı`, degisen.length === 0, degisen.length ? "farklı: " + degisen.slice(0, 10).join(",") : "");
      } finally { await ctx.close(); }
    });
  }

  // Telefon (dar ekran): uygulama satır genişliği < 21 punto olunca sola yaslıyor (kodda bilinçli kural); orijinal yaslıysa vizyon yaslı kalmasını ister
  await guvenli(s, "hiza:telefon", "hedef", "Telefonda hizalama", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url);
    try {
      await ac(sayfa, "roman.pdf"); await yuzSec(sayfa, "literata"); await cikarilanMetin(sayfa);
      const { goz } = await topla(sayfa);
      const uzun = [...goz.values()].filter(g => !g.c.includes("h") && g.t.length > 120);
      const yasli = uzun.filter(g => yasliMi(g.al)).length;
      s.kayit("hiza:telefon:govde", "hedef", "Telefonda da orijinali iki yana yaslı olan düz yazı yaslı kalır", uzun.length > 0 && yasli === uzun.length, `${yasli}/${uzun.length} uzun paragraf yaslı (uygulama dar ekranda bilerek sola yaslıyor)`);
    } finally { await ctx.close(); }
  });

  // Yazı tipi ve punto değişince aynı kitap: metin kaybolmaz, tekrarlanmaz
  await guvenli(s, "tip", "koruma", "Yazı tipi/punto değişimi", async () => {
    const { sayfa, ctx } = await yeniOturum(tr, url, { telefon: false });
    try {
      await ac(sayfa, "roman.pdf"); await yuzSec(sayfa, "literata");
      const paras = await cikarilanMetin(sayfa);
      const govdeler = paras.map((p, j) => [j, p]).filter(([, p]) => !p.c);
      const sonuclar = [];
      for (const [yuz, boyut] of [["literata", 1], ["nunito", 3], ["lora", 0], ["literata", 3]]) {
        await yuzSec(sayfa, yuz); await boyutSec(sayfa, boyut); await bekle(1500);
        const { goz, sayfalar } = await topla(sayfa);
        const gorunmeyen = paras.map((p, j) => j).filter(j => paras[j].c !== "img" && !goz.has(j));
        const farkli = govdeler.filter(([j, p]) => goz.has(j) && norm(goz.get(j).t) !== norm(p.t)).length;
        const yaslilar = [...goz.values()].filter(g => !g.c.includes("h") && !g.c.includes("fn") && g.t.length > 120);
        const hepYasli = yaslilar.every(g => yasliMi(g.al));
        sonuclar.push({ yuz, boyut, sayfalar, gorunmeyen: gorunmeyen.length, farkli, hepYasli });
        s.kayit(`tip:${yuz}-${boyut}`, "koruma", `${yuz}, boyut ${boyut}: metin eksiksiz görünür ve değişmez (${sayfalar} sayfa)`,
          gorunmeyen.length === 0 && farkli === 0, `ekranda hiç görünmeyen paragraf=${gorunmeyen.length}, farklı metin=${farkli}`);
        s.kayit(`tip-hiza:${yuz}-${boyut}`, "hedef", `${yuz}, boyut ${boyut}: düz yazı iki yana yaslı kalır`, hepYasli, `uzun paragrafların hepsi yaslı=${hepYasli} (uygulama satır genişliği <21 punto ise sola yaslar)`);
      }
      const sayfaSayilari = new Set(sonuclar.map(x => x.sayfalar));
      s.kayit("tip:sayfa-sayisi-degisir", "koruma", "Punto büyüyünce sayfa sayısı değişir (yeniden dizilir)", sayfaSayilari.size > 1, "sayfa sayıları: " + sonuclar.map(x => `${x.yuz}-${x.boyut}:${x.sayfalar}`).join(", "));
    } finally { await ctx.close(); }
  });
  return s;
}
