// PDF'lerin yazı parçalarını (pdf.js'in ham çıktısı) JSON olarak döker: yeni çözümleme çekirdeği Node'da, tarayıcısız sınanabilsin diye.
// Uygulamayı DEĞİŞTİRMEZ. Kullanım: node test/r1/dokum.js [--klasor yol ...]  (çıktı: test/r1/cikti/<ad>.items.json, git'e girmez)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, sunucuBaslat, yeniOturum, kok } from "../yardimci/ortam.js";

const dizin = path.dirname(fileURLToPath(import.meta.url)), cikti = path.join(dizin, "cikti");
fs.mkdirSync(cikti, { recursive: true });
const arg = process.argv.slice(2), klasorler = [];
for (let i = 0; i < arg.length; i++) if (arg[i] === "--klasor") klasorler.push(path.resolve(arg[++i]));
if (!klasorler.length) klasorler.push(path.join(kok, "test", "r0", "cikti"), path.join(kok, "test", "belgeler", "cikti"));
const dosyalar = klasorler.flatMap(k => fs.readdirSync(k).filter(f => f.endsWith(".pdf")).map(f => path.join(k, f)));

const sv = await sunucuBaslat(), tr = await chromium.launch();
const { sayfa, ctx } = await yeniOturum(tr, sv.url);
try {
  for (const yol of dosyalar) {
    const ad = path.basename(yol, ".pdf"), b64 = fs.readFileSync(yol).toString("base64");
    const d = await sayfa.evaluate(async b64 => {
      const veri = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsLib.GlobalWorkerOptions.workerSrc || "lib/pdf.worker.min.js";
      const doc = await pdfjsLib.getDocument({ data: veri, isEvalSupported: false }).promise, out = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
        try { await pg.getOperatorList(); } catch {}   // yazı tiplerinin gerçek adlarını yüklemek için
        const adlar = {}; const ogeler = [];
        for (const it of tc.items) {
          if (!it.str || !it.str.trim()) continue;
          const t = it.transform; let f = adlar[it.fontName];
          if (f === undefined) { try { const o = pg.commonObjs.get(it.fontName); f = adlar[it.fontName] = (o && (o.name || o.loadedName)) || ""; } catch { f = adlar[it.fontName] = ""; } }
          ogeler.push({ s: it.str, x: t[4], y: t[5], w: it.width, sz: Math.hypot(t[2], t[3]) || it.height || 10, f, d: Math.abs(t[1]) > 0.01 || Math.abs(t[2]) > 0.01 && Math.abs(t[3]) < 0.01 ? 1 : 0 });
        }
        out.push({ w: vp.width, h: vp.height, ogeler });
      }
      return { sayfalar: out, yerimi: await (async () => { try { return (await doc.getOutline() || []).length; } catch { return 0; } })() };
    }, b64).catch(e => ({ hata: String(e.message).split("\n")[0] }));
    if (d.hata) { console.log(`  ${ad}: HATA ${d.hata}`); continue; }
    fs.writeFileSync(path.join(cikti, ad + ".items.json"), JSON.stringify(d));
    console.log(`  ${ad}: ${d.sayfalar.length} sayfa, ${d.sayfalar.reduce((a, s) => a + s.ogeler.length, 0)} parça`);
  }
} finally { await ctx.close(); await tr.close(); await sv.kapat(); }
