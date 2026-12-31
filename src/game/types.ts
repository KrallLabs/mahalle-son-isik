import type { ElectricalReading } from './electricalMemoryAdapter';
import type { FieldNotebookSnapshot } from './fieldNotebook';
import type { GeneratorPuzzleSnapshotData } from './generatorPuzzle';
import type { HumanMemorySnapshot } from './humanMemory';
import type { InventorySnapshot } from './inventory';
import type { AutoLanternModeSnapshot, LanternContextSnapshot } from './memoryLantern';
import type { NodePuzzleSnapshotData } from './nodePuzzles';
import type { OpeningChapterSnapshot } from './openingChapter';
import type { SpatialMemorySnapshot } from './spatialMemory';

export type GamePhase = 'title' | 'playing' | 'powered' | 'completed';

export interface Point2D {
  x: number;
  z: number;
}

export interface StreetBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RouteNodeStatus {
  seq: number;
  id: string;
  label: string;
  discovered: boolean;
}

export interface LightingZoneStatus {
  street: boolean;
  house: boolean;
  pier: boolean;
}

export type CharacterGender = 'male' | 'female';

export interface GameSnapshot {
  phase: GamePhase;
  characterGender: CharacterGender;
  completionDismissed: boolean;
  cameraYaw: number;
  cameraPitch: number;
  cameraSensitivity: number;
  currentZone:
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
  currentZoneLabel: string;
  lightingZones: LightingZoneStatus;
  discoveredCount: number;
  totalNodes: number;
  nextNodeLabel: string | null;
  nodes: RouteNodeStatus[];
  nearGenerator: boolean;
  canActivateGenerator: boolean;
  nearBarrier: boolean;
  lanternOn: boolean;
  lanternFocused: boolean;
  generatorStarted: boolean;
  lampLit: boolean;
  powerProgress: number;
  hintText: string;
  muted: boolean;
  runId: string | null;
  apiSyncError: string | null;
  contextLost: boolean;
  generatorPuzzle: GeneratorPuzzleSnapshotData;
  nodePuzzle: NodePuzzleSnapshotData;
  notebook: FieldNotebookSnapshot;
  spatialMemory: SpatialMemorySnapshot;
  humanMemory: HumanMemorySnapshot;
  electricalReading: ElectricalReading;
  lanternContext: LanternContextSnapshot;
  autoLanternMode: AutoLanternModeSnapshot;
  opening: OpeningChapterSnapshot;
  melahatHaven: MelahatHavenSnapshot;
  inventory: InventorySnapshot;
  debugCollidersVisible?: boolean;
}

export interface MelahatHavenSnapshot {
  inside: boolean;
  floor: 0 | 1;
  doorOpen: boolean;
  nearDoor: boolean;
  resting: boolean;
  nearDivan: boolean;
  nearMelahat: boolean;
  dialogueOpen: boolean;
  dialogueMode: 'opening' | 'revisit';
  dialogueLine: string | null;
  dialogueStep: number;
  dialogueTotal: number;
}

export interface MoveInput {
  x: number;
  y: number;
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}
