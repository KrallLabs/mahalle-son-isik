import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createCoastalHouse,
  createLighthouse,
  createLockedHouse,
} from '../../src/game/models.ts';
import {
  MAX_COLLISION_SUBSTEP,
  PLAYER_RADIUS,
  pointCollides,
  stepInWorld,
} from '../../src/game/simulation.ts';
import { createProceduralTextures } from '../../src/game/textures.ts';
import {
  ENTERABLE_HOUSE_SPECS,
  getBuildingWallCutawayVisibility,
  LIGHTHOUSE_CAUSEWAY_BOLLARD_OFFSETS,
  LIGHTHOUSE_CENTER,
  LIGHTHOUSE_INTERIOR_BOUNDS,
  PIER_LAMP_POSITIONS,
  SHORELINE_BOLLARD_X,
  SHORELINE_BOLLARD_Z,
  UTILITY_POLE_POSITIONS,
  WALKABLE_ZONES,
  WORLD_COLLIDERS,
  WORLD_OBSTACLES,
} from '../../src/game/worldLayout.ts';

function makeStubTextures() {
  const dummyTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  dummyTex.needsUpdate = true;
  return new Proxy(
    {
      dispose() {
        dummyTex.dispose();
      },
    },
    {
      get(target, prop) {
        if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
        return dummyTex;
      },
    },
  ) as unknown as ReturnType<typeof createProceduralTextures>;
}

const ALL_BUILDINGS = [
  ...ENTERABLE_HOUSE_SPECS.map((h) => ({ id: h.id, bounds: h.interiorBounds })),
  { id: 'lighthouse', bounds: LIGHTHOUSE_INTERIOR_BOUNDS },
];

test('getBuildingWallCutawayVisibility_hidesBlockingWallsAndBothCornerWallsForEveryBuilding', () => {
  for (const building of ALL_BUILDINGS) {
    const cx = (building.bounds.minX + building.bounds.maxX) * 0.5;
    const cz = (building.bounds.minZ + building.bounds.maxZ) * 0.5;
    const player = { x: cx, z: cz };

    // Outside: all 4 walls always visible
    assert.deepEqual(
      getBuildingWallCutawayVisibility(false, player, { x: cx + 6, z: cz + 6 }, building.bounds),
      { north: true, south: true, east: true, west: true },
      `${building.id}: exiting must restore all walls`,
    );

    // Straight cardinal directions hide only the single wall between camera and player
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx, z: cz + 6 }, building.bounds),
      { north: true, south: false, east: true, west: true },
      `${building.id}: south camera should hide south wall`,
    );
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx, z: cz - 6 }, building.bounds),
      { north: false, south: true, east: true, west: true },
      `${building.id}: north camera should hide north wall`,
    );
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx + 6, z: cz }, building.bounds),
      { north: true, south: true, east: false, west: true },
      `${building.id}: east camera should hide east wall`,
    );
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx - 6, z: cz }, building.bounds),
      { north: true, south: true, east: true, west: false },
      `${building.id}: west camera should hide west wall`,
    );

    // Diagonal corner views hide BOTH adjacent walls
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx + 6, z: cz + 6 }, building.bounds),
      { north: true, south: false, east: false, west: true },
      `${building.id}: SE corner camera must open south and east walls`,
    );
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx - 6, z: cz + 6 }, building.bounds),
      { north: true, south: false, east: true, west: false },
      `${building.id}: SW corner camera must open south and west walls`,
    );
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx + 6, z: cz - 6 }, building.bounds),
      { north: false, south: true, east: false, west: true },
      `${building.id}: NE corner camera must open north and east walls`,
    );
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx - 6, z: cz - 6 }, building.bounds),
      { north: false, south: true, east: true, west: false },
      `${building.id}: NW corner camera must open north and west walls`,
    );

    // Camera staying inside the building hides zero walls
    assert.deepEqual(
      getBuildingWallCutawayVisibility(true, player, { x: cx + 0.5, z: cz + 0.5 }, building.bounds),
      { north: true, south: true, east: true, west: true },
      `${building.id}: interior camera without intervening wall should keep walls visible`,
    );
  }
});

test('getBuildingWallCutawayVisibility_hysteresisPreventsCornerFlicker', () => {
  const b = ENTERABLE_HOUSE_SPECS[0].interiorBounds;
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const player = { x: cx, z: cz };

  // Hovering at dirX = 0.29 (between exitAxis 0.24 and enterAxis 0.34), dirZ = 0.957
  const camHover = { x: cx + 0.29 * 10, z: cz + 0.957 * 10 };

  // If east wall was previously visible, it stays visible (no premature pop)
  const fromSouth = getBuildingWallCutawayVisibility(true, player, camHover, b, {
    north: true,
    south: false,
    east: true,
    west: true,
  });
  assert.equal(fromSouth.east, true);
  assert.equal(fromSouth.south, false);

  // If east wall was previously hidden, it stays hidden (no flicker back)
  const fromCorner = getBuildingWallCutawayVisibility(true, player, camHover, b, {
    north: true,
    south: false,
    east: false,
    west: true,
  });
  assert.equal(fromCorner.east, false);
  assert.equal(fromCorner.south, false);
});

test('buildingRigs_exposeDirectionalWallGroupsWithAttachedChildren', () => {
  const stub = makeStubTextures();
  const locked = createLockedHouse(5.2, 6.4, 4.6, stub);
  const coastal = createCoastalHouse(6.4, 6.6, 5.0, '#5a6f7c', stub, false, true);
  const lighthouse = createLighthouse(stub);

  for (const [label, rig] of [
    ['locked_house', locked],
    ['coastal_house', coastal],
    ['lighthouse', lighthouse],
  ] as const) {
    assert.ok(rig.walls, `${label} must expose walls group`);
    for (const side of ['north', 'south', 'east', 'west'] as const) {
      assert.ok(
        rig.walls![side].children.length >= 1,
        `${label} walls.${side} must contain wall/frame geometry`,
      );
    }
  }
  stub.dispose();
});

test('utilityPoles_haveExactCollidersAndBlockFastLowFpsMovement', () => {
  assert.ok(MAX_COLLISION_SUBSTEP <= 0.12, 'substep must be tight enough against thin poles');
  assert.equal(UTILITY_POLE_POSITIONS.length, 3);

  const poleIds = ['utility_pole_south', 'utility_pole_mid', 'utility_pole_north'];
  for (let i = 0; i < UTILITY_POLE_POSITIONS.length; i += 1) {
    const pos = UTILITY_POLE_POSITIONS[i];
    const obs = WORLD_OBSTACLES.find((o) => o.id === poleIds[i]);
    assert.ok(obs, `Missing collider for ${poleIds[i]}`);
    assert.equal(obs.kind, 'utility_pole');
    assert.equal(obs.x, pos.x);
    assert.equal(obs.z, pos.z);
    assert.equal(pointCollides(pos.x, pos.z, WORLD_COLLIDERS, PLAYER_RADIUS), true);

    // Attempt to tunnel straight through from east (street) with huge single step (maxStep = 3.0)
    const eastStart = { x: pos.x + 1.4, z: pos.z };
    const afterFastStep = stepInWorld(
      eastStart,
      { x: pos.x - 1.6, z: pos.z },
      3.0,
      WORLD_COLLIDERS,
      WALKABLE_ZONES,
      PLAYER_RADIUS,
    );
    assert.ok(
      afterFastStep.x >= obs.collider.maxX + PLAYER_RADIUS - 0.01,
      `Player tunneled east->west through ${obs.id}: x=${afterFastStep.x}, maxX=${obs.collider.maxX}`,
    );

    // Attempt to walk south->north through the pole
    const southStart = { x: pos.x, z: pos.z + 1.4 };
    const afterNorthStep = stepInWorld(
      southStart,
      { x: pos.x, z: pos.z - 1.6 },
      3.0,
      WORLD_COLLIDERS,
      WALKABLE_ZONES,
      PLAYER_RADIUS,
    );
    assert.ok(
      afterNorthStep.z >= obs.collider.maxZ + PLAYER_RADIUS - 0.01,
      `Player tunneled south->north through ${obs.id}: z=${afterNorthStep.z}, maxZ=${obs.collider.maxZ}`,
    );

    // Attempt to walk north->south through the pole
    const northStart = { x: pos.x, z: pos.z - 1.4 };
    const afterSouthStep = stepInWorld(
      northStart,
      { x: pos.x, z: pos.z + 1.6 },
      3.0,
      WORLD_COLLIDERS,
      WALKABLE_ZONES,
      PLAYER_RADIUS,
    );
    assert.ok(
      afterSouthStep.z <= obs.collider.minZ - PLAYER_RADIUS + 0.01,
      `Player tunneled north->south through ${obs.id}: z=${afterSouthStep.z}, minZ=${obs.collider.minZ}`,
    );
  }
});

test('shoreBollards_pierLamps_and_causewayBollards_haveColliders', () => {
  for (let i = 0; i < SHORELINE_BOLLARD_Z.length; i += 1) {
    const obs = WORLD_OBSTACLES.find((o) => o.id === `shore_bollard_${i}`);
    assert.ok(obs, `Missing shore_bollard_${i}`);
    assert.equal(obs.x, SHORELINE_BOLLARD_X);
    assert.equal(obs.z, SHORELINE_BOLLARD_Z[i]);
    assert.equal(pointCollides(obs.x, obs.z, WORLD_COLLIDERS, PLAYER_RADIUS), true);
  }

  for (const pos of PIER_LAMP_POSITIONS) {
    const obs = WORLD_OBSTACLES.find(
      (o) => o.kind === 'pier_lamp' && Math.abs(o.x - pos.x) < 0.01 && Math.abs(o.z - pos.z) < 0.01,
    );
    assert.ok(obs, `Missing pier_lamp collider at (${pos.x}, ${pos.z})`);
    assert.equal(pointCollides(obs.x, obs.z, WORLD_COLLIDERS, PLAYER_RADIUS), true);
  }

  for (let i = 0; i < LIGHTHOUSE_CAUSEWAY_BOLLARD_OFFSETS.length; i += 1) {
    const [ox, oz] = LIGHTHOUSE_CAUSEWAY_BOLLARD_OFFSETS[i];
    const obs = WORLD_OBSTACLES.find((o) => o.id === `lighthouse_bollard_${i}`);
    assert.ok(obs, `Missing lighthouse_bollard_${i}`);
    assert.ok(Math.abs(obs.x - (LIGHTHOUSE_CENTER.x + ox)) < 0.001);
    assert.ok(Math.abs(obs.z - (LIGHTHOUSE_CENTER.z + oz)) < 0.001);
    assert.equal(pointCollides(obs.x, obs.z, WORLD_COLLIDERS, PLAYER_RADIUS), true);
  }
});
