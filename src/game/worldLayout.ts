import { MELAHAT_GROUND_PROPS, MELAHAT_HOUSE_CENTER, propBoxToCollider } from './melahatHouse';
import { AabbCollider, Point2D, StreetBounds } from './types';

export type ZoneId =
  | 'street'
  | 'house'
  | 'locked_house_interior'
  | 'house_south'
  | 'house_north'
  | 'house_west'
  | 'pier'
  | 'pier_end'
  | 'north_yard'
  | 'south_plaza'
  | 'lighthouse';

export interface WalkableZone {
  id: ZoneId;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleDef {
  id: string;
  kind:
    | 'locked_house'
    | 'house_wall'
    | 'fallen_planks'
    | 'rubble'
    | 'broken_fence'
    | 'crates'
    | 'barrels'
    | 'rope_pile'
    | 'net_pile'
    | 'beached_boat'
    | 'generator'
    | 'street_lamp'
    | 'pier_lamp'
    | 'utility_pole'
    | 'pier_bollard'
    | 'pier_crates'
    | 'storage_shed'
    | 'cable_spool'
    | 'coastal_bench'
    | 'interior_furniture'
    | 'interior_stove'
    | 'npc_figure'
    | 'lighthouse_stair';
  collider: AabbCollider;
  /** Optional center/dimensions for building matching visual geometry */
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  blocksCamera: boolean;
}

export interface EnterableHouseSpec {
  id: 'locked_house' | 'house_south' | 'house_north' | 'house_west';
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  wallThickness: number;
  doorWidth: number;
  wallTint: string;
  withSpill: boolean;
  interiorBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const ENTERABLE_HOUSE_SPECS: readonly EnterableHouseSpec[] = [
  {
    id: 'locked_house',
    label: 'Kilitli Ev',
    x: -12.0,
    z: -5.0,
    width: 5.2,
    depth: 6.4,
    height: 4.6,
    wallThickness: 0.36,
    doorWidth: 1.7,
    wallTint: '#6b808d',
    withSpill: false,
    interiorBounds: { minX: -14.24, maxX: -9.76, minZ: -7.84, maxZ: -2.16 },
  },
  {
    id: 'house_south',
    label: 'Güney Evi',
    x: -13.4,
    z: 12.0,
    width: 6.2,
    depth: 7.2,
    height: 5.2,
    wallThickness: 0.36,
    doorWidth: 1.7,
    wallTint: '#627885',
    withSpill: true,
    interiorBounds: { minX: -16.14, maxX: -10.66, minZ: 8.76, maxZ: 15.24 },
  },
  {
    id: 'house_north',
    label: 'Kuzey Evi',
    x: -24.2,
    z: -23.8,
    width: 6.4,
    depth: 6.6,
    height: 5.0,
    wallThickness: 0.36,
    doorWidth: 1.7,
    wallTint: '#5a6f7c',
    withSpill: true,
    interiorBounds: { minX: -27.04, maxX: -21.36, minZ: -26.74, maxZ: -20.86 },
  },
  {
    id: 'house_west',
    label: 'Batı Evi',
    x: -31.2,
    z: -5.0,
    width: 6.6,
    depth: 8.2,
    height: 6.0,
    wallThickness: 0.36,
    doorWidth: 1.7,
    wallTint: '#566c7a',
    withSpill: false,
    interiorBounds: { minX: -34.14, maxX: -28.26, minZ: -8.74, maxZ: -1.26 },
  },
];

export interface InteriorBounds2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Small doorway hysteresis buffer (meters) preventing roof cutaway and interior
 * light flicker when the player stands or moves slightly along a doorway seam.
 */
export const INTERIOR_ENTER_MARGIN = 0.08;
export const INTERIOR_EXIT_MARGIN = 0.24;

export function getEnterableHouseSpec(id: EnterableHouseSpec['id']): EnterableHouseSpec | null {
  return ENTERABLE_HOUSE_SPECS.find((s) => s.id === id) ?? null;
}

/**
 * Evaluates whether the player should be treated as inside an interior volume
 * using a symmetric-axis hysteresis buffer around the doorway/wall inner bounds.
 */
export function evaluateInteriorHysteresis(
  x: number,
  z: number,
  bounds: InteriorBounds2D,
  wasInside: boolean,
  enterMargin = INTERIOR_ENTER_MARGIN,
  exitMargin = INTERIOR_EXIT_MARGIN,
): boolean {
  if (wasInside) {
    return (
      x >= bounds.minX - exitMargin &&
      x <= bounds.maxX + exitMargin &&
      z >= bounds.minZ - exitMargin &&
      z <= bounds.maxZ + exitMargin
    );
  }
  return (
    x >= bounds.minX + enterMargin &&
    x <= bounds.maxX - enterMargin &&
    z >= bounds.minZ + enterMargin &&
    z <= bounds.maxZ - enterMargin
  );
}

export interface BuildingWallVisibility {
  north: boolean;
  south: boolean;
  east: boolean;
  west: boolean;
}

/**
 * Generalized exterior wall cutaway decision for every enterable building
 * (locked house, Melahat's two-story house, north/west houses, and lighthouse).
 * - Outside: all four walls stay visible.
 * - Inside: any exterior wall lying between the player and the camera hides.
 * - Corner view: viewing diagonally across a corner hides BOTH adjacent walls.
 * - Angular hysteresis (`enterAxis` > `exitAxis`) prevents edge flicker.
 */
export function getBuildingWallCutawayVisibility(
  insideBuilding: boolean,
  playerPos: Point2D,
  cameraPos: Point2D,
  buildingBounds: InteriorBounds2D,
  prev?: BuildingWallVisibility,
  out?: BuildingWallVisibility,
): BuildingWallVisibility {
  const target = out ?? { north: true, south: true, east: true, west: true };
  if (!insideBuilding) {
    target.north = true;
    target.south = true;
    target.east = true;
    target.west = true;
    return target;
  }

  const dx = cameraPos.x - playerPos.x;
  const dz = cameraPos.z - playerPos.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) {
    if (prev) {
      target.north = prev.north;
      target.south = prev.south;
      target.east = prev.east;
      target.west = prev.west;
    } else {
      target.north = true;
      target.south = true;
      target.east = true;
      target.west = true;
    }
    return target;
  }

  const dirX = dx / len;
  const dirZ = dz / len;
  const enterAxis = 0.34;
  const exitAxis = 0.24;

  const evalWall = (
    wasVisible: boolean | undefined,
    cameraOutsideSide: boolean,
    axisComponent: number,
  ): boolean => {
    if (!cameraOutsideSide) return true;
    const threshold = wasVisible === false ? exitAxis : enterAxis;
    return axisComponent < threshold;
  };

  const north = evalWall(prev?.north, cameraPos.z < buildingBounds.minZ, -dirZ);
  const south = evalWall(prev?.south, cameraPos.z > buildingBounds.maxZ, dirZ);
  const west = evalWall(prev?.west, cameraPos.x < buildingBounds.minX, -dirX);
  const east = evalWall(prev?.east, cameraPos.x > buildingBounds.maxX, dirX);
  target.north = north;
  target.south = south;
  target.east = east;
  target.west = west;
  return target;
}

export const LIGHTHOUSE_CENTER: Point2D = { x: 38.8, z: -7.2 };
export const LIGHTHOUSE_ROOM_HALF = 2.65;
export const LIGHTHOUSE_INTERIOR_BOUNDS: InteriorBounds2D = {
  minX: LIGHTHOUSE_CENTER.x - LIGHTHOUSE_ROOM_HALF + 0.36,
  maxX: LIGHTHOUSE_CENTER.x + LIGHTHOUSE_ROOM_HALF - 0.36,
  minZ: LIGHTHOUSE_CENTER.z - LIGHTHOUSE_ROOM_HALF + 0.36,
  maxZ: LIGHTHOUSE_CENTER.z + LIGHTHOUSE_ROOM_HALF - 0.36,
};

export const WORLD_BOUNDS: StreetBounds = {
  minX: -34.5,
  maxX: 42.2,
  minZ: -28.5,
  maxZ: 25.0,
};

/**
 * Seamlessly connected walkable coastal zones covering streets, yards, pier,
 * outer pier platform, stone causeway, lighthouse headland, and all 4 enterable houses.
 */
export const WALKABLE_ZONES: WalkableZone[] = [
  {
    id: 'street',
    label: 'Sahil Sokağı',
    minX: -5.8,
    maxX: 5.2,
    minZ: -28.5,
    maxZ: 25.0,
  },
  {
    id: 'house',
    label: 'Kilitli Ev ve Arka Bahçe',
    minX: -25.2,
    maxX: -5.7, // slight overlap with street so transition has zero seam gap
    minZ: -18.2,
    maxZ: 6.8,
  },
  {
    id: 'pier',
    label: 'İskele',
    minX: 5.1, // slight overlap with street so transition has zero seam gap
    minZ: -9.5,
    maxX: 22.8,
    maxZ: -4.9,
  },
  {
    id: 'pier_end',
    label: 'İskele Ucu Meydanı',
    minX: 22.5, // overlaps pier neck cleanly
    maxX: 32.0,
    minZ: -12.0,
    maxZ: -2.4,
  },
  {
    id: 'north_yard',
    label: 'Kuzey Balıkçı Meydanı',
    minX: -18.5,
    maxX: 5.2, // overlaps street and house north edge cleanly
    minZ: -28.5,
    maxZ: -18.0,
  },
  {
    id: 'south_plaza',
    label: 'Güney Sahil Meydanı',
    minX: -16.2,
    maxX: 5.2, // overlaps street south edge cleanly
    minZ: 16.8,
    maxZ: 25.0,
  },
  // Entryway paths + enterable house interiors (placed after exterior zones for getZoneAt priority)
  {
    id: 'locked_house_interior',
    label: 'Kilitli Ev',
    minX: -14.3,
    maxX: -9.6,
    minZ: -7.9,
    maxZ: -2.1,
  },
  {
    id: 'house_south',
    label: 'Güney Evi',
    minX: -10.5,
    maxX: -5.6,
    minZ: 10.6,
    maxZ: 13.4,
  },
  {
    id: 'house_south',
    label: 'Güney Evi',
    minX: -16.3,
    maxX: -10.35,
    minZ: 8.6,
    maxZ: 15.4,
  },
  {
    id: 'house_north',
    label: 'Kuzey Evi',
    minX: -21.2,
    maxX: -18.3,
    minZ: -25.1,
    maxZ: -22.5,
  },
  {
    id: 'house_north',
    label: 'Kuzey Evi',
    minX: -27.2,
    maxX: -21.05,
    minZ: -26.9,
    maxZ: -20.7,
  },
  {
    id: 'house_west',
    label: 'Batı Evi',
    minX: -28.1,
    maxX: -25.0,
    minZ: -6.4,
    maxZ: -3.6,
  },
  {
    id: 'house_west',
    label: 'Batı Evi',
    minX: -34.3,
    maxX: -27.95,
    minZ: -8.9,
    maxZ: -1.1,
  },
  // Stone breakwater causeway + rocky island headland + enterable lighthouse room
  {
    id: 'lighthouse',
    label: 'Deniz Feneri',
    minX: 31.8,
    maxX: 36.2,
    minZ: -8.8,
    maxZ: -5.6,
  },
  {
    id: 'lighthouse',
    label: 'Deniz Feneri',
    minX: 35.6,
    maxX: 42.0,
    minZ: -10.8,
    maxZ: -3.6,
  },
];

export const PLAYER_SPAWN: Point2D = { x: 0.0, z: 12.2 };
export const GENERATOR_POS: Point2D = { x: -4.2, z: -15.3 };
export const HERO_STREETLAMP_POS: Point2D = { x: 2.55, z: -15.9 };
export const LOCKED_HOUSE_CENTER: Point2D = { x: -12.0, z: -5.0 };

export const SECONDARY_STREETLAMP_POSITIONS: Point2D[] = [
  { x: 4.55, z: 9.8 },
  { x: 4.55, z: -1.2 },
  { x: 4.55, z: 21.8 },
  { x: 4.55, z: -24.8 },
];

export const UTILITY_POLE_POSITIONS: readonly Point2D[] = [
  { x: -5.45, z: 11.4 },
  { x: -5.45, z: -1.2 },
  { x: -5.45, z: -15.4 },
];

export const SHORELINE_BOLLARD_Z: readonly number[] = [23.2, 14.5, 8.6, -12.0, -18.0, -24.5];
export const SHORELINE_BOLLARD_X = 5.45;

export const LIGHTHOUSE_CAUSEWAY_BOLLARD_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-5.8, -1.52],
  [-5.8, 1.52],
  [-3.7, -1.52],
  [-3.7, 1.52],
];

export const PIER_DECK_BOLLARD_POSITIONS: ReadonlyArray<Point2D> = [
  { x: 22.4, z: -8.8 },
  { x: 22.4, z: -5.6 },
  { x: 31.6, z: -10.4 },
  { x: 31.6, z: -4.0 },
];

/** Single source of truth for stylized coastal trees strictly outside walkable zones. */
export const COASTAL_TREE_SPECS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-8.4, 15.2, 1.05, 1.0],
  [-8.8, 7.8, 0.92, 2.3],
  [-27.2, 4.8, 1.15, 3.1],
  [-27.4, -12.5, 1.08, 4.2],
  [-23.2, -19.8, 0.98, 5.4],
  [-20.8, -28.0, 1.12, 6.0],
  [-18.2, 23.2, 1.06, 6.6],
  [-11.8, 26.8, 0.96, 7.4],
  [6.9, -15.4, 0.88, 7.1],
  [6.9, -26.8, 1.02, 7.9],
  [6.7, 13.0, 0.95, 8.3],
  [6.8, 22.8, 0.98, 9.1],
];

export const PIER_LAMP_POSITIONS: Point2D[] = [
  { x: 9.4, z: -9.25 },
  { x: 15.6, z: -5.15 },
  { x: 21.8, z: -7.2 },
  { x: 30.8, z: -10.8 },
  { x: 30.8, z: -3.6 },
];

export const ROUTE_NODE_DEFS = [
  { seq: 0, id: 'node_1_start', label: 'İskele Bağlantısı', x: 10.65, z: -8.75 },
  { seq: 1, id: 'node_2_detour', label: 'Ev Duvarı Bağlantısı', x: -10.35, z: -0.95 },
  { seq: 2, id: 'node_3_generator', label: 'Yol Kenarı Kutusu', x: -3.25, z: -7.8 },
] as const;

function buildHollowEastDoorWalls(
  prefix: string,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  height: number,
  wallT: number,
  doorWidth: number,
): ObstacleDef[] {
  const minX = cx - width * 0.5;
  const maxX = cx + width * 0.5;
  const minZ = cz - depth * 0.5;
  const maxZ = cz + depth * 0.5;
  const doorHalf = doorWidth * 0.5;
  const doorMinZ = cz - doorHalf;
  const doorMaxZ = cz + doorHalf;
  const sideSegDepth = doorMinZ - (minZ + wallT);

  return [
    {
      id: `${prefix}_wall_n`,
      kind: 'house_wall',
      x: cx,
      z: minZ + wallT * 0.5,
      width,
      depth: wallT,
      height,
      blocksCamera: true,
      collider: { minX, maxX, minZ, maxZ: minZ + wallT, label: `${prefix}_wall_n` },
    },
    {
      id: `${prefix}_wall_s`,
      kind: 'house_wall',
      x: cx,
      z: maxZ - wallT * 0.5,
      width,
      depth: wallT,
      height,
      blocksCamera: true,
      collider: { minX, maxX, minZ: maxZ - wallT, maxZ, label: `${prefix}_wall_s` },
    },
    {
      id: `${prefix}_wall_w`,
      kind: 'house_wall',
      x: minX + wallT * 0.5,
      z: cz,
      width: wallT,
      depth: depth - wallT * 2,
      height,
      blocksCamera: true,
      collider: { minX, maxX: minX + wallT, minZ: minZ + wallT, maxZ: maxZ - wallT, label: `${prefix}_wall_w` },
    },
    {
      id: `${prefix}_wall_en`,
      kind: 'house_wall',
      x: maxX - wallT * 0.5,
      z: minZ + wallT + sideSegDepth * 0.5,
      width: wallT,
      depth: sideSegDepth,
      height,
      blocksCamera: true,
      collider: { minX: maxX - wallT, maxX, minZ: minZ + wallT, maxZ: doorMinZ, label: `${prefix}_wall_en` },
    },
    {
      id: `${prefix}_wall_es`,
      kind: 'house_wall',
      x: maxX - wallT * 0.5,
      z: maxZ - wallT - sideSegDepth * 0.5,
      width: wallT,
      depth: sideSegDepth,
      height,
      blocksCamera: true,
      collider: { minX: maxX - wallT, maxX, minZ: doorMaxZ, maxZ: maxZ - wallT, label: `${prefix}_wall_es` },
    },
  ];
}

function buildLighthouseWalls(): ObstacleDef[] {
  const cx = LIGHTHOUSE_CENTER.x;
  const cz = LIGHTHOUSE_CENTER.z;
  const r = LIGHTHOUSE_ROOM_HALF;
  const wallT = 0.36;
  const doorHalf = 0.85;
  const minX = cx - r;
  const maxX = cx + r;
  const minZ = cz - r;
  const maxZ = cz + r;
  const doorMinZ = cz - doorHalf;
  const doorMaxZ = cz + doorHalf;

  return [
    {
      id: 'lighthouse_wall_n',
      kind: 'house_wall',
      x: cx,
      z: minZ + wallT * 0.5,
      width: r * 2,
      depth: wallT,
      height: 4.5,
      blocksCamera: true,
      collider: { minX, maxX, minZ, maxZ: minZ + wallT, label: 'lighthouse_wall_n' },
    },
    {
      id: 'lighthouse_wall_s',
      kind: 'house_wall',
      x: cx,
      z: maxZ - wallT * 0.5,
      width: r * 2,
      depth: wallT,
      height: 4.5,
      blocksCamera: true,
      collider: { minX, maxX, minZ: maxZ - wallT, maxZ, label: 'lighthouse_wall_s' },
    },
    {
      id: 'lighthouse_wall_e',
      kind: 'house_wall',
      x: maxX - wallT * 0.5,
      z: cz,
      width: wallT,
      depth: r * 2 - wallT * 2,
      height: 4.5,
      blocksCamera: true,
      collider: { minX: maxX - wallT, maxX, minZ: minZ + wallT, maxZ: maxZ - wallT, label: 'lighthouse_wall_e' },
    },
    {
      id: 'lighthouse_wall_wn',
      kind: 'house_wall',
      x: minX + wallT * 0.5,
      z: (minZ + wallT + doorMinZ) * 0.5,
      width: wallT,
      depth: doorMinZ - (minZ + wallT),
      height: 4.5,
      blocksCamera: true,
      collider: { minX, maxX: minX + wallT, minZ: minZ + wallT, maxZ: doorMinZ, label: 'lighthouse_wall_wn' },
    },
    {
      id: 'lighthouse_wall_ws',
      kind: 'house_wall',
      x: minX + wallT * 0.5,
      z: (doorMaxZ + maxZ - wallT) * 0.5,
      width: wallT,
      depth: maxZ - wallT - doorMaxZ,
      height: 4.5,
      blocksCamera: true,
      collider: { minX, maxX: minX + wallT, minZ: doorMaxZ, maxZ: maxZ - wallT, label: 'lighthouse_wall_ws' },
    },
  ];
}

function buildHouseInteriorObstacles(h: EnterableHouseSpec): ObstacleDef[] {
  const tableX = h.x - h.width * 0.5 + 1.05;
  const tableZ = h.z - h.depth * 0.22;
  const chestX = h.x - h.width * 0.5 + 0.9;
  const chestZ = h.z + h.depth * 0.5 - 1.15;
  const shelfX = h.x - 0.2;
  const shelfZ = h.z - h.depth * 0.5 + 0.62;

  return [
    {
      id: `${h.id}_table`,
      kind: 'interior_furniture',
      x: tableX,
      z: tableZ,
      width: 0.88,
      depth: 1.5,
      height: 0.82,
      blocksCamera: false,
      collider: {
        minX: tableX - 0.44,
        maxX: tableX + 0.44,
        minZ: tableZ - 0.75,
        maxZ: tableZ + 0.75,
        label: `${h.id}_table`,
      },
    },
    {
      id: `${h.id}_chest`,
      kind: 'interior_furniture',
      x: chestX,
      z: chestZ,
      width: 0.75,
      depth: 1.1,
      height: 0.52,
      blocksCamera: false,
      collider: {
        minX: chestX - 0.375,
        maxX: chestX + 0.375,
        minZ: chestZ - 0.55,
        maxZ: chestZ + 0.55,
        label: `${h.id}_chest`,
      },
    },
    {
      id: `${h.id}_shelf`,
      kind: 'interior_furniture',
      x: shelfX,
      z: shelfZ,
      width: 1.45,
      depth: 0.42,
      height: 1.85,
      blocksCamera: false,
      collider: {
        minX: shelfX - 0.725,
        maxX: shelfX + 0.725,
        minZ: shelfZ - 0.21,
        maxZ: shelfZ + 0.21,
        label: `${h.id}_shelf`,
      },
    },
  ];
}

function buildMelahatHavenInteriorObstacles(): ObstacleDef[] {
  return MELAHAT_GROUND_PROPS.map((prop) => ({
    id: prop.id,
    kind: prop.kind,
    x: MELAHAT_HOUSE_CENTER.x + prop.localX,
    z: MELAHAT_HOUSE_CENTER.z + prop.localZ,
    width: prop.width,
    depth: prop.depth,
    height: prop.height,
    blocksCamera: false,
    collider: propBoxToCollider(prop),
  }));
}

function buildLighthouseInteriorObstacles(): ObstacleDef[] {
  // Exact footprints matching createLighthouse watchroom furniture (models.ts)
  const deskX = LIGHTHOUSE_CENTER.x + 1.5;
  const deskZ = LIGHTHOUSE_CENTER.z - 1.25;
  const stairX = LIGHTHOUSE_CENTER.x + 1.62;
  const stairZ = LIGHTHOUSE_CENTER.z + 1.55;
  const stairR = 0.58;

  return [
    {
      id: 'lighthouse_desk',
      kind: 'interior_furniture',
      x: deskX,
      z: deskZ,
      width: 0.85,
      depth: 1.55,
      height: 0.85,
      blocksCamera: false,
      collider: {
        minX: deskX - 0.425,
        maxX: deskX + 0.425,
        minZ: deskZ - 0.775,
        maxZ: deskZ + 0.775,
        label: 'lighthouse_desk',
      },
    },
    {
      id: 'lighthouse_stair_core',
      kind: 'lighthouse_stair',
      x: stairX,
      z: stairZ,
      width: stairR * 2,
      depth: stairR * 2,
      height: 4.0,
      blocksCamera: false,
      collider: {
        minX: stairX - stairR,
        maxX: stairX + stairR,
        minZ: stairZ - stairR,
        maxZ: stairZ + stairR,
        label: 'lighthouse_stair_core',
      },
    },
  ];
}

/**
 * Single source of truth for static solid obstacles.
 * Every collider tightly matches its visual geometry; no random invisible walls.
 */
export const WORLD_OBSTACLES: ObstacleDef[] = [
  // Hollow enterable wall segments for all 4 neighborhood houses + lighthouse
  ...ENTERABLE_HOUSE_SPECS.flatMap((h) =>
    buildHollowEastDoorWalls(h.id, h.x, h.z, h.width, h.depth, h.height, h.wallThickness, h.doorWidth),
  ),
  ...buildLighthouseWalls(),
  // Interior furniture: generic shell layout for other 3 houses; bespoke two-story ground layout for house_south
  ...ENTERABLE_HOUSE_SPECS.filter((h) => h.id !== 'house_south').flatMap((h) =>
    buildHouseInteriorObstacles(h),
  ),
  ...buildMelahatHavenInteriorObstacles(),
  ...buildLighthouseInteriorObstacles(),
  // Compact sheltered generator in the north-west technical alcove beside the utility pole
  {
    id: 'generator',
    kind: 'generator',
    x: GENERATOR_POS.x,
    z: GENERATOR_POS.z,
    width: 1.46,
    depth: 1.1,
    height: 1.78,
    blocksCamera: false,
    collider: {
      minX: GENERATOR_POS.x - 0.73,
      maxX: GENERATOR_POS.x + 0.73,
      minZ: GENERATOR_POS.z - 0.55,
      maxZ: GENERATOR_POS.z + 0.55,
      label: 'generator',
    },
  },
  // Hero street lamp
  {
    id: 'street_lamp_hero',
    kind: 'street_lamp',
    x: HERO_STREETLAMP_POS.x,
    z: HERO_STREETLAMP_POS.z,
    width: 0.75,
    depth: 0.75,
    height: 6.0,
    blocksCamera: false,
    collider: {
      minX: HERO_STREETLAMP_POS.x - 0.38,
      maxX: HERO_STREETLAMP_POS.x + 0.38,
      minZ: HERO_STREETLAMP_POS.z - 0.38,
      maxZ: HERO_STREETLAMP_POS.z + 0.38,
      label: 'street_lamp_hero',
    },
  },
  // Natural storm-aftermath detour on the street
  {
    id: 'fallen_planks_street',
    kind: 'fallen_planks',
    x: -2.4,
    z: -2.2,
    width: 3.1,
    depth: 0.9,
    height: 1.25,
    blocksCamera: false,
    collider: { minX: -3.95, maxX: -0.85, minZ: -2.65, maxZ: -1.75, label: 'fallen_planks_street' },
  },
  // Street curb rubble & storm crates (flanking, never blocking main lanes)
  {
    id: 'rubble_street_sw',
    kind: 'rubble',
    x: -4.75,
    z: 7.4,
    width: 1.5,
    depth: 1.6,
    height: 0.95,
    blocksCamera: false,
    collider: { minX: -5.5, maxX: -4.0, minZ: 6.6, maxZ: 8.2, label: 'rubble_street_sw' },
  },
  {
    id: 'barrels_street_north',
    kind: 'barrels',
    x: -4.65,
    z: -17.4,
    width: 1.35,
    depth: 1.25,
    height: 1.0,
    blocksCamera: false,
    collider: { minX: -5.32, maxX: -3.98, minZ: -18.02, maxZ: -16.78, label: 'barrels_street_north' },
  },
  {
    id: 'crates_street_east_south',
    kind: 'crates',
    x: 4.45,
    z: 12.6,
    width: 1.05,
    depth: 1.15,
    height: 0.85,
    blocksCamera: false,
    collider: { minX: 3.92, maxX: 4.98, minZ: 12.02, maxZ: 13.18, label: 'crates_street_east_south' },
  },
  // Broken fences framing the courtyard opening (leaving wide open gate z=-10.2..1.6)
  {
    id: 'fence_courtyard_south',
    kind: 'broken_fence',
    x: -5.85,
    z: 2.95,
    width: 0.45,
    depth: 1.9,
    height: 1.25,
    blocksCamera: false,
    collider: { minX: -6.08, maxX: -5.62, minZ: 2.0, maxZ: 3.9, label: 'fence_courtyard_south' },
  },
  {
    id: 'fence_courtyard_north',
    kind: 'broken_fence',
    x: -5.85,
    z: -12.65,
    width: 0.45,
    depth: 2.2,
    height: 1.25,
    blocksCamera: false,
    collider: { minX: -6.08, maxX: -5.62, minZ: -13.75, maxZ: -11.55, label: 'fence_courtyard_north' },
  },
  // House courtyard & expanded western back-garden props (keeping wide clear walking paths)
  {
    id: 'crates_house_south',
    kind: 'crates',
    x: -11.2,
    z: 1.9,
    width: 1.35,
    depth: 1.1,
    height: 0.9,
    blocksCamera: false,
    collider: { minX: -11.88, maxX: -10.52, minZ: 1.35, maxZ: 2.45, label: 'crates_house_south' },
  },
  {
    id: 'rope_house_west',
    kind: 'rope_pile',
    x: -16.8,
    z: -7.4,
    width: 1.1,
    depth: 1.2,
    height: 0.65,
    blocksCamera: false,
    collider: { minX: -17.35, maxX: -16.25, minZ: -8.0, maxZ: -6.8, label: 'rope_house_west' },
  },
  {
    id: 'barrels_house_north',
    kind: 'barrels',
    x: -13.4,
    z: -12.4,
    width: 1.3,
    depth: 1.1,
    height: 0.95,
    blocksCamera: false,
    collider: { minX: -14.05, maxX: -12.75, minZ: -12.95, maxZ: -11.85, label: 'barrels_house_north' },
  },
  {
    id: 'bench_house_garden',
    kind: 'coastal_bench',
    x: -23.6,
    z: -0.6,
    width: 0.72,
    depth: 2.1,
    height: 0.85,
    blocksCamera: false,
    collider: { minX: -23.96, maxX: -23.24, minZ: -1.65, maxZ: 0.45, label: 'bench_house_garden' },
  },
  {
    id: 'rubble_garden_nw',
    kind: 'rubble',
    x: -23.4,
    z: -15.4,
    width: 1.8,
    depth: 1.6,
    height: 0.92,
    blocksCamera: false,
    collider: { minX: -24.3, maxX: -22.5, minZ: -16.2, maxZ: -14.6, label: 'rubble_garden_nw' },
  },
  {
    id: 'crates_garden_sw',
    kind: 'crates',
    x: -21.8,
    z: 4.8,
    width: 1.4,
    depth: 1.15,
    height: 0.9,
    blocksCamera: false,
    collider: { minX: -22.5, maxX: -21.1, minZ: 4.22, maxZ: 5.38, label: 'crates_garden_sw' },
  },
  // North Fisherman's Depot Yard props
  {
    id: 'storage_shed_north',
    kind: 'storage_shed',
    x: -15.6,
    z: -26.2,
    width: 3.4,
    depth: 2.6,
    height: 2.7,
    blocksCamera: true,
    collider: { minX: -17.3, maxX: -13.9, minZ: -27.5, maxZ: -24.9, label: 'storage_shed_north' },
  },
  {
    id: 'cable_spool_north',
    kind: 'cable_spool',
    x: -9.8,
    z: -23.4,
    width: 1.35,
    depth: 1.35,
    height: 1.25,
    blocksCamera: false,
    collider: { minX: -10.48, maxX: -9.12, minZ: -24.08, maxZ: -22.72, label: 'cable_spool_north' },
  },
  {
    id: 'barrels_north_seawall',
    kind: 'barrels',
    x: -1.6,
    z: -26.8,
    width: 1.4,
    depth: 1.2,
    height: 0.95,
    blocksCamera: false,
    collider: { minX: -2.3, maxX: -0.9, minZ: -27.4, maxZ: -26.2, label: 'barrels_north_seawall' },
  },
  {
    id: 'net_north_yard',
    kind: 'net_pile',
    x: -6.4,
    z: -26.6,
    width: 1.7,
    depth: 1.0,
    height: 0.72,
    blocksCamera: false,
    collider: { minX: -7.25, maxX: -5.55, minZ: -27.1, maxZ: -26.1, label: 'net_north_yard' },
  },
  // South Coastal Plaza props
  {
    id: 'bench_south_plaza',
    kind: 'coastal_bench',
    x: -1.8,
    z: 23.4,
    width: 2.1,
    depth: 0.72,
    height: 0.85,
    blocksCamera: false,
    collider: { minX: -2.85, maxX: -0.75, minZ: 23.04, maxZ: 23.76, label: 'bench_south_plaza' },
  },
  {
    id: 'crates_south_plaza',
    kind: 'crates',
    x: -14.0,
    z: 23.2,
    width: 1.45,
    depth: 1.15,
    height: 0.9,
    blocksCamera: false,
    collider: { minX: -14.72, maxX: -13.28, minZ: 22.62, maxZ: 23.78, label: 'crates_south_plaza' },
  },
  {
    id: 'rubble_south_plaza',
    kind: 'rubble',
    x: -13.8,
    z: 18.2,
    width: 1.5,
    depth: 1.4,
    height: 0.88,
    blocksCamera: false,
    collider: { minX: -14.55, maxX: -13.05, minZ: 17.5, maxZ: 18.9, label: 'rubble_south_plaza' },
  },
  // Grounded 20 m Karadeniz fishing taka resting on coastal rocks south of the pier
  {
    id: 'beached_boat_shore',
    kind: 'beached_boat',
    x: 13.0,
    z: 9.2,
    width: 6.4,
    depth: 20.0,
    height: 7.0,
    blocksCamera: false,
    collider: { minX: 9.8, maxX: 16.2, minZ: -0.8, maxZ: 19.2, label: 'beached_boat_shore' },
  },
  // Pier stored gear tucked cleanly against railings (leaving > 2.8m center deck)
  {
    id: 'pier_crates_north',
    kind: 'pier_crates',
    x: 12.2,
    z: -8.85,
    width: 1.6,
    depth: 0.95,
    height: 0.95,
    blocksCamera: false,
    collider: { minX: 11.4, maxX: 13.0, minZ: -9.32, maxZ: -8.38, label: 'pier_crates_north' },
  },
  {
    id: 'pier_net_south',
    kind: 'net_pile',
    x: 18.2,
    z: -5.55,
    width: 1.8,
    depth: 0.95,
    height: 0.72,
    blocksCamera: false,
    collider: { minX: 17.3, maxX: 19.1, minZ: -6.02, maxZ: -5.08, label: 'pier_net_south' },
  },
  // Outer Pier End deck props tucked along edges
  {
    id: 'cable_spool_pier_end',
    kind: 'cable_spool',
    x: 25.4,
    z: -10.6,
    width: 1.25,
    depth: 1.25,
    height: 1.15,
    blocksCamera: false,
    collider: { minX: 24.78, maxX: 26.02, minZ: -11.22, maxZ: -9.98, label: 'cable_spool_pier_end' },
  },
  {
    id: 'pier_crates_end_south',
    kind: 'pier_crates',
    x: 27.6,
    z: -3.55,
    width: 1.65,
    depth: 0.95,
    height: 0.92,
    blocksCamera: false,
    collider: { minX: 26.78, maxX: 28.42, minZ: -4.02, maxZ: -3.08, label: 'pier_crates_end_south' },
  },
  // Secondary street & pier lamp posts (tight post colliders)
  {
    id: 'street_lamp_se',
    kind: 'street_lamp',
    x: SECONDARY_STREETLAMP_POSITIONS[0].x,
    z: SECONDARY_STREETLAMP_POSITIONS[0].z,
    width: 0.6,
    depth: 0.6,
    height: 5.2,
    blocksCamera: false,
    collider: {
      minX: SECONDARY_STREETLAMP_POSITIONS[0].x - 0.3,
      maxX: SECONDARY_STREETLAMP_POSITIONS[0].x + 0.3,
      minZ: SECONDARY_STREETLAMP_POSITIONS[0].z - 0.3,
      maxZ: SECONDARY_STREETLAMP_POSITIONS[0].z + 0.3,
      label: 'street_lamp_se',
    },
  },
  {
    id: 'street_lamp_mid',
    kind: 'street_lamp',
    x: SECONDARY_STREETLAMP_POSITIONS[1].x,
    z: SECONDARY_STREETLAMP_POSITIONS[1].z,
    width: 0.6,
    depth: 0.6,
    height: 5.2,
    blocksCamera: false,
    collider: {
      minX: SECONDARY_STREETLAMP_POSITIONS[1].x - 0.3,
      maxX: SECONDARY_STREETLAMP_POSITIONS[1].x + 0.3,
      minZ: SECONDARY_STREETLAMP_POSITIONS[1].z - 0.3,
      maxZ: SECONDARY_STREETLAMP_POSITIONS[1].z + 0.3,
      label: 'street_lamp_mid',
    },
  },
  {
    id: 'street_lamp_south',
    kind: 'street_lamp',
    x: SECONDARY_STREETLAMP_POSITIONS[2].x,
    z: SECONDARY_STREETLAMP_POSITIONS[2].z,
    width: 0.6,
    depth: 0.6,
    height: 5.2,
    blocksCamera: false,
    collider: {
      minX: SECONDARY_STREETLAMP_POSITIONS[2].x - 0.3,
      maxX: SECONDARY_STREETLAMP_POSITIONS[2].x + 0.3,
      minZ: SECONDARY_STREETLAMP_POSITIONS[2].z - 0.3,
      maxZ: SECONDARY_STREETLAMP_POSITIONS[2].z + 0.3,
      label: 'street_lamp_south',
    },
  },
  {
    id: 'street_lamp_north',
    kind: 'street_lamp',
    x: SECONDARY_STREETLAMP_POSITIONS[3].x,
    z: SECONDARY_STREETLAMP_POSITIONS[3].z,
    width: 0.6,
    depth: 0.6,
    height: 5.2,
    blocksCamera: false,
    collider: {
      minX: SECONDARY_STREETLAMP_POSITIONS[3].x - 0.3,
      maxX: SECONDARY_STREETLAMP_POSITIONS[3].x + 0.3,
      minZ: SECONDARY_STREETLAMP_POSITIONS[3].z - 0.3,
      maxZ: SECONDARY_STREETLAMP_POSITIONS[3].z + 0.3,
      label: 'street_lamp_north',
    },
  },
  {
    id: 'pier_lamp_start',
    kind: 'pier_lamp',
    x: PIER_LAMP_POSITIONS[0].x,
    z: PIER_LAMP_POSITIONS[0].z,
    width: 0.52,
    depth: 0.52,
    height: 4.1,
    blocksCamera: false,
    collider: {
      minX: PIER_LAMP_POSITIONS[0].x - 0.26,
      maxX: PIER_LAMP_POSITIONS[0].x + 0.26,
      minZ: PIER_LAMP_POSITIONS[0].z - 0.26,
      maxZ: PIER_LAMP_POSITIONS[0].z + 0.26,
      label: 'pier_lamp_start',
    },
  },
  {
    id: 'pier_lamp_mid',
    kind: 'pier_lamp',
    x: PIER_LAMP_POSITIONS[1].x,
    z: PIER_LAMP_POSITIONS[1].z,
    width: 0.52,
    depth: 0.52,
    height: 4.1,
    blocksCamera: false,
    collider: {
      minX: PIER_LAMP_POSITIONS[1].x - 0.26,
      maxX: PIER_LAMP_POSITIONS[1].x + 0.26,
      minZ: PIER_LAMP_POSITIONS[1].z - 0.26,
      maxZ: PIER_LAMP_POSITIONS[1].z + 0.26,
      label: 'pier_lamp_mid',
    },
  },
  {
    id: 'pier_lamp_end',
    kind: 'pier_lamp',
    x: PIER_LAMP_POSITIONS[2].x,
    z: PIER_LAMP_POSITIONS[2].z,
    width: 0.52,
    depth: 0.52,
    height: 4.1,
    blocksCamera: false,
    collider: {
      minX: PIER_LAMP_POSITIONS[2].x - 0.26,
      maxX: PIER_LAMP_POSITIONS[2].x + 0.26,
      minZ: PIER_LAMP_POSITIONS[2].z - 0.26,
      maxZ: PIER_LAMP_POSITIONS[2].z + 0.26,
      label: 'pier_lamp_end',
    },
  },
  {
    id: 'pier_lamp_outer_n',
    kind: 'pier_lamp',
    x: PIER_LAMP_POSITIONS[3].x,
    z: PIER_LAMP_POSITIONS[3].z,
    width: 0.52,
    depth: 0.52,
    height: 4.1,
    blocksCamera: false,
    collider: {
      minX: PIER_LAMP_POSITIONS[3].x - 0.26,
      maxX: PIER_LAMP_POSITIONS[3].x + 0.26,
      minZ: PIER_LAMP_POSITIONS[3].z - 0.26,
      maxZ: PIER_LAMP_POSITIONS[3].z + 0.26,
      label: 'pier_lamp_outer_n',
    },
  },
  {
    id: 'pier_lamp_outer_s',
    kind: 'pier_lamp',
    x: PIER_LAMP_POSITIONS[4].x,
    z: PIER_LAMP_POSITIONS[4].z,
    width: 0.52,
    depth: 0.52,
    height: 4.1,
    blocksCamera: false,
    collider: {
      minX: PIER_LAMP_POSITIONS[4].x - 0.26,
      maxX: PIER_LAMP_POSITIONS[4].x + 0.26,
      minZ: PIER_LAMP_POSITIONS[4].z - 0.26,
      maxZ: PIER_LAMP_POSITIONS[4].z + 0.26,
      label: 'pier_lamp_outer_s',
    },
  },
  // Overhead utility poles (single source of truth shared with engine.ts buildUtilityLines)
  ...UTILITY_POLE_POSITIONS.map((pos, idx): ObstacleDef => {
    const id = idx === 0 ? 'utility_pole_south' : idx === 1 ? 'utility_pole_mid' : 'utility_pole_north';
    const half = 0.18;
    return {
      id,
      kind: 'utility_pole',
      x: pos.x,
      z: pos.z,
      width: half * 2,
      depth: half * 2,
      height: 6.2,
      blocksCamera: false,
      collider: {
        minX: pos.x - half,
        maxX: pos.x + half,
        minZ: pos.z - half,
        maxZ: pos.z + half,
        label: id,
      },
    };
  }),
  // Shoreline iron bollards (single source of truth shared with engine.ts buildNeighborhoodSurfaces)
  ...SHORELINE_BOLLARD_Z.map((z, idx): ObstacleDef => {
    const id = `shore_bollard_${idx}`;
    const half = 0.24;
    return {
      id,
      kind: 'pier_bollard',
      x: SHORELINE_BOLLARD_X,
      z,
      width: half * 2,
      depth: half * 2,
      height: 0.72,
      blocksCamera: false,
      collider: {
        minX: SHORELINE_BOLLARD_X - half,
        maxX: SHORELINE_BOLLARD_X + half,
        minZ: z - half,
        maxZ: z + half,
        label: id,
      },
    };
  }),
  // Lighthouse causeway bollards (single source of truth shared with models.ts createLighthouse)
  ...LIGHTHOUSE_CAUSEWAY_BOLLARD_OFFSETS.map(([ox, oz], idx): ObstacleDef => {
    const id = `lighthouse_bollard_${idx}`;
    const x = LIGHTHOUSE_CENTER.x + ox;
    const z = LIGHTHOUSE_CENTER.z + oz;
    const half = 0.21;
    return {
      id,
      kind: 'pier_bollard',
      x,
      z,
      width: half * 2,
      depth: half * 2,
      height: 0.62,
      blocksCamera: false,
      collider: {
        minX: x - half,
        maxX: x + half,
        minZ: z - half,
        maxZ: z + half,
        label: id,
      },
    };
  }),
  // Pier deck transition & far-end bollards (single source of truth shared with models.ts createPierStructure)
  ...PIER_DECK_BOLLARD_POSITIONS.map((pos, idx): ObstacleDef => {
    const id = `pier_deck_bollard_${idx}`;
    const half = 0.24;
    return {
      id,
      kind: 'pier_bollard',
      x: pos.x,
      z: pos.z,
      width: half * 2,
      depth: half * 2,
      height: 0.72,
      blocksCamera: false,
      collider: {
        minX: pos.x - half,
        maxX: pos.x + half,
        minZ: pos.z - half,
        maxZ: pos.z + half,
        label: id,
      },
    };
  }),
];

export const WORLD_COLLIDERS: AabbCollider[] = WORLD_OBSTACLES.map((o) => o.collider);
export const CAMERA_BLOCKER_COLLIDERS: AabbCollider[] = WORLD_OBSTACLES.filter(
  (o) => o.blocksCamera,
).map((o) => o.collider);

export function isInsideWalkableZones(
  x: number,
  z: number,
  zones: WalkableZone[] = WALKABLE_ZONES,
): boolean {
  for (const zone of zones) {
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      return true;
    }
  }
  return false;
}

export function getZoneAt(
  x: number,
  z: number,
  zones: WalkableZone[] = WALKABLE_ZONES,
): WalkableZone {
  // Prioritize pier and house over slight seam overlaps with street
  for (let i = zones.length - 1; i >= 0; i -= 1) {
    const zone = zones[i];
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      return zone;
    }
  }
  return zones[0];
}

/**
 * Checks if a 2D line segment from A to B intersects an axis-aligned box (slab method).
 * Used to pull the camera forward/up when a tall structure like the locked house sits
 * between the camera and the player.
 */
export function segmentIntersectsAabb(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: AabbCollider,
  pad = 0.35,
): number | null {
  const minX = box.minX - pad;
  const maxX = box.maxX + pad;
  const minZ = box.minZ - pad;
  const maxZ = box.maxZ + pad;

  const dx = bx - ax;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < minX || ax > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ax) * inv;
    let t2 = (maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < minZ || az > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - az) * inv;
    let t2 = (maxZ - az) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Resolves a camera position that keeps the player visible instead of hidden behind
 * solid camera-blocking obstacles (such as the locked house).
 */
export function resolveCameraObstruction(
  playerPos: Point2D,
  desiredCam: { x: number; y: number; z: number },
  blockers: AabbCollider[] = CAMERA_BLOCKER_COLLIDERS,
): { x: number; y: number; z: number } {
  let closestHit = 1;
  for (const box of blockers) {
    const hitT = segmentIntersectsAabb(playerPos.x, playerPos.z, desiredCam.x, desiredCam.z, box, 0.45);
    if (hitT !== null && hitT < closestHit) {
      closestHit = hitT;
    }
  }

  if (closestHit >= 0.999) {
    return desiredCam;
  }

  // Pull camera closer and gently elevate so the player remains framed clearly
  const safeT = Math.max(0.32, closestHit - 0.08);
  const lift = (1 - safeT) * 2.9;
  return {
    x: playerPos.x + (desiredCam.x - playerPos.x) * safeT,
    y: desiredCam.y + lift,
    z: playerPos.z + (desiredCam.z - playerPos.z) * safeT,
  };
}
