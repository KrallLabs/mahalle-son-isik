import { AabbCollider, Point2D, StreetBounds } from './types';

export type ZoneId = 'street' | 'house' | 'pier';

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
    | 'pier_crates';
  collider: AabbCollider;
  /** Optional center/dimensions for building matching visual geometry */
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  blocksCamera: boolean;
}

export const WORLD_BOUNDS: StreetBounds = {
  minX: -17.8,
  maxX: 22.8,
  minZ: -20.0,
  maxZ: 15.8,
};

/**
 * Three connected walkable zones:
 * - street: Coastal street (player spawn, generator, cable route, utility poles)
 * - house: Locked house courtyard and walkable perimeter path on all 4 sides
 * - pier: Wooden pier extending out over the sea with continuous street connection
 */
export const WALKABLE_ZONES: WalkableZone[] = [
  {
    id: 'street',
    label: 'Sahil Sokağı',
    minX: -5.8,
    maxX: 5.2,
    minZ: -20.0,
    maxZ: 15.8,
  },
  {
    id: 'house',
    label: 'Kilitli Ev',
    minX: -17.8,
    maxX: -5.7, // slight overlap with street so transition has zero seam gap
    minZ: -13.8,
    maxZ: 3.8,
  },
  {
    id: 'pier',
    label: 'İskele',
    minX: 5.1, // slight overlap with street so transition has zero seam gap
    maxX: 22.6,
    minZ: -9.5,
    maxZ: -4.9,
  },
];

export const PLAYER_SPAWN: Point2D = { x: 0.0, z: 12.2 };
export const GENERATOR_POS: Point2D = { x: -4.2, z: -15.3 };
export const HERO_STREETLAMP_POS: Point2D = { x: 2.55, z: -15.9 };
export const LOCKED_HOUSE_CENTER: Point2D = { x: -12.0, z: -5.0 };

export const SECONDARY_STREETLAMP_POSITIONS: Point2D[] = [
  { x: 4.55, z: 9.8 },
  { x: 4.55, z: -1.2 },
];

export const PIER_LAMP_POSITIONS: Point2D[] = [
  { x: 9.4, z: -9.25 },
  { x: 15.6, z: -5.15 },
  { x: 21.8, z: -7.2 },
];

export const ROUTE_NODE_DEFS = [
  { seq: 0, id: 'node_1_start', label: 'İskele Bağlantısı', x: 10.65, z: -8.75 },
  { seq: 1, id: 'node_2_detour', label: 'Ev Duvarı Bağlantısı', x: -10.35, z: -0.95 },
  { seq: 2, id: 'node_3_generator', label: 'Yol Kenarı Kutusu', x: -3.25, z: -7.8 },
] as const;

/**
 * Single source of truth for static solid obstacles.
 * Every collider tightly matches its visual geometry; no random invisible walls.
 */
export const WORLD_OBSTACLES: ObstacleDef[] = [
  // Core locked house (walkable clearance >= 3.2m on ALL 4 sides)
  {
    id: 'locked_house',
    kind: 'locked_house',
    x: -12.0,
    z: -5.0,
    width: 5.2,
    depth: 6.4,
    height: 4.6,
    blocksCamera: true,
    collider: { minX: -14.6, maxX: -9.4, minZ: -8.2, maxZ: -1.8, label: 'locked_house' },
  },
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
  // Natural storm-aftermath detour on the street (replaces the old full flat wall)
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
  // House courtyard natural props (keeping >= 2.0m clear walking path all around)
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
  // Beached small boat framing the coastal curb south of the pier
  {
    id: 'beached_boat_shore',
    kind: 'beached_boat',
    x: 4.95,
    z: 3.1,
    width: 1.5,
    depth: 3.4,
    height: 1.0,
    blocksCamera: false,
    collider: { minX: 4.2, maxX: 5.7, minZ: 1.4, maxZ: 4.8, label: 'beached_boat_shore' },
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
