import type { AabbCollider } from './types';
import {
  InteriorBounds2D,
  segmentIntersectsAabb,
  WORLD_OBSTACLES,
} from './worldLayout';

export interface WallOccluder {
  id: string;
  collider: AabbCollider;
  height: number;
}

/**
 * Structural wall occluders derived strictly from the single-source WORLD_OBSTACLES table.
 * Only full solid walls and enclosed storage sheds block lantern light, physical traces,
 * and spatial memory echoes. Floors, rugs, furniture, stoves, NPCs, crates, barrels,
 * fences, and open doorways are deliberately excluded so nothing causes false blocking.
 */
export const WALL_OCCLUDERS: readonly WallOccluder[] = WORLD_OBSTACLES.filter(
  (obs) => obs.blocksCamera && (obs.kind === 'house_wall' || obs.kind === 'storage_shed'),
).map((obs) => ({
  id: obs.id,
  collider: obs.collider,
  height: obs.height,
}));

export const FLOOR_SEPARATION_THRESHOLD_M = 1.8;
export const DEFAULT_OCCLUSION_MOVE_THRESHOLD_M = 0.12;
export const DEFAULT_OCCLUSION_REFRESH_INTERVAL_S = 0.08;

/**
 * Checks whether the line segment between viewer (originX, originZ, originFloorY)
 * and target (targetX, targetZ, targetFloorY) has an unobstructed line of sight
 * across solid walls and vertical floor slabs.
 */
export function isLineOfSightClear(
  originX: number,
  originZ: number,
  originFloorY: number,
  targetX: number,
  targetZ: number,
  targetFloorY: number,
  occluders: readonly WallOccluder[] = WALL_OCCLUDERS,
): boolean {
  if (
    !Number.isFinite(originX) ||
    !Number.isFinite(originZ) ||
    !Number.isFinite(originFloorY) ||
    !Number.isFinite(targetX) ||
    !Number.isFinite(targetZ) ||
    !Number.isFinite(targetFloorY)
  ) {
    return false;
  }

  // Separate floors (e.g., Melahat's upper bedroom vs ground-floor living area) never leak through slabs
  if (Math.abs(originFloorY - targetFloorY) > FLOOR_SEPARATION_THRESHOLD_M) {
    return false;
  }

  const dx = targetX - originX;
  const dz = targetZ - originZ;
  if (dx * dx + dz * dz < 1e-6) {
    return true;
  }

  for (let i = 0; i < occluders.length; i += 1) {
    const occ = occluders[i];
    if (occ.height < 1.5) continue;
    const hitT = segmentIntersectsAabb(
      originX,
      originZ,
      targetX,
      targetZ,
      occ.collider,
      -0.015, // Tight negative hairline inset so grazing an open doorway jamb never blocks sight
    );
    if (hitT !== null) {
      return false;
    }
  }

  return true;
}

/**
 * Computes the effective local wall-bounded light distance for the lantern PointLight.
 * Because mobile WebGL keeps `PointLight.castShadow = false` for GPU performance,
 * this prevents indoor/near-wall lantern light from spilling unrealistically far across solid walls.
 */
export function computeBoundedLanternLightDistance(
  originX: number,
  originZ: number,
  baseDistance: number,
  isInsideRoom: boolean,
  roomBounds: InteriorBounds2D | null,
  occluders: readonly WallOccluder[] = WALL_OCCLUDERS,
): number {
  if (!Number.isFinite(baseDistance) || baseDistance <= 0.1) {
    return 0.1;
  }

  let limit = baseDistance;

  if (isInsideRoom && roomBounds) {
    const roomW = Math.max(1, roomBounds.maxX - roomBounds.minX);
    const roomD = Math.max(1, roomBounds.maxZ - roomBounds.minZ);
    const diag = Math.hypot(roomW, roomD);
    // Keep indoor warm pool grounded inside the room instead of flooding the exterior street
    limit = Math.min(limit, Math.max(5.8, diag * 0.88));
  }

  // Probe 4 short cardinal rays (2.2m max) so pressing right up against an exterior wall trims bleed
  const probeDist = 2.2;
  let nearestWallDist = probeDist;
  const dirs: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let d = 0; d < dirs.length; d += 1) {
    const [dx, dz] = dirs[d];
    const ex = originX + dx * probeDist;
    const ez = originZ + dz * probeDist;
    for (let i = 0; i < occluders.length; i += 1) {
      const occ = occluders[i];
      if (occ.height < 1.5) continue;
      const hitT = segmentIntersectsAabb(originX, originZ, ex, ez, occ.collider, 0.0);
      if (hitT !== null) {
        const dist = hitT * probeDist;
        if (dist < nearestWallDist) {
          nearestWallDist = dist;
        }
      }
    }
  }

  if (nearestWallDist < probeDist) {
    // Gently pull light radius inward when standing flush next to a solid wall
    const wallTrim = 6.2 + nearestWallDist * 1.95;
    limit = Math.min(limit, wallTrim);
  }

  return Math.max(0.1, limit);
}

/**
 * Throttled, cached line-of-sight evaluator for mobile CPU efficiency.
 * Avoids running geometry occlusion tests on every single animation frame when
 * the player hasn't moved significantly, while refreshing immediately on
 * lantern toggle, floor change, or explicit invalidation.
 */
export class LanternOcclusionCache {
  private readonly results = new Map<string, boolean>();
  private lastOriginX = Number.NaN;
  private lastOriginZ = Number.NaN;
  private lastFloorY = Number.NaN;
  private lastActive = false;
  private elapsedSinceRefresh = 0;
  private refreshGeneration = 0;
  private totalSegmentChecks = 0;

  constructor(
    private readonly occluders: readonly WallOccluder[] = WALL_OCCLUDERS,
    private readonly moveThresholdM = DEFAULT_OCCLUSION_MOVE_THRESHOLD_M,
    private readonly refreshIntervalS = DEFAULT_OCCLUSION_REFRESH_INTERVAL_S,
  ) {}

  public invalidate(): void {
    this.results.clear();
    this.lastOriginX = Number.NaN;
    this.lastOriginZ = Number.NaN;
    this.lastFloorY = Number.NaN;
    this.elapsedSinceRefresh = 0;
    this.refreshGeneration += 1;
  }

  public getTotalSegmentChecks(): number {
    return this.totalSegmentChecks;
  }

  public getRefreshGeneration(): number {
    return this.refreshGeneration;
  }

  public resetStats(): void {
    this.totalSegmentChecks = 0;
  }

  /**
   * Advances cache freshness once per frame. Clears stale results only when
   * lantern state changes, floor changes, elapsed >= interval, or player moves >= moveThreshold.
   */
  public prepareFrame(
    originX: number,
    originZ: number,
    originFloorY: number,
    activeLantern: boolean,
    dt: number,
  ): boolean {
    if (!activeLantern) {
      const hadActive = this.lastActive || this.results.size > 0;
      this.lastActive = false;
      if (hadActive) {
        this.results.clear();
        this.lastOriginX = Number.NaN;
        this.lastOriginZ = Number.NaN;
        this.lastFloorY = Number.NaN;
        this.elapsedSinceRefresh = 0;
        this.refreshGeneration += 1;
      }
      return false;
    }

    const clampedDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    this.elapsedSinceRefresh += clampedDt;

    const stateChanged = !this.lastActive || Math.abs(originFloorY - this.lastFloorY) > 0.05;
    const movedSq =
      Number.isFinite(this.lastOriginX) && Number.isFinite(this.lastOriginZ)
        ? (originX - this.lastOriginX) * (originX - this.lastOriginX) +
          (originZ - this.lastOriginZ) * (originZ - this.lastOriginZ)
        : Number.POSITIVE_INFINITY;
    const movedEnough = movedSq >= this.moveThresholdM * this.moveThresholdM;
    const timerExpired = this.elapsedSinceRefresh >= this.refreshIntervalS;

    if (stateChanged || movedEnough || timerExpired) {
      this.results.clear();
      this.lastOriginX = originX;
      this.lastOriginZ = originZ;
      this.lastFloorY = originFloorY;
      this.lastActive = true;
      this.elapsedSinceRefresh = 0;
      this.refreshGeneration += 1;
      return true;
    }

    return false;
  }

  /**
   * Returns cached line-of-sight status for a nearby candidate target.
   * Call `prepareFrame()` once per tick before querying candidates.
   */
  public checkTarget(
    targetId: string,
    originX: number,
    originZ: number,
    originFloorY: number,
    targetX: number,
    targetZ: number,
    targetFloorY: number,
  ): boolean {
    const cached = this.results.get(targetId);
    if (cached !== undefined) {
      return cached;
    }
    this.totalSegmentChecks += 1;
    const clear = isLineOfSightClear(
      originX,
      originZ,
      originFloorY,
      targetX,
      targetZ,
      targetFloorY,
      this.occluders,
    );
    this.results.set(targetId, clear);
    return clear;
  }
}
