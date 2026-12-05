// Sentetik test belgelerinin içeriği. Hepsi bu dosyada yazılmış özgün metinlerdir (telif sorunu yok).
// Her belge "bloklar" listesidir; hem belgeyi üretmek hem de "doğru cevabı" (beklenen yapı) çıkarmak için kullanılır.
// Blok türleri: baslik (seviye), paragraf (hizalama), dize (şiir satırları), alinti, dipnot, madde

export const LOREM = [
  "Kıyıdaki eski değirmenin çarkı, o yıl nehir taştığında bir daha dönmedi. Köylüler bunu uğursuzluk saydı; yalnızca çocuk Ayşe, çarkın sustuğu günden beri suyun sesini daha iyi duyduğunu söylerdi.",
  "Sabah erkenden yola çıkan Mehmet, çayırlığın ortasında durup uzun uzun gökyüzüne baktı. Bulutlar doğudan batıya doğru ağır ağır akıyor, şehrin çan sesleri ise rüzgârla birlikte dağılıyordu. Ağzında tuhaf bir tat vardı; ğ, ş, ı, ö, ü ve ç harflerinin hepsini içeren o eski türküyü mırıldandı.",
  "Akşama doğru köye vardığında kapılar kapanmış, bacalardan ince dumanlar yükselmeye başlamıştı. Muhtarın evinin önünde toplanan kalabalık, kimsenin anlamadığı bir şeyi tartışıyordu. Mehmet kalabalığa karışmadı; ahırın yanındaki taş sıraya oturup beklemeyi seçti.",
  "Gece yarısına doğru yağmur başladı. Önce tek tük damlalar, sonra bardaktan boşanırcasına bir sağanak. Çatıdan süzülen su, avlunun ortasındaki eski kuyunun taşlarını yıkarken yeni bir şarkı gibi bir ses çıkarıyordu.",
  "Ertesi sabah değirmenin çarkı, kimse dokunmadığı hâlde bir kez döndü. Bunu gören tek kişi Ayşe oldu; ama ona kimse inanmadı, çünkü büyükler gördüklerine değil, alıştıklarına inanırdı."
];

export const belgeler = {
  roman: {
    ad: "roman",
    baslik: "Değirmenin Çarkı",
    yazar: "Örnek Yazar",
    bloklar: [
      { t: "baslik", s: 1, m: "Birinci Bölüm" },
      ...LOREM.map(m => ({ t: "paragraf", h: "yasli", m })),
      { t: "baslik", s: 1, m: "İkinci Bölüm" },
      ...LOREM.map((m, i) => ({ t: "paragraf", h: "yasli", m: m + " " + LOREM[(i + 2) % LOREM.length] })),
      { t: "baslik", s: 1, m: "Üçüncü Bölüm" },
      ...LOREM.map((m, i) => ({ t: "paragraf", h: "yasli", m: LOREM[(i + 1) % LOREM.length] + " " + m })),
      { t: "baslik", s: 1, m: "Dördüncü Bölüm" },
      ...LOREM.map((m, i) => ({ t: "paragraf", h: "yasli", m: m + " " + LOREM[(i + 3) % LOREM.length] + " " + LOREM[(i + 4) % LOREM.length] }))
    ]
  },

  makale: {
    ad: "makale",
    baslik: "Kırsal Yerleşimlerde Su Yapılarının Toplumsal Rolü",
    yazar: "Örnek Araştırmacı",
    bloklar: [
      { t: "baslik", s: 0, m: "Kırsal Yerleşimlerde Su Yapılarının Toplumsal Rolü" },
      { t: "paragraf", h: "sola", m: "Örnek Araştırmacı · Örnek Üniversitesi" },
      { t: "baslik", s: 2, m: "Özet" },
      { t: "paragraf", h: "yasli", m: "Bu çalışma, kırsal yerleşimlerde değirmen, çeşme ve kuyu gibi su yapılarının toplumsal ilişkileri nasıl biçimlendirdiğini incelemektedir. Alan çalışması, otuz hanelik bir köyde yürütülmüş; bulgular üç başlık altında toplanmıştır." },
      { t: "baslik", s: 2, m: "1. Giriş" },
      { t: "paragraf", h: "yasli", m: LOREM[0] + " Bu gözlem, çalışmanın çıkış noktasını oluşturmuştur.¹" },
      { t: "dipnot", n: 1, m: "Gözlem, 2019 yazında kaydedilmiştir; ayrıntılar ek tabloda verilmiştir." },
      { t: "paragraf", h: "yasli", m: LOREM[1] + " " + LOREM[2] },
      { t: "baslik", s: 2, m: "2. Yöntem" },
      { t: "baslik", s: 3, m: "2.1. Örneklem" },
      { t: "paragraf", h: "yasli", m: LOREM[3] + " " + LOREM[4] },
      { t: "baslik", s: 3, m: "2.2. Veri toplama" },
      { t: "paragraf", h: "yasli", m: LOREM[2] + " " + LOREM[0] + " " + LOREM[1] },
      { t: "baslik", s: 2, m: "3. Bulgular" },
      { t: "paragraf", h: "yasli", m: LOREM[4] + " " + LOREM[3] + " " + LOREM[2] },
      { t: "alinti", m: "“Su, köyde yalnızca içilen bir şey değil, konuşulan, paylaşılan ve bazen kavga edilen bir şeydi.” (Görüşmeci 7)" },
      { t: "paragraf", h: "yasli", m: LOREM[1] + " " + LOREM[0] + " " + LOREM[4] },
      { t: "baslik", s: 2, m: "4. Tartışma" },
      { t: "paragraf", h: "yasli", m: LOREM[3] + " " + LOREM[1] + " " + LOREM[2] + " " + LOREM[0] },
      { t: "baslik", s: 2, m: "5. Sonuç" },
      { t: "paragraf", h: "yasli", m: LOREM[0] + " " + LOREM[4] },
      { t: "baslik", s: 2, m: "Kaynakça" },
      { t: "madde", m: "Örnek, A. (2018). Köyde su ve toplum. Örnek Yayınları." },
      { t: "madde", m: "Deneme, B. (2020). Değirmenler üzerine notlar. Örnek Dergi, 12(3), 45–67." },
      { t: "madde", m: "Sentetik, C. (2021). Kuyu çevresinde sosyal yaşam. Örnek Yayınları." }
    ]
  },

  siir: {
    ad: "siir",
    baslik: "Küçük Şiirler",
    yazar: "Örnek Şair",
    bloklar: [
      { t: "baslik", s: 1, m: "Akşam" },
      { t: "dize", satirlar: [
        "Akşam iner usulca",
        "dağların omzuna,",
        "bir kuş geçer sessizce",
        "uzak bir ağaca.",
        "",
        "Köyün bacalarından",
        "ince bir duman yükselir;",
        "kimse bilmez, kimsenin",
        "aklından neler geçer." ] },
      { t: "baslik", s: 1, m: "Değirmen" },
      { t: "dize", satirlar: [
        "Çark döner, su akar,",
        "      yıllar geçer bir bir;",
        "çocuk büyür, ev yıkılır,",
        "      geriye yalnız ses kalır.",
        "",
        "Ve ben, ağır ağır,",
        "o sesin peşinden,",
        "taş sıraya oturur,",
        "bekler dururum." ] },
      { t: "baslik", s: 1, m: "Çok Uzun Dizeli Bir Şiir" },
      { t: "dize", satirlar: [
        "Bu dize bilerek çok uzun tutuldu, öyle ki küçük bir ekranda ve büyük bir yazı boyutunda tek satıra sığmayacak, bir sonraki satıra taşacak;",
        "kısa dize.",
        "Yine bilerek uzatılmış ikinci bir dize daha, taşan kısmın öteki dizelere karışmaması gerektiğini sınamak için yazılmış durumda;",
        "son." ] },
      { t: "baslik", s: 1, m: "Yağmur" },
      { t: "dize", satirlar: [
        "Yağmur başladı,",
        "önce tek tük,",
        "sonra bardaktan boşanırcasına;",
        "",
        "",
        "kuyunun taşları",
        "yıkandı, ağardı,",
        "yeni bir şarkı çıktı",
        "çatıdan avluya." ] }
    ]
  }
};

// Bir belgenin düz metni (karşılaştırma için): başlıklar, paragraflar, dizeler, hepsi sırayla
export function duzMetin(b) {
  const out = [];
  for (const x of b.bloklar) {
    if (x.t === "dize") out.push(...x.satirlar.filter(Boolean).map(s => s.trim()));
    else out.push(x.m);
  }
  return out;
}
