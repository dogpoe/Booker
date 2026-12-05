// Küçük zip yazıcı (sıkıştırmasız). EPUB, DOCX, ODT ve CBZ test dosyalarını üretmek için; dış kütüphane gerekmez.
import zlib from "node:zlib";

export function zipYaz(dosyalar) {
  const te = new TextEncoder();
  const parcalar = [], merkez = [];
  let ofs = 0;
  for (const { ad, veri } of dosyalar) {
    const adB = te.encode(ad);
    const d = typeof veri === "string" ? te.encode(veri) : veri;
    const crc = zlib.crc32(d);
    const yerel = Buffer.alloc(30);
    yerel.writeUInt32LE(0x04034b50, 0); yerel.writeUInt16LE(20, 4); yerel.writeUInt16LE(0x0800, 6);
    yerel.writeUInt16LE(0, 8); yerel.writeUInt32LE(0x21000000 >>> 0, 10);
    yerel.writeUInt32LE(crc, 14); yerel.writeUInt32LE(d.length, 18); yerel.writeUInt32LE(d.length, 22);
    yerel.writeUInt16LE(adB.length, 26); yerel.writeUInt16LE(0, 28);
    parcalar.push(yerel, Buffer.from(adB), Buffer.from(d));
    const m = Buffer.alloc(46);
    m.writeUInt32LE(0x02014b50, 0); m.writeUInt16LE(20, 4); m.writeUInt16LE(20, 6); m.writeUInt16LE(0x0800, 8);
    m.writeUInt16LE(0, 10); m.writeUInt32LE(0x21000000 >>> 0, 12);
    m.writeUInt32LE(crc, 16); m.writeUInt32LE(d.length, 20); m.writeUInt32LE(d.length, 24);
    m.writeUInt16LE(adB.length, 28); m.writeUInt32LE(ofs, 42);
    merkez.push(m, Buffer.from(adB));
    ofs += 30 + adB.length + d.length;
  }
  const cdBoy = merkez.reduce((a, b) => a + b.length, 0);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(dosyalar.length, 8); son.writeUInt16LE(dosyalar.length, 10);
  son.writeUInt32LE(cdBoy, 12); son.writeUInt32LE(ofs, 16);
  return Buffer.concat([...parcalar, ...merkez, son]);
}
