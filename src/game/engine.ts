import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CoastalAudio } from './audio';
import {
  evaluateMelahatFloor,
  getActiveCollidersForMelahatFloor,
  getMelahatDoorRotationY,
  getMelahatElevationAt,
  getMelahatStairProgress,
  isNearMelahatDivan,
  isNearMelahatDoor,
  isNearMelahatFigure,
  isOnMelahatStairs,
  isPlayerInMelahatDoorThreshold,
  MELAHAT_DIVAN_SIT_LOCAL,
  MELAHAT_DIVAN_STAND_LOCAL,
  MELAHAT_DOOR_COLLIDER,
  MELAHAT_GROUND_Y,
  MELAHAT_HOUSE_CENTER,
  MELAHAT_OPENING_DIALOGUE_LINES,
  MELAHAT_REVISIT_LINES,
  MELAHAT_SECOND_FLOOR_Y,
  MELAHAT_UPPER_COLLIDERS,
  MelahatFloor,
  shouldShowMelahatUpperFloor,
} from './melahatHouse';
import {
  createMelahatTwoStoryHouse,
  MelahatTwoStoryHouseRig,
} from './melahatHouseModel';
import {
  COASTAL_WIND_DIR,
  computeCoastalPathAudio,
  evaluateFirstPersonAwakening,
  evaluateStormBoatPose,
  evaluateStormOpenSeaCamera,
  getFogDensityForStage,
  getRainIntensityForStage,
  getStormFoamOpacity,
  getStormWaveScale,
  OPENING_SHORE_CURB_X,
} from './openingEnvironment';
import {
  BEACHED_TAKA_POS,
  BEACHED_TAKA_YAW,
  createBeachedKaradenizTaka,
  createStormKaradenizTaka,
  KaradenizTakaRig,
} from './karadenizTaka';
import {
  createFirstPersonWakeHands,
  createOpeningEnvironmentGroup,
  FirstPersonWakeHandsRig,
  OpeningEnvironmentRig,
  StormSinkingBoatRig,
} from './openingEnvironmentModels';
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
  createDormantGroundLantern,
  createExplorerCharacter,
  createFallenLeaves,
  createFallenPlanksCluster,
  createGenerator,
  createHouseWallJunctionBox,
  createLighthouse,
  createLockedHouse,
  createMelahatSafeHavenProps,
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
  DormantLanternRig,
  ExplorerRig,
  FallenLeavesRig,
  GeneratorRig,
  LighthouseRig,
  LockedHouseRig,
  MelahatSafeHavenRig,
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
  InventoryItemId,
  InventorySection,
  InventorySystem,
  resolveRightArmRotationX,
} from './inventory';
import {
  AutoLanternModeController,
  evaluateDistanceWithHysteresis,
  MEMORY_ENTER_RADIUS_M,
  MEMORY_EXIT_RADIUS_M,
  resolveContextualLayer,
  TRACE_ENTER_RADIUS_M,
  TRACE_EXIT_RADIUS_M,
} from './memoryLantern';
import {
  computeBoundedLanternLightDistance,
  LanternOcclusionCache,
} from './occlusion';
import { PhysicalMemoryTrace } from './physicalMemoryTrace';
import {
  getSpatialMemoryAnchor,
  SPATIAL_MEMORY_ANCHORS,
  SpatialMemoryController,
} from './spatialMemory';
import { SpatialMemoryRig } from './spatialMemoryRig';
import {
  MELAHAT_HOUSE_ID,
  MELAHAT_PORCH_LIGHT_POS,
  OPENING_AWAKENING_DURATION_SEC,
  OPENING_LANTERN_POS,
  OPENING_STORM_DURATION_SEC,
  OPENING_TRACE_IDS,
  OPENING_WAKE_POS,
  OpeningChapterController,
} from './openingChapter';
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
  BuildingWallVisibility,
  CAMERA_BLOCKER_COLLIDERS,
  COASTAL_TREE_SPECS,
  ENTERABLE_HOUSE_SPECS,
  evaluateInteriorHysteresis,
  GENERATOR_POS,
  getBuildingWallCutawayVisibility,
  getEnterableHouseSpec,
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
  SHORELINE_BOLLARD_X,
  SHORELINE_BOLLARD_Z,
  UTILITY_POLE_POSITIONS,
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

const DEBUG_TOOLS_ENABLED = import.meta.env.VITE_DEBUG_TOOLS === 'true';

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _wallPlayerPos = { x: 0, z: 0 };
const _wallCamPos = { x: 0, z: 0 };
const _stepStartPos = { x: 0, z: 0 };
const _stepTargetPos = { x: 0, z: 0 };

const COLLIDERS_GROUND_OPEN = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, false, false);
const COLLIDERS_GROUND_CLOSED = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, false, true);
const COLLIDERS_STAIRS_OPEN = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, true, false);
const COLLIDERS_STAIRS_CLOSED = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 0, true, true);
const COLLIDERS_UPPER = getActiveCollidersForMelahatFloor(WORLD_COLLIDERS, 1, false, false);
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
  private readonly cableRoute: CableRouteSystem;
  private lanternRevealRadius = LANTERN_REVEAL_RADIUS_NORMAL;
  private lanternActiveFloat = 0;
  private lanternDrawProgress = 0;
  private readonly autoMode = new AutoLanternModeController();
  private readonly occlusionCache = new LanternOcclusionCache();
  private readonly lanternTargetColor = new THREE.Color(0xffc078);
  private traceProximityActive = false;
  private memoryProximityActive = false;
  private latchedMemoryAnchorId: string | null = null;
  private readonly memoryTrace: PhysicalMemoryTrace;
  private readonly notebook = new FieldNotebook();
  private readonly inventory = new InventorySystem();
  private transientHoldTimerSec = 0;
  private readonly spatialMemory = new SpatialMemoryController();
  private readonly spatialMemoryRig: SpatialMemoryRig;
  private readonly humanMemory = new HumanMemoryController();
  private readonly humanMemoryRig: HumanMemoryRig;
  private readonly opening = new OpeningChapterController();
  private readonly dormantLantern: DormantLanternRig;
  private readonly melahatHaven: MelahatSafeHavenRig;
  private melahatHouseRig: MelahatTwoStoryHouseRig | null = null;
  private melahatFloor: MelahatFloor = 0;
  private melahatDoorOpen = true;
  private melahatDoorOpenAmount = 1;
  private pendingMelahatAutoClose = false;
  private prevInMelahatHouse = false;
  private colliderDebugGroup: THREE.Group | null = null;
  private colliderDebugVisible = false;
  private colliderDebugDoorBox: THREE.LineSegments | null = null;
  private colliderDebugPlayerRing: THREE.LineLoop | null = null;
  private melahatResting = false;
  private melahatDialogueOpen = false;
  private melahatDialogueMode: 'opening' | 'revisit' = 'opening';
  private melahatDialogueStep = 0;
  private melahatOpeningDialogueSeen = false;
  private smoothedCold = 0;
  private beachedTakaRig: KaradenizTakaRig | null = null;
  private stormTakaRig: StormSinkingBoatRig | null = null;
  private readonly fpvWakeHands: FirstPersonWakeHandsRig;
  private baseCameraFov = 48;
  private readonly openingEnv: OpeningEnvironmentRig;
  private stormCreakCooldownSec = 0;
  private gullCallCooldownSec = 0;
  private introGullPlayed = false;
  private introWakeGaspPlayed = false;
  private introWreckReactPlayed = false;
  private readonly observedShoreTraces = new Set<string>();
  private lastThunderFlag = false;
  private breathCooldownSec = 0;
  private readonly puzzle = new GeneratorPuzzle();
  private readonly nodePuzzles = new NodePuzzleController();
  private readonly houseLighting = new HouseLightingSequence();
  private readonly routeNodes: InternalRouteNode[] = [];
  private readonly seaUniforms = {
    uTime: { value: 0 },
    uWaveAmp: { value: 1.0 },
    uBoatPos: { value: new THREE.Vector2(BEACHED_TAKA_POS.x, BEACHED_TAKA_POS.z) },
    uBoatWake: { value: 0.62 },
    uShoreX: { value: OPENING_SHORE_CURB_X },
  };
  private readonly rainMotes: THREE.Points;
  private readonly nearRainLines: THREE.LineSegments;
  private readonly farRainLines: THREE.LineSegments;
  private readonly nearRainMat: THREE.LineBasicMaterial;
  private readonly farRainMat: THREE.LineBasicMaterial;
  private readonly nearRainDrops: Array<{ x: number; y: number; z: number; speed: number; len: number }> = [];
  private readonly farRainDrops: Array<{ x: number; y: number; z: number; speed: number; len: number }> = [];
  private lighthouseBeamMat: THREE.MeshBasicMaterial | null = null;
  private wasInsideAnyBuilding = false;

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

  private lanternOn = false;
  private lanternFocused = false;
  private activeInspectTarget: ActiveTraceInspectTarget | null = null;
  private lastLoggedNotice: NotebookLoggedNotice | null = null;
  private noticeTimerSec = 0;
  private inventoryNoticeTimerSec = 0;
  private readonly interiorPresence = new Map<string, boolean>();
  private readonly wallVisibilityState = new Map<string, BuildingWallVisibility>();
  private camIndoorBlend = 0;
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
    this.baseCameraFov = aspect < 0.75 ? 58 : 48;
    this.camera = new THREE.PerspectiveCamera(this.baseCameraFov, aspect, 0.1, 220);
    this.fpvWakeHands = createFirstPersonWakeHands();
    this.camera.add(this.fpvWakeHands.root);
    this.scene.add(this.camera);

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

    this.dormantLantern = createDormantGroundLantern(this.textures);
    this.dormantLantern.root.position.set(OPENING_LANTERN_POS.x, 0, OPENING_LANTERN_POS.z);
    this.dormantLantern.root.visible = false;
    this.scene.add(this.dormantLantern.root);

    this.melahatHaven = createMelahatSafeHavenProps(this.textures);
    this.scene.add(this.melahatHaven.root);

    this.openingEnv = createOpeningEnvironmentGroup(this.textures);
    this.scene.add(this.openingEnv.root);

    this.rainMotes = this.buildMistParticles();
    const nearRain = this.buildSlantedRainLayer(120, 22, 22, 7.6, 0.28, '#a9c7d8', 0.62, this.nearRainDrops);
    this.nearRainLines = nearRain.lines;
    this.nearRainMat = nearRain.mat;
    const farRain = this.buildSlantedRainLayer(110, 72, 54, 11.2, 0.15, '#7da2b8', 1.05, this.farRainDrops);
    this.farRainLines = farRain.lines;
    this.farRainMat = farRain.mat;
    for (const child of this.lighthouse.beaconPivot.children) {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
        this.lighthouseBeamMat = child.material;
        break;
      }
    }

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
    const hemi = new THREE.HemisphereLight('#6292b0', '#101f2b', 0.94);
    hemi.position.set(0, 34, 0);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight('#a9cfe8', 0.86);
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

    const rim = new THREE.DirectionalLight('#5485a4', 0.56);
    rim.position.set(18, 12, -32);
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

    const seaGeo = new THREE.PlaneGeometry(240, 240, 44, 44);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#092131',
      roughness: 0.36,
      metalness: 0.26,
    });
    seaMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.seaUniforms.uTime;
      shader.uniforms.uWaveAmp = this.seaUniforms.uWaveAmp;
      shader.uniforms.uBoatPos = this.seaUniforms.uBoatPos;
      shader.uniforms.uBoatWake = this.seaUniforms.uBoatWake;
      shader.uniforms.uShoreX = this.seaUniforms.uShoreX;

      shader.vertexShader =
        'uniform float uTime;\nuniform float uWaveAmp;\nuniform vec2 uBoatPos;\nuniform float uBoatWake;\nvarying float vWaveCrest;\nvarying vec2 vWorldXZ;\n' +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `
        #include <beginnormal_vertex>
        {
          vec4 wpN = modelMatrix * vec4(position, 1.0);
          float dhx = (cos(wpN.x * 0.21 + wpN.z * 0.09 + uTime * 1.15) * 0.024
                    + sin(wpN.x * -0.14 + wpN.z * 0.27 + uTime * 0.88) * 0.013
                    + cos(wpN.x * 0.34 - wpN.z * 0.29 + uTime * 1.62) * 0.016) * uWaveAmp;
          float dhz = (cos(wpN.x * 0.21 + wpN.z * 0.09 + uTime * 1.15) * 0.010
                    - sin(wpN.x * -0.14 + wpN.z * 0.27 + uTime * 0.88) * 0.025
                    - cos(wpN.x * 0.34 - wpN.z * 0.29 + uTime * 1.62) * 0.014) * uWaveAmp;
          objectNormal = normalize(vec3(-dhx, 1.0, -dhz));
        }
        `,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 wpSea = modelMatrix * vec4(position, 1.0);
        float wx = wpSea.x;
        float wz = wpSea.z;
        float w1 = sin(wx * 0.21 + wz * 0.09 + uTime * 1.15) * 0.115;
        float w2 = cos(wx * -0.14 + wz * 0.27 + uTime * 0.88) * 0.092;
        float w3 = sin(wx * 0.34 - wz * 0.29 + uTime * 1.62) * 0.048;
        float w4 = cos(wx * 0.52 + wz * 0.41 - uTime * 2.05) * 0.024;
        float hWave = (w1 + w2 + w3 + w4) * uWaveAmp;
        float bDist = length(vec2(wx, wz) - uBoatPos);
        float wakeEnv = exp(-bDist * 0.22) * uBoatWake;
        float wakeWave = sin(bDist * 2.35 - uTime * 4.4) * 0.12 * wakeEnv;
        transformed.y += hWave + wakeWave;
        vWaveCrest = clamp((hWave + 0.06) / (0.28 * max(0.7, uWaveAmp)), 0.0, 1.0);
        vWorldXZ = vec2(wx, wz);
        `,
      );

      shader.fragmentShader =
        'uniform float uTime;\nuniform float uWaveAmp;\nuniform vec2 uBoatPos;\nuniform float uBoatWake;\nuniform float uShoreX;\nvarying float vWaveCrest;\nvarying vec2 vWorldXZ;\n' +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float distBoat = length(vWorldXZ - uBoatPos);
        float wakeRing = smoothstep(0.55, 0.92, sin(distBoat * 2.15 - uTime * 4.2))
                       * exp(-distBoat * 0.17) * uBoatWake;
        float shoreDist = vWorldXZ.x - uShoreX;
        float shoreWave = 0.5 + 0.5 * sin(vWorldXZ.y * 0.32 + uTime * 0.95);
        float shoreWash = smoothstep(3.6, 0.0, abs(shoreDist - (0.65 + shoreWave * 0.75)))
                        * step(-0.6, shoreDist)
                        * (0.28 + 0.18 * smoothstep(1.0, 2.8, uWaveAmp));
        float crestBreak = smoothstep(0.68, 0.98, vWaveCrest)
                         * smoothstep(0.85, 2.4, uWaveAmp)
                         * (0.14 + 0.16 * sin(vWorldXZ.x * 0.58 - vWorldXZ.y * 0.44 + uTime * 1.4));
        float deepTint = smoothstep(8.0, 52.0, shoreDist);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.032, 0.088, 0.135), deepTint * 0.45);
        float seaFoamMix = clamp(crestBreak + shoreWash + wakeRing * 0.52, 0.0, 0.68);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.49, 0.61, 0.68), seaFoamMix);
        `,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.88, clamp(seaFoamMix * 1.25, 0.0, 1.0));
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
    // Low east seawall curb stops north of the sandy beach cove (z: -1.6 .. 18.8 opens onto kumsal & 20 m taka wreck)
    const southEastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 7.2), curbMat);
    southEastCurb.position.set(5.9, 0.17, 22.2);
    southEastCurb.castShadow = true;
    southEastCurb.receiveShadow = true;
    this.scene.add(southEastCurb);

    const northCoveCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 3.0), curbMat);
    northCoveCurb.position.set(5.9, 0.17, -3.0);
    northCoveCurb.castShadow = true;
    northCoveCurb.receiveShadow = true;
    this.scene.add(northCoveCurb);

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

    // Shoreline bollards (single source of truth shared with WORLD_OBSTACLES)
    for (const z of SHORELINE_BOLLARD_Z) {
      const bollard = createPierBollard();
      bollard.position.set(SHORELINE_BOLLARD_X, 0, z);
      this.scene.add(bollard);
    }

    // Backdrop neighboring houses outside the expanded walkable perimeter (framing skyline)
    // Index order maps to BACKDROP_HOUSE_IDS: house_south, house_north, house_west
    const backdropConfigs: Array<[number, number, number, number, number, string, boolean]> = [
      [-13.4, 12.0, 6.2, 7.2, 5.2, '#627885', true],
      [-24.2, -23.8, 6.4, 6.6, 5.0, '#5a6f7c', true],
      [-31.2, -5.0, 6.6, 8.2, 6.0, '#566c7a', false],
    ];
    backdropConfigs.forEach(([x, z, w, d, h, tint, withSpill], idx) => {
      if (BACKDROP_HOUSE_IDS[idx] === 'house_south') {
        const melahatRig = createMelahatTwoStoryHouse(this.textures);
        melahatRig.root.position.set(x, 0, z);
        this.scene.add(melahatRig.root);
        this.melahatHouseRig = melahatRig;
        this.backdropHouses.push(melahatRig);
      } else {
        const houseRig = createCoastalHouse(w, d, h, tint, this.textures, false, withSpill);
        houseRig.root.position.set(x, 0, z);
        this.scene.add(houseRig.root);
        this.backdropHouses.push(houseRig);
      }
    });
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

    // Coastal Lighthouse (Deniz Feneri) perched east of pier_end via stone causeway
    this.lighthouse = createLighthouse(this.textures);
    this.lighthouse.root.position.set(LIGHTHOUSE_CENTER.x, 0, LIGHTHOUSE_CENTER.z);
    this.scene.add(this.lighthouse.root);
  }

  private buildUtilityLines(): void {
    // Single source of truth shared with WORLD_OBSTACLES in worldLayout.ts
    for (const pos of UTILITY_POLE_POSITIONS) {
      const pole = createUtilityPole();
      pole.position.set(pos.x, 0, pos.z);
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

    const [poleS, poleM, poleN] = UTILITY_POLE_POSITIONS;
    const armX = 0.25;
    addSagLine(new THREE.Vector3(poleS.x + armX, 5.75, poleS.z), new THREE.Vector3(poleM.x + armX, 5.75, poleM.z), 0.7);
    addSagLine(new THREE.Vector3(poleM.x + armX, 5.75, poleM.z), new THREE.Vector3(poleN.x + armX, 5.75, poleN.z), 0.75);
    addSagLine(new THREE.Vector3(poleM.x + armX, 5.75, poleM.z), new THREE.Vector3(-9.4, 3.8, -4.1), 0.65);
    addSagLine(new THREE.Vector3(poleN.x + armX, 5.75, poleN.z), new THREE.Vector3(GENERATOR_POS.x, 1.9, GENERATOR_POS.z - 0.02), 0.25);
    addSagLine(new THREE.Vector3(poleN.x + armX, 5.75, poleN.z), new THREE.Vector3(5.2, 4.1, -9.25), 0.72);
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
          this.beachedTakaRig = createBeachedKaradenizTaka(this.textures);
          this.beachedTakaRig.root.position.set(
            BEACHED_TAKA_POS.x,
            BEACHED_TAKA_POS.y,
            BEACHED_TAKA_POS.z,
          );
          this.beachedTakaRig.root.rotation.y = BEACHED_TAKA_YAW;
          this.scene.add(this.beachedTakaRig.root);
          this.stormTakaRig = createStormKaradenizTaka(this.textures);
          this.stormTakaRig.root.visible = false;
          this.scene.add(this.stormTakaRig.root);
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
    // Stylized coastal trees placed strictly outside walkable lanes (single source of truth in worldLayout.ts)
    for (const [x, z, scale, seed] of COASTAL_TREE_SPECS) {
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
    const count = 90;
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
      size: 0.085,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    return points;
  }

  private buildSlantedRainLayer(
    count: number,
    spanX: number,
    spanZ: number,
    maxY: number,
    opacity: number,
    colorHex: string,
    streakLen: number,
    outDrops: Array<{ x: number; y: number; z: number; speed: number; len: number }>,
  ): { lines: THREE.LineSegments; mat: THREE.LineBasicMaterial } {
    const positions = new Float32Array(count * 2 * 3);
    outDrops.length = 0;
    for (let i = 0; i < count; i++) {
      const drop = {
        x: (Math.random() - 0.5) * spanX,
        y: Math.random() * maxY,
        z: (Math.random() - 0.5) * spanZ,
        speed: 8.2 + Math.random() * 3.8,
        len: streakLen * (0.78 + Math.random() * 0.44),
      };
      outDrops.push(drop);
      const base = i * 6;
      positions[base] = drop.x;
      positions[base + 1] = drop.y;
      positions[base + 2] = drop.z;
      positions[base + 3] = drop.x + COASTAL_WIND_DIR.x * 0.25 * drop.len;
      positions[base + 4] = drop.y - drop.len;
      positions[base + 5] = drop.z + COASTAL_WIND_DIR.z * 0.25 * drop.len;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    this.scene.add(lines);
    return { lines, mat };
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
    this.baseCameraFov = w / h < 0.75 ? 58 : 48;
    this.camera.fov = this.baseCameraFov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearActiveInputs();
      this.emitSnapshot(true);
    } else {
      // Discard accumulated background delta so resuming never jumps the player or desyncs doors
      this.clock.getDelta();
      this.melahatDoorOpenAmount = this.melahatDoorOpen ? 1 : 0;
      this.emitSnapshot(true);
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
        if (this.opening.isActive() && this.opening.toSnapshot().canPickUpLantern) {
          this.pickUpOpeningLantern();
          return;
        }
        if (this.openNodeId) {
          return;
        }
        if (this.nearNodeId && !this.opening.isActive()) {
          const nextNode = this.getNextUndiscoveredNode();
          const target = this.routeNodes.find((n) => n.id === this.nearNodeId);
          if (target && !target.discovered && nextNode && nextNode.id === target.id) {
            this.openNodePuzzle(this.nearNodeId);
            return;
          }
        }
        if (this.nearGenerator && !this.generatorStarted && !this.opening.isActive()) {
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
      if (!this.opening.isActive() || this.opening.isLanternFound()) {
        this.toggleLantern();
      }
    }
    if (e.code === 'Space' && this.phase === 'playing') {
      if (!this.opening.isActive() || this.opening.isLanternFound()) {
        this.setLanternFocus(true);
      }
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
      if (!this.opening.isCompleted()) {
        this.observedShoreTraces.clear();
        this.interiorPresence.clear();
        this.melahatFloor = 0;
        this.melahatDoorOpen = true;
        this.melahatDoorOpenAmount = 1;
        this.pendingMelahatAutoClose = false;
        this.prevInMelahatHouse = false;
        this.melahatResting = false;
        this.melahatDialogueOpen = false;
        this.melahatDialogueMode = 'opening';
        this.melahatDialogueStep = 0;
        this.melahatOpeningDialogueSeen = false;
        this.smoothedCold = 1;
        this.lastThunderFlag = false;
        this.breathCooldownSec = 0;
        this.opening.startFresh();
        this.inventory.reset(false);
        this.transientHoldTimerSec = 0;
        this.playerPos.set(OPENING_WAKE_POS.x, 0, OPENING_WAKE_POS.z);
        this.playerYaw = 1.8; // Facing east-northeast toward the grounded 20 m taka wreck & Anı Feneri
        this.cameraYaw = -1.34; // Smooth zero-snap handoff from Sahne 3 reveal camera
        this.cameraPitch = DEFAULT_CAMERA_PITCH;
        this.lanternOn = false;
        this.lanternFocused = false;
        this.lanternActiveFloat = 0;
        this.lanternDrawProgress = 0;
        this.autoMode.reset();
        this.traceProximityActive = false;
        this.memoryProximityActive = false;
        this.explorer.root.position.copy(this.playerPos);
        this.explorer.root.rotation.y = this.playerYaw;
        this.explorer.lanternGroup.visible = false;
        this.syncExplorerItemAttachments(false);
        this.dormantLantern.root.visible = true;
        this.stormCreakCooldownSec = 0.8;
        this.gullCallCooldownSec = 14.0;
        this.introGullPlayed = false;
        this.introWakeGaspPlayed = false;
        this.introWreckReactPlayed = false;
        const initBoat = evaluateStormBoatPose(0, 0);
        const initCam = evaluateStormOpenSeaCamera(0, 0, this.camera.aspect < 0.75, initBoat);
        this.camera.position.set(initCam.posX, initCam.posY, initCam.posZ);
        _currentLookAt.set(initCam.lookX, initCam.lookY, initCam.lookZ);
        this.camera.lookAt(_currentLookAt);
        this.phase = 'playing';
        this.audio.setAtmosphereMix(0.94, 0.0, 1.0);
      } else {
        this.phase = this.lampLit ? 'completed' : this.generatorStarted ? 'powered' : 'playing';
        if (this.lampLit) {
          this.completionDismissed = true;
        }
      }
      this.clock.getDelta();
      this.emitSnapshot(true);
    }
  }

  public skipOpeningIntro(): void {
    this.audio.unlock();
    if (this.opening.skipIntroBeat()) {
      this.playerPos.set(OPENING_WAKE_POS.x, 0, OPENING_WAKE_POS.z);
      this.playerYaw = 1.8;
      this.explorer.root.position.copy(this.playerPos);
      this.explorer.root.rotation.y = this.playerYaw;
      this.explorer.root.visible = true;
      this.fpvWakeHands.root.visible = false;
      if (this.stormTakaRig) this.stormTakaRig.root.visible = false;
      if (this.beachedTakaRig) this.beachedTakaRig.root.visible = true;
      this.cameraYaw = -1.34;
      this.cameraPitch = DEFAULT_CAMERA_PITCH;
      this.camera.fov = this.baseCameraFov;
      this.camera.updateProjectionMatrix();
      this.emitSnapshot(true);
    }
  }

  public pickUpOpeningLantern(): void {
    this.audio.unlock();
    if (!this.opening.isActive() || this.opening.isLanternFound()) return;
    if (this.opening.pickUpLantern({ x: this.playerPos.x, z: this.playerPos.z })) {
      this.dormantLantern.root.visible = false;
      this.inventory.addItem('ani_feneri', 'cep');
      this.inventoryNoticeTimerSec = 5.5;
      // Place Anı Feneri directly into Cep (pocket/hip mount) — player draws it explicitly with the single button
      this.lanternOn = false;
      this.lanternFocused = false;
      this.lanternActiveFloat = 0;
      this.lanternDrawProgress = 0;
      this.autoMode.reset();
      this.occlusionCache.invalidate();
      this.traceProximityActive = false;
      this.memoryProximityActive = false;
      this.latchedMemoryAnchorId = null;
      this.explorer.lanternGroup.visible = true;
      this.syncExplorerItemAttachments(true);
      this.audio.playLanternWarmAwaken();
      this.persistPuzzleState();
      this.emitSnapshot(true);
    }
  }

  public finishOpeningChapter(): void {
    this.audio.unlock();
    if (this.opening.finishOpening()) {
      this.melahatDialogueOpen = false;
      this.melahatOpeningDialogueSeen = true;
      this.inventory.addItem('ani_feneri', 'cep');
      this.explorer.lanternGroup.visible = true;
      this.syncExplorerItemAttachments(true);
      this.dormantLantern.root.visible = false;
      this.persistPuzzleState();
      this.emitSnapshot(true);
    }
  }

  public toggleMelahatDoor(): void {
    this.audio.unlock();
    if (!isNearMelahatDoor(this.playerPos.x, this.playerPos.z, this.melahatFloor)) return;
    if (
      this.melahatDoorOpen &&
      isPlayerInMelahatDoorThreshold(this.playerPos.x, this.playerPos.z, PLAYER_RADIUS)
    ) {
      return;
    }
    this.pendingMelahatAutoClose = false;
    this.melahatDoorOpen = !this.melahatDoorOpen;
    this.audio.playDoorToggle(this.melahatDoorOpen);
    this.emitSnapshot(true);
  }

  public toggleMelahatRest(): void {
    this.audio.unlock();
    if (this.melahatResting) {
      this.melahatResting = false;
      this.playerPos.x = MELAHAT_HOUSE_CENTER.x + MELAHAT_DIVAN_STAND_LOCAL.x;
      this.playerPos.z = MELAHAT_HOUSE_CENTER.z + MELAHAT_DIVAN_STAND_LOCAL.z;
      this.emitSnapshot(true);
      return;
    }
    if (!isNearMelahatDivan(this.playerPos.x, this.playerPos.z, this.melahatFloor)) return;
    this.melahatDialogueOpen = false;
    this.melahatResting = true;
    this.playerYaw = -Math.PI * 0.5;
    this.emitSnapshot(true);
  }

  public openMelahatDialogue(): void {
    this.audio.unlock();
    if (!isNearMelahatFigure(this.playerPos.x, this.playerPos.z, this.melahatFloor)) return;
    this.melahatResting = false;
    const isOpeningStage8 =
      this.opening.isActive() &&
      this.opening.getStage() === 'safe_haven' &&
      !this.melahatOpeningDialogueSeen;
    this.melahatDialogueMode = isOpeningStage8 ? 'opening' : 'revisit';
    this.melahatDialogueStep = 0;
    this.melahatDialogueOpen = true;
    this.audio.playHumanReactionSoft();
    this.emitSnapshot(true);
  }

  public advanceMelahatDialogue(): void {
    this.audio.unlock();
    if (!this.melahatDialogueOpen) return;
    const lines =
      this.melahatDialogueMode === 'opening'
        ? MELAHAT_OPENING_DIALOGUE_LINES
        : MELAHAT_REVISIT_LINES;
    if (this.melahatDialogueStep + 1 < lines.length) {
      this.melahatDialogueStep += 1;
      this.emitSnapshot(true);
      return;
    }
    if (this.melahatDialogueMode === 'opening') {
      this.finishOpeningChapter();
      return;
    }
    this.melahatDialogueOpen = false;
    this.emitSnapshot(true);
  }

  public closeMelahatDialogue(): void {
    this.audio.unlock();
    if (!this.melahatDialogueOpen) return;
    this.melahatDialogueOpen = false;
    if (this.melahatDialogueMode === 'opening') {
      this.melahatOpeningDialogueSeen = true;
    }
    this.emitSnapshot(true);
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
      openingCompleted: this.opening.isCompleted(),
      inventory: this.inventory.serialize(),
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
    const pastOpening = Boolean(
      saved.openingCompleted ||
        saved.discoveredNodeIds.length > 0 ||
        state.generatorStarted ||
        saved.streetLit ||
        state.streetLit,
    );
    this.inventory.hydrate(saved.inventory, pastOpening);
    if (pastOpening || this.inventory.hasItem('ani_feneri')) {
      this.opening.markCompleted();
      this.explorer.lanternGroup.visible = true;
      this.dormantLantern.root.visible = false;
    }
    this.lanternOn = false;
    this.lanternFocused = false;
    this.lanternActiveFloat = 0;
    this.lanternDrawProgress = 0;
    this.autoMode.reset();
    this.occlusionCache.invalidate();
    this.spatialMemory.stopActiveEcho();
    this.traceProximityActive = false;
    this.memoryProximityActive = false;
    this.latchedMemoryAnchorId = null;
    this.syncExplorerItemAttachments(this.inventory.hasItem('ani_feneri'));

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
        // Melahat's safe haven glows steadily from oil lamps & wood stove even during grid blackout
        const effectiveLevel = frame.id === 'house_south' ? Math.max(frame.level, 0.78) : frame.level;
        const effectiveIntensity = frame.id === 'house_south' ? Math.max(frame.intensity, 0.72) : frame.intensity;
        const effectiveWinLevels =
          frame.id === 'house_south'
            ? house.windowMats.map((_, wi) => Math.max(frame.windowLevels[wi] ?? 0, wi % 2 === 0 ? 0.85 : 0.72))
            : frame.windowLevels;
        applyToHouse(
          house.windowMats,
          house.silhouetteMovers,
          effectiveLevel,
          effectiveIntensity,
          effectiveWinLevels,
        );
        if (house.groundPoolMat) {
          house.groundPoolMat.opacity =
            frame.id === 'house_south' ? Math.max(0.24, effectiveLevel * 0.34) : effectiveLevel * 0.36;
        }
        if (house.ambientLight) {
          house.ambientLight.intensity = effectiveLevel * 16;
        }
      }
    }
  }

  public restartGame(): void {
    this.audio.unlock();
    this.audio.stopGeneratorHum();
    this.clearActiveInputs();

    this.playerPos.set(OPENING_WAKE_POS.x, 0, OPENING_WAKE_POS.z);
    this.playerYaw = 1.8;
    this.cameraYaw = -1.34;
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
    this.inventory.reset(false);
    this.transientHoldTimerSec = 0;
    this.spatialMemory.reset();
    this.spatialMemoryRig.reset();
    this.humanMemory.reset();
    this.observedShoreTraces.clear();
    this.interiorPresence.clear();
    this.melahatFloor = 0;
    this.melahatDoorOpen = true;
    this.melahatDoorOpenAmount = 1;
    this.pendingMelahatAutoClose = false;
    this.prevInMelahatHouse = false;
    this.melahatResting = false;
    this.melahatDialogueOpen = false;
    this.melahatDialogueMode = 'opening';
    this.melahatDialogueStep = 0;
    this.melahatOpeningDialogueSeen = false;
    this.smoothedCold = 1;
    this.lastThunderFlag = false;
    this.breathCooldownSec = 0;
    this.opening.startFresh();
    this.activeInspectTarget = null;
    this.lastLoggedNotice = null;
    this.noticeTimerSec = 0;
    this.inventoryNoticeTimerSec = 0;
    this.cableRoute.reset();
    this.lanternRevealRadius = LANTERN_REVEAL_RADIUS_NORMAL;
    this.lanternActiveFloat = 0;
    this.lanternDrawProgress = 0;
    this.autoMode.reset();
    this.occlusionCache.invalidate();
    this.spatialMemory.stopActiveEcho();
    this.traceProximityActive = false;
    this.memoryProximityActive = false;
    this.latchedMemoryAnchorId = null;
    clearPuzzleRecord();
    this.walkCycle = 0;
    this.footstepAccum = 0;
    this.lanternOn = false;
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
    this.explorer.root.rotation.y = this.playerYaw;
    this.explorer.root.visible = true;
    this.fpvWakeHands.root.visible = false;
    this.explorer.lanternGroup.visible = false;
    this.syncExplorerItemAttachments(false);
    this.dormantLantern.root.visible = true;
    this.stormCreakCooldownSec = 0.8;
    this.gullCallCooldownSec = 14.0;
    this.introGullPlayed = false;
    this.introWakeGaspPlayed = false;
    this.introWreckReactPlayed = false;
    const initBoat = evaluateStormBoatPose(0, 0);
    const initCam = evaluateStormOpenSeaCamera(0, 0, this.camera.aspect < 0.75, initBoat);
    this.camera.position.set(initCam.posX, initCam.posY, initCam.posZ);
    _currentLookAt.set(initCam.lookX, initCam.lookY, initCam.lookZ);
    this.camera.lookAt(_currentLookAt);
    this.audio.setAtmosphereMix(0.94, 0.0, 1.0);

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
    if (this.inventory.isOpen()) {
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      return;
    }
    this.touchMove.x = THREE.MathUtils.clamp(input.x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(input.y, -1, 1);
  }

  public addCameraDrag(deltaX: number, deltaY: number): void {
    if (this.phase === 'title' || !this.opening.hasPlayerControl() || this.inventory.isOpen()) {
      return;
    }
    const next = applyCameraOrbitDelta(
      { yaw: this.cameraYaw, pitch: this.cameraPitch },
      deltaX,
      deltaY,
      this.cameraSensitivity,
    );
    this.cameraYaw = next.yaw;
    this.cameraPitch = next.pitch;
  }

  public setInventoryOpen(open: boolean): void {
    if (this.inventory.setOpen(open)) {
      if (open) {
        this.clearActiveInputs();
        this.lanternFocused = false;
        this.inventory.releaseHeldItem(['focus']);
      }
      this.emitSnapshot(true);
    }
  }

  public holdInventoryItem(itemId: InventoryItemId): void {
    this.audio.unlock();
    if (itemId === 'ani_feneri' && this.opening.isActive() && !this.opening.isLanternFound()) {
      return;
    }
    const res = this.inventory.holdItem(itemId, 'manual');
    const needsLanternResync =
      (itemId === 'ani_feneri' && !this.lanternOn) ||
      (itemId !== 'ani_feneri' && (this.lanternOn || this.lanternDrawProgress > 0));
    if (res.changed || needsLanternResync) {
      this.transientHoldTimerSec = 0;
      if (itemId === 'ani_feneri') {
        this.lanternOn = true;
        this.lanternFocused = false;
        this.autoMode.reset();
        this.occlusionCache.invalidate();
        this.latchedMemoryAnchorId = null;
        this.audio.playLanternToggle(true);
      } else {
        // Switching away from Anı Feneri immediately stows it, stops echoes, and clears modes
        const wasOn = this.lanternOn;
        this.lanternOn = false;
        this.lanternFocused = false;
        this.lanternDrawProgress = 0;
        this.activeInspectTarget = null;
        this.autoMode.reset();
        this.occlusionCache.invalidate();
        this.spatialMemory.stopActiveEcho();
        this.traceProximityActive = false;
        this.memoryProximityActive = false;
        this.latchedMemoryAnchorId = null;
        if (wasOn) {
          this.audio.playLanternToggle(false);
        }
      }
      this.syncExplorerItemAttachments(!this.opening.isActive() || this.opening.isLanternFound());
      this.persistPuzzleState();
      this.emitSnapshot(true);
    }
  }

  public releaseHeldItem(): void {
    this.audio.unlock();
    const prev = this.inventory.getHeldItemId();
    const res = this.inventory.releaseHeldItem();
    if (res.changed) {
      this.transientHoldTimerSec = 0;
      if (prev === 'ani_feneri') {
        this.lanternOn = false;
        this.lanternFocused = false;
        this.activeInspectTarget = null;
        this.autoMode.reset();
        this.occlusionCache.invalidate();
        this.spatialMemory.stopActiveEcho();
        this.traceProximityActive = false;
        this.memoryProximityActive = false;
        this.latchedMemoryAnchorId = null;
        this.audio.playLanternToggle(false);
      }
      this.syncExplorerItemAttachments(!this.opening.isActive() || this.opening.isLanternFound());
      this.persistPuzzleState();
      this.emitSnapshot(true);
    }
  }

  public moveInventoryItem(itemId: InventoryItemId, targetSection: InventorySection): void {
    this.audio.unlock();
    const res = this.inventory.moveItem(itemId, targetSection);
    if (res.changed || res.notice) {
      if (res.changed) {
        this.persistPuzzleState();
      }
      this.emitSnapshot(true);
    }
  }

  public clearInventoryNotice(): void {
    this.inventoryNoticeTimerSec = 0;
    if (this.inventory.clearNotice()) {
      this.emitSnapshot(true);
    }
  }

  private syncExplorerItemAttachments(lanternOwnedVisible: boolean): void {
    const heldId = this.inventory.getHeldItemId();
    // Never show Anı Feneri in rightHandItemMount while another item (e.g. Gözlem Defteri) occupies it
    const showInHand =
      heldId === 'ani_feneri' || (heldId === null && this.lanternDrawProgress > 0.08);
    const targetParent = showInHand
      ? this.explorer.rightHandItemMount
      : this.explorer.pocketLanternMount;

    if (this.explorer.lanternGroup.parent !== targetParent) {
      targetParent.add(this.explorer.lanternGroup);
      this.explorer.lanternGroup.position.set(0, 0, 0);
      this.explorer.lanternGroup.rotation.set(0, 0, 0);
    }

    this.explorer.lanternGroup.visible = lanternOwnedVisible;
    this.explorer.heldNotebookGroup.visible = heldId === 'gozlem_defteri';
    if (this.explorer.leftHandNotebookGroup) {
      // Avoid displaying two identical notebooks on the male explorer while holding Gözlem Defteri
      this.explorer.leftHandNotebookGroup.visible = heldId !== 'gozlem_defteri';
    }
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
    this.fpvWakeHands.setCoatColor(this.characterGender === 'female' ? '#2d3a3c' : '#1e3044');
    const lanternVisible = !this.opening.isActive() || this.opening.isLanternFound();
    const activeLantern =
      this.lanternOn &&
      this.inventory.getHeldItemId() === 'ani_feneri' &&
      lanternVisible;
    this.explorer.lanternGroup.scale.setScalar(0.68 + this.lanternDrawProgress * 0.32);
    this.explorer.lanternLight.color.setHex(this.autoMode.getSnapshot(false).modeTintHex);
    this.explorer.lanternLight.intensity = activeLantern ? (this.lanternFocused ? 26 : 16) : 0;
    this.explorer.lanternLight.distance = activeLantern ? (this.lanternFocused ? 15.5 : 11.5) : 0.1;
    this.explorer.lanternCoreMat.emissiveIntensity = activeLantern ? (this.lanternFocused ? 3.0 : 2.1) : 0.04;
    this.explorer.lanternGroup.visible = lanternVisible;
    this.occlusionCache.invalidate();
    this.syncExplorerItemAttachments(lanternVisible);
    this.scene.add(this.explorer.root);
    this.emitSnapshot(true);
  }

  public setLanternOn(on: boolean): void {
    this.audio.unlock();
    if (this.opening.isActive() && !this.opening.isLanternFound()) return;
    if (on && !this.inventory.hasItem('ani_feneri')) return;
    const prevActive = this.lanternOn && this.inventory.getHeldItemId() === 'ani_feneri';
    const next = toggleLanternBasicState({ on: this.lanternOn, focused: this.lanternFocused }, on);
    if (next.on) {
      this.transientHoldTimerSec = 0;
      this.inventory.holdItem('ani_feneri', 'manual');
      this.lanternOn = true;
      this.lanternFocused = false;
      this.autoMode.reset();
      this.occlusionCache.invalidate();
      this.latchedMemoryAnchorId = null;
      this.syncExplorerItemAttachments(true);
    } else {
      this.transientHoldTimerSec = 0;
      this.lanternOn = false;
      this.lanternFocused = false;
      this.activeInspectTarget = null;
      this.autoMode.reset();
      this.occlusionCache.invalidate();
      this.spatialMemory.stopActiveEcho();
      this.traceProximityActive = false;
      this.memoryProximityActive = false;
      this.latchedMemoryAnchorId = null;
      if (this.inventory.getHeldItemId() === 'ani_feneri') {
        this.inventory.releaseHeldItem();
      }
      this.syncExplorerItemAttachments(!this.opening.isActive() || this.opening.isLanternFound());
    }
    if (prevActive !== next.on) {
      this.audio.playLanternToggle(next.on);
      this.persistPuzzleState();
    }
    this.emitSnapshot(true);
  }

  public toggleLantern(): void {
    const currentlyActive = this.lanternOn && this.inventory.getHeldItemId() === 'ani_feneri';
    this.setLanternOn(!currentlyActive);
  }

  public inspectActiveTrace(): void {
    this.audio.unlock();
    if (
      this.phase !== 'playing' ||
      !this.lanternOn ||
      this.inventory.getHeldItemId() !== 'ani_feneri' ||
      !this.activeInspectTarget
    ) {
      return;
    }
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
    // Briefly raise Anı Feneri into the hand during inspection, then return it to Cep
    if (this.inventory.hasItem('ani_feneri') && this.inventory.getHeldItemId() !== 'ani_feneri') {
      this.inventory.holdItem('ani_feneri', 'inspect');
      this.transientHoldTimerSec = 1.6;
      this.syncExplorerItemAttachments(true);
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
    if (
      this.phase !== 'playing' ||
      !this.lanternOn ||
      this.inventory.getHeldItemId() !== 'ani_feneri' ||
      this.opening.isActive()
    ) {
      return;
    }
    const snap = this.spatialMemory.toSnapshot();
    if (!snap.nearbyAnchorId) return;
    const anchor = getSpatialMemoryAnchor(snap.nearbyAnchorId);
    if (!anchor) return;
    const playerFloorY = this.getPlayerFloorY();
    const losClear = this.occlusionCache.checkTarget(
      `anchor:${anchor.id}`,
      this.playerPos.x,
      this.playerPos.z,
      playerFloorY,
      anchor.x,
      anchor.z,
      0,
    );
    const dist = Math.hypot(
      this.explorer.lanternWorldPos.x - anchor.x,
      this.explorer.lanternWorldPos.z - anchor.z,
    );
    const res = this.spatialMemory.triggerEcho(anchor.id, dist, this.lanternActiveFloat, losClear);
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

  public cycleLanternContext(_direction: 1 | -1): void {
    // Manual mode cycling intentionally disabled: Anı Feneri selects its 3 modes automatically.
  }

  private getPlayerFloorY(): number {
    const melahatInside = this.interiorPresence.get(MELAHAT_HOUSE_ID) ?? false;
    return melahatInside && this.melahatFloor === 1 ? MELAHAT_SECOND_FLOOR_Y : 0;
  }

  public setLanternFocus(focused: boolean): void {
    this.audio.unlock();
    if (this.opening.isActive() && !this.opening.isLanternFound()) return;
    if (this.inventory.isOpen()) return;
    if (!this.lanternOn || this.inventory.getHeldItemId() !== 'ani_feneri') {
      if (this.lanternFocused) {
        this.lanternFocused = false;
        this.emitSnapshot(false);
      }
      return;
    }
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
    if (this.opening.isActive()) {
      return '';
    }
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
    if (!this.lanternOn || this.inventory.getHeldItemId() !== 'ani_feneri') {
      return 'Anı Feneri cebinizde. Feneri çıkar düğmesiyle elinize alabilirsiniz.';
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
    const openingSnap = this.opening.toSnapshot();
    const inventorySnapshot = this.inventory.toSnapshot();
    const activeLanternForUi =
      this.lanternOn &&
      this.inventory.getHeldItemId() === 'ani_feneri' &&
      (!openingSnap.active || openingSnap.lanternFound);
    const autoLanternMode = this.autoMode.getSnapshot(false);
    const electricalReading = evaluateElectricalLanternReading({
      lanternOn: activeLanternForUi,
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
        lanternOn: activeLanternForUi,
        hasPhysical: this.activeInspectTarget !== null,
        hasSpatial: spatialMemorySnapshot.nearbyAnchorId !== null,
        hasHuman: humanMemorySnapshot.nearbyResidentId !== null || humanMemorySnapshot.dialogueOpen,
        hasElectrical: this.nearGenerator || nearNode !== null,
      },
      null,
    );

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
      autoLanternMode.mode,
      openingSnap.active ? 1 : 0,
      openingSnap.completed ? 1 : 0,
      openingSnap.stage,
      openingSnap.lanternFound ? 1 : 0,
      openingSnap.canPickUpLantern ? 1 : 0,
      openingSnap.playerHasControl ? 1 : 0,
      openingSnap.shoreTracesObserved,
      openingSnap.melahatPresent ? 1 : 0,
      openingSnap.canSkipIntroBeat ? 1 : 0,
      Math.round(openingSnap.screenVeilOpacity * 20),
      Math.round(openingSnap.eyelidOpen * 25),
      Math.round(openingSnap.focusHazeIntensity * 20),
      Math.round(openingSnap.lightningFlash * 10),
      Math.round(openingSnap.memoryHazeIntensity * 15),
      openingSnap.stageCaption ?? '',
      this.melahatFloor,
      this.melahatDoorOpen ? 1 : 0,
      this.melahatResting ? 1 : 0,
      this.melahatDialogueOpen ? 1 : 0,
      this.melahatDialogueMode,
      this.melahatDialogueStep,
      isNearMelahatDoor(this.playerPos.x, this.playerPos.z, this.melahatFloor) ? 1 : 0,
      isNearMelahatDivan(this.playerPos.x, this.playerPos.z, this.melahatFloor) ? 1 : 0,
      isNearMelahatFigure(this.playerPos.x, this.playerPos.z, this.melahatFloor) ? 1 : 0,
      inventorySnapshot.open ? 1 : 0,
      inventorySnapshot.heldItemId ?? '',
      inventorySnapshot.pocketItems.map((i) => i.id).join(','),
      inventorySnapshot.bagItems.map((i) => i.id).join(','),
      inventorySnapshot.lastNotice ?? '',
      hintText,
    ].join('|');

    if (!force && key === this.lastSnapshotKey) return;
    this.lastSnapshotKey = key;

    const melahatLines =
      this.melahatDialogueMode === 'opening'
        ? MELAHAT_OPENING_DIALOGUE_LINES
        : MELAHAT_REVISIT_LINES;
    const melahatInsideNow = this.interiorPresence.get(MELAHAT_HOUSE_ID) ?? false;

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
      lanternOn: activeLanternForUi,
      lanternFocused: activeLanternForUi && this.lanternFocused,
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
      autoLanternMode,
      opening: openingSnap,
      melahatHaven: {
        inside: melahatInsideNow,
        floor: this.melahatFloor,
        doorOpen: this.melahatDoorOpen,
        nearDoor: isNearMelahatDoor(this.playerPos.x, this.playerPos.z, this.melahatFloor),
        resting: this.melahatResting,
        nearDivan: isNearMelahatDivan(this.playerPos.x, this.playerPos.z, this.melahatFloor),
        nearMelahat: isNearMelahatFigure(this.playerPos.x, this.playerPos.z, this.melahatFloor),
        dialogueOpen: this.melahatDialogueOpen,
        dialogueMode: this.melahatDialogueMode,
        dialogueLine: this.melahatDialogueOpen
          ? (melahatLines[this.melahatDialogueStep] ?? null)
          : null,
        dialogueStep: this.melahatDialogueStep,
        dialogueTotal: melahatLines.length,
      },
      inventory: inventorySnapshot,
      debugCollidersVisible: DEBUG_TOOLS_ENABLED ? this.colliderDebugVisible : false,
    });
  }

  private updateSimulation(dt: number, elapsed: number): void {
    this.seaUniforms.uTime.value = elapsed;

    const melahatHouseSpec = getEnterableHouseSpec(MELAHAT_HOUSE_ID);
    const inMelahatHouse = melahatHouseSpec
      ? evaluateInteriorHysteresis(
          this.playerPos.x,
          this.playerPos.z,
          melahatHouseSpec.interiorBounds,
          this.interiorPresence.get(MELAHAT_HOUSE_ID) ?? false,
        )
      : false;
    const nearMelahatPorch =
      Math.hypot(
        this.playerPos.x - MELAHAT_PORCH_LIGHT_POS.x,
        this.playerPos.z - MELAHAT_PORCH_LIGHT_POS.z,
      ) <= 4.2;

    const openingActiveBefore = this.opening.isActive();
    const openingStageBefore = this.opening.getStage();
    const isStormBeat = openingActiveBefore && openingStageBefore === 'storm';
    const isAwakeningBeat = openingActiveBefore && openingStageBefore === 'awakening';
    const playerHasControl = this.opening.hasPlayerControl();
    const openingSnapPre = this.opening.toSnapshot();

    // Multi-harmonic coastal wind gust driving tree branches, mist banks, and ground leaves
    const stormWindBoost = isStormBeat ? 2.4 : isAwakeningBeat ? 1.55 : openingActiveBefore ? 1.25 : 1.0;
    const windGust =
      (0.75 + 0.35 * Math.sin(elapsed * 0.55) + 0.18 * Math.sin(elapsed * 1.45)) * stormWindBoost;

    // Dynamic sea wave swell intensity & tidewash foam along the coastal seawall
    const targetWaveScale = getStormWaveScale(isStormBeat, isAwakeningBeat);
    this.seaUniforms.uWaveAmp.value = THREE.MathUtils.damp(
      this.seaUniforms.uWaveAmp.value,
      targetWaveScale,
      1.8,
      dt,
    );

    // Grounded 20 m Karadeniz taka remains rock-solid; waves and surf foam surge softly against the rocks and hull
    const foamOpacity = getStormFoamOpacity(isStormBeat, openingSnapPre.lightningFlash);
    this.openingEnv.shoreFoamMat.opacity = foamOpacity * 0.58;
    this.openingEnv.shoreFoamMesh.position.x =
      7.35 + Math.sin(elapsed * 1.15) * (isStormBeat ? 0.65 : 0.38);

    // Open-sea storm 20 m taka struggle vs. grounded shore taka wreck (swapped cleanly inside blackout)
    if (isStormBeat && this.stormTakaRig) {
      const sp = Math.min(1, this.opening.getStageElapsed() / OPENING_STORM_DURATION_SEC);
      const boatPose = evaluateStormBoatPose(sp, elapsed);
      this.stormTakaRig.root.visible = true;
      this.stormTakaRig.root.position.set(boatPose.x, boatPose.y, boatPose.z);
      this.stormTakaRig.root.rotation.set(boatPose.rotX, boatPose.rotY, boatPose.rotZ);
      // Deck flooding rises steadily as waves crash across the gunwales
      this.stormTakaRig.waterPlane.position.y = 1.92 + boatPose.waterFill * 0.42;
      this.stormTakaRig.foamMat.opacity = Math.min(0.82, 0.36 + boatPose.sinkProgress * 0.34 + Math.sin(elapsed * 2.8) * 0.08);
      const wScale = 0.94 + Math.sin(elapsed * 1.9) * 0.08;
      this.stormTakaRig.foamRing.scale.set(wScale, 1, wScale);
      if (this.beachedTakaRig) this.beachedTakaRig.root.visible = false;
      this.seaUniforms.uBoatPos.value.set(boatPose.x, boatPose.z);
      this.seaUniforms.uBoatWake.value = THREE.MathUtils.damp(this.seaUniforms.uBoatWake.value, 1.0, 3.0, dt);
    } else {
      if (this.stormTakaRig) this.stormTakaRig.root.visible = false;
      this.seaUniforms.uBoatPos.value.set(BEACHED_TAKA_POS.x, BEACHED_TAKA_POS.z);
      this.seaUniforms.uBoatWake.value = THREE.MathUtils.damp(
        this.seaUniforms.uBoatWake.value,
        isAwakeningBeat ? 0.72 : 0.56,
        2.0,
        dt,
      );
      if (this.beachedTakaRig) {
        this.beachedTakaRig.root.visible = true;
        if (this.beachedTakaRig.surfFoamMat && this.beachedTakaRig.surfFoamMesh) {
          const surfBreath = 0.5 + 0.5 * Math.sin(elapsed * 1.45);
          this.beachedTakaRig.surfFoamMat.opacity =
            (isAwakeningBeat ? 0.36 : 0.28) + surfBreath * 0.14;
          const surfScale = 0.96 + surfBreath * 0.07;
          this.beachedTakaRig.surfFoamMesh.scale.set(surfScale, 1, surfScale);
        }
        if (this.beachedTakaRig.amberLight) {
          this.beachedTakaRig.amberLight.intensity =
            2.2 + Math.sin(elapsed * 1.9) * 0.16 + Math.sin(elapsed * 5.3) * 0.07;
        }
      }
    }

    // Synchronized storm & awakening human audio cues (gasp on beach, double-take gull call on wreck spot)
    if (this.phase !== 'title' && !inMelahatHouse) {
      const distToWreck = Math.hypot(
        this.playerPos.x - BEACHED_TAKA_POS.x,
        this.playerPos.z - BEACHED_TAKA_POS.z,
      );
      if (isStormBeat || isAwakeningBeat || distToWreck < 18) {
        this.stormCreakCooldownSec -= dt;
        if (this.stormCreakCooldownSec <= 0) {
          if (Math.random() < 0.62) {
            this.audio.playStormCreakSoft();
          } else {
            this.audio.playMetalRiggingClink();
          }
          this.stormCreakCooldownSec = isStormBeat
            ? 1.85 + Math.random() * 1.2
            : isAwakeningBeat
              ? 2.8 + Math.random() * 1.6
              : 5.5 + Math.random() * 4.5;
        }
      }
      if (isAwakeningBeat) {
        const ap = Math.min(1, this.opening.getStageElapsed() / OPENING_AWAKENING_DURATION_SEC);
        if (!this.introWakeGaspPlayed && ap >= 0.09) {
          this.introWakeGaspPlayed = true;
          this.audio.playAwakeningGaspSoft();
        }
        if (!this.introWreckReactPlayed && ap >= 0.56) {
          this.introWreckReactPlayed = true;
          this.audio.playHumanReactionSoft();
        }
        if (!this.introGullPlayed && ap >= 0.58) {
          this.introGullPlayed = true;
          this.audio.playDistantGullSoft();
        }
      } else if (!isStormBeat && distToWreck < 24) {
        this.gullCallCooldownSec -= dt;
        if (this.gullCallCooldownSec <= 0) {
          this.audio.playDistantGullSoft();
          this.gullCallCooldownSec = 24 + Math.random() * 18;
        }
      }
    }

    // Smooth atmospheric fog depth across storm, awakening, opening shore, and calm play
    if (this.scene.fog instanceof THREE.FogExp2) {
      const targetFog = getFogDensityForStage(isStormBeat, isAwakeningBeat, openingActiveBefore);
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, targetFog, 0.85, dt);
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

    // Animate wind-blown fallen leaves across wet street & courtyard along COASTAL_WIND_DIR
    const leafItems = this.fallenLeaves.items;
    for (let i = 0; i < leafItems.length; i += 1) {
      const leaf = leafItems[i];
      const push = leaf.speed * windGust * dt;
      leaf.x += push * COASTAL_WIND_DIR.x * 0.78;
      leaf.z += push * COASTAL_WIND_DIR.z * 0.96 + Math.sin(elapsed * 1.6 + leaf.phase) * 0.12 * dt;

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

    // Coastal mist motes drifting smoothly with wind direction
    const posAttr = this.rainMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + Math.sin(elapsed * 0.45 + i) * 0.004;
      let x = posAttr.getX(i) + COASTAL_WIND_DIR.x * dt * (0.48 * windGust);
      let z = posAttr.getZ(i) + COASTAL_WIND_DIR.z * dt * (0.48 * windGust);
      if (x < -36) x = 44;
      if (z > 27) z = -31;
      if (y < 0.4) y = 5.4;
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;

    // Two-depth wind-aligned rain layers (silenced indoors so rain never enters roofs)
    const rainIntensity = getRainIntensityForStage(
      isStormBeat,
      isAwakeningBeat,
      openingActiveBefore,
      this.wasInsideAnyBuilding,
    );
    const rainVisible = rainIntensity > 0.01;
    this.nearRainLines.visible = rainVisible;
    this.farRainLines.visible = rainVisible;
    if (rainVisible) {
      this.nearRainMat.opacity = THREE.MathUtils.damp(
        this.nearRainMat.opacity,
        0.08 + rainIntensity * 0.24,
        4.2,
        dt,
      );
      this.farRainMat.opacity = THREE.MathUtils.damp(
        this.farRainMat.opacity,
        0.04 + rainIntensity * 0.14,
        4.2,
        dt,
      );
      const windDrift = (1.6 + rainIntensity * 3.8) * Math.min(2.6, windGust * 0.85);
      const slantFactor = 0.12 + rainIntensity * 0.24;

      const nearCenterX = isStormBeat ? BEACHED_TAKA_POS.x - 2.0 : this.playerPos.x;
      const nearCenterZ = isStormBeat ? BEACHED_TAKA_POS.z + 2.0 : this.playerPos.z;
      const nearAttr = this.nearRainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const nearArr = nearAttr.array as Float32Array;
      for (let i = 0; i < this.nearRainDrops.length; i++) {
        const d = this.nearRainDrops[i];
        d.x += COASTAL_WIND_DIR.x * windDrift * dt;
        d.z += COASTAL_WIND_DIR.z * windDrift * dt;
        d.y -= d.speed * (0.72 + rainIntensity * 0.65) * dt;
        if (d.y < -0.4) {
          d.y = 7.4;
          d.x = nearCenterX + (Math.random() - 0.5) * 22;
          d.z = nearCenterZ + (Math.random() - 0.5) * 22;
        } else {
          if (d.x < nearCenterX - 11) d.x += 22;
          if (d.x > nearCenterX + 11) d.x -= 22;
          if (d.z < nearCenterZ - 11) d.z += 22;
          if (d.z > nearCenterZ + 11) d.z -= 22;
        }
        const b = i * 6;
        nearArr[b] = d.x;
        nearArr[b + 1] = d.y;
        nearArr[b + 2] = d.z;
        nearArr[b + 3] = d.x + COASTAL_WIND_DIR.x * slantFactor * d.len;
        nearArr[b + 4] = d.y - d.len;
        nearArr[b + 5] = d.z + COASTAL_WIND_DIR.z * slantFactor * d.len;
      }
      nearAttr.needsUpdate = true;

      const farAttr = this.farRainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const farArr = farAttr.array as Float32Array;
      for (let i = 0; i < this.farRainDrops.length; i++) {
        const d = this.farRainDrops[i];
        d.x += COASTAL_WIND_DIR.x * windDrift * 0.85 * dt;
        d.z += COASTAL_WIND_DIR.z * windDrift * 0.85 * dt;
        d.y -= d.speed * (0.62 + rainIntensity * 0.52) * dt;
        if (d.y < -0.6) d.y = 11.0;
        if (d.x < -34) d.x += 78;
        if (d.z > 27) d.z -= 58;
        const b = i * 6;
        farArr[b] = d.x;
        farArr[b + 1] = d.y;
        farArr[b + 2] = d.z;
        farArr[b + 3] = d.x + COASTAL_WIND_DIR.x * slantFactor * d.len;
        farArr[b + 4] = d.y - d.len;
        farArr[b + 5] = d.z + COASTAL_WIND_DIR.z * slantFactor * d.len;
      }
      farAttr.needsUpdate = true;
    }

    // Gentle rotating coastal lighthouse beacon beam & restrained haze breathing
    this.lighthouse.beaconPivot.rotation.y = elapsed * 0.44;
    this.lighthouse.interiorLight.intensity = 2.8 + Math.sin(elapsed * 2.1) * 0.25;
    if (this.lighthouseBeamMat) {
      const stormBoost = isStormBeat ? 0.01 : 0;
      this.lighthouseBeamMat.opacity = 0.082 + stormBoost + Math.sin(elapsed * 0.85) * 0.008;
    }

    // Optional Q/R keyboard camera rotation fallback alongside right-side touch drag
    if (this.phase !== 'title' && playerHasControl) {
      if (this.keysPressed.has('KeyQ')) {
        this.addCameraDrag(-160 * dt, 0);
      }
      if (this.keysPressed.has('KeyR')) {
        this.addCameraDrag(160 * dt, 0);
      }
    }

    let moveMag = 0;
    let playerMovedDist = 0;
    if (
      (this.phase === 'playing' || this.phase === 'powered' || this.phase === 'completed') &&
      playerHasControl &&
      !this.inventory.isOpen()
    ) {
      const input = this.resolveMovementInput();
      moveMag = Math.hypot(input.x, input.y);

      if (this.melahatResting) {
        // Any intentional movement stands the character calmly back up from the divan
        if (moveMag > 0.18) {
          this.melahatResting = false;
          this.playerPos.x = MELAHAT_HOUSE_CENTER.x + MELAHAT_DIVAN_STAND_LOCAL.x;
          this.playerPos.z = MELAHAT_HOUSE_CENTER.z + MELAHAT_DIVAN_STAND_LOCAL.z;
        } else {
          moveMag = 0;
        }
      }

      if (!this.melahatResting) {
        const step = movementStepRelativeToCamera(
          input,
          this.cameraYaw,
          MOVE_SPEED * openingSnapPre.movementSpeedFactor,
          dt,
          MAX_STEP_PER_FRAME,
        );
        if (step.dx !== 0 || step.dz !== 0) {
          const prevX = this.playerPos.x;
          const prevZ = this.playerPos.z;
          const onStairs = isOnMelahatStairs(prevX, prevZ);
          const doorClosed =
            !this.melahatDoorOpen &&
            this.melahatDoorOpenAmount < 0.55 &&
            !isPlayerInMelahatDoorThreshold(prevX, prevZ, PLAYER_RADIUS, 0);
          const activeColliders =
            this.melahatFloor === 1
              ? COLLIDERS_UPPER
              : onStairs
                ? doorClosed
                  ? COLLIDERS_STAIRS_CLOSED
                  : COLLIDERS_STAIRS_OPEN
                : doorClosed
                  ? COLLIDERS_GROUND_CLOSED
                  : COLLIDERS_GROUND_OPEN;
          _stepStartPos.x = prevX;
          _stepStartPos.z = prevZ;
          _stepTargetPos.x = prevX + step.dx;
          _stepTargetPos.z = prevZ + step.dz;
          const nextPos = stepInWorld(
            _stepStartPos,
            _stepTargetPos,
            MAX_STEP_PER_FRAME,
            activeColliders as typeof WORLD_COLLIDERS,
            WALKABLE_ZONES,
            PLAYER_RADIUS,
          );
          this.playerPos.x = nextPos.x;
          this.playerPos.z = nextPos.z;
          this.melahatFloor = evaluateMelahatFloor(
            this.playerPos.x,
            this.playerPos.z,
            this.melahatFloor,
          );
          playerMovedDist = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);

          // Character faces movement direction only (rotating camera never spins standing character)
          const targetYaw = Math.atan2(-step.dx, -step.dz);
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * (1 - Math.exp(-10 * dt));

          this.walkCycle += dt * (7.8 * Math.min(1, moveMag) * openingSnapPre.movementSpeedFactor);
          this.footstepAccum += dt * moveMag * openingSnapPre.movementSpeedFactor;
          if (this.footstepAccum >= 0.46) {
            this.footstepAccum = 0;
            if (inMelahatHouse) {
              this.audio.playWoodFootstep();
            } else {
              this.audio.playFootstep();
            }
          }
        }
      }
    }

    // Soft automatic door close on entering Melahat's house once player steps clear of threshold
    if (this.phase !== 'title' && inMelahatHouse && !this.prevInMelahatHouse && this.melahatDoorOpen) {
      this.pendingMelahatAutoClose = true;
    }
    if (!inMelahatHouse || !this.melahatDoorOpen) {
      this.pendingMelahatAutoClose = false;
    }
    if (
      this.pendingMelahatAutoClose &&
      this.melahatDoorOpen &&
      !isPlayerInMelahatDoorThreshold(this.playerPos.x, this.playerPos.z, PLAYER_RADIUS)
    ) {
      this.pendingMelahatAutoClose = false;
      this.melahatDoorOpen = false;
      this.audio.playDoorToggle(false);
    }
    this.prevInMelahatHouse = inMelahatHouse;
    this.melahatDoorOpenAmount = THREE.MathUtils.damp(
      this.melahatDoorOpenAmount,
      this.melahatDoorOpen ? 1 : 0,
      6.2,
      dt,
    );
    if (this.melahatHouseRig) {
      this.melahatHouseRig.doorHingePivot.rotation.y = getMelahatDoorRotationY(
        this.melahatDoorOpenAmount,
      );
    }

    // Update opening chapter controller & door-coupled atmosphere audio mix
    if (this.phase !== 'title') {
      this.opening.update({
        dt,
        playerPos: { x: this.playerPos.x, z: this.playerPos.z },
        playerMovedDist,
        insideMelahatHouse: inMelahatHouse,
        nearMelahatPorch,
        observedShoreTraceIds: this.observedShoreTraces,
        lanternActive: this.lanternOn && this.inventory.getHeldItemId() === 'ani_feneri',
      });
    }
    const openingSnap = this.opening.toSnapshot();
    const openingActive = openingSnap.active;

    // Auto-open Melahat's calm multi-line welcome once when arriving at safe haven during opening stage 8
    if (
      openingActive &&
      openingSnap.stage === 'safe_haven' &&
      inMelahatHouse &&
      !this.melahatOpeningDialogueSeen &&
      !this.melahatDialogueOpen
    ) {
      this.melahatDialogueMode = 'opening';
      this.melahatDialogueStep = 0;
      this.melahatDialogueOpen = true;
    }

    // Smooth visual/breath cold recovery so finishing opening never snaps shiver or breathing abruptly
    const targetColdVisual = openingActive ? openingSnap.coldIntensity : 0;
    this.smoothedCold = THREE.MathUtils.damp(this.smoothedCold, targetColdVisual, 2.2, dt);

    if (this.phase !== 'title') {
      const mixed = computeCoastalPathAudio(
        this.playerPos.x,
        this.playerPos.z,
        inMelahatHouse,
        nearMelahatPorch,
        this.melahatDoorOpenAmount,
        openingSnap.stormAudioLevel,
        openingSnap.hearthAudioLevel,
      );
      this.audio.setAtmosphereMix(mixed.stormLevel, mixed.hearthLevel, mixed.seaLevel, windGust);
      if (openingSnap.lightningFlash > 0.65 && !this.lastThunderFlag) {
        this.lastThunderFlag = true;
        this.audio.playStormThunderSoft();
      } else if (openingSnap.lightningFlash < 0.25) {
        this.lastThunderFlag = false;
      }

      if (openingSnap.playerHasControl && this.smoothedCold > 0.14) {
        this.breathCooldownSec -= dt;
        if (this.breathCooldownSec <= 0) {
          this.audio.playBreathSoft(Math.min(1, 0.25 + this.smoothedCold * 0.85));
          this.breathCooldownSec = 3.5 + (1 - Math.min(1, this.smoothedCold)) * 2.8;
        }
      } else {
        this.breathCooldownSec = 1.6;
      }
    }

    // Animate dormant shore brass lantern (Stage 5 pickup)
    // Quietly unlit from afar; only warms with a gentle, restrained glint as the player approaches
    const showDormant = openingActive && !openingSnap.lanternFound;
    this.dormantLantern.root.visible = showDormant;
    if (showDormant) {
      const distToLantern = Math.hypot(
        this.playerPos.x - OPENING_LANTERN_POS.x,
        this.playerPos.z - OPENING_LANTERN_POS.z,
      );
      const approach = THREE.MathUtils.clamp((5.0 - distToLantern) / 2.8, 0, 1);
      const smoothApproach = approach * approach * (3 - 2 * approach);
      const inReach = distToLantern <= 2.65 ? 1 : 0;
      const slowBreath = 0.5 + 0.5 * Math.sin(elapsed * 1.35);
      this.dormantLantern.coreMat.emissiveIntensity =
        0.08 + smoothApproach * (0.24 + slowBreath * 0.08) + inReach * 0.06;
      this.dormantLantern.haloMat.opacity =
        smoothApproach * (0.14 + slowBreath * 0.05);
      this.dormantLantern.light.intensity =
        0.72 + smoothApproach * (1.28 + slowBreath * 0.16) + inReach * 0.2;
    }

    // Animate Melahat's safe haven (soba ember flicker, oil lamps, porch gas lantern, gentle breathing)
    const stoveFlicker = 0.92 + Math.sin(elapsed * 5.7) * 0.08 + Math.cos(elapsed * 10.3) * 0.05;
    this.melahatHaven.stoveEmberMat.emissiveIntensity = 2.0 * stoveFlicker;
    this.melahatHaven.stoveLight.intensity = (inMelahatHouse ? 10.5 : 6.8) * stoveFlicker;
    if (this.melahatHouseRig) {
      const lampFlicker = 0.94 + Math.sin(elapsed * 7.2) * 0.05 + Math.cos(elapsed * 12.1) * 0.03;
      this.melahatHouseRig.groundOilLampLight.intensity = (inMelahatHouse && this.melahatFloor === 0 ? 5.8 : 2.8) * lampFlicker;
      this.melahatHouseRig.upperOilLampLight.intensity = (inMelahatHouse && this.melahatFloor === 1 ? 6.2 : 3.2) * lampFlicker;
      for (const fm of this.melahatHouseRig.oilFlameMats) {
        fm.emissiveIntensity = 2.1 * lampFlicker;
      }
    }
    const beaconScale = openingActive ? openingSnap.beaconGlowLevel : 0.65;
    this.melahatHaven.porchBulbMat.emissiveIntensity = 0.8 + beaconScale * 2.1;
    this.melahatHaven.porchLight.intensity = 4.5 + beaconScale * 18.0;
    this.melahatHaven.porchPoolMat.opacity = 0.16 + beaconScale * 0.42;
    this.melahatHaven.melahatBody.position.y = Math.sin(elapsed * 1.65) * 0.012;

    // Smooth player Y elevation across porch wet stone steps, Melahat's staircase, and both stories
    const targetPlayerY = getMelahatElevationAt(
      this.playerPos.x,
      this.playerPos.z,
      this.melahatFloor,
    );
    this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetPlayerY, 16, dt);

    if (this.melahatResting) {
      this.explorer.root.position.set(
        MELAHAT_HOUSE_CENTER.x + MELAHAT_DIVAN_SIT_LOCAL.x,
        this.playerPos.y,
        MELAHAT_HOUSE_CENTER.z + MELAHAT_DIVAN_SIT_LOCAL.z,
      );
    } else {
      this.explorer.root.position.copy(this.playerPos);
    }
    this.explorer.root.rotation.y = this.playerYaw;
    const lanternOwnedVisible = !openingActive || openingSnap.lanternFound;

    // Return transiently raised Anı Feneri (from trace inspection or echo) back to Cep smoothly
    if (this.transientHoldTimerSec > 0) {
      this.transientHoldTimerSec -= dt;
      if (this.transientHoldTimerSec <= 0) {
        this.transientHoldTimerSec = 0;
        this.inventory.releaseHeldItem(['inspect', 'echo']);
      }
    }
    const lanternInHandNow =
      this.inventory.getHeldItemId() === 'ani_feneri' &&
      (!openingActive || openingSnap.lanternFound);
    const activeLanternNow = this.lanternOn && lanternInHandNow;
    this.lanternDrawProgress = THREE.MathUtils.damp(
      this.lanternDrawProgress,
      activeLanternNow ? 1 : 0,
      activeLanternNow ? 8.5 : 9.5,
      dt,
    );
    this.syncExplorerItemAttachments(lanternOwnedVisible);

    // Smooth scale transition between pocket (0.68) and raised hand (1.0)
    const targetLanternScale = 0.68 + this.lanternDrawProgress * 0.32;
    const nextLanternScale = THREE.MathUtils.damp(
      this.explorer.lanternGroup.scale.x,
      targetLanternScale,
      10,
      dt,
    );
    this.explorer.lanternGroup.scale.setScalar(nextLanternScale);

    // Distinct posture & gait animations tailored to female and male explorer rigs + smooth cold easing
    const isFemale = this.explorer.gender === 'female';
    const isMoving = moveMag > 0.04;
    const cold = this.smoothedCold;
    const strideAmp = (isFemale ? 0.42 : 0.5) * (1 - cold * 0.18);
    const swing = isMoving ? Math.sin(this.walkCycle) * strideAmp : 0;
    const shiver = cold > 0.15 ? Math.sin(elapsed * 26) * 0.018 * cold : 0;

    const awakeningLift = 0;
    const awakeningTilt = 0;

    const legTargetL = this.melahatResting ? -1.32 : swing;
    const legTargetR = this.melahatResting ? -1.32 : -swing;
    this.explorer.leftLeg.rotation.x = THREE.MathUtils.damp(this.explorer.leftLeg.rotation.x, legTargetL, 10, dt);
    this.explorer.rightLeg.rotation.x = THREE.MathUtils.damp(this.explorer.rightLeg.rotation.x, legTargetR, 10, dt);
    this.explorer.leftArm.rotation.x = THREE.MathUtils.damp(
      this.explorer.leftArm.rotation.x,
      this.melahatResting
        ? 0.24
        : (isFemale ? -swing * 0.52 : -swing * 0.36) + (cold > 0.25 ? 0.18 * cold : 0),
      10,
      dt,
    );
    const targetRightArmX = resolveRightArmRotationX({
      heldItemId: this.inventory.getHeldItemId(),
      lanternFocused: this.lanternFocused,
      melahatResting: this.melahatResting,
      isFemale,
      swing,
      elapsed,
      cold,
    });
    this.explorer.rightArm.rotation.x = THREE.MathUtils.damp(
      this.explorer.rightArm.rotation.x,
      targetRightArmX,
      9,
      dt,
    );
    // Keep held lantern hanging straight downward under gravity regardless of arm forward pitch
    this.explorer.rightHandItemMount.rotation.x = -this.explorer.rightArm.rotation.x;
    const breathAmp = cold > 0.2 ? 0.015 + cold * 0.022 : 0.015;
    const restingDrop = this.melahatResting ? -0.38 : 0;
    const bounceTarget =
      (isMoving
        ? Math.abs(Math.sin(this.walkCycle)) * (isFemale ? 0.046 : 0.062)
        : Math.sin(elapsed * (cold > 0.3 ? 2.8 : 1.55)) * breathAmp) +
      awakeningLift +
      restingDrop;
    this.explorer.bodyGroup.position.y = THREE.MathUtils.damp(
      this.explorer.bodyGroup.position.y,
      bounceTarget,
      12,
      dt,
    );
    this.explorer.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.explorer.bodyGroup.rotation.x,
      awakeningTilt + cold * 0.11,
      8,
      dt,
    );
    this.explorer.bodyGroup.rotation.z = THREE.MathUtils.damp(
      this.explorer.bodyGroup.rotation.z,
      (isMoving && isFemale ? Math.sin(this.walkCycle) * 0.028 : 0) + shiver,
      12,
      dt,
    );
    this.explorer.bodyGroup.rotation.y = THREE.MathUtils.damp(
      this.explorer.bodyGroup.rotation.y,
      isMoving && !isFemale ? Math.sin(this.walkCycle) * 0.042 : 0,
      8,
      dt,
    );
    this.explorer.headGroup.rotation.x = THREE.MathUtils.damp(
      this.explorer.headGroup.rotation.x,
      cold * 0.18,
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

    const lanternInHand =
      this.inventory.getHeldItemId() === 'ani_feneri' &&
      (!openingActive || openingSnap.lanternFound);
    const activeLantern = this.lanternOn && lanternInHand;
    const playerFloorY = this.getPlayerFloorY();
    this.occlusionCache.prepareFrame(
      this.playerPos.x,
      this.playerPos.z,
      playerFloorY,
      activeLantern,
      dt,
    );

    let activeRoomBounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
    for (const house of ENTERABLE_HOUSE_SPECS) {
      if (this.interiorPresence.get(house.id)) {
        activeRoomBounds = house.interiorBounds;
        break;
      }
    }
    if (!activeRoomBounds && this.interiorPresence.get('lighthouse')) {
      activeRoomBounds = LIGHTHOUSE_INTERIOR_BOUNDS;
    }

    const baseLightDist = this.lanternFocused ? 15.5 : 11.5;
    const targetRadius = this.lanternFocused ? LANTERN_REVEAL_RADIUS_FOCUSED : LANTERN_REVEAL_RADIUS_NORMAL;
    const targetLightInt = activeLantern ? (this.lanternFocused ? 26 : 16) : 0;
    const targetLightDist = activeLantern
      ? computeBoundedLanternLightDistance(
          this.playerPos.x,
          this.playerPos.z,
          baseLightDist,
          activeRoomBounds !== null,
          activeRoomBounds,
        )
      : 0.1;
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
      activeLantern ? (this.lanternFocused ? 3.0 : 2.1) * flicker : 0.04,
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

    // Physical memory trace decals strictly fade in/out with the held Anı Feneri, occluded by solid walls & floors
    const repairedBoost = this.puzzle.getState().repairedPort === 'B' ? 1 : 0;
    const unlockedStage = this.routeNodes.filter((n) => n.discovered).length;
    const traceSummary = this.memoryTrace.update(
      this.explorer.lanternWorldPos,
      this.lanternRevealRadius,
      activeLantern ? this.lanternActiveFloat : 0,
      repairedBoost,
      unlockedStage,
      (traceId, worldPos) =>
        this.occlusionCache.checkTarget(
          `trace:${traceId}`,
          this.playerPos.x,
          this.playerPos.z,
          playerFloorY,
          worldPos.x,
          worldPos.z,
          worldPos.y,
        ),
    );
    if (openingActive && activeLantern) {
      for (const candidate of traceSummary.illuminatedCandidates) {
        if (
          candidate.distance <= 3.0 &&
          (OPENING_TRACE_IDS as readonly string[]).includes(candidate.traceId)
        ) {
          this.observedShoreTraces.add(candidate.traceId);
        }
      }
      for (const id of OPENING_TRACE_IDS) {
        if (this.notebook.getLoggedIdSet().has(id)) {
          this.observedShoreTraces.add(id);
        }
      }
    }
    if (this.noticeTimerSec > 0) {
      this.noticeTimerSec = Math.max(0, this.noticeTimerSec - dt);
      if (this.noticeTimerSec === 0) {
        this.lastLoggedNotice = null;
      }
    }
    if (this.inventoryNoticeTimerSec > 0) {
      this.inventoryNoticeTimerSec = Math.max(0, this.inventoryNoticeTimerSec - dt);
      if (this.inventoryNoticeTimerSec === 0) {
        this.inventory.clearNotice();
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

    // Spatial echoes remain quiet until the player has found and actively drawn the Anı Feneri.
    // Once the lantern is learned, nearby echoes can provide an optional first memory discovery
    // without bypassing the required two physical shore traces in the opening controller.
    const spatialActiveLevel =
      this.phase === 'playing' && (!openingActive || openingSnap.lanternFound) && activeLantern
        ? this.lanternActiveFloat
        : 0;
    if (spatialActiveLevel <= 0.04 && this.spatialMemory.isEchoActive()) {
      this.spatialMemory.stopActiveEcho();
    }
    const spatialFrame = this.spatialMemory.update(
      this.explorer.lanternWorldPos.x,
      this.explorer.lanternWorldPos.z,
      spatialActiveLevel,
      dt,
      (anchorId, anchor) =>
        this.occlusionCache.checkTarget(
          `anchor:${anchorId}`,
          this.playerPos.x,
          this.playerPos.z,
          playerFloorY,
          anchor.x,
          anchor.z,
          0,
        ),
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
      lanternActiveFloat: activeLantern ? this.lanternActiveFloat : 0,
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

    // Automatic 3-mode controller (memory > trace > normal; strictly 'off' when stowed in Cep)
    let minTraceDist = Infinity;
    if (activeLantern) {
      for (const candidate of traceSummary.illuminatedCandidates) {
        if (candidate.distance < minTraceDist) {
          minTraceDist = candidate.distance;
        }
      }
    }
    this.traceProximityActive =
      activeLantern &&
      (evaluateDistanceWithHysteresis(
        minTraceDist,
        this.traceProximityActive,
        TRACE_ENTER_RADIUS_M,
        TRACE_EXIT_RADIUS_M,
      ) ||
        traceSummary.anyCableColorClueLit ||
        cableSummary.nearUnlockedStubLit);

    // Evaluate real spatial anchors directly with cached LOS so exit hysteresis (3.8m -> 4.6m) works accurately
    let nextLatchedAnchor: string | null = null;
    if (activeLantern && !openingActive) {
      if (spatialFrame.activeAnchorId) {
        nextLatchedAnchor = spatialFrame.activeAnchorId;
      } else {
        if (this.latchedMemoryAnchorId) {
          const prevAnchor = getSpatialMemoryAnchor(this.latchedMemoryAnchorId);
          if (prevAnchor) {
            const dPrev = Math.hypot(
              this.explorer.lanternWorldPos.x - prevAnchor.x,
              this.explorer.lanternWorldPos.z - prevAnchor.z,
            );
            const clearPrev =
              dPrev <= MEMORY_EXIT_RADIUS_M &&
              this.occlusionCache.checkTarget(
                `anchor:${prevAnchor.id}`,
                this.playerPos.x,
                this.playerPos.z,
                playerFloorY,
                prevAnchor.x,
                prevAnchor.z,
                0,
              );
            if (clearPrev) {
              nextLatchedAnchor = prevAnchor.id;
            }
          }
        }
        if (!nextLatchedAnchor) {
          let bestDist = Infinity;
          for (const anchor of SPATIAL_MEMORY_ANCHORS) {
            const d = Math.hypot(
              this.explorer.lanternWorldPos.x - anchor.x,
              this.explorer.lanternWorldPos.z - anchor.z,
            );
            if (d <= MEMORY_ENTER_RADIUS_M && d < bestDist) {
              const clear = this.occlusionCache.checkTarget(
                `anchor:${anchor.id}`,
                this.playerPos.x,
                this.playerPos.z,
                playerFloorY,
                anchor.x,
                anchor.z,
                0,
              );
              if (clear) {
                bestDist = d;
                nextLatchedAnchor = anchor.id;
              }
            }
          }
        }
      }
    }
    this.latchedMemoryAnchorId = nextLatchedAnchor;
    this.memoryProximityActive = nextLatchedAnchor !== null;

    const autoModeSnap = this.autoMode.update({
      dt,
      lanternInHand: activeLantern,
      hasTraceTrigger: this.traceProximityActive,
      hasMemoryTrigger: this.memoryProximityActive,
    });
    this.lanternTargetColor.setHex(autoModeSnap.modeTintHex);
    this.explorer.lanternLight.color.lerp(
      this.lanternTargetColor,
      1 - Math.exp(-dt * 5.5),
    );
    if (
      autoModeSnap.transitionChanged &&
      activeLantern &&
      this.phase === 'playing' &&
      autoModeSnap.mode !== 'off'
    ) {
      this.audio.playLanternModeShift(autoModeSnap.mode);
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
        !openingActive &&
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

    // Generalized roof & wall cutaway with doorway/angular hysteresis for all 4 houses + lighthouse
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const evaluateBuildingInside = (
      buildingId: string,
      bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    ): boolean => {
      const next = evaluateInteriorHysteresis(
        px,
        pz,
        bounds,
        this.interiorPresence.get(buildingId) ?? false,
      );
      this.interiorPresence.set(buildingId, next);
      return next;
    };
    _wallPlayerPos.x = px;
    _wallPlayerPos.z = pz;
    _wallCamPos.x = this.camera.position.x;
    _wallCamPos.z = this.camera.position.z;
    const updateBuildingWalls = (
      buildingId: string,
      inside: boolean,
      bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    ): BuildingWallVisibility => {
      let state = this.wallVisibilityState.get(buildingId);
      if (!state) {
        state = { north: true, south: true, east: true, west: true };
        this.wallVisibilityState.set(buildingId, state);
      }
      return getBuildingWallCutawayVisibility(
        inside,
        _wallPlayerPos,
        _wallCamPos,
        bounds,
        state,
        state,
      );
    };

    let insideAnyBuilding = false;
    const lockedSpec = getEnterableHouseSpec('locked_house');
    const inLocked = lockedSpec
      ? evaluateBuildingInside('locked_house', lockedSpec.interiorBounds)
      : false;
    this.lockedHouse.roofGroup.visible = !inLocked;
    this.lockedHouse.interiorLight.intensity = inLocked ? 6.5 : 2.4;
    if (lockedSpec) {
      const wallVis = updateBuildingWalls('locked_house', inLocked, lockedSpec.interiorBounds);
      this.lockedHouse.walls.north.visible = wallVis.north;
      this.lockedHouse.walls.south.visible = wallVis.south;
      this.lockedHouse.walls.east.visible = wallVis.east;
      this.lockedHouse.walls.west.visible = wallVis.west;
    }
    if (inLocked) insideAnyBuilding = true;

    BACKDROP_HOUSE_IDS.forEach((id, idx) => {
      const spec = getEnterableHouseSpec(id);
      const rig = this.backdropHouses[idx];
      if (!spec || !rig) return;
      const inside = evaluateBuildingInside(spec.id, spec.interiorBounds);
      rig.roofGroup.visible = !inside;
      rig.interiorLight.intensity = inside
        ? id === 'house_south'
          ? 1.15
          : 6.5
        : id === 'house_south'
          ? 0.55
          : 2.4;
      const wallVis = updateBuildingWalls(spec.id, inside, spec.interiorBounds);
      if (id === 'house_south' && this.melahatHouseRig) {
        const onStairs = isOnMelahatStairs(px, pz);
        const showUpper = shouldShowMelahatUpperFloor(
          inside,
          this.melahatFloor,
          getMelahatStairProgress(px),
          onStairs,
        );
        this.melahatHouseRig.upperFloorGroup.visible = showUpper;
        const gWalls = this.melahatHouseRig.groundWalls;
        if (inside && !showUpper) {
          gWalls.north.visible = wallVis.north;
          gWalls.south.visible = wallVis.south;
          gWalls.east.visible = wallVis.east;
          gWalls.west.visible = wallVis.west;
        } else {
          gWalls.north.visible = true;
          gWalls.south.visible = true;
          gWalls.east.visible = true;
          gWalls.west.visible = true;
        }
        const uWalls = this.melahatHouseRig.upperWalls;
        if (inside && showUpper) {
          uWalls.north.visible = wallVis.north;
          uWalls.south.visible = wallVis.south;
          uWalls.east.visible = wallVis.east;
          uWalls.west.visible = wallVis.west;
        } else {
          uWalls.north.visible = true;
          uWalls.south.visible = true;
          uWalls.east.visible = true;
          uWalls.west.visible = true;
        }
      } else if (rig.walls) {
        rig.walls.north.visible = wallVis.north;
        rig.walls.south.visible = wallVis.south;
        rig.walls.east.visible = wallVis.east;
        rig.walls.west.visible = wallVis.west;
      }
      if (inside) insideAnyBuilding = true;
    });

    const inLighthouse = evaluateBuildingInside('lighthouse', LIGHTHOUSE_INTERIOR_BOUNDS);
    this.lighthouse.roofGroup.visible = !inLighthouse;
    const lhWallVis = updateBuildingWalls('lighthouse', inLighthouse, LIGHTHOUSE_INTERIOR_BOUNDS);
    this.lighthouse.walls.north.visible = lhWallVis.north;
    this.lighthouse.walls.south.visible = lhWallVis.south;
    this.lighthouse.walls.east.visible = lhWallVis.east;
    this.lighthouse.walls.west.visible = lhWallVis.west;
    if (inLighthouse) insideAnyBuilding = true;
    this.wasInsideAnyBuilding = insideAnyBuilding;

    // Camera framing: open-sea storm taka battle -> blackout -> FIRST-PERSON human awakening -> seamless 3rd-person handoff
    const isPortraitView = this.camera.aspect < 0.75;
    let camRollRad = 0;
    let targetCamFov = this.baseCameraFov;
    let camDamp = this.melahatResting ? 2.8 : 4.5;

    if (this.phase === 'title') {
      this.explorer.root.visible = true;
      this.fpvWakeHands.root.visible = false;
      _camTargetPos.set(Math.sin(elapsed * 0.18) * 1.6 - 2.2, 3.85, 16.4);
      _camLookAt.set(9.8, 2.35, 6.8);
    } else if (openingActive && openingSnap.stage === 'storm') {
      // Open-sea storm & 20 m taka fighting towering waves before blackout
      this.explorer.root.visible = false;
      this.fpvWakeHands.root.visible = false;
      const sp = Math.min(1, this.opening.getStageElapsed() / OPENING_STORM_DURATION_SEC);
      const boatPose = evaluateStormBoatPose(sp, elapsed);
      const sCam = evaluateStormOpenSeaCamera(sp, elapsed, isPortraitView, boatPose);
      _camTargetPos.set(sCam.posX, sCam.posY, sCam.posZ);
      _camLookAt.set(sCam.lookX, sCam.lookY, sCam.lookZ);
      camRollRad = sCam.rollRad;
      targetCamFov = this.baseCameraFov + sCam.fovOffsetDeg;
      camDamp = 7.5;
    } else if (openingActive && openingSnap.stage === 'awakening') {
      // Strictly FIRST-PERSON human awakening on the sandy beach ("Oyuncu gözünden")
      const ap = Math.min(1, this.opening.getStageElapsed() / OPENING_AWAKENING_DURATION_SEC);
      const fpv = evaluateFirstPersonAwakening(ap, elapsed);

      // Compute exact destination 3rd-person orbit camera so final handoff has ZERO snap
      const portraitDist = isPortraitView ? DEFAULT_CAMERA_DISTANCE + 1.4 : DEFAULT_CAMERA_DISTANCE;
      _stepStartPos.x = OPENING_WAKE_POS.x;
      _stepStartPos.z = OPENING_WAKE_POS.z;
      const handoffOrbit = computeOrbitCameraPosition(
        _stepStartPos,
        { yaw: -1.34, pitch: DEFAULT_CAMERA_PITCH },
        portraitDist,
        1.45,
      );
      const handoffLookX = OPENING_WAKE_POS.x - Math.sin(-1.34) * 1.1;
      const handoffLookY = 1.38;
      const handoffLookZ = OPENING_WAKE_POS.z - Math.cos(-1.34) * 1.1;

      _camTargetPos.set(
        THREE.MathUtils.lerp(fpv.eyeX, handoffOrbit.x, fpv.pullbackBlend),
        THREE.MathUtils.lerp(fpv.eyeY, Math.max(1.0, handoffOrbit.y), fpv.pullbackBlend),
        THREE.MathUtils.lerp(fpv.eyeZ, handoffOrbit.z, fpv.pullbackBlend),
      );
      _camLookAt.set(
        THREE.MathUtils.lerp(fpv.lookX, handoffLookX, fpv.pullbackBlend),
        THREE.MathUtils.lerp(fpv.lookY, handoffLookY, fpv.pullbackBlend),
        THREE.MathUtils.lerp(fpv.lookZ, handoffLookZ, fpv.pullbackBlend),
      );
      camRollRad = THREE.MathUtils.lerp(fpv.rollRad, 0, fpv.pullbackBlend);
      targetCamFov = this.baseCameraFov + fpv.fovOffsetDeg * (1 - fpv.pullbackBlend);

      // Snap directly inside first frame of blackout so camera never sweeps across ocean/beach
      if (ap < 0.04) {
        this.camera.position.copy(_camTargetPos);
        _currentLookAt.copy(_camLookAt);
      }

      // Hide explorer body strictly while inside head; reveal cleanly as camera pulls back behind shoulders
      this.explorer.root.visible = fpv.pullbackBlend >= 0.35;
      this.fpvWakeHands.root.visible = fpv.showHands;
      if (fpv.showHands) {
        const lLift = fpv.handLeftRaise;
        const rLift = fpv.handRightRaise;
        const breathBob = Math.sin(elapsed * 2.35) * 0.015;
        this.fpvWakeHands.leftArm.position.set(-0.24 + lLift * 0.05, -0.44 + lLift * 0.22 + breathBob, -0.44 - lLift * 0.08);
        this.fpvWakeHands.leftArm.rotation.set(0.28 - lLift * 0.38, 0.18 + lLift * 0.12, -0.14 - lLift * 0.08);
        this.fpvWakeHands.rightArm.position.set(0.24 - rLift * 0.06, -0.44 + rLift * 0.25 + breathBob, -0.42 - rLift * 0.1);
        this.fpvWakeHands.rightArm.rotation.set(0.28 - rLift * 0.44, -0.18 - rLift * 0.14, 0.14 + rLift * 0.1);
      }
      camDamp = 9.0;
    } else if (this.melahatResting) {
      this.explorer.root.visible = true;
      this.fpvWakeHands.root.visible = false;
      // Calm seated portrait framing showing the player on the divan, oil lamp, and wood stove together
      _camTargetPos.set(
        MELAHAT_HOUSE_CENTER.x - 0.15,
        this.playerPos.y + 3.05,
        MELAHAT_HOUSE_CENTER.z + 5.15,
      );
      _camLookAt.set(
        MELAHAT_HOUSE_CENTER.x - 0.75,
        this.playerPos.y + 0.92,
        MELAHAT_HOUSE_CENTER.z - 0.55,
      );
    } else {
      this.explorer.root.visible = true;
      this.fpvWakeHands.root.visible = false;
      // Smooth indoor/outdoor doorway blend so crossing thresholds never snaps distance, pitch, or obstruction pull
      this.camIndoorBlend = THREE.MathUtils.damp(
        this.camIndoorBlend,
        insideAnyBuilding ? 1 : 0,
        3.6,
        dt,
      );
      const isPortrait = this.camera.aspect < 0.75;
      const portraitDist = isPortrait ? DEFAULT_CAMERA_DISTANCE + 1.4 : DEFAULT_CAMERA_DISTANCE;
      const indoorDist = isPortrait ? Math.min(portraitDist, 6.8) : Math.min(portraitDist, 6.0);
      const effectiveDist = THREE.MathUtils.lerp(portraitDist, indoorDist, this.camIndoorBlend);
      const indoorPitch = Math.max(this.cameraPitch, isPortrait ? 0.78 : 0.74);
      const effectivePitch = THREE.MathUtils.lerp(this.cameraPitch, indoorPitch, this.camIndoorBlend);
      _stepStartPos.x = this.playerPos.x;
      _stepStartPos.z = this.playerPos.z;
      const orbitPos = computeOrbitCameraPosition(
        _stepStartPos,
        { yaw: this.cameraYaw, pitch: effectivePitch },
        effectiveDist,
        this.playerPos.y + 1.45,
      );
      const obstructedPos = resolveCameraObstruction(
        _stepStartPos,
        orbitPos,
        CAMERA_BLOCKER_COLLIDERS,
      );
      // Outside: pull forward to avoid obstacles. Inside: stay close & overhead (wall cutaway keeps sightline open).
      const desiredX = THREE.MathUtils.lerp(obstructedPos.x, orbitPos.x, this.camIndoorBlend);
      const desiredY = THREE.MathUtils.lerp(obstructedPos.y, orbitPos.y, this.camIndoorBlend);
      const desiredZ = THREE.MathUtils.lerp(obstructedPos.z, orbitPos.z, this.camIndoorBlend);
      _camTargetPos.set(desiredX, Math.max(this.playerPos.y + 1.0, desiredY), desiredZ);
      const lookAhead = THREE.MathUtils.lerp(1.1, isPortrait ? 0.35 : 0.45, this.camIndoorBlend);
      // On portrait phones, bias indoor look target slightly lower to lift player/door above bottom thumb controls
      const lookY = THREE.MathUtils.lerp(1.38, isPortrait ? 0.78 : 1.05, this.camIndoorBlend);
      _camLookAt.set(
        this.playerPos.x - Math.sin(this.cameraYaw) * lookAhead,
        this.playerPos.y + lookY,
        this.playerPos.z - Math.cos(this.cameraYaw) * lookAhead,
      );
    }

    const onMelahatStairNow = inMelahatHouse && isOnMelahatStairs(this.playerPos.x, this.playerPos.z);
    if (onMelahatStairNow && !openingActive && !this.melahatResting) {
      camDamp = 3.6;
    }
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, camDamp, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, camDamp, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, camDamp, dt);

    _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _camLookAt.x, openingActive && openingSnap.stage === 'awakening' ? 9.5 : 5.2, dt);
    _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _camLookAt.y, openingActive && openingSnap.stage === 'awakening' ? 9.5 : 5.2, dt);
    _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _camLookAt.z, openingActive && openingSnap.stage === 'awakening' ? 9.5 : 5.2, dt);
    this.camera.lookAt(_currentLookAt);
    if (Math.abs(camRollRad) > 0.0005) {
      this.camera.rotateZ(camRollRad);
    }
    if (Math.abs(this.camera.fov - targetCamFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetCamFov, 5.5, dt);
      this.camera.updateProjectionMatrix();
    }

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

  public toggleColliderDebug(): void {
    if (!DEBUG_TOOLS_ENABLED) return;
    this.colliderDebugVisible = !this.colliderDebugVisible;
    if (this.colliderDebugVisible && !this.colliderDebugGroup) {
      const group = new THREE.Group();
      const wallMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, depthTest: false });
      const solidMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, depthTest: false });
      const upperMat = new THREE.LineBasicMaterial({ color: 0xc084fc, depthTest: false });
      const doorMat = new THREE.LineBasicMaterial({ color: 0xef4444, depthTest: false, transparent: true, opacity: 0.95 });
      const playerMat = new THREE.LineBasicMaterial({ color: 0x84cc16, depthTest: false });

      const addBox = (
        minX: number,
        maxX: number,
        minZ: number,
        maxZ: number,
        baseY: number,
        height: number,
        mat: THREE.LineBasicMaterial,
      ): THREE.LineSegments => {
        const w = Math.max(0.05, maxX - minX);
        const d = Math.max(0.05, maxZ - minZ);
        const h = Math.max(0.2, height);
        const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
        const wire = new THREE.LineSegments(geo, mat);
        wire.position.set((minX + maxX) * 0.5, baseY + h * 0.5, (minZ + maxZ) * 0.5);
        wire.renderOrder = 999;
        group.add(wire);
        return wire;
      };

      for (const obs of WORLD_OBSTACLES) {
        const c = obs.collider;
        addBox(c.minX, c.maxX, c.minZ, c.maxZ, 0, obs.height, obs.blocksCamera ? wallMat : solidMat);
      }
      for (const c of MELAHAT_UPPER_COLLIDERS) {
        addBox(c.minX, c.maxX, c.minZ, c.maxZ, MELAHAT_SECOND_FLOOR_Y, 1.0, upperMat);
      }
      this.colliderDebugDoorBox = addBox(
        MELAHAT_DOOR_COLLIDER.minX,
        MELAHAT_DOOR_COLLIDER.maxX,
        MELAHAT_DOOR_COLLIDER.minZ,
        MELAHAT_DOOR_COLLIDER.maxZ,
        MELAHAT_GROUND_Y,
        2.15,
        doorMat,
      );

      const segs = 24;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * PLAYER_RADIUS, 0, Math.sin(a) * PLAYER_RADIUS));
      }
      const ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const ring = new THREE.LineLoop(ringGeo, playerMat);
      ring.renderOrder = 1000;
      group.add(ring);
      this.colliderDebugPlayerRing = ring;

      this.colliderDebugGroup = group;
      this.scene.add(group);
    }
    if (this.colliderDebugGroup) {
      this.colliderDebugGroup.visible = this.colliderDebugVisible;
    }
    this.emitSnapshot(true);
  }

  private updateColliderDebug(): void {
    if (!DEBUG_TOOLS_ENABLED || !this.colliderDebugVisible || !this.colliderDebugGroup) return;
    if (this.colliderDebugPlayerRing) {
      this.colliderDebugPlayerRing.position.set(this.playerPos.x, this.playerPos.y + 0.08, this.playerPos.z);
    }
    if (this.colliderDebugDoorBox) {
      const mat = this.colliderDebugDoorBox.material as THREE.LineBasicMaterial;
      const closed = !this.melahatDoorOpen && this.melahatDoorOpenAmount < 0.55;
      mat.opacity = closed ? 0.95 : 0.2;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, MAX_FRAME_DELTA_SEC) : 0;
    const elapsed = this.clock.getElapsedTime();

    if (!this.contextLost) {
      this.updateSimulation(dt, elapsed);
      if (DEBUG_TOOLS_ENABLED) {
        this.updateColliderDebug();
      }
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
    this.beachedTakaRig?.dispose();
    this.stormTakaRig?.dispose();
    this.fpvWakeHands.dispose();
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
