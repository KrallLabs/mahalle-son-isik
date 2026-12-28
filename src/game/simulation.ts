import { AabbCollider, MoveInput, Point2D, StreetBounds } from './types';
import { isInsideWalkableZones, WALKABLE_ZONES, WalkableZone } from './worldLayout';

export const PLAYER_RADIUS = 0.42;
export const MOVE_SPEED = 4.4;
export const MAX_FRAME_DELTA_SEC = 0.05;
export const MAX_STEP_PER_FRAME = 0.35;
export const MAX_COLLISION_SUBSTEP = 0.18;

export const MAX_LIGHT_ENERGY = 100;
export const LIGHT_DRAIN_NORMAL_PER_SEC = 2.0;
export const LIGHT_DRAIN_FOCUSED_PER_SEC = 4.8;
export const LIGHT_RECHARGE_OFF_PER_SEC = 11.5;

export const LANTERN_REVEAL_RADIUS_NORMAL = 5.8;
export const LANTERN_REVEAL_RADIUS_FOCUSED = 8.4;
export const NODE_INTERACT_RADIUS = 2.5;
export const GENERATOR_INTERACT_DIST = 2.9;

export const STREET_BOUNDS: StreetBounds = {
  minX: -5.8,
  maxX: 5.2,
  minZ: -20.0,
  maxZ: 15.8,
};

export interface RouteNodeState {
  seq: number;
  id: string;
  label: string;
  x: number;
  z: number;
  discovered: boolean;
}

function safeDelta(deltaSec: number): number {
  if (!Number.isFinite(deltaSec) || deltaSec <= 0) return 0;
  return Math.min(deltaSec, MAX_FRAME_DELTA_SEC);
}

/**
 * Contract 6: movementStepForFrame_scalesWithDelta
 * Movement scales with frame delta and clamps huge deltas/inputs to prevent jumps.
 */
export function movementStepForFrame(
  input: MoveInput,
  speed = MOVE_SPEED,
  deltaSec = 0,
  maxStep = MAX_STEP_PER_FRAME,
): { dx: number; dz: number } {
  const dt = safeDelta(deltaSec);
  if (dt === 0 || !Number.isFinite(speed) || speed <= 0) {
    return { dx: 0, dz: 0 };
  }

  let ix = Number.isFinite(input.x) ? input.x : 0;
  let iy = Number.isFinite(input.y) ? input.y : 0;
  const len = Math.hypot(ix, iy);
  if (len < 0.04) {
    return { dx: 0, dz: 0 };
  }
  if (len > 1) {
    ix /= len;
    iy /= len;
  }

  let dx = ix * speed * dt;
  let dz = -iy * speed * dt;
  const stepLen = Math.hypot(dx, dz);
  if (stepLen > maxStep && maxStep > 0) {
    const scale = maxStep / stepLen;
    dx *= scale;
    dz *= scale;
  }

  return { dx, dz };
}

export const DEFAULT_CAMERA_PITCH = 0.42; // ~24 deg downward look
export const MIN_CAMERA_PITCH = 0.14; // ~8 deg (prevents dipping underground)
export const MAX_CAMERA_PITCH = 1.05; // ~60 deg (prevents flipping overhead)
export const DEFAULT_CAMERA_DISTANCE = 7.4;
export const DEFAULT_CAMERA_SENSITIVITY = 1.0;
export const MIN_CAMERA_SENSITIVITY = 0.4;
export const MAX_CAMERA_SENSITIVITY = 2.0;
const BASE_YAW_RAD_PER_PX = 0.0062;
const BASE_PITCH_RAD_PER_PX = 0.0046;

export interface CameraOrbitState {
  yaw: number;
  pitch: number;
}

export function normalizeAngle(angleRad: number): number {
  let a = angleRad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function clampCameraSensitivity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CAMERA_SENSITIVITY;
  return Math.min(Math.max(value, MIN_CAMERA_SENSITIVITY), MAX_CAMERA_SENSITIVITY);
}

/**
 * Applies horizontal (360-degree wrapped) and vertical (clamped) touch drag deltas
 * to camera orbit angles without affecting character facing or movement.
 */
export function applyCameraOrbitDelta(
  current: CameraOrbitState,
  deltaX: number,
  deltaY: number,
  sensitivity = DEFAULT_CAMERA_SENSITIVITY,
): CameraOrbitState {
  const sens = clampCameraSensitivity(sensitivity);
  const dx = Number.isFinite(deltaX) ? deltaX : 0;
  const dy = Number.isFinite(deltaY) ? deltaY : 0;

  const yaw = normalizeAngle(current.yaw - dx * BASE_YAW_RAD_PER_PX * sens);
  const pitch = Math.min(
    Math.max(current.pitch + dy * BASE_PITCH_RAD_PER_PX * sens, MIN_CAMERA_PITCH),
    MAX_CAMERA_PITCH,
  );
  return { yaw, pitch };
}

/**
 * Computes movement delta on the XZ plane relative to camera yaw.
 * Forward joystick (+y) walks toward where the camera faces; right (+x) walks right.
 * At cameraYaw=0, matches world-axis movementStepForFrame identically.
 */
export function movementStepRelativeToCamera(
  input: MoveInput,
  cameraYaw: number,
  speed = MOVE_SPEED,
  deltaSec = 0,
  maxStep = MAX_STEP_PER_FRAME,
): { dx: number; dz: number } {
  const local = movementStepForFrame(input, speed, deltaSec, maxStep);
  if (local.dx === 0 && local.dz === 0) {
    return local;
  }

  // Forward unit vector at yaw=0 is (0, -1). Rotating by cameraYaw around +Y:
  // forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
  const rightAmt = local.dx;
  const forwardAmt = -local.dz;
  const sinY = Math.sin(cameraYaw);
  const cosY = Math.cos(cameraYaw);

  return {
    dx: rightAmt * cosY - forwardAmt * sinY,
    dz: -rightAmt * sinY - forwardAmt * cosY,
  };
}

/**
 * Computes the desired 3rd-person orbit camera position behind the player.
 */
export function computeOrbitCameraPosition(
  playerPos: Point2D,
  orbit: CameraOrbitState,
  distance = DEFAULT_CAMERA_DISTANCE,
  targetHeight = 1.45,
): { x: number; y: number; z: number } {
  const horizontalDist = Math.cos(orbit.pitch) * distance;
  const verticalOffset = Math.sin(orbit.pitch) * distance;
  return {
    x: playerPos.x + Math.sin(orbit.yaw) * horizontalDist,
    y: Math.max(1.05, targetHeight + verticalOffset),
    z: playerPos.z + Math.cos(orbit.yaw) * horizontalDist,
  };
}

/**
 * Contract 2: clampToStreet_keepsPointInsidePlayableBounds
 * Clamps any point strictly inside playable street bounds.
 */
export function clampToStreet(
  point: Point2D,
  bounds: StreetBounds = STREET_BOUNDS,
): Point2D {
  const rawX = Number.isFinite(point.x) ? point.x : 0;
  const rawZ = Number.isFinite(point.z) ? point.z : 0;
  return {
    x: Math.min(Math.max(rawX, bounds.minX), bounds.maxX),
    z: Math.min(Math.max(rawZ, bounds.minZ), bounds.maxZ),
  };
}

export function pointCollides(
  x: number,
  z: number,
  colliders: AabbCollider[],
  radius = PLAYER_RADIUS,
): boolean {
  for (const c of colliders) {
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Contract 1: stepToward_doesNotTeleportAcrossStreet
 * Moves safely toward a target without exceeding maxStep, substepping through
 * collision checks so large step requests cannot tunnel through thin walls.
 */
export function stepToward(
  current: Point2D,
  target: Point2D,
  maxStep: number,
  colliders: AabbCollider[] = [],
  bounds: StreetBounds = STREET_BOUNDS,
  radius = PLAYER_RADIUS,
): Point2D {
  const safeStart = clampToStreet(current, bounds);
  if (!Number.isFinite(maxStep) || maxStep <= 0) {
    return safeStart;
  }

  const safeTargetX = Number.isFinite(target.x) ? target.x : safeStart.x;
  const safeTargetZ = Number.isFinite(target.z) ? target.z : safeStart.z;
  const totalDx = safeTargetX - safeStart.x;
  const totalDz = safeTargetZ - safeStart.z;
  const totalDist = Math.hypot(totalDx, totalDz);

  if (totalDist < 1e-6) {
    return safeStart;
  }

  const allowedDist = Math.min(totalDist, maxStep);
  const steps = Math.max(1, Math.ceil(allowedDist / MAX_COLLISION_SUBSTEP));
  const subDx = (totalDx / totalDist) * (allowedDist / steps);
  const subDz = (totalDz / totalDist) * (allowedDist / steps);

  let posX = safeStart.x;
  let posZ = safeStart.z;

  for (let i = 0; i < steps; i += 1) {
    const candidateX = Math.min(Math.max(posX + subDx, bounds.minX), bounds.maxX);
    if (!pointCollides(candidateX, posZ, colliders, radius)) {
      posX = candidateX;
    }
    const candidateZ = Math.min(Math.max(posZ + subDz, bounds.minZ), bounds.maxZ);
    if (!pointCollides(posX, candidateZ, colliders, radius)) {
      posZ = candidateZ;
    }
  }

  return clampToStreet({ x: posX, z: posZ }, bounds);
}

/**
 * Moves safely inside the connected multi-zone walkable neighborhood (street,
 * locked house perimeter, pier) without tunneling through natural obstacles
 * or stepping into the sea.
 */
export function stepInWorld(
  current: Point2D,
  target: Point2D,
  maxStep: number,
  colliders: AabbCollider[] = [],
  zones: WalkableZone[] = WALKABLE_ZONES,
  radius = PLAYER_RADIUS,
): Point2D {
  if (!Number.isFinite(maxStep) || maxStep <= 0) {
    return { x: current.x, z: current.z };
  }

  const safeTargetX = Number.isFinite(target.x) ? target.x : current.x;
  const safeTargetZ = Number.isFinite(target.z) ? target.z : current.z;
  const totalDx = safeTargetX - current.x;
  const totalDz = safeTargetZ - current.z;
  const totalDist = Math.hypot(totalDx, totalDz);

  if (totalDist < 1e-6) {
    return { x: current.x, z: current.z };
  }

  const allowedDist = Math.min(totalDist, maxStep);
  const steps = Math.max(1, Math.ceil(allowedDist / MAX_COLLISION_SUBSTEP));
  const subDx = (totalDx / totalDist) * (allowedDist / steps);
  const subDz = (totalDz / totalDist) * (allowedDist / steps);

  let posX = current.x;
  let posZ = current.z;

  for (let i = 0; i < steps; i += 1) {
    const candidateX = posX + subDx;
    if (
      isInsideWalkableZones(candidateX, posZ, zones) &&
      !pointCollides(candidateX, posZ, colliders, radius)
    ) {
      posX = candidateX;
    }
    const candidateZ = posZ + subDz;
    if (
      isInsideWalkableZones(posX, candidateZ, zones) &&
      !pointCollides(posX, candidateZ, colliders, radius)
    ) {
      posZ = candidateZ;
    }
  }

  return { x: posX, z: posZ };
}

/**
 * Contract 3: advanceRouteProgress_requiresProximity
 * Discovers only the next undiscovered node in strict sequential order
 * when the player is within interactRadius (narrower than lantern visibility).
 */
export function advanceRouteProgress(
  playerPos: Point2D,
  nodes: RouteNodeState[],
  interactRadius = NODE_INTERACT_RADIUS,
): { nextNodes: RouteNodeState[]; newlyDiscovered: RouteNodeState | null } {
  const ordered = [...nodes].sort((a, b) => a.seq - b.seq);
  const nextIndex = ordered.findIndex((n) => !n.discovered);

  if (nextIndex === -1) {
    return { nextNodes: ordered, newlyDiscovered: null };
  }

  const target = ordered[nextIndex];
  const dist = Math.hypot(playerPos.x - target.x, playerPos.z - target.z);

  if (dist > interactRadius) {
    return { nextNodes: ordered, newlyDiscovered: null };
  }

  const discoveredNode: RouteNodeState = { ...target, discovered: true };
  const nextNodes = ordered.map((node, idx) => (idx === nextIndex ? discoveredNode : node));
  return { nextNodes, newlyDiscovered: discoveredNode };
}

/**
 * Contract 4: canActivateGenerator_needsFullRouteAndProximity
 * Generator can only be activated when:
 * 1) not already started
 * 2) all mandatory route nodes are discovered
 * 3) player is within interactDist of the generator
 */
export function canActivateGenerator(
  playerPos: Point2D,
  generatorPos: Point2D,
  nodes: RouteNodeState[],
  generatorStarted: boolean,
  interactDist = GENERATOR_INTERACT_DIST,
): boolean {
  if (generatorStarted) return false;
  if (nodes.length === 0) return false;
  if (!nodes.every((n) => n.discovered)) return false;

  const dist = Math.hypot(playerPos.x - generatorPos.x, playerPos.z - generatorPos.z);
  return dist <= interactDist;
}

/**
 * Contract 5: drainLight_reachesZeroAndStops
 * Drains lantern energy while lit, stops strictly at 0 (never negative),
 * and stops draining when the lantern is turned off.
 */
export function drainLight(
  currentEnergy: number,
  isLanternOn: boolean,
  isFocused: boolean,
  deltaSec: number,
): number {
  const clamped = Number.isFinite(currentEnergy)
    ? Math.min(Math.max(currentEnergy, 0), MAX_LIGHT_ENERGY)
    : 0;

  if (!isLanternOn || clamped === 0) {
    return clamped;
  }

  const dt = safeDelta(deltaSec);
  if (dt === 0) {
    return clamped;
  }

  const rate = isFocused ? LIGHT_DRAIN_FOCUSED_PER_SEC : LIGHT_DRAIN_NORMAL_PER_SEC;
  const next = clamped - rate * dt;
  return next <= 0 ? 0 : next;
}

/**
 * Gentle, non-punishing lantern recharge when closed (no forced wait timers or paid refills).
 */
export function rechargeLight(
  currentEnergy: number,
  deltaSec: number,
  bonusMultiplier = 1,
): number {
  const clamped = Number.isFinite(currentEnergy)
    ? Math.min(Math.max(currentEnergy, 0), MAX_LIGHT_ENERGY)
    : 0;
  const dt = safeDelta(deltaSec);
  if (dt === 0 || clamped >= MAX_LIGHT_ENERGY) {
    return clamped;
  }
  const next = clamped + LIGHT_RECHARGE_OFF_PER_SEC * Math.max(1, bonusMultiplier) * dt;
  return next >= MAX_LIGHT_ENERGY ? MAX_LIGHT_ENERGY : next;
}

/**
 * Evaluates whether the streetlamp and route completion conditions are satisfied
 * before sending EXTRACTED to the backend API.
 */
export function isRunReadyToExtract(
  nodes: RouteNodeState[],
  generatorStarted: boolean,
  lampLit: boolean,
): boolean {
  return generatorStarted && lampLit && nodes.length > 0 && nodes.every((n) => n.discovered);
}
