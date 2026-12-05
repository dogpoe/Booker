# PDF'e düzeyli yer imleri ekler (yerinde). Kullanım: yerimi-ekle.py dosya.pdf '[{"ad":..,"duzey":1,"sayfa":3}, ...]'
import sys, json
from pypdf import PdfReader, PdfWriter
r = PdfReader(sys.argv[1]); w = PdfWriter(clone_from=r)
ata = {}
for o in json.loads(sys.argv[2]):
    if not o.get("sayfa"): continue
    ata[o["duzey"]] = w.add_outline_item(o["ad"], o["sayfa"] - 1, parent=ata.get(o["duzey"] - 1))
w.write(sys.argv[1])
