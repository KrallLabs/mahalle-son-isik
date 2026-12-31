import { computeMelahatAudioMix, MELAHAT_HOUSE_CENTER, MELAHAT_PORCH_STEPS_LOCAL } from './melahatHouse';
import {
  MELAHAT_PORCH_LIGHT_POS,
  OPENING_LANTERN_POS,
  OPENING_WAKE_POS,
} from './openingChapter';
import type { Point2D } from './types';

/**
 * Pure coordinate manifest, storm boat sinking curve, wave/foam scaling,
 * coastal-to-hearth distance audio gradient, and non-colliding prop placement
 * data for all 5 continuous opening locations of Mahalle: Son Işık.
 * Zero Three.js imports so every rule is unit-testable in Node.
 */

export interface OpeningZoneManifestEntry {
  id:
    | 'storm_sea_boat'
    | 'shore_awakening'
    | 'shipwreck_lantern'
    | 'coastal_path'
    | 'melahat_safe_haven';
  label: string;
  anchor: Point2D;
  elevationY: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const OPENING_STORM_BOAT_BASE: Point2D = { x: 24.0, z: 8.0 };
export const OPENING_SHORE_CURB_X = 5.9;
/** Shared coastal wind direction vector (blows west-southwest across street, leaves, rain, and spray). */
export const COASTAL_WIND_DIR: Point2D = { x: -0.92, z: 0.39 };
export const OPENING_COASTAL_PATH_START: Point2D = { x: -0.6, z: 11.8 };
export const OPENING_COASTAL_PATH_END: Point2D = {
  x: MELAHAT_HOUSE_CENTER.x + MELAHAT_PORCH_STEPS_LOCAL.maxX,
  z: MELAHAT_HOUSE_CENTER.z,
};

/** Sandy beach cove bounds enclosing the awakening spot and shore approach to the 20 m taka wreck. */
export const COASTAL_BEACH_BOUNDS = {
  minX: -1.4,
  maxX: 5.8,
  minZ: -1.6,
  maxZ: 18.8,
} as const;

/** Continuous winding footpath centerline leading from the sandy beach awakening spot to Melahat's porch steps. */
export const COASTAL_FOOTPATH_WAYPOINTS: readonly Point2D[] = [
  OPENING_WAKE_POS,
  { x: 1.05, z: 8.15 },
  { x: -0.45, z: 9.35 },
  { x: -2.05, z: 10.75 },
  { x: -3.85, z: 11.82 },
  { x: -5.55, z: 12.35 },
  { x: -7.45, z: 12.18 },
  OPENING_COASTAL_PATH_END,
] as const;

/** Continuous single-world manifest linking all 5 opening locations with zero loading screens. */
export const OPENING_ZONE_MANIFEST: readonly OpeningZoneManifestEntry[] = [
  {
    id: 'storm_sea_boat',
    label: 'Fırtınalı Deniz ve Batan Tekne',
    anchor: OPENING_STORM_BOAT_BASE,
    elevationY: -1.25,
    bounds: { minX: 8.0, maxX: 40.0, minZ: -2.0, maxZ: 18.0 },
  },
  {
    id: 'shore_awakening',
    label: 'Kıyı ve Uyanış Alanı',
    anchor: OPENING_WAKE_POS,
    elevationY: 0.0,
    bounds: { minX: 0.4, maxX: 5.7, minZ: 5.4, maxZ: 9.6 },
  },
  {
    id: 'shipwreck_lantern',
    label: 'Tekne Enkazı ve Anı Feneri',
    anchor: OPENING_LANTERN_POS,
    elevationY: 0.0,
    bounds: { minX: 1.0, maxX: 5.8, minZ: 1.2, maxZ: 5.6 },
  },
  {
    id: 'coastal_path',
    label: 'Mahalleye Ulaşan Kıyı Yolu',
    anchor: OPENING_COASTAL_PATH_START,
    elevationY: 0.02,
    bounds: { minX: -9.8, maxX: 2.8, minZ: 7.0, maxZ: 13.6 },
  },
  {
    id: 'melahat_safe_haven',
    label: "Melahat'ın Evi",
    anchor: MELAHAT_PORCH_LIGHT_POS,
    elevationY: 0.06,
    bounds: { minX: -16.5, maxX: -9.4, minZ: 8.4, maxZ: 15.6 },
  },
] as const;

export interface StormBoatPose {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  /** 0..1 hull water fill level rising smoothly as the boat takes on water */
  waterFill: number;
  /** 0..1 bow/stern list intensity (peaks before fade-to-black memory gap) */
  sinkProgress: number;
}

export interface MooredBoatPose {
  y: number;
  rotX: number;
  rotY: number;
  rotZ: number;
}

/**
 * Shared 4-band non-orthogonal coastal wave height (meters) matching the sea vertex shader.
 * Avoids repeating axis-aligned stripes while staying ultra-cheap for mobile devices.
 */
export function sampleCoastalWaveHeight(
  worldX: number,
  worldZ: number,
  elapsedSec: number,
  waveAmp: number,
): number {
  const w1 = Math.sin(worldX * 0.21 + worldZ * 0.09 + elapsedSec * 1.15) * 0.115;
  const w2 = Math.cos(worldX * -0.14 + worldZ * 0.27 + elapsedSec * 0.88) * 0.092;
  const w3 = Math.sin(worldX * 0.34 - worldZ * 0.29 + elapsedSec * 1.62) * 0.048;
  const w4 = Math.cos(worldX * 0.52 + worldZ * 0.41 - elapsedSec * 2.05) * 0.024;
  return (w1 + w2 + w3 + w4) * waveAmp;
}

/**
 * Finite-difference wave slope (dh/dx, dh/dz) matching sampleCoastalWaveHeight for natural boat pitch/roll.
 */
export function sampleCoastalWaveSlope(
  worldX: number,
  worldZ: number,
  elapsedSec: number,
  waveAmp: number,
): { dhdx: number; dhdz: number } {
  const eps = 0.65;
  const hPosX = sampleCoastalWaveHeight(worldX + eps, worldZ, elapsedSec, waveAmp);
  const hNegX = sampleCoastalWaveHeight(worldX - eps, worldZ, elapsedSec, waveAmp);
  const hPosZ = sampleCoastalWaveHeight(worldX, worldZ + eps, elapsedSec, waveAmp);
  const hNegZ = sampleCoastalWaveHeight(worldX, worldZ - eps, elapsedSec, waveAmp);
  return {
    dhdx: (hPosX - hNegX) / (2 * eps),
    dhdz: (hPosZ - hNegZ) / (2 * eps),
  };
}

/**
 * Controlled deterministic sinking animation for the storm coastal boat (Stage 1).
 * Coupled directly to the shared coastal wave field for believable heave, pitch,
 * stern-down flooding, and gentle roll swells before fading to black.
 */
export function evaluateStormBoatPose(progress01: number, elapsedSec: number): StormBoatPose {
  const p = Math.max(0, Math.min(1, progress01));
  // Smooth ease-in sink curve: rough struggle early -> stern slips down near p=0.6..0.95
  const sinkEase = p < 0.35 ? p * 0.14 : 0.049 + Math.pow((p - 0.35) / 0.65, 1.85) * 0.951;
  const clampedSink = Math.max(0, Math.min(1, sinkEase));

  const waveScale = 1 - clampedSink * 0.48;
  const x = OPENING_STORM_BOAT_BASE.x - p * 1.35 + Math.sin(elapsedSec * 0.78) * 0.24;
  const z = OPENING_STORM_BOAT_BASE.z + Math.sin(elapsedSec * 1.05) * 0.42;
  const stormWaveAmp = 2.65 * waveScale;
  const waveHeave = sampleCoastalWaveHeight(x, z, elapsedSec, stormWaveAmp);
  const slope = sampleCoastalWaveSlope(x, z, elapsedSec, stormWaveAmp);

  const sinkDrop = clampedSink * 1.85;
  const sternTilt = clampedSink * 0.54; // Stern dips smoothly under swells
  const pitchFromWave = Math.max(-0.22, Math.min(0.22, slope.dhdz * 0.62));
  const rollFromWave = Math.max(-0.24, Math.min(0.24, -slope.dhdx * 0.58));

  return {
    x,
    y: -0.62 + waveHeave - sinkDrop,
    z,
    rotX: pitchFromWave + sternTilt,
    rotY: Math.PI * 0.25 + Math.sin(elapsedSec * 0.68) * 0.09 + clampedSink * 0.14,
    rotZ: clampedSink * 0.26 + rollFromWave,
    waterFill: Math.min(1, 0.18 + p * 0.85),
    sinkProgress: clampedSink,
  };
}

export interface StormOpenSeaCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  /** Subtle wave-driven horizon roll in radians */
  rollRad: number;
  /** Subtle lens breathing offset in degrees */
  fovOffsetDeg: number;
  subBeat: 'open_sea' | 'wave_struggle' | 'blackout';
}

/**
 * Directed 3-beat open-sea storm camera framing the 20 m Karadeniz taka battling towering waves
 * before dipping smoothly into total blackness ahead of the first-person beach awakening.
 */
export function evaluateStormOpenSeaCamera(
  progress01: number,
  elapsedSec: number,
  isPortrait: boolean,
  boatPose: StormBoatPose,
): StormOpenSeaCameraPose {
  const p = Math.max(0, Math.min(1, progress01));
  const smooth = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const pull = isPortrait ? 5.2 : 0;

  let subBeat: StormOpenSeaCameraPose['subBeat'] = 'open_sea';
  if (p >= 0.8) subBeat = 'blackout';
  else if (p >= 0.34) subBeat = 'wave_struggle';

  // Wide stormy establishing arc (0..0.34) -> wave-level battle close-up (0.34..0.80) -> heavy plunge (0.80..1.0)
  const driftA = smooth(p / 0.42);
  const closeB = smooth((p - 0.34) / 0.48);
  const plungeC = smooth((p - 0.78) / 0.22);

  const seaBob = Math.sin(elapsedSec * 1.45) * 0.28 + Math.cos(elapsedSec * 2.1) * 0.12;
  const impactShake =
    subBeat === 'wave_struggle'
      ? Math.sin(elapsedSec * 13.0) * 0.08 * Math.sin(p * Math.PI * 3)
      : 0;

  const baseX = lerp(41.5 + pull, 34.0 + pull * 0.75, driftA);
  const posX = lerp(baseX, boatPose.x + 12.2 + pull * 0.45, closeB) - plungeC * 2.6 + impactShake;
  const baseY = lerp(6.8, 4.9, driftA);
  const posY = lerp(baseY, 3.05 + seaBob * 0.65, closeB) - plungeC * 1.45;
  const baseZ = lerp(28.5 + pull, 23.0 + pull * 0.65, driftA);
  const posZ = lerp(baseZ, boatPose.z + 11.4 + pull * 0.45, closeB) - plungeC * 1.8;

  const lookX = lerp(boatPose.x + 1.2, boatPose.x, closeB);
  const lookY = lerp(boatPose.y + 2.8, boatPose.y + 2.1 - plungeC * 0.9, closeB);
  const lookZ = lerp(boatPose.z + 0.5, boatPose.z, closeB);

  const rollRad =
    Math.sin(elapsedSec * 0.95) * (0.025 + closeB * 0.032) +
    boatPose.rotZ * 0.16 +
    plungeC * 0.055;
  const fovOffsetDeg = closeB * 3.8 + plungeC * 2.2;

  return { posX, posY, posZ, lookX, lookY, lookZ, rollRad, fovOffsetDeg, subBeat };
}

export type FirstPersonAwakeningPhase =
  | 'blackout'
  | 'blink_on_sand'
  | 'push_up'
  | 'notice_wreck'
  | 'stand_up'
  | 'handoff';

export interface FirstPersonAwakeningPose {
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  /** Natural cheek-on-sand tilt & unsteady breathing roll in radians */
  rollRad: number;
  /** Subtle groggy breathing FOV offset in degrees */
  fovOffsetDeg: number;
  /** 0..1 foreground left/right hand brace animation */
  handLeftRaise: number;
  handRightRaise: number;
  /** 0..1 blend from first-person eyes backward into 3rd-person free control */
  pullbackBlend: number;
  /** true when first-person hands should be visible */
  showHands: boolean;
  phase: FirstPersonAwakeningPhase;
}

/**
 * Non-linear, physiologically grounded first-person awakening on the wet sandy beach.
 * Avoids any stiff linear "zombie rise": includes cheek-on-sand rest, breathing micro-heave,
 * braced elbow effort with weight settle, confused inland glance, startled double-take lock
 * onto the 20 m grounded taka wreck on the rocks, unsteady stand, and seamless 3rd-person handoff.
 */
export function evaluateFirstPersonAwakening(
  progress01: number,
  elapsedSec: number,
): FirstPersonAwakeningPose {
  const p = Math.max(0, Math.min(1, progress01));
  const smoothstep = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  let phase: FirstPersonAwakeningPhase = 'blackout';
  if (p < 0.12) phase = 'blackout';
  else if (p < 0.3) phase = 'blink_on_sand';
  else if (p < 0.48) phase = 'push_up';
  else if (p < 0.68) phase = 'notice_wreck';
  else if (p < 0.86) phase = 'stand_up';
  else phase = 'handoff';

  // Two-stage human effort rise (never robotic linear!):
  // cheek on sand (0.24m) -> braced forearm/elbow (0.62m with brief settle dip to 0.56m) ->
  // kneeling breath (1.06m) -> unsteady stand (1.64m settling at 1.56m eye height)
  const elbowPush = smoothstep(0.28, 0.44, p);
  const elbowSettle = Math.sin(smoothstep(0.38, 0.49, p) * Math.PI) * -0.055;
  const kneelRise = smoothstep(0.46, 0.61, p);
  const standPush = smoothstep(0.68, 0.83, p);
  const standSettle = Math.sin(smoothstep(0.79, 0.89, p) * Math.PI) * 0.05;
  const breathHeave =
    (Math.sin(elapsedSec * 2.35) * 0.022 + Math.sin(elapsedSec * 4.7) * 0.006) *
    (1 - smoothstep(0.75, 0.96, p));

  const eyeY =
    0.24 +
    elbowPush * 0.38 +
    elbowSettle +
    kneelRise * 0.44 +
    standPush * 0.54 +
    standSettle +
    breathHeave;

  // Subtle weight shift laterally while pushing up off one hand and steadying knees
  const swayX =
    Math.sin(smoothstep(0.28, 0.48, p) * Math.PI) * -0.14 +
    Math.sin(smoothstep(0.68, 0.85, p) * Math.PI) * 0.09 +
    Math.sin(elapsedSec * 1.15) * 0.03 * (1 - smoothstep(0.84, 1.0, p));
  const swayZ =
    Math.sin(smoothstep(0.3, 0.5, p) * Math.PI) * 0.08 +
    Math.sin(elapsedSec * 0.9) * 0.025 * (1 - smoothstep(0.86, 1.0, p));

  const eyeX = OPENING_WAKE_POS.x + swayX;
  const eyeZ = OPENING_WAKE_POS.z + swayZ;

  // Look sequence:
  // 1) Low across wet sand & foam toward northeast
  // 2) Groggy brief inland glance (confused, searching where we are)
  // 3) Double-take pan east directly onto the massive 20 m taka wreck on rocks (13.0, 2.75, 8.6)
  // 4) Steady calm framing ready for free control pullback
  const lookSand = { x: 6.4, y: 0.32, z: 6.4 };
  const lookInlandGlance = { x: 1.4, y: 0.92, z: 9.8 };
  const lookWreckHero = { x: 12.8, y: 2.75, z: 8.1 };
  const lookHandoff = { x: 10.6, y: 1.85, z: 7.45 };

  const tGlance = smoothstep(0.24, 0.4, p);
  const tWreck = smoothstep(0.42, 0.58, p);
  const tSettle = smoothstep(0.76, 0.96, p);

  const l1x = lerp(lookSand.x, lookInlandGlance.x, tGlance);
  const l1y = lerp(lookSand.y, lookInlandGlance.y, tGlance);
  const l1z = lerp(lookSand.z, lookInlandGlance.z, tGlance);

  const l2x = lerp(l1x, lookWreckHero.x, tWreck);
  const l2y = lerp(l1y, lookWreckHero.y, tWreck);
  const l2z = lerp(l1z, lookWreckHero.z, tWreck);

  // Faint startled tremor when eyes lock onto the broken taka hull
  const shockTremor =
    Math.exp(-Math.pow((p - 0.58) * 18, 2)) * Math.sin(elapsedSec * 19.0) * 0.08;

  const lookX = lerp(l2x, lookHandoff.x, tSettle);
  const lookY = lerp(l2y, lookHandoff.y, tSettle) + shockTremor;
  const lookZ = lerp(l2z, lookHandoff.z, tSettle);

  // Cheek-on-sand head roll (0.42 rad) -> elbow brace -> knee wobble -> crisp upright 0 rad
  const sandTilt = 0.42 * (1 - smoothstep(0.26, 0.48, p));
  const braceCounter = Math.sin(smoothstep(0.32, 0.56, p) * Math.PI) * -0.09;
  const standWobble =
    Math.sin(smoothstep(0.68, 0.88, p) * Math.PI * 1.5) * 0.045 * (1 - smoothstep(0.84, 0.96, p));
  const breathRoll = Math.sin(elapsedSec * 1.45) * 0.015 * (1 - smoothstep(0.82, 0.98, p));
  const rollRad = sandTilt + braceCounter + standWobble + breathRoll;

  // Subtle dizzy FOV relaxation (0..+4.2 deg)
  const fovOffsetDeg = 4.2 * (1 - smoothstep(0.18, 0.72, p));

  // Organic foreground hand timing: left hand braces sand early; right hand lifts to shield/steady
  const handLeftRaise =
    smoothstep(0.22, 0.34, p) * (1 - smoothstep(0.56, 0.76, p));
  const handRightRaise =
    smoothstep(0.3, 0.44, p) * (1 - smoothstep(0.64, 0.82, p));

  const pullbackBlend = smoothstep(0.84, 1.0, p);
  const showHands = p >= 0.14 && p <= 0.82;

  return {
    eyeX,
    eyeY,
    eyeZ,
    lookX,
    lookY,
    lookZ,
    rollRad,
    fovOffsetDeg,
    handLeftRaise,
    handRightRaise,
    pullbackBlend,
    showHands,
    phase,
  };
}

/**
 * Calm, non-mechanical bob/pitch/roll for moored fishing boats flanking the pier.
 * Driven by the same coastal wave field with subtle out-of-phase sway.
 */
export function evaluateMooredBoatPose(
  baseX: number,
  baseZ: number,
  baseY: number,
  baseYaw: number,
  phase: number,
  elapsedSec: number,
  waveAmp: number,
): MooredBoatPose {
  const safeAmp = Math.max(0.5, Math.min(3.2, waveAmp));
  const h = sampleCoastalWaveHeight(baseX, baseZ, elapsedSec + phase * 0.35, safeAmp * 0.55);
  const slope = sampleCoastalWaveSlope(baseX, baseZ, elapsedSec + phase * 0.35, safeAmp * 0.45);
  const cosY = Math.cos(baseYaw);
  const sinY = Math.sin(baseYaw);
  // Rotate world wave slope into local hull axes so pitch/roll match boat heading
  const localRoll = -(slope.dhdx * cosY - slope.dhdz * sinY);
  const localPitch = slope.dhdx * sinY + slope.dhdz * cosY;

  return {
    y: baseY + h,
    rotX: Math.max(-0.14, Math.min(0.14, localPitch * 0.42)),
    rotY: baseYaw + Math.sin(elapsedSec * 0.46 + phase) * 0.025,
    rotZ: Math.max(-0.16, Math.min(0.16, localRoll * 0.48)),
  };
}

export function getStormWaveScale(isStormBeat: boolean, isAwakeningBeat: boolean): number {
  if (isStormBeat) return 2.9;
  if (isAwakeningBeat) return 1.55;
  return 1.0;
}

export function getStormFoamOpacity(isStormBeat: boolean, lightningFlash: number): number {
  const base = isStormBeat ? 0.58 : 0.24;
  return Math.min(0.88, base + Math.max(0, Math.min(1, lightningFlash)) * 0.28);
}

export function getFogDensityForStage(
  isStormBeat: boolean,
  isAwakeningBeat: boolean,
  openingActive: boolean,
): number {
  if (isStormBeat) return 0.0285;
  if (isAwakeningBeat) return 0.026;
  if (openingActive) return 0.0245;
  return 0.0225;
}

export function getRainIntensityForStage(
  isStormBeat: boolean,
  isAwakeningBeat: boolean,
  openingActive: boolean,
  insideBuilding: boolean,
): number {
  if (insideBuilding) return 0;
  if (isStormBeat) return 1.0;
  if (isAwakeningBeat) return 0.62;
  if (openingActive) return 0.45;
  return 0.18;
}

export interface CoastalPathAudioMix {
  /** Combined outdoor storm/rain/wind intensity (0..1) */
  stormLevel: number;
  /** Distinct ocean wave roar attenuated by distance inland from the seawall curb (0..1) */
  seaLevel: number;
  /** Soft hearth/warm-life audio level rising near Melahat's approach and inside the safe haven (0..1) */
  hearthLevel: number;
}

/**
 * Computes continuous distance-based audio attenuation from the shoreline to Melahat's safe haven:
 * - Moving inland away from the sea curb lowers sea wave roar while rain/wind persist outdoors.
 * - Approaching Melahat's amber porch gradually introduces subtle warm hearth/life ambiance.
 * - Entering the house delegates directly to door-coupled muffling (`computeMelahatAudioMix`).
 */
export function computeCoastalPathAudio(
  playerX: number,
  playerZ: number,
  insideMelahatHouse: boolean,
  nearPorch: boolean,
  doorOpenAmount: number,
  baseStormLevel: number,
  baseHearthLevel: number,
): CoastalPathAudioMix {
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

  if (insideMelahatHouse) {
    const inside = computeMelahatAudioMix(
      true,
      doorOpenAmount,
      nearPorch,
      baseStormLevel,
      baseHearthLevel,
    );
    return {
      stormLevel: inside.stormLevel,
      // Distant sea is heavily muffled indoors (tighter when door is closed)
      seaLevel: clamp01(0.08 + clamp01(doorOpenAmount) * 0.16),
      hearthLevel: inside.hearthLevel,
    };
  }

  // Distance inland westward from the east coastal seawall curb (x = 5.9 -> -12.0)
  const inlandDist = Math.max(0, OPENING_SHORE_CURB_X - playerX);
  const shoreProximity = clamp01(1 - inlandDist / 20.0); // 1.0 at shore curb -> 0.10 inland
  const seaLevel = clamp01(baseStormLevel * (0.28 + shoreProximity * 0.72));

  // Subtle life/stove warmth audible softly as player approaches Melahat's doorway path
  const distToPorch = Math.hypot(
    playerX - MELAHAT_PORCH_LIGHT_POS.x,
    playerZ - MELAHAT_PORCH_LIGHT_POS.z,
  );
  const approachWarmth = distToPorch < 9.5 ? Math.pow(1 - distToPorch / 9.5, 1.55) * 0.34 : 0;
  const openDoorBoost = nearPorch ? 0.45 + clamp01(doorOpenAmount) * 0.55 : 1.0;
  const hearthLevel = clamp01(Math.max(baseHearthLevel, approachWarmth * openDoorBoost));

  return {
    stormLevel: clamp01(baseStormLevel),
    seaLevel,
    hearthLevel,
  };
}

/** Grounded flat puddles (zero collision, subtle wet specular reflections) */
export const OPENING_PUDDLE_SPECS: ReadonlyArray<{
  x: number;
  z: number;
  rx: number;
  rz: number;
  rotY: number;
}> = [
  // Shore awakening area puddles
  { x: 3.15, z: 7.9, rx: 1.05, rz: 0.72, rotY: 0.3 },
  { x: 1.75, z: 6.9, rx: 0.9, rz: 0.65, rotY: -0.45 },
  // Wreckage & Anı Feneri area puddles
  { x: 3.45, z: 4.95, rx: 1.25, rz: 0.85, rotY: 0.18 },
  { x: 2.2, z: 3.65, rx: 0.95, rz: 0.62, rotY: -0.25 },
  // Rising coastal path puddles leading to Melahat's porch
  { x: -1.45, z: 10.65, rx: 1.15, rz: 0.72, rotY: 0.52 },
  { x: -5.2, z: 12.15, rx: 1.3, rz: 0.78, rotY: -0.18 },
  { x: -8.3, z: 11.45, rx: 1.0, rz: 0.66, rotY: 0.24 },
];

/** Flat coastal flagstones along the walkway from shore traces to Melahat's wet stone steps. */
export const COASTAL_PATH_FLAGSTONES: ReadonlyArray<{
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  rotY: number;
}> = [
  { x: 1.05, z: 7.95, w: 1.25, d: 0.88, y: 0.012, rotY: -0.62 },
  { x: 0.05, z: 8.95, w: 1.35, d: 0.92, y: 0.014, rotY: -0.58 },
  { x: -1.15, z: 9.95, w: 1.4, d: 0.95, y: 0.016, rotY: -0.48 },
  { x: -2.45, z: 10.9, w: 1.35, d: 0.92, y: 0.018, rotY: -0.32 },
  { x: -3.85, z: 11.55, w: 1.45, d: 0.98, y: 0.02, rotY: -0.16 },
  { x: -5.35, z: 11.95, w: 1.4, d: 1.02, y: 0.024, rotY: -0.05 },
  { x: -6.85, z: 12.0, w: 1.5, d: 1.08, y: 0.028, rotY: 0.04 },
  { x: -8.35, z: 12.0, w: 1.45, d: 1.12, y: 0.032, rotY: -0.03 },
];

/** Flush shipwreck & shore debris centers (strictly low/walk-over decorative pieces flanking colliders). */
export const OPENING_WRECK_DEBRIS_POINTS: ReadonlyArray<{
  kind: 'plank' | 'rib' | 'rope_coil' | 'hardware' | 'cargo_slat' | 'moss_rock' | 'twig';
  x: number;
  z: number;
  rotY: number;
  scale: number;
}> = [
  // Location 2 — Shore awakening edge (wet coastal stones, moss, twigs)
  { kind: 'moss_rock', x: 5.15, z: 7.45, rotY: 0.4, scale: 1.15 },
  { kind: 'moss_rock', x: 5.05, z: 6.15, rotY: 1.2, scale: 0.95 },
  { kind: 'moss_rock', x: 5.18, z: 8.65, rotY: 2.1, scale: 1.05 },
  { kind: 'twig', x: 3.45, z: 8.35, rotY: 0.65, scale: 1.0 },
  { kind: 'twig', x: 1.85, z: 7.75, rotY: -0.82, scale: 0.85 },

  // Location 3 — Wreckage fan around beached boat (4.95, 3.1) and dormant lantern (2.9, 4.35)
  { kind: 'plank', x: 3.65, z: 2.35, rotY: 0.48, scale: 1.15 },
  { kind: 'plank', x: 3.85, z: 3.65, rotY: -0.62, scale: 1.05 },
  { kind: 'plank', x: 2.35, z: 5.15, rotY: 0.24, scale: 0.95 },
  { kind: 'rib', x: 3.4, z: 2.95, rotY: 1.12, scale: 1.0 },
  { kind: 'rope_coil', x: 3.92, z: 4.18, rotY: 0.35, scale: 1.0 },
  { kind: 'rope_coil', x: 2.05, z: 4.75, rotY: -0.75, scale: 0.85 },
  { kind: 'hardware', x: 3.42, z: 3.42, rotY: 0.2, scale: 1.0 },
  { kind: 'cargo_slat', x: 3.15, z: 2.05, rotY: -0.38, scale: 1.0 },
  { kind: 'moss_rock', x: 3.75, z: 5.45, rotY: 0.9, scale: 0.85 },

  // Location 4 — Rising coastal path flanking stones & snapped storm branches
  { kind: 'moss_rock', x: -6.4, z: 10.65, rotY: 0.25, scale: 0.92 },
  { kind: 'moss_rock', x: -8.65, z: 10.55, rotY: 1.5, scale: 1.08 },
  { kind: 'moss_rock', x: -6.75, z: 13.45, rotY: -0.6, scale: 0.98 },
  { kind: 'moss_rock', x: -9.0, z: 13.45, rotY: 0.85, scale: 0.95 },
  { kind: 'twig', x: -3.15, z: 12.65, rotY: 0.42, scale: 1.1 },
  { kind: 'twig', x: -6.05, z: 10.95, rotY: -0.95, scale: 0.9 },
];
