import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CABLE_BREAK_SPECS,
  CABLE_STUB_SPECS,
  computeLegProgress,
  computeStubVisualState,
  computeUnlockedMainU,
  evaluateBreakState,
  evaluateCableLightChannel,
  FEED_CABLE_WAYPOINTS,
  MAIN_CABLE_WAYPOINTS,
  MAIN_STAGE_U_BOUNDS,
  REPAIR_WAVE_DURATION_SEC,
  sampleWaypointPolyline,
} from '../../src/game/cableRoute.ts';
import { GENERATOR_POS, HERO_STREETLAMP_POS, ROUTE_NODE_DEFS } from '../../src/game/worldLayout.ts';

test('MAIN_CABLE_WAYPOINTS and FEED_CABLE_WAYPOINTS preserve exact node, generator, and lamp positions', () => {
  // Starts at İskele Bağlantısı
  assert.equal(MAIN_CABLE_WAYPOINTS[0].x, ROUTE_NODE_DEFS[0].x);
  assert.equal(MAIN_CABLE_WAYPOINTS[0].z, ROUTE_NODE_DEFS[0].z);

  // Passes exactly through Ev Duvarı Bağlantısı and Yol Kenarı Kutusu
  assert.ok(
    MAIN_CABLE_WAYPOINTS.some(
      (p) => p.x === ROUTE_NODE_DEFS[1].x && p.z === ROUTE_NODE_DEFS[1].z,
    ),
  );
  assert.ok(
    MAIN_CABLE_WAYPOINTS.some(
      (p) => p.x === ROUTE_NODE_DEFS[2].x && p.z === ROUTE_NODE_DEFS[2].z,
    ),
  );

  // Terminates at generator bay intake
  const lastMain = MAIN_CABLE_WAYPOINTS[MAIN_CABLE_WAYPOINTS.length - 1];
  assert.ok(Math.abs(lastMain.x - (GENERATOR_POS.x + 0.65)) < 1e-6);
  assert.ok(Math.abs(lastMain.z - (GENERATOR_POS.z + 0.28)) < 1e-6);

  // Feed starts at generator bay and ends at hero street lamp
  assert.ok(Math.abs(FEED_CABLE_WAYPOINTS[0].x - (GENERATOR_POS.x + 0.68)) < 1e-6);
  assert.equal(FEED_CABLE_WAYPOINTS[FEED_CABLE_WAYPOINTS.length - 1].x, HERO_STREETLAMP_POS.x);
  assert.equal(FEED_CABLE_WAYPOINTS[FEED_CABLE_WAYPOINTS.length - 1].z, HERO_STREETLAMP_POS.z);
});

test('CABLE_STUB_SPECS preserves all 16 exposed surface loops across stages 1..4', () => {
  assert.equal(CABLE_STUB_SPECS.length, 16);
  const counts = [1, 2, 3, 4].map((st) => CABLE_STUB_SPECS.filter((s) => s.stage === st).length);
  assert.deepEqual(counts, [6, 4, 3, 3]);

  for (const st of [1, 2, 3, 4] as const) {
    const items = CABLE_STUB_SPECS.filter((s) => s.stage === st);
    for (let i = 1; i < items.length; i += 1) {
      assert.ok(items[i].uCenter > items[i - 1].uCenter);
      assert.equal(items[i].orderInStage, i);
    }
  }
});

test('CABLE_BREAK_SPECS has unique damage points strictly inside each leg u range', () => {
  const ids = new Set(CABLE_BREAK_SPECS.map((b) => b.id));
  assert.equal(ids.size, CABLE_BREAK_SPECS.length);
  assert.ok(CABLE_BREAK_SPECS.length >= 3);

  for (const br of CABLE_BREAK_SPECS) {
    const [uStart, uEnd] = MAIN_STAGE_U_BOUNDS[br.stage - 1];
    assert.ok(br.u > uStart && br.u < uEnd, `${br.id} must lie inside stage ${br.stage} bounds`);
  }
});

test('computeLegProgress and computeUnlockedMainU advance strictly sequentially without leaking into locked legs', () => {
  assert.equal(computeLegProgress(false, 1, 5), 0);
  assert.equal(computeLegProgress(true, null, 5), 0);
  assert.equal(computeLegProgress(true, -10, 0), 1); // hydrated save

  const half = computeLegProgress(true, 10, 10 + REPAIR_WAVE_DURATION_SEC * 0.5);
  assert.ok(Math.abs(half - 0.5) < 1e-6);

  // If leg 1 is half done, even if leg 2 were hypothetically marked 1, continuous unlocked U stops at leg 1
  const leg1HalfU = computeUnlockedMainU([0.5, 1, 1]);
  assert.ok(Math.abs(leg1HalfU - MAIN_STAGE_U_BOUNDS[0][1] * 0.5) < 1e-6);

  // Leg 1 + Leg 2 complete -> ends at node_3_generator start bound
  const leg2DoneU = computeUnlockedMainU([1, 1, 0]);
  assert.equal(leg2DoneU, MAIN_STAGE_U_BOUNDS[1][1]);

  // All 3 legs complete -> full main curve (1.0)
  assert.equal(computeUnlockedMainU([1, 1, 1]), 1);
});

test('evaluateBreakState transitions damaged -> repairing -> repaired as energy wave crosses break', () => {
  const br = CABLE_BREAK_SPECS[0];
  const bounds = MAIN_STAGE_U_BOUNDS[br.stage - 1];
  const localU = (br.u - bounds[0]) / (bounds[1] - bounds[0]);

  const locked = evaluateBreakState(false, 0.5, br.u, bounds);
  assert.equal(locked.phase, 'damaged');
  assert.equal(locked.repairBlend, 0);

  const before = evaluateBreakState(true, Math.max(0.01, localU - 0.15), br.u, bounds);
  assert.equal(before.phase, 'damaged');

  const mid = evaluateBreakState(true, localU, br.u, bounds);
  assert.equal(mid.phase, 'repairing');
  assert.ok(mid.repairBlend > 0 && mid.repairBlend < 1);

  const after = evaluateBreakState(true, Math.min(1, localU + 0.15), br.u, bounds);
  assert.equal(after.phase, 'repaired');
  assert.equal(after.repairBlend, 1);
});

test('sampleWaypointPolyline returns start/end points accurately and stays bounded', () => {
  const start = sampleWaypointPolyline(MAIN_CABLE_WAYPOINTS, 0);
  const end = sampleWaypointPolyline(MAIN_CABLE_WAYPOINTS, 1);
  assert.deepEqual(start, MAIN_CABLE_WAYPOINTS[0]);
  assert.deepEqual(end, MAIN_CABLE_WAYPOINTS[MAIN_CABLE_WAYPOINTS.length - 1]);

  const mid = sampleWaypointPolyline(MAIN_CABLE_WAYPOINTS, 0.5);
  assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.z));
});

test('evaluateCableLightChannel strictly separates hidden, lantern discovery, and permanent electric energy', () => {
  // 1) Unrepaired + lantern off -> completely hidden
  assert.deepEqual(
    evaluateCableLightChannel({
      u: 0.25,
      unlockedU: 0,
      powerActive: false,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 0,
    }),
    { mode: 'hidden', discoveryIntensity: 0, energyIntensity: 0 },
  );

  // 2) Unrepaired + lantern far away -> completely hidden
  assert.deepEqual(
    evaluateCableLightChannel({
      u: 0.25,
      unlockedU: 0,
      powerActive: false,
      distanceToLantern: 9.0,
      revealRadius: 5.8,
      lanternActive: 1,
    }),
    { mode: 'hidden', discoveryIntensity: 0, energyIntensity: 0 },
  );

  // 3) Unrepaired + lantern close -> soft discovery mode ONLY (energyIntensity === 0)
  const discovery = evaluateCableLightChannel({
    u: 0.25,
    unlockedU: 0,
    powerActive: false,
    distanceToLantern: 1.5,
    revealRadius: 5.8,
    lanternActive: 1,
  });
  assert.equal(discovery.mode, 'discovery');
  assert.ok(discovery.discoveryIntensity > 0.5);
  assert.equal(discovery.energyIntensity, 0);

  // 4) Repaired leg (<= unlockedU) + lantern OFF + far away -> permanent real electric energy
  assert.deepEqual(
    evaluateCableLightChannel({
      u: 0.4,
      unlockedU: MAIN_STAGE_U_BOUNDS[0][1],
      powerActive: false,
      distanceToLantern: 20.0,
      revealRadius: 5.8,
      lanternActive: 0,
    }),
    { mode: 'energy', discoveryIntensity: 0, energyIntensity: 1 },
  );

  // 5) Next unrepaired leg (> unlockedU) -> energy MUST NOT bleed past node_2_detour (0.585)
  assert.deepEqual(
    evaluateCableLightChannel({
      u: MAIN_STAGE_U_BOUNDS[0][1] + 0.01,
      unlockedU: MAIN_STAGE_U_BOUNDS[0][1],
      powerActive: false,
      distanceToLantern: 20.0,
      revealRadius: 5.8,
      lanternActive: 0,
    }),
    { mode: 'hidden', discoveryIntensity: 0, energyIntensity: 0 },
  );
});

test('computeStubVisualState hides distant unrepaired stubs even when lantern is ON and keeps repaired stubs energized', () => {
  // Unrepaired stub far away with lantern ON -> MUST stay hidden (no global glow!)
  assert.equal(
    computeStubVisualState({
      glowLevel: 0,
      distanceToLantern: 12.0,
      revealRadius: 5.8,
      lanternActive: 1,
    }).mode,
    'hidden',
  );

  // Unrepaired stub right beside lantern -> calm discovery amber only
  const nearby = computeStubVisualState({
    glowLevel: 0,
    distanceToLantern: 1.2,
    revealRadius: 5.8,
    lanternActive: 1,
  });
  assert.equal(nearby.mode, 'discovery');
  assert.ok(nearby.discoveryFactor > 0.5);
  assert.equal(nearby.energyFactor, 0);

  // Repaired stub far away with lantern OFF -> permanent electric energy
  const repaired = computeStubVisualState({
    glowLevel: 1,
    distanceToLantern: 18.0,
    revealRadius: 5.8,
    lanternActive: 0,
  });
  assert.equal(repaired.mode, 'energy');
  assert.equal(repaired.energyFactor, 1);
  assert.equal(repaired.discoveryFactor, 0);
});
