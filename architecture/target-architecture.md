# Hedef Mimari — Bağımsız Aidat Yönetim Web Uygulaması

## 1. Mimari karar

Hedef, AppSheet'ten bağımsız çalışan mobil öncelikli bir web uygulamasıdır. Telefon tarayıcısından açılır; PWA olarak ana ekrana eklenebilir. Masaüstü tarayıcı da desteklenir.

Önerilen başlangıç mimarisi:
- **Frontend:** TypeScript tabanlı responsive web arayüzü; PWA kabuğu.
- **Backend:** TypeScript API (iş kuralları ve doğrulamalar sunucuda).
- **Veritabanı:** PostgreSQL.
- **Dosyalar:** Makbuz PDF'leri ve fiş/dekont görselleri için özel erişimli nesne/dosya depolama.
- **Kimlik doğrulama:** Yönetici hesabı ile güvenli oturum; rol ihtiyacı keşif aşamasında netleştirilir.
- **Dağıtım:** Önce test ortamı; hosting/alan adı/SSL seçimi ayrıca kararlaştırılır.

Bu bir teknoloji önerisidir; geliştirmeye başlamadan önce kullanıcı, barındırma ve maliyet tercihleri doğrulanmalıdır.

## 2. Veri sahipliği ve geçiş

Google Sheets başlangıçtaki mevcut veri kaynağıdır. Yeni uygulamanın üretimde aynı anda hem Sheets'e hem PostgreSQL'e yazması önerilmez; bu çift yönlü senkronizasyon çakışma ve mükerrer kayıt riski doğurur.

Önerilen aşamalar:
1. Mevcut Sheets verisini değiştirmeden şema ve veri kalitesi incelemesi.
2. Kişisel veriler çıkarılmış kopya/sentetik veri ile PostgreSQL modelini kurma.
3. Tek seferlik içe aktarma ve sayısal mutabakat testleri.
4. Test uygulamasında iş akışlarını doğrulama.
5. Açık cutover onayı alındığında PostgreSQL'i tek yazma kaynağı yapma.
6. Eski AppSheet ve Sheets kopyasını geri dönüş için salt okunur arşiv olarak koruma.

## 3. Mevcut AppSheet veri modeli — belgede görülen adlar

AppSheet dokümantasyonu 7 tablo, 66 sütun bildiriyor. Belgede görülen ana iş tabloları:
- `Daireler`
- `Tahakkuklar`
- `Aidat_Tanimlari`
- `Kasa_Hareketleri`
- `Kasa_Hesaplari`
- `Gider_Kategorileri`
- `_Per User Settings` (AppSheet kullanıcı ayarları)

Önemli anahtar/referanslar:
- `Daireler.Daire_ID`
- `Tahakkuklar.Tahakkuk_ID`
- `Kasa_Hareketleri.Hareket_ID`
- `Kasa_Hesaplari.Kasa_ID`
- `Aidat_Tanimlari.Tur_ID`
- `Kasa_Hareketleri.Daire_Ref` → Daireler
- `Kasa_Hareketleri.Kasa_Ref` → Kasa_Hesaplari
- `Kasa_Hareketleri.Kategori_Ref` → Gider_Kategorileri
- `Daireler.Secili_Aidat_ID` → Aidat_Tanimlari

Kesin kolon eşlemesi ve veri türleri, Google Sheets başlıkları ve gerçek örnek kayıtlar üzerinden ayrıca doğrulanmalıdır. PDF dokümantasyonu tek başına veri kalitesini, tüm spreadsheet formüllerini veya tüm mevcut satırların geçerliliğini kanıtlamaz.

## 4. Önerilen hedef veri varlıkları

Başlangıçta mevcut iş anlamını koruyarak:
- `apartments` — daire no, sakin adı, telefon, aidat muafiyeti.
- `dues_definitions` — aidat türü/dönemi, tutar, dağıtım tarihi.
- `assessments` — daireye dönemsel borç tahakkuku.
- `cash_accounts` — kasa hesapları ve açılış bakiyesi.
- `cash_transactions` — tahsilat/gider hareketleri, kasa, daire, kategori, açıklama, belge.
- `expense_categories` — gider kategorileri.
- `receipts` — makbuz numarası ve tahsilatla ilişkili çıktı/metadata.
- `audit_log` — kim, ne zaman, hangi kaydı oluşturdu/değiştirdi/iptal etti.
- `users` — yönetici kullanıcıları ve yetkileri.

Her tabloda UUID veya mevcut kimlikleri koruyan benzersiz dış kimlik alanı bulunur. İçe aktarma sırasında eski AppSheet ID değerleri kaybedilmez.

## 5. Finansal bütünlük kuralları

- Tahakkuk ile tahsilat farklı kayıtlardır; tahsilat tahakkuku silmez.
- Daire bakiyesi = tahakkuk toplamı − tahsilat toplamı (iade/iptal kuralları ayrıca tanımlanır).
- Kasa bakiyesi = açılış bakiyesi + kasa girişleri − kasa çıkışları.
- Tahsilat bir daireye ve kasaya bağlanır.
- Gider kasaya ve kategoriye bağlanır; daire bağlantısı isteğe bağlı olabilir.
- Finansal kayıtların kalıcı silinmesi yerine iptal/ters kayıt tercih edilir.
- Tüm para alanları kayan nokta değil, kuruş hassasiyetini koruyan decimal/numeric türüyle saklanır.
- Dağıtımın benzersizliği veritabanında (daire + dönem/tahakkuk tanımı) kısıtla sağlanır.
- Aynı isteğin tekrar gönderilmesi idempotency anahtarıyla güvenli hale getirilir.
- Tüm çoklu kayıt dağıtımları tek veritabanı transaction'ı içinde yapılır.

## 6. Güvenlik ve işletim

- HTTPS zorunlu.
- Parolalar güçlü hash ile saklanır; düz metin parola tutulmaz.
- Oturum çerezleri HttpOnly, Secure ve SameSite ayarlı olur.
- Yönetici işlemleri audit log'a yazılır.
- Veritabanı ve dosyalar düzenli yedeklenir; geri yükleme testi yapılır.
- Üretim verisi geliştirme ortamına kopyalanmaz; sentetik veya maskelenmiş veri kullanılır.
- Makbuz dosyaları ve bağlantıları herkese açık klasörlerde tutulmaz.

## 7. Dağıtım ve ortamlar

- local development
- test/staging
- production

Her ortam ayrı veritabanı ve ayrı gizli anahtar kullanır. Üretim ortamına geçiş, veri mutabakatı ve kullanıcı kabul testleri tamamlandıktan sonra ayrıca onaylanır.

## 8. Açık kararlar

Geliştirme başlamadan netleştirilecekler:
- Aynı anda kaç yönetici/kullanıcı olacak?
- Sakinler uygulamaya giriş yapacak mı, yoksa yalnızca yönetici mi kullanacak?
- Çevrimdışı kullanım gerekli mi?
- Hosting: mevcut Oracle Cloud sunucusu mu, başka VPS mi?
- Makbuzda apartman adı, adres ve imza/kaşe alanı gerekecek mi?
- Verilerde geçmiş dönem düzeltme/iptal yetkisi kimde olacak?
