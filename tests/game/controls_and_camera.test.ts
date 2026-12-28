import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCameraOrbitDelta,
  clampCameraSensitivity,
  computeOrbitCameraPosition,
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_CAMERA_PITCH,
  MAX_CAMERA_PITCH,
  MAX_CAMERA_SENSITIVITY,
  MIN_CAMERA_PITCH,
  MIN_CAMERA_SENSITIVITY,
  MOVE_SPEED,
  movementStepForFrame,
  movementStepRelativeToCamera,
} from '../../src/game/simulation.ts';

test('movementStepRelativeToCamera_followsCameraYawAndStopsWhenReleased', () => {
  // At yaw=0 matches world-axis movement
  const base = movementStepForFrame({ x: 0, y: 1 }, MOVE_SPEED, 0.016, 10);
  const rel0 = movementStepRelativeToCamera({ x: 0, y: 1 }, 0, MOVE_SPEED, 0.016, 10);
  assert.ok(Math.abs(rel0.dx - base.dx) < 1e-6);
  assert.ok(Math.abs(rel0.dz - base.dz) < 1e-6);

  // Camera yaw=+PI/2 (camera is east of player looking west -X)
  // Forward joystick (+y) walks west (-X), right joystick (+x) walks north (-Z)
  const forwardWest = movementStepRelativeToCamera({ x: 0, y: 1 }, Math.PI / 2, MOVE_SPEED, 0.016, 10);
  assert.ok(forwardWest.dx < 0 && Math.abs(forwardWest.dz) < 1e-6, `Expected -X forward, got ${JSON.stringify(forwardWest)}`);

  const rightNorth = movementStepRelativeToCamera({ x: 1, y: 0 }, Math.PI / 2, MOVE_SPEED, 0.016, 10);
  assert.ok(rightNorth.dz < 0 && Math.abs(rightNorth.dx) < 1e-6, `Expected -Z right, got ${JSON.stringify(rightNorth)}`);

  // Camera yaw=PI (camera north looking south +Z): forward moves south (+Z)
  const forwardSouth = movementStepRelativeToCamera({ x: 0, y: 1 }, Math.PI, MOVE_SPEED, 0.016, 10);
  assert.ok(forwardSouth.dz > 0 && Math.abs(forwardSouth.dx) < 1e-6, `Expected +Z forward, got ${JSON.stringify(forwardSouth)}`);

  // Released joystick produces strictly zero movement regardless of camera rotation
  const stopped = movementStepRelativeToCamera({ x: 0, y: 0 }, 1.23, MOVE_SPEED, 0.016, 10);
  assert.deepEqual(stopped, { dx: 0, dz: 0 });
});

test('applyCameraOrbitDelta_rotatesLeftRight360AndClampsPitch', () => {
  const start = { yaw: 0, pitch: DEFAULT_CAMERA_PITCH };

  // Dragging right (deltaX > 0) turns view right (negative yaw around player)
  const turnedRight = applyCameraOrbitDelta(start, 100, 0, 1.0);
  assert.ok(turnedRight.yaw < 0, `Expected negative yaw on right drag, got ${turnedRight.yaw}`);

  // Dragging left (deltaX < 0) turns view left (positive yaw)
  const turnedLeft = applyCameraOrbitDelta(start, -100, 0, 1.0);
  assert.ok(turnedLeft.yaw > 0, `Expected positive yaw on left drag, got ${turnedLeft.yaw}`);

  // Full 360+ wrap stays bounded within [-PI, PI]
  const wrapped = applyCameraOrbitDelta(start, 2500, 0, 1.0);
  assert.ok(wrapped.yaw >= -Math.PI && wrapped.yaw <= Math.PI, `Yaw out of wrap bounds: ${wrapped.yaw}`);

  // Vertical pitch reacts to drag and clamps strictly inside [MIN, MAX]
  const lookingDown = applyCameraOrbitDelta(start, 0, 1000, 1.0);
  assert.equal(lookingDown.pitch, MAX_CAMERA_PITCH);

  const lookingUp = applyCameraOrbitDelta(start, 0, -1000, 1.0);
  assert.equal(lookingUp.pitch, MIN_CAMERA_PITCH);
});

test('computeOrbitCameraPosition_staysAboveGroundBehindPlayer', () => {
  const player = { x: 2.0, z: -4.0 };
  const pos = computeOrbitCameraPosition(
    player,
    { yaw: 0, pitch: DEFAULT_CAMERA_PITCH },
    DEFAULT_CAMERA_DISTANCE,
    1.45,
  );
  assert.ok(pos.z > player.z, 'At yaw=0 camera must sit behind player (+Z)');
  assert.ok(Math.abs(pos.x - player.x) < 1e-6);
  assert.ok(pos.y >= 1.05, `Camera dipped too low: y=${pos.y}`);

  // Low pitch still stays above ground
  const lowPos = computeOrbitCameraPosition(player, { yaw: 0.7, pitch: MIN_CAMERA_PITCH }, DEFAULT_CAMERA_DISTANCE, 1.45);
  assert.ok(lowPos.y >= 1.05);
});

test('clampCameraSensitivity_scalesAndBoundsInput', () => {
  assert.equal(clampCameraSensitivity(0.01), MIN_CAMERA_SENSITIVITY);
  assert.equal(clampCameraSensitivity(99), MAX_CAMERA_SENSITIVITY);

  const slow = applyCameraOrbitDelta({ yaw: 0, pitch: DEFAULT_CAMERA_PITCH }, 80, 0, 0.5);
  const fast = applyCameraOrbitDelta({ yaw: 0, pitch: DEFAULT_CAMERA_PITCH }, 80, 0, 1.5);
  assert.ok(Math.abs(fast.yaw) > Math.abs(slow.yaw) * 2.5);
});
