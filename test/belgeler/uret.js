// Sentetik test belgelerini üretir: PDF (Chromium'un kendi PDF çıktısıyla), EPUB, DOCX, ODT, TXT, CBZ.
// Kullanım: node test/belgeler/uret.js   (çıktı: test/belgeler/cikti/, git'e girmez)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { belgeler } from "./icerik.js";
import { zipYaz } from "../yardimci/zip.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const kok = path.dirname(fileURLToPath(import.meta.url));
const cikti = path.join(kok, "cikti");
fs.mkdirSync(cikti, { recursive: true });

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------- PDF ---------- */
const yumusat = m => m.replace(/\p{L}{9,}/gu, w => w.slice(0, 4) + "\u00ad" + w.slice(4));   // uzun sözcüklere gizli tire koy: satır sonunda gerçek tire çıkar
function htmlOlustur(b, { ikiSutun = false, heceli = false, a4 = false } = {}) {
  const govde = b.bloklar.map(x => {
    if (x.t === "baslik") return `<h${Math.min(6, x.s + 1)} class="h${x.s}">${esc(x.m)}</h${Math.min(6, x.s + 1)}>`;
    if (x.t === "paragraf") return `<p class="${x.h}">${esc(heceli ? yumusat(x.m) : x.m)}</p>`;
    if (x.t === "dize") return `<div class="siir">${x.satirlar.map(s => esc(s) || "&nbsp;").join("\n")}</div>`;
    if (x.t === "alinti") return `<blockquote>${esc(x.m)}</blockquote>`;
    if (x.t === "dipnot") return `<p class="dipnot"><sup>${x.n}</sup> ${esc(x.m)}</p>`;
    if (x.t === "madde") return `<p class="madde">${esc(x.m)}</p>`;
    return "";
  }).join("\n");
  return `<!doctype html><html lang="tr"><meta charset="utf-8"><style>
    @page { size: ${a4 ? "210mm 297mm" : "148mm 210mm"}; margin: ${a4 ? "20mm 18mm" : "22mm 18mm"} }
    body { font-family: "Liberation Serif", "Times New Roman", serif; font-size: ${a4 ? "10pt" : "11.5pt"}; line-height: 1.45; color: #111 }
    p { margin: 0; text-indent: 1.2em } p.yasli { text-align: justify; hyphens: manual } p.sola { text-align: left; text-indent: 0 }
    h1, h2, h3, h4 { margin: 0 }
    .h0 { font-size: 17pt; text-align: center; margin: 0 0 .8em } .h1 { font-size: 20pt; text-align: center; margin: 1.4em 0 .8em }
    .h2 { font-size: 14pt; margin: 1.1em 0 .4em } .h3 { font-size: 12pt; margin: .9em 0 .3em; font-style: italic }
    blockquote { margin: .8em 2em; font-style: italic }
    .siir { white-space: pre-wrap; margin: .8em 0 1.2em 2.2em; line-height: 1.6; break-inside: avoid }
    .dipnot { font-size: 9pt; text-indent: 0; border-top: .5pt solid #888; margin-top: 1em; padding-top: .3em }
    .madde { text-indent: -1.5em; margin: 0 0 .4em 1.5em; font-size: 10.5pt }
    
    ${ikiSutun ? "body { column-count: 2; column-gap: 8mm } h1.h0, h2.h0, .h0 { column-span: all }" : ""}
  </style><body>${govde}</body></html>`;
}

async function pdfUret(tarayici, ad, html, secenek = {}) {
  const sayfa = await tarayici.newPage();
  await sayfa.setContent(html);
  await sayfa.evaluate(() => document.fonts.ready);
  await sayfa.pdf({
    path: path.join(cikti, ad + ".pdf"), preferCSSPageSize: true,
    displayHeaderFooter: !secenek.basliksiz,
    headerTemplate: `<div style="font-size:8px;width:100%;text-align:center;font-family:serif;color:#555">${esc(secenek.ustBilgi || "")}</div>`,
    footerTemplate: `<div style="font-size:9px;width:100%;text-align:center;font-family:serif;color:#555"><span class="pageNumber"></span></div>`,
    printBackground: true
  });
  await sayfa.close();
}

/* ---------- EPUB / DOCX / ODT / TXT ---------- */
function epub(b) {
  const bol = [];
  let cur = null;
  for (const x of b.bloklar) { if (x.t === "baslik" && x.s <= 1) { cur = { baslik: x.m, bloklar: [] }; bol.push(cur); } else { if (!cur) { cur = { baslik: b.baslik, bloklar: [] }; bol.push(cur); } cur.bloklar.push(x); } }
  const xhtml = (c) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="tr"><head><title>${esc(c.baslik)}</title></head><body><h1>${esc(c.baslik)}</h1>` +
    c.bloklar.map(x => x.t === "baslik" ? `<h${x.s}>${esc(x.m)}</h${x.s}>` : x.t === "dize" ? `<p class="siir">${x.satirlar.map(esc).join("<br/>")}</p>` :
      x.t === "alinti" ? `<blockquote><p>${esc(x.m)}</p></blockquote>` : `<p>${esc(x.m)}</p>`).join("") + `</body></html>`;
  const dos = [
    { ad: "mimetype", veri: "application/epub+zip" },
    { ad: "META-INF/container.xml", veri: `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>` },
    { ad: "OEBPS/content.opf", veri: `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(b.baslik)}</dc:title><dc:creator>${esc(b.yazar)}</dc:creator><dc:language>tr</dc:language><dc:identifier id="id">test-${b.ad}</dc:identifier></metadata><manifest>${bol.map((_, i) => `<item id="b${i}" href="b${i}.xhtml" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine>${bol.map((_, i) => `<itemref idref="b${i}"/>`).join("")}</spine></package>` },
    ...bol.map((c, i) => ({ ad: `OEBPS/b${i}.xhtml`, veri: xhtml(c) }))
  ];
  return zipYaz(dos);
}

function docx(b) {
  const par = (m, stil) => `<w:p>${stil ? `<w:pPr><w:pStyle w:val="${stil}"/></w:pPr>` : ""}<w:r><w:t xml:space="preserve">${esc(m)}</w:t></w:r></w:p>`;
  const g = b.bloklar.map(x => x.t === "baslik" ? par(x.m, "Heading" + Math.max(1, x.s)) : x.t === "dize" ? x.satirlar.map(s => par(s)).join("") : par(x.m)).join("");
  return zipYaz([
    { ad: "[Content_Types].xml", veri: `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { ad: "_rels/.rels", veri: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { ad: "docProps/core.xml", veri: `<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(b.baslik)}</dc:title></cp:coreProperties>` },
    { ad: "word/document.xml", veri: `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${g}</w:body></w:document>` }
  ]);
}

function odt(b) {
  const g = b.bloklar.map(x => x.t === "baslik" ? `<text:h text:outline-level="${Math.max(1, x.s)}">${esc(x.m)}</text:h>` :
    x.t === "dize" ? `<text:p>${x.satirlar.map(esc).join("<text:line-break/>")}</text:p>` : `<text:p>${esc(x.m)}</text:p>`).join("");
  return zipYaz([
    { ad: "mimetype", veri: "application/vnd.oasis.opendocument.text" },
    { ad: "META-INF/manifest.xml", veri: `<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>` },
    { ad: "meta.xml", veri: `<?xml version="1.0" encoding="UTF-8"?><office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><office:meta><dc:title>${esc(b.baslik)}</dc:title></office:meta></office:document-meta>` },
    { ad: "content.xml", veri: `<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:text>${g}</office:text></office:body></office:document-content>` }
  ]);
}

function txt(b) {
  return b.bloklar.map(x => x.t === "dize" ? x.satirlar.join("\n") : x.m).join("\n\n") + "\n";
}

/* ---------- CBZ: numaralı renkli sayfalar ---------- */
async function cbz(tarayici, ad, sayfaSayisi) {
  const png = [];
  const sayfa = await tarayici.newPage({ viewport: { width: 400, height: 600 } });
  for (let i = 1; i <= sayfaSayisi; i++) {
    await sayfa.setContent(`<body style="margin:0;width:400px;height:600px;background:hsl(${i * 47 % 360},55%,70%);display:flex;align-items:center;justify-content:center;font:bold 140px sans-serif;color:#222">${i}</body>`);
    png.push({ ad: `sayfa-${String(i).padStart(2, "0")}.png`, veri: await sayfa.screenshot({ type: "png" }) });
  }
  await sayfa.close();
  fs.writeFileSync(path.join(cikti, ad + ".cbz"), zipYaz(png));
}

const tarayici = await chromium.launch();
try {
  for (const b of Object.values(belgeler)) {
    await pdfUret(tarayici, b.ad, htmlOlustur(b), { ustBilgi: b.baslik });
    fs.writeFileSync(path.join(cikti, b.ad + ".epub"), epub(b));
    fs.writeFileSync(path.join(cikti, b.ad + ".docx"), docx(b));
    fs.writeFileSync(path.join(cikti, b.ad + ".odt"), odt(b));
    fs.writeFileSync(path.join(cikti, b.ad + ".txt"), txt(b));
  }
  // hece bölmeli roman (satır sonlarında tire)
  await pdfUret(tarayici, "roman-heceli", htmlOlustur(belgeler.roman, { heceli: true }), { ustBilgi: belgeler.roman.baslik });
  // iki sütunlu makale (ayrı PDF)
  await pdfUret(tarayici, "makale-iki-sutun", htmlOlustur(belgeler.makale, { ikiSutun: true }), { ustBilgi: belgeler.makale.baslik });
  // gerçekçi iki sütunlu makale (A4, 10 punto)
  await pdfUret(tarayici, "makale-iki-sutun-a4", htmlOlustur(belgeler.makale, { ikiSutun: true, a4: true }), { ustBilgi: belgeler.makale.baslik });
  // taranmış gibi: sayfalar yalnız resim, yazı katmanı yok
  const rs = await tarayici.newPage({ viewport: { width: 600, height: 840 } });
  await rs.setContent(htmlOlustur({ bloklar: belgeler.roman.bloklar.slice(0, 4) }));
  const resim = (await rs.screenshot({ type: "png" })).toString("base64");
  await rs.close();
  await pdfUret(tarayici, "taranmis", `<!doctype html><style>@page{size:148mm 210mm;margin:0}body{margin:0}img{width:148mm;height:210mm;display:block}</style><body><img src="data:image/png;base64,${resim}"></body>`, { basliksiz: true });
  await cbz(tarayici, "cizgi-roman", 6);
} finally { await tarayici.close(); }
console.log("Üretilen dosyalar:\n" + fs.readdirSync(cikti).map(f => `  ${f} (${fs.statSync(path.join(cikti, f)).size} bayt)`).join("\n"));
