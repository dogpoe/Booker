# Belge karnesi (Aşama 2): sentetik belgelerle ön değerlendirme

**Önemli sınır:** Bu karne, benim ürettiğim *sentetik* belgelerle yapıldı. Gerçek makale, tez, dergi ve şiir kitaplarında sonuçlar farklı çıkabilir. Bu rapor, "hangi tür belgede neye bakmamız gerektiğini" ve "ölçüm aracının çalıştığını" gösterir. Kesin hüküm için gerçek belgeler gerekir (son bölüme bakın).

Uygulamanın koduna dokunulmadı. Ölçümler `test/karne/` aracıyla yapıldı; ham sayılar `karne-sentetik.json` içinde.

## 1. Tek bakışta

| Belge türü | "Rahat okuma" (Yazı görünümü) | Öneri |
|---|---|---|
| Roman, düz yazı (tek sütun) | Başarılı | Rahat okuma |
| Makale (tek sütun, başlıklı, dipnotlu) | Başarılı | Rahat okuma |
| Makale (A4, iki sütun) | Başarılı | Rahat okuma |
| Makale (çok dar iki sütun) | Karışık: bazı sayfalarda metin karışıyor | Sayfa sayfa karar; şüpheli sayfada orijinal |
| Tablolu makale | Yazı iyi, **tablo resme dönüyor** | Rahat okuma; tabloyu orijinalde oku |
| Tez | Çoğu sayfa başarılı; içindekiler sayfası tutarsız | Rahat okuma; içindekiler sayfasında orijinal |
| Şiir (PDF) | **Başarısız:** dizeler birleşiyor | **Orijinal görünüm** |
| Şiir kitabı | **Başarısız** (5 sayfanın 4'ü) | **Orijinal görünüm** |
| Dergi (sütun, kutu, resim, çıkarma söz) | **Başarısız** (ilk sayfada metnin %37'si eksik) | **Orijinal görünüm** |
| Yabancı dil (İngilizce, Almanca, Fransızca, Türkçe) | Başarılı (ligatür ve özel harfler bozulmadı) | Rahat okuma |
| Taranmış (yalnız resim) PDF | Yazı yok | Orijinal (başka seçenek yok) |
| Çok uzun roman (265 sayfa) | Başarılı, hızlı | Rahat okuma |

## 2. Neyi nasıl ölçtüm

Her PDF'in kendi metin katmanını uygulamadan bağımsız bir araçla çıkardım ve uygulamanın "Yazı" görünümü için çıkardığı metinle sayfa sayfa karşılaştırdım. Sayfa üstü başlıkları ve sayfa numaraları uygulamanın bilerek ayıkladığı şeyler olduğundan kayıp sayılmadı.

Her sayfa için karar:
- **Rahat:** metin PDF ile uyumlu, tablo yok.
- **Dikkat:** küçük bir fark var (%4–10) ya da sayfada tablo/şekil resim olarak gösteriliyor.
- **Orijinal:** metin güvenilmez (fark %10'un üstünde), şiir dizeleri birleşiyor ya da sayfada okunabilir yazı yok.

Bir belge, sayfaların en az %90'ı rahatsa "rahat okuma", yarıdan fazlası rahatsa "karışık", değilse "orijinal" öneriliyor.

**Ölçüm aracı için dürüst not:** İlk denemelerde aracın kendisi yanlış alarm veriyordu (sayfa sınırına taşan paragraflar, büyük `İ` harfi, tekrar eden sentetik cümleler). Bunları düzelttim. Hâlâ %6'ya kadar ölçüm payı kalıyor; bu yüzden %4–10 bandı "dikkat" olarak işaretlendi, "orijinal" sayılmadı. Şiir tahmini de kabadır (az satırlı, kısa satırlı sayfa); düzyazı sayfalarda yanlış alarm verebilir.

## 3. Bulgular, önem sırasıyla

1. **Şiirde dizeler birleşiyor (PDF).** Karnedeki şiir sayfalarının tamamında dizelerin %44–100'ü birleşti. Uygulama şiir sayfasını tanıyıp kendini geri çekmiyor. Bu, ürün vizyonundaki "şiirin biçimi korunmalı" ilkesine doğrudan aykırı.
2. **Dergi düzeni bozuluyor.** Üç sütun, çıkarma söz ve kenar kutular olan ilk sayfada metnin yaklaşık %37'si eksik ya da yerinden oynamış. Kutu ve yan yazılar tablo sanılıp resme çevriliyor gibi görünüyor.
3. **Tablolar resme dönüyor.** Tablolu makalede tablo sayfanın %13'ü; resme dönünce yazısı aranamaz, işaretlenemez ve punto büyüyünce büyümez. Metin kaybolmuyor, resim olarak duruyor.
4. **PDF yer imleri hiç kullanılmıyor.** Yer imli tezde 9 yer imi var, ama uygulamada yer imlerini okuyan kod yok (`getOutline` hiç geçmiyor). İçindekiler ile gezinme bu yüzden mümkün değil.
5. **Taranmış PDF'te kullanıcıya açıklama görünmüyor.** Yazı görünümü seçilince sayfa görüntüsü kalıyor; koddaki "okunabilir metin yok" bildirimi bu testte görülmedi. *Teyit gerekiyor.*
6. **İçindekiler sayfası (tez):** sentetik belgemde noktalı çizgiler yazı değil çizgi olarak yapıldı; uygulama bunu içindekiler olarak tanımadı. Gerçek PDF'lerde noktalar çoğunlukla yazıdır, bu nedenle sonuç gerçek belgelerde farklı olabilir.
7. **Çok dar iki sütunda metin karışıyor** (A4 geniş iki sütunda sorun çıkmadı).
8. **Başlık düzeyi** (ana/alt başlık) hiçbir belgede ayrılmıyor; bu karne bunu ölçmedi, 07 testi ölçtü.

## 4. Diğer biçimler (07 testinden)

- **EPUB:** şiir dizeleri satır sonu etiketiyle ayrılınca sözcükler yapışıyor ("usulcadağların"), bu gerçek bir veri bozulması.
- **Word:** şiir dizeleri korunuyor ama kıta boşlukları kayboluyor.
- **ODT ve TXT:** şiir dizeleri birleşiyor; TXT'de başlıklar tanınmıyor.

## 5. Başarım

265 sayfalık romanda açılış 0,2 saniye; metin çıkarma ölçüm hassasiyetimiz içinde (~1 sn) 2,2 saniyede tamamlandı. Bu ölçüm, güçlü bir bulut makinesinde yapıldı; **telefonda daha yavaş olacaktır, ölçülemedi.** Sayfa çevirme hızı ve bellek kullanımı ölçülmedi.

## 6. Gerçek belge gerekiyor

Aşağıdakilerden birkaçını verirsen karneyi gerçek kullanımla doğrularım. Belgeler repoya konmaz, yalnızca geçici olarak işlenir ve rapora içeriği değil sadece sayılar yazılır:

1. Bir **roman** (sayfa sayısı fazla, düz yazı).
2. Bir **akademik makale** (iki sütunlu, tablolu, dipnotlu olanlardan biri).
3. Bir **şiir kitabı** (mümkünse girintili ve kıtalı dizeler).
4. Bir **dergi sayısı**.
5. Bir **tez** (içindekiler sayfası noktalı olan).
6. **Eski fontlu Türkçe PDF** (harf bozulması için, örneğin ğ yerine ð çıkıyorsa).
7. Taranmış bir PDF.
8. Küçük, telifsiz bir **.cbr**.
