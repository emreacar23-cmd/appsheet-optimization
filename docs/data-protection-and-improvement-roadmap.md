# Veri Koruma Politikası ve Ürün İyileştirme Yol Haritası

Durum: Onaylanmış proje ilkeleri ve önerilen geliştirme kapsamı  
Hedef branch: `design/mobile-first-v1`

## 1. Değiştirilemez veri koruma ilkesi

Mevcut AppSheet uygulaması ve bağlı Google Sheets dosyaları, kullanıcı tarafından açıkça başka bir karar verilmedikçe üretim sistemi olarak kalır.

Yeni uygulama geliştirilirken:
- AppSheet tablolarına, Google Sheets hücrelerine, satırlarına, sütunlarına veya formüllerine yazma yapılmaz.
- AppSheet uygulama ayarları, eylemleri, görünümleri, botları ve ifadeleri değiştirilmez.
- Canlı veri kaynağına test, deneme, toplu güncelleme veya migration çalıştırılmaz.
- Canlı sisteme çift yönlü senkronizasyon kurulmaz.
- Testler yalnızca sentetik/anonymize örnek veriler ve bağımsız geliştirme veritabanında yapılır.
- Üretim bağlantısı gerekiyorsa önce yalnızca salt-okunur erişim tasarlanır; kullanıcı açıkça onaylamadan bu bağlantı da etkinleştirilmez.
- Canlıya geçiş ayrı bir proje aşamasıdır. Öncesinde doğrulanmış yedek, geri dönüş planı, mutabakat ve kullanıcı onayı zorunludur.

Bu proje kapsamında GitHub'a yalnızca tasarım, kod, şema ve sentetik test verileri konur. Gerçek sakin adları, telefonlar, finansal kayıtlar, parolalar, tokenlar veya Google erişim bilgileri commit edilmez.

## 2. Yedekleme ve geri dönüş

Mevcut veri için doğrulanmış ikinci bir kopya olmadığı için, canlı veriyle herhangi bir işlemden önce yedekleme ön koşuldur.

Önerilen güvenli sıra:
1. AppSheet ve Google Sheets üzerinde hiçbir değişiklik yapmadan, Google Sheets dosyasının bağımsız bir kopyasını oluştur.
2. Kopyanın açıldığını, tüm sekmelerin ve satırların bulunduğunu, formül ve biçimlerin beklenen şekilde korunduğunu doğrula.
3. Kopyayı orijinal dosyadan ayrı bir erişim alanında sakla.
4. Geri yükleme/geri dönüş yöntemini belgeleyip mümkünse kopya üzerinde doğrula.
5. Bu işlemler doğrulanana kadar canlı veriyle entegrasyon veya migration yapma.

Not: Google Drive bağlantısı bu çalışma ortamında kullanılabilir kabul edilmemelidir. Yedekleme kullanıcı tarafından Google Sheets/Drive arayüzünde yapılabilir; yeni uygulama bu adımı kendiliğinden gerçekleştirdiğini varsaymaz.

Yeni uygulama canlıya alınırsa:
- PostgreSQL otomatik günlük yedekleme ve belirli aralıklarla geri yükleme testi.
- Yedeklerin şifrelenmesi ve uygulama sunucusundan ayrı tutulması.
- İşlem öncesi/sonrası geri dönüş noktaları.
- Yedekleme başarısızlığında yönetici uyarısı.
- Belirlenmiş RPO/RTO hedefleri ve düzenli restore tatbikatı.

## 3. Yeni uygulamaya eklenmesi kararlaştırılan iyileştirmeler

### 3.1 Aidat dağıtımı için güvenli önizleme ve mükerrer kayıt koruması
- Dağıtım öncesi dönem, aidat türü, tutar, dahil edilen daireler, muaf daireler ve toplam borç gösterilir.
- Yönetici açıkça onaylamadan kayıt oluşturulmaz.
- Aynı daire + aidat dönemi + aidat türü kombinasyonu için benzersiz veritabanı kısıtı uygulanır.
- Aynı işlem tekrar gönderilirse ikinci tahakkuk oluşturulmaz; önceki işlem sonucu gösterilir.
- Dağıtımın kim tarafından, ne zaman başlatıldığı ve sonucu kaydedilir.
- Başarısız dağıtım yarım kayıt bırakmayacak şekilde transaction içinde yürütülür.

### 3.2 Değiştirilebilir aidat muafiyeti
- Daire kaydında `Aidat_Muaf` alanı bulunur.
- İsteğe bağlı `Muafiyet_Aciklama` tutulur.
- Muafiyet değişiklikleri audit log'a yazılır.
- Dağıtım önizlemesinde muaf daireler ayrıca listelenir.
- Mevcut AppSheet'teki sabit daire numarası koşulu yeni uygulamaya taşınmaz.

### 3.3 Finansal kayıt güvenliği
- Tahsilat ve gider kayıtları varsayılan olarak silinmez.
- Hatalı kayıtlar iptal/ters kayıt ve gerekçe ile düzeltilir.
- Her hareketin işlem tarihi, oluşturan kullanıcı, kaynak ve değişiklik geçmişi tutulur.
- Para tutarları kayan nokta yerine uygun decimal/numeric türüyle saklanır.
- Kasa bakiyesi, açılış bakiyesi + gelir - gider hareketlerinden hesaplanır; elle tutulan bağımsız bakiye alanı tek doğruluk kaynağı yapılmaz.
- Kasa hareketleri için tarih aralığı ve hesap bazlı mutabakat raporu bulunur.

### 3.4 Makbuz ve belge yönetimi
- Tahsilat sonrası uygulama içinde makbuz görüntülenir.
- PDF oluşturma, yazdırma ve cihazın paylaşım menüsüyle WhatsApp'a iletme desteklenir.
- WhatsApp'a otomatik gönderim iddia edilmez; kullanıcı paylaşımı onaylar.
- Makbuz numarası benzersiz ve değişmez olur.
- Makbuz dosyaları herkese açık URL ile sunulmaz; indirmede yetki kontrolü yapılır.
- Gider belgesi/fotoğrafı özel dosya depolamasında saklanır.

### 3.5 Raporlar ve dışa aktarma
- Yönetici: gelir, gider, net hareket, kasa bakiyesi, tahakkuk, tahsilat ve alacak raporları.
- Daire bazlı borç ve ödeme dökümü.
- Gider kategorisi ve kasa hesabı bazlı rapor.
- Tarih aralığı filtresi.
- CSV ve PDF dışa aktarma.
- Sakin: yalnızca kendi dairesinin borç, tahakkuk, ödeme ve makbuz bilgileri.

### 3.6 Denetim ve güvenlik
- Finansal ve yönetimsel kritik işlemler değiştirilemeyen audit log'a yazılır.
- Kullanıcı askıya alma, parola sıfırlama ve daire hesabı eşleştirme kaydedilir.
- Her API isteğinde rol ve daire kapsamı sunucu tarafında doğrulanır.
- Sakin hesapları yalnızca kendilerine atanmış daireye erişebilir.
- Oturum iptali ve giriş denemesi hız sınırlaması uygulanır.
- Gerçek kişisel veriler geliştirme ve test ortamına kopyalanmaz.

### 3.7 Mobil kullanım
- PWA: telefona ana ekran uygulaması gibi eklenebilir.
- Dört ana alt menü: Ana Sayfa, Daireler, İşlemler, Raporlar.
- Büyük dokunma alanları, kısa formlar ve arama/filtreleme.
- Form gönderiminde çift dokunma ve ağ tekrar denemelerine karşı idempotency koruması.
- Finansal kayıtlar için çevrimdışı yazma ilk sürümde kapalı tutulur; bağlantı geri geldiğinde mükerrer veya çakışan hareket oluşması önlenir.
- Daha sonra yalnızca güvenli, salt-okunur çevrimdışı görünüm değerlendirilebilir.

## 4. Veri aktarımı ve mutabakat planı

Canlıya geçiş kararı verilirse:
1. Mevcut veri kaynağına dokunmadan yedek kopya alınır ve doğrulanır.
2. Şema eşleştirmesi yapılır; kaynak sütunlar ile hedef alanlar tek tek belgelenir.
3. Önce sentetik veriyle aktarım testi yapılır.
4. Onaylı yedek kopyadan ayrı bir staging veritabanına tek seferlik aktarım yapılır.
5. Kayıt sayıları, daire sayıları, dönemsel tahakkuk toplamları, tahsilat toplamları, gider toplamları ve kasa bakiyeleri karşılaştırılır.
6. Yetki, makbuz ve rapor kabul testleri tamamlanır.
7. Kullanıcıya fark raporu sunulur.
8. Kullanıcı açıkça onaylamadan canlıya geçilmez.
9. Geçişte geri dönüş planı hazır tutulur; AppSheet/Sheets kaynağı silinmez veya değiştirilmez.

İlk sürümde Google Sheets ile eşzamanlı çift yönlü yazma yapılmayacaktır. Tek bir sistemin aynı anda finansal kaydın sahibi olması gerekir.

## 5. Geliştirme aşamaları

### Aşama 0 — Koruma ve tasarım
- Bu koruma politikası.
- Şema ve ekran tasarımları.
- Sentetik örnek veri.
- Canlı bağlantı yok.

### Aşama 1 — Mobil prototip
- Giriş ekranı.
- Yönetici kullanıcı yönetimi.
- Sakin hesabı ekranları.
- Ana sayfa ve daire listesi.
- Sentetik veriler.

### Aşama 2 — Finansal işlemler
- Tahsilat ve gider.
- Tahakkuk dağıtımı önizleme/onay/idempotency.
- Muafiyet yönetimi.
- Makbuzlar.
- Audit log.

### Aşama 3 — Raporlama ve test
- Raporlar, CSV/PDF.
- Yetki testleri.
- Finansal mutabakat testleri.
- Yedekleme ve geri yükleme tatbikatı.

### Aşama 4 — Veri aktarımı için hazırlık
- Önce doğrulanmış yedek kopya.
- Salt-okunur analiz ve eşleştirme.
- Staging aktarımı ve mutabakat.
- Açık kullanıcı onayı olmadan üretime geçiş yok.

## 6. AppSheet dokümantasyonundan gelen teknik notlar

Mevcut dokümantasyon yedi tablo, 66 sütun, 21 görünüm ve 33 eylem tanımlıyor. Kaynak tablolar Google Sheets ve güncelleme izni `ALL_CHANGES` olarak belgelenmiş. Bu nedenle üretim verisi üzerinde deneme yapılması özellikle sakıncalıdır.

Dokümantasyondaki aidat dağıtım eylemi `Zamani_Guncelle` ve `Daireleri_Tetikle` adımlarını birleştiriyor; `Daireleri_Tetikle` seçiminde `[Daire_No] <> "8"` koşulu var ve `Hatasiz_Tahakkuk_Ekle` yeni tahakkuk kaydı ekliyor. Dokümanda bu eylem için ön onay veya aynı dönem tahakkuk mükerrerliğini engelleyen bir koşul gösterilmiyor. Bu, yeni uygulamada önizleme, onay, transaction ve unique constraint ile ele alınacaktır.

Bu notlar mevcut uygulamada değişiklik yapma talimatı değildir.

## 7. Kesinlikle yapılmayacaklar

- AppSheet uygulamasını silmek, devre dışı bırakmak veya yeniden yapılandırmak.
- Google Sheets'te satır/sütun/formül düzenlemek.
- Canlı veriye test kaydı eklemek veya kayıt silmek.
- Canlı veriye otomatik çift yönlü senkronizasyon kurmak.
- Gerçek verileri GitHub'a yüklemek.
- Yedek doğrulanmadan veri aktarımı veya canlıya geçiş yapmak.
- Kullanıcının açık onayı olmadan yeni sistemi mevcut sistemin yerine geçirmek.
