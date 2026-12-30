import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COASTAL_PATH_FLAGSTONES,
  computeCoastalPathAudio,
  evaluateStormBoatPose,
  getStormFoamOpacity,
  getStormWaveScale,
  OPENING_COASTAL_PATH_END,
  OPENING_COASTAL_PATH_START,
  OPENING_PUDDLE_SPECS,
  OPENING_SHORE_CURB_X,
  OPENING_STORM_BOAT_BASE,
  OPENING_WRECK_DEBRIS_POINTS,
  OPENING_ZONE_MANIFEST,
} from '../../src/game/openingEnvironment.ts';
import {
  MELAHAT_PORCH_LIGHT_POS,
  OPENING_LANTERN_POS,
  OPENING_WAKE_POS,
} from '../../src/game/openingChapter.ts';
import { pointCollides } from '../../src/game/simulation.ts';
import { WALKABLE_ZONES, WORLD_COLLIDERS } from '../../src/game/worldLayout.ts';

function isInWalkableZone(x: number, z: number): boolean {
  return WALKABLE_ZONES.some(
    (zBox) => x >= zBox.minX && x <= zBox.maxX && z >= zBox.minZ && z <= zBox.maxZ,
  );
}

test('opening zone manifest covers all 5 continuous opening locations with anchored bounds', () => {
  const ids = OPENING_ZONE_MANIFEST.map((z) => z.id);
  assert.deepEqual(ids, [
    'storm_sea_boat',
    'shore_awakening',
    'shipwreck_lantern',
    'coastal_path',
    'melahat_safe_haven',
  ]);
  assert.equal(new Set(ids).size, 5);

  for (const zone of OPENING_ZONE_MANIFEST) {
    assert.ok(zone.label.length > 0);
    assert.ok(Number.isFinite(zone.elevationY));
    assert.ok(zone.bounds.minX < zone.bounds.maxX);
    assert.ok(zone.bounds.minZ < zone.bounds.maxZ);
    assert.ok(
      zone.anchor.x >= zone.bounds.minX && zone.anchor.x <= zone.bounds.maxX,
      `${zone.id} anchor.x out of bounds`,
    );
    assert.ok(
      zone.anchor.z >= zone.bounds.minZ && zone.anchor.z <= zone.bounds.maxZ,
      `${zone.id} anchor.z out of bounds`,
    );
  }

  // Boat anchor matches manifest; Melahat safe haven aligns with porch beacon
  const boatZone = OPENING_ZONE_MANIFEST.find((z) => z.id === 'storm_sea_boat')!;
  assert.deepEqual(boatZone.anchor, OPENING_STORM_BOAT_BASE);
  const havenZone = OPENING_ZONE_MANIFEST.find((z) => z.id === 'melahat_safe_haven')!;
  assert.deepEqual(havenZone.anchor, MELAHAT_PORCH_LIGHT_POS);
  assert.ok(OPENING_COASTAL_PATH_END.x < OPENING_COASTAL_PATH_START.x);
});

test('evaluateStormBoatPose performs a finite, monotonic stern-down sinking curve', () => {
  const start = evaluateStormBoatPose(0, 0);
  const mid = evaluateStormBoatPose(0.5, 0);
  const late = evaluateStormBoatPose(0.85, 0);
  const end = evaluateStormBoatPose(1, 0);

  for (const pose of [start, mid, late, end]) {
    assert.ok(Number.isFinite(pose.x));
    assert.ok(Number.isFinite(pose.y));
    assert.ok(Number.isFinite(pose.z));
    assert.ok(Number.isFinite(pose.rotX));
    assert.ok(Number.isFinite(pose.rotY));
    assert.ok(Number.isFinite(pose.rotZ));
    assert.ok(pose.waterFill >= 0 && pose.waterFill <= 1);
    assert.ok(pose.sinkProgress >= 0 && pose.sinkProgress <= 1);
  }

  // Overall sink progression rises smoothly and boat drops downward while filling with water
  assert.equal(start.sinkProgress, 0);
  assert.equal(end.sinkProgress, 1);
  assert.ok(mid.sinkProgress > start.sinkProgress);
  assert.ok(late.sinkProgress > mid.sinkProgress);
  assert.ok(end.sinkProgress >= late.sinkProgress);

  assert.ok(end.y < mid.y && mid.y < start.y, 'boat should descend over sinking curve');
  assert.ok(end.waterFill > mid.waterFill && mid.waterFill > start.waterFill);
  assert.ok(end.rotX > start.rotX, 'stern should tilt downward as hull fills');
});

test('storm wave scale and foam opacity intensify smoothly during storm and lightning', () => {
  const stormWave = getStormWaveScale(true, false);
  const wakeWave = getStormWaveScale(false, true);
  const calmWave = getStormWaveScale(false, false);
  assert.ok(stormWave > wakeWave && wakeWave > calmWave && calmWave === 1.0);

  const calmFoam = getStormFoamOpacity(false, 0);
  const stormFoam = getStormFoamOpacity(true, 0);
  const lightningFoam = getStormFoamOpacity(true, 1);
  assert.ok(stormFoam > calmFoam);
  assert.ok(lightningFoam > stormFoam && lightningFoam <= 0.88);
});

test('computeCoastalPathAudio attenuates sea roar inland while preserving outdoor storm and rising hearth warmth', () => {
  const atShore = computeCoastalPathAudio(OPENING_SHORE_CURB_X, 7.4, false, false, 1, 0.9, 0.0);
  const midPath = computeCoastalPathAudio(-2.5, 11.0, false, false, 1, 0.9, 0.0);
  const nearPorch = computeCoastalPathAudio(
    MELAHAT_PORCH_LIGHT_POS.x + 1.2,
    MELAHAT_PORCH_LIGHT_POS.z,
    false,
    true,
    1,
    0.9,
    0.0,
  );
  const insideOpen = computeCoastalPathAudio(
    MELAHAT_PORCH_LIGHT_POS.x - 1.5,
    MELAHAT_PORCH_LIGHT_POS.z,
    true,
    false,
    1,
    0.9,
    0.45,
  );
  const insideClosed = computeCoastalPathAudio(
    MELAHAT_PORCH_LIGHT_POS.x - 1.5,
    MELAHAT_PORCH_LIGHT_POS.z,
    true,
    false,
    0,
    0.9,
    0.45,
  );

  // Outdoor rain/wind persists along the coastal path while wave roar drops noticeably inland
  assert.equal(atShore.stormLevel, midPath.stormLevel);
  assert.ok(midPath.seaLevel < atShore.seaLevel);
  assert.ok(nearPorch.seaLevel < midPath.seaLevel);

  // Warm hearth ambiance softly rises near Melahat's porch
  assert.ok(nearPorch.hearthLevel > atShore.hearthLevel);

  // Inside with closed door strongly muffles both rain/wind and sea roar while raising hearth level
  assert.ok(insideClosed.stormLevel < insideOpen.stormLevel);
  assert.ok(insideClosed.seaLevel < insideOpen.seaLevel);
  assert.ok(insideClosed.hearthLevel > nearPorch.hearthLevel);
});

test('coastal path flagstones and puddles stay walkable and never overlap world colliders', () => {
  for (const slab of COASTAL_PATH_FLAGSTONES) {
    assert.ok(
      isInWalkableZone(slab.x, slab.z),
      `flagstone (${slab.x}, ${slab.z}) is outside walkable zones`,
    );
    assert.equal(
      pointCollides(slab.x, slab.z, WORLD_COLLIDERS, 0.1),
      false,
      `flagstone (${slab.x}, ${slab.z}) collides with world obstacle`,
    );
  }

  for (const puddle of OPENING_PUDDLE_SPECS) {
    assert.ok(
      isInWalkableZone(puddle.x, puddle.z),
      `puddle (${puddle.x}, ${puddle.z}) is outside walkable zones`,
    );
  }

  // Flagstones climb gently westward toward Melahat's porch steps
  assert.ok(
    COASTAL_PATH_FLAGSTONES[COASTAL_PATH_FLAGSTONES.length - 1].y > COASTAL_PATH_FLAGSTONES[0].y,
  );
});

test('wreckage and shore debris keep player wake spot and dormant lantern clear', () => {
  for (const prop of OPENING_WRECK_DEBRIS_POINTS) {
    const distWake = Math.hypot(prop.x - OPENING_WAKE_POS.x, prop.z - OPENING_WAKE_POS.z);
    const distLantern = Math.hypot(prop.x - OPENING_LANTERN_POS.x, prop.z - OPENING_LANTERN_POS.z);
    assert.ok(
      distWake >= 0.6,
      `${prop.kind} at (${prop.x}, ${prop.z}) too close to awakening spot (${distWake.toFixed(2)}m)`,
    );
    assert.ok(
      distLantern >= 0.6,
      `${prop.kind} at (${prop.x}, ${prop.z}) too close to dormant lantern (${distLantern.toFixed(2)}m)`,
    );
  }
});
