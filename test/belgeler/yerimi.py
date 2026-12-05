# tez.pdf'e PDF yer imleri (outline) ekler: yer imli belge örneği.
import sys
from pypdf import PdfReader, PdfWriter
r = PdfReader(sys.argv[1]); w = PdfWriter(clone_from=r)
oge = [("Özet", 1, None), ("İçindekiler", 2, None), ("1. Giriş", 3, None), ("1.1. Araştırmanın amacı", 3, "1. Giriş"), ("1.2. Yöntem", 3, "1. Giriş"),
       ("1.2.1. Örneklem", 4, "1. Giriş"), ("2. Bulgular", 6, None), ("3. Sonuç", 8, None), ("Kaynakça", 9, None)]
ust = {}
for ad, sayfa, ata in oge:
    ust[ad] = w.add_outline_item(ad, sayfa, parent=ust.get(ata))
w.write(sys.argv[2])
