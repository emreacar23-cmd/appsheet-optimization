# PostgreSQL Veri Şeması — İlk Tasarım

> Durum: Tasarım taslağı. Henüz migration değildir; üretim veritabanı oluşturmaz ve hiçbir gerçek veri kaynağına bağlanmaz.

## 1. Tasarım sınırları

- Yeni uygulamanın kendi PostgreSQL veritabanı olacaktır.
- Eski AppSheet ve Google Sheets'e bağlantı veya yazma işlemi yapılmayacaktır.
- İlk sürümde tek kasa bulunur.
- Daire, malik ve oturan kişi ayrı kavramlardır.
- Tahakkuk, tahsilat, mahsup ve kasa hareketi birbirinden ayrıdır.
- Finansal kayıtlar silinmez; iptal/ters kayıt ve audit trail ile düzeltilir.
- Para alanları `NUMERIC(14,2)` gibi kesin ondalıklı türle saklanır.
- Zaman damgaları UTC saklanır; kullanıcıya yerel saatle gösterilir.
- Bütün ana kayıtlar UUID birincil anahtar kullanır.

## 2. Kimlik ve kullanıcılar

### `users`
Uygulamaya giriş yapabilen hesaplar.

Alanlar:
- `id UUID PRIMARY KEY`
- `username TEXT NOT NULL UNIQUE`
- `password_hash TEXT NOT NULL`
- `role TEXT NOT NULL CHECK (role IN ('ADMIN','RESIDENT'))`
- `status TEXT NOT NULL CHECK (status IN ('ACTIVE','SUSPENDED'))`
- `must_change_password BOOLEAN NOT NULL DEFAULT FALSE`
- `last_login_at TIMESTAMPTZ NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

Kurallar:
- Kullanıcı adı normalize edilerek benzersiz tutulur.
- Parola hiçbir zaman düz metin saklanmaz.
- Sakin hesabı yalnızca yönetici tarafından açılır.
- Yönetici hesabı da aynı güvenli oturum ve denetim altyapısını kullanır.

### `resident_accounts`
Sakin kullanıcı hesabının erişebileceği daireyi belirler.

Alanlar:
- `id UUID PRIMARY KEY`
- `user_id UUID NOT NULL UNIQUE REFERENCES users(id)`
- `apartment_id UUID NOT NULL UNIQUE REFERENCES apartments(id)`
- `created_at TIMESTAMPTZ NOT NULL`

İlk sürüm kuralı: Bir daire için en fazla bir sakin giriş hesabı. Bir kullanıcı da yalnızca bir daireye bağlıdır. Bu kural ileride ihtiyaç doğarsa kontrollü migration ile genişletilebilir.

## 3. Daire, malik ve oturan kişi

### `apartments`
Fiziksel bağımsız bölümü temsil eder.

Alanlar:
- `id UUID PRIMARY KEY`
- `unit_number TEXT NOT NULL UNIQUE`
- `floor_label TEXT NULL`
- `status TEXT NOT NULL CHECK (status IN ('ACTIVE','INACTIVE'))`
- `dues_exempt BOOLEAN NOT NULL DEFAULT FALSE`
- `exemption_reason TEXT NULL`
- `exemption_start DATE NULL`
- `exemption_end DATE NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

Daire numarası metin tutulur; böylece 01, A-1 gibi numaralandırmalar desteklenir.

### `people`
Malik veya oturan kişi gibi gerçek kişileri temsil eder.

Alanlar:
- `id UUID PRIMARY KEY`
- `full_name TEXT NOT NULL`
- `phone TEXT NULL`
- `email TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `updated_at TIMESTAMPTZ NOT NULL`

Telefon ve e-posta kişisel veridir; erişim rol bazında kısıtlanır ve gereksiz yere loglara yazılmaz.

### `apartment_people`
Kişi ile daire arasındaki ilişkiyi ve rolünü tarih aralığıyla saklar.

Alanlar:
- `id UUID PRIMARY KEY`
- `apartment_id UUID NOT NULL REFERENCES apartments(id)`
- `person_id UUID NOT NULL REFERENCES people(id)`
- `relationship_type TEXT NOT NULL CHECK (relationship_type IN ('OWNER','RESIDENT','CONTACT'))`
- `valid_from DATE NOT NULL`
- `valid_to DATE NULL`
- `is_primary BOOLEAN NOT NULL DEFAULT FALSE`
- `created_at TIMESTAMPTZ NOT NULL`

Bu yapı bir dairenin malikini ve oturanını ayrı tutar. Malik veya oturan değişince geçmiş ilişki silinmez; geçerlilik tarihi kapatılır ve yeni ilişki eklenir. Aynı dairede aynı ilişki türü için tarih aralıklarının çakışmaması uygulama/veritabanı doğrulamasıyla sağlanmalıdır.

## 4. Aidat ve tahakkuk

### `dues_plans`
Aidat veya özel borç tanımını saklar.

Alanlar:
- `id UUID PRIMARY KEY`
- `name TEXT NOT NULL`
- `charge_type TEXT NOT NULL CHECK (charge_type IN ('RECURRING','ONE_TIME','SPECIAL'))`
- `period_kind TEXT NULL CHECK (period_kind IN ('MONTHLY','QUARTERLY','YEARLY','CUSTOM'))`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0)`
- `effective_from DATE NOT NULL`
- `effective_to DATE NULL`
- `due_day SMALLINT NULL CHECK (due_day BETWEEN 1 AND 31)`
- `status TEXT NOT NULL CHECK (status IN ('ACTIVE','INACTIVE'))`
- `created_at TIMESTAMPTZ NOT NULL`
- `created_by UUID NOT NULL REFERENCES users(id)`

Planın tutarı veya geçerliliği değişince daha önce oluşturulmuş tahakkukların tutarı değişmez.

### `assessment_batches`
Toplu tahakkuk dağıtımının bir işlem olarak kaydıdır.

Alanlar:
- `id UUID PRIMARY KEY`
- `dues_plan_id UUID NOT NULL REFERENCES dues_plans(id)`
- `period_key TEXT NOT NULL`
- `assessment_date DATE NOT NULL`
- `due_date DATE NULL`
- `status TEXT NOT NULL CHECK (status IN ('PREVIEWED','POSTED','CANCELLED'))`
- `eligible_count INTEGER NOT NULL`
- `exempt_count INTEGER NOT NULL`
- `total_amount NUMERIC(14,2) NOT NULL`
- `confirmed_at TIMESTAMPTZ NULL`
- `created_by UUID NOT NULL REFERENCES users(id)`
- `created_at TIMESTAMPTZ NOT NULL`

### `assessments`
Daire için oluşturulmuş borçtur.

Alanlar:
- `id UUID PRIMARY KEY`
- `apartment_id UUID NOT NULL REFERENCES apartments(id)`
- `dues_plan_id UUID NOT NULL REFERENCES dues_plans(id)`
- `batch_id UUID NULL REFERENCES assessment_batches(id)`
- `period_key TEXT NOT NULL`
- `description TEXT NOT NULL`
- `assessment_date DATE NOT NULL`
- `due_date DATE NULL`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0)`
- `status TEXT NOT NULL CHECK (status IN ('ACTIVE','CANCELLED'))`
- `created_by UUID NOT NULL REFERENCES users(id)`
- `created_at TIMESTAMPTZ NOT NULL`

Mükerrer tahakkuk koruması: `UNIQUE(apartment_id, dues_plan_id, period_key)`. İptal edilen tahakkukların yeniden oluşturulma politikası ayrıca tanımlanır; eski kayıt üzerine yazılmaz.

## 5. Tahsilat, mahsup ve avans

### `payments`
Gerçek alınan parayı temsil eder.

Alanlar:
- `id UUID PRIMARY KEY`
- `apartment_id UUID NOT NULL REFERENCES apartments(id)`
- `received_at TIMESTAMPTZ NOT NULL`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
- `payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH','BANK_TRANSFER','OTHER'))`
- `reference_text TEXT NULL`
- `description TEXT NULL`
- `status TEXT NOT NULL CHECK (status IN ('POSTED','REVERSED'))`
- `idempotency_key TEXT NOT NULL UNIQUE`
- `created_by UUID NOT NULL REFERENCES users(id)`
- `created_at TIMESTAMPTZ NOT NULL`

Ödeme yöntemi yalnızca tahsilatın nasıl alındığını açıklar; ayrı kasa/banka bakiyesi oluşturmaz.

### `payment_allocations`
Tahsilatın hangi borca ne kadar mahsup edildiğini gösterir.

Alanlar:
- `id UUID PRIMARY KEY`
- `payment_id UUID NOT NULL REFERENCES payments(id)`
- `assessment_id UUID NOT NULL REFERENCES assessments(id)`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
- `created_at TIMESTAMPTZ NOT NULL`
- `created_by UUID NOT NULL REFERENCES users(id)`

Kontroller:
- Bir tahsilatın toplam mahsup tutarı tahsilat tutarını aşamaz.
- Bir tahakkuka yapılan toplam aktif mahsup tahakkuk tutarını aşamaz.
- Bu kontroller eşzamanlı isteklerde yarış durumuna karşı transaction ve uygun kilitleme/constraint stratejisiyle sunucuda uygulanır.
- Tahsilatın mahsup edilmeyen kısmı daire lehine avans/kredi olarak görünür.

### `resident_credit_movements`
Daire lehine oluşan avans/kredi hareketlerini izler.

Alanlar:
- `id UUID PRIMARY KEY`
- `apartment_id UUID NOT NULL REFERENCES apartments(id)`
- `payment_id UUID NULL REFERENCES payments(id)`
- `movement_type TEXT NOT NULL CHECK (movement_type IN ('CREDIT','APPLY','REFUND','ADJUSTMENT','REVERSAL'))`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
- `description TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `created_by UUID NOT NULL REFERENCES users(id)`

Bu hareketler mahsup kayıtlarıyla tutarlı olmalıdır; aynı tutar hem avans hem mahsup olarak çift sayılmaz. Uygulama sırasında kredi hareketlerinin türetilmiş mi yoksa açık defter kaydı mı olacağı kesinleştirilecektir.

## 6. Gider ve tek kasa defteri

### `expense_categories`
Gider kategorilerini tanımlar.

Alanlar:
- `id UUID PRIMARY KEY`
- `name TEXT NOT NULL UNIQUE`
- `status TEXT NOT NULL CHECK (status IN ('ACTIVE','INACTIVE'))`

### `expenses`
Gerçek gider belgesini/olayını temsil eder.

Alanlar:
- `id UUID PRIMARY KEY`
- `expense_date DATE NOT NULL`
- `category_id UUID NOT NULL REFERENCES expense_categories(id)`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
- `payee TEXT NULL`
- `description TEXT NOT NULL`
- `status TEXT NOT NULL CHECK (status IN ('POSTED','REVERSED'))`
- `idempotency_key TEXT NOT NULL UNIQUE`
- `created_by UUID NOT NULL REFERENCES users(id)`
- `created_at TIMESTAMPTZ NOT NULL`

### `cash_ledger`
Tek kasanın parasal hareket defteridir. Her tahsilat ve gider için bir defter kaydı bulunur.

Alanlar:
- `id UUID PRIMARY KEY`
- `entry_date TIMESTAMPTZ NOT NULL`
- `entry_type TEXT NOT NULL CHECK (entry_type IN ('OPENING_BALANCE','PAYMENT','EXPENSE','REVERSAL','ADJUSTMENT'))`
- `direction SMALLINT NOT NULL CHECK (direction IN (-1,1))`
- `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
- `payment_id UUID NULL UNIQUE REFERENCES payments(id)`
- `expense_id UUID NULL UNIQUE REFERENCES expenses(id)`
- `reversal_of_id UUID NULL REFERENCES cash_ledger(id)`
- `description TEXT NULL`
- `idempotency_key TEXT NOT NULL UNIQUE`
- `created_by UUID NOT NULL REFERENCES users(id)`
- `created_at TIMESTAMPTZ NOT NULL`

Kasa bakiyesi, defterdeki imzalı hareketlerin toplamından hesaplanır. Açılış bakiyesi tek bir kontrollü defter kaydıdır; doğrulanana kadar hiç kayıt yoktur ve arayüz "Belirlenmedi" gösterir. Tahakkuk ve mahsup kayıtları bu deftere yazılmaz.

Veritabanı kısıtları ayrıca şu kuralları zorlamalıdır:
- Bir defter kaydı ya tahsilata ya gidere ya da açılış/düzeltme kaydına bağlıdır; ilişki kombinasyonu geçerli olmalıdır.
- Aynı tahsilat veya gider için ikinci kasa kaydı oluşturulamaz.
- Ters kayıt orijinal kayda bağlanır ve orijinal hareket korunur.
- Kasa düzeltmesi gerekçe ve audit kaydı olmadan yapılamaz.

## 7. Dosyalar ve makbuzlar

### `attachments`
Makbuz, dekont, fiş ve fatura dosyalarının metadata'sı.

Alanlar:
- `id UUID PRIMARY KEY`
- `storage_key TEXT NOT NULL UNIQUE`
- `original_filename TEXT NOT NULL`
- `mime_type TEXT NOT NULL`
- `file_size_bytes BIGINT NOT NULL`
- `uploaded_by UUID NOT NULL REFERENCES users(id)`
- `created_at TIMESTAMPTZ NOT NULL`

Dosyalar özel depoda tutulur. İndirme işlemi yetkilendirilmiş API üzerinden kısa ömürlü erişimle yapılır. Dosya içeriği herkese açık URL'ye konmaz.

İlişkilendirme ilk taslakta `payment_attachments` ve `expense_attachments` gibi açık ilişki tablolarıyla yapılır.

## 8. Denetim izi ve oturumlar

### `audit_log`
Kritik işlemlerin değişiklik geçmişidir.

Alanlar:
- `id UUID PRIMARY KEY`
- `actor_user_id UUID NULL REFERENCES users(id)`
- `action TEXT NOT NULL`
- `entity_type TEXT NOT NULL`
- `entity_id UUID NOT NULL`
- `before_data JSONB NULL`
- `after_data JSONB NULL`
- `reason TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- `request_id TEXT NULL`

Audit kayıtları uygulama kullanıcısı tarafından değiştirilemez/silinemez. Parola, oturum token'ı ve gereksiz kişisel veri audit JSON'una yazılmaz.

Oturumlar için sunucu tarafı oturum tablosu veya güvenli bir oturum deposu kullanılır. Parola sıfırlama, hesap askıya alma ve rol değişikliği mevcut oturumları geçersiz kılar.

## 9. Önemli indeksler ve bütünlük kuralları

- `apartments(unit_number)` benzersiz.
- `users(username)` benzersiz, normalize edilmiş.
- `resident_accounts(user_id)` ve `resident_accounts(apartment_id)` benzersiz.
- `assessments(apartment_id, dues_plan_id, period_key)` benzersiz.
- `payments(idempotency_key)` benzersiz.
- `expenses(idempotency_key)` benzersiz.
- `cash_ledger(idempotency_key)` benzersiz.
- Sık sorgulanan `assessments(apartment_id, status, due_date)`, `payments(apartment_id, received_at)`, `cash_ledger(entry_date)` alanları indekslenir.
- Yabancı anahtarlar silme davranışında varsayılan olarak `RESTRICT` kullanır; finansal geçmişi cascade delete ile silmek yasaktır.

## 10. İşlem sınırları

Aşağıdaki işlemler tek veritabanı transaction'ında yürütülmelidir:
- Tahakkuk dağıtımı: batch + bütün tahakkuklar.
- Tahsilat kaydı: payment + cash ledger + ilk mahsup/kredi kayıtları.
- Gider kaydı: expense + cash ledger.
- Finansal düzeltme: ters kayıt + düzeltme kaydı + audit log.
- Tahsilat mahsuplarının değiştirilmesi: mahsup/kredi hareketleri + audit log.

İşlem başarısız olursa yarım finansal kayıt bırakılmamalıdır.

## 11. Henüz migration öncesi doğrulanacak konular

1. Sakin hesabı başına tek daire ve daire başına tek sakin hesabı ilk sürüm kararıyla uyumludur; ileride birden fazla malik/oturanın giriş ihtiyacı ayrıca ele alınır.
2. Malik/oturan ilişkisinin tarih aralıkları için PostgreSQL exclusion constraint veya servis katmanı doğrulaması seçilir.
3. Avans/kredi hareketlerinin mahsuplarla tutarlı defter modeli, migration yazılmadan önce kesinleştirilir.
4. Kasa açılış kaydı ve dairelerin geçmişten gelen açılış borçları/avansları kullanıcı tarafından doğrulanmadan oluşturulmaz.
5. Makbuz numarası üretimi ve iptal edilen numaraların tekrar kullanılıp kullanılmayacağı ayrıca belirlenir.
6. Dönem anahtarının biçimi ve özel dönem kuralları uygulama katmanında tanımlanır.

## 12. Uygulama aşaması

Bu şema taslağı onay ve teknik gözden geçirme sonrasında migration dosyalarına dönüştürülecektir. Önce sentetik veritabanında uygulanıp constraint, transaction, eşzamanlılık, yedekleme ve geri yükleme testleri yapılacaktır. Üretim verisi veya eski Google Sheets bu aşamada kullanılmayacaktır.
