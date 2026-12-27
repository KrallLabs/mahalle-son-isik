export type GamePhase = 'title' | 'playing' | 'powered' | 'completed';

export interface RouteNodeStatus {
  seq: number;
  id: string;
  label: string;
  discovered: boolean;
}

export interface GameSnapshot {
  phase: GamePhase;
  discoveredCount: number;
  totalNodes: number;
  nodes: RouteNodeStatus[];
  nearGenerator: boolean;
  nearBarrier: boolean;
  lanternFocused: boolean;
  generatorStarted: boolean;
  lampLit: boolean;
  powerProgress: number;
  hintText: string;
  muted: boolean;
  runId: string | null;
  contextLost: boolean;
}

export interface MoveInput {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (back/down) to +1 (forward/up)
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}
