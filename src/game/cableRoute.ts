import * as THREE from 'three';
import {
  createCableBreakRig,
  CableBreakRig,
  createExposedCableStub,
  ExposedCableStubRig,
} from './models';
import { LANTERN_REVEAL_RADIUS_NORMAL } from './simulation';
import { GENERATOR_POS, HERO_STREETLAMP_POS, ROUTE_NODE_DEFS } from './worldLayout';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CableStubSpec {
  stage: 1 | 2 | 3 | 4;
  orderInStage: number;
  uCenter: number;
  halfSpan: number;
  archHeight: number;
}

export interface CableBreakSpec {
  id: string;
  stage: 1 | 2 | 3;
  u: number;
  label: string;
}

export type CableBreakPhase = 'damaged' | 'repairing' | 'repaired';

/**
 * Single source of truth for the preserved buried cable route waypoints.
 * Coordinates match the established İskele → Ev Duvarı → Yol Kenarı → Jeneratör path.
 */
export const MAIN_CABLE_WAYPOINTS: readonly Vec3Tuple[] = [
  { x: ROUTE_NODE_DEFS[0].x, y: 0.08, z: ROUTE_NODE_DEFS[0].z },
  { x: 7.2, y: 0.08, z: -8.35 },
  { x: 4.8, y: 0.08, z: -7.8 },
  { x: 1.8, y: 0.08, z: -4.8 },
  { x: 0.8, y: 0.08, z: -1.6 },
  { x: -1.6, y: 0.08, z: 0.3 },
  { x: -5.8, y: 0.08, z: 0.1 },
  { x: -8.8, y: 0.08, z: -0.3 },
  { x: ROUTE_NODE_DEFS[1].x, y: 0.08, z: ROUTE_NODE_DEFS[1].z },
  { x: -8.4, y: 0.08, z: -1.1 },
  { x: -6.9, y: 0.08, z: -4.6 },
  { x: -5.8, y: 0.08, z: -6.5 },
  { x: ROUTE_NODE_DEFS[2].x, y: 0.08, z: ROUTE_NODE_DEFS[2].z },
  { x: -3.4, y: 0.08, z: -11.6 },
  { x: GENERATOR_POS.x + 0.65, y: 0.08, z: GENERATOR_POS.z + 0.28 },
] as const;

export const FEED_CABLE_WAYPOINTS: readonly Vec3Tuple[] = [
  { x: GENERATOR_POS.x + 0.68, y: 0.09, z: GENERATOR_POS.z - 0.05 },
  { x: -0.4, y: 0.08, z: -15.75 },
  { x: HERO_STREETLAMP_POS.x, y: 0.08, z: HERO_STREETLAMP_POS.z },
] as const;

/** Exact arc-length curve bounds matching the 3 physical junction nodes on mainCurve (43.93m) */
export const MAIN_STAGE_U_BOUNDS: readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
] = [
  [0.0, 0.585], // Stage 1: İskele (u=0.000) → Ev Duvarı (u=0.585)
  [0.585, 0.834], // Stage 2: Ev Duvarı (u=0.585) → Yol Kenarı (u=0.834)
  [0.834, 1.0], // Stage 3: Yol Kenarı (u=0.834) → Jeneratör (u=1.000)
] as const;

/** Preserved 16 protruding cable loops along the exact buried route */
export const CABLE_STUB_SPECS: readonly CableStubSpec[] = [
  // Stage 1: İskele → Sokak → Avlu girişi
  ...[0.04, 0.11, 0.19, 0.28, 0.37, 0.47].map((uCenter, orderInStage) => ({
    stage: 1 as const,
    orderInStage,
    uCenter,
    halfSpan: 0.02,
    archHeight: 0.24,
  })),
  // Stage 2: Avlu köşesi → Batı kaldırım
  ...[0.6, 0.67, 0.74, 0.8].map((uCenter, orderInStage) => ({
    stage: 2 as const,
    orderInStage,
    uCenter,
    halfSpan: 0.018,
    archHeight: 0.23,
  })),
  // Stage 3: Kuzeye jeneratör bölmesine giriş
  ...[0.885, 0.925, 0.968].map((uCenter, orderInStage) => ({
    stage: 3 as const,
    orderInStage,
    uCenter,
    halfSpan: 0.014,
    archHeight: 0.24,
  })),
  // Stage 4: Jeneratör → Ana sokak lambası
  ...[0.22, 0.5, 0.76].map((uCenter, orderInStage) => ({
    stage: 4 as const,
    orderInStage,
    uCenter,
    halfSpan: 0.06,
    archHeight: 0.22,
  })),
] as const;

/**
 * Distinct storm-damage break points along the main cable route.
 * Before their stage is repaired, these show severed frayed copper ends & scorched collars.
 * Once the repair energy wave passes over them, brass splice sleeves seal them shut.
 */
export const CABLE_BREAK_SPECS: readonly CableBreakSpec[] = [
  { id: 'break_pier_ramp', stage: 1, u: 0.145, label: 'İskele Çıkış Kopuğu' },
  { id: 'break_street_turn', stage: 1, u: 0.325, label: 'Sokak Dönüş Hasarı' },
  { id: 'break_courtyard_wall', stage: 2, u: 0.705, label: 'Avlu Duvar Kopuğu' },
  { id: 'break_curb_run', stage: 3, u: 0.905, label: 'Kaldırım Besleme Hasarı' },
] as const;

export const REPAIR_WAVE_DURATION_SEC = 1.95;

/** Computes smooth clamped 0..1 wave progress for a single unlocked cable leg */
export function computeLegProgress(
  unlocked: boolean,
  unlockedAtSec: number | null,
  elapsedSec: number,
  durationSec = REPAIR_WAVE_DURATION_SEC,
): number {
  if (!unlocked) return 0;
  if (unlockedAtSec === null) return 0;
  if (unlockedAtSec < 0) return 1; // Hydrated from saved progress
  const dt = elapsedSec - unlockedAtSec;
  if (dt <= 0) return 0;
  if (durationSec <= 0) return 1;
  return Math.min(1, dt / durationSec);
}

/**
 * Returns the furthest continuous main-curve u coordinate (0..1) that has been
 * unlocked & physically swept by repair energy.
 */
export function computeUnlockedMainU(legProgress: readonly [number, number, number]): number {
  let maxU = 0;
  for (let i = 0; i < 3; i += 1) {
    const p = Math.max(0, Math.min(1, legProgress[i]));
    if (p <= 0) break;
    const [uStart, uEnd] = MAIN_STAGE_U_BOUNDS[i];
    maxU = uStart + (uEnd - uStart) * p;
    if (p < 0.999) break;
  }
  return maxU;
}

/** Evaluates a physical break rig's damaged → repairing → repaired transition state */
export function evaluateBreakState(
  stageUnlocked: boolean,
  legProgress: number,
  breakU: number,
  stageBounds: readonly [number, number],
): { phase: CableBreakPhase; repairBlend: number } {
  if (!stageUnlocked || legProgress <= 0) {
    return { phase: 'damaged', repairBlend: 0 };
  }
  const [uStart, uEnd] = stageBounds;
  const span = Math.max(0.001, uEnd - uStart);
  const localU = Math.max(0, Math.min(1, (breakU - uStart) / span));
  if (legProgress < localU - 0.06) {
    return { phase: 'damaged', repairBlend: 0 };
  }
  if (legProgress >= localU + 0.08) {
    return { phase: 'repaired', repairBlend: 1 };
  }
  const repairBlend = (legProgress - (localU - 0.06)) / 0.14;
  return {
    phase: 'repairing',
    repairBlend: Math.max(0, Math.min(1, repairBlend)),
  };
}

/** Pure piecewise-linear waypoint sampler for unit tests without needing Three.js scene state */
export function sampleWaypointPolyline(
  points: readonly Vec3Tuple[],
  u: number,
): Vec3Tuple {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  if (points.length === 1) return { ...points[0] };
  const clamped = Math.max(0, Math.min(1, u));
  const scaled = clamped * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const a = points[idx];
  const b = points[idx + 1];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f,
  };
}

export type CableLightMode = 'hidden' | 'discovery' | 'energy';

export interface CableLightChannelInput {
  u: number;
  unlockedU: number;
  powerActive: boolean;
  distanceToLantern: number;
  revealRadius: number;
  lanternActive: number;
}

export interface CableLightChannelResult {
  mode: CableLightMode;
  discoveryIntensity: number;
  energyIntensity: number;
}

/**
 * Pure design rule separating the two visual light languages:
 * - 'energy': permanent, high-luminance electric power on repaired segments (never bleeds past unlockedU).
 * - 'discovery': calm, soft-amber lantern trace on unrepaired segments (disappears when lantern leaves/turns off).
 * - 'hidden': completely dark and invisible outside lantern beam on unrepaired segments.
 */
export function evaluateCableLightChannel(
  input: CableLightChannelInput,
): CableLightChannelResult {
  const { u, unlockedU, powerActive, distanceToLantern, revealRadius, lanternActive } = input;
  const isEnergized = powerActive || (unlockedU > 0.002 && u <= unlockedU);
  if (isEnergized) {
    return { mode: 'energy', discoveryIntensity: 0, energyIntensity: 1 };
  }

  if (lanternActive <= 0.02 || revealRadius <= 0.01) {
    return { mode: 'hidden', discoveryIntensity: 0, energyIntensity: 0 };
  }

  const inner = revealRadius * 0.24;
  const outer = revealRadius * 1.04;
  if (distanceToLantern >= outer) {
    return { mode: 'hidden', discoveryIntensity: 0, energyIntensity: 0 };
  }

  const t = Math.max(0, Math.min(1, (distanceToLantern - inner) / Math.max(0.001, outer - inner)));
  const smooth = 1 - t * t * (3 - 2 * t);
  const discoveryIntensity = smooth * Math.max(0, Math.min(1, lanternActive));

  if (discoveryIntensity < 0.02) {
    return { mode: 'hidden', discoveryIntensity: 0, energyIntensity: 0 };
  }
  return { mode: 'discovery', discoveryIntensity, energyIntensity: 0 };
}

export interface StubVisualStateInput {
  glowLevel: number;
  distanceToLantern: number;
  revealRadius: number;
  lanternActive: number;
}

export interface StubVisualStateResult {
  mode: CableLightMode;
  discoveryFactor: number;
  energyFactor: number;
}

/**
 * Pure per-stub illumination rule:
 * - Unrepaired stubs are strictly hidden outside the lantern beam and show ONLY calm soft-amber discovery light inside it.
 * - Repaired stubs glow permanently with real electric energy regardless of lantern state.
 */
export function computeStubVisualState(input: StubVisualStateInput): StubVisualStateResult {
  const { glowLevel, distanceToLantern, revealRadius, lanternActive } = input;
  if (glowLevel > 0.02) {
    return { mode: 'energy', discoveryFactor: 0, energyFactor: Math.min(1, glowLevel) };
  }
  if (lanternActive <= 0.02 || revealRadius <= 0.01 || distanceToLantern >= revealRadius) {
    return { mode: 'hidden', discoveryFactor: 0, energyFactor: 0 };
  }
  const inner = revealRadius * 0.25;
  const t = Math.max(0, Math.min(1, (distanceToLantern - inner) / Math.max(0.001, revealRadius - inner)));
  const smooth = 1 - t * t * (3 - 2 * t);
  const discoveryFactor = smooth * Math.max(0, Math.min(1, lanternActive));
  if (discoveryFactor < 0.02) {
    return { mode: 'hidden', discoveryFactor: 0, energyFactor: 0 };
  }
  return { mode: 'discovery', discoveryFactor, energyFactor: 0 };
}

/**
 * Continuous lantern-revealed + stage-energized main cable shader:
 * - Unrepaired & outside lantern beam: strictly hidden (alpha = 0, discarded).
 * - DISCOVERY LIGHT (unrepaired inside Anı Feneri): calm, soft muted amber with a
 *   STATIC dashed trace (no flowing current). Vanishes when lantern leaves or turns off.
 * - REAL ELECTRIC ENERGY (repaired <= uUnlockedU): permanent, bright golden-white
 *   continuous conduit with fast directional current pulses. Strictly stops at uUnlockedU
 *   and never leaks into the next unrepaired section!
 */
function createMainCableShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
      uRevealRadius: { value: LANTERN_REVEAL_RADIUS_NORMAL },
      uLanternActive: { value: 1 },
      uTime: { value: 0 },
      uUnlockedU: { value: 0 },
      uWaveHeadU: { value: -1 },
      uPowerProgress: { value: 0 },
      uPowerActive: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uLanternPos;
      uniform float uRevealRadius;
      uniform float uLanternActive;
      uniform float uTime;
      uniform float uUnlockedU;
      uniform float uWaveHeadU;
      uniform float uPowerProgress;
      uniform float uPowerActive;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float dist = distance(vWorldPos, uLanternPos);
        float lanternReveal = (1.0 - smoothstep(uRevealRadius * 0.24, uRevealRadius * 1.04, dist)) * uLanternActive;

        float u = vUv.x;

        // Hard cutoff so real electrical energy NEVER leaks into an unrepaired leg
        float repairedBand = step(0.002, uUnlockedU) * (1.0 - smoothstep(uUnlockedU - 0.008, uUnlockedU + 0.002, u));

        // 1) DISCOVERY LIGHT (lantern only): soft muted amber, static dashed trace (zero flow)
        float discoveryDash = smoothstep(0.05, 0.35, sin(u * 135.0));
        vec3 discoveryCol = mix(vec3(0.46, 0.32, 0.12), vec3(0.76, 0.56, 0.24), discoveryDash);
        float discoveryAlpha = lanternReveal * (0.28 + 0.32 * discoveryDash) * (1.0 - repairedBand);

        // 2) REAL ELECTRIC ENERGY (permanent after repair): bright golden-white flowing current
        vec3 energyCore = vec3(1.0, 0.94, 0.68);
        vec3 energyAmber = vec3(0.95, 0.66, 0.12);
        float flowPulse = smoothstep(0.28, 0.94, sin(u * 88.0 - uTime * 6.0));
        float fineRipple = 0.85 + 0.15 * sin(u * 210.0 - uTime * 9.5);
        vec3 energyCol = mix(energyAmber, energyCore, flowPulse * 0.72) * fineRipple;

        // Bright surge head racing across the newly repaired leg from node -> next node
        float repairHead = step(0.0, uWaveHeadU) * exp(-pow((u - uWaveHeadU) * 30.0, 2.0));

        // Generator full-line power surge (u=1 -> u=0) once generator starts
        float distFromGen = 1.0 - u;
        float poweredMask = uPowerActive * (1.0 - smoothstep(uPowerProgress - 0.05, uPowerProgress + 0.015, distFromGen));
        float powerHead = uPowerActive * exp(-pow((distFromGen - uPowerProgress) * 18.0, 2.0));
        vec3 genPowerCol = mix(energyAmber, energyCore, 0.45 + 0.42 * sin(u * 46.0 + uTime * 7.2));

        vec3 finalCol = discoveryCol;
        finalCol = mix(finalCol, energyCol, repairedBand);
        finalCol = mix(finalCol, genPowerCol * 1.18, poweredMask);
        finalCol += energyCore * (repairHead * 1.45 + powerHead * 1.25);

        float energyAlpha = max(repairedBand * 0.94, poweredMask * 0.98);
        float alpha = max(discoveryAlpha, max(energyAlpha, max(repairHead * 0.98, powerHead * 0.96)));

        if (alpha < 0.015) discard;
        gl_FragColor = vec4(finalCol, min(1.0, alpha));
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function createFeedCableShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
      uRevealRadius: { value: LANTERN_REVEAL_RADIUS_NORMAL },
      uLanternActive: { value: 1 },
      uTime: { value: 0 },
      uFeedProgress: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uLanternPos;
      uniform float uRevealRadius;
      uniform float uLanternActive;
      uniform float uTime;
      uniform float uFeedProgress;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float dist = distance(vWorldPos, uLanternPos);
        float reveal = (1.0 - smoothstep(uRevealRadius * 0.24, uRevealRadius * 1.04, dist)) * uLanternActive;
        float feedMask = step(0.004, uFeedProgress) * (1.0 - smoothstep(uFeedProgress - 0.015, uFeedProgress + 0.005, vUv.x));
        float feedHead = step(0.004, uFeedProgress) * step(uFeedProgress, 0.995) * exp(-pow((vUv.x - uFeedProgress) * 18.0, 2.0));

        // DISCOVERY LIGHT (unpowered): static soft muted amber dash
        float discoveryDash = smoothstep(0.08, 0.36, sin(vUv.x * 58.0));
        vec3 discoveryCol = mix(vec3(0.46, 0.32, 0.12), vec3(0.76, 0.56, 0.24), discoveryDash);
        float discoveryAlpha = reveal * (0.28 + 0.3 * discoveryDash) * (1.0 - feedMask);

        // REAL ELECTRIC ENERGY (generator running): bright flowing golden-white pulse
        float flow = smoothstep(0.25, 0.92, sin(vUv.x * 48.0 - uTime * 7.0));
        vec3 energyCol = mix(vec3(0.95, 0.68, 0.14), vec3(1.0, 0.94, 0.72), flow * 0.72);
        vec3 col = mix(discoveryCol, energyCol * 1.15, feedMask) + vec3(1.0, 0.95, 0.76) * feedHead * 1.3;
        float alpha = max(discoveryAlpha, max(feedMask * 0.98, feedHead));
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, min(1.0, alpha));
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

interface StubRuntimeItem {
  spec: CableStubSpec;
  pos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  glowLevel: number;
  rig: ExposedCableStubRig;
}

interface BreakRuntimeItem {
  spec: CableBreakSpec;
  pos: THREE.Vector3;
  rig: CableBreakRig;
  sparkTriggered: boolean;
  lastPhase: CableBreakPhase;
}

interface SparkParticle {
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

const SPARK_COUNT = 48;
const _tmpPos = new THREE.Vector3();
const _tmpColor = new THREE.Color();

export interface CableRouteUpdateInput {
  dt: number;
  elapsed: number;
  lanternWorldPos: THREE.Vector3;
  revealRadius: number;
  lanternActiveFloat: number;
  activeLantern: boolean;
  stageUnlocked: readonly [boolean, boolean, boolean, boolean];
  generatorStarted: boolean;
  powerProgress: number;
  feedProgress: number;
}

export interface CableRouteUpdateResult {
  nearUnlockedStubLit: boolean;
  /** Newly repaired physical break IDs (to trigger sound/subtle feedback) */
  newlyRepairedBreakIds: string[];
}

/**
 * CableRouteSystem owns the preserved İskele → Ev Duvarı → Yol Kenarı → Jeneratör → Lamba
 * cable geometry, lantern-revealed continuous route shader, storm-damaged break rigs,
 * mechanical splice transitions, traveling energy pulse beads, and zero-GC spark bursts.
 */
export class CableRouteSystem {
  public readonly root = new THREE.Group();
  public readonly mainCurve: THREE.CatmullRomCurve3;
  public readonly feedCurve: THREE.CatmullRomCurve3;
  public readonly mainCableMat: THREE.ShaderMaterial;
  public readonly feedCableMat: THREE.ShaderMaterial;

  private readonly mainTubeMesh: THREE.Mesh;
  private readonly feedTubeMesh: THREE.Mesh;
  private readonly stubs: StubRuntimeItem[] = [];
  private readonly breaks: BreakRuntimeItem[] = [];
  private readonly pulseBeads: THREE.Mesh[] = [];
  private readonly pulseBeadMats: THREE.MeshBasicMaterial[] = [];

  private readonly sparkPoints: THREE.Points;
  private readonly sparkPositions: Float32Array;
  private readonly sparkColors: Float32Array;
  private readonly sparkParticles: SparkParticle[] = [];
  private sparkCursor = 0;

  private stageUnlockedAt: [number | null, number | null, number | null, number | null] = [
    null,
    null,
    null,
    null,
  ];
  private legProgress: [number, number, number] = [0, 0, 0];

  constructor() {
    this.root.name = 'cable_route_system';

    this.mainCurve = new THREE.CatmullRomCurve3(
      MAIN_CABLE_WAYPOINTS.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    );
    this.feedCurve = new THREE.CatmullRomCurve3(
      FEED_CABLE_WAYPOINTS.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    );

    this.mainCableMat = createMainCableShaderMaterial();
    this.feedCableMat = createFeedCableShaderMaterial();

    // Continuous readable cable seam following the exact buried route (revealed progressively by lantern / repair)
    const mainTubeGeo = new THREE.TubeGeometry(this.mainCurve, 160, 0.068, 8, false);
    this.mainTubeMesh = new THREE.Mesh(mainTubeGeo, this.mainCableMat);
    this.mainTubeMesh.position.y = -0.015;
    this.mainTubeMesh.visible = true;
    this.root.add(this.mainTubeMesh);

    const feedTubeGeo = new THREE.TubeGeometry(this.feedCurve, 36, 0.064, 8, false);
    this.feedTubeMesh = new THREE.Mesh(feedTubeGeo, this.feedCableMat);
    this.feedTubeMesh.position.y = -0.012;
    this.feedTubeMesh.visible = true;
    this.root.add(this.feedTubeMesh);

    // 16 preserved protruding exposed surface stubs arching out of cobblestone
    for (const spec of CABLE_STUB_SPECS) {
      const curve = spec.stage === 4 ? this.feedCurve : this.mainCurve;
      const u0 = Math.max(0.008, spec.uCenter - spec.halfSpan);
      const u1 = Math.min(0.992, spec.uCenter + spec.halfSpan);
      const sPt = curve.getPointAt(u0);
      const ePt = curve.getPointAt(u1);
      const midPt = curve.getPointAt(spec.uCenter);

      const mat = new THREE.MeshStandardMaterial({
        color: '#222f3a',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.68,
        metalness: 0.32,
      });
      const rig = createExposedCableStub(sPt, ePt, mat, spec.archHeight);
      this.root.add(rig.group);
      this.stubs.push({ spec, pos: midPt, mat, glowLevel: 0, rig });
    }

    // 4 physical storm-damage break points along the main cable route
    for (const spec of CABLE_BREAK_SPECS) {
      const pos = this.mainCurve.getPointAt(spec.u);
      const tangent = this.mainCurve.getTangentAt(spec.u);
      const yaw = Math.atan2(tangent.x, tangent.z);
      const rig = createCableBreakRig();
      rig.group.position.set(pos.x, 0.02, pos.z);
      rig.group.rotation.y = yaw;
      this.root.add(rig.group);
      this.breaks.push({
        spec,
        pos: pos.clone(),
        rig,
        sparkTriggered: false,
        lastPhase: 'damaged',
      });
    }

    // 4 pre-allocated glowing energy pulse beads traveling smoothly along the curves
    const beadGeo = new THREE.SphereGeometry(0.145, 12, 10);
    for (let i = 0; i < 4; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 3 ? '#ffe08a' : '#ffbe4f',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(beadGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.pulseBeads.push(mesh);
      this.pulseBeadMats.push(mat);
    }

    // Pre-allocated zero-GC spark burst particle system for repair & fuse feedback
    this.sparkPositions = new Float32Array(SPARK_COUNT * 3);
    this.sparkColors = new Float32Array(SPARK_COUNT * 3);
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      this.sparkPositions[i * 3 + 1] = -20; // Hidden below sea until triggered
      this.sparkColors[i * 3] = 1;
      this.sparkColors[i * 3 + 1] = 0.72;
      this.sparkColors[i * 3 + 2] = 0.25;
      this.sparkParticles.push({ life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 });
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));
    const sparkMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.root.add(this.sparkPoints);
  }

  public markStageUnlocked(stageIndex: 0 | 1 | 2 | 3, elapsedSec: number, instant = false): void {
    this.stageUnlockedAt[stageIndex] = instant ? -10 : elapsedSec;
    if (instant && (stageIndex === 0 || stageIndex === 1 || stageIndex === 2)) {
      this.legProgress[stageIndex] = 1;
      for (const stub of this.stubs) {
        if (stub.spec.stage === stageIndex + 1) stub.glowLevel = 1;
      }
      for (const br of this.breaks) {
        if (br.spec.stage === stageIndex + 1) {
          br.sparkTriggered = true;
          br.lastPhase = 'repaired';
          this.applyBreakVisual(br.rig, 1, 0, false);
        }
      }
    }
  }

  public triggerBurst(
    worldPos: THREE.Vector3,
    colorHex = '#ffbe4f',
    count = 10,
    speedScale = 1,
  ): void {
    _tmpColor.set(colorHex);
    const clampedCount = Math.min(count, SPARK_COUNT);
    for (let i = 0; i < clampedCount; i += 1) {
      const idx = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;

      const angle = (Math.PI * 2 * i) / clampedCount + (Math.random() - 0.5) * 0.6;
      const horiz = (0.7 + Math.random() * 1.45) * speedScale;
      const up = (1.6 + Math.random() * 2.1) * speedScale;

      this.sparkPositions[idx * 3] = worldPos.x + (Math.random() - 0.5) * 0.14;
      this.sparkPositions[idx * 3 + 1] = worldPos.y + 0.16;
      this.sparkPositions[idx * 3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.14;

      this.sparkColors[idx * 3] = _tmpColor.r;
      this.sparkColors[idx * 3 + 1] = _tmpColor.g;
      this.sparkColors[idx * 3 + 2] = _tmpColor.b;

      const p = this.sparkParticles[idx];
      p.maxLife = 0.34 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.vx = Math.cos(angle) * horiz;
      p.vy = up;
      p.vz = Math.sin(angle) * horiz;
    }
    (this.sparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkPoints.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  private applyBreakVisual(
    rig: CableBreakRig,
    repairBlend: number,
    flicker: number,
    lanternNear: boolean,
  ): void {
    // Damaged severed ends retract subtly as the brass repair clamp seals over the gap
    const damagedVis = 1 - repairBlend;
    rig.damagedGroup.visible = damagedVis > 0.05;
    // Unrepaired breaks stay completely dark outside the lantern beam; subtle static amber discovery tint inside it
    rig.copperCoreMat.emissiveIntensity =
      damagedVis > 0.05 && lanternNear ? 0.26 * damagedVis : 0;
    rig.hazardStripMat.emissiveIntensity =
      damagedVis > 0.05 && lanternNear ? 0.22 * damagedVis : 0;

    // Sealed brass mechanical splice sleeve grows cleanly into locked position with real electric energy
    rig.repairSpliceGroup.visible = repairBlend > 0.04;
    const scaleX = 0.25 + repairBlend * 0.75;
    rig.repairSpliceGroup.scale.set(1, 0.72 + repairBlend * 0.28, scaleX);
    rig.spliceSeamMat.emissiveIntensity = repairBlend * (2.0 + 0.42 * flicker);
    rig.groundGlowMat.opacity = repairBlend * 0.4;
  }

  public update(input: CableRouteUpdateInput): CableRouteUpdateResult {
    const {
      dt,
      elapsed,
      lanternWorldPos,
      revealRadius,
      lanternActiveFloat,
      activeLantern,
      stageUnlocked,
      generatorStarted,
      powerProgress,
      feedProgress,
    } = input;

    // 1) Update stage unlock timestamps & repair wave progress for legs 1..3
    let activeWaveHeadU = -1;
    for (let i = 0; i < 3; i += 1) {
      if (stageUnlocked[i] && this.stageUnlockedAt[i] === null) {
        this.stageUnlockedAt[i] = elapsed;
      }
      const prog = computeLegProgress(
        stageUnlocked[i],
        this.stageUnlockedAt[i],
        elapsed,
        REPAIR_WAVE_DURATION_SEC,
      );
      this.legProgress[i] = prog;
      if (stageUnlocked[i] && prog > 0 && prog < 0.995) {
        const [uStart, uEnd] = MAIN_STAGE_U_BOUNDS[i];
        activeWaveHeadU = uStart + (uEnd - uStart) * prog;
      }
    }
    if (stageUnlocked[3] && this.stageUnlockedAt[3] === null) {
      this.stageUnlockedAt[3] = elapsed;
    }

    const unlockedU = generatorStarted ? 1 : computeUnlockedMainU(this.legProgress);

    // 2) Update continuous main & feed route shaders
    const mainU = this.mainCableMat.uniforms;
    mainU.uLanternPos.value.copy(lanternWorldPos);
    mainU.uRevealRadius.value = revealRadius;
    mainU.uLanternActive.value = lanternActiveFloat;
    mainU.uTime.value = elapsed;
    mainU.uUnlockedU.value = unlockedU;
    mainU.uWaveHeadU.value = activeWaveHeadU;
    mainU.uPowerActive.value = generatorStarted ? 1 : 0;
    mainU.uPowerProgress.value = powerProgress;

    const feedU = this.feedCableMat.uniforms;
    feedU.uLanternPos.value.copy(lanternWorldPos);
    feedU.uRevealRadius.value = revealRadius;
    feedU.uLanternActive.value = lanternActiveFloat;
    feedU.uTime.value = elapsed;
    feedU.uFeedProgress.value = feedProgress;

    // 3) Sequential electric energy wave for repaired stubs; strict distance-gated discovery amber for unrepaired stubs
    let nearUnlockedStubLit = false;
    for (const stub of this.stubs) {
      const stageIdx = stub.spec.stage - 1;
      const unlocked = stageIdx < 3 ? stageUnlocked[stageIdx] : generatorStarted;
      const unlockedAt = this.stageUnlockedAt[stageIdx];
      const delaySec = stub.spec.orderInStage * 0.28;
      const waveReady = unlocked && unlockedAt !== null && elapsed >= unlockedAt + delaySec;
      const target = waveReady ? 1 : 0;
      stub.glowLevel = THREE.MathUtils.damp(stub.glowLevel, target, 4.2, dt);

      const distToLantern = _tmpPos.copy(lanternWorldPos).setY(0).distanceTo(stub.pos);
      const vis = computeStubVisualState({
        glowLevel: stub.glowLevel,
        distanceToLantern: distToLantern,
        revealRadius,
        lanternActive: lanternActiveFloat,
      });

      if (vis.mode === 'energy') {
        // REAL ELECTRIC ENERGY: permanent bright golden-white current with pulsing halo (visible even with lantern off)
        const lvl = vis.energyFactor;
        const travelingWave =
          0.84 + 0.28 * Math.sin(elapsed * 4.2 - stub.spec.orderInStage * 0.9 - stageIdx * 0.7);
        stub.mat.color.set('#ffd66b');
        stub.mat.emissive.set('#ffaf24');
        stub.mat.emissiveIntensity = 2.35 * lvl * travelingWave + (generatorStarted ? 0.7 * lvl : 0);
        stub.rig.haloMat.opacity = lvl * (0.42 * travelingWave);
      } else if (vis.mode === 'discovery') {
        // DISCOVERY LIGHT: calm muted amber strictly under Anı Feneri beam, zero ground halo, vanishes when lantern moves away
        const df = vis.discoveryFactor;
        stub.mat.color.set('#8f6b33');
        stub.mat.emissive.set('#c48a34');
        stub.mat.emissiveIntensity = 0.42 * df;
        stub.rig.haloMat.opacity = 0;
      } else {
        // HIDDEN / DARK: unrepaired stub outside lantern beam or with lantern turned off
        stub.mat.color.set('#1a252f');
        stub.mat.emissive.set('#000000');
        stub.mat.emissiveIntensity = 0;
        stub.rig.haloMat.opacity = 0;
      }

      if (vis.mode === 'energy' && stub.glowLevel > 0.35 && activeLantern && distToLantern < 4.8) {
        nearUnlockedStubLit = true;
      }
    }

    // 4) Storm-damage break points → sealed brass repair splices
    const newlyRepairedBreakIds: string[] = [];
    for (const br of this.breaks) {
      const stageIdx = br.spec.stage - 1;
      const state = evaluateBreakState(
        stageUnlocked[stageIdx],
        this.legProgress[stageIdx],
        br.spec.u,
        MAIN_STAGE_U_BOUNDS[stageIdx],
      );
      const distLantern = _tmpPos.copy(lanternWorldPos).distanceTo(br.pos);
      const lanternNear = activeLantern && distLantern <= revealRadius * 1.08;
      const troubleFlicker =
        state.phase === 'damaged'
          ? Math.pow(Math.max(0, Math.sin(elapsed * 4.8 + br.spec.u * 23)), 8)
          : 0.5 + 0.5 * Math.sin(elapsed * 3.2 + br.spec.u * 9);

      if (state.phase === 'repaired' && br.lastPhase !== 'repaired') {
        newlyRepairedBreakIds.push(br.spec.id);
      }
      if ((state.phase === 'repairing' || state.phase === 'repaired') && !br.sparkTriggered) {
        br.sparkTriggered = true;
        this.triggerBurst(br.pos, '#ffd270', 11, 1.05);
      }
      br.lastPhase = state.phase;
      this.applyBreakVisual(br.rig, state.repairBlend, troubleFlicker, lanternNear);
    }

    // 5) Traveling 3D energy pulse beads along repaired mainCurve & feedCurve
    // Bead 0: active leg repair wave head
    if (activeWaveHeadU >= 0) {
      this.mainCurve.getPointAt(Math.min(0.999, activeWaveHeadU), _tmpPos);
      this.pulseBeads[0].position.set(_tmpPos.x, _tmpPos.y + 0.08, _tmpPos.z);
      this.pulseBeads[0].scale.setScalar(1.18 + Math.sin(elapsed * 18) * 0.14);
      this.pulseBeads[0].visible = true;
      this.pulseBeadMats[0].opacity = 0.92;
    } else if (unlockedU > 0.05) {
      // Gentle rhythmic confirmation bead gliding across repaired segments
      const cycleU = ((elapsed * 0.24) % 1) * unlockedU;
      this.mainCurve.getPointAt(Math.min(0.998, cycleU), _tmpPos);
      this.pulseBeads[0].position.set(_tmpPos.x, _tmpPos.y + 0.06, _tmpPos.z);
      this.pulseBeads[0].scale.setScalar(generatorStarted ? 0.95 : 0.72);
      this.pulseBeads[0].visible = true;
      this.pulseBeadMats[0].opacity = generatorStarted ? 0.68 : 0.45;
    } else {
      this.pulseBeads[0].visible = false;
      this.pulseBeadMats[0].opacity = 0;
    }

    // Bead 1: generator power surge running back down mainCurve (u=1 → u=0)
    if (generatorStarted && powerProgress > 0.01 && powerProgress < 0.995) {
      const revU = Math.max(0.002, Math.min(0.998, 1 - powerProgress));
      this.mainCurve.getPointAt(revU, _tmpPos);
      this.pulseBeads[1].position.set(_tmpPos.x, _tmpPos.y + 0.09, _tmpPos.z);
      this.pulseBeads[1].scale.setScalar(1.45);
      this.pulseBeads[1].visible = true;
      this.pulseBeadMats[1].opacity = 0.95;
    } else if (generatorStarted) {
      const revCycleU = Math.max(0.002, 1 - ((elapsed * 0.28 + 0.5) % 1));
      this.mainCurve.getPointAt(revCycleU, _tmpPos);
      this.pulseBeads[1].position.set(_tmpPos.x, _tmpPos.y + 0.06, _tmpPos.z);
      this.pulseBeads[1].scale.setScalar(0.85);
      this.pulseBeads[1].visible = true;
      this.pulseBeadMats[1].opacity = 0.58;
    } else {
      this.pulseBeads[1].visible = false;
      this.pulseBeadMats[1].opacity = 0;
    }

    // Bead 2 & 3: generator → hero street lamp feed cable pulses
    if (generatorStarted && feedProgress > 0.01) {
      const headU = Math.min(0.998, feedProgress);
      this.feedCurve.getPointAt(headU, _tmpPos);
      this.pulseBeads[2].position.set(_tmpPos.x, _tmpPos.y + 0.08, _tmpPos.z);
      this.pulseBeads[2].scale.setScalar(feedProgress < 0.99 ? 1.3 : 0.85);
      this.pulseBeads[2].visible = true;
      this.pulseBeadMats[2].opacity = feedProgress < 0.99 ? 0.96 : 0.6;

      if (feedProgress > 0.85) {
        const feedCycle = (elapsed * 0.55) % 1;
        this.feedCurve.getPointAt(feedCycle, _tmpPos);
        this.pulseBeads[3].position.set(_tmpPos.x, _tmpPos.y + 0.06, _tmpPos.z);
        this.pulseBeads[3].scale.setScalar(0.75);
        this.pulseBeads[3].visible = true;
        this.pulseBeadMats[3].opacity = 0.58;
      } else {
        this.pulseBeads[3].visible = false;
        this.pulseBeadMats[3].opacity = 0;
      }
    } else {
      this.pulseBeads[2].visible = false;
      this.pulseBeadMats[2].opacity = 0;
      this.pulseBeads[3].visible = false;
      this.pulseBeadMats[3].opacity = 0;
    }

    // 6) Advance spark burst particles (zero allocations)
    let anySparkDirty = false;
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const p = this.sparkParticles[i];
      if (p.life <= 0) continue;
      anySparkDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        this.sparkPositions[i * 3 + 1] = -20;
        continue;
      }
      p.vy -= 7.2 * dt;
      this.sparkPositions[i * 3] += p.vx * dt;
      this.sparkPositions[i * 3 + 1] = Math.max(0.04, this.sparkPositions[i * 3 + 1] + p.vy * dt);
      this.sparkPositions[i * 3 + 2] += p.vz * dt;
    }
    if (anySparkDirty) {
      (this.sparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate =
        true;
    }

    return { nearUnlockedStubLit, newlyRepairedBreakIds };
  }

  public reset(): void {
    this.stageUnlockedAt = [null, null, null, null];
    this.legProgress = [0, 0, 0];

    this.mainCableMat.uniforms.uUnlockedU.value = 0;
    this.mainCableMat.uniforms.uWaveHeadU.value = -1;
    this.mainCableMat.uniforms.uPowerActive.value = 0;
    this.mainCableMat.uniforms.uPowerProgress.value = 0;
    this.mainCableMat.uniforms.uLanternActive.value = 1;
    this.feedCableMat.uniforms.uFeedProgress.value = 0;
    this.feedCableMat.uniforms.uLanternActive.value = 1;

    for (const stub of this.stubs) {
      stub.glowLevel = 0;
      stub.mat.color.set('#222f3a');
      stub.mat.emissive.set('#000000');
      stub.mat.emissiveIntensity = 0;
      stub.rig.haloMat.opacity = 0;
    }

    for (const br of this.breaks) {
      br.sparkTriggered = false;
      br.lastPhase = 'damaged';
      this.applyBreakVisual(br.rig, 0, 0, false);
    }

    for (let i = 0; i < this.pulseBeads.length; i += 1) {
      this.pulseBeads[i].visible = false;
      this.pulseBeadMats[i].opacity = 0;
    }

    for (let i = 0; i < SPARK_COUNT; i += 1) {
      this.sparkParticles[i].life = 0;
      this.sparkPositions[i * 3 + 1] = -20;
    }
    (this.sparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.mainTubeMesh.geometry.dispose();
    this.feedTubeMesh.geometry.dispose();
    this.mainCableMat.dispose();
    this.feedCableMat.dispose();
    this.sparkPoints.geometry.dispose();
    (this.sparkPoints.material as THREE.Material).dispose();
  }
}
