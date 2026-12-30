import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateMelahatFloor,
  getActiveCollidersForMelahatFloor,
  getMelahatElevationAt,
  getMelahatStairProgress,
  isInsideMelahatInterior,
  isOnMelahatStairs,
  MELAHAT_GROUND_FURNITURE_IDS,
  MELAHAT_GROUND_Y,
  MELAHAT_HOUSE_CENTER,
  MELAHAT_SECOND_FLOOR_Y,
  MELAHAT_STAIR_LOCAL,
  MELAHAT_UPPER_COLLIDERS,
  MELAHAT_UPPER_PROPS,
  shouldShowMelahatUpperFloor,
} from '../../src/game/melahatHouse.ts';
import { PLAYER_RADIUS, pointCollides, stepInWorld } from '../../src/game/simulation.ts';
import {
  PLAYER_SPAWN,
  WALKABLE_ZONES,
  WORLD_COLLIDERS,
  WORLD_OBSTACLES,
} from '../../src/game/worldLayout.ts';

function canReachOnFloor(
  start: { x: number; z: number },
  goal: { x: number; z: number },
  startFloor: 0 | 1,
  allowStairTransition = false,
  targetFloor: 0 | 1 = startFloor,
  cellSize = 0.25,
): boolean {
  const toKey = (ix: number, iz: number, f: 0 | 1) => `${ix},${iz},${f}`;
  const sIx = Math.round(start.x / cellSize);
  const sIz = Math.round(start.z / cellSize);
  const gIx = Math.round(goal.x / cellSize);
  const gIz = Math.round(goal.z / cellSize);
  const visited = new Set<string>([toKey(sIx, sIz, startFloor)]);
  const queue: Array<[number, number, 0 | 1]> = [[sIx, sIz, startFloor]];

  while (queue.length > 0) {
    const [ix, iz, curFloor] = queue.shift()!;
    if (curFloor === targetFloor && Math.abs(ix - gIx) <= 1 && Math.abs(iz - gIz) <= 1) {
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
      const x = nix * cellSize;
      const z = niz * cellSize;
      const px = ix * cellSize;
      const pz = iz * cellSize;
      const activeCols = getActiveCollidersForMelahatFloor(
        WORLD_COLLIDERS,
        curFloor,
        allowStairTransition && isOnMelahatStairs(px, pz),
      );
      if (!WALKABLE_ZONES.some((zone) => x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ)) {
        continue;
      }
      if (pointCollides(x, z, activeCols as typeof WORLD_COLLIDERS, PLAYER_RADIUS)) continue;
      const nextFloor = allowStairTransition ? evaluateMelahatFloor(x, z, curFloor) : curFloor;
      const key = toKey(nix, niz, nextFloor);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push([nix, niz, nextFloor]);
    }
  }
  return false;
}

test('melahatHouse_twoStoryGroundAndUpperCollidersHaveZeroOverlaps', () => {
  // Upper-floor props must not overlap each other
  for (let i = 0; i < MELAHAT_UPPER_COLLIDERS.length; i += 1) {
    for (let j = i + 1; j < MELAHAT_UPPER_COLLIDERS.length; j += 1) {
      const a = MELAHAT_UPPER_COLLIDERS[i];
      const b = MELAHAT_UPPER_COLLIDERS[j];
      const overlaps = a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
      assert.equal(overlaps, false, `Upper props ${a.label} and ${b.label} overlap`);
    }
  }

  // Upper-floor props must not overlap house_south outer walls
  const outerWalls = WORLD_OBSTACLES.filter((o) => o.id.startsWith('house_south_wall_'));
  for (const up of MELAHAT_UPPER_COLLIDERS) {
    for (const wall of outerWalls) {
      const w = wall.collider;
      const overlaps = up.minX < w.maxX && up.maxX > w.minX && up.minZ < w.maxZ && up.maxZ > w.minZ;
      assert.equal(overlaps, false, `Upper prop ${up.label} overlaps outer wall ${wall.id}`);
    }
  }

  // Confirm all expected ground-floor IDs exist in WORLD_OBSTACLES
  for (const id of MELAHAT_GROUND_FURNITURE_IDS) {
    assert.ok(
      WORLD_OBSTACLES.some((o) => o.id === id),
      `Missing ground-floor Melahat collider ${id}`,
    );
  }
  assert.equal(MELAHAT_UPPER_PROPS.length, 6);
});

test('melahatHouse_staircaseElevationAndFloorTransitionsAreSmoothAndDeterministic', () => {
  const cx = MELAHAT_HOUSE_CENTER.x;
  const cz = MELAHAT_HOUSE_CENTER.z;
  const stairZ = cz + (MELAHAT_STAIR_LOCAL.minZ + MELAHAT_STAIR_LOCAL.maxZ) * 0.5;
  const bottomX = cx + MELAHAT_STAIR_LOCAL.maxX;
  const midX = cx + (MELAHAT_STAIR_LOCAL.minX + MELAHAT_STAIR_LOCAL.maxX) * 0.5;
  const topX = cx + MELAHAT_STAIR_LOCAL.minX;
  const landingX = cx - 2.2;

  // Porch wet stone steps transition smoothly from 0 to MELAHAT_GROUND_Y
  assert.equal(getMelahatElevationAt(cx + 4.1, cz, 0), 0);
  const midPorchY = getMelahatElevationAt(cx + 3.5, cz, 0);
  assert.ok(midPorchY > 0 && midPorchY < MELAHAT_GROUND_Y);
  assert.equal(getMelahatElevationAt(cx, cz, 0), MELAHAT_GROUND_Y);

  // Stair climb east -> west rises smoothly from ground to second floor
  assert.equal(isOnMelahatStairs(midX, stairZ), true);
  assert.equal(getMelahatStairProgress(bottomX), 0);
  assert.equal(getMelahatStairProgress(topX), 1);
  assert.ok(Math.abs(getMelahatElevationAt(bottomX, stairZ, 0) - MELAHAT_GROUND_Y) < 0.001);
  const midY = getMelahatElevationAt(midX, stairZ, 0);
  assert.ok(Math.abs(midY - (MELAHAT_GROUND_Y + MELAHAT_SECOND_FLOOR_Y) * 0.5) < 0.05);
  assert.ok(Math.abs(getMelahatElevationAt(topX, stairZ, 0) - MELAHAT_SECOND_FLOOR_Y) < 0.001);

  // Floor state transitions cleanly at top landing and bottom mouth only
  assert.equal(evaluateMelahatFloor(bottomX, stairZ, 0), 0);
  assert.equal(evaluateMelahatFloor(midX, stairZ, 0), 0);
  assert.equal(evaluateMelahatFloor(midX, stairZ, 1), 1);
  assert.equal(evaluateMelahatFloor(topX, stairZ, 0), 1);
  assert.equal(evaluateMelahatFloor(landingX, stairZ, 1), 1);
  assert.equal(getMelahatElevationAt(landingX, cz - 0.5, 1), MELAHAT_SECOND_FLOOR_Y);

  // Stepping back east down to bottom switches back to floor 0
  assert.equal(evaluateMelahatFloor(bottomX, stairZ, 1), 0);

  // Leaving house always resets floor to 0
  assert.equal(isInsideMelahatInterior(cx + 4.5, cz), false);
  assert.equal(evaluateMelahatFloor(cx + 4.5, cz, 1), 0);
});

test('melahatHouse_bothFloorsAreFullyNavigableAndBalustradePreventsFall', () => {
  const cx = MELAHAT_HOUSE_CENTER.x;
  const cz = MELAHAT_HOUSE_CENTER.z;
  const stairZ = cz + 2.65;
  const groundStairMouth = { x: cx + 1.95, z: stairZ };
  const upperLanding = { x: cx - 2.2, z: stairZ };

  // Ground floor: spawn -> doorway -> center -> near stove/Melahat -> stair mouth -> upper landing (floor 1)
  assert.ok(canReachOnFloor(PLAYER_SPAWN, { x: cx, z: cz }, 0, true, 0), 'Cannot reach Melahat ground floor center');
  assert.ok(canReachOnFloor({ x: cx, z: cz }, groundStairMouth, 0, true, 0), 'Cannot reach stair entry on ground floor');
  assert.ok(canReachOnFloor(groundStairMouth, upperLanding, 0, true, 1), 'Cannot climb stairs to upper landing');

  // Upper floor: landing -> bedroom center -> near sea-view window -> back to landing
  const upperCenter = { x: cx + 0.5, z: cz + 0.2 };
  const nearSeaWindow = { x: cx + 1.25, z: cz + 0.2 };
  assert.ok(canReachOnFloor(upperLanding, upperCenter, 1), 'Cannot reach upper bedroom center');
  assert.ok(canReachOnFloor(upperCenter, nearSeaWindow, 1), 'Cannot reach sea-view window upstairs');
  assert.ok(canReachOnFloor(nearSeaWindow, upperLanding, 1), 'Cannot return to stair landing from bedroom');

  // Balustrade stops walking south off upper bedroom into stairwell
  const upperCols = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 1, false);
  let pos = { x: cx + 0.5, z: cz + 0.5 };
  for (let i = 0; i < 40; i += 1) {
    pos = stepInWorld(pos, { x: cx + 0.5, z: cz + 3.0 }, 0.25, upperCols as typeof WORLD_COLLIDERS, WALKABLE_ZONES, PLAYER_RADIUS);
  }
  assert.ok(pos.z <= cz + 1.96 - PLAYER_RADIUS + 0.02, `Player stepped through upper balustrade: lz=${pos.z - cz}`);

  // Cutaway visibility: hidden on ground floor indoors so camera sees living room; shown outside/upstairs
  assert.equal(shouldShowMelahatUpperFloor(false, 0, 0, false), true);
  assert.equal(shouldShowMelahatUpperFloor(true, 0, 0, false), false);
  assert.equal(shouldShowMelahatUpperFloor(true, 0, 0.2, true), false);
  assert.equal(shouldShowMelahatUpperFloor(true, 0, 0.55, true), true);
  assert.equal(shouldShowMelahatUpperFloor(true, 1, 1, false), true);
});

test('melahatHouse_doorAudioCouplingAndProximity', async () => {
  const {
    computeMelahatAudioMix,
    getMelahatDoorRotationY,
    isNearMelahatDoor,
    MELAHAT_DOOR_HANDLE_LOCAL,
    MELAHAT_DOOR_OPEN_ANGLE,
  } = await import('../../src/game/melahatHouse.ts');

  const cx = MELAHAT_HOUSE_CENTER.x;
  const cz = MELAHAT_HOUSE_CENTER.z;

  // Hinge rotation clamps cleanly between closed (0) and inward open (MELAHAT_DOOR_OPEN_ANGLE)
  assert.equal(getMelahatDoorRotationY(0), 0);
  assert.equal(getMelahatDoorRotationY(1), MELAHAT_DOOR_OPEN_ANGLE);
  assert.equal(getMelahatDoorRotationY(-0.5), 0);
  assert.equal(getMelahatDoorRotationY(1.5), MELAHAT_DOOR_OPEN_ANGLE);
  assert.ok(MELAHAT_DOOR_OPEN_ANGLE < 0, 'Door must swing inward (-X) from north jamb');

  // Door interaction works on floor 0 near east doorway, never upstairs or far away
  assert.equal(isNearMelahatDoor(cx + MELAHAT_DOOR_HANDLE_LOCAL.x, cz, 0), true);
  assert.equal(isNearMelahatDoor(cx + MELAHAT_DOOR_HANDLE_LOCAL.x, cz, 1), false);
  assert.equal(isNearMelahatDoor(cx - 2.0, cz, 0), false);

  // Closing the door indoors strongly muffles outdoor rain/wind and brings stove forward
  const insideClosed = computeMelahatAudioMix(true, 0, false, 0.64, 0.92);
  const insideOpen = computeMelahatAudioMix(true, 1, false, 0.64, 0.92);
  assert.ok(insideClosed.stormLevel < insideOpen.stormLevel);
  assert.ok(insideClosed.hearthLevel > insideOpen.hearthLevel);
  assert.ok(insideClosed.hearthLevel > insideClosed.stormLevel);

  // Outside near porch, opening the door leaks slightly more stove warmth
  const porchClosed = computeMelahatAudioMix(false, 0, true, 0.44, 0.24);
  const porchOpen = computeMelahatAudioMix(false, 1, true, 0.44, 0.24);
  assert.equal(porchClosed.stormLevel, porchOpen.stormLevel);
  assert.ok(porchOpen.hearthLevel > porchClosed.hearthLevel);
});

test('melahatHouse_divanRestAndDialogueBoundariesAndWallCutaway', async () => {
  const {
    getMelahatWallCutawayVisibility,
    isNearMelahatDivan,
    isNearMelahatFigure,
    MELAHAT_DIVAN_STAND_LOCAL,
    MELAHAT_FIGURE_LOCAL,
    MELAHAT_OPENING_DIALOGUE_LINES,
    MELAHAT_REVISIT_LINES,
  } = await import('../../src/game/melahatHouse.ts');

  const cx = MELAHAT_HOUSE_CENTER.x;
  const cz = MELAHAT_HOUSE_CENTER.z;

  // Standing spot beside divan must be walkable and clear of ground-floor colliders
  const standX = cx + MELAHAT_DIVAN_STAND_LOCAL.x;
  const standZ = cz + MELAHAT_DIVAN_STAND_LOCAL.z;
  assert.equal(pointCollides(standX, standZ, WORLD_COLLIDERS, PLAYER_RADIUS), false);
  assert.equal(isNearMelahatDivan(standX, standZ, 0), true);
  assert.equal(isNearMelahatDivan(standX, standZ, 1), false);
  assert.equal(isNearMelahatDivan(cx + 2.0, cz, 0), false);

  // Melahat talk proximity works on floor 0 only
  assert.equal(
    isNearMelahatFigure(cx + MELAHAT_FIGURE_LOCAL.x, cz + MELAHAT_FIGURE_LOCAL.z + 1.1, 0),
    true,
  );
  assert.equal(
    isNearMelahatFigure(cx + MELAHAT_FIGURE_LOCAL.x, cz + MELAHAT_FIGURE_LOCAL.z + 1.1, 1),
    false,
  );

  // Dialogue stays helpful/natural with zero early plot spoilers about the boat sinking
  assert.ok(MELAHAT_OPENING_DIALOGUE_LINES.length >= 2);
  assert.ok(MELAHAT_REVISIT_LINES.length >= 1);
  const combined = [...MELAHAT_OPENING_DIALOGUE_LINES, ...MELAHAT_REVISIT_LINES]
    .join(' ')
    .toLocaleLowerCase('tr-TR');
  for (const spoiler of ['batırdı', 'sabotaj', 'suçlu', 'çünkü tekne']) {
    assert.equal(combined.includes(spoiler), false, `Unexpected spoiler term: ${spoiler}`);
  }

  // Single-wall cutaway hides strictly 1 wall facing camera inside; all visible outside
  assert.deepEqual(getMelahatWallCutawayVisibility(false, 0, 5), {
    north: true,
    south: true,
    east: true,
    west: true,
  });
  const countHidden = (v: { north: boolean; south: boolean; east: boolean; west: boolean }) =>
    [v.north, v.south, v.east, v.west].filter((visible) => !visible).length;

  const camSouth = getMelahatWallCutawayVisibility(true, 0.5, 4.0);
  assert.equal(camSouth.south, false);
  assert.equal(countHidden(camSouth), 1);

  const camNorth = getMelahatWallCutawayVisibility(true, -0.5, -4.0);
  assert.equal(camNorth.north, false);
  assert.equal(countHidden(camNorth), 1);

  const camEast = getMelahatWallCutawayVisibility(true, 4.5, 1.0);
  assert.equal(camEast.east, false);
  assert.equal(countHidden(camEast), 1);

  const camWest = getMelahatWallCutawayVisibility(true, -4.5, -1.0);
  assert.equal(camWest.west, false);
  assert.equal(countHidden(camWest), 1);
});
