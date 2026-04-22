# Taskly · Kurumsal Yapılacaklar Listesi

Modern, kurumsal görünümlü ve tamamen istemci tarafında çalışan bir yapılacaklar
(todo) uygulaması. Hiçbir bağımlılığı yoktur; saf HTML, CSS ve JavaScript ile
yazılmıştır ve verilerinizi tarayıcınızın `localStorage` alanında saklar.

## Özellikler

- Tüm görevler, Bugün, Yaklaşan, Geciken ve Tamamlanan görünümleri
- Kategoriler (İş, Kişisel, Toplantı, Sağlık, Alışveriş, Diğer)
- 4 öncelik seviyesi (Acil, Yüksek, Orta, Düşük) ve renkli şerit göstergeleri
- Son tarih, etiketler ve detaylı açıklama
- Gerçek zamanlı arama + sıralama + öncelik filtresi
- İstatistik kartları ve tamamlanma oranı göstergesi
- Klavye kısayolu: `Ctrl/⌘ + K` ile aramaya odaklan, `Esc` ile modalı kapat
- iPhone tarzı aydınlık/karanlık tema geçişi (tercihleri hatırlar)
- Mobil uyumlu, duyarlı tasarım

## Yerelde çalıştırma

```bash
# Basit bir statik sunucu yeterli
python3 -m http.server 8000
# veya
npx serve .
```

## Yayın

Bu proje GitHub Pages üzerinden yayınlanmak üzere hazırlanmıştır.
