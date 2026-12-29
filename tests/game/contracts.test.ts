import assert from 'node:assert/strict';
import test from 'node:test';
import * as simulation from '../../src/game/simulation.ts';
import {
  advanceRouteProgress,
  canActivateGenerator,
  clampToStreet,
  GENERATOR_INTERACT_DIST,
  isRunReadyToExtract,
  LANTERN_REVEAL_RADIUS_NORMAL,
  MAX_FRAME_DELTA_SEC,
  MAX_STEP_PER_FRAME,
  MOVE_SPEED,
  movementStepForFrame,
  NODE_INTERACT_RADIUS,
  RouteNodeState,
  setLanternBasicFocus,
  stepLanternBasicState,
  stepToward,
  STREET_BOUNDS,
  toggleLanternBasicState,
} from '../../src/game/simulation.ts';
import { AabbCollider } from '../../src/game/types.ts';

function makeRouteNodes(discoveredFlags: [boolean, boolean, boolean] = [false, false, false]): RouteNodeState[] {
  return [
    { seq: 0, id: 'node_1_start', label: 'Başlangıç Bağlantısı', x: -0.35, z: 7.6, discovered: discoveredFlags[0] },
    { seq: 1, id: 'node_2_detour', label: 'Duvar Yanı Dönümü', x: 3.6, z: -2.2, discovered: discoveredFlags[1] },
    { seq: 2, id: 'node_3_generator', label: 'Jeneratör Girişi', x: -0.6, z: -13.6, discovered: discoveredFlags[2] },
  ];
}

test('stepToward_doesNotTeleportAcrossStreet', () => {
  const start = { x: 0, z: 12.2 };
  const farTarget = { x: 0, z: -18.0 };
  const next = stepToward(start, farTarget, MAX_STEP_PER_FRAME, [], STREET_BOUNDS);
  const moved = Math.hypot(next.x - start.x, next.z - start.z);

  assert.ok(moved <= MAX_STEP_PER_FRAME + 1e-6, `Expected step <= ${MAX_STEP_PER_FRAME}, got ${moved}`);
  assert.ok(moved > 0, 'Expected player to make forward progress');
});

test('stepToward_blocksAndPreventsTunnelingThroughThinWall', () => {
  const thinWall: AabbCollider[] = [
    { minX: -4.0, maxX: 4.0, minZ: -2.3, maxZ: -2.1, label: 'thin_barrier' },
  ];
  const start = { x: 0, z: -1.2 };
  const targetAcrossWall = { x: 0, z: -5.0 };

  // Request a large step that would jump straight over the 0.2m wall without substepping
  const next = stepToward(start, targetAcrossWall, 3.0, thinWall, STREET_BOUNDS, 0.42);
  assert.ok(next.z > -2.1 + 0.41, `Player tunneled through thin wall: z=${next.z}`);
});

test('clampToStreet_keepsPointInsidePlayableBounds', () => {
  const farOutside = clampToStreet({ x: 999, z: -999 }, STREET_BOUNDS);
  assert.equal(farOutside.x, STREET_BOUNDS.maxX);
  assert.equal(farOutside.z, STREET_BOUNDS.minZ);

  const farNegOutside = clampToStreet({ x: -120, z: 120 }, STREET_BOUNDS);
  assert.equal(farNegOutside.x, STREET_BOUNDS.minX);
  assert.equal(farNegOutside.z, STREET_BOUNDS.maxZ);

  const inside = clampToStreet({ x: 1.5, z: -4.2 }, STREET_BOUNDS);
  assert.deepEqual(inside, { x: 1.5, z: -4.2 });
});

test('advanceRouteProgress_requiresProximity', () => {
  assert.ok(
    NODE_INTERACT_RADIUS < LANTERN_REVEAL_RADIUS_NORMAL,
    'Interaction radius must be strictly narrower than lantern reveal radius',
  );

  const nodes = makeRouteNodes();

  // Outside interaction radius (visible in lantern light, NOT close enough to interact)
  const visibleOnly = advanceRouteProgress({ x: -0.35, z: 7.6 + NODE_INTERACT_RADIUS + 0.5 }, nodes);
  assert.equal(visibleOnly.newlyDiscovered, null);
  assert.equal(visibleOnly.nextNodes[0].discovered, false);

  // Standing on node 2 before discovering node 1 must NOT discover node 2 (strict sequence)
  const outOfOrder = advanceRouteProgress({ x: 3.6, z: -2.2 }, nodes);
  assert.equal(outOfOrder.newlyDiscovered, null);
  assert.equal(outOfOrder.nextNodes[1].discovered, false);

  // Within interaction radius of node 1 discovers node 1
  const step1 = advanceRouteProgress({ x: -0.35, z: 7.6 + NODE_INTERACT_RADIUS - 0.1 }, nodes);
  assert.equal(step1.newlyDiscovered?.id, 'node_1_start');
  assert.equal(step1.nextNodes[0].discovered, true);
  assert.equal(step1.nextNodes[1].discovered, false);
});

test('canActivateGenerator_needsFullRouteAndProximity', () => {
  const genPos = { x: -1.55, z: -14.2 };

  // Standing right next to generator with 0 nodes discovered -> FALSE
  assert.equal(canActivateGenerator(genPos, genPos, makeRouteNodes([false, false, false]), false), false);

  // Standing right next to generator with only 2 of 3 nodes discovered -> FALSE
  assert.equal(canActivateGenerator(genPos, genPos, makeRouteNodes([true, true, false]), false), false);

  // All nodes discovered, but player too far from generator -> FALSE
  assert.equal(
    canActivateGenerator({ x: genPos.x, z: genPos.z + GENERATOR_INTERACT_DIST + 0.5 }, genPos, makeRouteNodes([true, true, true]), false),
    false,
  );

  // All nodes discovered and within proximity -> TRUE
  assert.equal(
    canActivateGenerator({ x: genPos.x, z: genPos.z + GENERATOR_INTERACT_DIST - 0.2 }, genPos, makeRouteNodes([true, true, true]), false),
    true,
  );

  // Already started -> FALSE (prevents duplicate activation)
  assert.equal(canActivateGenerator(genPos, genPos, makeRouteNodes([true, true, true]), true), false);
});

// Replaces legacy drainLight_reachesZeroAndStops contract after Aşama 1 removed lantern energy/battery mechanics.
test('lantern_neverConsumesEnergyOrAutoTurnsOff', () => {
  // Forbidden energy/battery/drain/recharge symbols must remain absent from simulation
  assert.equal('MAX_LIGHT_ENERGY' in simulation, false);
  assert.equal('LIGHT_DRAIN_NORMAL_PER_SEC' in simulation, false);
  assert.equal('LIGHT_DRAIN_FOCUSED_PER_SEC' in simulation, false);
  assert.equal('LIGHT_RECHARGE_OFF_PER_SEC' in simulation, false);
  assert.equal('drainLight' in simulation, false);
  assert.equal('rechargeLight' in simulation, false);

  // Extended sustained use (both normal and focused) never shuts the lantern off
  let normalState = { on: true, focused: false };
  let focusedState = { on: true, focused: true };
  for (let i = 0; i < 6000; i += 1) {
    normalState = stepLanternBasicState(normalState, 0.05);
    focusedState = stepLanternBasicState(focusedState, 0.05);
  }
  assert.deepEqual(normalState, { on: true, focused: false });
  assert.deepEqual(focusedState, { on: true, focused: true });

  // Extreme or malformed delta values never force the lantern off
  assert.deepEqual(stepLanternBasicState({ on: true, focused: true }, 9999), { on: true, focused: true });
  assert.deepEqual(stepLanternBasicState({ on: true, focused: true }, Number.NaN), { on: true, focused: true });
  assert.deepEqual(stepLanternBasicState({ on: true, focused: true }, -10), { on: true, focused: true });
});

test('lantern_togglesAndFocusesWithoutEnergyGateOrCooldown', () => {
  let state = { on: true, focused: true };

  // Turning off clears focus cleanly
  state = toggleLanternBasicState(state, false);
  assert.deepEqual(state, { on: false, focused: false });

  // Focusing while off stays inactive
  state = setLanternBasicFocus(state, true);
  assert.deepEqual(state, { on: false, focused: false });

  // Re-opening works immediately with zero wait/recharge requirement
  state = toggleLanternBasicState(state, true);
  assert.deepEqual(state, { on: true, focused: false });

  // Focusing while on activates immediately
  state = setLanternBasicFocus(state, true);
  assert.deepEqual(state, { on: true, focused: true });

  // Stepping while off stays off (no auto-recharge / side effects)
  assert.deepEqual(stepLanternBasicState({ on: false, focused: true }, 0.05), { on: false, focused: false });
});

test('movementStepForFrame_scalesWithDelta', () => {
  const stepSmall = movementStepForFrame({ x: 0, y: 1 }, MOVE_SPEED, 0.016, 10);
  const stepDouble = movementStepForFrame({ x: 0, y: 1 }, MOVE_SPEED, 0.032, 10);
  assert.ok(Math.abs(stepDouble.dz - stepSmall.dz * 2) < 1e-6);
  assert.equal(stepSmall.dx, 0);
  assert.ok(stepSmall.dz < 0, 'Positive Y touch input moves forward (-Z)');

  // Huge delta (backgrounded tab / lag spike) clamps to MAX_FRAME_DELTA_SEC
  const stepHugeDelta = movementStepForFrame({ x: 0, y: 1 }, MOVE_SPEED, 5.0, 10);
  const stepClamped = movementStepForFrame({ x: 0, y: 1 }, MOVE_SPEED, MAX_FRAME_DELTA_SEC, 10);
  assert.deepEqual(stepHugeDelta, stepClamped);

  // Tiny stick noise inside deadzone produces zero movement
  assert.deepEqual(movementStepForFrame({ x: 0.02, y: 0.01 }, MOVE_SPEED, 0.016), { dx: 0, dz: 0 });
});

test('isRunReadyToExtract_requiresLampLit', () => {
  const allFound = makeRouteNodes([true, true, true]);
  const missingOne = makeRouteNodes([true, true, false]);

  assert.equal(isRunReadyToExtract(allFound, true, false), false, 'Starting generator alone must NOT trigger EXTRACTED');
  assert.equal(isRunReadyToExtract(missingOne, true, true), false);
  assert.equal(isRunReadyToExtract(allFound, true, true), true);
});
