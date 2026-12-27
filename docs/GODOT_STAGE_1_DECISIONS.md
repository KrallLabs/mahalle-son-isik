# Godot Aşama 1 — Mimari ve Davranış Kararları

**Durum:** Aday karar kaydı — ayrı Godot çalışma dalında oluşturuldu.  
**Temel:** `v0.1.0-compose-prototype` annotated tag'inin işaret ettiği `56487362200a50fd08b2199ed975cf7351b557f1` commit'i.  
**Kapsam:** Aşama 1 mimari/işleyiş kararları (A) ve altı davranış sözleşmesi (C).  
**Yürürlük:** Bu kayıt tek başına Aşama 1'in kapandığı, Godot uygulamasının başladığı veya herhangi bir build/test'in geçtiği anlamına gelmez.

## 1. Amaç ve sınırlar

Mahalle: Son Işık için mobil öncelikli, portre yönelimli, tek elle oynanabilen 3D bir ilk oynanabilir dilim hedeflenir. İlk dilimin kapsamı: karanlık bir sahil sokağı, dokunmatik hareket eden 3D karakter, Anı Feneri ve eski kablo izleri, jeneratöre bağlantı bulmacası ve bir sokak lambasının yanmasıyla görünür çevresel değişim.

Godot 3D mevcut teknik çalışma yönüdür; bu kayıt motor sürümünü, renderer'ı veya tüm platform ayarlarını kesinleştirmez. iOS ürün hedefi olarak korunur. KMP prototipi davranış karşılaştırması ve geri dönüş referansı olarak saklanır; silinmez, Godot içine gömülmez ve iki çalışma zamanı arasında köprü kurulmaz. Backend mevcut konumunda ve mevcut işleyişinde korunur.

## 2. Depo yerleşimi

Godot projesinin tek kökü `godot/` olacaktır; `game/godot/` kullanılmayacaktır.

```text
mahalle-son-isik/
├── godot/
│   ├── project.godot
│   ├── scenes/{main,street,player,objects}/
│   ├── scripts/{player,gameplay,systems,ui}/
│   ├── assets/{models,materials,textures,audio}/
│   ├── tests/ # test framework TBD
│   └── docs/
├── mobile/ # KMP referansı; korunur
├── app/    # mevcut backend; korunur
├── tests/  # mevcut backend testleri; korunur
└── .github/workflows/
```

Kurallar:
- Godot dosyaları yalnızca `godot/` altında bulunur.
- KMP `mobile/` altında korunur; silinmez, gömülmez ve runtime bridge eklenmez.
- Blender kaynakları (`.blend`) Godot proje ağacının dışında, ayrı repo veya ayrı `blender/` alanında tutulur.
- `godot/assets/models/` yalnızca oyunda kullanılan GLB çıktıları içerir.
- Build çıktıları, imzalama anahtarları ve sırlar repo geçmişine eklenmez.
- Mevcut `app/` ve `tests/` adları/konumları varsayımla değiştirilmez.

## 3. KMP → Godot geçiş eşlemesi

- `App.kt` davranışları: `scenes/main/` ve oyuncu girdi akışı.
- `StreetLogic.kt`: `scripts/gameplay/` ve oyuncu hareketi; aşağıdaki altı sözleşme korunur.
- `StreetLogicTest.kt`: Godot `tests/` alanına taşınacak davranış testleri; framework henüz seçilmedi.
- KMP Android/iOS uygulamaları: Godot'un yerel Android/iOS dışa aktarma zinciriyle ikame edilir; eski KMP kaynak yolları referans olarak tutulur.
- Backend değiştirilmez.

## 4. Android dışa aktarma yaklaşımı

- Godot sürümü Aşama 2'de sabitlenir; export template aynı sürümle eşleşir.
- JDK/Android SDK gereksinimleri seçilen Godot sürümüne göre belirlenir.
- Minimum API, target API ve package ID henüz TBD'dir. Yayın anındaki mağaza kuralları target API kararını etkiler.
- `arm64-v8a` zorunlu hedef ABI'dir; ek ABI'ler açık karardır.
- Compatibility renderer adaydır; nihai karar cihaz ölçümleriyle verilir.
- APK boyutu ölçülür; 100 MB sınırı bu aşamada bağlayıcı kabul edilmez.
- Aşağıdaki komut yalnızca örnektir; çalıştırıldığı iddia edilmez:

```bash
godot --headless --path godot \
  --export-debug "Android Debug" \
  build/android/mahalle-son-isik.apk
```

Export preset ve çıktı yolu Aşama 2'de belirlenir. `export_presets.cfg` içindeki sırlar, parola ve keystore yolları temizlenir; anahtar/parolalar kaynak koda veya Git geçmişine girmez. Editör, APK, emülatör/cihaz ve davranış doğrulamaları sonraki aşamalarda ayrı ayrı raporlanır.

## 5. iOS dışa aktarma yaklaşımı

Godot iOS template'i Xcode projesi üretir. Gerekli zincir macOS ve uyumlu Xcode, Bundle ID, Team ve imzalama ayarlarını içerir. Simulator testi ve uygun imzalama ile fiziksel cihaz testi ayrı doğrulama adımlarıdır.

Free Personal Team sınırlı geliştirme imzalama/cihaz testine izin verebilir; TestFlight ve App Store dağıtımı için ücretli Apple Developer üyeliği gerekir. Aşama 2'deki dar kabul ölçütü, Xcode projesinin üretilebildiğini göstermektir; build veya cihazda çalışma kanıtı değildir. iOS ürün hedefi olarak kalır. iOS workflow'u Aşama 6'ya kadar eklenmez; o aşamada ayrıca değerlendirilir.

## 6. GitHub Free CI yaklaşımı

- KMP ve Godot workflow'ları ayrı dosyalarda ve ayrı concurrency gruplarında tutulur.
- Ücretli GitHub planı varsayılmaz.
- iOS CI, zorunlu yeşil kapı değildir.
- Godot `validate.yml`: PR ve `workflow_dispatch` tetikleyicileri; `ubuntu-latest`; proje/script parse ve import kontrolü. Test framework seçilmeden altı GDScript davranış testinin çalıştığı iddia edilmez.
- Godot Android workflow'u `workflow_dispatch` ve benimsenirse ayrı `godot-v*` tag şemasıyla tetiklenir. KMP koruma etiketi `v0.1.0-compose-prototype` Godot export tetiklememelidir; genel `v*` kalıbı kullanılmaz.
- iOS workflow'u Aşama 6 öncesinde yoktur; macOS ücretsiz runner kuyruk riski ayrıca değerlendirilir.
- Öneri olarak 7 günlük artifact saklama süresi düşünülebilir; gerçek repo kotası/ayarları doğrulanmadan garanti verilmez.
- Mevcut backend/KMP CI akışı korunur.

## 7. Altı bağlayıcı davranış sözleşmesi

Godot uygulama biçimi değişebilir; gözlemlenebilir davranış değişemez.

1. **`stepToward_doesNotTeleportAcrossStreet`** — Karakter hedefe kontrollü adımlarla yaklaşır; tek karede sokağın öbür tarafına ışınlanmaz.
2. **`clampToStreet_keepsPointInsidePlayableBounds`** — Karakter konumu oynanabilir sokak sınırlarının dışına çıkamaz.
3. **`advanceRouteProgress_requiresProximity`** — Kablo rotası ilerlemesi yalnızca oyuncu ilgili rota noktasına yeterince yakın olduğunda gerçekleşir.
4. **`canActivateGenerator_needsFullRouteAndProximity`** — Jeneratör ancak kablo rotası tamamlanmışsa VE oyuncu jeneratöre yeterince yakınsa etkinleşebilir.
5. **`drainLight_reachesZeroAndStops`** — Fener enerjisi zamanla azalır, sıfırın altına inmez ve sıfırda ışık kapanır.
6. **`movementStepForFrame_scalesWithDelta`** — Hareket adımı `delta time (Δt)` ile ölçeklenir; farklı FPS değerlerinde eşdeğer süre için tutarlı mesafe elde edilir.

Sorumluluklar için önerilen yerleşim (dosya adları bağlayıcı değildir):
- 1 ve 6: `PlayerController.gd`
- 2: `StreetBounds.gd` ve/veya fizik katmanı
- 3: `CableRoute.gd`
- 4: `GeneratorLogic.gd`
- 5: `LanternLogic.gd`
- 1–6 testleri: framework seçimine bağlı olarak `tests/`

Test framework (GUT/WAT/Godot yerleşik test yaklaşımı) henüz TBD'dir.

## 8. Açık kararlar

Aşağıdakiler henüz karara bağlanmamıştır:
- Godot sürümü ve eşleşen export template
- Renderer
- Android minimum/target API
- Android package ID ve iOS Bundle ID
- Ek ABI desteği
- Test framework
- JSON kayıt şeması
- Minimum OS, FPS ve paket boyutu hedefleri
- Ayrı `godot-v*` tag şemasının benimsenmesi

## 9. Risk kaydı

- R1: Godot sürümü ile export template uyuşmazlığı.
- R2: iOS signing/Xcode zinciri ve platform erişimi.
- R3: Compatibility renderer performansının hedef cihazlarda yetersiz kalması.
- R4: Test framework seçiminin gecikmesi.
- R5: Fizik ve script tabanlı sokak sınırlarının farklı davranması.
- R6: KMP ve Godot'un paralel bakım maliyeti.
- R7: Blender varlık üretiminin gecikmesi.
- R8: GitHub Actions kotası ve artifact saklama sınırları.
- R9: Workflow tetikleyicilerinin birbiriyle çakışması.
- R10: KMP referans davranışları ile Godot uygulaması arasında davranış kayması.

## 10. Aşama 1 durum kaydı

- C: Altı davranış sözleşmesi sohbet içinde kilitlenmiş kararlardır; bu belgeye aktarılmıştır.
- A.1–A.6: Mimari, depo yerleşimi, export ve CI çalışma metni sohbet içinde son çalışma metni olarak kilitlenmiş; bu belgeye aktarılmıştır.
- B: `v0.1.0-compose-prototype` annotated tag'i ve hedef commit bağımsız GitHub API okumasıyla kontrol edilmiştir. Tag nesnesi `type=tag`; peeled commit SHA `56487362200a50fd08b2199ed975cf7351b557f1` ile eşleşmiştir. Tag imzası unsigned olarak raporlanmıştır; bu, annotated tag türü doğrulamasından ayrı bir özelliktir.
- Bu belge için yeni Godot çalışma dalı açılmıştır; belge commit'i bu dala yapılır.
- Bu kayıt Godot kodu, branch dışı uygulama, build veya test yapıldığı anlamına gelmez.
- Aşama 1'in kapatılması, belge commit'inin okunup kontrol edilmesi ve açık/TBD maddelerin doğru biçimde kaydedildiğinin gözden geçirilmesinden sonra ayrıca karara bağlanacaktır.
