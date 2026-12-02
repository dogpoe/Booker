# BibloSofya testleri

Uygulamanın bugünkü davranışını **ölçer ve kayıt altına alır**. Uygulama dosyalarına dokunmaz.

## Çalıştırma

```
node test/belgeler/uret.js          # sentetik test belgelerini üretir (bir kez)
python3 -I test/belgeler/kilitle.py test/belgeler/cikti/roman.pdf test/belgeler/cikti/roman-kopyalama-yasak.pdf
node test/calistir.js               # bütün testler
node test/calistir.js --yalniz 03   # tek test dosyası
node test/calistir.js --tekrar 2    # kararsız (tutarsız) testleri yakalamak için
node test/calistir.js --yaz         # sonucu temel-cizgi/ klasörüne kaydeder
```

Gerekenler: Node 22, Playwright (kurulu), Python 3 + `pypdf`. Yeni bir kütüphane eklenmedi.

## İzolasyon

- Uygulama, yalnız-okunur yerel bir sunucudan sunulur; her test **taze, boş bir tarayıcı oturumunda** çalışır.
- Dışarıya (internete) çıkış kapalıdır.
- Gerçek kütüphane ve gerçek kullanıcı verisine ulaşılamaz. Tüm test belgeleri bu klasördeki kodla üretilen **sentetik** belgelerdir (telif yok).

## Sonuç grupları

| Grup | Anlamı |
|---|---|
| koruma | Bugün çalışıyor, hep çalışmalı. Kalırsa bir şey bozulmuş demektir. |
| bilinen-hata | Bugünkü sürümde **var olduğu ölçülmüş gerçek hata** (`temel-cizgi/bilinen-hatalar.json`). Düzeltilince listeden çıkar. |
| hedef | Ürün vizyonunun istediği ama bugün sağlanmayan özellik. Bugünkü durumu sayıyla ölçer. |

Durumlar: `geçti`, `kaldı`, `test-hatası` (testin kendisi çöktü; uygulama hatası sayılmaz), `yapılamadı` (örneğin `.cbr` örneği yok).

## Dosyalar

- `belgeler/` — sentetik belge içeriği ("doğru cevap") ve üretici
- `testler/` — 01 açılış, 02 gezinme/ilerleme, 03 işaret/not/puan, 04 raf, 05 kopyalama yasağı, 06 çevrimdışı, 07 metin yapısı, 08 görsel, 09 yazı görünümü
- `yardimci/` — sunucu, taze oturum, ölçü fonksiyonları
- `temel-cizgi/` — Aşama 0 kaydı: `sonuc.json`, `cikarilan-yapi.json`, `ekran/*.png`

## Bilinen sınırlar

- Dokunmatik hareketler (iki parmakla büyütme, sayfayı tutup çevirme, uzun basma) gerçek telefondaki gibi denenemez; elle kontrol listesi gerekir.
- `.cbr` için RAR dosyası üretilemiyor; telifsiz küçük bir örnek verilirse `belgeler/cikti/cizgi-roman.cbr` olarak konup test edilir.
- Ekran görüntüleri yalnız aynı ortamda (aynı tarayıcı ve yazı tipleri) karşılaştırılabilir.

## R0 (okuma motoru karnesi)

`test/r0/` altında, makine tarafından üretilmiş doğru cevaplarıyla 91 sınama belgesi, ölçüt modülü, karne aracı ve eski veri altın kaydı vardır.

```
node test/r0/uret.js                   # belgeleri ve doğru cevapları üretir (tohumlu, her seferinde aynı)
node test/r0/karne-r0.js               # mevcut motorun karnesi → test/temel-cizgi/r0/r0-karne.json (~15 dk)
node test/r0/altin.js uret|dogrula     # eski veri altın kaydı: üret / yeni motorla doğrula
```

Sade rapor: `test/temel-cizgi/r0/r0-basarisizlik-karnesi.md`.
