# Kullanıcı Yönetimi ve Giriş Ekranları

Durum: Tasarım kararı  
Hedef branch: `design/mobile-first-v1`  
Kapsam: Bağımsız Aidat Yönetim Sistemi

## 1. Kesinleşen ürün kararları

- E-posta adresi kullanılmayacak.
- Kimlik doğrulama kullanıcı adı ve parola ile yapılacak.
- Her daireye en fazla bir sakin hesabı bağlanacak.
- Bir sakin hesabı yalnızca bir daireye bağlanacak.
- Sakinler kendileri kayıt oluşturamayacak; hesapları yönetici tarafından açılacak.
- Yönetici MFA kullanmayacak.
- Roller `ADMIN` ve `RESIDENT` olarak kalacak.
- Yönetici hesabı ile sakin hesabı aynı giriş ekranını kullanacak; yetki, sunucu tarafında hesaba bağlı rolden belirlenecek.

## 2. Hesap ve daire ilişkisi

İlişki bire birdir:

`Apartment 1 — 0..1 Resident User`

Bir daire hesabı olmadan bulunabilir. Ancak aynı daireye ikinci bir sakin hesabı atanamaz. Bir kullanıcı da ikinci bir daireye bağlanamaz.

Önerilen temel alanlar:

### users
- `id`: UUID, birincil anahtar
- `username`: benzersiz, normalize edilmiş giriş adı
- `password_hash`: Argon2id parola özeti
- `role`: `ADMIN` veya `RESIDENT`
- `display_name`: ekranda gösterilecek ad
- `status`: `ACTIVE`, `SUSPENDED`, `PENDING_ACTIVATION`
- `must_change_password`: ilk girişte parola değiştirme zorunluluğu
- `last_login_at`, `created_at`, `updated_at`

### resident_accounts
- `user_id`: users tablosuna benzersiz FK
- `apartment_id`: daire tablosuna benzersiz FK
- `created_by_admin_id`
- `created_at`

Her iki yabancı anahtardaki UNIQUE kısıtı bire bir ilişkiyi veritabanında da garanti eder. Sakin hesabı olmayan daireler desteklenir.

## 3. Yönetici kullanıcı yönetimi ekranı

Mobil yönetim menüsünde: **Yönetim → Kullanıcılar**

### Kullanıcı listesi
Her satır/kartta:
- Kullanıcı adı
- Ad soyad
- Rol
- Bağlı daire (sakin hesabı için)
- Durum
- Son giriş zamanı

Filtreler:
- Tümü
- Yönetici
- Sakin
- Davet/aktivasyon bekleyen
- Askıya alınmış

Arama: kullanıcı adı, ad soyad veya daire numarası.

### Sakin hesabı oluşturma akışı
1. Yönetici boşta olan bir daireyi seçer.
2. Ad soyad girer.
3. Sistem benzersiz kullanıcı adı önerir; yönetici gerekirse değiştirir.
4. Sistem tek kullanımlık ilk parola üretir.
5. Yönetici özeti kontrol edip hesabı oluşturur.
6. İlk giriş bilgileri yalnızca oluşturma anında gösterilir; yönetici güvenli bir kanaldan kullanıcıya iletir.
7. İlk girişte parola değiştirme zorunludur.

Kullanıcı adı tahmin edilmesi kolay daire numarasından otomatik türetilmemelidir. Önerilen biçim kısa, benzersiz ve kişisel veri içermeyen bir kullanıcı adıdır. İlk parola kriptografik olarak güvenli ve rastgele üretilmelidir.

### Kullanıcı detay ve işlemleri
- Hesap bilgilerini görüntüleme
- Kullanıcı adını değiştirme (benzersizlik kontrolüyle)
- Hesabı askıya alma / yeniden etkinleştirme
- Parolayı sıfırlama
- Sakin hesabını daireden ayırma

Daire değiştirme işlemi, eski daire erişimini aynı işlem içinde kaldırıp yeni daireye bağlamalıdır. Bir dairede zaten aktif sakin hesabı varsa ikinci hesap eklenemez. Finansal kayıtlar kullanıcı hesabına değil daireye bağlı kalır; hesap kapatılması geçmiş mali kayıtları silmez.

### Yönetici hesabı
İlk yönetici hesabı kurulum sırasında güvenli biçimde oluşturulur. Yönetici kendi kendine açık kayıt veya herkese açık yönetici oluşturma ekranı bulunmaz. İkinci yönetici ekleme yalnızca mevcut yönetici tarafından yapılır.

## 4. Giriş ekranı

Tek, sade ve mobil öncelikli ekran:

- Uygulama adı ve bina/yönetim başlığı
- Kullanıcı adı alanı
- Parola alanı (göster/gizle kontrolü)
- **Giriş Yap** düğmesi
- Hata mesajı
- Alt bilgi: “Parolanızı unuttuysanız yöneticinizle iletişime geçin.”

E-posta, telefon numarası, SMS kodu ve kendi kendine kayıt alanları bulunmaz.

### Giriş davranışı
- Kullanıcı adı trim ve normalize edilir; parola içeriği değiştirilmez.
- Başarılı doğrulama sonrası sunucu rolü ve hesabın durumunu kontrol eder.
- `PENDING_ACTIVATION` veya `must_change_password=true` ise parola belirleme ekranına yönlendirir.
- `SUSPENDED` hesap giriş yapamaz.
- Yanlış kullanıcı adı ve yanlış parola için aynı genel hata gösterilir: “Kullanıcı adı veya parola hatalı.”
- Hesap varlığını açığa çıkaran farklı hata mesajları gösterilmez.

## 5. İlk giriş ve parola sıfırlama

E-posta ve SMS kullanılmadığından otomatik parola sıfırlama bağlantısı gönderilemez.

### İlk giriş
1. Yönetici kullanıcıya kullanıcı adını ve geçici parolayı iletir.
2. Kullanıcı ilk kez giriş yapar.
3. Geçici parola geçerli ise yeni parola belirleme ekranı açılır.
4. Yeni parola kaydedilince geçici parola geçersiz olur ve oturum yenilenir.

### Parolamı unuttum
Kullanıcı giriş ekranındaki açıklama üzerinden yöneticiye başvurur. Yönetici kullanıcı detayından **Parolayı Sıfırla** işlemini başlatır. Sistem yeni geçici parola üretir, eski oturumları iptal eder ve sonraki girişte parola değişimini zorunlu kılar. Geçici parola yalnızca işlem anında yöneticiye gösterilir; veritabanında düz metin tutulmaz.

## 6. Güvenlik gereksinimleri

MFA seçilmediği için aşağıdaki kontroller zorunlu kabul edilir:

- Parolalar Argon2id ile hash'lenir; düz metin parola hiçbir yerde saklanmaz veya loglanmaz.
- HTTPS zorunludur.
- Giriş denemeleri IP ve hesap anahtarı bazında hız sınırlamasına tabi olur.
- Tekrarlanan başarısız girişlerde artan bekleme ve geçici kilitleme uygulanır; kalıcı kilitleme saldırganın hesabı kilitlemesine yol açabileceğinden kullanılmaz.
- Oturum çerezleri `HttpOnly`, `Secure`, uygun `SameSite` ayarlarıyla gönderilir.
- Oturum kimliği girişte ve yetki değişiminde yenilenir.
- Oturum hareketsizlik ve mutlak süre sınırlarına tabi olur.
- Parola sıfırlama, hesap askıya alma, rol değişikliği ve daire eşleştirme audit log'a yazılır.
- Yönetici işlemlerinde kritik değişiklikler için yeniden parola doğrulaması değerlendirilebilir; MFA yerine geçmez.
- Sakin API isteklerinde daire kapsamı her istekte sunucu tarafında doğrulanır. İstemcinin gönderdiği `apartment_id` tek başına yetki kanıtı değildir.
- Kullanıcı arayüzünde menü gizlemek güvenlik kontrolü sayılmaz.

## 7. Yetki sınırları

| İşlem | Yönetici | Sakin |
|---|---:|---:|
| Tüm daireleri görme | Evet | Hayır |
| Kendi dairesini görme | Evet | Evet |
| Kendi borç ve tahakkuklarını görme | Evet | Evet |
| Kendi ödeme geçmişi ve makbuzları | Evet | Evet |
| Kasa ve genel mali raporlar | Evet | Hayır |
| Tahsilat/gider kaydı oluşturma | Evet | Hayır |
| Aidat dağıtımı | Evet | Hayır |
| Kullanıcı oluşturma ve yönetme | Evet | Hayır |
| Kendi parolasını değiştirme | Evet | Evet |

## 8. Kabul testleri

1. Aynı daireye ikinci sakin hesabı oluşturulamaz.
2. Bir sakin hesabı ikinci daireye bağlanamaz.
3. E-posta veya SMS olmadan giriş yapılabilir.
4. İlk girişte geçici parola ile devam edilemez; yeni parola belirlenmelidir.
5. Askıya alınan hesap yeni oturum açamaz.
6. Parola sıfırlama eski oturumları geçersiz kılar.
7. Sakin başka dairenin ID değerini API isteğine yazsa bile o dairenin verisini alamaz.
8. Sakin kasa, genel rapor, tahsilat ve gider uç noktalarına erişemez.
9. Yönetici kullanıcı işlemleri audit log'a kaydedilir.
10. Başarısız girişlerde hesap varlığı hata mesajından anlaşılamaz.

## 9. Açık ürün notu

E-posta ve telefon tabanlı kurtarma seçilmediği için yönetici, sakin hesaplarının erişim kurtarma sorumluluğunu üstlenir. Yönetici hesabının parolası kaybedilirse, uygulama sağlayıcısı/operasyon ekibi tarafından kontrollü sunucu tarafı kurtarma prosedürü gerekir. Bu prosedür uygulama geliştirme ve canlıya alma öncesinde ayrıca belgelenmelidir.

Bu doküman hedef uygulamanın tasarımıdır; mevcut AppSheet uygulamasında bu kullanıcı yönetimi ve giriş akışlarının bulunduğu anlamına gelmez.
