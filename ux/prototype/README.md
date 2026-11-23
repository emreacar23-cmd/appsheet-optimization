# Mobil Arayüz Prototipi

Bu klasördeki `index.html`, sentetik verilerle çalışan statik bir arayüz prototipidir.

## Açma

- Dosyayı indirip masaüstü tarayıcısında açabilir veya
- Depoyu klonladıktan sonra proje kökünde basit bir statik sunucu çalıştırabilirsiniz.

Örnek:
```bash
python -m http.server 8080
```

Ardından `http://localhost:8080/ux/prototype/` adresini açın.

## Demo kullanımı

- Giriş ekranında **Demo olarak devam et** düğmesine basın.
- Alt menüden Ana Sayfa, Daireler, İşlemler, Raporlar ve Kullanıcılar arasında geçiş yapın.
- Daireler sayfasında arama alanını deneyin.
- Çıkış düğmesi giriş ekranına döndürür.

## Önemli sınırlar

- Gerçek kimlik doğrulama yoktur.
- Kullanıcı oluşturma, parola sıfırlama, tahsilat ve gider formları henüz işlevsel değildir.
- Veriler kod içine yazılmış sentetik örneklerdir.
- API, veritabanı, AppSheet veya Google Sheets bağlantısı yoktur.
- Bu dosya üretim uygulaması değildir ve gerçek kullanıcı bilgileriyle kullanılmamalıdır.
