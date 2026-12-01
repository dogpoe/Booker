// Metin bütünlüğü ve biçim: çıkarılan metin kaynağa göre eksik/fazla/yanlış yapıda mı?
// "koruma" = kaybolmamalı; "hedef" = vizyonun istediği ama bugün ölçülen durum.
import fs from "node:fs";
import path from "node:path";
import { belgeler } from "../belgeler/icerik.js";
import { olc, norm, kelimeFarki, kelimeler } from "../yardimci/olcu.js";
import { yeniOturum, ac, bekle, Sonuc, guvenli, yuzSec, boyutSec, cikarilanMetin, sayfaNo } from "../yardimci/ortam.js";

const DOSYALAR = [
  ["roman.pdf", "roman", "PDF roman"], ["makale.pdf", "makale", "PDF makale"], ["makale-iki-sutun.pdf", "makale", "PDF makale (iki sütun, dar A5 sayfa)"], ["makale-iki-sutun-a4.pdf", "makale", "PDF makale (iki sütun, A4)"], ["siir.pdf", "siir", "PDF şiir"], ["roman-heceli.pdf", "roman", "PDF roman (hece bölmeli)"],
  ["roman.epub", "roman", "EPUB roman"], ["makale.epub", "makale", "EPUB makale"], ["siir.epub", "siir", "EPUB şiir"],
  ["roman.docx", "roman", "Word roman"], ["makale.docx", "makale", "Word makale"], ["siir.docx", "siir", "Word şiir"],
  ["siir.odt", "siir", "ODT şiir"], ["siir.txt", "siir", "TXT şiir"], ["roman.txt", "roman", "TXT roman"]
];

export default async function ({ tr, url, temelCizgi, yaz }) {
  const s = new Sonuc();
  const yapilar = {};
  for (const [dosya, ad, etiket] of DOSYALAR) {
    await guvenli(s, "metin:" + dosya, "koruma", etiket, async () => {
      const { sayfa, ctx } = await yeniOturum(tr, url);
      try {
        await ac(sayfa, dosya);
        if (dosya.endsWith(".pdf")) await yuzSec(sayfa, "literata");
        const paras = await cikarilanMetin(sayfa);
        if (!paras) { s.yapilamadi("metin:" + dosya, "koruma", etiket + ": metin çıkarılır", "Uygulama metin çıkaramadı"); return; }
        const m = olc(belgeler[ad], paras);
        yapilar[dosya] = { paragraflar: paras.map(p => ({ c: p.c, p: p.p, t: p.t.slice(0, 70) })), olcu: { eksik: m.eksik, fazla: m.fazla, alanlar: m.alanlar } };
        const id = "metin:" + dosya + ":";
        s.kayit(id + "eksik", "koruma", `${etiket}: kaynaktaki hiçbir kelime kaybolmaz`, m.eksik.length === 0, m.eksik.length ? "eksik: " + m.eksik.slice(0, 15).join(" ") : "");
        s.kayit(id + "fazla", "koruma", `${etiket}: fazladan kelime (sayfa başlığı/numarası/tekrar) sızmaz`, m.fazla.length === 0, m.fazla.length ? "fazla: " + m.fazla.slice(0, 15).join(" ") : "");
        if (m.baslikToplam) s.kayit(id + "baslik", "hedef", `${etiket}: başlıklar tam olarak başlık diye tanınır`, m.baslikBulunan === m.baslikToplam && m.yanlisBaslik.length === 0, `${m.baslikBulunan}/${m.baslikToplam} bulundu${m.yanlisBaslik.length ? "; yanlış/bölünmüş başlık: " + m.yanlisBaslik.slice(0, 6).join(" | ") : ""}`);
        if (m.paragrafToplam) s.kayit(id + "paragraf", "hedef", `${etiket}: paragraflar kaynaktaki gibi tek parça`, m.paragrafBulunan === m.paragrafToplam, `${m.paragrafBulunan}/${m.paragrafToplam} paragraf birebir`);
        if (m.dizeToplam) s.kayit(id + "dize", "hedef", `${etiket}: şiirde her dize ayrı satır olarak korunur`, m.dizeBulunan === m.dizeToplam, `${m.dizeBulunan}/${m.dizeToplam} dize ayrı kaldı`);
        const kitaAlani = m.alanlar.some(a => /kita|stanza|gap|bos|break|br|sp|v$|dize|verse/i.test(a));
        if (ad === "siir") s.kayit(id + "kita", "hedef", `${etiket}: kıta boşlukları korunur`, kitaAlani, "paragraf alanları: " + m.alanlar.join(","));
        const duzeyAlani = m.alanlar.some(a => /lv|level|dz|d$|duzey|seviye/i.test(a));
        if (ad === "makale") s.kayit(id + "duzey", "hedef", `${etiket}: ana/alt başlık düzeyi ayrılır`, duzeyAlani, "paragraf alanları: " + m.alanlar.join(","));
      } finally { await ctx.close(); }
    });
  }
  if (yaz) { fs.mkdirSync(path.join(temelCizgi), { recursive: true }); fs.writeFileSync(path.join(temelCizgi, "cikarilan-yapi.json"), JSON.stringify(yapilar, null, 1)); }
  return s;
}
