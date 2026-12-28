# Android APK derlemesi

## Otomatik derleme

`main` dalına ilgili uygulama veya Android yapılandırma dosyalarında push yapıldığında ya da GitHub Actions içinden **Android Debug APK → Run workflow** seçildiğinde ücretsiz GitHub-hosted runner üzerinde debug APK derlemesi başlatılır.

Başarılı koşunun `Artifacts` bölümünde `mahalle-son-isik-debug-apk` adlı, 14 gün saklanan `app-debug.apk` bulunur. Bu bir imzalı mağaza/release paketi değildir; geliştirme ve cihaz testi içindir.

## Yerel komut sırası

```bash
npm install
npm run build:android:web
npm run android:sync
cd android
chmod +x gradlew
./gradlew assembleDebug
```

## Bilinen sınır

Mevcut istemci `/api/runs` ve ilişkili uç noktalarına aynı origin üzerinden istek gönderiyor. Express sunucusu APK içine gömülü değildir ve bu workflow yalnızca web oyun paketini Android kabuğuna koyar. Bu nedenle Android APK'da oyun sahnesi açılabilir ancak run/checkpoint API eşitlemesi çalışır kabul edilemez; uygulamanın gerçek cihazda denenmesi ve yerel/offline davranışın ayrıca ele alınması gerekir. Bu belge API işlevinin Android'de doğrulandığını iddia etmez.

## Kapsam

- Capacitor 8.7.2 (Node 22+ ve Java 21 uyumlu); Android debug APK.
- Vite Android paketi `--base=./` ile göreli dosya yolları kullanacak şekilde `dist/client` altına üretilir.
- Release imzalama, Play Store yayını, ücretli servis veya ücretli runner yapılandırılmaz.
- iOS hedefi kapsam dışına çıkarılmaz; bu workflow yalnızca Android paketini üretir.
- APK ancak GitHub Actions koşusu tamamlanıp artifact oluştuğunda **oluşturuldu** sayılır.
