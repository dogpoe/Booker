# Bir PDF'te verilen metinlerin hangi sayfada (1'den başlar, SON geçtiği sayfa) bulunduğunu söyler. Kullanım: sayfa-bul.py dosya.pdf '["metin1", ...]'
import sys, json, re
from pypdf import PdfReader
def n(s): return re.sub(r"\s+", " ", s.lower()).strip()
ham = [(p.extract_text() or "") for p in PdfReader(sys.argv[1]).pages]
sayfalar = [n(t) for t in ham]
satirlar = [set(n(x) for x in t.splitlines()) for t in ham]
out = []
for q in json.loads(sys.argv[2]):
    q = n(q); son = None
    if q:
        for i, st in enumerate(satirlar, 1):      # önce başlığın tek başına bir satır olduğu sayfa (son geçtiği)
            if q in st: son = i
        if son is None:
            for i, t in enumerate(sayfalar, 1):
                if q in t: son = i
    out.append(son)
print(json.dumps(out))
