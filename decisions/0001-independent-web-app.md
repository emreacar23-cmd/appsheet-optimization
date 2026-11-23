# ADR 0001: Bağımsız mobil öncelikli web uygulaması

- Durum: Kabul edildi (ürün yönü)
- Tarih: 2026-11-23

## Bağlam

Kullanıcı uygulamayı ağırlıklı olarak telefondan kullanıyor ve mevcut AppSheet menü/ekran yapısını karmaşık buluyor. Tercihler:
- Makbuz: uygulama içinde görüntüleme + WhatsApp paylaşımı.
- Raporlar: özet + gerektiğinde detay.
- Platform: AppSheet'ten bağımsız uygulama.

## Karar

Mobil öncelikli, responsive ve PWA olarak kurulabilen bağımsız web uygulaması tasarlanacak. Ana gezinme dört bölümden oluşacak: Ana Sayfa, Daireler, İşlemler, Raporlar.

## Sonuçlar

Olumlu:
- Mobil UX ve işlem akışları üzerinde tam kontrol.
- AppSheet'e bağlı menü ve form kısıtları ortadan kalkar.
- İş kuralları sunucu ve veritabanı katmanında doğrulanabilir.
- İleride masaüstü kullanımına aynı uygulama ile destek verilebilir.

Maliyet/risk:
- Kimlik doğrulama, barındırma, yedekleme, güvenlik ve bakım sorumluluğu yeni uygulamaya geçer.
- AppSheet'teki davranışların tamamı otomatik taşınmaz; işlev eşlemesi ve kabul testleri gerekir.
- Google Sheets ile çift yönlü eşzamanlı yazma yapılmayacak; geçiş anında tek veri sahibi belirlenecek.

## Geri dönüş

Yeni sistem kabul testlerinden geçene kadar AppSheet üretim uygulaması ve mevcut Sheets verisi değiştirilmeden korunur. Üretime geçiş ayrı ve açık onay gerektirir.
