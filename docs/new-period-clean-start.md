# Yeni Dönem ve Temiz Başlangıç Planı

## Karar
Yeni uygulama, eski AppSheet kayıtlarını düzeltmeye veya yeniden yazmaya çalışmayacak. Kullanıcı gerçek yeni dönem gelir ve giderlerini uygulamanın devreye alınmasından sonra kendisi girecek.

## Veri koruma sınırları
- Mevcut AppSheet uygulaması ve Google Sheets dosyası salt okunur referans olarak kalır; bu projeden hiçbir yazma işlemi yapılmaz.
- Eski kayıtlar otomatik olarak yeni uygulama veritabanına aktarılmaz.
- Eski negatif kasa bakiyesi yeni uygulamanın açılış bakiyesi olarak kabul edilmez.
- Geçmişe ait kayıtlar değiştirilmez, silinmez veya otomatik olarak yeniden sınıflandırılmaz.
- Geliştirme ve testlerde yalnızca sentetik veriler kullanılır.

## İlk açılış sihirbazı
1. Yönetici, yeni uygulamanın mali kayıt tutmaya başlayacağı tarihi belirler.
2. Açılış kasa bakiyesi henüz doğrulanmadıysa boş/belirsiz kalır; sıfır veya eski sistemdeki bakiye varsayılmaz.
3. Yönetici, gerçek açılış tutarını ve dayanağını doğruladığında açılış bakiyesi kaydedilir.
4. Açılış kaydı sonradan doğrudan düzenlenmez; düzeltme gerekiyorsa denetim izli ters kayıt ve yeni açılış kaydı oluşturulur.

## Yeni dönem işlemleri
- Tahsilat: tarih, daire, tutar, ödeme yöntemi, açıklama ve mümkünse banka referansı.
- Gider: tarih, kategori, tutar, ödeme yapılan yer/kişi ve açıklama.
- Her finansal kayıt benzersiz idempotency anahtarıyla korunur; tekrar gönderim çift kayıt oluşturmaz.
- Finansal kayıtlar silinmez. Hatalı kayıtlar iptal/ters kayıt ve denetim iziyle düzeltilir.
- Daire bazlı borç ve tahakkuklar, yeni dönemin başlangıç politikası netleştirilmeden otomatik üretilmez.

## Kasa hesabı
Açılış bakiyesi doğrulanana kadar kasa bakiyesi "Belirlenmedi" gösterilir. Açılış doğrulandıktan sonra bakiye; açılış tutarı + tahsilatlar - giderler şeklinde, kuruş hassasiyetli decimal/numeric alanlarla hesaplanır.

## Arayüz gereksinimleri
- Gösterge paneli geçmiş AppSheet bakiyesini yeni sistem bakiyesi gibi göstermemeli.
- Yeni dönem açılış durumu açıkça gösterilmeli.
- Açılış tutarı belirlenmeden finansal özet "kesinleşmiş" olarak etiketlenmemeli.
- Demo kayıtları gerçek kayıt değildir; demo verisi üretim veritabanına taşınmaz.

## Yayına geçiş kapısı
Gerçek veritabanına geçiş ve ilk açılış bakiyesi kaydı, yalnızca yedekleme, doğrulama, test ve kullanıcının açık onayından sonra yapılır.
