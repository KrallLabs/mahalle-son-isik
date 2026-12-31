import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  BEACHED_TAKA_POS,
  BEACHED_TAKA_YAW,
  createBeachedKaradenizTaka,
  createStormKaradenizTaka,
  TAKA_BEAM,
  TAKA_DECK_Y,
  TAKA_HULL_HEIGHT,
  TAKA_LENGTH,
  TAKA_TOTAL_HEIGHT,
  TAKA_WINCH_HEIGHT,
} from '../../src/game/karadenizTaka';
import { OPENING_LANTERN_POS, OPENING_WAKE_POS } from '../../src/game/openingChapter';
import type { ProceduralTexturePack } from '../../src/game/textures';
import { WALKABLE_ZONES, WORLD_OBSTACLES } from '../../src/game/worldLayout';

function makeStubTextures(): ProceduralTexturePack {
  const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  tex.needsUpdate = true;
  return {
    cobbleMap: tex,
    cobbleRoughness: tex,
    cobbleBump: tex,
    plasterMap: tex,
    wallBrickMap: tex,
    woodMap: tex,
    contactShadow: tex,
    lightPool: tex,
    mistPuff: tex,
    skyBackdrop: tex,
    repairMarkDecal: tex,
    chalkArrowDecal: tex,
    pierCorrosionDecal: tex,
    houseLegendDecal: tex,
    relayTraceDecal: tex,
    maintenanceSign: tex,
    windowCurtainMap: tex,
    windowSilhouetteAMap: tex,
    windowSilhouetteBMap: tex,
    roofTileMap: tex,
    rainGlassMap: tex,
    dispose: () => tex.dispose(),
  } as unknown as ProceduralTexturePack;
}

test('karadeniz taka matches target 20 m length, 5.5 m beam, 2.5 m hull, 5 m winch gantry, and ~7 m total height', () => {
  const stub = makeStubTextures();
  const rig = createBeachedKaradenizTaka(stub);

  // Measure upright vessel geometry in local un-heeled coordinates
  rig.vessel.rotation.set(0, 0, 0);
  rig.winchTower.rotation.set(0, 0, 0);
  rig.root.updateMatrixWorld(true);

  const hullMesh = rig.vessel.getObjectByName('taka_hull_shell') as THREE.Mesh;
  assert.ok(hullMesh, 'expected lofted hull shell mesh');
  const hullBox = new THREE.Box3().setFromObject(hullMesh);
  const hullSize = hullBox.getSize(new THREE.Vector3());

  assert.ok(
    Math.abs(hullSize.z - TAKA_LENGTH) <= 0.35,
    `expected hull length ~${TAKA_LENGTH} m, got ${hullSize.z.toFixed(3)} m`,
  );
  assert.ok(
    Math.abs(hullSize.x - TAKA_BEAM) <= 0.6,
    `expected hull beam ~${TAKA_BEAM} m, got ${hullSize.x.toFixed(3)} m`,
  );
  assert.ok(
    hullSize.y >= TAKA_HULL_HEIGHT - 0.15 && hullSize.y <= TAKA_HULL_HEIGHT + 0.5,
    `expected hull height ~${TAKA_HULL_HEIGHT} m (incl. bow sheer), got ${hullSize.y.toFixed(3)} m`,
  );

  const towerBox = new THREE.Box3().setFromObject(rig.winchTower);
  const towerHeight = towerBox.max.y - rig.winchTower.position.y;
  assert.ok(
    Math.abs(towerHeight - TAKA_WINCH_HEIGHT) <= 0.35,
    `expected winch gantry height ~${TAKA_WINCH_HEIGHT} m above deck, got ${towerHeight.toFixed(3)} m`,
  );

  const totalBox = new THREE.Box3().setFromObject(rig.vessel);
  const totalHeight = totalBox.max.y - totalBox.min.y;
  assert.ok(
    Math.abs(totalHeight - TAKA_TOTAL_HEIGHT) <= 0.45,
    `expected total vessel height ~${TAKA_TOTAL_HEIGHT} m, got ${totalHeight.toFixed(3)} m`,
  );
  assert.ok(TAKA_DECK_Y > 1.8 && TAKA_DECK_Y < 2.2);

  rig.dispose();
  stub.dispose();
});

test('karadeniz taka includes composite working parts, storm damage, ajar cabin door, and grounded rocks', () => {
  const stub = makeStubTextures();
  const rig = createBeachedKaradenizTaka(stub);

  assert.ok(rig.vessel.getObjectByName('taka_hull_shell'));
  assert.ok(rig.vessel.getObjectByName('taka_working_deck'));
  assert.ok(rig.vessel.getObjectByName('taka_stern_transom'));
  assert.ok(rig.vessel.getObjectByName('taka_winch_gantry_tower'));
  assert.ok(rig.vessel.getObjectByName('taka_deck_winch_drums'));
  assert.ok(rig.vessel.getObjectByName('taka_wheelhouse_cabin'));
  assert.ok(rig.vessel.getObjectByName('taka_wheelhouse_door'));
  assert.ok(Math.abs(rig.wheelhouseDoor.rotation.y) > 0.35, 'wheelhouse door should sit visibly ajar');
  assert.ok(Math.abs(rig.vessel.rotation.z) > 0.15, 'beached taka should carry a realistic storm list');
  assert.ok(rig.rocksGroup && rig.rocksGroup.children.length >= 8, 'expected grounded coastal rock cluster');

  // Rocks reach below sea surface (y = -1.25 world) so vessel never floats
  rig.root.position.set(BEACHED_TAKA_POS.x, BEACHED_TAKA_POS.y, BEACHED_TAKA_POS.z);
  rig.root.rotation.y = BEACHED_TAKA_YAW;
  rig.root.updateMatrixWorld(true);
  const rocksWorldBox = new THREE.Box3().setFromObject(rig.rocksGroup);
  assert.ok(
    rocksWorldBox.min.y < -1.35,
    `expected rocks anchored below sea level (-1.25), got min.y=${rocksWorldBox.min.y.toFixed(3)}`,
  );

  // Restrained warm amber cabin light (non-shadow-casting for mobile GPU) + grounded surf foam collar
  assert.ok(rig.amberLight, 'expected restrained warm amber bulkhead light on grounded taka');
  assert.equal(rig.amberLight.castShadow, false);
  assert.ok(rig.amberLight.intensity > 0.5 && rig.amberLight.intensity <= 3.0);
  assert.ok(rig.surfFoamMesh && rig.surfFoamMat, 'expected coastal surf foam collar hugging grounded hull');
  const foamWorldPos = new THREE.Vector3();
  rig.surfFoamMesh.getWorldPosition(foamWorldPos);
  assert.ok(
    Math.abs(foamWorldPos.y - -1.2) < 0.15,
    `expected surf foam near sea level (-1.25), got ${foamWorldPos.y.toFixed(3)}`,
  );

  // Storm variant creates flooding deck plane and hull-scaled foam wake
  const storm = createStormKaradenizTaka(stub);
  assert.ok(storm.root && storm.waterPlane && storm.foamRing && storm.foamMat);
  assert.ok(storm.root.getObjectByName('taka_winch_gantry_tower'));

  storm.dispose();
  rig.dispose();
  stub.dispose();
});

test('beached taka shore placement clears wake spot, lantern, pier, street, and other obstacles', () => {
  const obs = WORLD_OBSTACLES.find((o) => o.id === 'beached_boat_shore');
  assert.ok(obs, 'expected beached_boat_shore in WORLD_OBSTACLES');
  const c = obs.collider;

  assert.equal(obs.x, BEACHED_TAKA_POS.x);
  assert.equal(obs.z, BEACHED_TAKA_POS.z);
  assert.ok(obs.depth >= 19.5 && obs.depth <= 21.0);
  assert.ok(obs.height >= 6.5 && obs.height <= 7.5);

  // Must not overlap street, pier, or pier_end walkable lanes
  for (const zoneId of ['street', 'pier', 'pier_end'] as const) {
    const z = WALKABLE_ZONES.find((w) => w.id === zoneId)!;
    const overlaps = c.minX < z.maxX && c.maxX > z.minX && c.minZ < z.maxZ && c.maxZ > z.minZ;
    assert.equal(overlaps, false, `beached_boat_shore must not overlap walkable zone ${zoneId}`);
  }

  // Wake spot and lantern must stay comfortably outside collider
  assert.ok(
    c.minX - OPENING_WAKE_POS.x > 4.0,
    `expected open sightline/clearance from OPENING_WAKE_POS to taka`,
  );
  assert.ok(
    c.minX - OPENING_LANTERN_POS.x > 4.0,
    `expected open clearance from OPENING_LANTERN_POS to taka`,
  );

  // Check distance to OPENING_WAKE_POS is close enough for clear 3rd-person hero reading
  const distWake = Math.hypot(BEACHED_TAKA_POS.x - OPENING_WAKE_POS.x, BEACHED_TAKA_POS.z - OPENING_WAKE_POS.z);
  assert.ok(distWake > 8.0 && distWake < 16.0, `unexpected wake->taka distance: ${distWake.toFixed(2)}`);
});
