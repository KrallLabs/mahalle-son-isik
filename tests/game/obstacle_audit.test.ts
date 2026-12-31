import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getActiveCollidersForMelahatFloor,
  isPlayerInMelahatDoorThreshold,
  MELAHAT_DIVAN_STAND_LOCAL,
  MELAHAT_DOOR_COLLIDER,
  MELAHAT_FIGURE_LOCAL,
  MELAHAT_HOUSE_CENTER,
  MELAHAT_TALK_RADIUS,
  MELAHAT_UPPER_COLLIDERS,
} from '../../src/game/melahatHouse';
import { OPENING_LANTERN_POS, OPENING_WAKE_POS } from '../../src/game/openingChapter';
import {
  GENERATOR_INTERACT_DIST,
  NODE_INTERACT_RADIUS,
  PLAYER_RADIUS,
  pointCollides,
  stepInWorld,
  stepToward,
} from '../../src/game/simulation';
import type { AabbCollider, StreetBounds } from '../../src/game/types';
import {
  ENTERABLE_HOUSE_SPECS,
  GENERATOR_POS,
  isInsideWalkableZones,
  LIGHTHOUSE_CENTER,
  PIER_DECK_BOLLARD_POSITIONS,
  PLAYER_SPAWN,
  ROUTE_NODE_DEFS,
  WALKABLE_ZONES,
  WORLD_COLLIDERS,
  WORLD_OBSTACLES,
} from '../../src/game/worldLayout';

const WIDE_BOUNDS: StreetBounds = { minX: -50, maxX: 60, minZ: -45, maxZ: 45 };

test('obstacle_audit: every obstacle kind in WORLD_OBSTACLES blocks fast movement without tunneling', () => {
  const byKind = new Map<string, (typeof WORLD_OBSTACLES)[number]>();
  for (const obs of WORLD_OBSTACLES) {
    if (!byKind.has(obs.kind)) {
      byKind.set(obs.kind, obs);
    }
  }
  assert.ok(byKind.size >= 15, `expected rich set of obstacle kinds, got ${byKind.size}`);

  for (const [kind, obs] of byKind.entries()) {
    const c = obs.collider;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;
    const halfW = (c.maxX - c.minX) * 0.5;
    const startX = c.minX - PLAYER_RADIUS - 0.65;
    const targetX = c.maxX + PLAYER_RADIUS + 1.2;

    const res = stepToward(
      { x: startX, z: cz },
      { x: targetX, z: cz },
      3.5,
      [c],
      WIDE_BOUNDS,
      PLAYER_RADIUS,
    );

    assert.ok(
      res.x <= c.minX - PLAYER_RADIUS + 1e-4,
      `kind=${kind} id=${obs.id}: player tunneled past minX=${c.minX} to x=${res.x.toFixed(3)}`,
    );
    assert.ok(
      !pointCollides(res.x, res.z, [c], PLAYER_RADIUS),
      `kind=${kind} id=${obs.id}: ended overlapping collider`,
    );
    // Sanity: collider has finite positive dimensions aligned with x/z/width/depth
    assert.ok(halfW > 0 && c.maxZ > c.minZ, `kind=${kind} id=${obs.id}: degenerate box`);
    assert.ok(Math.abs(cx - obs.x) < 0.02, `kind=${kind} id=${obs.id}: x center mismatch`);
    assert.ok(Math.abs(cz - obs.z) < 0.02, `kind=${kind} id=${obs.id}: z center mismatch`);
  }
});

test('obstacle_audit: diagonal approach slides cleanly along utility pole and house wall', () => {
  const pole = WORLD_OBSTACLES.find((o) => o.id === 'utility_pole_mid');
  assert.ok(pole);
  const start = { x: pole.collider.minX - PLAYER_RADIUS - 0.25, z: pole.z };
  const target = { x: pole.collider.maxX + 1.2, z: pole.z + 1.8 };
  const next = stepToward(start, target, 1.5, [pole.collider], WIDE_BOUNDS, PLAYER_RADIUS);
  assert.ok(!pointCollides(next.x, next.z, [pole.collider], PLAYER_RADIUS), 'should not overlap pole');
  assert.ok(next.z > start.z + 0.5, 'should slide smoothly along +Z past pole');
  // When z has not cleared the pole's south face yet, x must stay west of the pole face
  if (next.z < pole.collider.maxZ + PLAYER_RADIUS) {
    assert.ok(next.x <= pole.collider.minX - PLAYER_RADIUS + 1e-4, 'should not penetrate pole X');
  }

  const wall = WORLD_OBSTACLES.find((o) => o.id === 'locked_house_wall_n');
  assert.ok(wall);
  const wStart = { x: wall.x, z: wall.collider.minZ - PLAYER_RADIUS - 0.15 };
  const wTarget = { x: wall.x + 2.0, z: wall.collider.maxZ + 2.0 };
  const wNext = stepToward(wStart, wTarget, 1.6, [wall.collider], WIDE_BOUNDS, PLAYER_RADIUS);
  assert.ok(wNext.z <= wall.collider.minZ - PLAYER_RADIUS + 1e-4, 'should not penetrate wall Z');
  assert.ok(wNext.x > wStart.x + 0.5, 'should slide smoothly along +X past wall');
});

test('obstacle_audit: all 4 pier deck bollards have tight colliders and wide clear gaps', () => {
  for (let i = 0; i < PIER_DECK_BOLLARD_POSITIONS.length; i += 1) {
    const pos = PIER_DECK_BOLLARD_POSITIONS[i];
    const obs = WORLD_OBSTACLES.find((o) => o.id === `pier_deck_bollard_${i}`);
    assert.ok(obs, `missing collider for pier_deck_bollard_${i}`);
    assert.equal(obs.kind, 'pier_bollard');
    assert.ok(Math.abs(obs.x - pos.x) < 1e-6);
    assert.ok(Math.abs(obs.z - pos.z) < 1e-6);
    assert.ok(obs.width <= 0.5 && obs.depth <= 0.5);
  }
  const neckGap =
    (PIER_DECK_BOLLARD_POSITIONS[1].z - 0.24) - (PIER_DECK_BOLLARD_POSITIONS[0].z + 0.24);
  const endGap =
    (PIER_DECK_BOLLARD_POSITIONS[3].z - 0.24) - (PIER_DECK_BOLLARD_POSITIONS[2].z + 0.24);
  assert.ok(neckGap > 2.4, `neck bollard gap too narrow: ${neckGap}`);
  assert.ok(endGap > 5.0, `end bollard gap too narrow: ${endGap}`);
});

test('obstacle_audit: Melahat front door is passable when open, impassable when closed, and guards threshold', () => {
  const doorZ = MELAHAT_HOUSE_CENTER.z;
  const outsideX = MELAHAT_DOOR_COLLIDER.maxX + PLAYER_RADIUS + 0.5;
  const insideX = MELAHAT_DOOR_COLLIDER.minX - PLAYER_RADIUS - 0.5;

  // Open door: walkable both directions
  const openColliders = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, false, false);
  const entered = stepInWorld(
    { x: outsideX, z: doorZ },
    { x: insideX, z: doorZ },
    3.0,
    openColliders as AabbCollider[],
    WALKABLE_ZONES,
    PLAYER_RADIUS,
  );
  assert.ok(entered.x < MELAHAT_DOOR_COLLIDER.minX - PLAYER_RADIUS + 0.05, 'should enter through open door');

  const exited = stepInWorld(
    { x: insideX, z: doorZ },
    { x: outsideX, z: doorZ },
    3.0,
    openColliders as AabbCollider[],
    WALKABLE_ZONES,
    PLAYER_RADIUS,
  );
  assert.ok(exited.x > MELAHAT_DOOR_COLLIDER.maxX + PLAYER_RADIUS - 0.05, 'should exit through open door');

  // Closed door: blocked both directions even with large step
  const closedColliders = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, false, true);
  assert.ok(closedColliders.includes(MELAHAT_DOOR_COLLIDER));
  const blockedIn = stepInWorld(
    { x: outsideX, z: doorZ },
    { x: insideX, z: doorZ },
    3.0,
    closedColliders as AabbCollider[],
    WALKABLE_ZONES,
    PLAYER_RADIUS,
  );
  assert.ok(blockedIn.x >= MELAHAT_DOOR_COLLIDER.maxX + PLAYER_RADIUS - 1e-4, 'closed door must block entry');

  const blockedOut = stepInWorld(
    { x: insideX, z: doorZ },
    { x: outsideX, z: doorZ },
    3.0,
    closedColliders as AabbCollider[],
    WALKABLE_ZONES,
    PLAYER_RADIUS,
  );
  assert.ok(blockedOut.x <= MELAHAT_DOOR_COLLIDER.minX - PLAYER_RADIUS + 1e-4, 'closed door must block exit');

  // Threshold occupancy check
  assert.equal(isPlayerInMelahatDoorThreshold((MELAHAT_DOOR_COLLIDER.minX + MELAHAT_DOOR_COLLIDER.maxX) * 0.5, doorZ), true);
  assert.equal(isPlayerInMelahatDoorThreshold(MELAHAT_DOOR_COLLIDER.minX - 0.35, doorZ), true);
  assert.equal(isPlayerInMelahatDoorThreshold(outsideX + 0.6, doorZ), false);
  assert.equal(isPlayerInMelahatDoorThreshold(insideX - 0.6, doorZ), false);

  // Upper floor does not add ground-floor door leaf collider
  const upperColliders = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 1, false, true);
  assert.ok(!upperColliders.includes(MELAHAT_DOOR_COLLIDER));
});

test('obstacle_audit: floor separation, stair rail, upper balustrade, and pier edge guards hold', () => {
  const floor0 = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, false, false);
  assert.ok(floor0.some((c) => c.label === 'house_south_stair_rail_lower'));
  assert.ok(floor0.some((c) => c.label === 'house_south_divan'));
  assert.ok(!floor0.some((c) => c.label === 'house_south_upper_balustrade'));

  // Ground floor: cannot step onto stairs sideways across rail
  const rail = WORLD_OBSTACLES.find((o) => o.id === 'house_south_stair_rail_lower')!;
  const sideAttempt = stepToward(
    { x: rail.x, z: rail.collider.minZ - PLAYER_RADIUS - 0.2 },
    { x: rail.x, z: rail.collider.maxZ + 1.0 },
    2.0,
    floor0 as AabbCollider[],
    WIDE_BOUNDS,
    PLAYER_RADIUS,
  );
  assert.ok(sideAttempt.z <= rail.collider.minZ - PLAYER_RADIUS + 1e-4);

  // Floor 1: ground furniture swapped out, upper furniture + balustrade active
  const floor1 = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 1, false, false);
  assert.ok(!floor1.some((c) => c.label === 'house_south_divan'));
  assert.ok(!floor1.some((c) => c.label === 'house_south_stair_rail_lower'));
  assert.ok(floor1.some((c) => c.label === 'house_south_upper_balustrade'));
  const balustrade = MELAHAT_UPPER_COLLIDERS.find((c) => c.label === 'house_south_upper_balustrade')!;
  const fallAttempt = stepToward(
    { x: (balustrade.minX + balustrade.maxX) * 0.5, z: balustrade.minZ - PLAYER_RADIUS - 0.25 },
    { x: (balustrade.minX + balustrade.maxX) * 0.5, z: balustrade.maxZ + 1.2 },
    2.0,
    floor1 as AabbCollider[],
    WIDE_BOUNDS,
    PLAYER_RADIUS,
  );
  assert.ok(fallAttempt.z <= balustrade.minZ - PLAYER_RADIUS + 1e-4);

  // Pier edge drop protection: north, south, and east edges cannot fall into sea
  const pierNorth = stepInWorld({ x: 14, z: -7.2 }, { x: 14, z: -15 }, 6.0, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  assert.ok(pierNorth.z >= -9.5 - 1e-6);
  const pierSouth = stepInWorld({ x: 14, z: -7.2 }, { x: 14, z: 0 }, 6.0, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  assert.ok(pierSouth.z <= -4.9 + 1e-6);
  const pierEndEast = stepInWorld({ x: 28, z: -10.5 }, { x: 35, z: -10.5 }, 8.0, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  assert.ok(pierEndEast.x <= 32.0 + 1e-6);
});

test('obstacle_audit: spawn points are unobstructed and all objectives/doors/interiors are reachable from spawn', () => {
  // Spawn / wake / lantern points must never sit inside a collider
  for (const [name, pt] of [
    ['PLAYER_SPAWN', PLAYER_SPAWN],
    ['OPENING_WAKE_POS', OPENING_WAKE_POS],
    ['OPENING_LANTERN_POS', OPENING_LANTERN_POS],
  ] as const) {
    assert.ok(isInsideWalkableZones(pt.x, pt.z), `${name} outside walkable zones`);
    assert.ok(!pointCollides(pt.x, pt.z, WORLD_COLLIDERS, PLAYER_RADIUS), `${name} collides at spawn`);
  }

  // BFS reachability on a 0.25m grid across the entire world
  const step = 0.25;
  const keyOf = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
  const startKey = keyOf(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  const visited = new Set<string>([startKey]);
  const queue: Array<[number, number]> = [[Math.round(PLAYER_SPAWN.x / step), Math.round(PLAYER_SPAWN.z / step)]];
  const reachablePts: Array<[number, number]> = [];

  while (queue.length > 0) {
    const [gx, gz] = queue.shift()!;
    const wx = gx * step;
    const wz = gz * step;
    reachablePts.push([wx, wz]);

    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = gx + dx;
      const nz = gz + dz;
      const nk = `${nx},${nz}`;
      if (visited.has(nk)) continue;
      const nwx = nx * step;
      const nwz = nz * step;
      if (
        isInsideWalkableZones(nwx, nwz) &&
        !pointCollides(nwx, nwz, WORLD_COLLIDERS, PLAYER_RADIUS)
      ) {
        visited.add(nk);
        queue.push([nx, nz]);
      }
    }
  }

  const canReachWithin = (tx: number, tz: number, maxDist: number): boolean =>
    reachablePts.some(([x, z]) => Math.hypot(x - tx, z - tz) <= maxDist);

  // All 3 cable route nodes
  for (const node of ROUTE_NODE_DEFS) {
    assert.ok(canReachWithin(node.x, node.z, NODE_INTERACT_RADIUS * 0.85), `unreachable node: ${node.id}`);
  }
  // Generator
  assert.ok(canReachWithin(GENERATOR_POS.x, GENERATOR_POS.z, GENERATOR_INTERACT_DIST * 0.85), 'unreachable generator');
  // Opening lantern
  assert.ok(canReachWithin(OPENING_LANTERN_POS.x, OPENING_LANTERN_POS.z, 1.0), 'unreachable opening lantern');
  // All 4 enterable houses interiors
  for (const h of ENTERABLE_HOUSE_SPECS) {
    const insideX = (h.interiorBounds.minX + h.interiorBounds.maxX) * 0.5 + 0.6;
    const insideZ = (h.interiorBounds.minZ + h.interiorBounds.maxZ) * 0.5;
    assert.ok(canReachWithin(insideX, insideZ, 0.8), `unreachable house interior: ${h.id}`);
  }
  // Lighthouse interior
  assert.ok(canReachWithin(LIGHTHOUSE_CENTER.x - 0.8, LIGHTHOUSE_CENTER.z, 0.8), 'unreachable lighthouse interior');
  // Melahat divan, Melahat figure, and stair foot approach
  assert.ok(
    canReachWithin(
      MELAHAT_HOUSE_CENTER.x + MELAHAT_DIVAN_STAND_LOCAL.x,
      MELAHAT_HOUSE_CENTER.z + MELAHAT_DIVAN_STAND_LOCAL.z,
      0.5,
    ),
    'unreachable Melahat divan stand point',
  );
  assert.ok(
    canReachWithin(
      MELAHAT_HOUSE_CENTER.x + MELAHAT_FIGURE_LOCAL.x,
      MELAHAT_HOUSE_CENTER.z + MELAHAT_FIGURE_LOCAL.z,
      MELAHAT_TALK_RADIUS * 0.8,
    ),
    'unreachable Melahat NPC',
  );
  assert.ok(
    canReachWithin(MELAHAT_HOUSE_CENTER.x + 1.9, MELAHAT_HOUSE_CENTER.z + 2.65, 0.45),
    'unreachable Melahat stair foot',
  );
});

test('obstacle_audit: Melahat dining chairs fit inside table collider and porch pot clears entryway', () => {
  const tableCollider = WORLD_OBSTACLES.find((o) => o.id === 'house_south_dining_table')!.collider;
  const tableCenterZ = (tableCollider.minZ + tableCollider.maxZ) * 0.5;
  const localMinZ = tableCollider.minZ - MELAHAT_HOUSE_CENTER.z;
  const localMaxZ = tableCollider.maxZ - MELAHAT_HOUSE_CENTER.z;

  // Chairs tucked under dining table at dTableZ +/- 0.22 (seat depth 0.38 -> +/-0.19, back outer edge +/-0.195)
  const localTableZ = tableCenterZ - MELAHAT_HOUSE_CENTER.z;
  const southChairOuterZ = localTableZ + 0.22 + 0.195;
  const northChairOuterZ = localTableZ - 0.22 - 0.195;
  assert.ok(
    southChairOuterZ <= localMaxZ + 1e-6,
    `south chair protrudes outside table collider: ${southChairOuterZ} > ${localMaxZ}`,
  );
  assert.ok(
    northChairOuterZ >= localMinZ - 1e-6,
    `north chair protrudes outside table collider: ${northChairOuterZ} < ${localMinZ}`,
  );

  // Porch terracotta pot sits at local z=1.62, outside the house_south entryway (world z: 10.6..13.4 -> local -1.4..+1.4)
  const potWorldZ = MELAHAT_HOUSE_CENTER.z + 1.62;
  const entryway = WALKABLE_ZONES.find(
    (z) => z.id === 'house_south' && z.minX >= -10.6 && z.maxX <= -5.5,
  )!;
  assert.ok(
    potWorldZ - 0.16 > entryway.maxZ,
    `porch pot overlaps entryway zone: potMinZ=${potWorldZ - 0.16}, entryMaxZ=${entryway.maxZ}`,
  );
});

test('obstacle_audit: all coastal trees stay strictly outside walkable zones with PLAYER_RADIUS clearance', () => {
  // Import dynamically to keep top-level test imports concise
  return import('../../src/game/worldLayout.ts').then(({ COASTAL_TREE_SPECS }) => {
    assert.equal(COASTAL_TREE_SPECS.length, 12);
    for (const [tx, tz] of COASTAL_TREE_SPECS) {
      assert.ok(
        !isInsideWalkableZones(tx, tz, WALKABLE_ZONES),
        `tree (${tx}, ${tz}) center lies inside walkable zone`,
      );
      for (const zone of WALKABLE_ZONES) {
        const clampedX = Math.max(zone.minX, Math.min(tx, zone.maxX));
        const clampedZ = Math.max(zone.minZ, Math.min(tz, zone.maxZ));
        const dist = Math.hypot(tx - clampedX, tz - clampedZ);
        assert.ok(
          dist >= PLAYER_RADIUS,
          `tree (${tx}, ${tz}) is too close to zone ${zone.id}: dist=${dist.toFixed(3)} < ${PLAYER_RADIUS}`,
        );
      }
    }
  });
});

test('obstacle_audit: zero-alloc wall cutaway and camera obstruction work across all 4 houses and lighthouse', async () => {
  const { getBuildingWallCutawayVisibility, resolveCameraObstruction, CAMERA_BLOCKER_COLLIDERS } =
    await import('../../src/game/worldLayout.ts');
  const buildings = [
    ...ENTERABLE_HOUSE_SPECS.map((h) => ({ id: h.id, bounds: h.interiorBounds })),
    {
      id: 'lighthouse',
      bounds: {
        minX: LIGHTHOUSE_CENTER.x - 2.65 + 0.36,
        maxX: LIGHTHOUSE_CENTER.x + 2.65 - 0.36,
        minZ: LIGHTHOUSE_CENTER.z - 2.65 + 0.36,
        maxZ: LIGHTHOUSE_CENTER.z + 2.65 - 0.36,
      },
    },
  ];

  for (const b of buildings) {
    const cx = (b.bounds.minX + b.bounds.maxX) * 0.5;
    const cz = (b.bounds.minZ + b.bounds.maxZ) * 0.5;
    const player = { x: cx, z: cz };
    const state = { north: true, south: true, east: true, west: true };

    // Diagonal SE corner hides BOTH south & east walls using same mutated object reference
    const sameRef = getBuildingWallCutawayVisibility(true, player, { x: cx + 6, z: cz + 6 }, b.bounds, state, state);
    assert.equal(sameRef, state);
    assert.deepEqual(state, { north: true, south: false, east: false, west: true });

    // Exiting restores all 4 walls
    getBuildingWallCutawayVisibility(false, player, { x: cx + 6, z: cz + 6 }, b.bounds, state, state);
    assert.deepEqual(state, { north: true, south: true, east: true, west: true });

    // Exterior camera behind building pulls closer instead of passing straight through walls
    const blocked = resolveCameraObstruction(
      { x: b.bounds.maxX + 1.5, z: cz },
      { x: b.bounds.minX - 6.0, y: 4.5, z: cz },
      CAMERA_BLOCKER_COLLIDERS,
    );
    assert.ok(blocked.x > b.bounds.minX - 6.0, `${b.id}: camera should pull forward when obstructed`);
  }
});

test('obstacle_audit: Melahat door button is reachable from both sides and resume dt clamps safely', async () => {
  const { isNearMelahatDoor } = await import('../../src/game/melahatHouse.ts');
  const { MAX_FRAME_DELTA_SEC, MOVE_SPEED, movementStepForFrame } = await import(
    '../../src/game/simulation.ts'
  );

  const doorZ = MELAHAT_HOUSE_CENTER.z;
  // Reachable outside (east porch) and inside (west interior) on floor 0; hidden on floor 1
  assert.equal(isNearMelahatDoor(MELAHAT_DOOR_COLLIDER.maxX + 1.2, doorZ, 0), true);
  assert.equal(isNearMelahatDoor(MELAHAT_DOOR_COLLIDER.minX - 1.2, doorZ, 0), true);
  assert.equal(isNearMelahatDoor(MELAHAT_DOOR_COLLIDER.minX - 1.2, doorZ, 1), false);

  // Huge delta after app backgrounding clamps strictly to MAX_FRAME_DELTA_SEC
  const clampedStep = movementStepForFrame({ x: 1, y: 0 }, MOVE_SPEED, 60.0);
  const maxAllowed = MOVE_SPEED * MAX_FRAME_DELTA_SEC;
  assert.ok(
    Math.hypot(clampedStep.dx, clampedStep.dz) <= maxAllowed + 1e-6,
    `post-resume step exceeded MAX_FRAME_DELTA_SEC cap: ${Math.hypot(clampedStep.dx, clampedStep.dz)} > ${maxAllowed}`,
  );
  // Attempting to move through closed door with a huge clamped delta still never tunnels
  const closed = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, false, true);
  const start = { x: MELAHAT_DOOR_COLLIDER.maxX + PLAYER_RADIUS + 0.08, z: doorZ };
  const after = stepInWorld(
    start,
    { x: start.x - clampedStep.dx, z: doorZ },
    maxAllowed,
    closed as AabbCollider[],
    WALKABLE_ZONES,
    PLAYER_RADIUS,
  );
  assert.ok(after.x >= MELAHAT_DOOR_COLLIDER.maxX + PLAYER_RADIUS - 1e-4);
});
