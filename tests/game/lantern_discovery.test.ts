import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { InventorySystem } from '../../src/game/inventory';
import {
  createDormantGroundLantern,
  createExplorerCharacter,
} from '../../src/game/models';
import {
  OPENING_LANTERN_PICKUP_RADIUS,
  OPENING_LANTERN_POS,
  OpeningChapterController,
} from '../../src/game/openingChapter';
import type { ProceduralTexturePack } from '../../src/game/textures';

function createStubTextures(): ProceduralTexturePack {
  const tex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  return new Proxy({ dispose: () => {} } as unknown as ProceduralTexturePack, {
    get(target, prop) {
      if (prop === 'dispose') return target.dispose;
      return tex;
    },
  });
}

test('1. Sönük Anı Feneri uzaktan parlak işaret vermez ve PBR pirinç/tahta kontrastına sahiptir', () => {
  const textures = createStubTextures();
  const dormant = createDormantGroundLantern(textures);

  assert.ok(
    dormant.coreMat.emissiveIntensity <= 0.1,
    `Başlangıçta fener sönük olmalı, bulunan: ${dormant.coreMat.emissiveIntensity}`,
  );
  assert.equal(dormant.haloMat.opacity, 0, 'Uzaktan yerde sürekli parlayan hale olmamalı');
  assert.ok(dormant.light.distance <= 4.0, `Yerel ışık menzili sınırlı olmalı: ${dormant.light.distance}`);
  assert.equal(dormant.light.castShadow, false);

  let plankRoughness = -1;
  let brassRoughness = -1;
  let brassMetalness = -1;
  dormant.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    if (obj.geometry instanceof THREE.BoxGeometry) {
      plankRoughness = mat.roughness;
    } else if (obj.geometry instanceof THREE.TorusGeometry) {
      brassRoughness = mat.roughness;
      brassMetalness = mat.metalness;
    }
  });

  assert.ok(plankRoughness >= 0.9, `Alt tahta mat olmalı: ${plankRoughness}`);
  assert.ok(brassRoughness > 0 && brassRoughness <= 0.28, `Pirinç saten parlaklıkta olmalı: ${brassRoughness}`);
  assert.ok(brassMetalness >= 0.85, `Pirinç yüksek metalik olmalı: ${brassMetalness}`);
  assert.ok(
    plankRoughness - brassRoughness >= 0.65,
    'Tahta ve pirinç arasında belirgin PBR pürüzlülük kontrastı olmalı',
  );
});

test('2. Erkek ve kadın karakterde cepteki fener gövde/palto dışına temiz biçimde oturur', () => {
  const textures = createStubTextures();
  const stowedLanternRadius = 0.128 * 0.68;

  const female = createExplorerCharacter(textures, 'female');
  // Female wool coat hem at y=0.97 has X-radius ≈ 0.232m
  const femaleInnerEdge = female.pocketLanternMount.position.x - stowedLanternRadius;
  assert.ok(
    femaleInnerEdge >= 0.215,
    `Kadın modelde cepteki fener palto içine girmemeli (innerEdge=${femaleInnerEdge.toFixed(3)})`,
  );

  const male = createExplorerCharacter(textures, 'male');
  // Male belt/pelvis at y=0.95 has X-radius ≈ 0.214m
  const maleInnerEdge = male.pocketLanternMount.position.x - stowedLanternRadius;
  assert.ok(
    maleInnerEdge >= 0.215,
    `Erkek modelde cepteki fener kemer/gövde içine girmemeli (innerEdge=${maleInnerEdge.toFixed(3)})`,
  );
});

test('3. Fener yalnızca etkileşim mesafesinde alınabilir ve alınınca elde değil Cep bölümünde başlar', () => {
  const opening = new OpeningChapterController();
  opening.startFresh();
  assert.equal(opening.skipIntroBeat(), true);

  const farPos = { x: OPENING_LANTERN_POS.x + OPENING_LANTERN_PICKUP_RADIUS + 0.8, z: OPENING_LANTERN_POS.z };
  opening.update({
    dt: 0.016,
    playerPos: farPos,
    playerMovedDist: 0,
    insideMelahatHouse: false,
    nearMelahatPorch: false,
    observedShoreTraceIds: new Set(),
  });
  assert.equal(opening.toSnapshot().canPickUpLantern, false);
  assert.equal(opening.pickUpLantern(farPos), false);
  assert.equal(opening.isLanternFound(), false);

  const nearPos = { x: OPENING_LANTERN_POS.x + 1.2, z: OPENING_LANTERN_POS.z };
  opening.update({
    dt: 0.016,
    playerPos: nearPos,
    playerMovedDist: 2.0,
    insideMelahatHouse: false,
    nearMelahatPorch: false,
    observedShoreTraceIds: new Set(),
  });
  assert.equal(opening.toSnapshot().canPickUpLantern, true);
  assert.equal(opening.pickUpLantern(nearPos), true);
  assert.equal(opening.isLanternFound(), true);
  assert.equal(opening.getStage(), 'discover_traces');

  const inventory = new InventorySystem();
  inventory.reset(false);
  const addRes = inventory.addItem('ani_feneri', 'cep');
  assert.equal(addRes.changed, true);
  assert.equal(inventory.getSection('ani_feneri'), 'cep');
  assert.equal(inventory.getHeldItemId(), null, 'Fener alınınca doğrudan elde başlamamalı');
  assert.match(addRes.notice ?? '', /Cep/, 'Bildirim Cep bölümünü açıkça belirtmeli');
});
