# Mahalle: Son Işık — Godot

Bu klasör, Godot tabanlı bağımsız oyun istemcisinin köküdür.

## Durum

- Aşama 1 karar kaydı: [GODOT_STAGE_1_DECISIONS.md](../docs/GODOT_STAGE_1_DECISIONS.md)
- Bu commit yalnızca başlangıç proje iskeletini hazırlar.
- Godot sürümü, renderer, test çatısı ve export ayarları henüz sabitlenmedi.
- Oyun mekaniği kodu, sahne kurulumu, build ve test bu iskelet kapsamında yapılmadı.

## İlk hedef dilim

Karanlık bir sahil sokağı; dokunmatik hareket; Anı Feneri; yakındaki kablo izinin parça parça görünmesi; duvarla engellenen kablo rotası; jeneratör bağlantısı ve bir sokak lambasının yanması.

## Klasörler

- `scenes/`: Godot sahneleri
- `scripts/`: GDScript kodu
- `assets/`: Oyunda kullanılacak GLB, materyal, doku ve ses çıktıları
- `tests/`: Seçilecek test çatısının testleri
- `docs/`: Godot uygulamasına özgü teknik notlar

Blender kaynak dosyaları bu klasörün dışında tutulacaktır. Burada yalnızca oyunda kullanılan dışa aktarılmış varlıklar bulunur.
