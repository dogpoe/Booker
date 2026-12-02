# R0: Mevcut okuma motorunun başarısızlık karnesi

Uygulamanın koduna ve kullanıcı verisine **dokunulmadı**. Aşağıdaki sayılar bugünkü motorun, makine tarafından üretilmiş "doğru cevabı" bilinen sentetik belgelerdeki durumudur. Gerçek belgelerle doğrulanması gerekir (bkz. son bölüm).

## 1. Ne hazırlandı

- **91 sınama belgesi**, her biri doğru cevabıyla (`…dogru.json`): sütun (9), rastgele (50), tablo ve tuzaklar (12), şiir ve tuzaklar (9), dizin (6), dergi (3), bölüm (2). Hepsi tohumludur: aynı komutla aynı belgeler yeniden üretilir.
- **Ölçüt**: cümle düzeyinde. Her cümle belgede tek olduğundan, bir cümlenin kaybolduğu, bölündüğü ya da yer değiştirdiği kesin söylenebilir.
- **Eski veri altın kaydı**: bugünkü uygulamayla oluşturulmuş işaretler, notlar ve puanlar (6 belge).
- **Karne aracı** (`test/r0/karne-r0.js`) ve **altın kayıt doğrulayıcı** (`test/r0/altin.js`).

Komutlar: `node test/r0/uret.js`, `node test/r0/karne-r0.js`, `node test/r0/altin.js uret|dogrula`.

## 2. Tek bakışta

"Doğru" demek: hiçbir kelime kaybolmadı, eklenmedi, hiçbir cümle bölünmedi, sıra bozulmadı ve tablo olmayan yerde resim üretilmedi. Mevcut motor **hiç belirsizlik bildirmediği** için her başarısızlık "emin yanlış" sayılır.

| Aile | Belge | Doğru | Emin yanlış |
|---|---|---|---|
| Tek sütun düzyazı (kontrol) | 1 + 17 rastgele | **18** | 0 |
| İki sütun | 7 + 19 rastgele | **18** | **8** |
| Üç sütun | 1 + 14 rastgele | **0** | **15** |
| Tablo (tek sütunda) | 7 | 7 | 0 |
| Tablo (dar sütunda ya da tuzak) | 5 | 3 | 2 |
| Şiir | 7 | **0** | **7** |
| Şiir olmayan kısa satırlı metin (tuzak) | 2 | 2 | 0 |
| Dizin ve başlık | 6 | 6 | 0 |
| Dergi | 3 | **0** | **3** |
| Bölüm | 2 | 2 | 0 |

(Bölüm ailesinde metin doğru çıkıyor; sorun bölümün **nerede başladığı**, bkz. 3.7.)

## 3. Konu konu bulgular

### 3.1 Sütunlar
- **Tek sütun:** kusursuz (18/18).
- **İki sütun:** A4'te 5/8, dar A5'te 9/11 rastgele belge doğru. Başarısızlarda cümlelerin %81 ila 97'si bütün kalıyor, yani bazı cümleler iki sütun arasında bölünüyor. Kenar kutusu olan belgelerde bozulma daha sık.
- **Üç sütun:** **0/14 rastgele, 0/1 üç sütunlu belge.** Cümle bütünlüğü ortalama %20. Metin parçaları "tablo" sanılıp resme çevriliyor (14 üç sütunlu rastgele belgede toplam 23 yanlış resim; tuzak olarak koyduğum üç sütunlu düzyazı da tablo sanıldı). Yani üç sütunda motor fiilen çalışmıyor.

### 3.2 Tablolar
- **Tablo bulma çalışıyor:** 10 tablonun 10'u bulundu (çizgili ve çizgisiz, dar ve geniş, tek ve çok tablolu belgelerde, dar sütundaki dahil). **Tek sütunda tablo yazısı akan metne hiç karışmadı.** Bu bölüm korunacak.
- **Başlıklar ("Tablo 1. …") akan metinde kalıyor,** ayrı bir tablo listesi yok.
- **Dar iki sütundaki tablo:** tablo bulunuyor ama sayılarının bir kısmı da metne karışıyor (8 sayıdan 2'si) ve çevresindeki metinden 27 kelime kayboluyor.
- **Üç sütunlu düzyazıda** metin yanlışlıkla tablo sanılıp resme çevriliyor (tuzak belge başarısız).

### 3.3 Şiir
- Şiir belgelerinin **hiçbirinde** dizeler korunmuyor. Dizelerin yalnızca **%29'u** (159'dan 46'sı) kendi satırında kalıyor. Ortalı, girintili, numaralı, italik, uzun dizeli ve beyit biçimlerinin hepsi bozuluyor. Beyitin iki yarısı bir arada kalıyor ama dizeler birleşiyor.
- **Ortalı şiir dizeleri başlık sanılıyor** (örnek belgede 6, şiir kitabında 9 yanlış başlık).
- Kıtalar birbirine **karışmıyor**; yalnızca dizeler birleşip düzyazı gibi akıyor.
- **İyi haber:** kısa satırlı düzyazı (mektup, adres) şiire çevrilmiyor, doğru işleniyor. Otomatik şiir tanıma eklenirse bu iki tuzağın bozulmaması şart olacak.

### 3.4 Dizin ve başlık
- **PDF yer imleri hiç kullanılmıyor:** yer imli belgede 12 yer imi var, uygulama 0 kullanıyor.
- **Noktalı içindekiler doğru tanınıyor** (12/12 satır; noktalar atılıp "1. Usta çeşme — 1" biçiminde gösteriliyor). Bu bölüm korunacak.
- **Başlık tanıma:** büyük ya da ortalı başlıklar tanınıyor. Yalnızca kalınla ayrılan ya da numaralı ama gövdeyle aynı boyuttaki başlıklar **hiç tanınmıyor** (0/12). Küçük farklı üçüncü düzey başlıklar da kaçıyor (9/12). Başlık düzeyi (ana/alt) bilgisi hiçbir belgede tutulmuyor.
- Kanıtsız belgede (başlıksız düzyazı) uygulama başlık uydurmuyor; bu iyi.

### 3.5 Dergi
- **0/3.** Cümle bütünlüğü %16, %45 ve %18. Metnin büyük kısmı resme çevriliyor ya da kayboluyor (belge başına 148 ila 163 kelime), başlıklar yanlış tanınıyor. Motor bu sayfalarda kendini geri çekmiyor, yani sonuç "emin yanlış".

### 3.6 Okuma görünümü (yazı tipi ve punto değişince)
**Yaslama (düz yazı paragraflarının iki yana yaslı görünmesi):**

| | Yaslı olan ayarlar |
|---|---|
| Telefon | **0 / 8** (hiçbir punto) |
| Masaüstü | **2 / 4** (yalnız küçük iki punto; büyük puntoda sola yaslı) |

Uygulama, satır genişliği yazı boyutunun 21 katından azsa bilerek sola yaslıyor. Bu, senin "mümkün olduğunca iki yana yaslı" hedefinden çok uzak. Ayrıca masaüstünde küçük puntoda **şiir de** yaslanıyor.

### 3.7 Yeni bölüm yeni sayfada
Orijinalde her bölüm yeni sayfadan başlayan belgede, rahat okumada bölüm başlığı sayfanın başında olan oranı: **tüm cihaz ve puntolarda 5 bölümden en çok 3'ü, çoğunlukla 1'i.** Yani motor "yeni sayfadan başla" bilgisini hiç kullanmıyor, bölümler akıp gidiyor.

### 3.8 Başarım
Bu belgelerde metin çıkarma 3 saniyenin altında (ölçüm hassasiyeti yaklaşık 1 saniye). Telefonda daha yavaş olacaktır; ölçemedim.

### 3.9 Eski veriyle uyum
Bugünkü motor kendi altın kaydını **%100 doğru** okuyor (6/6 belge; işaretler aynı metne oturuyor). Ama kodda şunu gördüm: eski işaretleri yeni metne eşleyen kod **paragraf sırasına** bakıyor (i. paragraf yeni listedeki i. paragraf sayılıyor), metne bakmıyor. Yeni motor paragraf sınırlarını değiştirirse işaretler kayar. R2'de eşleme **metne dayalı** olmak zorunda; altın kayıt bunu doğrudan sınayacak.

## 4. Ölçümün güvenilirliği (dürüstçe)
Karneyi hazırlarken aracın kendisinde şu hataları bulup düzelttim: tablo başlıklarının "fazla kelime" sayılması, içindekilerdeki yer tutucuların doğru cevapta kalması, içindekilerdeki noktalı çizgilerin ve ilk geçiş yerinin sıra ölçütünü bozması, tek sütunda "yeni sayfadan başla" kuralının uygulanmaması. Bunlar uygulamanın değil, ölçüm düzeneğinin hatalarıydı.

Kalan sınırlar: belgeler sentetik ve tek yazı tipli, doğru cevap benim tanımım, dergi düzenleri gerçek dergilerden çok daha basit, taranmış ve eski fontlu PDF'ler yok. Bu yüzden gerçek belgeler son hakem.

## 5. R1 ve sonrası için önerilen başarı ölçütleri

| Konu | Ölçüt (bugün → hedef) |
|---|---|
| Sütunlar | 50 rastgele belge: **31/50 → 50/50 doğru**; üç sütun 0/14 → 14/14; **hiçbir "emin yanlış" yok:** ya doğru, ya sayfa orijinale düşer |
| Tablolar | Tek sütunda %100 korunur; dar sütunda ve üç sütunda yanlış tablo 0; tablo yazısı akan metne karışmaz; tablo listesi başlıklarıyla ("Tablo (sayfa 12)" yedeği) ve listeden tabloya atlama |
| Şiir (kullanıcı işareti yok) | Şiir sayfalarında **ya dizeler ≥%95 korunur, ya da sayfa orijinale düşer**; ortalı dizeler başlık sayılmaz; **şiir olmayan kısa satırlı metin (mektup, adres, liste) bozulmaz** |
| Dizin | Yer imi 12/12 doğru sayfaya; içindekiler başlıkla bağlanır; hiç kanıt yoksa liste gösterilmez; yalnızca belirgin ayrım varsa hiyerarşi |
| Yeni bölüm yeni sayfada | Orijinalde öyle olan belgelerde 5/5, her cihaz ve punto |
| Yaslama | Hedefin sayısı aşağıdaki karara bağlı |
| Eski veri | Altın kayıt **%100** |
| Hız | Bugünkünün 1,5 katını aşmaz |
| Gerçek belge | Gerçek belgelerde **eskisinden kötü sayfa yok** |

## 6. Gerçek belge için istediklerim
Birkaçı yeter. Belgeler repoya konmaz, içeriği rapora yazılmaz:
1. Bir **roman**, bir **akademik makale** (iki sütunlu ya da tablolu olursa daha iyi).
2. Bir **şiir kitabı**.
3. Bir **dergi sayısı**.
4. Noktalı içindekiler sayfalı ya da yer imli bir **tez**.
5. **Eski fontlu Türkçe PDF** (ğ yerine ð çıkanlardan), bir **taranmış PDF**, küçük telifsiz bir **.cbr**.
