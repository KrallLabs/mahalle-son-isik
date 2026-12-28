# Mahalle: Son Işık

> **Proje durumu — 28 Aralık 2026**
> - **Ürün yönü:** 3D anlatı odaklı keşif ve gizem macerası. Güncel yön 2D/Canvas veya roguelite/survival değildir.
> - **Aktif istemci:** React + Vite + Three.js; Android paketleme için Capacitor.
> - **Aktif sunucu prototipi:** Node.js + Express. Mevcut run/API depolaması geçici bellek içi `Map` kullanır; kalıcı veri tabanı değildir.
> - **Platformlar:** Android ve web mevcut geliştirme hedefleridir. **iOS uzun vadeli ürün hedefi olarak korunur.**
> - **Ücret politikası:** Ücretli servis, ücretli runner, abonelik veya ücret doğurabilecek altyapı kullanılmayacak.
> - **Kanıt ilkesi:** Rapor edilen özellik, başarılı derleme, cihazda açılma ve API'nin çalışması ayrı durumlardır. Doğrulanmayan iş tamamlandı sayılmaz.

Mahalle: Son Işık, fırtına sonrası karanlığa gömülen küçük bir sahil mahallesinde geçen; oyuncunun çevreyi keşfettiği, insanlarla konuştuğu, ipuçlarını defterinde ilişkilendirdiği ve mahallenin geçmişindeki gizemi çözdüğü 3D anlatı macerasıdır.

## 1. Ürün kapsamı ve yön

- Dikey mobil ekran ve tek elle oynanabilir kontrol.
- Stilize gerçekçilik: temiz silüetler, yumuşak kenarlar, elle boyanmış doku hissi.
- Gece paleti: petrol mavisi, lacivert ve sis grisi; sıcak lamba ışıkları ve ıslak yüzey yansımaları.
- Birbirine bağlı üç ana bölge: **sokak, ev ve iskele**.
- Jeneratörün sokak, ev ve iskele lambalarını beslemesi hedeflenir.
- Hikâye dilimi: **Sessiz Sokak — Kilitli Evin Sırrı**.
- İlk dilim küçük tutulur: bir sokak, bir kayıp kişi, bir karakter, bir ev, bir günlük ve çözülebilir bir gizem.
- iOS uzun vadeli hedeftir; Android paketleme çalışması iOS'u kapsam dışına çıkarmaz.

## 2. Teknoloji ve aktif mimari

| Alan | Güncel durum |
| --- | --- |
| 3D istemci | Three.js |
| UI | React |
| Geliştirme/build | Vite, TypeScript |
| Android kabuğu | Capacitor 9 |
| Sunucu prototipi | Node.js + Express |
| Mevcut sunucu depolaması | Geçici bellek içi `Map` |
| Test komutu | `npm test` |
| Web üretim derlemesi | `npm run build` |
| Android web paketi | `npm run build:android:web` |

**Mimari ayrımı:** Depodaki `app/`, `alembic/`, `pyproject.toml` ve benzeri Python/FastAPI/PostgreSQL/Redis/ARQ dosyaları eski/ayrı backend taslağıdır. Bugünkü çalışan oyun istemcisi ve Node.js sunucu prototipiyle aynı şey değildir. Bu Python iskeleti aktif üretim backend'i veya doğrulanmış kalıcı veri altyapısı olarak sunulmaz.

## 3. Dosyalama sistemi

Aşağıdaki harita, mevcut ve bilinen önemli yolları gösterir; tüm dosyaların eksiksiz envanteri değildir.

```text
mahalle-son-isik/
├── src/
│   ├── App.tsx                    # Uygulama akışı ve ekran bağlantıları
│   ├── game/
│   │   ├── engine.ts              # 3D oyun/sahne mantığı
│   │   └── models.ts              # Oyun modeli ve tipleri
│   └── components/
│       └── GameHud.tsx            # Oyun arayüzü ve HUD
├── server.ts                      # Node.js / Express prototip sunucusu
├── tests/
│   └── game/                      # Oyun sözleşmesi, dünya ve kontrol testleri
├── public/                        # Vite statik varlıkları (varsa)
├── dist/                          # Üretim derleme çıktısı (üretilir; kaynak değildir)
├── android/                       # Capacitor tarafından oluşturulan Android proje
│                                  # (workflow içinde oluşturulur; repoda izlenmesi şart değildir)
├── .github/
│   └── workflows/
│       ├── android-apk.yml        # Ücretsiz runner üzerinde debug APK
│       └── ci.yml                 # Henüz yalnızca iskelet yorum dosyası
├── docs/
│   ├── FILE_STRUCTURE.md          # Dosyalama rehberi
│   └── ROADMAP.md                 # Yapılanlar ve sıradaki işler
├── capacitor.config.ts            # Capacitor uygulama ayarları
├── package.json                   # Komutlar ve bağımlılıklar
├── vite.config.ts
├── tsconfig*.json
├── ANDROID_BUILD.md               # APK derleme ve sınırlar
└── README.md
```

Daha ayrıntılı rehber: [docs/FILE_STRUCTURE.md](docs/FILE_STRUCTURE.md). İş durumu ve öncelikler: [docs/ROADMAP.md](docs/ROADMAP.md).

## 4. Şu ana kadar kayıtlı durum

### Depoda bulunan / yapılandırılmış
- Three.js + React + Vite tabanlı 3D prototip.
- Sokak, ev ve iskele bölgelerini hedefleyen mevcut oyun dünyası ve jeneratör/ışık sistemi.
- Dokunmatik kontrol ve kamera bileşenleri.
- Karakter seçimi, sis/atmosfer ve çevresel animasyonlar kullanıcı tarafından geliştirme raporunda bildirildi; her biri bu README üzerinden bağımsız kod/cihaz denetiminden geçmiş sayılmaz.
- Capacitor yapılandırması ve Android debug APK workflow'u.
- iOS uzun vadeli hedefinin README'de korunması.

### Derleme kanıtı
- GitHub Actions **Android Debug APK** koşusu: [run #52233900509](https://github.com/KrallLabs/mahalle-son-isik/actions/runs/52233900509).
- Workflow adımları başarılı: bağımlılık kurulumu, web paketi, Android proje oluşturma, Capacitor sync, `assembleDebug` ve artifact yükleme.
- Artifact: `mahalle-son-isik-debug-apk`; yaklaşık 4.67 MB; 14 gün saklama süresi.
- Artifact SHA-256: `f6e03e636a0a7b21aa322510406b11a1d65ddd2ce90e08087256a62358b3d5a5`.
- Bu kanıt, debug APK'nın üretildiğini gösterir; release imzası, Play Store hazırlığı, API'nin cihazda çalışması veya tüm oyun akışının doğrulanması anlamına gelmez.
- Kullanıcı tarafından paylaşılan Android ekran görüntüsünde 3D sahne açılıyor; aynı görüntüde API yanıtı JSON beklenirken HTML döndüğü için `Unexpected token '<'` hatası görülüyor. Bu nedenle API entegrasyonu **çözülmemiştir**.

### Test durumu
- APK workflow'u `npm test` çalıştırmıyor.
- Testlerin güncel main üzerinde yeniden çalıştırıldığına dair bu dokümanda kanıt yok: **NOT RUN / doğrulanmadı**.
- Gerçek cihaz FPS, uzun süreli dokunmatik kontrol, karakter seçiminin kalıcılığı ve oyun ilerlemesinin korunması ayrıca test edilmelidir.

## 5. Yapılacaklar — öncelik sırası

1. **Android API hatasını düzelt:** JSON bekleyen isteklerin HTML (Vite fallback / yanlış origin / bulunamayan endpoint) almasının kök nedenini bul. İstemci URL'leri, Express route'ları ve Capacitor origin yapılandırmasını birlikte incele.
2. **Çevrimdışı davranışı güvenli hâle getir:** JSON olmayan/başarısız yanıtları güvenli şekilde ele al; uygulama çökmesin ve kullanıcıya anlaşılır bağlantı durumu gösterilsin.
3. **Cihaz test turu:** Sokakta hareket, kamera, sis, karakter değiştirme, ev/iskeleye erişim, ışıklar, FPS ve ekran boyutları.
4. **Hikâye dilimini tamamla:** Sessiz Sokak — Kilitli Evin Sırrı için karakter konuşması, ipuçları, defter bağlantıları, bulmaca çözümü, evin açılması ve günlük/fotoğraf sonu.
5. **Mevcut oyunu koruyarak eksikleri ekle:** Büyük yeniden yazım yok; çalışan sahne ve sistemlere küçük, gözden geçirilebilir değişiklikler.
6. **Kalıcı kayıt kararı ve uygulaması:** Şu anki bellek içi `Map` depolamasının yeniden başlatmada sıfırlandığı dikkate alınarak yerel kayıt/API tasarımı kararlaştırılmalı.
7. **Otomatik test/CI:** `npm test`, TypeScript kontrolü ve web build adımları için gerçek CI kurulmalı; Android workflow'unda uygun testler de çalıştırılmalı.
8. **iOS yolu:** Android ve web oynanışı kararlı olduktan sonra aynı oyun deneyiminin iOS paketlemesi değerlendirilmeli.

## 6. Değişiklik ve doğrulama kuralları

- Mevcut Three.js/React/Vite projesi korunur; Godot veya 2D Canvas'a geri dönülmez.
- iOS uzun vadeli hedef olarak kalır.
- Ücretli servis veya ücret doğurabilecek işlem başlatılmaz.
- Tasarım kararı, kodlama, derleme, cihaz testi ve doğrulanmış tamamlanma ayrı kaydedilir.
- Test sonucu yoksa `NOT RUN`; kullanıcı/ajan beyanı bağımsız kanıt değilse `REPORTED`; yalnızca gözlenen kanıtın kapsamı kadar `VERIFIED` kullanılır.
- GitHub'da PR, merge, silme veya yeni kod değişikliği yalnızca açık kapsam ve izinle yapılır.

**Mahalle: Son Işık — Bir mahalleyi yeniden aydınlatmak, onu yeniden hatırlamakla başlar.**
