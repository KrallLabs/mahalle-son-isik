import assert from 'node:assert/strict';
import test from 'node:test';
import { PHYSICAL_TRACE_DEFS } from '../../src/game/physicalMemoryTrace.ts';
import { SPATIAL_MEMORY_ANCHORS } from '../../src/game/spatialMemory.ts';
import {
  PLAYER_RADIUS,
  pointCollides,
  stepInWorld,
} from '../../src/game/simulation.ts';
import {
  CAMERA_BLOCKER_COLLIDERS,
  ENTERABLE_HOUSE_SPECS,
  evaluateInteriorHysteresis,
  GENERATOR_POS,
  getEnterableHouseSpec,
  getZoneAt,
  INTERIOR_ENTER_MARGIN,
  INTERIOR_EXIT_MARGIN,
  isInsideWalkableZones,
  LIGHTHOUSE_CENTER,
  LIGHTHOUSE_INTERIOR_BOUNDS,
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
  const lockedHouseWall = WORLD_OBSTACLES.find((o) => o.id === 'locked_house_wall_es')!;
  let pos = { x: -7.0, z: -3.2 };
  for (let i = 0; i < 50; i += 1) {
    pos = stepInWorld(pos, { x: -12.0, z: -3.2 }, 0.35, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(
    pos.x >= lockedHouseWall.collider.maxX + PLAYER_RADIUS - 0.02,
    `Player penetrated solid locked house wall: x=${pos.x}`,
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

  // Verify relocated sheltered generator does not overlap nearby barrels or courtyard fence/house walls
  const gen = WORLD_OBSTACLES.find((o) => o.id === 'generator')!.collider;
  for (const otherId of ['barrels_street_north', 'fence_courtyard_north', 'locked_house_wall_n', 'locked_house_wall_en']) {
    const other = WORLD_OBSTACLES.find((o) => o.id === otherId)!.collider;
    const overlaps =
      gen.minX < other.maxX &&
      gen.maxX > other.minX &&
      gen.minZ < other.maxZ &&
      gen.maxZ > other.minZ;
    assert.equal(overlaps, false, `Generator overlaps ${otherId}`);
  }
});

test('worldLayout_connectsAllExpandedZonesAndHasNoOverlappingObstacles', () => {
  const uniqueZoneIds = new Set(WALKABLE_ZONES.map((z) => z.id));
  for (const expectedId of [
    'street',
    'house',
    'locked_house_interior',
    'house_south',
    'house_north',
    'house_west',
    'pier',
    'pier_end',
    'north_yard',
    'south_plaza',
    'lighthouse',
  ]) {
    assert.ok(uniqueZoneIds.has(expectedId as never), `Missing zone id ${expectedId}`);
  }

  const targets = [
    { label: 'pier_end', x: 28.4, z: -7.2 },
    { label: 'north_yard', x: -12.0, z: -22.5 },
    { label: 'south_plaza', x: -10.2, z: 20.8 },
    { label: 'west_back_garden', x: -21.0, z: -5.0 },
    { label: 'lighthouse_causeway', x: 34.0, z: -7.2 },
    { label: 'lighthouse_interior', x: LIGHTHOUSE_CENTER.x - 0.5, z: LIGHTHOUSE_CENTER.z },
  ];
  for (const t of targets) {
    assert.ok(
      canReach(PLAYER_SPAWN, { x: t.x, z: t.z }),
      `Expanded zone ${t.label} (${t.x}, ${t.z}) is not reachable from PLAYER_SPAWN`,
    );
  }

  for (let i = 0; i < WORLD_OBSTACLES.length; i += 1) {
    for (let j = i + 1; j < WORLD_OBSTACLES.length; j += 1) {
      const a = WORLD_OBSTACLES[i].collider;
      const b = WORLD_OBSTACLES[j].collider;
      const overlaps =
        a.minX < b.maxX &&
        a.maxX > b.minX &&
        a.minZ < b.maxZ &&
        a.maxZ > b.minZ;
      assert.equal(
        overlaps,
        false,
        `Obstacles ${WORLD_OBSTACLES[i].id} and ${WORLD_OBSTACLES[j].id} overlap`,
      );
    }
  }
});

test('worldLayout_allFourHousesAndLighthouseAreEnterableThroughDoorways', () => {
  for (const house of ENTERABLE_HOUSE_SPECS) {
    assert.ok(
      canReach(PLAYER_SPAWN, { x: house.x, z: house.z }),
      `Cannot walk into enterable house ${house.id} at (${house.x}, ${house.z})`,
    );
  }
  assert.ok(
    canReach(PLAYER_SPAWN, { x: LIGHTHOUSE_CENTER.x - 0.6, z: LIGHTHOUSE_CENTER.z }),
    'Cannot walk across causeway into lighthouse watchroom',
  );
  assert.equal(getZoneAt(LIGHTHOUSE_CENTER.x - 0.6, LIGHTHOUSE_CENTER.z, WALKABLE_ZONES).id, 'lighthouse');
});

test('worldLayout_allDistributedPhysicalTracesAreWalkableAndReachable', () => {
  assert.ok(PHYSICAL_TRACE_DEFS.length >= 27);
  const zoneIdsCovered = new Set<string>();
  for (const trace of PHYSICAL_TRACE_DEFS) {
    assert.ok(
      isInsideWalkableZones(trace.x, trace.z, WALKABLE_ZONES),
      `Trace ${trace.id} (${trace.x}, ${trace.z}) lies outside walkable zones`,
    );
    assert.equal(
      pointCollides(trace.x, trace.z, WORLD_COLLIDERS, 0.25),
      false,
      `Trace ${trace.id} (${trace.x}, ${trace.z}) sits inside a solid obstacle collider`,
    );
    assert.ok(
      canReach(PLAYER_SPAWN, { x: trace.x, z: trace.z }),
      `Trace ${trace.id} (${trace.x}, ${trace.z}) is unreachable from PLAYER_SPAWN`,
    );
    zoneIdsCovered.add(getZoneAt(trace.x, trace.z, WALKABLE_ZONES).id);
  }

  for (const requiredZone of [
    'street',
    'house',
    'locked_house_interior',
    'house_south',
    'house_north',
    'house_west',
    'pier',
    'pier_end',
    'north_yard',
    'south_plaza',
    'lighthouse',
  ]) {
    assert.ok(
      zoneIdsCovered.has(requiredZone),
      `Expected at least one physical trace in zone ${requiredZone}`,
    );
  }
});

test('worldLayout_interiorFurnitureStoveMelahatAndLighthousePropsBlockPlayerWithoutBlockingAccess', () => {
  const expectedIds: string[] = [
    ...ENTERABLE_HOUSE_SPECS.filter((h) => h.id !== 'house_south').flatMap((h) => [
      `${h.id}_table`,
      `${h.id}_chest`,
      `${h.id}_shelf`,
    ]),
    'house_south_stove',
    'house_south_melahat',
    'house_south_kitchen_counter',
    'house_south_dining_table',
    'house_south_divan',
    'house_south_under_stair_cupboard',
    'house_south_stair_rail_lower',
    'lighthouse_desk',
    'lighthouse_stair_core',
  ];

  for (const id of expectedIds) {
    const obs = WORLD_OBSTACLES.find((o) => o.id === id);
    assert.ok(obs, `Missing interior obstacle collider ${id}`);
    assert.equal(obs.blocksCamera, false, `Interior obstacle ${id} should not block exterior camera`);
    assert.equal(
      pointCollides(obs.x, obs.z, WORLD_COLLIDERS, PLAYER_RADIUS),
      true,
      `Interior obstacle ${id} should block player center`,
    );
  }

  // Player cannot walk straight through house_south stove, Melahat, locked_house table, or lighthouse stair pillar
  const stove = WORLD_OBSTACLES.find((o) => o.id === 'house_south_stove')!;
  let posStove = { x: -12.05, z: 11.4 };
  for (let i = 0; i < 40; i += 1) {
    posStove = stepInWorld(posStove, { x: -12.05, z: 9.0 }, 0.3, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(
    posStove.z >= stove.collider.maxZ + PLAYER_RADIUS - 0.02,
    `Player passed through house_south stove: z=${posStove.z}`,
  );

  const melahat = WORLD_OBSTACLES.find((o) => o.id === 'house_south_melahat')!;
  let posMelahat = { x: -11.4, z: 10.35 };
  for (let i = 0; i < 40; i += 1) {
    posMelahat = stepInWorld(posMelahat, { x: -14.0, z: 10.35 }, 0.3, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(
    posMelahat.x >= melahat.collider.maxX + PLAYER_RADIUS - 0.02,
    `Player passed through Melahat figure: x=${posMelahat.x}`,
  );

  const stairCore = WORLD_OBSTACLES.find((o) => o.id === 'lighthouse_stair_core')!;
  let posStair = { x: 38.4, z: -5.65 };
  for (let i = 0; i < 40; i += 1) {
    posStair = stepInWorld(posStair, { x: 40.8, z: -5.65 }, 0.3, WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(
    posStair.x <= stairCore.collider.minX - PLAYER_RADIUS + 0.02,
    `Player passed through lighthouse stair pillar: x=${posStair.x}`,
  );

  // All 9 spatial memory anchors remain outside solid obstacles and reachable from spawn
  for (const anchor of SPATIAL_MEMORY_ANCHORS) {
    assert.equal(
      pointCollides(anchor.x, anchor.z, WORLD_COLLIDERS, 0.2),
      false,
      `Spatial memory anchor ${anchor.id} sits inside a solid collider`,
    );
    assert.ok(
      canReach(PLAYER_SPAWN, { x: anchor.x, z: anchor.z }),
      `Spatial memory anchor ${anchor.id} is unreachable after adding interior colliders`,
    );
  }

  // Exiting every enterable house and the lighthouse doorway remains unobstructed
  for (const house of ENTERABLE_HOUSE_SPECS) {
    const outsideDoor = { x: house.x + house.width * 0.5 + 1.0, z: house.z };
    assert.ok(
      canReach({ x: house.x, z: house.z }, outsideDoor),
      `Cannot exit ${house.id} through east doorway`,
    );
  }
  assert.ok(
    canReach({ x: LIGHTHOUSE_CENTER.x - 0.6, z: LIGHTHOUSE_CENTER.z }, { x: 34.0, z: -7.2 }),
    'Cannot exit lighthouse back onto stone causeway',
  );
});

test('worldLayout_doorwayHysteresisAndIdLookupPreventThresholdFlicker', () => {
  const locked = getEnterableHouseSpec('locked_house');
  assert.ok(locked, 'getEnterableHouseSpec must resolve locked_house by id');
  assert.equal(locked.id, 'locked_house');
  assert.equal(getEnterableHouseSpec('house_south')?.id, 'house_south');
  assert.equal(getEnterableHouseSpec('house_north')?.id, 'house_north');
  assert.equal(getEnterableHouseSpec('house_west')?.id, 'house_west');

  // East doorway seam of locked_house
  const b = locked.interiorBounds;
  const seamX = b.maxX;
  const seamZ = locked.z;
  assert.equal(evaluateInteriorHysteresis(seamX, seamZ, b, false), false);
  assert.equal(evaluateInteriorHysteresis(seamX - INTERIOR_ENTER_MARGIN + 0.02, seamZ, b, false), false);
  assert.equal(evaluateInteriorHysteresis(seamX - INTERIOR_ENTER_MARGIN - 0.02, seamZ, b, false), true);

  // Once inside, stepping slightly past the seam within exitMargin stays inside (zero flicker)
  assert.equal(evaluateInteriorHysteresis(seamX, seamZ, b, true), true);
  assert.equal(evaluateInteriorHysteresis(seamX + INTERIOR_EXIT_MARGIN - 0.02, seamZ, b, true), true);
  assert.equal(evaluateInteriorHysteresis(seamX + INTERIOR_EXIT_MARGIN + 0.02, seamZ, b, true), false);

  // West doorway seam of lighthouse watchroom
  const lb = LIGHTHOUSE_INTERIOR_BOUNDS;
  const lSeamZ = LIGHTHOUSE_CENTER.z;
  assert.equal(evaluateInteriorHysteresis(lb.minX, lSeamZ, lb, false), false);
  assert.equal(evaluateInteriorHysteresis(lb.minX + INTERIOR_ENTER_MARGIN + 0.02, lSeamZ, lb, false), true);
  assert.equal(evaluateInteriorHysteresis(lb.minX - INTERIOR_EXIT_MARGIN + 0.02, lSeamZ, lb, true), true);
  assert.equal(evaluateInteriorHysteresis(lb.minX - INTERIOR_EXIT_MARGIN - 0.02, lSeamZ, lb, true), false);
});

