import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CoastalAudio } from './audio';
import {
  CableNodeMarkerRig,
  CoastalHouseRig,
  CoastalTreeRig,
  createBrokenFence,
  createCoastalHouse,
  createCoastalTree,
  createCrateAndBarrelCluster,
  createExplorerCharacter,
  createExposedCableStub,
  createFallenLeaves,
  createFallenPlanksCluster,
  createFishingBoat,
  createGenerator,
  createHouseWallJunctionBox,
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
  createStreetLamp,
  createUtilityPole,
  ExplorerRig,
  ExposedCableStubRig,
  FallenLeavesRig,
  GeneratorRig,
  LockedHouseRig,
  MistBankItem,
  PierLampRig,
  StreetLampRig,
} from './models';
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
import { PhysicalMemoryTrace } from './physicalMemoryTrace';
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
  drainLight,
  GENERATOR_INTERACT_DIST,
  isRunReadyToExtract,
  LANTERN_REVEAL_RADIUS_FOCUSED,
  LANTERN_REVEAL_RADIUS_NORMAL,
  MAX_FRAME_DELTA_SEC,
  MAX_LIGHT_ENERGY,
  MAX_STEP_PER_FRAME,
  MOVE_SPEED,
  movementStepRelativeToCamera,
  NODE_INTERACT_RADIUS,
  PLAYER_RADIUS,
  rechargeLight,
  RouteNodeState,
  stepInWorld,
} from './simulation';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { CharacterGender, GamePhase, GameSnapshot, MoveInput, RouteNodeStatus } from './types';
import {
  CAMERA_BLOCKER_COLLIDERS,
  GENERATOR_POS,
  getZoneAt,
  HERO_STREETLAMP_POS,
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

/**
 * Main cable shader: strictly hidden (alpha = 0) when outside lantern radius
 * or when the lantern is off, unless generator power pulse is actively flowing.
 */
function createLanternCableMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
      uRevealRadius: { value: LANTERN_REVEAL_RADIUS_NORMAL },
      uLanternActive: { value: 1 },
      uTime: { value: 0 },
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
      uniform float uPowerProgress;
      uniform float uPowerActive;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float dist = distance(vWorldPos, uLanternPos);
        float reveal = (1.0 - smoothstep(uRevealRadius * 0.28, uRevealRadius, dist)) * uLanternActive;

        // Distinct Kehribar Sarı (amber) sheath with subtle dashed band pattern for color-blind clarity
        float shimmer = 0.84 + 0.16 * sin(vUv.x * 24.0 - uTime * 2.0);
        float dashBand = smoothstep(0.15, 0.55, sin(vUv.x * 160.0));
        vec3 amberBase = vec3(0.86, 0.58, 0.14);
        vec3 amberBand = vec3(0.96, 0.78, 0.36);
        vec3 unpoweredColor = mix(amberBase * 0.72, amberBand, dashBand * 0.58 * shimmer);

        float distFromGen = 1.0 - vUv.x;
        float poweredMask = uPowerActive * (1.0 - smoothstep(uPowerProgress - 0.06, uPowerProgress + 0.02, distFromGen));
        float pulseHead = uPowerActive * exp(-pow((distFromGen - uPowerProgress) * 18.0, 2.0));
        vec3 poweredColor = mix(amberBase, amberBand, 0.55 + 0.25 * sin(vUv.x * 20.0 - uTime * 4.2));

        vec3 finalColor = mix(unpoweredColor, poweredColor * 1.1, poweredMask);
        finalColor += amberBand * pulseHead * 1.1;

        float alpha = max(reveal * 0.82, poweredMask * 0.92);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Generator-to-streetlamp feed cable shader: strictly hidden (alpha = 0)
 * outside lantern light or when lantern is turned off until energized.
 */
function createLampFeedCableMaterial(): THREE.ShaderMaterial {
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
        float reveal = (1.0 - smoothstep(uRevealRadius * 0.28, uRevealRadius, dist)) * uLanternActive;
        float feedMask = step(0.005, uFeedProgress) * (1.0 - smoothstep(uFeedProgress - 0.08, uFeedProgress + 0.02, vUv.x));

        vec3 amberDim = vec3(0.82, 0.56, 0.16);
        vec3 warmCol = vec3(1.0, 0.8, 0.34) * (0.95 + 0.15 * sin(uTime * 6.0));
        vec3 col = mix(amberDim, warmCol, feedMask);
        float alpha = max(reveal * 0.88, feedMask);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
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
  private readonly coastalTrees: CoastalTreeRig[] = [];
  private readonly mistBanks: MistBankItem[] = [];
  private readonly fallenLeaves: FallenLeavesRig;
  private readonly floatingBoats: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  private readonly mainCableMat: THREE.ShaderMaterial;
  private readonly feedCableMat: THREE.ShaderMaterial;
  private readonly stubItems: Array<{
    stage: number; // 1 = leg1 (after node1), 2 = leg2 (after node2), 3 = leg3 (after node3), 4 = generator feed
    orderInStage: number;
    pos: THREE.Vector3;
    mat: THREE.MeshStandardMaterial;
    glowLevel: number;
    rig: ExposedCableStubRig;
  }> = [];
  private stageUnlockedAt: [number | null, number | null, number | null, number | null] = [
    null,
    null,
    null,
    null,
  ];
  private readonly memoryTrace: PhysicalMemoryTrace;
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
  private lightEnergy = MAX_LIGHT_ENERGY;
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
    this.scene.fog = new THREE.FogExp2('#102636', 0.031);

    const aspect = (container.clientWidth || 390) / (container.clientHeight || 844);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 58 : 48, aspect, 0.1, 190);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.environmentTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.environmentTex;
    pmremGenerator.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.mainCableMat = createLanternCableMaterial();
    this.feedCableMat = createLampFeedCableMaterial();

    this.setupLighting();
    this.buildSkyAndSea();
    this.buildNeighborhoodSurfaces();
    this.lockedHouse = this.buildLockedHouseZone();
    this.buildPierZone();
    this.buildUtilityLines();
    this.buildNaturalObstacles();
    this.buildTreesAndFog();

    this.fallenLeaves = createFallenLeaves(110);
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
    moon.shadow.camera.far = 85;
    moon.shadow.camera.left = -28;
    moon.shadow.camera.right = 28;
    moon.shadow.camera.top = 28;
    moon.shadow.camera.bottom = -28;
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

    const seaGeo = new THREE.PlaneGeometry(210, 210, 36, 36);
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
    sea.position.set(36, -1.25, -14);
    this.scene.add(sea);

    // Distant coastal cliffs/headlands framing the horizon
    const cliffMat = new THREE.MeshStandardMaterial({
      color: '#0f202c',
      roughness: 0.96,
      metalness: 0.0,
    });
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [48, -58, 26, 12, 20],
      [68, -28, 18, 9, 26],
      [-34, -44, 28, 14, 24],
      [-14, -68, 36, 11, 18],
    ];
    for (const [x, z, rx, ry, rz] of hillSpecs) {
      const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffMat);
      hill.scale.set(rx, ry, rz);
      hill.position.set(x, ry * 0.25 - 1.5, z);
      this.scene.add(hill);
    }
  }

  private buildNeighborhoodSurfaces(): void {
    // Zone A — Coastal street wet cobblestone deck
    const streetGeo = new THREE.BoxGeometry(12.2, 1.35, 38.2);
    const streetMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughnessMap: this.textures.cobbleRoughness,
      bumpMap: this.textures.cobbleBump,
      bumpScale: 0.045,
      color: '#9db8c7',
      roughness: 0.72,
      metalness: 0.18,
    });
    const street = new THREE.Mesh(streetGeo, streetMat);
    street.position.set(-0.3, -0.675, -2.1);
    street.receiveShadow = true;
    this.scene.add(street);

    // Ground backdrop extending far west behind the courtyard
    const westGround = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 90),
      new THREE.MeshStandardMaterial({
        color: '#0b1822',
        roughness: 0.95,
        metalness: 0.02,
      }),
    );
    westGround.rotation.x = -Math.PI / 2;
    westGround.position.set(-34, -0.14, -6);
    this.scene.add(westGround);

    // East coastal curbs (interrupted cleanly where the pier connects: z = -9.9..-4.5)
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#2b3e4c',
      roughness: 0.78,
      metalness: 0.08,
    });
    const southEastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 21.4), curbMat);
    southEastCurb.position.set(5.9, 0.17, 6.2);
    southEastCurb.castShadow = true;
    southEastCurb.receiveShadow = true;
    this.scene.add(southEastCurb);

    const northEastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 11.4), curbMat);
    northEastCurb.position.set(5.9, 0.17, -15.6);
    northEastCurb.castShadow = true;
    northEastCurb.receiveShadow = true;
    this.scene.add(northEastCurb);

    const northCurb = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.34, 0.65), curbMat);
    northCurb.position.set(-0.3, 0.17, -21.2);
    northCurb.castShadow = true;
    northCurb.receiveShadow = true;
    this.scene.add(northCurb);

    // Shoreline bollards (skip pier walkway opening!)
    for (const z of [14.5, 8.6, -12.0, -18.0]) {
      const bollard = createPierBollard();
      bollard.position.set(5.45, 0, z);
      this.scene.add(bollard);
    }

    // Backdrop neighboring houses outside the walkable courtyard (framing skyline)
    // Index order maps to BACKDROP_HOUSE_IDS: house_south, house_north, house_west
    const backdropConfigs: Array<[number, number, number, number, number, string, boolean]> = [
      [-11.2, 11.6, 6.2, 7.2, 5.2, '#627885', true],
      [-11.6, -20.6, 6.4, 6.6, 5.0, '#5a6f7c', true],
      [-23.2, -4.6, 6.6, 8.2, 6.0, '#566c7a', false],
    ];
    for (const [x, z, w, d, h, tint, withSpill] of backdropConfigs) {
      const houseRig = createCoastalHouse(w, d, h, tint, this.textures, false, withSpill);
      houseRig.root.position.set(x, 0, z);
      this.scene.add(houseRig.root);
      this.backdropHouses.push(houseRig);
    }
  }

  private buildLockedHouseZone(): LockedHouseRig {
    // Zone B — Courtyard & walkable perimeter ground flush with street
    const courtyardMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughnessMap: this.textures.cobbleRoughness,
      color: '#7f98a8',
      roughness: 0.84,
      metalness: 0.08,
    });
    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(12.6, 1.32, 18.8), courtyardMat);
    courtyard.position.set(-12.1, -0.66, -5.0);
    courtyard.receiveShadow = true;
    this.scene.add(courtyard);

    // Outer courtyard stone perimeter walls (west, north, south — east stays widely open!)
    const westWall = createPerimeterStoneWall(18.8, 1.55, this.textures);
    westWall.rotation.y = Math.PI / 2;
    westWall.position.set(-18.4, 0, -5.0);
    this.scene.add(westWall);

    const northWall = createPerimeterStoneWall(12.6, 1.5, this.textures);
    northWall.position.set(-12.1, 0, -14.4);
    this.scene.add(northWall);

    const southWall = createPerimeterStoneWall(12.6, 1.5, this.textures);
    southWall.position.set(-12.1, 0, 4.4);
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
    // Stylized coastal trees placed strictly outside walkable lanes (framing edges & skyline)
    const treeSpecs: Array<[number, number, number, number]> = [
      [-6.8, 13.8, 1.05, 1.0],
      [-7.2, 6.8, 0.92, 2.3],
      [-19.5, 4.8, 1.15, 3.1],
      [-19.8, -11.5, 1.08, 4.2],
      [-16.4, -16.4, 0.98, 5.4],
      [-6.8, -18.5, 1.12, 6.0],
      [6.9, -15.4, 0.88, 7.1],
      [6.7, 13.0, 0.95, 8.3],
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
    const p1 = new THREE.Vector3(ROUTE_NODE_DEFS[0].x, 0.08, ROUTE_NODE_DEFS[0].z);
    const p2 = new THREE.Vector3(ROUTE_NODE_DEFS[1].x, 0.08, ROUTE_NODE_DEFS[1].z);
    const p3 = new THREE.Vector3(ROUTE_NODE_DEFS[2].x, 0.08, ROUTE_NODE_DEFS[2].z);

    // Single connected cable path: İskele -> East of fallen planks -> Ev Duvarı -> Yol Kenarı -> Sheltered Generator
    const mainCurve = new THREE.CatmullRomCurve3([
      p1,
      new THREE.Vector3(7.2, 0.08, -8.35),
      new THREE.Vector3(4.8, 0.08, -7.8),
      new THREE.Vector3(1.8, 0.08, -4.8),
      new THREE.Vector3(0.8, 0.08, -1.6),
      new THREE.Vector3(-1.6, 0.08, 0.3),
      new THREE.Vector3(-5.8, 0.08, 0.1),
      new THREE.Vector3(-8.8, 0.08, -0.3),
      p2,
      new THREE.Vector3(-8.4, 0.08, -1.1),
      new THREE.Vector3(-6.9, 0.08, -4.6),
      new THREE.Vector3(-5.8, 0.08, -6.5),
      p3,
      new THREE.Vector3(-3.4, 0.08, -11.6),
      new THREE.Vector3(GENERATOR_POS.x + 0.65, 0.08, GENERATOR_POS.z + 0.28),
    ]);

    // Continuous buried cables remain hidden; only protruding surface loops emerge & glow per solved node!
    const mainTube = new THREE.TubeGeometry(mainCurve, 128, 0.085, 8, false);
    const mainTubeMesh = new THREE.Mesh(mainTube, this.mainCableMat);
    mainTubeMesh.visible = false;
    this.scene.add(mainTubeMesh);

    const feedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(GENERATOR_POS.x + 0.68, 0.09, GENERATOR_POS.z - 0.05),
      new THREE.Vector3(-0.4, 0.08, -15.75),
      new THREE.Vector3(HERO_STREETLAMP_POS.x, 0.08, HERO_STREETLAMP_POS.z),
    ]);
    const feedTube = new THREE.TubeGeometry(feedCurve, 28, 0.075, 8, false);
    const feedTubeMesh = new THREE.Mesh(feedTube, this.feedCableMat);
    feedTubeMesh.visible = false;
    this.scene.add(feedTubeMesh);

    const addStubAt = (
      curve: THREE.CatmullRomCurve3,
      uCenter: number,
      halfSpan: number,
      stage: number,
      orderInStage: number,
      archHeight = 0.24,
    ) => {
      const u0 = Math.max(0.008, uCenter - halfSpan);
      const u1 = Math.min(0.992, uCenter + halfSpan);
      const sPt = curve.getPointAt(u0);
      const ePt = curve.getPointAt(u1);
      const midPt = curve.getPointAt(uCenter);
      const mat = new THREE.MeshStandardMaterial({
        color: '#222f3a',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.68,
        metalness: 0.32,
      });
      const rig = createExposedCableStub(sPt, ePt, mat, archHeight);
      this.scene.add(rig.group);
      this.stubItems.push({ stage, orderInStage, pos: midPt, mat, glowLevel: 0, rig });
    };

    // Stage 1 (unlocked sequentially after İskele Bağlantısı): pier -> street -> courtyard entry
    [0.04, 0.11, 0.19, 0.28, 0.37, 0.47].forEach((u, idx) => {
      addStubAt(mainCurve, u, 0.02, 1, idx, 0.24);
    });
    // Stage 2 (unlocked sequentially after Ev Duvarı): courtyard corner -> west curb heading north
    [0.6, 0.67, 0.74, 0.8].forEach((u, idx) => {
      addStubAt(mainCurve, u, 0.018, 2, idx, 0.23);
    });
    // Stage 3 (unlocked sequentially after Yol Kenarı): straight north into sheltered generator bay
    [0.885, 0.925, 0.968].forEach((u, idx) => {
      addStubAt(mainCurve, u, 0.014, 3, idx, 0.24);
    });
    // Stage 4 (unlocked sequentially once generator starts): generator -> hero street lamp feed
    [0.22, 0.5, 0.76].forEach((u, idx) => {
      addStubAt(feedCurve, u, 0.06, 4, idx, 0.22);
    });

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

  private buildMistParticles(): THREE.Points {
    const count = 110;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -18 + Math.random() * 42;
      positions[i * 3 + 1] = 0.5 + Math.random() * 5.2;
      positions[i * 3 + 2] = -22 + Math.random() * 40;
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
      streetLit: this.lampLit,
    });
  }

  private hydrateSavedPuzzleState(): void {
    const saved = loadPuzzleRecord();
    if (!saved) return;

    this.puzzle.hydrateFrom(saved.puzzle);
    this.nodePuzzles.hydrateSolvedNodeIds(saved.discoveredNodeIds);
    const idSet = new Set(saved.discoveredNodeIds);
    for (const node of this.routeNodes) {
      if (idSet.has(node.id)) {
        node.discovered = true;
        node.marker.slitMat.emissiveIntensity = 2.4;
        this.stageUnlockedAt[node.seq] = -10;
        for (const stub of this.stubItems) {
          if (stub.stage === node.seq + 1) stub.glowLevel = 1;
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
      this.stageUnlockedAt[3] = -10;
      for (const stub of this.stubItems) {
        if (stub.stage === 4) stub.glowLevel = 1;
      }
      this.mainCableMat.uniforms.uPowerActive.value = 1;
      this.mainCableMat.uniforms.uPowerProgress.value = 1;
      this.feedCableMat.uniforms.uFeedProgress.value = 1;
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
    this.stageUnlockedAt = [null, null, null, null];
    clearPuzzleRecord();
    this.walkCycle = 0;
    this.footstepAccum = 0;
    this.lanternOn = true;
    this.lanternFocused = false;
    this.lightEnergy = MAX_LIGHT_ENERGY;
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

    this.mainCableMat.uniforms.uPowerActive.value = 0;
    this.mainCableMat.uniforms.uPowerProgress.value = 0;
    this.mainCableMat.uniforms.uLanternActive.value = 1;
    this.feedCableMat.uniforms.uFeedProgress.value = 0;
    this.feedCableMat.uniforms.uLanternActive.value = 1;

    for (const stub of this.stubItems) {
      stub.glowLevel = 0;
      stub.mat.color.set('#222f3a');
      stub.mat.emissive.set('#000000');
      stub.mat.emissiveIntensity = 0;
      stub.rig.haloMat.opacity = 0;
    }

    for (const node of this.routeNodes) {
      node.discovered = false;
      node.marker.slitMat.emissiveIntensity = 0.1;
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
    if (on && this.lightEnergy <= 0) {
      this.lanternOn = false;
      this.lanternFocused = false;
      this.emitSnapshot(true);
      return;
    }
    this.lanternOn = on;
    if (!on) {
      this.lanternFocused = false;
    }
    this.emitSnapshot(true);
  }

  public toggleLantern(): void {
    this.setLanternOn(!this.lanternOn);
  }

  public setLanternFocus(focused: boolean): void {
    this.audio.unlock();
    this.lanternFocused = focused && this.lanternOn && this.lightEnergy > 0;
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
    node.marker.slitMat.emissiveIntensity = 2.4;
    // Start sequential amber cable stub wave from this node toward the next node!
    this.stageUnlockedAt[node.seq] = this.clock.getElapsedTime();

    const clueId = clueIdForNodeId(node.id);
    if (clueId) {
      this.puzzle.discoverClue(clueId);
    }
    // Newly exposed amber cable stub lights up beside the player, revealing Kehribar Sarı naturally
    if (this.lanternOn && this.lightEnergy > 0) {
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
      this.persistPuzzleState();
      this.callbacks.onPuzzleEvent(
        `port_repaired_${portId}`,
        'connection_repaired',
        { port: portId, phase: this.puzzle.getPhase() },
      );
    } else if (result.isError) {
      this.audio.playSparkError();
      this.sparkFlash = 1.0;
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
    this.stageUnlockedAt[3] = this.clock.getElapsedTime();
    this.mainCableMat.uniforms.uPowerActive.value = 1;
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
      return this.lightEnergy < 15
        ? 'Fener dinlenerek doluyor. Hazır olduğunda tekrar açabilirsiniz.'
        : 'Fener kapalı: enerji doluyor. Eski kablo izini görmek için feneri açın.';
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
    const roundedEnergy = Math.round(this.lightEnergy);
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
      roundedEnergy,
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
      lightEnergy: roundedEnergy,
      maxLightEnergy: MAX_LIGHT_ENERGY,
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

      // Wrap leaves seamlessly inside their coastal area
      if (i < 32) {
        if (leaf.x < -17.4) leaf.x = -6.0;
        if (leaf.z > 3.2) leaf.z = -13.0;
      } else {
        if (leaf.x < -5.5) leaf.x = 4.9;
        if (leaf.z > 15.2) leaf.z = -19.2;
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
      if (x < -19) x = 24;
      if (y < 0.3) y = 4.8;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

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

    // Lantern energy drain / calm recharge (existing contracts untouched)
    if (this.phase === 'playing') {
      if (this.lanternOn) {
        this.lightEnergy = drainLight(this.lightEnergy, true, this.lanternFocused, dt);
        if (this.lightEnergy <= 0) {
          this.lightEnergy = 0;
          this.lanternOn = false;
          this.lanternFocused = false;
        }
      } else {
        let rechargeBonus = 1;
        for (const node of this.routeNodes) {
          if (node.discovered) {
            const dist = _vecA.copy(this.playerPos).setY(0).distanceTo(_vecB.copy(node.pos).setY(0));
            if (dist < 4.0) {
              rechargeBonus = 1.6;
              break;
            }
          }
        }
        this.lightEnergy = rechargeLight(this.lightEnergy, dt, rechargeBonus);
      }
    } else if (this.phase === 'completed') {
      this.lightEnergy = rechargeLight(this.lightEnergy, dt, 2.0);
    }

    const activeLantern = this.lanternOn && this.lightEnergy > 0;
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
    this.mainCableMat.uniforms.uLanternPos.value.copy(this.explorer.lanternWorldPos);
    this.mainCableMat.uniforms.uRevealRadius.value = THREE.MathUtils.damp(
      this.mainCableMat.uniforms.uRevealRadius.value,
      targetRadius,
      6,
      dt,
    );
    this.mainCableMat.uniforms.uLanternActive.value = THREE.MathUtils.damp(
      this.mainCableMat.uniforms.uLanternActive.value,
      activeLantern ? 1 : 0,
      8,
      dt,
    );
    this.mainCableMat.uniforms.uTime.value = elapsed;

    this.feedCableMat.uniforms.uLanternPos.value.copy(this.explorer.lanternWorldPos);
    this.feedCableMat.uniforms.uRevealRadius.value = this.mainCableMat.uniforms.uRevealRadius.value;
    this.feedCableMat.uniforms.uLanternActive.value = this.mainCableMat.uniforms.uLanternActive.value;
    this.feedCableMat.uniforms.uTime.value = elapsed;

    // Physical memory trace decals strictly fade in/out with the Anı Feneri
    const repairedBoost = this.puzzle.getState().repairedPort === 'B' ? 1 : 0;
    const tracesVisible = this.memoryTrace.update(
      this.explorer.lanternWorldPos,
      this.mainCableMat.uniforms.uRevealRadius.value,
      this.mainCableMat.uniforms.uLanternActive.value,
      repairedBoost,
    );
    if (this.phase === 'playing' && activeLantern && tracesVisible) {
      if (this.puzzle.markTracesRevealed()) {
        this.audio.playTraceRevealSoft();
        this.persistPuzzleState();
        this.callbacks.onPuzzleEvent('traces_revealed', 'traces_revealed', {
          phase: this.puzzle.getPhase(),
        });
      }
    }

    // Sequential wave glow for protruding exposed cable stubs along the hidden buried route
    let nearUnlockedStubLit = false;
    for (const stub of this.stubItems) {
      const stageIdx = stub.stage - 1;
      const stageUnlocked =
        stageIdx < 3 ? Boolean(this.routeNodes[stageIdx]?.discovered) : this.generatorStarted;

      if (stageUnlocked && this.stageUnlockedAt[stageIdx] === null) {
        this.stageUnlockedAt[stageIdx] = elapsed;
      }

      const unlockedAt = this.stageUnlockedAt[stageIdx];
      const delaySec = stub.orderInStage * 0.28;
      const waveReady = stageUnlocked && unlockedAt !== null && elapsed >= unlockedAt + delaySec;
      const target = waveReady ? 1 : 0;
      stub.glowLevel = THREE.MathUtils.damp(stub.glowLevel, target, 4.2, dt);

      const lvl = stub.glowLevel;
      if (lvl > 0.02) {
        const travelingWave =
          0.84 + 0.26 * Math.sin(elapsed * 3.4 - stub.orderInStage * 0.9 - stageIdx * 0.7);
        stub.mat.color.set('#e8a735');
        stub.mat.emissive.set('#f5a623');
        stub.mat.emissiveIntensity =
          (2.15 * lvl * travelingWave) + (this.generatorStarted ? 0.65 * lvl : 0);
        stub.rig.haloMat.opacity = lvl * (0.38 * travelingWave);
      } else {
        // Locked stubs stay dark & understated unless gently grazed by Anı Feneri
        stub.mat.color.set('#222f3a');
        stub.mat.emissive.set('#6e4816');
        stub.mat.emissiveIntensity = activeLantern ? 0.08 : 0;
        stub.rig.haloMat.opacity = 0;
      }

      if (lvl > 0.35 && activeLantern) {
        const d = _vecA.copy(this.explorer.lanternWorldPos).setY(0).distanceTo(_vecB.copy(stub.pos).setY(0));
        if (d < 4.8) nearUnlockedStubLit = true;
      }
    }

    if (this.phase === 'playing' && activeLantern && nearUnlockedStubLit) {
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
      this.mainCableMat.uniforms.uPowerProgress.value = this.powerProgress;

      if (this.powerProgress > 0.2) {
        this.feedProgress = Math.min(1, (this.powerProgress - 0.2) / 0.52);
        this.feedCableMat.uniforms.uFeedProgress.value = this.feedProgress;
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

    // Camera framing: independent 360-degree player orbit + solid obstacle pullback
    if (this.phase === 'title') {
      _camTargetPos.set(Math.sin(elapsed * 0.22) * 1.4 + 2.2, 4.6, 18.2);
      _camLookAt.set(-1.2, 1.35, 4.2);
    } else {
      const portraitDist = this.camera.aspect < 0.75 ? DEFAULT_CAMERA_DISTANCE + 1.4 : DEFAULT_CAMERA_DISTANCE;
      const orbitPos = computeOrbitCameraPosition(
        { x: this.playerPos.x, z: this.playerPos.z },
        { yaw: this.cameraYaw, pitch: this.cameraPitch },
        portraitDist,
        1.45,
      );
      const desired = resolveCameraObstruction(
        { x: this.playerPos.x, z: this.playerPos.z },
        orbitPos,
        CAMERA_BLOCKER_COLLIDERS,
      );
      _camTargetPos.set(desired.x, Math.max(1.0, desired.y), desired.z);
      _camLookAt.set(
        this.playerPos.x - Math.sin(this.cameraYaw) * 1.1,
        1.38,
        this.playerPos.z - Math.cos(this.cameraYaw) * 1.1,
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
    this.memoryTrace.dispose();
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
