# Dosyalama Rehberi

Bu belge, mevcut depodaki bilinen önemli klasör ve dosyaların görevini açıklar. Bir hedef mimari çizimi değildir; mevcut kaynaklarla doğrulanabilen yollar esas alınır.

## Aktif oyun uygulaması

| Yol | Sorumluluk |
| --- | --- |
| `src/App.tsx` | Uygulama akışı, ekranların ve oyun durumunun bağlanması |
| `src/game/engine.ts` | Three.js sahne ve oyun motoru |
| `src/game/models.ts` | Oyun dünyası ve nesne tipleri |
| `src/components/GameHud.tsx` | HUD ve dokunmatik oyun arayüzü |
| `server.ts` | Node.js / Express prototip API sunucusu |
| `tests/game/` | Oyun sözleşmesi, dünya genişletme, kontrol/kamera testleri |

## Build ve Android

| Yol | Sorumluluk |
| --- | --- |
| `package.json` | npm komutları ve bağımlılıklar |
| `vite.config.ts` | Vite derleme/geliştirme yapılandırması |
| `tsconfig*.json` | TypeScript yapılandırmaları |
| `capacitor.config.ts` | Capacitor uygulama kimliği ve web çıktı dizini |
| `.github/workflows/android-apk.yml` | Android debug APK otomatik derlemesi |
| `ANDROID_BUILD.md` | APK üretim komutları, artifact ve sınırlamalar |
| `dist/` | Üretilen web çıktısı; kaynak kod değildir |
| `android/` | Capacitor Android platform projesi; workflow bunu CI sırasında oluşturabilir |

## Belgeler

| Yol | Sorumluluk |
| --- | --- |
| `README.md` | Proje özeti, teknoloji, durum, öncelikler |
| `docs/FILE_STRUCTURE.md` | Dosya/klasör rehberi |
| `docs/ROADMAP.md` | Yapılanlar, bekleyen işler, doğrulama durumu |
| `ANDROID_BUILD.md` | Android debug APK süreci |

## Eski/ayrı backend iskeleti

Depoda bulunan `app/`, `alembic/`, `pyproject.toml`, `alembic.ini` ve `.github/workflows/ci.yml` Python/FastAPI/SQLAlchemy/PostgreSQL/Redis/ARQ yönündeki eski/ayrı backend taslağıdır. README'de aktif oyun çalışma zamanı olarak gösterilmez. Bu dosyaların varlığı çalışan servis, migration veya CI kanıtı değildir.

## Yeni dosya ekleme kuralı

- Oyun sahnesi ve etkileşim kodu ilgili `src/game/` veya `src/components/` altında tutulur.
- Oyun testleri `tests/game/` altında, ilgili modül adına yakın adlandırılır.
- Kalıcı proje kararları ve plan belgeleri `docs/` altında tutulur.
- CI ve otomasyon dosyaları `.github/workflows/` altında tutulur.
- Derleme çıktıları kaynak kodla karıştırılmaz.
- Büyük yeniden yapılandırma yerine küçük, kapsamı belli değişiklikler yapılır.
