import type { GeneratorPuzzleSnapshotData } from './generatorPuzzle';
import type { NodePuzzleSnapshotData } from './nodePuzzles';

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
  currentZone: 'street' | 'house' | 'pier';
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
  lightEnergy: number; // 0 to 100
  maxLightEnergy: number;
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
