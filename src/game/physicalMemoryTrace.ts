import * as THREE from 'three';
import type { InspectableTraceCandidate } from './fieldNotebook';
import { ProceduralTexturePack } from './textures';
import { GENERATOR_POS, HERO_STREETLAMP_POS, ROUTE_NODE_DEFS } from './worldLayout';

export type MemoryLayerKind = 'physical_trace';

export type PhysicalTraceKind =
  | 'salt_scuff'
  | 'cable_trench'
  | 'maintenance_mark'
  | 'direction_mark'
  | 'relay_trace';

export type PhysicalTraceDecalKey =
  | 'repairMarkDecal'
  | 'chalkArrowDecal'
  | 'pierCorrosionDecal'
  | 'houseLegendDecal'
  | 'relayTraceDecal';

export type TraceVisibilityRule =
  | 'lantern_only'
  | 'lantern_after_stage'
  | 'lantern_or_repaired';

export interface PhysicalTraceDef {
  id: string;
  layer: MemoryLayerKind;
  kind: PhysicalTraceKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  decalKey: PhysicalTraceDecalKey;
  tintHex: string;
  maxOpacity: number;
  /** Minimum puzzle route stage required to unlock this trace (0 = available from start) */
  requiredStage: 0 | 1 | 2 | 3;
  nodeId: 'node_1_start' | 'node_2_detour' | 'node_3_generator' | null;
  visibilityRule: TraceVisibilityRule;
  /** Optional ground plane height override (e.g., 0.074 flush over interior wooden floors) */
  yOffset?: number;
  /** Whether illuminating this trace counts toward revealing the old amber cable color clue */
  countsAsCableColorClue: boolean;
}

export interface TraceVisibilityInput {
  def: PhysicalTraceDef;
  distanceToLantern: number;
  revealRadius: number;
  lanternActive: number;
  unlockedStage: number;
  repaired: boolean;
  discovered: boolean;
  /** Optional wall/floor line-of-sight check (defaults to true for backward compatibility) */
  lineOfSightClear?: boolean;
}

export interface TraceVisibilityResult {
  /** Whether the mesh should be submitted to the GPU this frame */
  shouldRender: boolean;
  /** Whether the trace is actively revealed by the lantern right now */
  illuminatedByLantern: boolean;
  /** True only on the transition when a trace becomes newly discovered */
  shouldMarkDiscovered: boolean;
  /** Multiplier for shader opacity boost (strictly 0 when lantern is off unless repaired trench) */
  boostValue: number;
  /** Subtle tint multiplier distinguishing previously discovered traces while illuminated */
  discoveredAccent: number;
}

function createPhysicalTraceDefs(): readonly PhysicalTraceDef[] {
  const n1 = ROUTE_NODE_DEFS[0];
  const n2 = ROUTE_NODE_DEFS[1];
  const n3 = ROUTE_NODE_DEFS[2];

  const feedStartX = GENERATOR_POS.x + 0.68;
  const feedStartZ = GENERATOR_POS.z - 0.05;
  const midX = (feedStartX + HERO_STREETLAMP_POS.x) * 0.5;
  const midZ = (feedStartZ + HERO_STREETLAMP_POS.z) * 0.5;
  const angleToLamp = Math.atan2(HERO_STREETLAMP_POS.x - feedStartX, HERO_STREETLAMP_POS.z - feedStartZ);

  return [
    // A. İskele — salt/corrosion halo, departed amber cable scuff & directional marks heading west
    {
      id: 'trace_pier_mark',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: n1.x,
      z: n1.z + 0.65,
      width: 2.25,
      depth: 2.25,
      rotY: 0.0,
      decalKey: 'pierCorrosionDecal',
      tintHex: '#e2b254',
      maxOpacity: 0.84,
      requiredStage: 0,
      nodeId: 'node_1_start',
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: true,
    },
    {
      id: 'trace_arrow_1',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: 6.4,
      z: -8.1,
      width: 1.25,
      depth: 1.7,
      rotY: -Math.PI * 0.46,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.68,
      requiredStage: 1,
      nodeId: 'node_1_start',
      visibilityRule: 'lantern_after_stage',
      countsAsCableColorClue: true,
    },
    {
      id: 'trace_arrow_2',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: 1.6,
      z: -4.6,
      width: 1.28,
      depth: 1.72,
      rotY: -Math.PI * 0.24,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.66,
      requiredStage: 1,
      nodeId: 'node_1_start',
      visibilityRule: 'lantern_after_stage',
      countsAsCableColorClue: true,
    },

    // B. Ev Duvarı — courtyard direction scuff & neutral △ ○ □ calibration mark below wall chart
    {
      id: 'trace_arrow_3',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: -4.2,
      z: 0.15,
      width: 1.25,
      depth: 1.7,
      rotY: -Math.PI * 0.5,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.64,
      requiredStage: 1,
      nodeId: 'node_2_detour',
      visibilityRule: 'lantern_after_stage',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_house_wall',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: n2.x,
      z: n2.z + 0.22,
      width: 2.2,
      depth: 2.2,
      rotY: -0.05,
      decalKey: 'houseLegendDecal',
      tintHex: '#e0b35e',
      maxOpacity: 0.84,
      requiredStage: 0,
      nodeId: 'node_2_detour',
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_arrow_4',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: -6.85,
      z: -4.5,
      width: 1.25,
      depth: 1.7,
      rotY: -0.45,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.66,
      requiredStage: 2,
      nodeId: 'node_2_detour',
      visibilityRule: 'lantern_after_stage',
      countsAsCableColorClue: false,
    },

    // C. Yol Kenarı — 4-channel linked relay schematic etched around the recessed hatch
    {
      id: 'trace_roadside_box',
      layer: 'physical_trace',
      kind: 'relay_trace',
      x: n3.x,
      z: n3.z,
      width: 2.25,
      depth: 2.25,
      rotY: 0.08,
      decalKey: 'relayTraceDecal',
      tintHex: '#e2a944',
      maxOpacity: 0.82,
      requiredStage: 0,
      nodeId: 'node_3_generator',
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_arrow_5',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: -3.35,
      z: -11.4,
      width: 1.25,
      depth: 1.7,
      rotY: -0.05,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.68,
      requiredStage: 3,
      nodeId: 'node_3_generator',
      visibilityRule: 'lantern_after_stage',
      countsAsCableColorClue: true,
    },
    {
      id: 'trace_gen_skid',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: GENERATOR_POS.x + 1.0,
      z: GENERATOR_POS.z + 0.75,
      width: 1.85,
      depth: 1.85,
      rotY: 0.22,
      decalKey: 'repairMarkDecal',
      tintHex: '#e0a538',
      maxOpacity: 0.74,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },

    // D. Old buried feed trench running from generator bay to hero street lamp
    {
      id: 'trace_lamp_trench',
      layer: 'physical_trace',
      kind: 'cable_trench',
      x: midX,
      z: midZ,
      width: 1.25,
      depth: 2.35,
      rotY: angleToLamp,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a03c',
      maxOpacity: 0.7,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_or_repaired',
      countsAsCableColorClue: false,
    },

    // E. Genişletilmiş alan keşif izleri (Güney Meydanı, Arka Bahçe, Kuzey Meydanı, İskele Ucu)
    {
      id: 'trace_south_plaza_scuff',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: -10.2,
      z: 20.8,
      width: 2.05,
      depth: 2.05,
      rotY: 0.42,
      decalKey: 'repairMarkDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.72,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_south_bench_mark',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: -1.8,
      z: 21.4,
      width: 1.45,
      depth: 1.85,
      rotY: -0.18,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.66,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_west_garden_wheel',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: -20.4,
      z: -3.2,
      width: 2.1,
      depth: 2.1,
      rotY: 1.48,
      decalKey: 'repairMarkDecal',
      tintHex: '#dfb15c',
      maxOpacity: 0.74,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_west_wall_chalk',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: -20.2,
      z: -13.2,
      width: 1.35,
      depth: 1.75,
      rotY: 0.62,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.66,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_north_yard_spool',
      layer: 'physical_trace',
      kind: 'cable_trench',
      x: -10.6,
      z: -21.2,
      width: 2.0,
      depth: 2.0,
      rotY: -0.35,
      decalKey: 'repairMarkDecal',
      tintHex: '#e0a538',
      maxOpacity: 0.75,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_north_shed_door',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: -15.6,
      z: -23.4,
      width: 1.95,
      depth: 1.95,
      rotY: 0.05,
      decalKey: 'relayTraceDecal',
      tintHex: '#e2a944',
      maxOpacity: 0.76,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_north_seawall_mark',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: 1.4,
      z: -25.4,
      width: 2.15,
      depth: 2.15,
      rotY: -0.25,
      decalKey: 'pierCorrosionDecal',
      tintHex: '#e2b254',
      maxOpacity: 0.76,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_pier_end_mooring',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: 28.4,
      z: -7.2,
      width: 2.35,
      depth: 2.35,
      rotY: 0.12,
      decalKey: 'pierCorrosionDecal',
      tintHex: '#e2b254',
      maxOpacity: 0.8,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },

    // F. Ev içleri ve Deniz Feneri izleri (tüm girilebilir mekânlara eşit dağıtım)
    {
      id: 'trace_locked_house_floor',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: -11.9,
      z: -4.9,
      width: 2.05,
      depth: 2.05,
      rotY: 0.28,
      decalKey: 'repairMarkDecal',
      tintHex: '#e2b254',
      maxOpacity: 0.78,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      yOffset: 0.076,
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_south_house_floor',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: -13.1,
      z: 12.1,
      width: 2.05,
      depth: 2.05,
      rotY: -0.22,
      decalKey: 'houseLegendDecal',
      tintHex: '#e0b35e',
      maxOpacity: 0.76,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      yOffset: 0.076,
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_north_house_floor',
      layer: 'physical_trace',
      kind: 'relay_trace',
      x: -23.9,
      z: -23.8,
      width: 2.05,
      depth: 2.05,
      rotY: 0.14,
      decalKey: 'relayTraceDecal',
      tintHex: '#e2a944',
      maxOpacity: 0.76,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      yOffset: 0.076,
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_west_house_floor',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: -30.7,
      z: -5.1,
      width: 1.85,
      depth: 2.1,
      rotY: 0.78,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.74,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      yOffset: 0.076,
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_lighthouse_causeway',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: 34.0,
      z: -7.2,
      width: 2.1,
      depth: 2.1,
      rotY: -0.15,
      decalKey: 'pierCorrosionDecal',
      tintHex: '#e2b254',
      maxOpacity: 0.8,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_lighthouse_floor',
      layer: 'physical_trace',
      kind: 'maintenance_mark',
      x: 38.2,
      z: -6.7,
      width: 2.0,
      depth: 2.0,
      rotY: 0.36,
      decalKey: 'relayTraceDecal',
      tintHex: '#e0b35e',
      maxOpacity: 0.8,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      yOffset: 0.076,
      countsAsCableColorClue: false,
    },

    // G. Açılış bölümü kıyı izleri (kıyı enkazından sıcak ev girişine yönelen nötr izler)
    {
      id: 'trace_opening_driftwood',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: 1.45,
      z: 6.2,
      width: 1.95,
      depth: 1.95,
      rotY: -0.52,
      decalKey: 'pierCorrosionDecal',
      tintHex: '#e2b254',
      maxOpacity: 0.78,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_opening_wet_steps',
      layer: 'physical_trace',
      kind: 'direction_mark',
      x: -1.2,
      z: 9.0,
      width: 1.45,
      depth: 1.9,
      rotY: -2.32,
      decalKey: 'chalkArrowDecal',
      tintHex: '#d8a64e',
      maxOpacity: 0.74,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
    {
      id: 'trace_opening_porch_mud',
      layer: 'physical_trace',
      kind: 'salt_scuff',
      x: -4.8,
      z: 11.8,
      width: 1.9,
      depth: 1.9,
      rotY: -1.55,
      decalKey: 'repairMarkDecal',
      tintHex: '#dfb15c',
      maxOpacity: 0.76,
      requiredStage: 0,
      nodeId: null,
      visibilityRule: 'lantern_only',
      countsAsCableColorClue: false,
    },
  ];
}

export const PHYSICAL_TRACE_DEFS: readonly PhysicalTraceDef[] = createPhysicalTraceDefs();

/**
 * Pure visibility & discovery rule for a single Physical Trace decal.
 * Separates temporary lantern illumination from persistent discovery state so
 * turning the lantern OFF hides hidden traces without wiping discovered progress.
 */
export function evaluateTraceVisibility(input: TraceVisibilityInput): TraceVisibilityResult {
  const {
    def,
    distanceToLantern,
    revealRadius,
    lanternActive,
    unlockedStage,
    repaired,
    discovered,
    lineOfSightClear,
  } = input;
  const stageUnlocked = unlockedStage >= def.requiredStage;
  const losClear = lineOfSightClear !== false;
  const withinBeam = lanternActive > 0.04 && distanceToLantern <= revealRadius * 1.04;
  const clearlyLit = lanternActive > 0.35 && distanceToLantern <= revealRadius * 0.92;
  const repairBoostAllowed = def.visibilityRule === 'lantern_or_repaired' && repaired;

  // Stage-gated route arrows remain hidden until their preceding node puzzle is solved
  const allowedByStage = def.visibilityRule !== 'lantern_after_stage' || stageUnlocked;
  const illuminatedByLantern = allowedByStage && withinBeam && losClear;
  const shouldRender = illuminatedByLantern || repairBoostAllowed;
  const shouldMarkDiscovered = allowedByStage && clearlyLit && losClear && !discovered;

  return {
    shouldRender,
    illuminatedByLantern,
    shouldMarkDiscovered,
    boostValue: repairBoostAllowed ? 1 : 0,
    // Already-discovered traces read slightly warmer/crisper only while illuminated
    discoveredAccent: discovered ? 1.12 : 1.0,
  };
}

interface TraceRuntimeItem {
  def: PhysicalTraceDef;
  worldPos: THREE.Vector3;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  discovered: boolean;
}

export interface TraceUpdateSummary {
  /** True when at least one cable-color clue trace is actively illuminated by the lantern */
  anyCableColorClueLit: boolean;
  /** Trace IDs newly discovered during this frame (for optional persistence) */
  newlyDiscoveredIds: string[];
  /** Traces actively illuminated by the lantern this frame (for explicit player inspection) */
  illuminatedCandidates: InspectableTraceCandidate[];
}

/**
 * PhysicalMemoryTrace renders grounded, data-driven historical maintenance traces
 * flush on wet cobblestone & pier decking. Every trace stays hidden when the Anı Feneri
 * is off (except the repaired generator-to-lamp trench shimmer) while keeping its
 * discovered state separated and persistable.
 */
export class PhysicalMemoryTrace {
  public readonly root = new THREE.Group();
  private readonly items: TraceRuntimeItem[] = [];
  private readonly revealVec = new THREE.Vector3();

  constructor(textures: ProceduralTexturePack) {
    this.root.name = 'physical_memory_traces';

    const createTraceMat = (
      map: THREE.CanvasTexture,
      tintHex: string,
      maxOpacity: number,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: map },
          uTint: { value: new THREE.Color(tintHex) },
          uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
          uRevealRadius: { value: 5.8 },
          uLanternActive: { value: 0 },
          uMaxOpacity: { value: maxOpacity },
          uBoost: { value: 0 },
          uDiscoveredAccent: { value: 1 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform vec3 uTint;
          uniform vec3 uLanternPos;
          uniform float uRevealRadius;
          uniform float uLanternActive;
          uniform float uMaxOpacity;
          uniform float uBoost;
          uniform float uDiscoveredAccent;

          varying vec2 vUv;
          varying vec3 vWorldPos;

          void main() {
            float dist = distance(vWorldPos, uLanternPos);
            float reveal = (1.0 - smoothstep(uRevealRadius * 0.25, uRevealRadius, dist)) * uLanternActive;
            float mask = max(reveal, uBoost * 0.42);
            if (mask < 0.01) discard;

            vec4 tex = texture2D(uMap, vUv);
            float alpha = min(1.0, tex.a * uMaxOpacity * mask * uDiscoveredAccent);
            if (alpha < 0.01) discard;

            gl_FragColor = vec4(tex.rgb * uTint, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

    for (const def of PHYSICAL_TRACE_DEFS) {
      const geo = new THREE.PlaneGeometry(def.width, def.depth);
      geo.rotateX(-Math.PI / 2);
      const texture = textures[def.decalKey];
      const material = createTraceMat(texture, def.tintHex, def.maxOpacity);
      const mesh = new THREE.Mesh(geo, material);
      const yPos = def.yOffset ?? 0.042;
      mesh.position.set(def.x, yPos, def.z);
      mesh.rotation.y = def.rotY;
      mesh.visible = false; // Culled until illuminated or repaired to save mobile GPU fillrate
      this.root.add(mesh);

      this.items.push({
        def,
        worldPos: new THREE.Vector3(def.x, yPos + 0.04, def.z),
        mesh,
        material,
        discovered: false,
      });
    }
  }

  public getDiscoveredIds(): string[] {
    return this.items.filter((i) => i.discovered).map((i) => i.def.id);
  }

  public hydrateDiscoveredIds(ids: Iterable<string>): void {
    const idSet = new Set(ids);
    for (const item of this.items) {
      item.discovered = idSet.has(item.def.id);
    }
  }

  /**
   * Updates CPU-culled lantern-gated visibility and tracks persistent trace discoveries.
   * @param unlockedStage Highest solved node count (0=start, 1=pier solved, 2=house solved, 3=roadside solved)
   */
  public update(
    lanternWorldPos: THREE.Vector3,
    revealRadius: number,
    lanternActiveFloat: number,
    repairedBoost: number,
    unlockedStage = 0,
    isLineOfSightClear?: (traceId: string, worldPos: THREE.Vector3) => boolean,
  ): TraceUpdateSummary {
    let anyCableColorClueLit = false;
    const newlyDiscoveredIds: string[] = [];
    const illuminatedCandidates: InspectableTraceCandidate[] = [];
    this.revealVec.copy(lanternWorldPos);
    const isRepaired = repairedBoost > 0.5;

    for (const item of this.items) {
      const dist = item.worldPos.distanceTo(this.revealVec);
      const stageUnlocked = unlockedStage >= item.def.requiredStage;
      const candidateInBeam =
        lanternActiveFloat > 0.04 &&
        dist <= revealRadius * 1.04 &&
        (item.def.visibilityRule !== 'lantern_after_stage' || stageUnlocked);
      // Only invoke wall/floor occlusion check for traces that are actually in range & unlocked
      const losClear =
        candidateInBeam && isLineOfSightClear
          ? isLineOfSightClear(item.def.id, item.worldPos)
          : true;

      const vis = evaluateTraceVisibility({
        def: item.def,
        distanceToLantern: dist,
        revealRadius,
        lanternActive: lanternActiveFloat,
        unlockedStage,
        repaired: isRepaired,
        discovered: item.discovered,
        lineOfSightClear: losClear,
      });

      if (vis.shouldMarkDiscovered) {
        item.discovered = true;
        newlyDiscoveredIds.push(item.def.id);
      }

      if (vis.illuminatedByLantern) {
        illuminatedCandidates.push({
          traceId: item.def.id,
          distance: dist,
          illuminatedByLantern: true,
          lanternActive: lanternActiveFloat,
        });
      }

      item.mesh.visible = vis.shouldRender;
      if (!vis.shouldRender) {
        continue;
      }

      const u = item.material.uniforms;
      u.uLanternPos.value.copy(this.revealVec);
      u.uRevealRadius.value = revealRadius;
      u.uLanternActive.value = vis.illuminatedByLantern ? lanternActiveFloat : 0;
      u.uBoost.value = vis.boostValue;
      u.uDiscoveredAccent.value = vis.discoveredAccent;

      if (
        item.def.countsAsCableColorClue &&
        vis.illuminatedByLantern &&
        lanternActiveFloat > 0.35 &&
        dist <= revealRadius * 0.92
      ) {
        anyCableColorClueLit = true;
      }
    }

    return { anyCableColorClueLit, newlyDiscoveredIds, illuminatedCandidates };
  }

  public clearTemporaryVisibility(): void {
    for (const item of this.items) {
      item.mesh.visible = false;
      item.material.uniforms.uLanternActive.value = 0;
      item.material.uniforms.uBoost.value = 0;
    }
  }

  public reset(): void {
    for (const item of this.items) {
      item.discovered = false;
      item.mesh.visible = false;
      item.material.uniforms.uLanternActive.value = 0;
      item.material.uniforms.uBoost.value = 0;
      item.material.uniforms.uDiscoveredAccent.value = 1;
    }
  }

  public dispose(): void {
    for (const item of this.items) {
      item.mesh.geometry.dispose();
      item.material.dispose();
    }
    this.items.length = 0;
  }
}
