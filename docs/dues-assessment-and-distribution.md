# Aidat tanımı ve tahakkuk dağıtımı — teknik tasarım

## 1. Kaynak dokümanda görülen mevcut yapı

İncelenen kaynak: `Application Documentation.pdf` (23.11.2026 tarihli AppSheet uygulama dokümantasyonu).

- `Aidat_Tanimlari` tablosunda `Tur_ID` anahtarı, `Donem_Adi`, `Tutar` ve `Son_Dagitim_Tarihi` alanları bulunuyor.
- `Tahakkuklar` tablosunda `Tahakkuk_ID`, `Daire_Ref`, `Tur_Ref`, `Tarih` ve `Borc_Tutari` alanları bulunuyor. `Tur_Ref`, aidat tanımına; `Daire_Ref`, daireye referans veriyor.
- `Daireler` tablosundaki `Secili_Aidat_ID`, aidat tanımına referans veriyor. Daire toplam borcu, ilişkili tahakkukların `Borc_Tutari` alanlarının toplamından hesaplanıyor.
- `AIDAT_DAGITIMINI_BASLAT` bileşik eylemi önce `Zamani_Guncelle` eylemini, ardından `Daireleri_Tetikle` eylemini çalıştırıyor.
- `Zamani_Guncelle`, `Son_Dagitim_Tarihi` alanını `NOW()` ile güncelliyor.
- `Daireleri_Tetikle`, `Daireler` tablosunda `[Daire_No] <> "8"` koşuluyla satır seçiyor ve her seçili daire için `Hatasiz_Tahakkuk_Ekle` eylemini çağırıyor.
- `Hatasiz_Tahakkuk_Ekle`, yeni tahakkukta daire referansını mevcut daireden, tarihi `TODAY()` değerinden, aidat referansını en büyük `Son_Dagitim_Tarihi` değerine sahip tanımdan, borç tutarını da bu tanımın `Tutar` alanından alıyor.
- Kaynak dokümanda bu dağıtım eylemi için onay gereksinimi `No` olarak listelenmiş. Eylem koşulu `true`; dokümante edilen yapı içinde daire/dönem bazında açık bir mükerrer tahakkuk kontrolü görünmüyor.
- Daire 8 istisnası sabit bir daire numarası karşılaştırmasıyla uygulanıyor. Dokümanda bunun yönetilebilir bir muafiyet alanı olduğu gösterilmiyor.

## 2. Kaynağın açıklamadığı noktalar

Dokümantasyon, aynı daire ve dönem için ikinci kez tahakkuk oluşturulmasını engelleyen bir koşul veya benzersiz anahtar göstermiyor. Ayrıca dönem tanımının iş kuralı (aylık/yıllık/özel dönem), geçmiş dağıtımın geri alınma yöntemi, kısmi dağıtımın hata halinde davranışı ve muafiyet gerekçesinin nasıl saklandığı açıklanmıyor. Bunlar mevcut AppSheet davranışı hakkında varsayım yapılmadan yeni sistem için tasarlanmalıdır.

## 3. Yeni uygulama için önerilen iş kuralları

### Ayrı kavramlar
1. **Aidat tanımı:** Dönem etiketi, aidat türü, tutar ve geçerlilik bilgisi.
2. **Tahakkuk:** Belirli bir daireye, belirli bir dönem ve aidat türü için oluşturulan borç kaydı.
3. **Tahsilat:** Gerçek ödeme hareketi. Tahakkuk oluşturmak kasaya para girişi oluşturmaz.

### Muafiyet
- Muafiyet daire bazında `aidat_muaf` boolean alanıyla yönetilir; daire numarasına sabitlenmez.
- İsteğe bağlı muafiyet açıklaması ve başlangıç/bitiş tarihleri tutulur.
- Dağıtım önizlemesinde muaf daireler ve nedenleri görünür.

### Mükerrer kayıt engeli
- Her tahakkuk daire + aidat tanımı/dönemi + aidat türü kombinasyonuna bağlanır.
- Veritabanında aynı kombinasyon için benzersiz kısıt bulunur.
- İstemci tarafındaki kontrol yalnızca kullanıcıya erken uyarı verir; asıl koruma veritabanı kısıtıdır.
- Dağıtım yeniden denenirse mevcut tahakkuklar ikinci kez eklenmez. İşlem, kısmi kayıt bırakmayacak tek veritabanı transaction'ı içinde yürütülür.

### Önizleme ve onay
- Yönetici dönem/tür ve tutarı seçer.
- Sistem dahil edilecek, muaf tutulacak ve daha önce tahakkuk oluşturulmuş daireleri ayrı gösterir.
- Yeni tahakkuk sayısı, muaf sayısı, atlanan mükerrer sayısı ve toplam tutar gösterilir.
- Açık bir onay olmadan kayıt oluşturulmaz.
- Onay anında sunucu kontrolleri yeniden çalıştırılır; önizlemeden sonra değişen veriler varsa işlem durdurulup yeni önizleme istenir.

### Hata, düzeltme ve denetim
- Üretim dağıtımı atomik olmalıdır: ya tüm uygun tahakkuklar oluşturulur ya hiçbiri.
- Tahakkuk finansal geçmişten fiziksel olarak silinmez. Hatalı kayıt iptal/ters kayıt yöntemiyle kapatılır.
- İptal, yeniden dağıtım ve tutar değişikliği; kullanıcı, zaman, gerekçe ve önceki/yeni değerlerle denetim izine yazılır.
- Tahsilatlar tahakkuk kayıtlarından ayrı kalır; dağıtım hiçbir şekilde tahsilat veya kasa hareketi üretmez.

## 4. Veri modeli için başlangıç taslağı

- `dues_definitions`: id, period_label, dues_type, amount, effective_date, status, created_at, created_by.
- `apartments`: mevcut daire kimliği ve iletişim alanları; ayrıca `aidat_muaf`, `muafiyet_notu`, isteğe bağlı geçerlilik tarihleri.
- `assessments`: id, apartment_id, dues_definition_id, assessment_date, amount, status, batch_id, created_at, created_by.
- Benzersizlik: `UNIQUE(apartment_id, dues_definition_id)` (aynı tanımın her daireye tek tahakkuku).
- `assessment_batches`: dağıtımın kim tarafından, ne zaman, hangi önizleme/onay özetiyle başlatıldığını saklar.
- `audit_log`: kritik değişikliklerin aktör, zaman, nesne, eski/yeni değer ve gerekçesini tutar.

Bu şema bir tasarım önerisidir; henüz veritabanı migration'ı değildir.

## 5. Prototip kapsamı ve sınırlar

Prototipe yalnızca sentetik dairelerle çalışan bir aidat dağıtımı ekranı eklenmiştir: muafiyet aç/kapat, dönem/tutar/tarih girme, önizleme, mükerrer dönem kaydını atlama ve açık onayla demo tahakkuk oluşturma. Bu kayıtlar yalnızca tarayıcı belleğinde yaşar; sayfa yenilenince kaybolur. AppSheet, Google Sheets veya herhangi bir gerçek veri kaynağına bağlantı yoktur.

Prototip; gerçek veritabanı transaction'ı, eşzamanlı kullanıcı koruması, kalıcı audit log veya üretim güvenliği sağlamaz. Bunlar backend aşamasında uygulanmadan gerçek mali kayıt için kullanılmamalıdır.
