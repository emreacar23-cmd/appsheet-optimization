# Hedef Mimari — Bağımsız Aidat Yönetim Web Uygulaması

## 1. Mimari karar

Hedef, eski AppSheet uygulamasından bağımsız çalışan, mobil öncelikli bir web uygulamasıdır. Telefon tarayıcısından kullanılacak ve PWA olarak ana ekrana eklenebilecektir. Masaüstü tarayıcı da desteklenecektir.

Önerilen başlangıç mimarisi:
- **Frontend:** TypeScript tabanlı responsive web arayüzü ve PWA kabuğu.
- **Backend:** TypeScript API; finansal iş kuralları ve yetkilendirme sunucu tarafında.
- **Veritabanı:** PostgreSQL.
- **Dosyalar:** Makbuz, dekont, fiş ve fatura ekleri için özel erişimli dosya depolama.
- **Kimlik doğrulama:** Yönetici ve sakin rolleri; rol sunucu tarafından belirlenir.
- **Dağıtım:** Önce yerel geliştirme ve test/staging; üretim barındırma seçimi ayrıca kararlaştırılır.

Finansal alan modeli ve iş kurallarının asıl kaynağı [domain-model-and-financial-rules.md](domain-model-and-financial-rules.md) belgesidir.

## 2. Veri sahipliği ve eski sistemin korunması

- Eski AppSheet uygulaması ve Google Sheets yalnızca geçmiş işleyişi anlamak için referanstır.
- Bu projeden AppSheet veya Google Sheets'e hiçbir yazma, güncelleme, silme, test ya da toplu işlem yapılmayacaktır.
- Eski kayıtlar yeni sisteme otomatik aktarılmayacaktır.
- Eski negatif kasa bakiyesi yeni sistemin açılış bakiyesi kabul edilmeyecektir.
- Geliştirme ve testlerde yalnızca sentetik veriler kullanılacaktır.
- Yeni uygulama kendi PostgreSQL veritabanının tek yazma kaynağı olacaktır.
- Gerçek kayda geçiş ancak yedekleme, test, doğrulama ve kullanıcının açık onayından sonra yapılacaktır.

## 3. Hedef alan varlıkları

İş alanı; daireler, kullanıcılar, aidat/borç planları, tahakkuk dağıtım grupları, tahakkuklar, tahsilatlar, tahsilat mahsupları, daire kredileri/avansları, giderler, tek kasa defteri, belgeler ve denetim izinden oluşur.

**Kasa modeli:** İlk sürümde yalnızca tek kasa bulunur. Nakit ve banka için ayrı kasa hesapları veya ayrı bakiyeler tasarlanmayacaktır. Tahsilat ödeme yöntemi (ör. nakit/havale) olarak etiketlenebilir; bu, ikinci bir kasa oluşturmaz.

Tahakkuk, tahsilat ve gider farklı iş kayıtlarıdır. Tahakkuk kasa girişi değildir. Tahsilatın borca mahsup edilmesi ikinci bir gelir/kasa hareketi yaratmaz. Daire borcu ve kasa bakiyesi ayrı hesaplanır.

## 4. Finansal bütünlük

- Para alanları kayan noktalı sayı değil, kesin ondalıklı PostgreSQL `NUMERIC` türüyle saklanır.
- Aynı daire/dönem/borç tanımı için mükerrer aktif tahakkuk veritabanı kısıtıyla engellenir.
- Tahsilatın tahakkuklara dağılımı ayrı mahsup kayıtlarıyla izlenir; kısmi ödeme ve avans desteklenir.
- Dağıtım işlemleri önizleme, açık onay, sunucu tarafı tekrar doğrulama ve tek veritabanı transaction'ı ile yürütülür.
- Finansal kayıtlar fiziksel olarak silinmez; düzeltmeler ters kayıt/iptal ve denetim iziyle yapılır.
- Tek kasa bakiyesi, doğrulanmış açılış bakiyesi + tahsilatlar − giderler şeklinde hesaplanır.
- Açılış bakiyesi doğrulanana kadar "Belirlenmedi" gösterilir.
- İstek tekrarları ve çift tıklamalar idempotency korumasıyla mükerrer kayıt oluşturmamalıdır.

## 5. Güvenlik

- HTTPS zorunludur.
- Parolalar Argon2id gibi güçlü parola hash yöntemiyle saklanır; düz metin parola tutulmaz.
- Oturum çerezleri HttpOnly, Secure ve uygun SameSite ayarlarıyla korunur.
- Giriş denemeleri hız sınırına ve geçici kilitlemeye tabi olur.
- Sakinler yalnızca kendi dairelerine ait kayıtları sunucu tarafı yetki kontrolüyle görebilir.
- Her API isteğinde rol ve kaynak sahipliği kontrol edilir; yalnızca arayüzü gizlemek güvenlik sayılmaz.
- Kritik finansal ve yönetim işlemleri audit log'a yazılır.
- Üretim verisi geliştirme ortamına kopyalanmaz.
- Makbuz ve ek dosyalar herkese açık URL'lerle sunulmaz.

## 6. Ortamlar ve yedekleme

- local development
- test/staging
- production

Her ortamın veritabanı ve gizli anahtarları ayrıdır. Üretim veritabanı düzenli yedeklenir ve geri yükleme testi yapılır. Gerçek veriye geçmeden önce yedekten geri dönüş prosedürü doğrulanır.

## 7. İlk sürüm kapsamı

İlk sürümde öncelik:
1. Kimlik doğrulama ve rol tabanlı erişim.
2. Daire ve kullanıcı yönetimi.
3. Aidat/borç tanımları ve tahakkuk dağıtımı.
4. Tahsilat, mahsup/avans ve tek kasa takibi.
5. Gider kaydı.
6. Daire bazlı borç ve yönetici finans özeti.
7. Denetim izi ve güvenli belge ekleri.

Çevrimdışı finansal yazma ilk sürümde kapalı olacaktır. Çevrimdışı kullanım ihtiyacı varsa daha sonra güvenli eşitleme tasarımıyla ele alınır.

## 8. Yayına geçiş kapısı

Üretime geçmeden önce:
- Finansal senaryolar sentetik verilerle test edilir.
- Kısmi tahsilat, fazla ödeme/avans, mükerrer işlem, iptal/düzeltme ve dönem dağıtımı doğrulanır.
- Yetki izolasyonu test edilir.
- Yedekleme ve geri yükleme denenir.
- Açılış kasa tutarı ve geçmiş daire borçlarının ele alınma yöntemi kullanıcıyla kararlaştırılır.
- Kullanıcı açıkça onay vermeden eski sistemde veya yeni üretim veritabanında gerçek kayıt işlemi başlatılmaz.
