import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  COASTAL_WIND_DIR,
  evaluateMooredBoatPose,
  evaluateStormBoatPose,
  getFogDensityForStage,
  getRainIntensityForStage,
  getStormFoamOpacity,
  getStormWaveScale,
  sampleCoastalWaveHeight,
  sampleCoastalWaveSlope,
} from '../../src/game/openingEnvironment';
import { createLighthouse } from '../../src/game/models';
import { createProceduralTextures } from '../../src/game/textures';

function makeStubTextures() {
  const mat = new THREE.MeshStandardMaterial({ color: '#456070' });
  const dummyTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  dummyTex.needsUpdate = true;
  return {
    plasterA: dummyTex,
    plasterB: dummyTex,
    stoneWall: dummyTex,
    woodPlank: dummyTex,
    roofTile: dummyTex,
    wetCobble: dummyTex,
    pierPlank: dummyTex,
    grassMoss: dummyTex,
    skyBackdrop: dummyTex,
    metalRust: dummyTex,
    interiorFloor: dummyTex,
    interiorWall: dummyTex,
    lanternGlow: dummyTex,
    brickWall: dummyTex,
    fabricWeave: dummyTex,
    dispose() {
      dummyTex.dispose();
      mat.dispose();
    },
  } as unknown as ReturnType<typeof createProceduralTextures>;
}

test('COASTAL_WIND_DIR is normalized and blows west-southwest consistently', () => {
  const len = Math.hypot(COASTAL_WIND_DIR.x, COASTAL_WIND_DIR.z);
  assert.ok(len > 0.99 && len < 1.01, `expected unit vector, got ${len}`);
  assert.ok(COASTAL_WIND_DIR.x < -0.5, 'wind should push inland (negative X)');
  assert.ok(COASTAL_WIND_DIR.z > 0.1, 'wind should carry a slight southward coastal slant');
});

test('sampleCoastalWaveHeight is bounded, non-repeating across axes, and scales with amplitude', () => {
  const hBase = sampleCoastalWaveHeight(14.5, -6.0, 2.5, 1.0);
  const hDouble = sampleCoastalWaveHeight(14.5, -6.0, 2.5, 2.0);
  assert.ok(Number.isFinite(hBase));
  assert.ok(Math.abs(hDouble - hBase * 2) < 1e-9, 'wave height must scale linearly with waveAmp');

  const samples = new Set<string>();
  for (let x = 8; x <= 40; x += 4) {
    for (let z = -14; z <= 12; z += 4) {
      const h = sampleCoastalWaveHeight(x, z, 3.2, 2.9);
      assert.ok(Number.isFinite(h));
      assert.ok(Math.abs(h) <= 0.85, `wave height ${h} out of expected stylized storm bounds`);
      samples.add(h.toFixed(4));
    }
  }
  assert.ok(samples.size > 40, `expected non-repeating wave surface across grid, got ${samples.size} unique values`);
});

test('sampleCoastalWaveSlope matches analytical finite difference and stays bounded', () => {
  const x = 22.4;
  const z = 7.6;
  const t = 1.9;
  const amp = 2.6;
  const slope = sampleCoastalWaveSlope(x, z, t, amp);
  const eps = 0.65;
  const expectedX =
    (sampleCoastalWaveHeight(x + eps, z, t, amp) - sampleCoastalWaveHeight(x - eps, z, t, amp)) / (2 * eps);
  const expectedZ =
    (sampleCoastalWaveHeight(x, z + eps, t, amp) - sampleCoastalWaveHeight(x, z - eps, t, amp)) / (2 * eps);
  assert.ok(Math.abs(slope.dhdx - expectedX) < 1e-9);
  assert.ok(Math.abs(slope.dhdz - expectedZ) < 1e-9);
  assert.ok(Math.abs(slope.dhdx) < 0.45 && Math.abs(slope.dhdz) < 0.45);
});

test('evaluateStormBoatPose couples heave/pitch/roll to waves with monotonic stern-down sinking', () => {
  const start = evaluateStormBoatPose(0, 1.0);
  const mid = evaluateStormBoatPose(0.55, 2.4);
  const late = evaluateStormBoatPose(0.92, 4.1);
  for (const pose of [start, mid, late]) {
    assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.y) && Number.isFinite(pose.z));
    assert.ok(Number.isFinite(pose.rotX) && Number.isFinite(pose.rotY) && Number.isFinite(pose.rotZ));
  }
  assert.ok(late.sinkProgress > mid.sinkProgress && mid.sinkProgress > start.sinkProgress);
  assert.ok(late.waterFill > mid.waterFill && mid.waterFill > start.waterFill);
  assert.ok(late.y < start.y - 1.2, 'boat should settle smoothly downward as it takes on water');
  assert.ok(late.rotX > start.rotX, 'stern tilt should increase as water fills hull');
});

test('evaluateMooredBoatPose yields smooth out-of-phase bobbing with safe pitch/roll caps', () => {
  let maxAbsPitch = 0;
  let maxAbsRoll = 0;
  for (let t = 0; t <= 12; t += 0.25) {
    const a = evaluateMooredBoatPose(14.5, -12.8, -1.12, Math.PI * 0.42, 0.4, t, 2.9);
    const b = evaluateMooredBoatPose(18.8, -1.6, -1.12, -Math.PI * 0.56, 2.1, t, 2.9);
    assert.ok(Number.isFinite(a.y) && Number.isFinite(b.y));
    maxAbsPitch = Math.max(maxAbsPitch, Math.abs(a.rotX), Math.abs(b.rotX));
    maxAbsRoll = Math.max(maxAbsRoll, Math.abs(a.rotZ), Math.abs(b.rotZ));
    if (t === 2.0) {
      assert.ok(Math.abs(a.y - b.y) > 0.005 || Math.abs(a.rotZ - b.rotZ) > 0.005);
    }
  }
  assert.ok(maxAbsPitch <= 0.14, `pitch exceeded cap: ${maxAbsPitch}`);
  assert.ok(maxAbsRoll <= 0.16, `roll exceeded cap: ${maxAbsRoll}`);
});

test('storm fog density, rain intensity, wave scale, and foam stay readable and roof-safe', () => {
  const stormFog = getFogDensityForStage(true, false, true);
  const calmFog = getFogDensityForStage(false, false, false);
  assert.ok(stormFog > calmFog);
  assert.ok(stormFog <= 0.03, `storm fog too thick/blinding: ${stormFog}`);

  assert.equal(getRainIntensityForStage(true, false, true, true), 0);
  assert.equal(getRainIntensityForStage(false, false, false, true), 0);
  const stormRain = getRainIntensityForStage(true, false, true, false);
  const wakeRain = getRainIntensityForStage(false, true, true, false);
  const calmRain = getRainIntensityForStage(false, false, false, false);
  assert.ok(stormRain === 1.0 && wakeRain < stormRain && calmRain < wakeRain && calmRain > 0);

  assert.ok(getStormWaveScale(true, false) > getStormWaveScale(false, true));
  assert.ok(getStormWaveScale(false, true) > getStormWaveScale(false, false));
  assert.ok(getStormFoamOpacity(true, 1.0) <= 0.88);
});

test('lighthouse beam material stays softened and non-shadow-casting for fog clarity', () => {
  const stub = makeStubTextures();
  const rig = createLighthouse(stub);
  assert.equal(rig.beaconLight.castShadow, false);
  let beamMatFound = false;
  rig.beaconPivot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.transparent) {
      beamMatFound = true;
      assert.ok(
        obj.material.opacity <= 0.1,
        `expected softened lighthouse beam opacity <= 0.1, got ${obj.material.opacity}`,
      );
    }
  });
  assert.ok(beamMatFound, 'expected lighthouse volumetric beam material');
  stub.dispose();
});
