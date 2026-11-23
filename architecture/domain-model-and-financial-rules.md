# Yeni Sistem — Alan Modeli ve Finansal İş Kuralları

## 1. Amaç ve tasarım ilkesi

Bu belge, bağımsız aidat yönetim uygulamasının iş modelini tanımlar. Eski AppSheet uygulaması yalnızca geçmiş işleyişi anlamak için referanstır; yeni veri modeli, ekranlar ve süreçler AppSheet tablolarını veya uygulama biçimini taklit etmek zorunda değildir.

Temel öncelikler:
1. Finansal kayıtların doğruluğu ve izlenebilirliği.
2. Yanlışlıkla veri kaybını önleme.
3. Yönetici için sade ve hızlı kullanım.
4. Sakin için yalnızca kendi dairesine ait bilgilerin güvenli gösterimi.
5. İleride genişletilebilecek, ancak ilk sürümde gereksiz karmaşıklık yaratmayan mimari.

Bu belge tasarım kararıdır; henüz veritabanı migration'ı veya üretim uygulaması değildir.

## 2. Kasa kararı

**İlk sürümde tek kasa vardır.** Nakit ve banka için ayrı kasa hesapları veya ayrı bakiye ekranları oluşturulmayacaktır.

- Tek kasa bakiyesi, doğrulanmış açılış bakiyesi + tahsilatlar − giderler üzerinden hesaplanır.
- Tahakkuk oluşturulması kasaya para girişi oluşturmaz.
- Tahsilat kasaya giriş, gider kasadan çıkış oluşturur.
- Aynı para hareketi birden fazla kez gelir/gider sayılmaz.
- Açılış bakiyesi doğrulanana kadar kasa bakiyesi "Belirlenmedi" olarak gösterilir; eski AppSheet bakiyesi devralınmaz.
- Tek kasa kararı, tahsilatın ödeme yönteminin (nakit/havale vb.) açıklama veya yöntem alanında kaydedilmesine engel değildir. Bu alanlar ayrı kasa/banka bakiyesi yaratmaz.

## 3. Birbirinden ayrı tutulacak finansal kavramlar

### 3.1 Aidat planı / borç tanımı
Bir ücretin ne için, hangi dönem veya sıklıkla ve hangi tutarla tahakkuk ettirileceğini tanımlar. Tutar değişiklikleri geçerlilik tarihiyle yönetilir. Plan değişikliği daha önce oluşturulmuş tahakkukları geriye dönük değiştirmez.

Örnekler: aylık aidat, dönemsel ek ödeme, tek seferlik özel gider payı.

### 3.2 Tahakkuk
Belirli bir daire için belirli bir dönem ve borç türünde doğan borçtur. Tahakkuk para girişi değildir ve kasa bakiyesini değiştirmez.

Önerilen alanlar:
- daire
- borç/aidat tanımı
- dönem başlangıç/bitişi veya açık dönem anahtarı
- tahakkuk tarihi ve son ödeme tarihi
- tutar
- durum (aktif/iptal)
- dağıtım grubu/batch bağlantısı
- oluşturan kişi ve zaman

Aynı daireye aynı borç tanımı ve dönem için ikinci kez aktif tahakkuk oluşturulması veritabanı seviyesinde engellenmelidir.

### 3.3 Tahsilat
Gerçekte alınmış bir ödemeyi temsil eder. Tahsilat kaydı, borçtan ayrı tutulur.

Önerilen alanlar:
- daire
- tahsilat tarihi
- tutar
- ödeme yöntemi (nakit, havale/EFT veya diğer)
- açıklama ve varsa banka/dekont referansı
- tek kasa bağlantısı
- makbuz bilgisi/ek dosya
- durum, oluşturan kişi ve zaman

Tahsilatın hangi borçları kapattığı ayrıca tahsis/mahsup kayıtlarıyla gösterilir.

### 3.4 Tahsilat tahsisi (mahsup)
Bir tahsilatın ne kadarının hangi tahakkuka uygulandığını gösterir. Tahsilat makbuzu ile borç kapatma işlemi aynı şey değildir.

Örnek: 3.000 TL tahsilat, üç ayrı aya ait 1.000 TL tahakkuka mahsup edilebilir. Tahakkuk yoksa tutar daire lehine avans/alacak olarak bekletilebilir. Kısmi ödeme halinde tahakkukun kalan borcu açık kalır.

İlk sürüm önerisi:
- Varsayılan tahsis sırası en eski vadesi geçmiş/açık borçtan başlamak.
- Yönetici tahsis önizlemesini görebilmeli ve gerekirse dağılımı değiştirebilmeli.
- Tahsilatın mahsup edilmemiş kısmı kaybolmamalı; daire kredisi/avans olarak izlenmeli.
- Aynı tutar hem mahsup hem yeni gelir olarak ikinci kez sayılmamalı.

### 3.5 Gider
Apartman adına yapılan gerçek harcamadır. Tarih, tutar, kategori, açıklama, ödeme yapılan kişi/kurum ve varsa fiş/fatura dosyası tutulur. Gider tek kasa bakiyesini azaltır.

### 3.6 Tek kasa hareketi
Kasa bakiyesi, tahsilat ve gider kayıtlarından türetilir. Kullanıcıya her tahsilat/gider için tek bir finansal olay kaydı gösterilir. Tahakkuk, mahsup ve raporlama kayıtları kasa hareketi gibi tekrar sayılmaz.

## 4. Daire bakiyesi ve kasa bakiyesi

Bu iki bakiye farklı sorulara cevap verir ve birbirine karıştırılmamalıdır.

- **Daire borç bakiyesi:** Aktif tahakkuklar − bu tahakkuklara yapılmış tahsilat mahsupları − geçerli düzeltmeler. Daire lehine mahsup edilmemiş avans/kredi ayrıca gösterilir.
- **Kasa bakiyesi:** Doğrulanmış açılış kasa tutarı + tahsilatlar − giderler.
- Tahsilatın borca mahsup edilmesi kasada ikinci bir hareket yaratmaz.
- Tahakkuk oluşturulması daire alacağını artırır, kasayı değiştirmez.
- İade yapılırsa hem daire hesabındaki etkisi hem kasadan çıkan gerçek tutar ayrı ve bağlantılı biçimde kaydedilir; aynı etki iki kez sayılmaz.

Açılışta eski sistemden otomatik bakiye alınmayacaktır. Açılış kasa tutarı kullanıcı tarafından doğrulanacaktır. Geçmiş daire borçlarının yeni sisteme açılış alacağı olarak girilip girilmeyeceği ayrı bir kesim kararıdır; varsayılan olarak borç uydurulmayacak veya eski sistemden otomatik aktarılmayacaktır.

## 5. Daireler ve muafiyet

- Daire numarası benzersiz ve yapılandırılabilir olmalıdır.
- Aidat muafiyeti daire numarasına sabitlenmemelidir.
- Muafiyet gerekçesi ve geçerlilik dönemi saklanmalıdır.
- Muaf daireler dağıtım önizlemesinde açıkça görünmelidir.
- Muafiyet değişikliği geçmişteki tahakkukları kendiliğinden silmemeli veya değiştirmemelidir.

## 6. Aidat dağıtımı

Dağıtım süreci:
1. Yönetici borç tanımını ve dönemi seçer.
2. Sistem daireleri uygun, muaf ve zaten tahakkuk oluşturulmuş olarak ayırır.
3. Tutarlar ve genel toplam dahil önizleme gösterilir.
4. Yönetici açıkça onaylar.
5. Sunucu, onay anında uygunluk ve mükerrerlik kontrollerini yeniden yapar.
6. İşlem tek veritabanı transaction'ında tamamlanır: tüm uygun tahakkuklar oluşturulur veya hiçbiri oluşturulmaz.

İstemci tarafındaki kontrol tek başına yeterli değildir. Veritabanı benzersiz kısıtları ve idempotency koruması zorunludur. Dağıtım işlemi hiçbir tahsilat veya kasa girişi üretmez.

## 7. Düzeltme, iptal ve denetim izi

- Finansal kayıtlar fiziksel olarak silinmez.
- Kullanıcı arayüzünde "Düzelt" işlemi sunulabilir; teknik olarak eski kayıt korunur, ters kayıt/iptal ve düzeltilmiş yeni kayıt oluşturulur.
- Düzeltme gerekçesi zorunlu olmalıdır.
- Denetim izi aktörü, zamanı, işlem türünü, önceki ve yeni değerleri ve gerekçeyi saklar.
- Çift tıklama veya ağ tekrarında mükerrer tahsilat/gider/tahakkuk oluşmamalıdır.
- Kayıtların geçmişte hangi kullanıcı tarafından oluşturulduğu ve değiştirildiği izlenebilmelidir.

## 8. Önerilen temel veri varlıkları

| Varlık | Sorumluluk |
|---|---|
| apartments | Daireler ve daireye ilişkin durum/muafiyet |
| users | Yönetici ve sakin kullanıcı hesapları |
| resident_accounts | Sakin hesabının tek bir daireyle ilişkisi |
| dues_plans | Aidat/özel borç tanımları ve geçerlilikleri |
| assessment_batches | Toplu tahakkuk dağıtımının önizleme/onay/sonuç kaydı |
| assessments | Daire bazlı borç tahakkukları |
| payments | Gerçek tahsilat makbuzları |
| payment_allocations | Tahsilatların tahakkuklara mahsup dağılımı |
| resident_credits | Mahsup edilmemiş avans/kredi bakiyesinin izlenmesi |
| expenses | Gerçek gider kayıtları |
| cash_ledger | Tek kasaya etki eden tahsilat, gider, açılış ve düzeltme hareketleri |
| receipts_and_attachments | Makbuz, dekont, fiş ve belge metadata'sı |
| audit_log | Kritik işlemlerin değiştirilemez denetim izi |

Bu liste kavramsal varlıkları tanımlar; uygulama sırasında bazıları ilişkisel tablolara ayrılabilir veya birleştirilebilir. Her kavramı ayrı tablo yapmak zorunlu değildir. Finansal tutarlar PostgreSQL `NUMERIC` gibi kesin ondalıklı türlerde saklanmalıdır.

## 9. Yetki sınırları

- Yönetici daireleri, tahakkukları, tahsilatları, giderleri, raporları ve kullanıcıları yönetir.
- Sakin yalnızca kendi dairesinin borç/tahakkuk, tahsilat geçmişi, makbuz ve bakiye bilgilerini görür.
- Sakin finansal kayıt oluşturamaz, değiştiremez veya iptal edemez.
- Yetki kontrolleri yalnızca arayüzde değil, her sunucu API isteğinde uygulanır.

## 10. Uygulama sırası

1. Bu alan modelini ve açık iş kararlarını sabitlemek.
2. PostgreSQL şemasını, kısıtları ve denetim izini tasarlamak.
3. Sunucu tarafı iş kurallarını ve testleri geliştirmek.
4. Yönetici ve sakin mobil arayüzlerini gerçek API'ye bağlamak.
5. Finansal senaryoları sentetik verilerle test etmek.
6. Açılış ve devreye alma kararlarını kullanıcıyla doğrulamak.
7. Açık cutover onayından sonra yeni sistemde gerçek kayıt tutmaya başlamak.

## 11. Henüz kesinleştirilmeyen iş kararları

Aşağıdakiler için mevcut bilgi yeterli olmadığından varsayılan davranış üretime alınmayacaktır:
- Yeni sisteme geçerken dairelerin geçmişten gelen borçları açılış bakiyesi olarak girilecek mi, yoksa yalnızca yeni başlangıç tarihinden sonraki tahakkuklar mı izlenecek?
- Tahsilatların varsayılan mahsup yöntemi en eski açık borçtan başlamak olacak mı? Öneri budur; yönetici dağılımı değiştirebilir.
- Aidat dönemleri yalnızca aylık mı olacak, yoksa aylık olmayan özel dönemler de desteklenecek mi? Tasarım özel dönemleri destekleyecek şekilde kurulacaktır.
- Kasa açılış tutarı hangi tarih ve hangi doğrulanmış kaynağa göre girilecek?

Bu kararlar, veri modelini bozmayacak şekilde sonraki iş kuralı/onboarding aşamasında netleştirilecektir.
