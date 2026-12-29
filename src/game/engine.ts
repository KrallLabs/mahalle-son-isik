import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CoastalAudio } from './audio';
import {
  CableNodeMarkerRig,
  CoastalHouseRig,
  CoastalTreeRig,
  createBrokenFence,
  createCableSpool,
  createCoastalBench,
  createCoastalHouse,
  createCoastalTree,
  createCrateAndBarrelCluster,
  createExplorerCharacter,
  createFallenLeaves,
  createFallenPlanksCluster,
  createFishingBoat,
  createGenerator,
  createHouseWallJunctionBox,
  createLighthouse,
  createLockedHouse,
  createMistBanks,
  createPerimeterStoneWall,
  createPierBollard,
  createPierJunctionBox,
  createPierLamp,
  createPierStructure,
  createRoadsideAccessBox,
  createRopeOrNetPile,
  createRubbleCluster,
  createStorageShed,
  createStreetLamp,
  createUtilityPole,
  ExplorerRig,
  FallenLeavesRig,
  GeneratorRig,
  LighthouseRig,
  LockedHouseRig,
  MistBankItem,
  PierLampRig,
  StreetLampRig,
} from './models';
import { CableRouteSystem } from './cableRoute';
import {
  clueIdForNodeId,
  GeneratorPuzzle,
  PUZZLE_CLUE_DEFS,
  TerminalPortId,
} from './generatorPuzzle';
import {
  HouseId,
  HouseLightingSequence,
} from './houseLighting';
import {
  isRouteNodeId,
  NodePuzzleController,
  RouteNodeId,
} from './nodePuzzles';
import {
  ActiveTraceInspectTarget,
  FieldNotebook,
  NotebookLoggedNotice,
  selectInspectableTrace,
} from './fieldNotebook';
import { evaluateElectricalLanternReading } from './electricalMemoryAdapter';
import { HumanMemoryController } from './humanMemory';
import { HumanMemoryRig } from './humanMemoryRig';
import {
  cycleContextualLayer,
  LanternLayerId,
  resolveContextualLayer,
} from './memoryLantern';
import { PhysicalMemoryTrace } from './physicalMemoryTrace';
import { getSpatialMemoryAnchor, SpatialMemoryController } from './spatialMemory';
import { SpatialMemoryRig } from './spatialMemoryRig';
import {
  clearPuzzleRecord,
  loadPuzzleRecord,
  savePuzzleRecord,
} from './puzzleStorage';
import {
  applyCameraOrbitDelta,
  canActivateGenerator as checkCanActivateGenerator,
  clampCameraSensitivity,
  computeOrbitCameraPosition,
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_CAMERA_PITCH,
  DEFAULT_CAMERA_SENSITIVITY,
  GENERATOR_INTERACT_DIST,
  isRunReadyToExtract,
  LANTERN_REVEAL_RADIUS_FOCUSED,
  LANTERN_REVEAL_RADIUS_NORMAL,
  MAX_FRAME_DELTA_SEC,
  MAX_STEP_PER_FRAME,
  MOVE_SPEED,
  movementStepRelativeToCamera,
  NODE_INTERACT_RADIUS,
  PLAYER_RADIUS,
  RouteNodeState,
  setLanternBasicFocus,
  stepInWorld,
  stepLanternBasicState,
  toggleLanternBasicState,
} from './simulation';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { CharacterGender, GamePhase, GameSnapshot, MoveInput, RouteNodeStatus } from './types';
import {
  CAMERA_BLOCKER_COLLIDERS,
  ENTERABLE_HOUSE_SPECS,
  GENERATOR_POS,
  getZoneAt,
  HERO_STREETLAMP_POS,
  LIGHTHOUSE_CENTER,
  LIGHTHOUSE_INTERIOR_BOUNDS,
  LOCKED_HOUSE_CENTER,
  PIER_LAMP_POSITIONS,
  PLAYER_SPAWN,
  resolveCameraObstruction,
  ROUTE_NODE_DEFS,
  SECONDARY_STREETLAMP_POSITIONS,
  WALKABLE_ZONES,
  WORLD_COLLIDERS,
  WORLD_OBSTACLES,
} from './worldLayout';

export interface EngineCallbacks {
  onSnapshot: (snapshot: GameSnapshot) => void;
  onNodeDiscovered: (node: { seq: number; id: string; label: string }) => void;
  onPuzzleEvent: (eventId: string, eventType: string, payload: Record<string, unknown>) => void;
  onLampLit: () => void;
}

interface InternalRouteNode {
  seq: number;
  id: string;
  label: string;
  pos: THREE.Vector3;
  discovered: boolean;
  marker: CableNodeMarkerRig;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _leafDummy = new THREE.Object3D();
const _winDarkColor = new THREE.Color('#101d28');
const _winWarmColor = new THREE.Color('#ffd894');
const _winLerpColor = new THREE.Color();
const BACKDROP_HOUSE_IDS: readonly HouseId[] = ['house_south', 'house_north', 'house_west'];

function detectSoftwareGl(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class CoastalStreetEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTexturePack;
  private readonly environmentTex: THREE.Texture;
  private readonly audio = new CoastalAudio();
  private readonly clock = new THREE.Clock();

  private explorer: ExplorerRig;
  private readonly generator: GeneratorRig;
  private readonly heroStreetLamp: StreetLampRig;
  private readonly secondaryStreetLamps: StreetLampRig[] = [];
  private readonly lockedHouse!: LockedHouseRig;
  private readonly pierLamps: PierLampRig[] = [];
  private readonly backdropHouses: CoastalHouseRig[] = [];
  private lighthouse!: LighthouseRig;
  private readonly coastalTrees: CoastalTreeRig[] = [];
  private readonly mistBanks: MistBankItem[] = [];
  private readonly fallenLeaves: FallenLeavesRig;
  private readonly floatingBoats: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  private readonly cableRoute: CableRouteSystem;
  private lanternRevealRadius = LANTERN_REVEAL_RADIUS_NORMAL;
  private lanternActiveFloat = 1;
  private readonly memoryTrace: PhysicalMemoryTrace;
  private readonly notebook = new FieldNotebook();
  private readonly spatialMemory = new SpatialMemoryController();
  private readonly spatialMemoryRig: SpatialMemoryRig;
  private readonly humanMemory = new HumanMemoryController();
  private readonly humanMemoryRig: HumanMemoryRig;
  private readonly puzzle = new GeneratorPuzzle();
  private readonly nodePuzzles = new NodePuzzleController();
  private readonly houseLighting = new HouseLightingSequence();
  private readonly routeNodes: InternalRouteNode[] = [];
  private readonly seaUniforms = { uTime: { value: 0 } };
  private readonly rainMotes: THREE.Points;

  private readonly keysPressed = new Set<string>();
  private touchMove: MoveInput = { x: 0, y: 0 };

  private phase: GamePhase = 'title';
  private characterGender: CharacterGender = 'male';
  private completionDismissed = false;
  private terminalPanelOpen = false;
  private nearNodeId: RouteNodeId | null = null;
  private openNodeId: RouteNodeId | null = null;
  private sparkFlash = 0;
  private cameraYaw = 0;
  private cameraPitch = DEFAULT_CAMERA_PITCH;
  private cameraSensitivity = DEFAULT_CAMERA_SENSITIVITY;
  private playerPos = new THREE.Vector3(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
  private playerYaw = 0;
  private walkCycle = 0;
  private footstepAccum = 0;

  private lanternOn = true;
  private lanternFocused = false;
  private lanternLayerOverride: LanternLayerId | null = null;
  private activeInspectTarget: ActiveTraceInspectTarget | null = null;
  private lastLoggedNotice: NotebookLoggedNotice | null = null;
  private noticeTimerSec = 0;
  private nearGenerator = false;
  private canActivateGen = false;
  private nearBarrier = false;
  private generatorStarted = false;
  private lampLit = false;
  private houseLit = false;
  private pierLit = false;
  private lampCallbackFired = false;
  private powerProgress = 0;
  private feedProgress = 0;
  private runId: string | null = null;
  private apiSyncError: string | null = null;
  private contextLost = false;
  private lastSnapshotKey = '';

  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 390, container.clientHeight || 844);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1e2c');
    this.scene.fog = new THREE.FogExp2('#102636', 0.025);

    const aspect = (container.clientWidth || 390) / (container.clientHeight || 844);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 58 : 48, aspect, 0.1, 220);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.environmentTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.environmentTex;
    pmremGenerator.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.cableRoute = new CableRouteSystem();
    this.scene.add(this.cableRoute.root);
    this.spatialMemoryRig = new SpatialMemoryRig();
    this.scene.add(this.spatialMemoryRig.root);
    this.humanMemoryRig = new HumanMemoryRig();
    this.scene.add(this.humanMemoryRig.root);

    this.setupLighting();
    this.buildSkyAndSea();
    this.buildNeighborhoodSurfaces();
    this.lockedHouse = this.buildLockedHouseZone();
    this.buildPierZone();
    this.buildUtilityLines();
    this.buildNaturalObstacles();
    this.buildTreesAndFog();

    this.fallenLeaves = createFallenLeaves(180);
    this.scene.add(this.fallenLeaves.mesh);

    this.explorer = createExplorerCharacter(this.textures, this.characterGender);
    this.explorer.root.position.copy(this.playerPos);
    this.scene.add(this.explorer.root);

    this.generator = createGenerator(this.textures);
    this.generator.root.position.set(GENERATOR_POS.x, 0, GENERATOR_POS.z);
    this.scene.add(this.generator.root);

    this.heroStreetLamp = createStreetLamp(this.textures, true);
    this.heroStreetLamp.root.position.set(HERO_STREETLAMP_POS.x, 0, HERO_STREETLAMP_POS.z);
    this.scene.add(this.heroStreetLamp.root);

    for (const pos of SECONDARY_STREETLAMP_POSITIONS) {
      const secondary = createStreetLamp(this.textures, false);
      secondary.root.position.set(pos.x, 0, pos.z);
      secondary.root.scale.set(0.92, 0.88, 0.92);
      this.scene.add(secondary.root);
      this.secondaryStreetLamps.push(secondary);
    }

    this.buildCableRoute();
    this.memoryTrace = new PhysicalMemoryTrace(this.textures);
    this.scene.add(this.memoryTrace.root);
    this.rainMotes = this.buildMistParticles();

    // Hydrate saved puzzle progress so generator state & street lights stay consistent across reloads
    this.hydrateSavedPuzzleState();

    this.camera.position.set(2.2, 4.4, 18.2);
    _currentLookAt.set(-1.2, 1.35, 5.2);
    this.camera.lookAt(_currentLookAt);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitSnapshot(true);
    this.clock.start();
    this.tick();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#5c89a6', '#11202c', 0.96);
    hemi.position.set(0, 34, 0);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight('#9bc4de', 0.74);
    moon.position.set(16, 26, 12);
    moon.castShadow = !this.isSoftwareGl;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.near = 2;
    moon.shadow.camera.far = 110;
    moon.shadow.camera.left = -40;
    moon.shadow.camera.right = 40;
    moon.shadow.camera.top = 40;
    moon.shadow.camera.bottom = -40;
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.03;
    this.scene.add(moon);

    const rim = new THREE.DirectionalLight('#4a7591', 0.44);
    rim.position.set(12, 8, -36);
    this.scene.add(rim);
  }

  private buildSkyAndSea(): void {
    const skyGeo = new THREE.SphereGeometry(130, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.textures.skyBackdrop,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);

    const seaGeo = new THREE.PlaneGeometry(240, 240, 36, 36);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#0b2434',
      roughness: 0.16,
      metalness: 0.68,
    });
    seaMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.seaUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        transformed.y += sin(position.x * 0.24 + uTime * 1.1) * 0.11
                       + cos(position.z * 0.30 + uTime * 0.85) * 0.09;
        `,
      );
    };
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.set(42, -1.25, -14);
    this.scene.add(sea);

    // Distant coastal cliffs/headlands framing the horizon
    const cliffMat = new THREE.MeshStandardMaterial({
      color: '#0f202c',
      roughness: 0.96,
      metalness: 0.0,
    });
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [56, -66, 28, 12, 22],
      [74, -26, 20, 9, 28],
      [-42, -52, 30, 14, 24],
      [-14, -74, 40, 11, 18],
      [-44, 24, 24, 10, 22],
    ];
    for (const [x, z, rx, ry, rz] of hillSpecs) {
      const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffMat);
      hill.scale.set(rx, ry, rz);
      hill.position.set(x, ry * 0.25 - 1.5, z);
      this.scene.add(hill);
    }
  }

  private buildNeighborhoodSurfaces(): void {
    // Zone A — Extended coastal street wet cobblestone deck (z = -29.0 .. +25.6)
    const streetMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughnessMap: this.textures.cobbleRoughness,
      bumpMap: this.textures.cobbleBump,
      bumpScale: 0.045,
      color: '#9db8c7',
      roughness: 0.72,
      metalness: 0.18,
    });
    const street = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.35, 54.6), streetMat);
    street.position.set(-0.3, -0.675, -1.7);
    street.receiveShadow = true;
    this.scene.add(street);

    // North Fisherman's Depot Yard stone apron (x = -19.2 .. -5.6, z = -29.0 .. -17.6)
    const apronMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughnessMap: this.textures.cobbleRoughness,
      color: '#7d94a3',
      roughness: 0.86,
      metalness: 0.08,
    });
    const northYard = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.32, 11.4), apronMat);
    northYard.position.set(-12.4, -0.66, -23.3);
    northYard.receiveShadow = true;
    this.scene.add(northYard);

    // South Coastal Plaza stone apron (x = -16.8 .. -5.6, z = +16.4 .. +25.6)
    const southPlaza = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.32, 9.2), apronMat);
    southPlaza.position.set(-11.2, -0.66, 21.0);
    southPlaza.receiveShadow = true;
    this.scene.add(southPlaza);

    // Ground backdrop extending far west behind expanded courtyard and yards
    const westGround = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 120),
      new THREE.MeshStandardMaterial({
        color: '#0b1822',
        roughness: 0.95,
        metalness: 0.02,
      }),
    );
    westGround.rotation.x = -Math.PI / 2;
    westGround.position.set(-42, -0.14, -4);
    this.scene.add(westGround);

    // East coastal curbs (interrupted cleanly where the pier connects: z = -9.9..-4.5)
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#2b3e4c',
      roughness: 0.78,
      metalness: 0.08,
    });
    const southEastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 30.2), curbMat);
    southEastCurb.position.set(5.9, 0.17, 10.6);
    southEastCurb.castShadow = true;
    southEastCurb.receiveShadow = true;
    this.scene.add(southEastCurb);

    const northEastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 19.2), curbMat);
    northEastCurb.position.set(5.9, 0.17, -19.5);
    northEastCurb.castShadow = true;
    northEastCurb.receiveShadow = true;
    this.scene.add(northEastCurb);

    // North seawall curb spanning street + north_yard
    const northCurb = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.34, 0.65), curbMat);
    northCurb.position.set(-6.5, 0.17, -29.0);
    northCurb.castShadow = true;
    northCurb.receiveShadow = true;
    this.scene.add(northCurb);

    // South plaza & street edge stone curb
    const southCurb = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.34, 0.65), curbMat);
    southCurb.position.set(-5.3, 0.17, 25.6);
    southCurb.castShadow = true;
    southCurb.receiveShadow = true;
    this.scene.add(southCurb);

    // Low perimeter stone walls framing north_yard west edge (split with open archway to house_north)
    const northYardWestWallN = createPerimeterStoneWall(3.9, 1.45, this.textures);
    northYardWestWallN.rotation.y = Math.PI / 2;
    northYardWestWallN.position.set(-19.2, 0, -27.05);
    this.scene.add(northYardWestWallN);

    const northYardWestWallS = createPerimeterStoneWall(4.9, 1.45, this.textures);
    northYardWestWallS.rotation.y = Math.PI / 2;
    northYardWestWallS.position.set(-19.2, 0, -20.05);
    this.scene.add(northYardWestWallS);

    const southPlazaWestWall = createPerimeterStoneWall(9.2, 1.45, this.textures);
    southPlazaWestWall.rotation.y = Math.PI / 2;
    southPlazaWestWall.position.set(-16.8, 0, 21.0);
    this.scene.add(southPlazaWestWall);

    // Cobblestone porch walkways connecting street/yards straight to each enterable house door
    const addWalkway = (cx: number, cz: number, w: number, d: number) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), apronMat);
      slab.position.set(cx, -0.14, cz);
      slab.receiveShadow = true;
      this.scene.add(slab);
    };
    addWalkway(-8.0, 12.0, 5.2, 3.2); // street -> house_south door
    addWalkway(-19.75, -23.8, 3.2, 3.0); // north_yard -> house_north door
    addWalkway(-26.55, -5.0, 3.4, 3.2); // west garden -> house_west door

    // Shoreline bollards (skip pier walkway opening!)
    for (const z of [23.2, 14.5, 8.6, -12.0, -18.0, -24.5]) {
      const bollard = createPierBollard();
      bollard.position.set(5.45, 0, z);
      this.scene.add(bollard);
    }

    // Backdrop neighboring houses outside the expanded walkable perimeter (framing skyline)
    // Index order maps to BACKDROP_HOUSE_IDS: house_south, house_north, house_west
    const backdropConfigs: Array<[number, number, number, number, number, string, boolean]> = [
      [-13.4, 12.0, 6.2, 7.2, 5.2, '#627885', true],
      [-24.2, -23.8, 6.4, 6.6, 5.0, '#5a6f7c', true],
      [-31.2, -5.0, 6.6, 8.2, 6.0, '#566c7a', false],
    ];
    for (const [x, z, w, d, h, tint, withSpill] of backdropConfigs) {
      const houseRig = createCoastalHouse(w, d, h, tint, this.textures, false, withSpill);
      houseRig.root.position.set(x, 0, z);
      this.scene.add(houseRig.root);
      this.backdropHouses.push(houseRig);
    }
  }

  private buildLockedHouseZone(): LockedHouseRig {
    // Zone B — Expanded courtyard & west back garden flush with street (x=-25.8..-5.6, z=-18.8..7.4)
    const courtyardMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughnessMap: this.textures.cobbleRoughness,
      color: '#7f98a8',
      roughness: 0.84,
      metalness: 0.08,
    });
    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(20.2, 1.32, 26.2), courtyardMat);
    courtyard.position.set(-15.7, -0.66, -5.7);
    courtyard.receiveShadow = true;
    this.scene.add(courtyard);

    // West courtyard stone perimeter wall split around archway leading to enterable house_west (z: -6.5..-3.5)
    const westWallN = createPerimeterStoneWall(12.3, 1.55, this.textures);
    westWallN.rotation.y = Math.PI / 2;
    westWallN.position.set(-25.8, 0, -12.65);
    this.scene.add(westWallN);

    const westWallS = createPerimeterStoneWall(10.9, 1.55, this.textures);
    westWallS.rotation.y = Math.PI / 2;
    westWallS.position.set(-25.8, 0, 1.95);
    this.scene.add(westWallS);

    // Partial north wall closing only the far-west garden flank beyond north_yard
    const northWestWall = createPerimeterStoneWall(7.0, 1.5, this.textures);
    northWestWall.position.set(-22.3, 0, -18.8);
    this.scene.add(northWestWall);

    const southWall = createPerimeterStoneWall(20.2, 1.5, this.textures);
    southWall.position.set(-15.7, 0, 7.4);
    this.scene.add(southWall);

    const lockedHouse = createLockedHouse(5.2, 6.4, 4.6, this.textures);
    lockedHouse.root.position.set(LOCKED_HOUSE_CENTER.x, 0, LOCKED_HOUSE_CENTER.z);
    this.scene.add(lockedHouse.root);
    return lockedHouse;
  }

  private buildPierZone(): void {
    // Zone C — Pier structure extending over the sea
    const pier = createPierStructure(this.textures);
    this.scene.add(pier);

    // Pier lamps (only middle lamp gets real PointLight for mobile performance)
    PIER_LAMP_POSITIONS.forEach((pos, idx) => {
      const lamp = createPierLamp(this.textures, idx === 1);
      lamp.root.position.set(pos.x, 0, pos.z);
      this.scene.add(lamp.root);
      this.pierLamps.push(lamp);
    });

    // Two small fishing boats gently bobbing in the water flanking the pier
    const boatNorth = createFishingBoat('#3b5968', false);
    boatNorth.position.set(14.5, -1.12, -12.8);
    boatNorth.rotation.y = Math.PI * 0.42;
    this.scene.add(boatNorth);
    this.floatingBoats.push({ mesh: boatNorth, baseY: -1.12, phase: 0.4 });

    const boatSouth = createFishingBoat('#6d4d3a', false);
    boatSouth.position.set(18.8, -1.12, -1.6);
    boatSouth.rotation.y = -Math.PI * 0.56;
    this.scene.add(boatSouth);
    this.floatingBoats.push({ mesh: boatSouth, baseY: -1.12, phase: 2.1 });

    const boatOuter = createFishingBoat('#46666d', false);
    boatOuter.position.set(34.4, -1.12, -12.6);
    boatOuter.rotation.y = Math.PI * 0.14;
    this.scene.add(boatOuter);
    this.floatingBoats.push({ mesh: boatOuter, baseY: -1.12, phase: 3.4 });

    // Coastal Lighthouse (Deniz Feneri) perched east of pier_end via stone causeway
    this.lighthouse = createLighthouse(this.textures);
    this.lighthouse.root.position.set(LIGHTHOUSE_CENTER.x, 0, LIGHTHOUSE_CENTER.z);
    this.scene.add(this.lighthouse.root);
  }

  private buildUtilityLines(): void {
    const polePositions: Array<[number, number]> = [
      [-5.45, 11.4],
      [-5.45, -1.2],
      [-5.45, -15.4],
    ];
    for (const [x, z] of polePositions) {
      const pole = createUtilityPole();
      pole.position.set(x, 0, z);
      this.scene.add(pole);
    }

    // Lightweight sagging overhead cable lines connecting utility poles & generator
    const wireMat = new THREE.LineBasicMaterial({ color: '#1a2730', transparent: true, opacity: 0.78 });
    const addSagLine = (a: THREE.Vector3, b: THREE.Vector3, sag = 0.55) => {
      const mid = new THREE.Vector3().lerpVectors(a, b, 0.5);
      mid.y -= sag;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const pts = curve.getPoints(12);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      this.scene.add(new THREE.Line(geo, wireMat));
    };

    addSagLine(new THREE.Vector3(-5.2, 5.75, 11.4), new THREE.Vector3(-5.2, 5.75, -1.2), 0.7);
    addSagLine(new THREE.Vector3(-5.2, 5.75, -1.2), new THREE.Vector3(-5.2, 5.75, -15.4), 0.75);
    addSagLine(new THREE.Vector3(-5.2, 5.75, -1.2), new THREE.Vector3(-9.4, 3.8, -4.1), 0.65);
    addSagLine(new THREE.Vector3(-5.2, 5.75, -15.4), new THREE.Vector3(GENERATOR_POS.x, 1.9, GENERATOR_POS.z - 0.02), 0.25);
    addSagLine(new THREE.Vector3(-5.2, 5.75, -15.4), new THREE.Vector3(5.2, 4.1, -9.25), 0.72);
  }

  private buildNaturalObstacles(): void {
    // Visual props strictly matching WORLD_OBSTACLES colliders
    for (const obs of WORLD_OBSTACLES) {
      let mesh: THREE.Group | null = null;
      switch (obs.kind) {
        case 'fallen_planks':
          mesh = createFallenPlanksCluster(obs.width, obs.depth, this.textures);
          break;
        case 'rubble':
          mesh = createRubbleCluster(obs.width, obs.depth, this.textures);
          break;
        case 'broken_fence':
          mesh = createBrokenFence(obs.width, obs.depth, this.textures);
          break;
        case 'crates':
        case 'barrels':
        case 'pier_crates':
          mesh = createCrateAndBarrelCluster(obs.kind, obs.width, obs.depth, this.textures);
          break;
        case 'rope_pile':
        case 'net_pile':
          mesh = createRopeOrNetPile(obs.kind, obs.width, obs.depth);
          break;
        case 'beached_boat':
          mesh = createFishingBoat('#5b4634', true);
          break;
        case 'storage_shed':
          mesh = createStorageShed(obs.width, obs.depth, obs.height, this.textures);
          break;
        case 'cable_spool':
          mesh = createCableSpool(obs.width, obs.depth, this.textures);
          break;
        case 'coastal_bench':
          mesh = createCoastalBench(obs.width, obs.depth, this.textures);
          break;
        default:
          // locked_house, generator, street_lamp, pier_lamp built via specialized rigs
          break;
      }
      if (mesh) {
        mesh.position.set(obs.x, 0, obs.z);
        this.scene.add(mesh);
      }
    }
  }

  private buildTreesAndFog(): void {
    // Stylized coastal trees placed strictly outside walkable lanes (framing expanded edges & skyline)
    const treeSpecs: Array<[number, number, number, number]> = [
      [-8.4, 16.5, 1.05, 1.0],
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
    for (const [x, z, scale, seed] of treeSpecs) {
      const tree = createCoastalTree(this.textures, scale, seed);
      tree.root.position.set(x, 0, z);
      this.scene.add(tree.root);
      this.coastalTrees.push(tree);
    }

    const banks = createMistBanks(this.textures);
    for (const bank of banks) {
      this.scene.add(bank.mesh);
      this.mistBanks.push(bank);
    }
  }

  private buildCableRoute(): void {
    for (const def of ROUTE_NODE_DEFS) {
      let marker: CableNodeMarkerRig;
      const pos = new THREE.Vector3(def.x, 0.08, def.z);

      if (def.seq === 0) {
        // Node 1 — İskele: timber-mounted marine box on north pier edge facing deck
        marker = createPierJunctionBox(this.textures);
        marker.root.position.set(def.x, 0, -9.35);
      } else if (def.seq === 1) {
        // Node 2 — Ev Duvarı: wall-mounted junction box & color↔shape legend flush on south house wall
        marker = createHouseWallJunctionBox(this.textures);
        marker.root.position.set(def.x, 0, -1.8);
      } else {
        // Node 3 — Yol Kenarı: low recessed ground inspection hatch beside west street curb
        marker = createRoadsideAccessBox();
        marker.root.position.set(def.x, 0, def.z);
      }

      this.scene.add(marker.root);

      this.routeNodes.push({
        seq: def.seq,
        id: def.id,
        label: def.label,
        pos,
        discovered: false,
        marker,
      });
    }
  }

  private applyNodeRepairVisual(node: InternalRouteNode, repaired: boolean): void {
    node.marker.slitMat.emissiveIntensity = repaired ? 2.4 : 0.12;
    if (node.marker.repairClampMat) {
      node.marker.repairClampMat.color.set(repaired ? '#c79335' : '#6e5832');
      node.marker.repairClampMat.emissiveIntensity = repaired ? 1.15 : 0.04;
    }
    if (node.marker.statusRingMat) {
      node.marker.statusRingMat.color.set(repaired ? '#fbbf24' : '#5f879e');
      node.marker.statusRingMat.opacity = repaired ? 0.36 : 0.22;
    }
  }

  private buildMistParticles(): THREE.Points {
    const count = 170;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -36 + Math.random() * 80;
      positions[i * 3 + 1] = 0.5 + Math.random() * 5.6;
      positions[i * 3 + 2] = -31 + Math.random() * 58;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#a3c0d1',
      size: 0.09,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    return points;
  }

  private toRouteNodeStates(): RouteNodeState[] {
    return this.routeNodes.map((n) => ({
      seq: n.seq,
      id: n.id,
      label: n.label,
      x: n.pos.x,
      z: n.pos.z,
      discovered: n.discovered,
    }));
  }

  private clearActiveInputs(): void {
    this.keysPressed.clear();
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.lanternFocused = false;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.75 ? 58 : 48;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearActiveInputs();
      this.emitSnapshot(true);
    } else {
      this.clock.getDelta();
    }
  };

  private handleWindowBlur = (): void => {
    this.clearActiveInputs();
    this.emitSnapshot(false);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keysPressed.add(e.code);

    if (e.code === 'KeyE' || e.code === 'Enter') {
      if (this.phase === 'playing') {
        if (this.openNodeId) {
          return;
        }
        if (this.nearNodeId) {
          const nextNode = this.getNextUndiscoveredNode();
          const target = this.routeNodes.find((n) => n.id === this.nearNodeId);
          if (target && !target.discovered && nextNode && nextNode.id === target.id) {
            this.openNodePuzzle(this.nearNodeId);
            return;
          }
        }
        if (this.nearGenerator && !this.generatorStarted) {
          if (this.puzzle.canStartGeneratorNow()) {
            this.activateGenerator();
          } else {
            this.toggleTerminalPanel(true);
          }
        }
      }
    }
    if (e.code === 'Escape') {
      if (this.openNodeId) {
        this.closeNodePuzzle();
      } else if (this.terminalPanelOpen) {
        this.terminalPanelOpen = false;
        this.emitSnapshot(true);
      }
    }
    if (e.code === 'KeyF' && this.phase === 'playing') {
      this.toggleLantern();
    }
    if (e.code === 'Space' && this.phase === 'playing') {
      this.setLanternFocus(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
    if (e.code === 'Space') {
      this.setLanternFocus(false);
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.clearActiveInputs();
    this.emitSnapshot(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.clock.getDelta();
    this.emitSnapshot(true);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.phase === 'title') {
      this.phase = this.lampLit ? 'completed' : this.generatorStarted ? 'powered' : 'playing';
      if (this.lampLit) {
        this.completionDismissed = true;
      }
      this.clock.getDelta();
      this.emitSnapshot(true);
    }
  }

  private persistPuzzleState(): void {
    savePuzzleRecord({
      version: 2,
      savedAtMs: Date.now(),
      puzzle: this.puzzle.getState(),
      discoveredNodeIds: this.routeNodes.filter((n) => n.discovered).map((n) => n.id),
      discoveredTraceIds: this.memoryTrace.getDiscoveredIds(),
      inspectedTraceIds: this.notebook.getLoggedIds(),
      streetLit: this.lampLit,
    });
  }

  private hydrateSavedPuzzleState(): void {
    const saved = loadPuzzleRecord();
    if (!saved) return;

    this.puzzle.hydrateFrom(saved.puzzle);
    this.nodePuzzles.hydrateSolvedNodeIds(saved.discoveredNodeIds);
    if (saved.discoveredTraceIds && saved.discoveredTraceIds.length > 0) {
      this.memoryTrace.hydrateDiscoveredIds(saved.discoveredTraceIds);
    }
    if (saved.inspectedTraceIds && saved.inspectedTraceIds.length > 0) {
      this.notebook.hydrateLoggedIds(saved.inspectedTraceIds);
    }
    const idSet = new Set(saved.discoveredNodeIds);
    for (const node of this.routeNodes) {
      if (idSet.has(node.id)) {
        node.discovered = true;
        this.applyNodeRepairVisual(node, true);
        if (node.seq === 0 || node.seq === 1 || node.seq === 2) {
          this.cableRoute.markStageUnlocked(node.seq, -10, true);
        }
      }
    }

    const state = this.puzzle.getState();
    if (state.repairedPort === 'B') {
      this.generator.jumperWire.visible = true;
      this.generator.portBMat.emissiveIntensity = 1.6;
    }

    if (state.generatorStarted) {
      this.generatorStarted = true;
      this.powerProgress = 1;
      this.feedProgress = 1;
      this.cableRoute.markStageUnlocked(3, -10, true);
      this.generator.lever.rotation.x = 0.55;
      this.generator.pilotMat.emissiveIntensity = 2.8;
      this.generator.beaconLight.intensity = 4.5;
    }

    if (saved.streetLit || state.streetLit) {
      this.lampLit = true;
      this.houseLighting.hydrateLit();
      this.houseLit = true;
      this.pierLit = false;
      this.lampCallbackFired = true;
      for (const [idx, lamp] of [this.heroStreetLamp, ...this.secondaryStreetLamps].entries()) {
        const scale = idx === 0 ? 1 : 0.78;
        lamp.bulbMat.emissiveIntensity = 4.2 * scale;
        lamp.glassMat.emissiveIntensity = 1.45 * scale;
        if (lamp.lampLight) lamp.lampLight.intensity = 52;
        lamp.coneMat.opacity = 0.1 * scale;
        lamp.groundPoolMat.opacity = 0.6 * scale;
      }
      this.applyHouseLightingFrames(0);
    }
  }

  private applyHouseLightingFrames(elapsed: number): void {
    const windowCounts: Record<HouseId, number> = {
      locked_house: this.lockedHouse.windowMats.length,
      house_south: this.backdropHouses[0]?.windowMats.length ?? 4,
      house_north: this.backdropHouses[1]?.windowMats.length ?? 4,
      house_west: this.backdropHouses[2]?.windowMats.length ?? 4,
    };
    const frames = this.houseLighting.evaluate(elapsed, windowCounts);

    const applyToHouse = (
      windowMats: THREE.MeshStandardMaterial[],
      silhouetteMovers: LockedHouseRig['silhouetteMovers'],
      frameLevel: number,
      frameIntensity: number,
      windowLevels: number[],
    ) => {
      for (let i = 0; i < windowMats.length; i += 1) {
        const wMat = windowMats[i];
        const wFactor = windowLevels[i] ?? frameLevel;
        _winLerpColor.copy(_winDarkColor).lerp(_winWarmColor, wFactor);
        wMat.color.copy(_winLerpColor);
        wMat.emissiveIntensity = frameLevel > 0.001 ? wFactor * frameIntensity : 0;
      }
      for (const m of silhouetteMovers) {
        const drift = frameLevel > 0.12 ? Math.sin(elapsed * 0.72 + m.phase) * m.amp * frameLevel : 0;
        if (m.axis === 'x') {
          m.mesh.position.x = m.baseX + drift;
        } else {
          m.mesh.position.z = m.baseZ + drift;
        }
      }
    };

    for (const frame of frames) {
      if (frame.id === 'locked_house') {
        applyToHouse(
          this.lockedHouse.windowMats,
          this.lockedHouse.silhouetteMovers,
          frame.level,
          frame.intensity,
          frame.windowLevels,
        );
        this.lockedHouse.porchBulbMat.emissiveIntensity = frame.level * 2.8;
        this.lockedHouse.porchLight.intensity = frame.level * 26;
        this.lockedHouse.porchPoolMat.opacity = frame.level * 0.52;
      } else {
        const idx = BACKDROP_HOUSE_IDS.indexOf(frame.id);
        const house = idx >= 0 ? this.backdropHouses[idx] : undefined;
        if (!house) continue;
        applyToHouse(
          house.windowMats,
          house.silhouetteMovers,
          frame.level,
          frame.intensity,
          frame.windowLevels,
        );
        if (house.groundPoolMat) {
          house.groundPoolMat.opacity = frame.level * 0.36;
        }
        if (house.ambientLight) {
          house.ambientLight.intensity = frame.level * 16;
        }
      }
    }
  }

  public restartGame(): void {
    this.audio.unlock();
    this.audio.stopGeneratorHum();
    this.clearActiveInputs();

    this.playerPos.set(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
    this.playerYaw = 0;
    this.cameraYaw = 0;
    this.cameraPitch = DEFAULT_CAMERA_PITCH;
    this.completionDismissed = false;
    this.terminalPanelOpen = false;
    this.nearNodeId = null;
    this.openNodeId = null;
    this.sparkFlash = 0;
    this.puzzle.reset();
    this.nodePuzzles.reset();
    this.houseLighting.reset();
    this.memoryTrace.reset();
    this.notebook.reset();
    this.spatialMemory.reset();
    this.spatialMemoryRig.reset();
    this.humanMemory.reset();
    this.lanternLayerOverride = null;
    this.activeInspectTarget = null;
    this.lastLoggedNotice = null;
    this.noticeTimerSec = 0;
    this.cableRoute.reset();
    this.lanternRevealRadius = LANTERN_REVEAL_RADIUS_NORMAL;
    this.lanternActiveFloat = 1;
    clearPuzzleRecord();
    this.walkCycle = 0;
    this.footstepAccum = 0;
    this.lanternOn = true;
    this.lanternFocused = false;
    this.nearGenerator = false;
    this.canActivateGen = false;
    this.nearBarrier = false;
    this.generatorStarted = false;
    this.lampLit = false;
    this.houseLit = false;
    this.pierLit = false;
    this.lampCallbackFired = false;
    this.powerProgress = 0;
    this.feedProgress = 0;
    this.apiSyncError = null;
    this.phase = 'playing';

    this.explorer.root.position.copy(this.playerPos);
    this.explorer.root.rotation.y = 0;

    this.generator.lever.rotation.x = -0.45;
    this.generator.pilotMat.emissiveIntensity = 0.35;
    this.generator.beaconLight.intensity = 1.2;
    this.generator.jumperWire.visible = false;
    this.generator.portBMat.emissiveIntensity = 0.08;
    this.generator.sparkLight.intensity = 0;

    for (const lamp of [this.heroStreetLamp, ...this.secondaryStreetLamps]) {
      lamp.bulbMat.emissiveIntensity = 0;
      lamp.glassMat.emissiveIntensity = 0;
      if (lamp.lampLight) lamp.lampLight.intensity = 0;
      lamp.coneMat.opacity = 0;
      lamp.groundPoolMat.opacity = 0;
    }

    for (const wMat of this.lockedHouse.windowMats) {
      wMat.color.set('#13222e');
      wMat.emissiveIntensity = 0;
    }
    this.lockedHouse.porchBulbMat.emissiveIntensity = 0;
    this.lockedHouse.porchLight.intensity = 0;
    this.lockedHouse.porchPoolMat.opacity = 0;

    for (const pLamp of this.pierLamps) {
      pLamp.bulbMat.emissiveIntensity = 0;
      if (pLamp.lampLight) pLamp.lampLight.intensity = 0;
      pLamp.deckPoolMat.opacity = 0;
      pLamp.seaReflectionMat.opacity = 0;
    }

    for (const house of this.backdropHouses) {
      for (const wMat of house.windowMats) {
        wMat.color.set('#101d28');
        wMat.emissiveIntensity = 0;
      }
      if (house.groundPoolMat) house.groundPoolMat.opacity = 0;
      if (house.ambientLight) house.ambientLight.intensity = 0;
    }

    for (const node of this.routeNodes) {
      node.discovered = false;
      this.applyNodeRepairVisual(node, false);
      node.marker.guideGlint.visible = false;
      node.marker.guideGlintMat.opacity = 0;
    }

    this.camera.position.set(2.2, 4.4, 18.2);
    _currentLookAt.set(-1.2, 1.35, 5.2);
    this.camera.lookAt(_currentLookAt);
    this.clock.getDelta();

    this.emitSnapshot(true);
  }

  public setRunId(runId: string | null): void {
    this.runId = runId;
    this.emitSnapshot(true);
  }

  public setApiSyncError(error: string | null): void {
    this.apiSyncError = error;
    this.emitSnapshot(true);
  }

  public setTouchMove(input: MoveInput): void {
    this.touchMove.x = THREE.MathUtils.clamp(input.x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(input.y, -1, 1);
  }

  public addCameraDrag(deltaX: number, deltaY: number): void {
    if (this.phase === 'title') return;
    const next = applyCameraOrbitDelta(
      { yaw: this.cameraYaw, pitch: this.cameraPitch },
      deltaX,
      deltaY,
      this.cameraSensitivity,
    );
    this.cameraYaw = next.yaw;
    this.cameraPitch = next.pitch;
  }

  public setCameraSensitivity(value: number): void {
    this.cameraSensitivity = clampCameraSensitivity(value);
    this.emitSnapshot(true);
  }

  public dismissCompletion(): void {
    // Hides the completion banner WITHOUT resetting player progress or lights
    this.completionDismissed = true;
    this.emitSnapshot(true);
  }

  public setCharacterGender(gender: CharacterGender): void {
    if (this.characterGender === gender) return;
    this.characterGender = gender;

    // Dispose previous character meshes & materials cleanly and swap in-place
    const oldRoot = this.explorer.root;
    this.scene.remove(oldRoot);
    oldRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) mat.dispose();
      }
    });

    this.explorer = createExplorerCharacter(this.textures, this.characterGender);
    this.explorer.root.position.copy(this.playerPos);
    this.explorer.root.rotation.y = this.playerYaw;
    this.scene.add(this.explorer.root);
    this.emitSnapshot(true);
  }

  public setLanternOn(on: boolean): void {
    this.audio.unlock();
    const prevOn = this.lanternOn;
    const next = toggleLanternBasicState({ on: this.lanternOn, focused: this.lanternFocused }, on);
    this.lanternOn = next.on;
    this.lanternFocused = next.focused;
    if (!next.on) {
      this.activeInspectTarget = null;
    }
    if (prevOn !== next.on) {
      this.audio.playLanternToggle(next.on);
    }
    this.emitSnapshot(true);
  }

  public toggleLantern(): void {
    this.setLanternOn(!this.lanternOn);
  }

  public inspectActiveTrace(): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || !this.lanternOn || !this.activeInspectTarget) return;
    const { added, entry } = this.notebook.recordInspection(this.activeInspectTarget.traceId);
    if (!entry) return;

    this.activeInspectTarget = {
      ...this.activeInspectTarget,
      alreadyLogged: true,
    };
    this.lastLoggedNotice = {
      traceId: entry.traceId,
      title: entry.title,
      observation: entry.observation,
    };
    this.noticeTimerSec = 5.5;
    if (added) {
      this.audio.playTraceRevealSoft();
      this.persistPuzzleState();
    }
    this.emitSnapshot(true);
  }

  public dismissNotebookNotice(): void {
    if (!this.lastLoggedNotice) return;
    this.lastLoggedNotice = null;
    this.noticeTimerSec = 0;
    this.emitSnapshot(true);
  }

  public triggerSpatialEcho(): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || !this.lanternOn) return;
    const snap = this.spatialMemory.toSnapshot();
    if (!snap.nearbyAnchorId) return;
    const anchor = getSpatialMemoryAnchor(snap.nearbyAnchorId);
    if (!anchor) return;
    const dist = Math.hypot(
      this.explorer.lanternWorldPos.x - anchor.x,
      this.explorer.lanternWorldPos.z - anchor.z,
    );
    const res = this.spatialMemory.triggerEcho(anchor.id, dist, this.lanternActiveFloat);
    if (res.started) {
      this.audio.playSpatialEcho();
      this.emitSnapshot(true);
    }
  }

  public openHumanDialogue(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (this.humanMemory.openDialogue()) {
      this.terminalPanelOpen = false;
      this.openNodeId = null;
      this.emitSnapshot(true);
    }
  }

  public closeHumanDialogue(): void {
    this.humanMemory.closeDialogue();
    this.emitSnapshot(true);
  }

  public askHumanAboutEvidence(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    const res = this.humanMemory.askAboutEvidence(this.notebook.getLoggedIdSet());
    if (res.answered) {
      this.audio.playHumanReactionSoft();
      this.emitSnapshot(true);
    }
  }

  public cycleLanternContext(direction: 1 | -1): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    const ctx = this.computeCurrentLanternContext();
    if (!ctx.canCycle) return;
    const next = cycleContextualLayer(ctx.availableLayers, ctx.activeLayer, direction);
    if (next && next !== ctx.activeLayer) {
      this.lanternLayerOverride = next;
      this.audio.playLanternToggle(true);
      this.emitSnapshot(true);
    }
  }

  private computeCurrentLanternContext() {
    const nearNode = this.nearNodeId
      ? this.routeNodes.find((n) => n.id === this.nearNodeId) ?? null
      : null;
    const spatialSnap = this.spatialMemory.toSnapshot();
    const humanSnap = this.humanMemory.toSnapshot();
    const hasElectrical = this.nearGenerator || nearNode !== null;
    return resolveContextualLayer(
      {
        lanternOn: this.lanternOn,
        hasPhysical: this.activeInspectTarget !== null,
        hasSpatial: spatialSnap.nearbyAnchorId !== null,
        hasHuman: humanSnap.nearbyResidentId !== null || humanSnap.dialogueOpen,
        hasElectrical,
      },
      this.lanternLayerOverride,
    );
  }

  public setLanternFocus(focused: boolean): void {
    this.audio.unlock();
    const next = setLanternBasicFocus({ on: this.lanternOn, focused: this.lanternFocused }, focused);
    this.lanternOn = next.on;
    this.lanternFocused = next.focused;
    this.emitSnapshot(false);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitSnapshot(true);
  }

  public toggleTerminalPanel(forceOpen?: boolean): void {
    this.audio.unlock();
    if (this.generatorStarted || this.phase !== 'playing') {
      this.terminalPanelOpen = false;
      this.emitSnapshot(true);
      return;
    }
    const next = typeof forceOpen === 'boolean' ? forceOpen : !this.terminalPanelOpen;
    if (next && this.nearGenerator) {
      this.openNodeId = null;
      this.puzzle.markGeneratorDiscovered();
      this.persistPuzzleState();
    }
    this.terminalPanelOpen = next && this.nearGenerator;
    this.emitSnapshot(true);
  }

  public openNodePuzzle(nodeId?: RouteNodeId): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.generatorStarted) return;
    const candidate = nodeId ?? this.nearNodeId;
    if (!candidate) return;
    const node = this.routeNodes.find((n) => n.id === candidate);
    if (!node || node.discovered) return;
    const nextNode = this.getNextUndiscoveredNode();
    if (!nextNode || nextNode.id !== node.id) return;

    this.terminalPanelOpen = false;
    this.openNodeId = candidate;
    this.emitSnapshot(true);
  }

  public closeNodePuzzle(): void {
    if (!this.openNodeId) return;
    this.openNodeId = null;
    this.emitSnapshot(true);
  }

  private completeRouteNode(nodeId: RouteNodeId): void {
    const node = this.routeNodes.find((n) => n.id === nodeId);
    if (!node || node.discovered) return;
    const nextNode = this.getNextUndiscoveredNode();
    if (!nextNode || nextNode.id !== node.id) return;

    node.discovered = true;
    this.applyNodeRepairVisual(node, true);
    // Start sequential amber cable repair wave & spark burst from this junction box!
    if (node.seq === 0 || node.seq === 1 || node.seq === 2) {
      this.cableRoute.markStageUnlocked(node.seq, this.clock.getElapsedTime(), false);
    }
    this.cableRoute.triggerBurst(node.pos, '#ffd270', 14, 1.15);

    const clueId = clueIdForNodeId(node.id);
    if (clueId) {
      this.puzzle.discoverClue(clueId);
    }
    // Newly exposed amber cable stub lights up beside the player, revealing Kehribar Sarı naturally
    if (this.lanternOn) {
      this.puzzle.markTracesRevealed();
    }

    this.persistPuzzleState();
    this.audio.playRelayConnect();
    this.audio.playNodeDiscovery(node.seq);
    this.callbacks.onNodeDiscovered({
      seq: node.seq,
      id: node.id,
      label: node.label,
    });
    this.callbacks.onPuzzleEvent(`node_puzzle_solved_${node.id}`, 'node_puzzle_solved', {
      nodeId: node.id,
      seq: node.seq,
    });
    this.emitSnapshot(true);
  }

  public rotatePierTile(index: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.openNodeId !== 'node_1_start') return;
    const res = this.nodePuzzles.rotatePierTile(index);
    if (!res.changed) return;
    this.audio.playFootstep();
    const node = this.routeNodes[0];
    if (node) this.cableRoute.triggerBurst(node.pos, '#f5c062', 4, 0.55);
    if (res.newlySolved) {
      this.completeRouteNode('node_1_start');
      return;
    }
    this.emitSnapshot(true);
  }

  public wipeHouseSaltPatch(index: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.openNodeId !== 'node_2_detour') return;
    const res = this.nodePuzzles.wipeHouseSaltPatch(index);
    if (!res.changed) return;
    this.audio.playTraceRevealSoft();
    const node = this.routeNodes[1];
    if (node) this.cableRoute.triggerBurst(node.pos, '#cde0eb', 4, 0.45);
    if (res.newlySolved) {
      this.completeRouteNode('node_2_detour');
      return;
    }
    this.emitSnapshot(true);
  }

  public toggleHouseLoadSwitch(index: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.openNodeId !== 'node_2_detour') return;
    const res = this.nodePuzzles.toggleHouseLoadSwitch(index);
    if (!res.changed) return;
    this.audio.playFootstep();
    const node = this.routeNodes[1];
    if (node) this.cableRoute.triggerBurst(node.pos, '#f5c062', 4, 0.55);
    if (res.newlySolved) {
      this.completeRouteNode('node_2_detour');
      return;
    }
    this.emitSnapshot(true);
  }

  public toggleRoadsideRelay(index: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.openNodeId !== 'node_3_generator') return;
    const res = this.nodePuzzles.toggleRoadsideRelay(index);
    if (!res.changed) return;
    this.audio.playFootstep();
    const node = this.routeNodes[2];
    if (node) this.cableRoute.triggerBurst(node.pos, '#f5c062', 5, 0.6);
    if (res.newlySolved) {
      this.completeRouteNode('node_3_generator');
      return;
    }
    this.emitSnapshot(true);
  }

  public resetRoadsideRelay(): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.openNodeId !== 'node_3_generator') return;
    if (this.nodePuzzles.resetRoadsideRelay()) {
      this.audio.playGeneratorFailClunk();
      this.emitSnapshot(true);
    }
  }

  public tryStartGenerator(): void {
    this.audio.unlock();
    if (this.generatorStarted || this.phase !== 'playing' || !this.nearGenerator) return;

    if (this.puzzle.canStartGeneratorNow()) {
      this.activateGenerator();
      return;
    }

    const res = this.puzzle.recordBrokenStartAttempt();
    this.audio.playGeneratorFailClunk();
    this.sparkFlash = 0.65;
    this.persistPuzzleState();
    this.callbacks.onPuzzleEvent(
      `broken_start_${Date.now()}`,
      'generator_start_failed',
      { phase: this.puzzle.getPhase(), feedback: res.feedback },
    );
    this.emitSnapshot(true);
  }

  public selectTerminalPort(portId: TerminalPortId): void {
    this.audio.unlock();
    if (this.generatorStarted || this.phase !== 'playing' || !this.nearGenerator) return;

    const result = this.puzzle.attemptConnectPort(portId);
    if (result.repaired && result.accepted) {
      this.audio.playRelayConnect();
      this.generator.jumperWire.visible = true;
      this.generator.portBMat.emissiveIntensity = 1.6;
      this.sparkFlash = 0.45;
      _vecA.set(GENERATOR_POS.x + 0.4, 0.85, GENERATOR_POS.z + 0.35);
      this.cableRoute.triggerBurst(_vecA, '#ffcf6b', 16, 1.15);
      this.persistPuzzleState();
      this.callbacks.onPuzzleEvent(
        `port_repaired_${portId}`,
        'connection_repaired',
        { port: portId, phase: this.puzzle.getPhase() },
      );
    } else if (result.isError) {
      this.audio.playSparkError();
      this.sparkFlash = 1.0;
      _vecA.set(GENERATOR_POS.x + 0.4, 0.9, GENERATOR_POS.z + 0.35);
      this.cableRoute.triggerBurst(_vecA, '#ff7b3a', 14, 1.25);
      this.persistPuzzleState();
      this.callbacks.onPuzzleEvent(
        `port_error_${portId}_${this.puzzle.getState().wrongAttempts}`,
        'connection_attempt',
        { port: portId, accepted: false, wrongAttempts: this.puzzle.getState().wrongAttempts },
      );
    }
    this.emitSnapshot(true);
  }

  public activateGenerator(): void {
    if (this.generatorStarted || this.phase !== 'playing') return;

    const allowed = checkCanActivateGenerator(
      { x: this.playerPos.x, z: this.playerPos.z },
      GENERATOR_POS,
      this.toRouteNodeStates(),
      this.generatorStarted,
      GENERATOR_INTERACT_DIST,
    );
    if (!allowed || !this.puzzle.canStartGeneratorNow()) {
      this.tryStartGenerator();
      return;
    }

    this.audio.unlock();
    this.puzzle.startGenerator();
    this.terminalPanelOpen = false;
    this.generatorStarted = true;
    this.canActivateGen = false;
    this.phase = 'powered';
    this.powerProgress = 0;
    this.feedProgress = 0;
    this.cableRoute.markStageUnlocked(3, this.clock.getElapsedTime(), false);
    _vecA.set(GENERATOR_POS.x + 0.65, 0.5, GENERATOR_POS.z);
    this.cableRoute.triggerBurst(_vecA, '#ffe08a', 18, 1.25);
    this.audio.playGeneratorStart();
    this.persistPuzzleState();
    this.callbacks.onPuzzleEvent('generator_started', 'generator_started', {
      repairedPort: 'B',
      zoneLit: 'street',
    });

    this.emitSnapshot(true);
  }

  private resolveMovementInput(): MoveInput {
    let x = this.touchMove.x;
    let y = this.touchMove.y;

    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) x -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) x += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) y += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) y -= 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private getNextUndiscoveredNode(): InternalRouteNode | null {
    for (const n of this.routeNodes) {
      if (!n.discovered) return n;
    }
    return null;
  }

  private getNearClueInfo(): { label: string; detail: string } | null {
    if (this.phase !== 'playing') return null;
    for (const node of this.routeNodes) {
      const dist = _vecA.copy(this.playerPos).setY(0).distanceTo(_vecB.copy(node.pos).setY(0));
      if (dist <= NODE_INTERACT_RADIUS + 0.65) {
        const clueId = clueIdForNodeId(node.id);
        const def = PUZZLE_CLUE_DEFS.find((c) => c.id === clueId);
        if (def) {
          return { label: def.label, detail: def.detailText };
        }
      }
    }
    return null;
  }

  private computeHintText(): string {
    const puzzleState = this.puzzle.getState();
    if (this.phase === 'title') {
      return 'Sahil sokağını, kilitli evin çevresini ve iskeleyi keşfedin; jeneratörü çalıştırın.';
    }
    if (this.phase === 'completed') {
      return this.houseLit
        ? 'Sahil sokağı ve evler yeniden aydınlandı. İskele hâlâ karanlıkta.'
        : 'Sahil sokağı aydınlandı; elektrik evlere ulaşıyor...';
    }
    if (this.phase === 'powered') {
      return 'Enerji onarılan sokak hattına ulaşıyor...';
    }
    if (puzzleState.repairedPort === 'B' && this.nearGenerator) {
      return 'Daire ucu bağlandı. Jeneratörü çalıştırmak için kolu çekin.';
    }
    if (this.nearGenerator && puzzleState.lastFeedback) {
      return puzzleState.lastFeedback;
    }
    if (!this.lanternOn) {
      return 'Fener kapalı. Eski kablo izini görmek için feneri açın.';
    }
    const zone = getZoneAt(this.playerPos.x, this.playerPos.z, WALKABLE_ZONES);
    if (this.nearBarrier) {
      return 'Devrilmiş tahtalar sol yolu daraltıyor. Sağdaki geçişten ilerleyebilirsiniz.';
    }
    if (puzzleState.phase === 'CLUES_UNDERSTOOD') {
      return 'Üç nokta ve fener izi tamam. Jeneratördeki panelden doğru şekli seçin.';
    }
    const discovered = this.routeNodes.filter((n) => n.discovered).length;
    if (discovered === 0) {
      return zone.id === 'pier'
        ? 'İskeledeki deniz bağlantı kutusuna yaklaşıp kablo köprüsü bulmacasını çözün.'
        : 'İlk nokta iskelede. Gizli hattı uyandırmak için iskeledeki kutuya gidin.';
    }
    if (discovered === 1) {
      return zone.id === 'house'
        ? 'Ev duvarındaki tuz tabakasını silin ve yük dengesini 3 değerine getirin.'
        : 'Dışarı taşan kehribar kablo parçalarını izleyip ev duvarındaki kutuya ulaşın.';
    }
    if (discovered === 2) {
      return 'Parlayan kablo uçlarını izleyip yol kenarı kutusundaki bağlı röleleri açın.';
    }
    return puzzleState.tracesRevealed
      ? 'Tüm hat açıldı! Parlayan kablo uçları jeneratöre gidiyor; paneli ev etiketiyle eşleştirin.'
      : 'Eski kablo rengini görmek için Anı Feneri ile parlayan kablo uçlarına yaklaşın.';
  }

  private emitSnapshot(force: boolean): void {
    const nodes: RouteNodeStatus[] = this.routeNodes.map((n) => ({
      seq: n.seq,
      id: n.id,
      label: n.label,
      discovered: n.discovered,
    }));
    const discoveredCount = nodes.filter((n) => n.discovered).length;
    const nextNode = this.getNextUndiscoveredNode();
    const zone = getZoneAt(this.playerPos.x, this.playerPos.z, WALKABLE_ZONES);
    const hintText = this.computeHintText();
    const nearClue = this.getNearClueInfo();
    const puzzleSnapshot = this.puzzle.toSnapshot(this.terminalPanelOpen, nearClue);

    const nearNode = this.nearNodeId
      ? this.routeNodes.find((n) => n.id === this.nearNodeId) ?? null
      : null;
    const nearNodeAlreadySolved = Boolean(nearNode?.discovered);
    const nearNodeLockedByOrder = Boolean(
      nearNode && !nearNode.discovered && nextNode && nextNode.id !== nearNode.id,
    );
    const nodePuzzleSnapshot = this.nodePuzzles.getSnapshot({
      nearNodeId: this.nearNodeId,
      nearNodeSeq: nearNode ? nearNode.seq : null,
      nearNodeLabel: nearNode ? nearNode.label : null,
      nearNodeAlreadySolved,
      nearNodeLockedByOrder,
      openNodeId: this.openNodeId,
    });
    const notebookSnapshot = this.notebook.toSnapshot(
      this.activeInspectTarget,
      this.lastLoggedNotice,
    );
    const spatialMemorySnapshot = this.spatialMemory.toSnapshot();
    const humanMemorySnapshot = this.humanMemory.toSnapshot();
    const electricalReading = evaluateElectricalLanternReading({
      lanternOn: this.lanternOn,
      nearNodeId: this.nearNodeId,
      nearNodeLabel: nearNode ? nearNode.label : null,
      nearNodeAlreadySolved,
      nearNodeLockedByOrder,
      nearGenerator: this.nearGenerator,
      generatorStarted: this.generatorStarted,
      portRepaired: puzzleSnapshot.repairedPort === 'B',
    });
    const lanternContext = resolveContextualLayer(
      {
        lanternOn: this.lanternOn,
        hasPhysical: this.activeInspectTarget !== null,
        hasSpatial: spatialMemorySnapshot.nearbyAnchorId !== null,
        hasHuman: humanMemorySnapshot.nearbyResidentId !== null || humanMemorySnapshot.dialogueOpen,
        hasElectrical: this.nearGenerator || nearNode !== null,
      },
      this.lanternLayerOverride,
    );
    if (!lanternContext.manualOverrideActive && this.lanternLayerOverride !== null) {
      this.lanternLayerOverride = null;
    }

    const key = [
      this.phase,
      this.characterGender,
      this.completionDismissed ? 1 : 0,
      Math.round(this.cameraSensitivity * 10),
      zone.id,
      discoveredCount,
      nextNode?.id ?? '',
      this.nearGenerator ? 1 : 0,
      this.canActivateGen ? 1 : 0,
      this.nearBarrier ? 1 : 0,
      this.lanternOn ? 1 : 0,
      this.lanternFocused ? 1 : 0,
      this.generatorStarted ? 1 : 0,
      this.lampLit ? 1 : 0,
      this.houseLit ? 1 : 0,
      this.pierLit ? 1 : 0,
      Math.round(this.powerProgress * 20),
      this.audio.isMuted() ? 1 : 0,
      this.runId ?? '',
      this.apiSyncError ?? '',
      this.contextLost ? 1 : 0,
      puzzleSnapshot.phase,
      puzzleSnapshot.cluesFoundCount,
      puzzleSnapshot.repairedPort ?? '',
      puzzleSnapshot.wrongAttempts,
      puzzleSnapshot.panelOpen ? 1 : 0,
      puzzleSnapshot.lastFeedback ?? '',
      puzzleSnapshot.nearClueLabel ?? '',
      this.nearNodeId ?? '',
      this.openNodeId ?? '',
      nodePuzzleSnapshot.pierBridge.moveCount,
      nodePuzzleSnapshot.pierBridge.solved ? 1 : 0,
      nodePuzzleSnapshot.houseWall.saltClearedCount,
      nodePuzzleSnapshot.houseWall.currentLoad,
      nodePuzzleSnapshot.houseWall.solved ? 1 : 0,
      nodePuzzleSnapshot.roadsideRelay.moveCount,
      nodePuzzleSnapshot.roadsideRelay.litCount,
      nodePuzzleSnapshot.roadsideRelay.solved ? 1 : 0,
      notebookSnapshot.loggedCount,
      notebookSnapshot.activeInspectTarget?.traceId ?? '',
      notebookSnapshot.activeInspectTarget?.alreadyLogged ? 1 : 0,
      notebookSnapshot.lastLoggedNotice?.traceId ?? '',
      spatialMemorySnapshot.nearbyAnchorId ?? '',
      spatialMemorySnapshot.nearbyAlreadyExperienced ? 1 : 0,
      spatialMemorySnapshot.activeEchoTitle ?? '',
      spatialMemorySnapshot.experiencedCount,
      humanMemorySnapshot.nearbyResidentId ?? '',
      humanMemorySnapshot.dialogueOpen ? 1 : 0,
      humanMemorySnapshot.evidenceUnlocked ? 1 : 0,
      humanMemorySnapshot.evidenceAsked ? 1 : 0,
      electricalReading.statusCode,
      lanternContext.activeLayer ?? '',
      lanternContext.availableLayers.join(','),
      hintText,
    ].join('|');

    if (!force && key === this.lastSnapshotKey) return;
    this.lastSnapshotKey = key;

    this.callbacks.onSnapshot({
      phase: this.phase,
      characterGender: this.characterGender,
      completionDismissed: this.completionDismissed,
      cameraYaw: this.cameraYaw,
      cameraPitch: this.cameraPitch,
      cameraSensitivity: this.cameraSensitivity,
      currentZone: zone.id,
      currentZoneLabel: zone.label,
      lightingZones: {
        street: this.lampLit,
        house: this.houseLit,
        pier: this.pierLit,
      },
      discoveredCount,
      totalNodes: nodes.length,
      nextNodeLabel: nextNode ? nextNode.label : null,
      nodes,
      nearGenerator: this.nearGenerator,
      canActivateGenerator: this.canActivateGen,
      nearBarrier: this.nearBarrier,
      lanternOn: this.lanternOn,
      lanternFocused: this.lanternFocused,
      generatorStarted: this.generatorStarted,
      lampLit: this.lampLit,
      powerProgress: this.powerProgress,
      hintText,
      muted: this.audio.isMuted(),
      runId: this.runId,
      apiSyncError: this.apiSyncError,
      contextLost: this.contextLost,
      generatorPuzzle: puzzleSnapshot,
      nodePuzzle: nodePuzzleSnapshot,
      notebook: notebookSnapshot,
      spatialMemory: spatialMemorySnapshot,
      humanMemory: humanMemorySnapshot,
      electricalReading,
      lanternContext,
    });
  }

  private updateSimulation(dt: number, elapsed: number): void {
    this.seaUniforms.uTime.value = elapsed;

    // Multi-harmonic coastal wind gust driving tree branches, mist banks, and ground leaves
    const windGust =
      0.75 + 0.35 * Math.sin(elapsed * 0.55) + 0.18 * Math.sin(elapsed * 1.45);

    // Gentle boat bobbing beside the pier
    for (const boat of this.floatingBoats) {
      boat.mesh.position.y = boat.baseY + Math.sin(elapsed * 1.15 + boat.phase) * 0.08;
      boat.mesh.rotation.z = Math.sin(elapsed * 0.85 + boat.phase) * 0.035;
    }

    // Sway coastal tree branches with the wind
    for (const tree of this.coastalTrees) {
      for (const b of tree.branches) {
        const swayX = Math.sin(elapsed * 1.35 + b.phase) * 0.085 * windGust;
        const swayZ = Math.cos(elapsed * 1.05 + b.phase * 1.2) * 0.11 * windGust;
        b.pivot.rotation.x = b.baseRotX + swayX;
        b.pivot.rotation.z = b.baseRotZ + swayZ;
      }
    }

    // Drift low-lying coastal mist banks
    for (const bank of this.mistBanks) {
      bank.mesh.position.x = bank.baseX + Math.sin(elapsed * 0.18 * bank.speed + bank.phase) * 3.8;
      bank.mesh.position.z = bank.baseZ + Math.cos(elapsed * 0.14 * bank.speed + bank.phase) * 2.1;
    }

    // Animate wind-blown fallen leaves across wet street & courtyard
    const leafItems = this.fallenLeaves.items;
    for (let i = 0; i < leafItems.length; i += 1) {
      const leaf = leafItems[i];
      const push = leaf.speed * windGust * dt;
      leaf.x -= push * 0.72;
      leaf.z += push * 0.38 + Math.sin(elapsed * 1.6 + leaf.phase) * 0.14 * dt;

      // Wrap leaves seamlessly across the expanded coastal neighborhood
      if (i % 5 === 0) {
        if (leaf.x < -24.8) leaf.x = -6.0;
        if (leaf.z > 6.4) leaf.z = -17.6;
      } else if (i % 5 === 1) {
        if (leaf.x < -18.2) leaf.x = 4.9;
        if (leaf.z > -18.2) leaf.z = -28.0;
      } else if (i % 5 === 2) {
        if (leaf.x < -15.8) leaf.x = 4.9;
        if (leaf.z > 24.8) leaf.z = 17.0;
      } else {
        if (leaf.x < -5.6) leaf.x = 4.9;
        if (leaf.z > 24.6) leaf.z = -27.8;
      }

      const flutter = Math.max(0, Math.sin(elapsed * 2.4 + leaf.phase)) * 0.09 * windGust;
      leaf.rotY += dt * (1.2 + windGust * 1.4);
      _leafDummy.position.set(leaf.x, leaf.y + flutter, leaf.z);
      _leafDummy.rotation.set(
        leaf.rotX + Math.sin(elapsed * 3.2 + leaf.phase) * 0.35 * flutter * 8,
        leaf.rotY,
        leaf.rotZ + Math.cos(elapsed * 2.8 + leaf.phase) * 0.35 * flutter * 8,
      );
      _leafDummy.scale.setScalar(leaf.scale);
      _leafDummy.updateMatrix();
      this.fallenLeaves.mesh.setMatrixAt(i, _leafDummy.matrix);
    }
    this.fallenLeaves.mesh.instanceMatrix.needsUpdate = true;

    const posAttr = this.rainMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + Math.sin(elapsed * 0.4 + i) * 0.003;
      let x = posAttr.getX(i) - dt * (0.45 * windGust);
      if (x < -36) x = 44;
      if (y < 0.3) y = 4.8;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // Gentle rotating coastal lighthouse beacon beam & warm watchroom breathing
    this.lighthouse.beaconPivot.rotation.y = elapsed * 0.44;
    this.lighthouse.interiorLight.intensity = 2.8 + Math.sin(elapsed * 2.1) * 0.25;

    // Optional Q/R keyboard camera rotation fallback alongside right-side touch drag
    if (this.phase !== 'title') {
      if (this.keysPressed.has('KeyQ')) {
        this.addCameraDrag(-160 * dt, 0);
      }
      if (this.keysPressed.has('KeyR')) {
        this.addCameraDrag(160 * dt, 0);
      }
    }

    let moveMag = 0;
    if (this.phase === 'playing' || this.phase === 'powered' || this.phase === 'completed') {
      const input = this.resolveMovementInput();
      moveMag = Math.hypot(input.x, input.y);

      const step = movementStepRelativeToCamera(
        input,
        this.cameraYaw,
        MOVE_SPEED,
        dt,
        MAX_STEP_PER_FRAME,
      );
      if (step.dx !== 0 || step.dz !== 0) {
        const nextPos = stepInWorld(
          { x: this.playerPos.x, z: this.playerPos.z },
          { x: this.playerPos.x + step.dx, z: this.playerPos.z + step.dz },
          MAX_STEP_PER_FRAME,
          WORLD_COLLIDERS,
          WALKABLE_ZONES,
          PLAYER_RADIUS,
        );
        this.playerPos.x = nextPos.x;
        this.playerPos.z = nextPos.z;

        // Character faces movement direction only (rotating camera never spins standing character)
        const targetYaw = Math.atan2(-step.dx, -step.dz);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-10 * dt));

        this.walkCycle += dt * (7.8 * Math.min(1, moveMag));
        this.footstepAccum += dt * moveMag;
        if (this.footstepAccum >= 0.46) {
          this.footstepAccum = 0;
          this.audio.playFootstep();
        }
      }
    }

    this.explorer.root.position.copy(this.playerPos);
    this.explorer.root.rotation.y = this.playerYaw;

    // Distinct posture & gait animations tailored to female and male explorer rigs
    const isFemale = this.explorer.gender === 'female';
    const isMoving = moveMag > 0.04;
    const strideAmp = isFemale ? 0.42 : 0.5;
    const swing = isMoving ? Math.sin(this.walkCycle) * strideAmp : 0;

    this.explorer.leftLeg.rotation.x = THREE.MathUtils.damp(this.explorer.leftLeg.rotation.x, swing, 10, dt);
    this.explorer.rightLeg.rotation.x = THREE.MathUtils.damp(this.explorer.rightLeg.rotation.x, -swing, 10, dt);
    this.explorer.leftArm.rotation.x = THREE.MathUtils.damp(
      this.explorer.leftArm.rotation.x,
      isFemale ? -swing * 0.52 : -swing * 0.36, // Male carries field notebook steadier
      10,
      dt,
    );
    this.explorer.rightArm.rotation.x = THREE.MathUtils.damp(
      this.explorer.rightArm.rotation.x,
      this.lanternFocused
        ? isFemale
          ? 0.4
          : 0.3
        : isFemale
          ? 0.1 + Math.sin(elapsed * 2.0) * 0.04 + swing * 0.1
          : Math.sin(elapsed * 1.9) * 0.045 + swing * 0.16,
      8,
      dt,
    );
    const bounceTarget = isMoving
      ? Math.abs(Math.sin(this.walkCycle)) * (isFemale ? 0.046 : 0.062)
      : Math.sin(elapsed * 1.8) * 0.015;
    this.explorer.bodyGroup.position.y = THREE.MathUtils.damp(
      this.explorer.bodyGroup.position.y,
      bounceTarget,
      12,
      dt,
    );
    this.explorer.bodyGroup.rotation.z = THREE.MathUtils.damp(
      this.explorer.bodyGroup.rotation.z,
      isMoving && isFemale ? Math.sin(this.walkCycle) * 0.028 : 0,
      8,
      dt,
    );
    this.explorer.bodyGroup.rotation.y = THREE.MathUtils.damp(
      this.explorer.bodyGroup.rotation.y,
      isMoving && !isFemale ? Math.sin(this.walkCycle) * 0.042 : 0,
      8,
      dt,
    );

    if (this.explorer.hairPivot) {
      const targetHairX =
        Math.sin(elapsed * 2.1) * 0.06 + (isMoving ? moveMag * 0.18 : 0) + windGust * 0.045;
      const targetHairZ = Math.sin(elapsed * 1.55) * 0.085 * windGust;
      this.explorer.hairPivot.rotation.x = THREE.MathUtils.damp(
        this.explorer.hairPivot.rotation.x,
        targetHairX,
        7,
        dt,
      );
      this.explorer.hairPivot.rotation.z = THREE.MathUtils.damp(
        this.explorer.hairPivot.rotation.z,
        targetHairZ,
        7,
        dt,
      );
    }

    // Anı Feneri has zero battery/energy consumption and never shuts off automatically
    const lanternState = stepLanternBasicState({ on: this.lanternOn, focused: this.lanternFocused }, dt);
    this.lanternOn = lanternState.on;
    this.lanternFocused = lanternState.focused;

    const activeLantern = this.lanternOn;
    const targetRadius = this.lanternFocused ? LANTERN_REVEAL_RADIUS_FOCUSED : LANTERN_REVEAL_RADIUS_NORMAL;
    const targetLightInt = activeLantern ? (this.lanternFocused ? 29 : 18) : 0;
    const targetLightDist = activeLantern ? (this.lanternFocused ? 20 : 14.5) : 0.1;
    const flicker = 1 + Math.sin(elapsed * 6.3) * 0.035 + Math.cos(elapsed * 11.1) * 0.02;

    this.explorer.lanternLight.intensity = THREE.MathUtils.damp(
      this.explorer.lanternLight.intensity,
      targetLightInt * flicker,
      activeLantern ? 7 : 10,
      dt,
    );
    this.explorer.lanternLight.distance = THREE.MathUtils.damp(
      this.explorer.lanternLight.distance,
      targetLightDist,
      7,
      dt,
    );
    this.explorer.lanternCoreMat.emissiveIntensity = THREE.MathUtils.damp(
      this.explorer.lanternCoreMat.emissiveIntensity,
      activeLantern ? (this.lanternFocused ? 3.2 : 2.2) * flicker : 0.04,
      activeLantern ? 7 : 10,
      dt,
    );

    this.explorer.lanternAnchor.getWorldPosition(this.explorer.lanternWorldPos);
    this.lanternRevealRadius = THREE.MathUtils.damp(
      this.lanternRevealRadius,
      targetRadius,
      6,
      dt,
    );
    this.lanternActiveFloat = THREE.MathUtils.damp(
      this.lanternActiveFloat,
      activeLantern ? 1 : 0,
      8,
      dt,
    );

    // Physical memory trace decals strictly fade in/out with the Anı Feneri & CPU-cull when off/far
    const repairedBoost = this.puzzle.getState().repairedPort === 'B' ? 1 : 0;
    const unlockedStage = this.routeNodes.filter((n) => n.discovered).length;
    const traceSummary = this.memoryTrace.update(
      this.explorer.lanternWorldPos,
      this.lanternRevealRadius,
      this.lanternActiveFloat,
      repairedBoost,
      unlockedStage,
    );
    if (this.noticeTimerSec > 0) {
      this.noticeTimerSec = Math.max(0, this.noticeTimerSec - dt);
      if (this.noticeTimerSec === 0) {
        this.lastLoggedNotice = null;
      }
    }
    this.activeInspectTarget =
      this.phase === 'playing' && activeLantern
        ? selectInspectableTrace(
            traceSummary.illuminatedCandidates,
            this.notebook.getLoggedIdSet(),
          )
        : null;
    if (this.phase === 'playing' && activeLantern) {
      let shouldPersist = false;
      if (traceSummary.newlyDiscoveredIds.length > 0) {
        shouldPersist = true;
      }
      if (traceSummary.anyCableColorClueLit && this.puzzle.markTracesRevealed()) {
        this.audio.playTraceRevealSoft();
        shouldPersist = true;
        this.callbacks.onPuzzleEvent('traces_revealed', 'traces_revealed', {
          phase: this.puzzle.getPhase(),
        });
      }
      if (shouldPersist) {
        this.persistPuzzleState();
      }
    }

    const spatialFrame = this.spatialMemory.update(
      this.explorer.lanternWorldPos.x,
      this.explorer.lanternWorldPos.z,
      this.phase === 'playing' ? this.lanternActiveFloat : 0,
      dt,
    );
    this.spatialMemoryRig.update(spatialFrame, elapsed);

    const humanFrame = this.humanMemory.update(
      this.playerPos.x,
      this.playerPos.z,
      this.notebook.getLoggedIdSet(),
      dt,
    );
    this.humanMemoryRig.update(humanFrame, elapsed);

    // Update continuous lantern-revealed route seam, break splices, pulse beads, stubs & spark bursts
    const cableSummary = this.cableRoute.update({
      dt,
      elapsed,
      lanternWorldPos: this.explorer.lanternWorldPos,
      revealRadius: this.lanternRevealRadius,
      lanternActiveFloat: this.lanternActiveFloat,
      activeLantern,
      stageUnlocked: [
        Boolean(this.routeNodes[0]?.discovered),
        Boolean(this.routeNodes[1]?.discovered),
        Boolean(this.routeNodes[2]?.discovered),
        this.generatorStarted,
      ],
      generatorStarted: this.generatorStarted,
      powerProgress: this.powerProgress,
      feedProgress: this.feedProgress,
    });
    if (cableSummary.newlyRepairedBreakIds.length > 0 && this.phase === 'playing') {
      this.audio.playTraceRevealSoft();
    }

    if (this.phase === 'playing' && activeLantern && cableSummary.nearUnlockedStubLit) {
      if (this.puzzle.markTracesRevealed()) {
        this.audio.playTraceRevealSoft();
        this.persistPuzzleState();
      }
    }

    // Gentle decay for generator fuse-blow spark flash + brief pilot lamp dip
    if (this.sparkFlash > 0) {
      this.sparkFlash = Math.max(0, this.sparkFlash - dt * 3.2);
      this.generator.sparkLight.intensity = this.sparkFlash * 10;
      if (!this.generatorStarted) {
        this.generator.pilotMat.emissiveIntensity = Math.max(0.04, 0.35 * (1 - this.sparkFlash));
      }
    } else {
      this.generator.sparkLight.intensity = 0;
      if (!this.generatorStarted) {
        this.generator.pilotMat.emissiveIntensity = THREE.MathUtils.damp(
          this.generator.pilotMat.emissiveIntensity,
          0.35,
          8,
          dt,
        );
      }
    }

    const nextActiveNode = this.getNextUndiscoveredNode();
    for (const node of this.routeNodes) {
      if (
        nextActiveNode &&
        node.id === nextActiveNode.id &&
        !node.discovered &&
        (this.phase === 'title' || this.phase === 'playing')
      ) {
        node.marker.guideGlint.visible = true;
        node.marker.guideGlintMat.opacity = 0.42 + 0.28 * (0.5 + 0.5 * Math.sin(elapsed * 2.8));
        const baseY = node.seq === 0 ? 1.45 : node.seq === 1 ? 2.28 : 0.72;
        node.marker.guideGlint.position.y = baseY + Math.sin(elapsed * 2.0) * 0.06;
      } else {
        node.marker.guideGlint.visible = false;
        node.marker.guideGlintMat.opacity = 0;
      }
    }

    if (this.phase === 'playing') {
      // Find closest route node within interaction range (generous touch radius + close hysteresis)
      let closestId: RouteNodeId | null = null;
      let closestDist = NODE_INTERACT_RADIUS + 1.0;
      for (const node of this.routeNodes) {
        if (!isRouteNodeId(node.id)) continue;
        const dist = _vecA.copy(this.playerPos).setY(0).distanceTo(_vecB.copy(node.pos).setY(0));
        if (dist <= closestDist) {
          closestDist = dist;
          closestId = node.id;
        }
      }
      this.nearNodeId = closestId;
      if (this.openNodeId) {
        const openNode = this.routeNodes.find((n) => n.id === this.openNodeId);
        if (openNode) {
          const openDist = _vecA
            .copy(this.playerPos)
            .setY(0)
            .distanceTo(_vecB.copy(openNode.pos).setY(0));
          if (openDist > NODE_INTERACT_RADIUS + 2.0) {
            this.openNodeId = null;
          }
        } else {
          this.openNodeId = null;
        }
      }

      this.nearBarrier =
        Math.abs(this.playerPos.z - -2.2) < 2.2 &&
        this.playerPos.x > -4.6 &&
        this.playerPos.x < 0.1 &&
        !this.generatorStarted;

      const genDist = _vecA
        .copy(this.playerPos)
        .setY(0)
        .distanceTo(_vecB.set(GENERATOR_POS.x, 0, GENERATOR_POS.z));
      this.nearGenerator = genDist <= GENERATOR_INTERACT_DIST;
      if (this.nearGenerator && this.puzzle.markGeneratorDiscovered()) {
        this.persistPuzzleState();
        this.callbacks.onPuzzleEvent('generator_discovered', 'generator_discovered', {
          phase: this.puzzle.getPhase(),
        });
      }
      if (!this.nearGenerator && this.terminalPanelOpen) {
        this.terminalPanelOpen = false;
      }

      this.canActivateGen =
        this.puzzle.canStartGeneratorNow() &&
        checkCanActivateGenerator(
          { x: this.playerPos.x, z: this.playerPos.z },
          GENERATOR_POS,
          this.toRouteNodeStates(),
          this.generatorStarted,
          GENERATOR_INTERACT_DIST,
        );
    } else {
      this.nearNodeId = null;
      this.openNodeId = null;
      this.nearBarrier = false;
      this.nearGenerator = false;
      this.canActivateGen = false;
      if (this.terminalPanelOpen) this.terminalPanelOpen = false;
    }

    if (this.generatorStarted) {
      this.generator.lever.rotation.x = THREE.MathUtils.damp(this.generator.lever.rotation.x, 0.55, 8, dt);
      this.generator.pilotMat.emissiveIntensity = THREE.MathUtils.damp(
        this.generator.pilotMat.emissiveIntensity,
        2.8 + Math.sin(elapsed * 8) * 0.2,
        6,
        dt,
      );
      this.generator.beaconLight.intensity = THREE.MathUtils.damp(
        this.generator.beaconLight.intensity,
        4.5,
        5,
        dt,
      );

      this.powerProgress = Math.min(1, this.powerProgress + dt * 0.36);

      if (this.powerProgress > 0.2) {
        this.feedProgress = Math.min(1, (this.powerProgress - 0.2) / 0.52);
      }

      // First puzzle scope: light ONLY Sahil Sokağı (street). Kilitli Ev & İskele stay dark!
      if (this.feedProgress >= 0.9 && !this.lampLit) {
        this.lampLit = true;
        this.houseLit = false;
        this.pierLit = false;
        this.puzzle.markStreetLit();
        this.persistPuzzleState();
        this.phase = 'completed';
        this.audio.playLampIgnite();
        if (
          !this.lampCallbackFired &&
          isRunReadyToExtract(this.toRouteNodeStates(), this.generatorStarted, this.lampLit)
        ) {
          this.lampCallbackFired = true;
          this.callbacks.onLampLit();
        }
        this.emitSnapshot(true);
      }

      if (this.lampLit) {
        this.houseLighting.start();
        this.houseLighting.update(dt);
        this.applyHouseLightingFrames(elapsed);

        if (this.houseLighting.isHouseZoneLit() && !this.houseLit) {
          this.houseLit = true;
          this.pierLit = false; // Pier remains dark for a later stage
          this.emitSnapshot(true);
        }

        for (const [idx, lamp] of [this.heroStreetLamp, ...this.secondaryStreetLamps].entries()) {
          const scale = idx === 0 ? 1 : 0.78;
          lamp.bulbMat.emissiveIntensity = THREE.MathUtils.damp(lamp.bulbMat.emissiveIntensity, 4.2 * scale, 5, dt);
          lamp.glassMat.emissiveIntensity = THREE.MathUtils.damp(lamp.glassMat.emissiveIntensity, 1.45 * scale, 5, dt);
          if (lamp.lampLight) {
            lamp.lampLight.intensity = THREE.MathUtils.damp(lamp.lampLight.intensity, 52, 3.2, dt);
          }
          lamp.coneMat.opacity = THREE.MathUtils.damp(lamp.coneMat.opacity, 0.1 * scale, 3.2, dt);
          lamp.groundPoolMat.opacity = THREE.MathUtils.damp(lamp.groundPoolMat.opacity, 0.6 * scale, 3.0, dt);
        }
      }
    }

    // Cutaway roofs cleanly whenever the player steps inside any house or the lighthouse watchroom
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const isInsideBox = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
      px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ;

    let insideAnyBuilding = false;
    const lockedSpec = ENTERABLE_HOUSE_SPECS[0];
    const inLocked = isInsideBox(lockedSpec.interiorBounds);
    this.lockedHouse.roofGroup.visible = !inLocked;
    this.lockedHouse.interiorLight.intensity = inLocked ? 6.5 : 2.4;
    if (inLocked) insideAnyBuilding = true;

    BACKDROP_HOUSE_IDS.forEach((id, idx) => {
      const spec = ENTERABLE_HOUSE_SPECS.find((s) => s.id === id);
      const rig = this.backdropHouses[idx];
      if (!spec || !rig) return;
      const inside = isInsideBox(spec.interiorBounds);
      rig.roofGroup.visible = !inside;
      rig.interiorLight.intensity = inside ? 6.5 : 2.4;
      if (inside) insideAnyBuilding = true;
    });

    const inLighthouse = isInsideBox(LIGHTHOUSE_INTERIOR_BOUNDS);
    this.lighthouse.roofGroup.visible = !inLighthouse;
    if (inLighthouse) insideAnyBuilding = true;

    // Camera framing: independent 360-degree player orbit + solid obstacle pullback + interior overhead comfort
    if (this.phase === 'title') {
      _camTargetPos.set(Math.sin(elapsed * 0.22) * 1.4 + 2.2, 4.6, 18.2);
      _camLookAt.set(-1.2, 1.35, 4.2);
    } else {
      const portraitDist = this.camera.aspect < 0.75 ? DEFAULT_CAMERA_DISTANCE + 1.4 : DEFAULT_CAMERA_DISTANCE;
      const effectiveDist = insideAnyBuilding ? Math.min(portraitDist, 6.2) : portraitDist;
      const effectivePitch = insideAnyBuilding ? Math.max(this.cameraPitch, 0.74) : this.cameraPitch;
      const orbitPos = computeOrbitCameraPosition(
        { x: this.playerPos.x, z: this.playerPos.z },
        { yaw: this.cameraYaw, pitch: effectivePitch },
        effectiveDist,
        1.45,
      );
      const desired = insideAnyBuilding
        ? orbitPos
        : resolveCameraObstruction(
            { x: this.playerPos.x, z: this.playerPos.z },
            orbitPos,
            CAMERA_BLOCKER_COLLIDERS,
          );
      _camTargetPos.set(desired.x, Math.max(1.0, desired.y), desired.z);
      _camLookAt.set(
        this.playerPos.x - Math.sin(this.cameraYaw) * (insideAnyBuilding ? 0.45 : 1.1),
        insideAnyBuilding ? 1.05 : 1.38,
        this.playerPos.z - Math.cos(this.cameraYaw) * (insideAnyBuilding ? 0.45 : 1.1),
      );
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.5, dt);

    _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _camLookAt.x, 5.2, dt);
    _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _camLookAt.y, 5.2, dt);
    _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _camLookAt.z, 5.2, dt);
    this.camera.lookAt(_currentLookAt);

    this.emitSnapshot(false);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), MAX_FRAME_DELTA_SEC);
    const elapsed = this.clock.getElapsedTime();

    if (!this.contextLost) {
      this.updateSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.cableRoute.dispose();
    this.memoryTrace.dispose();
    this.spatialMemoryRig.dispose();
    this.humanMemoryRig.dispose();
    this.textures.dispose();
    this.scene.environment = null;
    this.environmentTex.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of materials) {
          mat.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
