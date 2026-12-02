// Gerçek belgelere daha çok benzeyen ZOR sentetik belgeler: dergi, tez, tablolu makale, yabancı dil, uzun roman, şiir kitabı.
// Kullanım: node test/belgeler/zor.js   (çıktı: test/belgeler/cikti/, git'e girmez)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { LOREM } from "./icerik.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), "cikti");
fs.mkdirSync(cikti, { recursive: true });
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const L = i => LOREM[i % LOREM.length];
const bolum = (n, k = 3) => Array.from({ length: k }, (_, i) => L(n + i)).join(" ");

const TEMEL = `body{font-family:"Liberation Serif","Times New Roman",serif;color:#111;margin:0}
  *{box-sizing:border-box} p{margin:0} .sayfa{page-break-after:always;position:relative;overflow:hidden}`;

async function pdf(tr, ad, html, { w = "210mm", h = "297mm", ust = "", alt = true } = {}) {
  const s = await tr.newPage(); await s.setContent(html); await s.evaluate(() => document.fonts.ready);
  await s.pdf({ path: path.join(cikti, ad + ".pdf"), width: w, height: h, printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
  await s.close();
}

/* 1) DERGİ: üç sütun, çıkarma söz, kenar kutu, resim yeri + alt yazı, değişen sayfa başlığı */
function dergi() {
  const sayfa = (no, govde) => `<div class="sayfa" style="width:210mm;height:297mm;padding:16mm 14mm 14mm">
    <div style="display:flex;justify-content:${no % 2 ? "flex-end" : "flex-start"};font:italic 8pt Liberation Serif;color:#666;border-bottom:.5pt solid #999;padding-bottom:2mm;margin-bottom:6mm">${no % 2 ? "Örnek Dergi · Aralık sayısı" : "Köy Hayatı Üzerine Dosya"}</div>
    ${govde}
    <div style="position:absolute;bottom:9mm;${no % 2 ? "right" : "left"}:14mm;font:8pt Liberation Serif">${no}</div></div>`;
  const resim = (yazi, h = 45) => `<div style="background:#ccc;height:${h}mm;margin:3mm 0 1mm"></div><div style="font:italic 8pt Liberation Serif;color:#444;margin-bottom:3mm">${esc(yazi)}</div>`;
  const sutun = (m, n = 3) => `<div style="column-count:${n};column-gap:6mm;font-size:9.5pt;line-height:1.35;text-align:justify;hyphens:manual">${m}</div>`;
  const p = t => `<p style="text-indent:1em">${esc(t)}</p>`;
  return [
    sayfa(1, `<div style="font:bold 11pt Liberation Sans;color:#a00;letter-spacing:1px">DOSYA</div>
      <h1 style="font:bold 30pt Liberation Serif;margin:2mm 0 1mm">Çarkı Dönmeyen Değirmen</h1>
      <div style="font:italic 13pt Liberation Serif;color:#333;margin-bottom:3mm">Bir köyün su ile imtihanı üzerine notlar</div>
      <div style="font:9pt Liberation Sans;color:#555;margin-bottom:5mm">Yazı: Örnek Muhabir · Fotoğraf: Örnek Fotoğrafçı</div>
      ${resim("Eski değirmenin taş duvarları, nehir taştıktan sonra.", 70)}
      ${sutun([0, 1, 2, 3, 4, 0].map(i => p(L(i))).join(""))}
      <div style="margin:5mm 8mm;padding:4mm;border-top:2pt solid #a00;border-bottom:2pt solid #a00;font:italic 15pt/1.3 Liberation Serif;text-align:center">“Büyükler gördüklerine değil, alıştıklarına inanırdı.”</div>
      ${sutun([1, 2].map(i => p(L(i))).join(""))}`),
    sayfa(2, `${sutun([3, 4, 0, 1, 2, 3, 4].map(i => p(L(i))).join(""))}
      <div style="display:flex;gap:6mm;margin-top:5mm"><div style="flex:2">${resim("Muhtarın evinin önünde toplanan köylüler.", 50)}</div>
      <div style="flex:1;background:#f0e8d0;padding:4mm;font:9pt/1.35 Liberation Sans"><b style="font-size:10.5pt">Rakamlarla köy</b><br>Nüfus: 118<br>Hane: 30<br>Değirmen: 1<br>Çeşme: 3<br><br>${esc(L(2))}</div></div>
      ${sutun([0, 1].map(i => p(L(i))).join(""))}`),
    sayfa(3, `<h2 style="font:bold 20pt Liberation Serif;margin:0 0 1mm">Kuyunun Şarkısı</h2><div style="font:italic 11pt Liberation Serif;margin-bottom:3mm">İkinci yazı: yağmurdan sonra</div>
      ${sutun([2, 3, 4, 0, 1, 2].map(i => p(L(i))).join(""), 2)}${resim("Avludaki eski kuyu.", 60)}${sutun([3, 4, 0].map(i => p(L(i))).join(""))}`),
    sayfa(4, `${sutun([4, 0, 1, 2, 3, 4, 0, 1].map(i => p(L(i))).join(""))}
      <div style="margin-top:6mm;border:1pt solid #333;padding:4mm;font:9pt/1.35 Liberation Sans"><b>Okur mektupları</b><br>${esc(L(3))}<br><br><i>— Örnek Okur, Örnek Şehir</i></div>`)
  ].join("");
}

/* 2) TEZ: ön sayfalar roma rakamlı, içindekiler (noktalı), bölümler, 3 düzeyli başlık, sayfa altı dipnot, uzun alıntı, kaynakça */
function tez() {
  const bolumSayfa = (no, ust, govde, dipnot = "") => `<div class="sayfa" style="width:210mm;height:297mm;padding:25mm 22mm 22mm 28mm;font-size:12pt;line-height:1.6;display:flex;flex-direction:column">
    <div style="flex:1">${govde}</div>${dipnot ? `<div style="border-top:.5pt solid #333;width:40mm;margin:0 0 2mm"></div><div style="font-size:9.5pt;line-height:1.35;margin-bottom:6mm">${dipnot}</div>` : ""}
    <div style="text-align:center;font-size:11pt">${no}</div></div>`;
  const p = t => `<p style="text-indent:1.25cm;text-align:justify">${esc(t)}</p>`;
  const h1 = t => `<h1 style="font:bold 14pt Liberation Serif;text-align:center;margin:0 0 10mm">${esc(t)}</h1>`;
  const h2 = t => `<h2 style="font:bold 12pt Liberation Serif;margin:6mm 0 2mm">${esc(t)}</h2>`;
  const h3 = t => `<h3 style="font:italic bold 12pt Liberation Serif;margin:5mm 0 2mm">${esc(t)}</h3>`;
  const toc = (t, s, d = 0) => `<div style="display:flex;margin-left:${d * 8}mm;line-height:1.9"><span>${esc(t)}</span><span style="flex:1;border-bottom:1pt dotted #444;margin:0 2mm 4pt"></span><span>${s}</span></div>`;
  const dn = (n, t) => `<div style="margin-bottom:1mm"><sup>${n}</sup> ${esc(t)}</div>`;
  return [
    bolumSayfa("i", "", `<div style="text-align:center;margin-top:60mm"><div style="font:bold 16pt Liberation Serif">KIRSAL YERLEŞİMLERDE SU YAPILARININ TOPLUMSAL ROLÜ</div><div style="margin-top:20mm;font-size:13pt">Yüksek Lisans Tezi</div><div style="margin-top:8mm">Örnek Öğrenci</div><div style="margin-top:50mm">Örnek Üniversitesi · 2026</div></div>`),
    bolumSayfa("ii", "", `${h1("ÖZET")}${p(bolum(0, 2))}<p style="margin-top:6mm"><b>Anahtar sözcükler:</b> su yapıları, kırsal yerleşim, toplumsal ilişkiler</p>`),
    bolumSayfa("iii", "", `${h1("İÇİNDEKİLER")}${toc("ÖZET", "ii")}${toc("1. GİRİŞ", "1")}${toc("1.1. Araştırmanın amacı", "1", 1)}${toc("1.2. Yöntem", "2", 1)}${toc("1.2.1. Örneklem", "2", 2)}${toc("1.2.2. Veri toplama", "3", 2)}${toc("2. BULGULAR", "4")}${toc("2.1. Su ve gündelik yaşam", "4", 1)}${toc("3. SONUÇ", "6")}${toc("KAYNAKÇA", "7")}`),
    bolumSayfa("1", "", `${h1("1. GİRİŞ")}${h2("1.1. Araştırmanın amacı")}${p(bolum(0, 3))}<p style="text-indent:1.25cm;text-align:justify">${esc(L(1))}<sup>1</sup></p>${h2("1.2. Yöntem")}${p(L(2))}`, dn(1, "Alan çalışması 2019 yazında yürütülmüştür; ayrıntılar ekte verilmiştir.")),
    bolumSayfa("2", "", `${h3("1.2.1. Örneklem")}${p(bolum(3, 3))}<blockquote style="margin:4mm 15mm;font-size:11pt;line-height:1.4;text-align:justify">${esc(L(4))}</blockquote>${p(L(0))}${h3("1.2.2. Veri toplama")}${p(L(1))}`),
    bolumSayfa("3", "", `${p(bolum(2, 4))}<p style="text-indent:1.25cm;text-align:justify">${esc(L(0))}<sup>2</sup> ${esc(L(1))}</p>`, dn(2, "Görüşme kayıtları yazarın arşivindedir.")),
    bolumSayfa("4", "", `${h1("2. BULGULAR")}${h2("2.1. Su ve gündelik yaşam")}${p(bolum(4, 4))}${p(L(2))}`),
    bolumSayfa("5", "", `${p(bolum(1, 5))}${p(L(3))}`),
    bolumSayfa("6", "", `${h1("3. SONUÇ")}${p(bolum(0, 4))}${p(L(4))}`),
    bolumSayfa("7", "", `${h1("KAYNAKÇA")}${["Örnek, A. (2018). Köyde su ve toplum. Örnek Yayınları.", "Deneme, B. (2020). Değirmenler üzerine notlar. Örnek Dergi, 12(3), 45–67.", "Sentetik, C. (2021). Kuyu çevresinde sosyal yaşam. Örnek Yayınları."].map(x => `<p style="padding-left:1.25cm;text-indent:-1.25cm;margin-bottom:3mm;font-size:11.5pt">${esc(x)}</p>`).join("")}`)
  ].join("");
}

/* 3) TABLOLU MAKALE: gerçek tablo, şekil + alt yazı, formül satırı, çift/tek sayfa başlığı */
function tablolu() {
  const s = (no, g) => `<div class="sayfa" style="width:210mm;height:297mm;padding:22mm 20mm;font-size:10.5pt;line-height:1.45">
    <div style="font:italic 8.5pt Liberation Serif;color:#555;border-bottom:.5pt solid #aaa;margin-bottom:6mm;padding-bottom:1.5mm;text-align:${no % 2 ? "right" : "left"}">${no % 2 ? "Su Yapılarının Toplumsal Rolü" : "Örnek Araştırmacı"}</div>${g}
    <div style="position:absolute;bottom:12mm;left:0;right:0;text-align:center;font-size:9pt">${no}</div></div>`;
  const p = t => `<p style="text-align:justify;text-indent:1em">${esc(t)}</p>`;
  const tablo = `<div style="font:bold 9.5pt Liberation Serif;margin:4mm 0 1mm">Tablo 1. Köylere göre su yapıları</div>
    <table style="border-collapse:collapse;width:100%;font-size:9.5pt;margin-bottom:4mm"><tr style="border-top:1.5pt solid #000;border-bottom:.75pt solid #000"><th style="text-align:left;padding:2px 4px">Köy</th><th>Hane</th><th>Değirmen</th><th>Çeşme</th><th>Kuyu</th></tr>
    ${[["Kuzey", 30, 1, 3, 2], ["Güney", 42, 0, 2, 5], ["Doğu", 25, 2, 1, 1], ["Batı", 51, 1, 4, 3]].map(r => `<tr>${r.map((c, i) => `<td style="padding:2px 4px;text-align:${i ? "right" : "left"}">${c}</td>`).join("")}</tr>`).join("")}
    <tr style="border-top:.75pt solid #000;border-bottom:1.5pt solid #000"><td style="padding:2px 4px"><b>Toplam</b></td><td style="text-align:right"><b>148</b></td><td style="text-align:right"><b>4</b></td><td style="text-align:right"><b>10</b></td><td style="text-align:right"><b>11</b></td></tr></table>`;
  const sekil = `<div style="margin:4mm 0"><div style="background:linear-gradient(90deg,#bbb,#eee);height:50mm"></div><div style="font:italic 9pt Liberation Serif;text-align:center;margin-top:1mm">Şekil 1. Değirmen sayısının yıllara göre değişimi</div></div>`;
  const formul = `<div style="text-align:center;margin:3mm 0;font-style:italic">S = (Ç + K) / H &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;(1)</div>`;
  return [
    s(1, `<h1 style="font:bold 17pt Liberation Serif;margin:0 0 2mm">Kırsal Yerleşimlerde Su Yapıları: Sayısal Bir Bakış</h1><div style="margin-bottom:4mm">Örnek Araştırmacı</div><h2 style="font:bold 11pt Liberation Serif">Özet</h2>${p(bolum(0, 2))}${p(L(2))}`),
    s(2, `<h2 style="font:bold 12pt Liberation Serif">1. Bulgular</h2>${p(bolum(1, 2))}${tablo}${p(bolum(3, 2))}${formul}${p(L(4))}`),
    s(3, `${p(bolum(0, 3))}${sekil}${p(bolum(2, 3))}<h2 style="font:bold 12pt Liberation Serif">2. Tartışma</h2>${p(L(1))}`),
    s(4, `${p(bolum(3, 4))}<h2 style="font:bold 12pt Liberation Serif">Kaynakça</h2><p style="padding-left:1cm;text-indent:-1cm;font-size:9.5pt">Örnek, A. (2018). Köyde su ve toplum. Örnek Yayınları.</p>`)
  ].join("");
}

/* 4) YABANCI DİL: İngilizce makale + Almanca/Fransızca/Türkçe karışık, ligatürler, özel karakterler */
function yabanci() {
  const en = ["Rural water infrastructure has long shaped the social fabric of small settlements. The old mill, an official symbol of village prosperity, fell silent after the flood, and affluent households were the first to leave. Fluent informants described the effect on daily routines.",
    "In the first fiscal year, the field team recorded fifty-five interviews. Significant differences were found between northern and southern villages; the findings are, however, preliminary and should be interpreted with care."];
  const de = "Die Mühle stand am Fluss, und der Müller, ein Mann von großer Geduld, sprach selten. Über Jahre hinweg prägte das Wasser das Leben im Dorf; Straße und Brücke führten zur Stadt.";
  const fr = "Le moulin, près de la rivière, était le cœur du village. À l'été, les enfants jouaient sur le pont; l'eau, froide et claire, venait des montagnes lointaines. Naïve et élégante, la meunière souriait.";
  const tr = "Çocuk Ayşe, çarkın sustuğu günden beri suyun sesini daha iyi duyduğunu söylerdi; ğ, ş, ı, İ, ö, ü, ç harflerinin hepsi burada.";
  return `<div class="sayfa" style="width:210mm;height:297mm;padding:25mm 22mm;font-size:11pt;line-height:1.5">
    <h1 style="font:bold 18pt Liberation Serif;margin:0 0 3mm">Rural Water Infrastructure and Social Life</h1><div style="margin-bottom:6mm">A. Researcher · Example University</div>
    <h2 style="font:bold 12pt Liberation Serif">Abstract</h2><p style="text-align:justify">${esc(en[0])}</p><p style="margin:3mm 0"><i>Keywords:</i> water; mill; village; infrastructure</p>
    <h2 style="font:bold 12pt Liberation Serif">1. Introduction</h2><p style="text-align:justify;text-indent:1em">${esc(en[1])}</p>
    <h2 style="font:bold 12pt Liberation Serif">2. Mehrsprachige Zitate</h2><p style="text-align:justify;text-indent:1em">${esc(de)}</p><p style="text-align:justify;text-indent:1em">${esc(fr)}</p><p style="text-align:justify;text-indent:1em">${esc(tr)}</p></div>`;
}

/* 5) ŞİİR KİTABI: sayfa başına bir şiir; ortalı, girintili, kıtalı, italik, numaralı dizeler */
function siirKitabi() {
  const sayfa = (b, govde, no) => `<div class="sayfa" style="width:148mm;height:210mm;padding:25mm 18mm;font-size:12pt;line-height:1.7"><div style="text-align:center;font:bold 14pt Liberation Serif;margin-bottom:10mm">${esc(b)}</div>${govde}<div style="position:absolute;bottom:10mm;left:0;right:0;text-align:center;font-size:9pt">${no}</div></div>`;
  const ortali = s => `<div style="text-align:center;white-space:pre-line">${s.map(esc).join("\n")}</div>`;
  const girintili = s => `<div style="white-space:pre-wrap">${s.map(esc).join("\n")}</div>`;
  return [
    sayfa("I. Akşam", ortali(["Akşam iner usulca", "dağların omzuna,", "bir kuş geçer sessizce", "uzak bir ağaca.", "", "Köyün bacalarından", "ince bir duman yükselir;", "kimse bilmez, kimsenin", "aklından neler geçer."]), 1),
    sayfa("II. Çark", girintili(["Çark döner, su akar,", "      yıllar geçer bir bir;", "çocuk büyür, ev yıkılır,", "      geriye yalnız ses kalır.", "", "Ve ben, ağır ağır,", "            o sesin peşinden,", "taş sıraya oturur,", "bekler dururum."]), 2),
    sayfa("III. Yağmur", `<div style="font-style:italic;white-space:pre-line">${["Yağmur başladı,", "önce tek tük,", "sonra bardaktan boşanırcasına;", "", "", "kuyunun taşları", "yıkandı, ağardı,", "yeni bir şarkı çıktı", "çatıdan avluya."].map(esc).join("\n")}</div>`, 3),
    sayfa("IV. Uzun dizeler", girintili(["Bu dize bilerek çok uzun tutuldu, öyle ki ekranda tek satıra sığmayacak, bir sonraki satıra taşacak;", "kısa.", "Yine bilerek uzatılmış ikinci bir dize daha, taşan kısmın öteki dizelere karışmaması gerektiğini sınamak için;", "son."]), 4),
    sayfa("V. Numaralı", girintili(["1  Su akar, çark döner,", "2  yıllar geçer bir bir;", "3  çocuk büyür, ev yıkılır,", "4  geriye ses kalır.", "", "5  Ve ben bekler dururum,", "6  taş sıranın üstünde."]), 5)
  ].join("");
}

/* 6) UZUN ROMAN: başarım ölçmek için ~250 sayfa */
function uzunRoman() {
  let g = ""; for (let b = 1; b <= 25; b++) { g += `<h1 style="font:bold 18pt Liberation Serif;text-align:center;margin:20mm 0 8mm;break-before:page">${b}. Bölüm</h1>`; for (let k = 0; k < 28; k++) g += `<p style="text-indent:1.2em;text-align:justify;margin:0">${esc(bolum(k + b, 3))}</p>`; }
  return `<style>@page{size:148mm 210mm;margin:20mm 16mm}body{font:11pt/1.45 "Liberation Serif",serif}</style>${g}`;
}

const tr = await chromium.launch();
try {
  await pdf(tr, "dergi", `<style>${TEMEL}</style>${dergi()}`);
  await pdf(tr, "tez", `<style>${TEMEL}</style>${tez()}`);
  await pdf(tr, "makale-tablolu", `<style>${TEMEL}</style>${tablolu()}`);
  await pdf(tr, "yabanci-dil", `<style>${TEMEL}</style>${yabanci()}`);
  await pdf(tr, "siir-kitabi", `<style>${TEMEL}</style>${siirKitabi()}`, { w: "148mm", h: "210mm" });
  const s = await tr.newPage(); await s.setContent(uzunRoman()); await s.pdf({ path: path.join(cikti, "uzun-roman.pdf"), preferCSSPageSize: true }); await s.close();
} finally { await tr.close(); }
console.log(fs.readdirSync(cikti).filter(f => /dergi|tez|tablolu|yabanci|siir-kitabi|uzun/.test(f)).map(f => `${f} (${(fs.statSync(path.join(cikti, f)).size / 1024).toFixed(0)} KB)`).join("\n"));
