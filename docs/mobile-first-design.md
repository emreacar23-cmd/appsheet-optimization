# Aidat Yönetim Sistemi — Mobil Öncelikli Ürün Tasarımı

## 1. Ürün hedefi

AppSheet'ten bağımsız, telefon ekranında hızlı ve anlaşılır çalışan bir apartman aidat/kasa yönetim uygulaması oluşturmak.

Tasarım ilkeleri:
- Günlük işlemler en fazla birkaç net adımda tamamlanmalı.
- Ana gezinme en fazla dört ana bölümden oluşmalı.
- Kullanıcı aynı işi yapmak için farklı menüler arasında dolaşmamalı.
- Tutar, bakiye ve borç bilgileri belirgin olmalı.
- Kayıt oluşturma ve düzeltme işlemleri izlenebilir olmalı.
- Mevcut AppSheet uygulaması, yeni sistem kabul testlerinden geçene kadar değiştirilmemeli.

## 2. Ana gezinme

Mobil alt menü:
1. **Ana Sayfa**
2. **Daireler**
3. **İşlemler**
4. **Raporlar**

Ayarlar, kategori tanımları ve yönetici muafiyeti gibi seyrek kullanılan işlevler profil/ayarlar alanında bulunur; ana gezinmede ayrı sekme olmaz.

### Ana Sayfa
- Kasa mevcudu
- Toplam tahakkuk (seçili dönem)
- Toplam tahsilat
- Toplam kalan alacak
- Borç bakiyesi bulunan daire sayısı
- Son hareketler
- Hızlı işlem kısayolları: Tahsilat Al, Gider Ekle, Aidat Dağıt

Ana ekranda özet rakamlar salt okunur gösterilir. Her özet kartı ilgili filtrelenmiş listeye açılır.

### Daireler
- Daire numarasına göre sıralı liste
- Arama: daire no, sakin adı
- Liste satırı: daire no, sakin adı, güncel bakiye
- Borçlu / alacaklı / bakiyesi sıfır filtreleri
- Daire detayında iletişim, aidat muafiyeti, tahakkuk geçmişi, ödeme geçmişi ve bakiye

Daire detayındaki birincil işlem: **Tahsilat Al**. Form, daireyi ve işlem türünü otomatik doldurur.

### İşlemler
Tek bir işlem merkezi; iki büyük işlem türü:
- **Tahsilat**
- **Gider**

Altında hareket geçmişi ve filtreler:
- Tarih aralığı
- İşlem türü
- Daire
- Gider kategorisi
- Kasa hesabı

Hareket düzenleme yetkisi sınırlı olmalı. Finansal kaydı silmek yerine iptal/ters kayıt yaklaşımı tercih edilir; her değişiklik denetim kaydına yazılır.

### Raporlar
İki katmanlı sunum:
- **Özet:** Bu ay gelir, gider, net değişim, kasa bakiyesi, tahakkuk, tahsilat ve kalan alacak.
- **Detay:** Daire borç dökümü, dönem tahakkuk listesi, tahsilat listesi, gider kategorisi analizi, kasa ekstresi ve tarih aralığı raporu.

Raporlar varsayılan olarak son tamamlanan/aktif dönemi açar. Tarih ve dönem filtreleri kolay erişilir olmalı. Dışa aktarma (CSV/PDF) ikinci aşama kapsamıdır.

## 3. Mobil işlem akışları

### Tahsilat alma
1. Daire seç (Daireler ekranından gelindiyse otomatik seçili).
2. Güncel borç ve geçmiş ödemeler gösterilir.
3. Tutar girilir; varsayılan tutar borcun tamamı değildir, kullanıcı açıkça seçer.
4. Tarih, kasa hesabı ve isteğe bağlı açıklama.
5. Kaydetmeden önce kısa onay özeti.
6. Başarılı kayıttan sonra uygulama içi makbuz sayfası açılır.

Makbuz sayfası:
- Apartman/yönetim adı (ayar)
- Makbuz numarası
- Tarih
- Daire ve ödeyen
- Tutar
- Açıklama
- Kasa hesabı
- Önceki bakiye, ödeme sonrası bakiye (hesaplanabiliyorsa)
- Paylaş / WhatsApp / Yazdır-PDF

WhatsApp davranışı: uygulama paylaşım menüsü veya wa.me bağlantısı ile önceden doldurulmuş metin ve makbuz bağlantısı paylaşılır. WhatsApp mesajının otomatik gönderildiği varsayılmaz. PDF/ek dosyanın WhatsApp'a eklenmesi cihazın paylaşım akışıyla yapılır.

### Gider ekleme
1. Tutar
2. Gider kategorisi
3. Kasa hesabı
4. Tarih
5. Açıklama
6. İsteğe bağlı fiş/dekont fotoğrafı
7. Onay ve kaydet

Gider kaydında kategori ve açıklama görünür olmalı; fotoğraf zorunlu olmamalı.

### Aidat dağıtımı
1. Aidat dönemi/tanımı seç.
2. Tutar ve dönem bilgisi kontrol edilir.
3. Sistem muaf olmayan daireleri ve üretilecek tahakkuk sayısını önizler.
4. Kullanıcı toplam tutarı ve daire listesini görür.
5. Açık onay sonrası dağıtım tek işlem olarak çalışır.
6. Sonuç ekranında oluşturulan kayıt sayısı ve varsa atlanan daireler gösterilir.

Dağıtım tekrarlanırsa aynı daire-dönem için ikinci tahakkuk oluşmamalıdır. Sunucu tarafında benzersiz kısıt/idempotency kontrolü zorunludur. Mevcut AppSheet belgesinde dağıtım aksiyonunun her daire için Tahakkuklar tablosuna kayıt eklediği, ancak aksiyon koşulunun yalnızca true olduğu görülüyor; belgede mükerrer kayıt engeli görünmüyor. Bu nedenle mevcut tekrar davranışı canlı veriyle ayrıca doğrulanmadan güvenli kabul edilmemelidir.

## 4. Yönetici aidat muafiyeti

Daire kaydında:
- `Aidat_Muaf` (boolean, varsayılan false)
- İsteğe bağlı `Muafiyet_Aciklama`

Örnek: mevcut yönetici 8 numaralı daireyse 8 muaf, 9 normal olur. Yönetici değişince ayarlardan işaretler değiştirilir; dağıtım mantığında daire numarası sabit kodlanmaz.

Dağıtım önizlemesinde muaf daireler ayrıca listelenir. Muafiyet değişiklikleri kullanıcı ve zaman bilgisiyle kaydedilir. İleri aşamada geçmiş dönem muafiyetlerini korumak gerekirse başlangıç/bitiş tarihli yönetici görevlendirme tablosuna geçilebilir.

## 5. Makbuz ve belge davranışı

- Her tahsilat için değişmez bir makbuz numarası üretilir.
- Makbuz, kayda bağlı kalıcı bir görünüm olmalı; tekrar açıldığında aynı tutar ve işlem bilgilerini göstermeli.
- Makbuzun PDF çıktısı ilk sürümde sunucu tarafında üretilebilir.
- WhatsApp paylaşımı kullanıcı eylemiyle başlatılır; uygulama WhatsApp üzerinden sessiz/otomatik gönderim yapıyormuş gibi davranmaz.
- Makbuz bağlantısı kimlik doğrulamasız herkese açık olmamalı. Paylaşım için süreli ve tahmin edilemez erişim bağlantısı veya PDF paylaşım dosyası kullanılmalı.

## 6. Erişilebilirlik ve mobil kullanılabilirlik

- Tek sütunlu düzen; küçük ekranda yatay kaydırmalı tablo yok.
- Dokunma hedefleri yaklaşık 44 px veya daha büyük.
- Para değerleri sağa hizalı ve binlik ayraçlı.
- Kritik eylemler net metinle etiketlenir; yalnızca ikon kullanılmaz.
- Formlarda gereksiz alanlar gizlenir; gelişmiş alanlar isteğe bağlı açılır.
- Kaydetme sırasında çift dokunma ile çift kayıt oluşması engellenir.
- Başarılı/başarısız kayıt mesajları açık ve işlem sonucunu belirten şekilde gösterilir.
- Zayıf bağlantıda kaydetme durumu kullanıcıya açıkça bildirilir; finansal işlem çevrimdışı sıraya alınıp sessizce bekletilmez.

## 7. Kapsam dışı / sonraki aşama

İlk sürüme otomatik banka entegrasyonu, çevrimiçi ödeme alma, çoklu apartman, sakin portalı, otomatik WhatsApp API gönderimi ve karmaşık muhasebe entegrasyonu dahil değildir. Gereksinim doğrulanırsa ayrı karar kaydıyla eklenir.

## 8. Kabul kriterleri

- Ana gezinme dört ana bölümle sınırlı.
- Tahsilat, daire detayından en fazla kısa bir form akışıyla tamamlanır.
- Makbuz hem uygulama içinde açılır hem WhatsApp paylaşımına sunulur.
- Gider formu mobilde tek sütun ve temel alanlardan oluşur.
- Aidat dağıtımı önizleme ve onay olmadan çalışmaz.
- Aynı dönem/daire için mükerrer tahakkuk veritabanı düzeyinde engellenir.
- Yönetici muafiyeti daire numarasına bağlı sabit kural değildir.
- Finansal hareketlerde değişiklik geçmişi tutulur.
- Raporlarda özet ve detay aynı veri hesaplama kurallarını kullanır.
- Üretim geçişi için ayrıca açık onay alınır.
