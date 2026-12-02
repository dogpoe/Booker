# Bir PDF'in kendi metin katmanını UYGULAMADAN BAĞIMSIZ olarak (pypdf ile) çıkarır; karne aracı uygulamanın çıkardığıyla karşılaştırır.
# Kullanım: python3 -I referans.py dosya.pdf  → stdout: JSON
import json, re, sys, collections
from pypdf import PdfReader

r = PdfReader(sys.argv[1])
if r.is_encrypted:
    r.decrypt("")
sayfalar = []
for p in r.pages:
    try: t = p.extract_text() or ""
    except Exception: t = ""
    sayfalar.append([s.strip() for s in t.splitlines() if s.strip()])

def anahtar(s): return re.sub(r"\d+", "#", s.lower()).strip()
def sayfa_no_mu(s): return bool(re.fullmatch(r"[\divxlcdm.\-– ]{1,8}", s.lower()))

N = len(sayfalar)
esik = max(2, int(0.3 * N)) if N >= 3 else 99
tekrar = collections.Counter()
for sat in sayfalar:
    for k in set(anahtar(s) for s in sat): tekrar[k] += 1
# uygulamanın bilerek ayıkladığı sayfa başlığı/altlığı/numarası: kayıp sayılmaz
temiz = [[s for s in sat if not sayfa_no_mu(s) and tekrar[anahtar(s)] < esik] for sat in sayfalar]

yerimi = 0
try:
    def say(o): return sum(1 + (say(x) if isinstance(x, list) else 0) for x in o if not isinstance(x, list)) + sum(say(x) for x in o if isinstance(x, list))
    yerimi = say(r.outline)
except Exception: pass

print(json.dumps({"sayfa": N, "satirlar": temiz, "yerimi": yerimi, "sifreli": bool(r.is_encrypted)}, ensure_ascii=False))
