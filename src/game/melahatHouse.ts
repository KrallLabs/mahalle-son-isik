import type { AabbCollider } from './types';

/**
 * Pure geometry, floor-state, elevation, and collision rules for Melahat's
 * two-story coastal house (`house_south`), the opening safe haven.
 * Zero Three.js imports so every floor and stair rule is unit-testable in Node.
 */
export type MelahatFloor = 0 | 1;

export const MELAHAT_HOUSE_CENTER = { x: -13.4, z: 12.0 } as const;
export const MELAHAT_HOUSE_WIDTH = 6.2;
export const MELAHAT_HOUSE_DEPTH = 7.2;
export const MELAHAT_WALL_T = 0.36;

export const MELAHAT_GROUND_Y = 0.06;
export const MELAHAT_SECOND_FLOOR_Y = 2.95;
export const MELAHAT_GROUND_WALL_H = 2.95;
export const MELAHAT_UPPER_WALL_H = 2.8;
export const MELAHAT_TOTAL_WALL_H = MELAHAT_GROUND_WALL_H + MELAHAT_UPPER_WALL_H; // 5.75
export const MELAHAT_ROOF_PEAK_H = 1.9;
export const MELAHAT_STAIR_STEP_COUNT = 12;

export const MELAHAT_LOCAL_INNER = {
  minX: -MELAHAT_HOUSE_WIDTH * 0.5 + MELAHAT_WALL_T, // -2.74
  maxX: MELAHAT_HOUSE_WIDTH * 0.5 - MELAHAT_WALL_T, // +2.74
  minZ: -MELAHAT_HOUSE_DEPTH * 0.5 + MELAHAT_WALL_T, // -3.24
  maxZ: MELAHAT_HOUSE_DEPTH * 0.5 - MELAHAT_WALL_T, // +3.24
} as const;

/** Local coordinates of the open south-wall timber staircase (climbs east -> west). */
export const MELAHAT_STAIR_LOCAL = {
  minX: -1.7,
  maxX: 1.5,
  minZ: 2.08,
  maxZ: 3.22,
} as const;

/** Local coordinates of the upper floor landing reached at the top (west) of the stairs. */
export const MELAHAT_LANDING_LOCAL = {
  minX: -2.74,
  maxX: -1.7,
  minZ: 1.85,
  maxZ: 3.24,
} as const;

/** Exact rectangular opening cut into the second-floor slab above the stairwell. */
export const MELAHAT_STAIR_CUTOUT_LOCAL = {
  minX: -1.7,
  maxX: 2.74,
  minZ: 2.02,
  maxZ: 3.24,
} as const;

/** Exterior wet stone entry steps aligned with the east doorway. */
export const MELAHAT_PORCH_STEPS_LOCAL = {
  minX: 3.08,
  maxX: 3.92,
  minZ: -0.92,
  maxZ: 0.92,
} as const;

export const MELAHAT_GROUND_FURNITURE_IDS = [
  'house_south_stove',
  'house_south_melahat',
  'house_south_kitchen_counter',
  'house_south_dining_table',
  'house_south_divan',
  'house_south_under_stair_cupboard',
  'house_south_stair_rail_lower',
] as const;

export const MELAHAT_UPPER_FURNITURE_IDS = [
  'house_south_upper_bed',
  'house_south_upper_nightstand',
  'house_south_upper_wardrobe',
  'house_south_upper_flue',
  'house_south_upper_chest',
  'house_south_upper_balustrade',
] as const;

const GROUND_FURNITURE_ID_SET: ReadonlySet<string> = new Set(MELAHAT_GROUND_FURNITURE_IDS);

export interface MelahatPropBox {
  id: string;
  kind: 'interior_furniture' | 'interior_stove' | 'npc_figure' | 'lighthouse_stair';
  localX: number;
  localZ: number;
  width: number;
  depth: number;
  height: number;
}

/** Bespoke ground-floor living/kitchen/stove/stair-rail collision footprints (local coords). */
export const MELAHAT_GROUND_PROPS: readonly MelahatPropBox[] = [
  {
    id: 'house_south_stove',
    kind: 'interior_stove',
    localX: 1.35,
    localZ: -2.45,
    width: 0.78,
    depth: 0.68,
    height: 0.9,
  },
  {
    id: 'house_south_melahat',
    kind: 'npc_figure',
    localX: 0.55,
    localZ: -1.65,
    width: 0.64,
    depth: 0.64,
    height: 1.65,
  },
  {
    id: 'house_south_kitchen_counter',
    kind: 'interior_furniture',
    localX: -0.8,
    localZ: -2.88,
    width: 1.76,
    depth: 0.56,
    height: 0.88,
  },
  {
    id: 'house_south_dining_table',
    kind: 'interior_furniture',
    localX: -1.45,
    localZ: -1.25,
    width: 1.28,
    depth: 0.84,
    height: 0.78,
  },
  {
    id: 'house_south_divan',
    kind: 'interior_furniture',
    localX: -2.18,
    localZ: 0.52,
    width: 0.92,
    depth: 1.88,
    height: 0.72,
  },
  {
    id: 'house_south_under_stair_cupboard',
    kind: 'interior_furniture',
    localX: -2.2,
    localZ: 2.64,
    width: 1.0,
    depth: 1.12,
    height: 1.9,
  },
  {
    id: 'house_south_stair_rail_lower',
    kind: 'interior_furniture',
    localX: -0.15,
    localZ: 2.02,
    width: 3.06,
    depth: 0.08,
    height: 0.95,
  },
];

/** Bespoke upper-floor bedroom collision footprints (local coords, floor = 1). */
export const MELAHAT_UPPER_PROPS: readonly MelahatPropBox[] = [
  {
    id: 'house_south_upper_bed',
    kind: 'interior_furniture',
    localX: -1.42,
    localZ: -2.02,
    width: 1.36,
    depth: 2.04,
    height: 0.95,
  },
  {
    id: 'house_south_upper_nightstand',
    kind: 'interior_furniture',
    localX: -2.4,
    localZ: -2.76,
    width: 0.5,
    depth: 0.5,
    height: 0.62,
  },
  {
    id: 'house_south_upper_wardrobe',
    kind: 'interior_furniture',
    localX: 0.16,
    localZ: -2.84,
    width: 1.32,
    depth: 0.6,
    height: 2.05,
  },
  {
    id: 'house_south_upper_flue',
    kind: 'interior_stove',
    localX: 1.21,
    localZ: -2.59,
    width: 0.36,
    depth: 0.36,
    height: 2.8,
  },
  {
    id: 'house_south_upper_chest',
    kind: 'interior_furniture',
    localX: 2.24,
    localZ: 0.2,
    width: 0.68,
    depth: 1.16,
    height: 0.56,
  },
  {
    id: 'house_south_upper_balustrade',
    kind: 'interior_furniture',
    localX: 0.51,
    localZ: 2.01,
    width: 4.38,
    depth: 0.1,
    height: 0.96,
  },
];

export function toMelahatLocal(worldX: number, worldZ: number): { lx: number; lz: number } {
  return {
    lx: worldX - MELAHAT_HOUSE_CENTER.x,
    lz: worldZ - MELAHAT_HOUSE_CENTER.z,
  };
}

export function propBoxToCollider(prop: MelahatPropBox): AabbCollider {
  const cx = MELAHAT_HOUSE_CENTER.x + prop.localX;
  const cz = MELAHAT_HOUSE_CENTER.z + prop.localZ;
  return {
    minX: cx - prop.width * 0.5,
    maxX: cx + prop.width * 0.5,
    minZ: cz - prop.depth * 0.5,
    maxZ: cz + prop.depth * 0.5,
    label: prop.id,
  };
}

export const MELAHAT_UPPER_COLLIDERS: AabbCollider[] = MELAHAT_UPPER_PROPS.map(propBoxToCollider);

export function isInsideMelahatInterior(worldX: number, worldZ: number): boolean {
  const { lx, lz } = toMelahatLocal(worldX, worldZ);
  return (
    lx >= MELAHAT_LOCAL_INNER.minX &&
    lx <= MELAHAT_LOCAL_INNER.maxX &&
    lz >= MELAHAT_LOCAL_INNER.minZ &&
    lz <= MELAHAT_LOCAL_INNER.maxZ
  );
}

export function isOnMelahatStairs(worldX: number, worldZ: number): boolean {
  const { lx, lz } = toMelahatLocal(worldX, worldZ);
  return (
    lx >= MELAHAT_STAIR_LOCAL.minX &&
    lx <= MELAHAT_STAIR_LOCAL.maxX &&
    lz >= MELAHAT_STAIR_LOCAL.minZ &&
    lz <= MELAHAT_STAIR_LOCAL.maxZ
  );
}

/**
 * Returns 0.0 at the bottom east stair edge and 1.0 at the top west upper landing.
 */
export function getMelahatStairProgress(worldX: number): number {
  const { lx } = toMelahatLocal(worldX, 0);
  const run = MELAHAT_STAIR_LOCAL.maxX - MELAHAT_STAIR_LOCAL.minX;
  if (run <= 0) return 0;
  const raw = (MELAHAT_STAIR_LOCAL.maxX - lx) / run;
  if (raw <= 1e-6) return 0;
  if (raw >= 1 - 1e-6) return 1;
  return raw;
}

/**
 * Deterministic floor state update with zero teleportation:
 * - Outside the house always resets to floor 0.
 * - Reaching the west top landing on the stairs switches cleanly to floor 1.
 * - Reaching the east bottom approach on the stairs switches cleanly back to floor 0.
 */
export function evaluateMelahatFloor(
  worldX: number,
  worldZ: number,
  currentFloor: MelahatFloor,
): MelahatFloor {
  if (!isInsideMelahatInterior(worldX, worldZ)) {
    return 0;
  }
  if (isOnMelahatStairs(worldX, worldZ)) {
    const p = getMelahatStairProgress(worldX);
    if (p >= 0.94) return 1;
    if (p <= 0.06) return 0;
    return currentFloor;
  }
  const { lx, lz } = toMelahatLocal(worldX, worldZ);
  // Stepping fully west onto the top landing from the stairs always lands upstairs
  if (
    currentFloor === 0 &&
    lx < MELAHAT_STAIR_LOCAL.minX &&
    lx >= MELAHAT_LANDING_LOCAL.minX &&
    lz >= MELAHAT_STAIR_LOCAL.minZ &&
    lz <= MELAHAT_STAIR_LOCAL.maxZ
  ) {
    return 1;
  }
  // Stepping east out past the stairwell mouth on floor 1 returns downstairs
  if (
    currentFloor === 1 &&
    lx > MELAHAT_STAIR_LOCAL.maxX &&
    lz >= MELAHAT_STAIR_LOCAL.minZ &&
    lz <= MELAHAT_STAIR_LOCAL.maxZ
  ) {
    return 0;
  }
  return currentFloor;
}

/**
 * Exact floor/stair walking height (meters) for the player's feet.
 */
export function getMelahatElevationAt(
  worldX: number,
  worldZ: number,
  currentFloor: MelahatFloor,
): number {
  const { lx, lz } = toMelahatLocal(worldX, worldZ);

  // Smooth east entry wet stone steps outside doorway
  if (
    lx >= MELAHAT_PORCH_STEPS_LOCAL.minX &&
    lx <= MELAHAT_PORCH_STEPS_LOCAL.maxX &&
    lz >= MELAHAT_PORCH_STEPS_LOCAL.minZ &&
    lz <= MELAHAT_PORCH_STEPS_LOCAL.maxZ
  ) {
    const t =
      1 -
      Math.max(
        0,
        Math.min(
          1,
          (lx - MELAHAT_PORCH_STEPS_LOCAL.minX) /
            (MELAHAT_PORCH_STEPS_LOCAL.maxX - MELAHAT_PORCH_STEPS_LOCAL.minX),
        ),
      );
    return t * MELAHAT_GROUND_Y;
  }

  if (!isInsideMelahatInterior(worldX, worldZ)) {
    return 0;
  }

  if (isOnMelahatStairs(worldX, worldZ)) {
    const p = getMelahatStairProgress(worldX);
    return MELAHAT_GROUND_Y + p * (MELAHAT_SECOND_FLOOR_Y - MELAHAT_GROUND_Y);
  }

  return currentFloor === 1 ? MELAHAT_SECOND_FLOOR_Y : MELAHAT_GROUND_Y;
}

/**
 * Returns the active collider list for the player's current floor:
 * - Floor 0: uses the full base `WORLD_COLLIDERS` (ground-floor furniture active).
 * - Floor 1: swaps Melahat ground-floor furniture out and swaps upper-floor
 *   bedroom furniture + stairwell balustrade in, keeping all exterior walls intact.
 */
export function getActiveCollidersForMelahatFloor(
  baseColliders: readonly AabbCollider[],
  floor: MelahatFloor,
  onStairs: boolean,
  doorClosed = false,
): readonly AabbCollider[] {
  if (floor === 0 && !onStairs) {
    return doorClosed ? [...baseColliders, MELAHAT_DOOR_COLLIDER] : baseColliders;
  }
  const filtered = baseColliders.filter((c) => {
    if (floor === 1 && c.label && GROUND_FURNITURE_ID_SET.has(c.label)) {
      return false;
    }
    if (onStairs && c.label === 'house_south_under_stair_cupboard') {
      return false;
    }
    return true;
  });
  const next = [...filtered, ...MELAHAT_UPPER_COLLIDERS];
  if (doorClosed && floor === 0) {
    next.push(MELAHAT_DOOR_COLLIDER);
  }
  return next;
}

/**
 * Whether the upper-floor deck, bedroom walls, and upstairs furniture should render.
 * Hidden only when the player is comfortably on the ground floor inside the house
 * so the overhead portrait camera has an unobstructed view of the living room.
 */
export function shouldShowMelahatUpperFloor(
  insideHouse: boolean,
  floor: MelahatFloor,
  stairProgress: number,
  onStairs: boolean,
): boolean {
  if (!insideHouse) return true;
  if (floor === 1) return true;
  if (onStairs && stairProgress >= 0.35) return true;
  return false;
}

/** Door hinge & interaction constants (east wall doorway, inward swing along north jamb). */
export const MELAHAT_DOOR_WIDTH = 1.7;
export const MELAHAT_DOOR_LEAF_WIDTH = 1.54;
export const MELAHAT_DOOR_HINGE_LOCAL = {
  x: MELAHAT_HOUSE_WIDTH * 0.5 - MELAHAT_WALL_T * 0.5,
  z: -MELAHAT_DOOR_WIDTH * 0.5 + 0.08,
} as const;
export const MELAHAT_DOOR_HANDLE_LOCAL = {
  x: MELAHAT_HOUSE_WIDTH * 0.5 - 0.14,
  z: 0,
} as const;
export const MELAHAT_DOOR_INTERACT_RADIUS = 2.6;
/** Negative Y rotation swings the +Z leaf westward (-X) into the ground floor interior. */
export const MELAHAT_DOOR_OPEN_ANGLE = -Math.PI * 0.44;

export function getMelahatDoorRotationY(openAmount: number): number {
  const t = Math.max(0, Math.min(1, openAmount));
  if (t === 0) return 0;
  return t * MELAHAT_DOOR_OPEN_ANGLE;
}

export const MELAHAT_DOOR_COLLIDER: AabbCollider = {
  minX: MELAHAT_HOUSE_CENTER.x + MELAHAT_HOUSE_WIDTH * 0.5 - MELAHAT_WALL_T,
  maxX: MELAHAT_HOUSE_CENTER.x + MELAHAT_HOUSE_WIDTH * 0.5,
  minZ: MELAHAT_HOUSE_CENTER.z - MELAHAT_DOOR_WIDTH * 0.5,
  maxZ: MELAHAT_HOUSE_CENTER.z + MELAHAT_DOOR_WIDTH * 0.5,
  label: 'house_south_door_leaf',
};

export function isPlayerInMelahatDoorThreshold(
  worldX: number,
  worldZ: number,
  radius = 0.42,
  pad = 0.08,
): boolean {
  const margin = radius + pad;
  return (
    worldX + margin > MELAHAT_DOOR_COLLIDER.minX &&
    worldX - margin < MELAHAT_DOOR_COLLIDER.maxX &&
    worldZ + margin > MELAHAT_DOOR_COLLIDER.minZ &&
    worldZ - margin < MELAHAT_DOOR_COLLIDER.maxZ
  );
}

export function isNearMelahatDoor(worldX: number, worldZ: number, floor: MelahatFloor): boolean {
  if (floor !== 0) return false;
  const { lx, lz } = toMelahatLocal(worldX, worldZ);
  return (
    Math.hypot(lx - MELAHAT_DOOR_HANDLE_LOCAL.x, lz - MELAHAT_DOOR_HANDLE_LOCAL.z) <=
    MELAHAT_DOOR_INTERACT_RADIUS
  );
}

/**
 * Couples outdoor storm/rain muffling and indoor stove crackle directly to door openness.
 * Closing the door indoors noticeably hushes rain/wind and brings the wood stove forward.
 */
export function computeMelahatAudioMix(
  insideHouse: boolean,
  doorOpenAmount: number,
  nearPorch: boolean,
  baseStormLevel: number,
  baseHearthLevel: number,
): { stormLevel: number; hearthLevel: number } {
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const open = clamp01(doorOpenAmount);
  const stormBase = clamp01(baseStormLevel);
  const hearthBase = clamp01(baseHearthLevel);

  if (insideHouse) {
    // Closed door (open=0): deep muffling (0.11) + full stove presence (0.95)
    // Open door (open=1): wind/rain spills back in (0.38) + hearth recedes slightly (0.62)
    return {
      stormLevel: 0.11 + open * 0.27,
      hearthLevel: 0.95 - open * 0.33,
    };
  }

  // Outside: opening the door near the porch lets a soft hint of stove warmth leak out
  const porchHearthLeak = nearPorch ? hearthBase * (0.28 + open * 0.72) : hearthBase;
  return {
    stormLevel: stormBase,
    hearthLevel: clamp01(porchHearthLeak),
  };
}

/** Ground-floor resting divan anchor & interaction zone (zero survival meters/timers/penalties). */
export const MELAHAT_DIVAN_SIT_LOCAL = { x: -2.02, z: 0.52 } as const;
export const MELAHAT_DIVAN_STAND_LOCAL = { x: -1.18, z: 0.52 } as const;
export const MELAHAT_DIVAN_INTERACT_RADIUS = 1.65;

export function isNearMelahatDivan(worldX: number, worldZ: number, floor: MelahatFloor): boolean {
  if (floor !== 0) return false;
  const { lx, lz } = toMelahatLocal(worldX, worldZ);
  return (
    Math.hypot(lx - MELAHAT_DIVAN_STAND_LOCAL.x, lz - MELAHAT_DIVAN_STAND_LOCAL.z) <=
    MELAHAT_DIVAN_INTERACT_RADIUS
  );
}

/** Melahat NPC interaction zone and calm, non-spoiler dialogue lines. */
export const MELAHAT_FIGURE_LOCAL = { x: 0.55, z: -1.65 } as const;
export const MELAHAT_TALK_RADIUS = 2.65;

export const MELAHAT_OPENING_DIALOGUE_LINES: readonly string[] = [
  'Işıkta kaldın… Gel, sobanın yanına geç. Üşümüşsün.',
  'Elektrikler kesildi ama odun sobası yanıyor; yağ lambalarını da açık bıraktım. Kapıyı kapatınca rüzgâr biraz kesilir.',
  'İstersen divanda biraz oturup nefeslen. Kendini hazır hissedince mahalleye çıkarsın.',
];

export const MELAHAT_REVISIT_LINES: readonly string[] = [
  'Hoş geldin. Soba hâlâ ılık; rüzgâr dinene kadar burada durabilirsin.',
  'Kapıyı çekmeyi unutma, gece serinliği içeri doluyor.',
];

export function isNearMelahatFigure(worldX: number, worldZ: number, floor: MelahatFloor): boolean {
  if (floor !== 0) return false;
  const { lx, lz } = toMelahatLocal(worldX, worldZ);
  return (
    Math.hypot(lx - MELAHAT_FIGURE_LOCAL.x, lz - MELAHAT_FIGURE_LOCAL.z) <= MELAHAT_TALK_RADIUS
  );
}

export interface MelahatWallVisibility {
  north: boolean;
  south: boolean;
  east: boolean;
  west: boolean;
}

/**
 * Shared single-wall cutaway decision used by both ground-floor and upper-floor walls.
 * Hides only the single exterior wall facing the portrait camera while inside.
 */
export function getMelahatWallCutawayVisibility(
  insideHouse: boolean,
  cameraOffsetX: number,
  cameraOffsetZ: number,
): MelahatWallVisibility {
  if (!insideHouse) {
    return { north: true, south: true, east: true, west: true };
  }
  const hideNS = Math.abs(cameraOffsetZ) >= Math.abs(cameraOffsetX);
  return {
    north: !(hideNS && cameraOffsetZ < 0),
    south: !(hideNS && cameraOffsetZ >= 0),
    east: !(!hideNS && cameraOffsetX >= 0),
    west: !(!hideNS && cameraOffsetX < 0),
  };
}

