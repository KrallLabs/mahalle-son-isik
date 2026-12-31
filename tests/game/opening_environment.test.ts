import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  COASTAL_BEACH_BOUNDS,
  COASTAL_FOOTPATH_WAYPOINTS,
  COASTAL_PATH_FLAGSTONES,
  computeCoastalPathAudio,
  evaluateFirstPersonAwakening,
  evaluateStormBoatPose,
  evaluateStormOpenSeaCamera,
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
  createFirstPersonWakeHands,
  createOpeningEnvironmentGroup,
} from '../../src/game/openingEnvironmentModels.ts';
import type { ProceduralTexturePack } from '../../src/game/textures.ts';
import {
  MELAHAT_PORCH_LIGHT_POS,
  OPENING_LANTERN_POS,
  OPENING_WAKE_POS,
} from '../../src/game/openingChapter.ts';
import { PLAYER_RADIUS, pointCollides } from '../../src/game/simulation.ts';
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

test('sandy beach encloses wake and lantern spots and footpath reaches Melahat porch clear of colliders', () => {
  for (const [label, pt] of [
    ['wake', OPENING_WAKE_POS],
    ['lantern', OPENING_LANTERN_POS],
  ] as const) {
    assert.ok(
      pt.x >= COASTAL_BEACH_BOUNDS.minX &&
        pt.x <= COASTAL_BEACH_BOUNDS.maxX &&
        pt.z >= COASTAL_BEACH_BOUNDS.minZ &&
        pt.z <= COASTAL_BEACH_BOUNDS.maxZ,
      `${label} position (${pt.x}, ${pt.z}) is outside COASTAL_BEACH_BOUNDS`,
    );
  }

  assert.ok(COASTAL_FOOTPATH_WAYPOINTS.length >= 4);
  assert.deepEqual(COASTAL_FOOTPATH_WAYPOINTS[0], OPENING_WAKE_POS);
  assert.deepEqual(
    COASTAL_FOOTPATH_WAYPOINTS[COASTAL_FOOTPATH_WAYPOINTS.length - 1],
    OPENING_COASTAL_PATH_END,
  );

  for (let i = 0; i < COASTAL_FOOTPATH_WAYPOINTS.length; i++) {
    const a = COASTAL_FOOTPATH_WAYPOINTS[i];
    const samples: Array<{ x: number; z: number; label: string }> = [
      { x: a.x, z: a.z, label: `wp[${i}]` },
    ];
    if (i < COASTAL_FOOTPATH_WAYPOINTS.length - 1) {
      const b = COASTAL_FOOTPATH_WAYPOINTS[i + 1];
      samples.push({
        x: (a.x + b.x) * 0.5,
        z: (a.z + b.z) * 0.5,
        label: `seg[${i}]->${i + 1} mid`,
      });
    }
    for (const s of samples) {
      assert.ok(
        isInWalkableZone(s.x, s.z),
        `${s.label} (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) is outside WALKABLE_ZONES`,
      );
      assert.equal(
        pointCollides(s.x, s.z, WORLD_COLLIDERS, PLAYER_RADIUS),
        false,
        `${s.label} (${s.x.toFixed(2)}, ${s.z.toFixed(2)}) collides with WORLD_COLLIDERS using PLAYER_RADIUS=${PLAYER_RADIUS}`,
      );
    }
  }
});

test('createOpeningEnvironmentGroup builds beach, tidal slope, and footpath ribbon and disposes cleanly', () => {
  const stubTex = new THREE.Texture() as unknown as THREE.CanvasTexture;
  const stubTextures: ProceduralTexturePack = {
    cobbleMap: stubTex,
    cobbleRoughness: stubTex,
    cobbleBump: stubTex,
    plasterMap: stubTex,
    wallBrickMap: stubTex,
    woodMap: stubTex,
    contactShadow: stubTex,
    lightPool: stubTex,
    mistPuff: stubTex,
    skyBackdrop: stubTex,
    repairMarkDecal: stubTex,
    chalkArrowDecal: stubTex,
    pierCorrosionDecal: stubTex,
    houseLegendDecal: stubTex,
    relayTraceDecal: stubTex,
    maintenanceSign: stubTex,
    windowCurtainMap: stubTex,
    windowSilhouetteAMap: stubTex,
    windowSilhouetteBMap: stubTex,
    roofTileMap: stubTex,
    rainGlassMap: stubTex,
    dispose: () => {},
  };

  const rig = createOpeningEnvironmentGroup(stubTextures);
  assert.ok(rig.root.getObjectByName('kumsal_beach_mesh'));
  assert.ok(rig.root.getObjectByName('kumsal_tidal_slope'));
  assert.ok(rig.root.getObjectByName('coastal_footpath_ribbon'));
  assert.doesNotThrow(() => rig.dispose());
});

test('evaluateStormOpenSeaCamera transitions open_sea -> wave_struggle -> blackout tracking the pitching taka', () => {
  const b0 = evaluateStormBoatPose(0.05, 0.2);
  const b1 = evaluateStormBoatPose(0.55, 4.0);
  const b2 = evaluateStormBoatPose(0.92, 7.1);

  const c0 = evaluateStormOpenSeaCamera(0.05, 0.2, true, b0);
  const c1 = evaluateStormOpenSeaCamera(0.55, 4.0, true, b1);
  const c2 = evaluateStormOpenSeaCamera(0.92, 7.1, true, b2);

  assert.equal(c0.subBeat, 'open_sea');
  assert.equal(c1.subBeat, 'wave_struggle');
  assert.equal(c2.subBeat, 'blackout');
  assert.ok(c1.posY < c0.posY, 'camera drops closer to sea swells during wave struggle');
  assert.ok(Math.abs(c1.rollRad) > 0.005, 'camera carries subtle sea-swell roll');
  for (const c of [c0, c1, c2]) {
    assert.ok(Number.isFinite(c.posX) && Number.isFinite(c.posY) && Number.isFinite(c.posZ));
    assert.ok(Number.isFinite(c.lookX) && Number.isFinite(c.lookY) && Number.isFinite(c.lookZ));
  }
});

test('evaluateFirstPersonAwakening follows human blink/push/double-take/stand/handoff without stiff linear motion', () => {
  const phases = [
    evaluateFirstPersonAwakening(0.05, 0.4).phase,
    evaluateFirstPersonAwakening(0.2, 1.8).phase,
    evaluateFirstPersonAwakening(0.4, 3.8).phase,
    evaluateFirstPersonAwakening(0.58, 5.5).phase,
    evaluateFirstPersonAwakening(0.76, 7.2).phase,
    evaluateFirstPersonAwakening(0.95, 8.9).phase,
  ];
  assert.deepEqual(phases, [
    'blackout',
    'blink_on_sand',
    'push_up',
    'notice_wreck',
    'stand_up',
    'handoff',
  ]);

  const onSand = evaluateFirstPersonAwakening(0.06, 0.5);
  const push = evaluateFirstPersonAwakening(0.38, 3.6);
  const wreckLook = evaluateFirstPersonAwakening(0.6, 5.6);
  const end = evaluateFirstPersonAwakening(1.0, 9.4);

  assert.ok(onSand.eyeY < 0.35, 'eyes start low on the wet sand');
  assert.ok(onSand.rollRad > 0.35, 'head starts resting tilted cheek-on-sand');
  assert.ok(push.showHands && (push.handLeftRaise > 0.3 || push.handRightRaise > 0.3));
  assert.ok(wreckLook.lookX > 11.5, 'double-take pans directly onto the grounded 20 m taka wreck');
  assert.ok(end.eyeY > 1.5 && end.eyeY < 1.72, 'stands naturally at human eye height');
  assert.equal(end.pullbackBlend, 1.0);
  assert.ok(Math.abs(end.rollRad) < 0.01, 'camera roll levels completely at handoff');
  assert.equal(end.showHands, false);

  const hands = createFirstPersonWakeHands();
  assert.ok(hands.root.getObjectByName('fpv_arm_left'));
  assert.ok(hands.root.getObjectByName('fpv_arm_right'));
  hands.setCoatColor('#2d3a3c');
  assert.doesNotThrow(() => hands.dispose());
});
