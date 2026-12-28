# Proje Yol Haritası

**Güncelleme:** 28 Aralık 2026  
**Dal:** main  
**Ürün yönü:** Three.js tabanlı 3D anlatı/gizem macerası.

Durum etiketleri:
- **MEVCUT:** Depoda yapılandırma veya kaynak bulunduğu gözlendi; cihazda doğru çalıştığı anlamına gelmez.
- **RAPORLANDI:** Kullanıcı/geliştirme raporu var; bağımsız yeniden denetim yapılmadı.
- **BEKLİYOR:** Henüz tamamlanmış kanıt yok.
- **DOĞRULANDI:** Yalnızca belirtilen kanıtın kapsadığı ölçüde kullanılır.

## Yapılanlar / mevcut kanıt

| İş | Durum | Kanıt / sınır |
| --- | --- | --- |
| React + Vite + Three.js istemci | MEVCUT | Kaynak dosyalar depoda |
| Node.js + Express prototip sunucu | MEVCUT | `server.ts`; bellek içi Map kullanımı |
| Capacitor Android yapılandırması | MEVCUT | `capacitor.config.ts`, package bağımlılıkları |
| Android debug APK workflow | MEVCUT | `.github/workflows/android-apk.yml` |
| Android debug APK üretimi | DOĞRULANDI (CI artifact) | [Actions run #52233900509](https://github.com/KrallLabs/mahalle-son-isik/actions/runs/52233900509); artifact yüklendi. Cihaz/API doğrulaması değildir. |
| Sis, ağaç animasyonları, yüz detayları, karakter seçimi | RAPORLANDI | Kullanıcı geliştirme raporu; bu kayıt bağımsız kaynak/cihaz testi değildir. |
| Android'de 3D sahnenin açılması | RAPORLANDI / görsel gözlem | Kullanıcı ekran görüntüsünde sahne görünüyor. |
| Android API bağlantısı | BEKLİYOR | Ekran görüntüsünde JSON yerine HTML yanıtı nedeniyle `Unexpected token '<'` hatası |
| Gerçek cihaz FPS ve dokunmatik QA | BEKLİYOR | Ham cihaz testi raporu yok |
| iOS paketleme | BEKLİYOR | Uzun vadeli hedef korunuyor |

## Öncelik sırası

### P0 — Android API yanıt hatası
- [ ] Android'de yapılan API çağrılarının tam URL/origin bilgisini belirle.
- [ ] Express route'larının gerçek path ve HTTP methodlarını doğrula.
- [ ] JSON bekleyen isteğin hangi koşulda HTML döndürdüğünü bul.
- [ ] Capacitor web origin/base URL ve Vite fallback davranışını incele.
- [ ] API istemcisinde content-type/status kontrolü yap; HTML gövdesini JSON.parse etmeye çalışma.
- [ ] API kullanılamıyorsa kontrollü çevrimdışı durum ve kullanıcıya anlaşılır mesaj göster.
- [ ] Hatanın düzeldiğini Android cihazdan ham istek/yanıt ve ekran testiyle kanıtla.

### P1 — Android cihaz oynanış testi
- [ ] Dikey ekran ve tek elle kontrol.
- [ ] Joystick, kamera takibi ve engellerde takılma.
- [ ] Sokak, ev ve iskele arasında yürünebilir bağlantı.
- [ ] Jeneratörün sokak, ev ve iskele lambalarına etkisi.
- [ ] Sis, ağaç/çevre animasyonları ve ışık performansı.
- [ ] Karakter değiştirme ve seçim kalıcılığı.
- [ ] Oyun ilerlemesinin uygulama kapatılıp açılınca korunması.
- [ ] Düşük/orta seviye Android cihazlarda FPS ve ısınma.

### P2 — İlk oynanabilir hikâye dilimi
- [ ] Sessiz Sokak — Kilitli Evin Sırrı kapsamını kilitle.
- [ ] Karakter konuşmasını ve ipucu edinimini uygula.
- [ ] Kanıtlar / İnsanlar / Çalışma defteri akışını ekle.
- [ ] İpuçlarını tap-tap ile ilişkilendirme.
- [ ] Yanlış teorileri koru; oyuncuyu cezalandırma veya kanıt silme.
- [ ] Bulmaca çözümünü ve evin açılmasını tamamla.
- [ ] Günlük ve fotoğrafla bölüm sonunu oluştur; ikinci bölüm sorusunu açık bırak.
- [ ] Baştan sona gerçek cihazda oynanabilirlik testi.

### P3 — Kayıt, test ve platform
- [ ] Geçici bellek içi Map depolamasının sınırlarını ve kayıp riskini gideren kayıt tasarımını kararlaştır.
- [ ] Uygun yerel kayıt ve gerekirse API senkronizasyonunu uygula.
- [ ] `npm test`, TypeScript ve web build kontrollerini çalıştıran gerçek CI kur.
- [ ] Android workflow'una uygun otomatik testleri ekle.
- [ ] iOS paketleme yolunu Android/web kararlılığından sonra değerlendir.

## Bilinen teknik riskler

1. Sunucu verisi geçici Map içinde tutuluyor; sunucu yeniden başlatılınca sıfırlanabilir.
2. APK workflow'u debug paket üretir; release imzalama veya mağaza paketi değildir.
3. APK build başarılı olması API entegrasyonunun çalıştığını kanıtlamaz.
4. Android workflow'unda `npm test` adımı bulunmuyor.
5. `.github/workflows/ci.yml` şu an yalnızca iskelet yorum içeriğidir; etkin CI sayılmaz.
6. Python/FastAPI/PostgreSQL/Redis/ARQ dosyaları eski/ayrı iskelettir; aktif backend olarak raporlanmamalıdır.

## Çalışma ilkeleri

- Mevcut Three.js/React/Vite oyunu korunur; yeniden yazım yapılmaz.
- 2D Canvas veya Godot'a dönüş yoktur.
- iOS uzun vadeli hedeftir.
- Ücretli servis/runner/abonelik/deneme başlatılmaz.
- Özellik beyanı, kodda bulunma, build, cihaz testi ve tamamlanma ayrı ayrı raporlanır.
- Bir işin doğrulanması için kanıtın türü ve kapsamı yazılır.
