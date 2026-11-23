# Kimlik Doğrulama ve Yetki Modeli

Durum: Tasarım kararı  
Hedef branch: `design/mobile-first-v1`

## Karar özeti

- Roller: `ADMIN` ve `RESIDENT`.
- Giriş: e-posta/SMS olmadan kullanıcı adı + parola.
- E-posta adresi zorunlu değildir ve kimlik doğrulamada kullanılmaz.
- Her daireye en fazla bir sakin hesabı; her sakin hesabına tam olarak bir daire bağlanır.
- Sakin hesabı yalnızca yönetici tarafından oluşturulur.
- Yönetici MFA kullanmayacaktır.
- Sakinler yalnızca kendi dairelerine ait finansal bilgileri görüntüler; mali işlem oluşturamaz.
- Ayrıntılı ekran ve hesap yönetimi akışı: [docs/user-management-and-login.md](../docs/user-management-and-login.md).

## 1. Roller

### ADMIN (Yönetici)

- Daire ve sakin kayıtlarını yönetir.
- Aidat tanımı ve dönemlerini yönetir.
- Tahakkuk dağıtımı başlatır ve sonuçlarını görür.
- Tahsilat ve gider kaydı oluşturur.
- Kasa hesaplarını ve hareketlerini görüntüler/yönetir.
- Tüm dairelerin bakiye ve raporlarını görür.
- Makbuz üretir ve paylaşır.
- Sakin hesabı oluşturur, askıya alır, yeniden etkinleştirir ve parolasını sıfırlar.
- Muafiyet, kategori ve uygulama ayarlarını yönetir.

Finansal kayıtların doğrudan silinmesi varsayılan olarak kapalı olmalı; düzeltmeler iptal/ters kayıt ve açıklama ile yapılmalıdır.

### RESIDENT (Daire sakini)

İzin verilenler:
- Yalnızca kendisine atanmış daireyi görüntüleme.
- Dönemsel tahakkukları ve güncel bakiyeyi görme.
- Tahsilat geçmişini ve makbuzlarını görme.
- Yönetimin sakinlere açtığı duyuruları görme (duyuru modülü eklenirse).

İzin verilmeyenler:
- Başka daireleri, sakinleri veya telefon numaralarını görme.
- Kasa bakiyesi, apartman geneli gelir-gider dökümü veya yönetici raporlarını görme.
- Tahakkuk, tahsilat, gider veya kasa kaydı oluşturma/değiştirme/silme.
- Aidat tutarı, muafiyet, dönem veya kategori ayarlarını değiştirme.
- Başka kullanıcıları yönetme.

İlk sürümde sakinlere salt okunur erişim verilir. Ödeme bildirimi/dekont yükleme istenirse ayrı bir talep akışı olarak ele alınır; doğrudan finansal hareket yaratmaz.

## 2. Hesap açma ve daire ataması

- Açık kayıt ekranı yoktur.
- Yönetici boşta olan daireyi seçerek sakin hesabı oluşturur.
- Sistem benzersiz kullanıcı adı ve rastgele geçici parola üretir.
- İlk girişte parola değişimi zorunludur.
- İlk giriş bilgileri yalnızca oluşturma anında gösterilir; yönetici kullanıcıya güvenli bir kanaldan iletir.
- E-posta ve SMS doğrulaması bulunmaz.
- Geçici parola veritabanında düz metin tutulmaz; yalnızca güvenli parola özeti saklanır.

İlişki bire birdir: bir daireye en fazla bir sakin hesabı, bir sakin hesabına yalnızca bir daire.

Daire ve kullanıcı ilişkisinde veritabanı UNIQUE kısıtları bulunmalıdır. Hesap kapatılması veya daireden ayrılması geçmiş mali kayıtları silmez; mali kayıtlar kullanıcıya değil daireye bağlı kalır.

## 3. Giriş ve parola kurtarma

- Tek giriş ekranı kullanıcı adı ve parola alanlarından oluşur.
- Kullanıcı kendi rolünü seçmez; rol sunucu tarafından belirlenir.
- Başarılı girişte hesap durumu ve rol kontrol edilir.
- Askıya alınmış hesap giriş yapamaz.
- İlk girişte veya yönetici parola sıfırlamasından sonra parola değişimi zorunludur.
- Parola unutulursa kullanıcı yöneticiye başvurur. Yönetici yeni geçici parola üretir; önceki oturumlar iptal edilir.
- E-posta/SMS tabanlı otomatik parola kurtarma yoktur.
- Yönetici hesabının kaybedilmesi için kontrollü sunucu tarafı kurtarma prosedürü canlıya alma öncesinde belgelenmelidir.

## 4. Veri modeli

### users
- `id` (UUID, PK)
- `username` (unique, normalized)
- `password_hash` (Argon2id)
- `display_name`
- `role` (`ADMIN` veya `RESIDENT`)
- `status` (`PENDING_ACTIVATION`, `ACTIVE`, `SUSPENDED`)
- `must_change_password`
- `created_at`, `updated_at`, `last_login_at`

### resident_accounts
- `user_id` (FK users, UNIQUE)
- `apartment_id` (FK apartments, UNIQUE)
- `created_by_admin_id`
- `created_at`

Bu iki UNIQUE kısıt bire bir ilişkiyi garanti eder. Hesabı henüz açılmamış daireler desteklenir.

### audit_log
- `id`
- `actor_user_id`
- `action`
- `entity_type`, `entity_id`
- `timestamp`
- `before/after` (hassas alanlar maskelenerek)
- `request_id` / `source_ip` (saklama politikasıyla sınırlı)

E-posta davetleri ve e-posta adresi alanı bu modelin parçası değildir.

## 5. Sunucu tarafı erişim denetimi

Arayüzde buton gizlemek güvenlik kontrolü değildir. Her API isteğinde sunucu:
1. Oturumun geçerli olduğunu doğrular.
2. Kullanıcının aktif olduğunu ve rolünü kontrol eder.
3. İstenen işlemin rol için izinli olduğunu kontrol eder.
4. Sakin verisi isteniyorsa kullanıcının tek daire eşleştirmesini doğrular.
5. Yalnızca izin verilen satırları döndürür.

Resident, başka bir `apartment_id` göndererek başka dairenin verisini alamaz. Sakin kasa hareketleri, tüm apartman raporları ve mali yazma uç noktalarına erişemez.

PostgreSQL Row-Level Security (RLS), uygulama katmanı kontrollerine ek savunma olarak değerlendirilebilir. RLS kullanılırsa bağlantı havuzunda kullanıcı bağlamı güvenli transaction-local değişkenlerle set edilmeli; önceki isteğin kimliği sonraki isteğe sızmamalıdır.

## 6. Yetki matrisi

| Alan | Admin | Resident |
|---|---|---|
| Ana sayfa | Apartman geneli özet | Yalnız kendi daire özeti |
| Daireler | Tüm daireler | Yalnız atanmış daire |
| Tahakkuklar | Görüntüle/oluştur | Kendi dairesini görüntüle |
| Tahsilatlar | Görüntüle/oluştur/düzeltme akışı | Kendi dairesinin geçmişini görüntüle |
| Giderler | Görüntüle/oluştur | Erişim yok |
| Kasa hesapları | Görüntüle/yönet | Erişim yok |
| Raporlar | Apartman geneli detay | Kendi dairesine ait özet |
| Makbuz | Tüm makbuzlar | Kendi dairesinin makbuzları |
| Kullanıcı yönetimi | Oluşturma/askıya alma/parola sıfırlama | Erişim yok |
| Ayarlar | Yönetim ayarları | Erişim yok |

## 7. Güvenlik gereksinimleri

MFA kullanılmayacağı için aşağıdaki kontroller zorunludur:

- Parolalar Argon2id ile hash'lenir; düz metin parola saklanmaz veya loglanmaz.
- HTTPS zorunludur.
- Giriş denemeleri IP ve hesap anahtarı bazında hız sınırlamasına tabi olur.
- Tekrarlanan başarısız girişlerde artan bekleme ve geçici kilitleme uygulanır.
- Oturum çerezleri `HttpOnly`, `Secure` ve uygun `SameSite` ayarlarıyla gönderilir.
- Oturum kimliği girişte ve yetki değişiminde yenilenir.
- Oturumlar hareketsizlik ve mutlak süre sınırlarına tabi olur.
- Parola sıfırlama, hesap askıya alma, rol değişikliği ve daire eşleştirme audit log'a yazılır.
- Yönetici kritik işlemler öncesinde yeniden parola doğrulaması yapabilir; bu MFA yerine geçmez.
- Makbuz dosyaları herkese açık tahmin edilebilir URL ile sunulmaz; her indirmede yetki kontrolü yapılır.
- Yönetici hesabı askıya alındığında oturumları iptal edilir.
- Yedekler erişim kontrollü ve şifreli tutulur.
- KVKK kapsamında aydınlatma, veri minimizasyonu, saklama ve silme politikaları ayrıca hazırlanır; bu doküman hukuki görüş değildir.

## 8. Kabul testleri

1. Aynı daireye ikinci sakin hesabı oluşturulamaz.
2. Bir sakin hesabı ikinci daireye bağlanamaz.
3. E-posta/SMS olmadan kullanıcı adı ve parola ile giriş yapılabilir.
4. İlk girişte geçici parola değiştirilmeye zorlanır.
5. Askıya alınan hesap yeni oturum açamaz.
6. Parola sıfırlama eski oturumları geçersiz kılar.
7. Sakin başka dairenin ID değerini API isteğine yazsa bile o dairenin verisini alamaz.
8. Sakin kasa, genel rapor, tahsilat ve gider uç noktalarına erişemez.
9. Yönetici kullanıcı işlemleri audit log'a kaydedilir.
10. Başarısız girişlerde hesap varlığı hata mesajından anlaşılamaz.
