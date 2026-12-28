import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAYER_RADIUS,
  pointCollides,
  stepInWorld,
} from '../../src/game/simulation.ts';
import {
  CAMERA_BLOCKER_COLLIDERS,
  GENERATOR_POS,
  getZoneAt,
  isInsideWalkableZones,
  LOCKED_HOUSE_CENTER,
  PLAYER_SPAWN,
  resolveCameraObstruction,
  ROUTE_NODE_DEFS,
  WALKABLE_ZONES,
  WORLD_COLLIDERS,
  WORLD_OBSTACLES,
} from '../../src/game/worldLayout.ts';

function canReach(start: { x: number; z: number }, goal: { x: number; z: number }, cellSize = 0.5): boolean {
  const toKey = (ix: number, iz: number) => `${ix},${iz}`;
  const startIx = Math.round(start.x / cellSize);
  const startIz = Math.round(start.z / cellSize);
  const goalIx = Math.round(goal.x / cellSize);
  const goalIz = Math.round(goal.z / cellSize);

  const visited = new Set<string>([toKey(startIx, startIz)]);
  const queue: Array<[number, number]> = [[startIx, startIz]];

  while (queue.length > 0) {
    const [ix, iz] = queue.shift()!;
    if (Math.abs(ix - goalIx) <= 1 && Math.abs(iz - goalIz) <= 1) {
      return true;
    }

    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nix = ix + dx;
      const niz = iz + dz;
      const key = toKey(nix, niz);
      if (visited.has(key)) continue;

      const x = nix * cellSize;
      const z = niz * cellSize;
      if (!isInsideWalkableZones(x, z, WALKABLE_ZONES)) continue;
      if (pointCollides(x, z, WORLD_COLLIDERS, PLAYER_RADIUS)) continue;

      visited.add(key);
      queue.push([nix, niz]);
    }
  }
  return false;
}

test('worldLayout_connectsStreetToHousePerimeterAllFourSides', () => {
  // Street spawn can reach front (east), north, west (rear), and south sides of the locked house
  assert.ok(canReach(PLAYER_SPAWN, { x: -7.5, z: -5.0 }), 'Cannot reach locked house front courtyard');
  assert.ok(canReach(PLAYER_SPAWN, { x: LOCKED_HOUSE_CENTER.x, z: -10.5 }), 'Cannot reach north side of house');
  assert.ok(canReach(PLAYER_SPAWN, { x: -16.0, z: -5.0 }), 'Cannot reach rear (west) side of house');
  assert.ok(canReach(PLAYER_SPAWN, { x: LOCKED_HOUSE_CENTER.x, z: 0.5 }), 'Cannot reach south side of house');
});

test('worldLayout_connectsStreetToPierTipAndGenerator', () => {
  assert.ok(canReach(PLAYER_SPAWN, { x: GENERATOR_POS.x + 1.5, z: GENERATOR_POS.z }), 'Generator approach is blocked');
  assert.ok(canReach(PLAYER_SPAWN, { x: 8.5, z: -7.2 }), 'Pier entrance is blocked');
  assert.ok(canReach(PLAYER_SPAWN, { x: 20.5, z: -7.2 }), 'Pier end is not reachable');
});

test('stepInWorld_blocksEnteringSeaBeyondCurbAndPier', () => {
  // Try walking straight into the sea south of the pier
  let pos = { x: 4.5, z: 2.0 };
  for (let i = 0; i < 40; i += 1) {
    pos = stepInWorld(pos, { x: 12.0, z: 2.0 }, 0.35, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(pos.x <= 5.2, `Player stepped off coastal curb into sea: x=${pos.x}`);

  // Try walking off the north railing edge of the pier into the sea
  let pierPos = { x: 14.0, z: -7.2 };
  for (let i = 0; i < 40; i += 1) {
    pierPos = stepInWorld(pierPos, { x: 14.0, z: -15.0 }, 0.35, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(pierPos.z >= -9.5, `Player walked off pier north edge into sea: z=${pierPos.z}`);
});

test('stepInWorld_preventsPassingThroughSolidObstacles', () => {
  const lockedHouse = WORLD_OBSTACLES.find((o) => o.id === 'locked_house')!;
  let pos = { x: -7.0, z: -5.0 };
  for (let i = 0; i < 50; i += 1) {
    pos = stepInWorld(pos, { x: -12.0, z: -5.0 }, 0.35, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(
    pos.x >= lockedHouse.collider.maxX + PLAYER_RADIUS - 0.02,
    `Player penetrated locked house wall: x=${pos.x}`,
  );

  // Fallen planks on street block straight line through center without tunneling
  const planks = WORLD_OBSTACLES.find((o) => o.id === 'fallen_planks_street')!;
  const blocked = stepInWorld(
    { x: -2.4, z: -1.0 },
    { x: -2.4, z: -5.0 },
    3.0,
    WORLD_COLLIDERS,
    WALKABLE_ZONES,
    PLAYER_RADIUS,
  );
  assert.ok(
    blocked.z >= planks.collider.maxZ + PLAYER_RADIUS - 0.02,
    `Player tunneled through fallen planks: z=${blocked.z}`,
  );
});

test('getZoneAt_identifiesAllThreeZones', () => {
  assert.equal(getZoneAt(0.0, 10.0, WALKABLE_ZONES).id, 'street');
  assert.equal(getZoneAt(-12.0, -10.5, WALKABLE_ZONES).id, 'house');
  assert.equal(getZoneAt(15.0, -7.2, WALKABLE_ZONES).id, 'pier');
});

test('resolveCameraObstruction_pullsCameraForwardWhenHouseBlocksView', () => {
  // Player directly north of locked house, camera placed south so the locked house sits between them
  const playerBehindHouse = { x: -12.0, z: -10.2 };
  const desiredCam = { x: -12.0, y: 4.5, z: -1.0 };
  const adjusted = resolveCameraObstruction(playerBehindHouse, desiredCam, CAMERA_BLOCKER_COLLIDERS);

  assert.ok(adjusted.z < desiredCam.z, `Camera should pull closer around house blocker: z=${adjusted.z}`);
  assert.ok(adjusted.y > desiredCam.y, `Camera should elevate when obstructed: y=${adjusted.y}`);
});

test('worldLayout_distributesThreeCableNodesAcrossDistinctZonesAndAllAreReachable', () => {
  assert.equal(ROUTE_NODE_DEFS.length, 3);
  assert.equal(getZoneAt(ROUTE_NODE_DEFS[0].x, ROUTE_NODE_DEFS[0].z, WALKABLE_ZONES).id, 'pier');
  assert.equal(getZoneAt(ROUTE_NODE_DEFS[1].x, ROUTE_NODE_DEFS[1].z, WALKABLE_ZONES).id, 'house');
  assert.equal(getZoneAt(ROUTE_NODE_DEFS[2].x, ROUTE_NODE_DEFS[2].z, WALKABLE_ZONES).id, 'street');

  for (const node of ROUTE_NODE_DEFS) {
    assert.ok(
      canReach(PLAYER_SPAWN, { x: node.x, z: node.z }),
      `Node ${node.id} (${node.label}) is unreachable from PLAYER_SPAWN`,
    );
  }

  // Verify relocated sheltered generator does not overlap nearby barrels or courtyard fence
  const gen = WORLD_OBSTACLES.find((o) => o.id === 'generator')!.collider;
  for (const otherId of ['barrels_street_north', 'fence_courtyard_north', 'locked_house']) {
    const other = WORLD_OBSTACLES.find((o) => o.id === otherId)!.collider;
    const overlaps =
      gen.minX < other.maxX &&
      gen.maxX > other.minX &&
      gen.minZ < other.maxZ &&
      gen.maxZ > other.minZ;
    assert.equal(overlaps, false, `Generator overlaps ${otherId}`);
  }
});
