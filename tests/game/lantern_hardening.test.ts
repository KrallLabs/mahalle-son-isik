import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  InventorySystem,
} from '../../src/game/inventory';
import { MELAHAT_SECOND_FLOOR_Y } from '../../src/game/melahatHouse';
import {
  AUTO_LANTERN_MODE_TINTS,
  AutoLanternModeController,
  MEMORY_ENTER_CONFIRM_S,
  MEMORY_ENTER_RADIUS_M,
  MEMORY_EXIT_RADIUS_M,
  TRACE_ENTER_CONFIRM_S,
  TRACE_ENTER_RADIUS_M,
} from '../../src/game/memoryLantern';
import { createExplorerCharacter } from '../../src/game/models';
import {
  computeBoundedLanternLightDistance,
  isLineOfSightClear,
  LanternOcclusionCache,
  WALL_OCCLUDERS,
} from '../../src/game/occlusion';
import {
  evaluateTraceVisibility,
  PHYSICAL_TRACE_DEFS,
} from '../../src/game/physicalMemoryTrace';
import {
  getSpatialMemoryAnchor,
  SpatialMemoryController,
} from '../../src/game/spatialMemory';
import type { ProceduralTexturePack } from '../../src/game/textures';
import { ENTERABLE_HOUSE_SPECS, WORLD_OBSTACLES } from '../../src/game/worldLayout';

function getTraceDef(id: string) {
  const def = PHYSICAL_TRACE_DEFS.find((item) => item.id === id);
  assert.ok(def, `Trace tanımı bulunamadı: ${id}`);
  return def;
}

function getHouseSpec(id: 'locked_house' | 'house_south' | 'house_north' | 'house_west') {
  const spec = ENTERABLE_HOUSE_SPECS.find((item) => item.id === id);
  assert.ok(spec, `Ev tanımı bulunamadı: ${id}`);
  return spec;
}

function createStubTextures(): ProceduralTexturePack {
  const tex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  return new Proxy({ dispose: () => {} } as unknown as ProceduralTexturePack, {
    get(target, prop) {
      if (prop === 'dispose') return target.dispose;
      return tex;
    },
  });
}

function stepAutoMode(
  controller: AutoLanternModeController,
  steps: number,
  dt: number,
  lanternInHand: boolean,
  hasTraceTrigger: boolean,
  hasMemoryTrigger: boolean,
) {
  let snap = controller.getSnapshot(false);
  for (let i = 0; i < steps; i += 1) {
    snap = controller.update({ dt, lanternInHand, hasTraceTrigger, hasMemoryTrigger });
  }
  return snap;
}

test('1. WALL_OCCLUDERS yalnızca sağlam duvar/depo yapılarını içerir; mobilya, soba, NPC ve dekoru engellemez', () => {
  assert.ok(WALL_OCCLUDERS.length > 0, 'En az bir duvar engelleyici tanımlı olmalı');
  const occluderIds = new Set(WALL_OCCLUDERS.map((o) => o.id));
  const forbiddenKinds = new Set([
    'interior_furniture',
    'interior_stove',
    'npc_figure',
    'crates',
    'barrels',
    'fallen_planks',
    'fence',
    'lamp',
    'pole',
    'bench',
    'cart',
  ]);

  for (const obs of WORLD_OBSTACLES) {
    if (forbiddenKinds.has(obs.kind)) {
      assert.equal(
        occluderIds.has(obs.id),
        false,
        `Engelleyici olmaması gereken nesne WALL_OCCLUDERS içinde: ${obs.id} (${obs.kind})`,
      );
    }
    if (obs.blocksCamera && (obs.kind === 'house_wall' || obs.kind === 'storage_shed')) {
      assert.equal(
        occluderIds.has(obs.id),
        true,
        `Sağlam duvar/depo WALL_OCCLUDERS dışında kalmış: ${obs.id}`,
      );
    }
  }
});

test('2. Duvar arkasındaki fiziksel iz görünür ve keşfedilebilir hale gelmez', () => {
  const lockedTrace = getTraceDef('trace_locked_house_floor'); // (-11.9, -4.9)
  // Sağlam kuzey duvarının dış tarafı (-12.0, -9.0)
  const behindNorthWallX = -12.0;
  const behindNorthWallZ = -9.0;
  const distNorth = Math.hypot(behindNorthWallX - lockedTrace.x, behindNorthWallZ - lockedTrace.z);
  const northLos = isLineOfSightClear(
    behindNorthWallX,
    behindNorthWallZ,
    0,
    lockedTrace.x,
    lockedTrace.z,
    0,
  );
  assert.equal(northLos, false, 'Kuzey duvarı görüş hattını kesmeli');

  const behindNorthVis = evaluateTraceVisibility({
    def: lockedTrace,
    distanceToLantern: distNorth,
    revealRadius: 6.2,
    lanternActive: 1,
    unlockedStage: 3,
    repaired: false,
    discovered: false,
    lineOfSightClear: northLos,
  });
  assert.equal(behindNorthVis.shouldRender, false);
  assert.equal(behindNorthVis.illuminatedByLantern, false);
  assert.equal(behindNorthVis.shouldMarkDiscovered, false);

  // Sağlam batı ve güney duvarları da kesmeli
  assert.equal(isLineOfSightClear(-15.5, -5.0, 0, lockedTrace.x, lockedTrace.z, 0), false);
  assert.equal(isLineOfSightClear(-12.0, -1.0, 0, lockedTrace.x, lockedTrace.z, 0), false);
});

test('3. Duvar arkasındaki mekân anısı çapası tetiklenemez ve yakında görünmez', () => {
  const anchor = getSpatialMemoryAnchor('anchor_locked_house_hearth');
  assert.ok(anchor); // (-12.6, -6.2), detectRadius 3.2

  // Kuzey duvarı dışındaki nokta menzil içinde (2.6m) ama duvar arkasında
  const outsideX = -12.6;
  const outsideZ = -8.8;
  const dist = Math.hypot(outsideX - anchor.x, outsideZ - anchor.z);
  assert.ok(dist <= anchor.detectRadius, 'Test noktası mesafe olarak detectRadius içinde olmalı');

  const losClear = isLineOfSightClear(outsideX, outsideZ, 0, anchor.x, anchor.z, 0);
  assert.equal(losClear, false, 'Kuzey duvarı anı çapasını engellemeli');

  const spatial = new SpatialMemoryController();
  assert.equal(spatial.canTrigger(anchor.id, dist, 1, losClear), false);
  const triggerRes = spatial.triggerEcho(anchor.id, dist, 1, losClear);
  assert.equal(triggerRes.started, false);
  assert.equal(spatial.isEchoActive(), false);

  const frame = spatial.update(outsideX, outsideZ, 1, 0.016, (_id, a) =>
    isLineOfSightClear(outsideX, outsideZ, 0, a.x, a.z, 0),
  );
  assert.equal(frame.nearbyAnchorId, null);
  assert.equal(frame.nearbyShimmer, 0);
});

test('4. Açık kapı eşiğinden görüş hattı açılır, duvar hizasına geçince kapanır', () => {
  const lockedTrace = getTraceDef('trace_locked_house_floor'); // (-11.9, -4.9)

  // Doğu kapı boşluğuna hizalı dış nokta (-8.0, -5.0)
  const doorwayX = -8.0;
  const doorwayZ = -5.0;
  const doorwayLos = isLineOfSightClear(doorwayX, doorwayZ, 0, lockedTrace.x, lockedTrace.z, 0);
  assert.equal(doorwayLos, true, 'Açık doğu kapı eşiği görüş hattına izin vermeli');

  const distDoor = Math.hypot(doorwayX - lockedTrace.x, doorwayZ - lockedTrace.z);
  const doorVis = evaluateTraceVisibility({
    def: lockedTrace,
    distanceToLantern: distDoor,
    revealRadius: 5.8,
    lanternActive: 1,
    unlockedStage: 3,
    repaired: false,
    discovered: false,
    lineOfSightClear: doorwayLos,
  });
  assert.equal(doorVis.shouldRender, true);
  assert.equal(doorVis.illuminatedByLantern, true);
  assert.equal(doorVis.shouldMarkDiscovered, true);

  // Kapıdan kuzeye, solid doğu duvarının arkasına kayınca görüş hattı kapanmalı
  const blockedEastWallLos = isLineOfSightClear(-8.0, -6.9, 0, lockedTrace.x, lockedTrace.z, 0);
  assert.equal(blockedEastWallLos, false, 'Sağlam doğu duvarı bölümü görüş hattını kesmeli');
});

test('5. Melahat evinde üst kat ile zemin kat izleri ve anıları döşeme ile ayrılır', () => {
  const southTrace = getTraceDef('trace_south_house_floor'); // (-13.1, 12.1)
  const southAnchor = getSpatialMemoryAnchor('anchor_south_house_hearth');
  assert.ok(southAnchor);

  // Aynı XY koordinatında fakat üst katta (MELAHAT_SECOND_FLOOR_Y = 2.95)
  assert.equal(
    isLineOfSightClear(southTrace.x, southTrace.z, MELAHAT_SECOND_FLOOR_Y, southTrace.x, southTrace.z, 0),
    false,
  );
  assert.equal(
    isLineOfSightClear(southAnchor.x, southAnchor.z, MELAHAT_SECOND_FLOOR_Y, southAnchor.x, southAnchor.z, 0),
    false,
  );

  // Zemin katta aynı odada görüş hattı açıktır
  assert.equal(
    isLineOfSightClear(southTrace.x - 0.5, southTrace.z + 0.5, 0, southTrace.x, southTrace.z, 0),
    true,
  );
});

test('6. LanternOcclusionCache önbellekler, gereksiz tekrar kontrol yapmaz ve hareket/süre/kat değişiminde yeniler', () => {
  const cache = new LanternOcclusionCache(WALL_OCCLUDERS, 0.12, 0.08);
  const trace = getTraceDef('trace_locked_house_floor');

  // İlk aktif kare: yenilenir ve 1 segment testi yapılır
  assert.equal(cache.prepareFrame(-8.0, -5.0, 0, true, 0.016), true);
  assert.equal(cache.checkTarget(trace.id, -8.0, -5.0, 0, trace.x, trace.z, 0), true);
  assert.equal(cache.checkTarget(trace.id, -8.0, -5.0, 0, trace.x, trace.z, 0), true);
  assert.equal(cache.getTotalSegmentChecks(), 1);

  // Küçük hareket (<0.12m) ve kısa süre (<0.08s): önbellekten gelir
  assert.equal(cache.prepareFrame(-8.02, -5.02, 0, true, 0.016), false);
  assert.equal(cache.checkTarget(trace.id, -8.02, -5.02, 0, trace.x, trace.z, 0), true);
  assert.equal(cache.getTotalSegmentChecks(), 1);

  // Anlamlı hareket (>=0.12m): önbellek yenilenir
  assert.equal(cache.prepareFrame(-8.2, -5.0, 0, true, 0.016), true);
  assert.equal(cache.checkTarget(trace.id, -8.2, -5.0, 0, trace.x, trace.z, 0), true);
  assert.equal(cache.getTotalSegmentChecks(), 2);

  // Zaman aşımı (>=0.08s): önbellek yenilenir
  assert.equal(cache.prepareFrame(-8.2, -5.0, 0, true, 0.09), true);
  assert.equal(cache.checkTarget(trace.id, -8.2, -5.0, 0, trace.x, trace.z, 0), true);
  assert.equal(cache.getTotalSegmentChecks(), 3);

  // Kat değişimi: anında yenilenir ve üst kattan false döner
  assert.equal(cache.prepareFrame(-8.2, -5.0, MELAHAT_SECOND_FLOOR_Y, true, 0.016), true);
  assert.equal(
    cache.checkTarget(trace.id, -8.2, -5.0, MELAHAT_SECOND_FLOOR_Y, trace.x, trace.z, 0),
    false,
  );
  assert.equal(cache.getTotalSegmentChecks(), 4);

  // Fener kapanınca önbellek temizlenir, tekrar açılınca taze kontrol yapılır
  assert.equal(cache.prepareFrame(-8.2, -5.0, 0, false, 0.016), false);
  assert.equal(cache.prepareFrame(-8.2, -5.0, 0, true, 0.016), true);
  assert.equal(cache.checkTarget(trace.id, -8.2, -5.0, 0, trace.x, trace.z, 0), true);
  assert.equal(cache.getTotalSegmentChecks(), 5);
});

test('7. computeBoundedLanternLightDistance iç mekân ve duvar dibi ışık taşmasını sınırlar', () => {
  const locked = getHouseSpec('locked_house');
  const indoorLimit = computeBoundedLanternLightDistance(
    locked.x,
    locked.z,
    18.0,
    true,
    locked.interiorBounds,
  );
  const diag = Math.hypot(
    locked.interiorBounds.maxX - locked.interiorBounds.minX,
    locked.interiorBounds.maxZ - locked.interiorBounds.minZ,
  );
  assert.ok(
    indoorLimit <= Math.max(5.8, diag * 0.88) + 0.01,
    `İç mekân ışık mesafesi oda köşegenini aşmamalı: ${indoorLimit}`,
  );
  assert.ok(indoorLimit < 18.0, 'İç mekân sınırı açık alan menzilinden düşük olmalı');

  // Dış mekânda sağlam duvara çok yakınken ışık menzili kırpılır
  const nearWallLimit = computeBoundedLanternLightDistance(-12.0, -8.4, 15.0, false, null);
  assert.ok(nearWallLimit < 9.0, `Duvar dibi ışık mesafesi kırpılmalı: ${nearWallLimit}`);

  // Açık alanda taban mesafe korunur
  const openAreaLimit = computeBoundedLanternLightDistance(12.0, 12.0, 14.5, false, null);
  assert.equal(openAreaLimit, 14.5);
});

test('8. Fener kapalıyken aktif anı yankısı anında durur ve hiçbir otomatik mod çalışmaz', () => {
  const spatial = new SpatialMemoryController();
  const anchor = getSpatialMemoryAnchor('anchor_pier_watch_silhouette');
  assert.ok(anchor);

  const started = spatial.triggerEcho(anchor.id, 1.0, 1.0, true);
  assert.equal(started.started, true);
  assert.equal(spatial.isEchoActive(), true);

  // Açıkken zarf pozitif
  const activeFrame = spatial.update(anchor.x, anchor.z, 1.0, 0.05);
  assert.ok(activeFrame.envelope > 0);
  assert.equal(activeFrame.activeAnchorId, anchor.id);

  // Fener kapanınca yankı anında durur (sönük hayalet olarak devam etmez)
  const offFrame = spatial.update(anchor.x, anchor.z, 0.0, 0.016);
  assert.equal(offFrame.activeAnchorId, null);
  assert.equal(offFrame.envelope, 0);
  assert.equal(spatial.isEchoActive(), false);
  assert.equal(offFrame.nearbyAnchorId, null);

  const auto = new AutoLanternModeController();
  const autoOff = auto.update({
    dt: 0.05,
    lanternInHand: false,
    hasTraceTrigger: true,
    hasMemoryTrigger: true,
  });
  assert.equal(autoOff.mode, 'off');
  assert.equal(autoOff.active, false);
});

test('9. Fener yeniden açıldığında geçerli tetikleyiciye göre doğru moda girer ve memory > trace > normal önceliğini korur', () => {
  const auto = new AutoLanternModeController();

  // İz bölgesinde açma -> trace
  const stepsForTrace = Math.ceil(TRACE_ENTER_CONFIRM_S / 0.05) + 1;
  const traceSnap = stepAutoMode(auto, stepsForTrace, 0.05, true, true, false);
  assert.equal(traceSnap.mode, 'trace');
  assert.equal(traceSnap.modeTintHex, AUTO_LANTERN_MODE_TINTS.trace);

  // Kapatıp anı + iz aynı anda varken açma -> memory öncelikli
  const stowed = auto.update({
    dt: 0.016,
    lanternInHand: false,
    hasTraceTrigger: true,
    hasMemoryTrigger: true,
  });
  assert.equal(stowed.mode, 'off');
  assert.equal(stowed.transitionChanged, true);

  const reopen = auto.update({
    dt: 0.016,
    lanternInHand: true,
    hasTraceTrigger: true,
    hasMemoryTrigger: true,
  });
  assert.equal(reopen.mode, 'normal');
  assert.equal(reopen.transitionChanged, true);
  assert.equal(reopen.modeTintHex, AUTO_LANTERN_MODE_TINTS.normal);

  const stepsForMemory = Math.ceil(MEMORY_ENTER_CONFIRM_S / 0.05) + 1;
  const memSnap = stepAutoMode(auto, stepsForMemory, 0.05, true, true, true);
  assert.equal(memSnap.mode, 'memory');
  assert.equal(memSnap.modeTintHex, AUTO_LANTERN_MODE_TINTS.memory);
  assert.ok(MEMORY_EXIT_RADIUS_M > MEMORY_ENTER_RADIUS_M);
  assert.ok(TRACE_ENTER_RADIUS_M > 0);
});

test('10. Hızlı aç/kapa ve başka eşyaya geçişte envanter tekil kalır, kayıt sonrası fener cepte ve kapalıdır', () => {
  const inventory = new InventorySystem();
  inventory.reset(true); // gozlem_defteri -> canta, ani_feneri -> cep
  const auto = new AutoLanternModeController();

  assert.equal(inventory.getSection('ani_feneri'), 'cep');
  assert.equal(inventory.getSection('gozlem_defteri'), 'canta');

  // Hızlı aç/kapa serisi
  for (let i = 0; i < 12; i += 1) {
    inventory.holdItem('ani_feneri', 'manual');
    auto.update({ dt: 0.016, lanternInHand: true, hasTraceTrigger: true, hasMemoryTrigger: false });
    inventory.releaseHeldItem();
    auto.update({ dt: 0.016, lanternInHand: false, hasTraceTrigger: true, hasMemoryTrigger: false });
  }
  assert.equal(inventory.getHeldItemId(), null);
  assert.equal(auto.getMode(), 'off');

  // Fener eldeyken deftere geçiş -> tek elde tek eşya, fener cepte ve kapalı
  inventory.holdItem('ani_feneri', 'manual');
  stepAutoMode(auto, 6, 0.05, true, true, true);
  assert.equal(auto.getMode(), 'memory');

  inventory.holdItem('gozlem_defteri', 'manual');
  assert.equal(inventory.getHeldItemId(), 'gozlem_defteri');
  assert.equal(inventory.getSection('ani_feneri'), 'cep');
  const afterSwitch = auto.update({
    dt: 0.016,
    lanternInHand: inventory.getHeldItemId() === 'ani_feneri',
    hasTraceTrigger: true,
    hasMemoryTrigger: true,
  });
  assert.equal(afterSwitch.mode, 'off');

  // Yinelenen veya geçersiz kayıtla hydrate -> tekil ve güvenli
  const saved = inventory.serialize();
  const reloaded = new InventorySystem();
  reloaded.hydrate(
    {
      ...saved,
      items: [
        ...saved.items,
        { id: 'ani_feneri', section: 'canta' }, // kilitli bölüm + kopya testi
      ],
      heldItemId: 'ani_feneri',
    },
    true,
  );
  const snap = reloaded.toSnapshot();
  assert.equal(snap.pocketItems.filter((i) => i.id === 'ani_feneri').length, 1);
  assert.equal(snap.bagItems.filter((i) => i.id === 'ani_feneri').length, 0);
  assert.equal(snap.heldItemId, null, 'Kayıt sonrası fener elde asılı kalmamalı');
  assert.equal(reloaded.serialize().heldItemId, null);
});

test('11. Erkek ve kadın karakter rig bağlanma noktaları başlangıçta cepte, sönük ve simetriktir', () => {
  const textures = createStubTextures();

  for (const gender of ['male', 'female'] as const) {
    const rig = createExplorerCharacter(textures, gender);
    assert.equal(rig.gender, gender);
    assert.equal(
      rig.lanternGroup.parent,
      rig.pocketLanternMount,
      `${gender}: fener başlangıçta cepte (pocketLanternMount) bağlı olmalı`,
    );
    assert.ok(
      Math.abs(rig.lanternGroup.scale.x - 0.68) < 1e-4,
      `${gender}: cepteki fener ölçeği 0.68 olmalı`,
    );
    assert.equal(
      rig.lanternLight.intensity,
      0,
      `${gender}: cepteki fener ışığı başlangıçta 0 olmalı (ilk kare patlaması yok)`,
    );
    assert.ok(
      rig.lanternCoreMat.emissiveIntensity <= 0.05,
      `${gender}: cepteki fener çekirdeği başlangıçta sönük olmalı`,
    );
    assert.equal(
      rig.heldNotebookGroup.visible,
      false,
      `${gender}: defter başlangıçta elde görünmemeli`,
    );
    assert.equal(
      rig.heldNotebookGroup.parent,
      rig.rightHandItemMount,
      `${gender}: elde tutulan defter rightHandItemMount altında olmalı`,
    );

    // Ele alma -> sağ el bağlanma noktası
    rig.rightHandItemMount.add(rig.lanternGroup);
    assert.equal(rig.lanternGroup.parent, rig.rightHandItemMount);
    assert.equal(rig.pocketLanternMount.children.includes(rig.lanternGroup), false);

    // Deftere geçişte fener cebe döner; aynı anda iki nesne görünmez
    rig.pocketLanternMount.add(rig.lanternGroup);
    rig.heldNotebookGroup.visible = true;
    assert.equal(rig.lanternGroup.parent, rig.pocketLanternMount);
    assert.equal(rig.heldNotebookGroup.visible, true);

    if (gender === 'male') {
      assert.ok(rig.leftHandNotebookGroup, 'Erkek modelde sol el defteri tanımlı olmalı');
    } else {
      assert.equal(rig.leftHandNotebookGroup, null);
    }
  }
});
