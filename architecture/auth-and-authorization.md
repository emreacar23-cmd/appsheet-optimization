# Kimlik Doğrulama ve Yetki Modeli

## Karar özeti

Kullanıcı tercihi:
- Uygulamaya yöneticiler ve daire sakinleri giriş yapabilir.
- Sakinlerin yetkisi sınırlıdır.

İlk sürümde önerilen politika:
- Yönetici: finansal ve yönetsel işlemleri yürütür.
- Sakin: yalnızca kendisine/bağlı olduğu daireye ait bilgileri görüntüler.
- Sakin hesabı herkese açık kayıtla oluşturulmaz; yönetici daveti ve daire eşleştirmesi gerekir.
- Sakinler ilk sürümde tahsilat, gider, tahakkuk, kasa veya daire bilgisi değiştiremez.

## 1. Roller

### ADMIN (Yönetici)
Yetkiler:
- Daire ve sakin kayıtlarını yönetme.
- Aidat tanımı ve dönemlerini yönetme.
- Tahakkuk dağıtımı başlatma ve sonuçlarını görme.
- Tahsilat ve gider kaydı oluşturma.
- Kasa hesaplarını ve hareketlerini görüntüleme/yönetme.
- Tüm dairelerin bakiye ve raporlarını görme.
- Makbuz üretme ve paylaşma.
- Sakin daveti gönderme, hesap/daire bağlantısını iptal etme.
- Muafiyet, kategori ve uygulama ayarlarını yönetme.

Finansal kayıtların silinmesi varsayılan olarak kapalı olmalı; düzeltmeler iptal/ters kayıt ve açıklama ile yapılmalı.

### RESIDENT (Daire sakini)
İzin verilenler:
- Kendi hesabına bağlı daire(ler)i görüntüleme.
- Kendi daire(ler)inin dönemsel tahakkuklarını ve güncel bakiyesini görme.
- Kendi daire(ler)ine ait tahsilat geçmişini ve makbuzlarını görme.
- Yönetimin sakinlere açtığı duyuru/bilgilendirmeleri görme (duyuru modülü eklenirse).

İzin verilmeyenler:
- Başka daireleri, sakinleri veya telefon numaralarını görme.
- Kasa bakiyesi, tüm apartman gelir-gider dökümü veya yönetici raporlarını görme.
- Tahakkuk, tahsilat, gider veya kasa kaydı oluşturma/değiştirme/silme.
- Aidat tutarı, muafiyet, dönem veya kategori ayarlarını değiştirme.
- Başka kullanıcılara davet gönderme veya rol atama.

İlk sürümde sakinlere salt okunur erişim verilir. Ödeme bildirimi/dekont yükleme istenirse, bu ayrı bir talep akışı olarak eklenir; doğrudan finansal hareket yaratmaz.

## 2. Hesap açma ve davet

1. Yönetici daire kaydından sakin için davet oluşturur.
2. Davet, tek kullanımlık, rastgele ve süreli token içeren bağlantı olarak gönderilir.
3. Davet bağlantısı açıldığında kullanıcı e-posta adresini doğrular (magic link veya tek kullanımlık e-posta kodu).
4. Kullanıcı hesabı oluşturulur ve davet token'ı tüketilir.
5. Sistem davette belirtilen daire üyeliğini bağlar.
6. Kullanıcı oturum açınca yalnızca bağlı olduğu dairelerin verilerini görür.

Davet token'ı:
- Veritabanında düz metin değil hash olarak saklanır.
- Tek kullanımlıktır ve örneğin 24 saat içinde sona erer.
- Yönetici tarafından iptal edilebilir.
- Davet yeniden gönderildiğinde önceki token geçersizleştirilir.

Telefon numarası tek başına kimlik kanıtı kabul edilmemeli. SMS OTP eklenirse operatör maliyeti ve SIM değişimi/numara devri riskleri ayrıca değerlendirilmelidir.

## 3. Oturum açma

İlk sürüm için öneri:
- E-posta doğrulamalı magic link veya e-posta OTP.
- Yönetici hesapları için güçlü parola + MFA tercih edilir; en azından TOTP veya passkey desteklenmesi hedeflenir.
- Sakinler için e-posta magic link kullanım kolaylığı sağlar.
- Oturumlar sunucu tarafında yönetilir; güvenli, HttpOnly, Secure, SameSite cookie kullanılır.
- Çıkışta oturum iptal edilir.
- Şüpheli/çok sayıda başarısız girişte hız sınırlama ve geçici kilitleme uygulanır.
- Yönetici rolü kullanıcı tarafından kendiliğinden seçilemez; yalnızca mevcut yönetici veya güvenli ilk kurulum süreci atayabilir.

E-posta sağlayıcısı ve gönderim maliyeti uygulama geliştirme öncesi seçilecektir. E-posta erişimi olmayan sakinler için yönetici destekli alternatif doğrulama süreci ayrıca kararlaştırılmalıdır; ortak/parola paylaşımı önerilmez.

## 4. Veri modeli

### users
- id (UUID, PK)
- email (unique, normalized)
- display_name
- role (ADMIN veya RESIDENT)
- status (INVITED, ACTIVE, SUSPENDED)
- email_verified_at
- created_at, updated_at, last_login_at

### apartment_memberships
- id (UUID, PK)
- user_id (FK users)
- apartment_id (FK apartments)
- relationship_label (ör. malik, kiracı, aile üyesi; isteğe bağlı)
- status (ACTIVE, REVOKED)
- valid_from, valid_to
- created_by, created_at

Bir daireye birden fazla sakin hesabı bağlanabilir. Bir kullanıcının birden fazla daireye erişmesi de membership kayıtlarıyla desteklenir. Yetki, daire üyeliği üzerinden belirlenir; kullanıcı profilindeki daire numarasına güvenilmez.

### invitations
- id (UUID, PK)
- email
- apartment_id
- intended_role (RESIDENT)
- token_hash
- expires_at
- accepted_at
- revoked_at
- created_by

### audit_log
- id
- actor_user_id
- action
- entity_type, entity_id
- timestamp
- before/after (hassas alanları maskeleyerek)
- request_id / source_ip (saklama politikasıyla sınırlı)

## 5. Sunucu tarafı erişim denetimi

Arayüzde buton gizlemek güvenlik kontrolü değildir. Her API isteğinde sunucu:
1. Oturumun geçerli olduğunu doğrular.
2. Kullanıcının aktif olduğunu ve rolünü kontrol eder.
3. İstenen işlemin rol için izinli olduğunu kontrol eder.
4. Daire verisi isteniyorsa kullanıcının aktif membership kaydını doğrular.
5. Sadece izin verilen satırları döndürür.

Örnek kural:
- Resident, /api/apartments/:id/balance isteğinde ilgili apartment_id için aktif üyeliğe sahip değilse 404/403 alır.
- Resident, /api/cash-transactions veya tüm apartman raporlarını çağıramaz.
- Admin tüm daireleri görebilir; finansal yazma işlemleri ayrıca doğrulama ve audit log gerektirir.

PostgreSQL erişiminde uygulama katmanı kontrollerine ek olarak Row-Level Security (RLS) değerlendirilir. RLS kullanılırsa bağlantı havuzunda kullanıcı bağlamı güvenli transaction-local değişkenlerle set edilmeli; önceki isteğin kimliği sonraki isteğe sızmamalıdır.

## 6. Ekran ve API kapsamı

| Alan | Admin | Resident |
|---|---|---|
| Ana sayfa | Apartman geneli özet | Yalnız kendi daire bakiyesi |
| Daireler | Tüm daireler | Yalnız bağlı daire(ler) |
| Tahakkuklar | Görüntüle/oluştur | Kendi dairesini görüntüle |
| Tahsilatlar | Görüntüle/oluştur/düzeltme akışı | Kendi dairesinin geçmişini görüntüle |
| Giderler | Görüntüle/oluştur | Erişim yok |
| Kasa hesapları | Görüntüle/yönet | Erişim yok |
| Raporlar | Apartman geneli detay | Kendi dairesine ait özet |
| Makbuz | Tüm makbuzlar | Kendi dairesinin makbuzları |
| Kullanıcı yönetimi | Davet/askıya alma/üyelik | Kendi profilini sınırlı düzenleme |
| Ayarlar | Yönetim ayarları | Erişim yok |

## 7. Gizlilik ve güvenlik gereksinimleri

- Sakinler arası veri sızıntısı için negatif erişim testleri yazılmalı.
- E-posta ve telefon gibi kişisel bilgiler yalnızca görev için gerekli kişilere gösterilmeli.
- Makbuz dosyaları tahmin edilebilir herkese açık URL ile sunulmamalı; her indirmede yetki kontrolü yapılmalı.
- Audit log kullanıcı tarafından değiştirilememeli.
- Yönetici ayrıldığında hesap askıya alınmalı, oturumları iptal edilmeli ve yeni yöneticiye rol devri denetlenmeli.
- Veriler şifreli bağlantıyla taşınmalı; yedekler erişim kontrollü ve şifreli tutulmalı.
- KVKK kapsamında aydınlatma, veri minimizasyonu, saklama ve silme politikaları ayrıca hazırlanmalı; bu doküman hukuki görüş değildir.

## 8. Kabul testleri

1. Sakin A, kendi dairesinin bakiyesini ve makbuzlarını görebilir.
2. Sakin A, Sakin B'nin dairesini URL veya API ID'sini değiştirerek göremez.
3. Sakin, gider, tahsilat veya tahakkuk oluşturamaz.
4. Sakin, apartman geneli kasa ve gelir-gider raporlarına erişemez.
5. Yönetici, tüm daireleri görebilir ve yetkili işlemleri yapabilir.
6. İptal edilmiş davet kabul edilemez.
7. Süresi dolmuş veya daha önce kullanılmış davet token'ı kabul edilemez.
8. Üyeliği iptal edilen sakin, açık oturumu olsa bile bir sonraki istekte daire verisine erişemez.
9. Kullanıcı askıya alındığında tüm aktif oturumları geçersizleşir.
10. Her yönetici finansal işlemi audit log'a yazılır.

## 9. Açık kararlar

- Sakin davetleri için e-posta kullanımı uygun mu?
- Her daire için birden fazla sakin hesabı açılmasına izin verilecek mi? (Model destekler; yönetici davet eder.)
- Sakinler yalnızca görüntüleme mi yapacak, yoksa ileride ödeme bildirimi/dekont yükleme de istenecek mi?
- Yönetici hesabı için MFA zorunlu mu? Öneri: evet.
