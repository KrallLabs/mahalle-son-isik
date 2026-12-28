export type RouteNodeId = 'node_1_start' | 'node_2_detour' | 'node_3_generator';

/**
 * Direction encoding for Pier 2x3 conduit grid:
 * 0 = North, 1 = East, 2 = South, 3 = West
 */
export type PipeDirection = 0 | 1 | 2 | 3;

export type PierTileKind = 'straight' | 'elbow';

export interface PierTileState {
  kind: PierTileKind;
  /** Quarter turns clockwise (0..3) */
  rotation: number;
  energized: boolean;
}

export interface PierBridgeSnapshot {
  rows: 2;
  cols: 3;
  tiles: PierTileState[];
  solved: boolean;
  outputEnergized: boolean;
  moveCount: number;
}

export interface HouseLoadSwitchDef {
  id: string;
  label: string;
  delta: number;
}

export const HOUSE_LOAD_TARGET = 3;
export const HOUSE_SALT_PATCH_COUNT = 6;

export const HOUSE_LOAD_SWITCHES: readonly HouseLoadSwitchDef[] = [
  { id: 'shore', label: 'Kıyı', delta: 2 },
  { id: 'yard', label: 'Avlu', delta: 5 },
  { id: 'pier', label: 'İskele', delta: -2 },
] as const;

export interface HouseWallSnapshot {
  saltCleared: boolean[];
  saltClearedCount: number;
  saltTotal: number;
  allSaltCleared: boolean;
  switches: [boolean, boolean, boolean];
  currentLoad: number;
  targetLoad: number;
  loadMatched: boolean;
  solved: boolean;
}

export const ROADSIDE_RELAY_MASKS: readonly (readonly number[])[] = [
  [0, 1],
  [0, 1, 2],
  [1, 2, 3],
  [2, 3],
] as const;

export const ROADSIDE_RELAY_INITIAL: readonly [boolean, boolean, boolean, boolean] = [
  true,
  false,
  true,
  false,
] as const;

export interface RoadsideRelaySnapshot {
  levers: [boolean, boolean, boolean, boolean];
  litCount: number;
  moveCount: number;
  solved: boolean;
}

export interface NodePuzzleSnapshotData {
  nearNodeId: RouteNodeId | null;
  nearNodeSeq: number | null;
  nearNodeLabel: string | null;
  nearNodeAlreadySolved: boolean;
  nearNodeLockedByOrder: boolean;
  openNodeId: RouteNodeId | null;
  pierBridge: PierBridgeSnapshot;
  houseWall: HouseWallSnapshot;
  roadsideRelay: RoadsideRelaySnapshot;
}

const PIER_TILE_KINDS: readonly PierTileKind[] = [
  'straight',
  'elbow',
  'elbow',
  'straight',
  'elbow',
  'straight',
] as const;

/**
 * Starting rotations for the 2x3 pier conduit puzzle:
 * - Tile 0 starts aligned horizontally so the amber input flow is immediately visible.
 * - Solved path: (0,0)[W-E] -> (0,1)[W-S] -> (1,1)[N-E] -> (1,2)[W-E] (output East).
 * - Solution from start: rotate idx 1 twice (0->2), idx 4 twice (2->0), idx 5 once (0->1).
 */
const PIER_INITIAL_ROTATIONS: readonly number[] = [1, 0, 1, 1, 2, 0] as const;
const PIER_SOLVED_ROTATIONS: readonly number[] = [1, 2, 1, 1, 0, 1] as const;

export function getPierTilePorts(kind: PierTileKind, rotation: number): PipeDirection[] {
  const r = ((rotation % 4) + 4) % 4;
  const base: readonly PipeDirection[] = kind === 'straight' ? [0, 2] : [0, 1];
  return base.map((d) => ((d + r) % 4) as PipeDirection);
}

const DIR_OFFSET: Record<PipeDirection, { dr: number; dc: number; opp: PipeDirection }> = {
  0: { dr: -1, dc: 0, opp: 2 },
  1: { dr: 0, dc: 1, opp: 3 },
  2: { dr: 1, dc: 0, opp: 0 },
  3: { dr: 0, dc: -1, opp: 1 },
};

function evaluatePierFlow(rotations: readonly number[]): {
  energized: boolean[];
  outputEnergized: boolean;
} {
  const rows = 2;
  const cols = 3;
  const energized = new Array<boolean>(rows * cols).fill(false);
  const ports = PIER_TILE_KINDS.map((kind, i) => getPierTilePorts(kind, rotations[i]));

  // Input feeds into top-left cell (0,0) from the West (direction 3)
  if (!ports[0].includes(3)) {
    return { energized, outputEnergized: false };
  }

  const queue: number[] = [0];
  energized[0] = true;
  let outputEnergized = false;

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / cols);
    const c = idx % cols;

    for (const dir of ports[idx]) {
      // Output leaves bottom-right cell (1,2) heading East (direction 1)
      if (idx === 5 && dir === 1) {
        outputEnergized = true;
        continue;
      }
      const { dr, dc, opp } = DIR_OFFSET[dir];
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nIdx = nr * cols + nc;
      if (energized[nIdx]) continue;
      if (ports[nIdx].includes(opp)) {
        energized[nIdx] = true;
        queue.push(nIdx);
      }
    }
  }

  return { energized, outputEnergized };
}

export function isRouteNodeId(id: string): id is RouteNodeId {
  return id === 'node_1_start' || id === 'node_2_detour' || id === 'node_3_generator';
}

export function createInitialNodePuzzleSnapshot(): NodePuzzleSnapshotData {
  const flow = evaluatePierFlow(PIER_INITIAL_ROTATIONS);
  return {
    nearNodeId: null,
    nearNodeSeq: null,
    nearNodeLabel: null,
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    openNodeId: null,
    pierBridge: {
      rows: 2,
      cols: 3,
      tiles: PIER_TILE_KINDS.map((kind, i) => ({
        kind,
        rotation: PIER_INITIAL_ROTATIONS[i],
        energized: flow.energized[i],
      })),
      solved: false,
      outputEnergized: flow.outputEnergized,
      moveCount: 0,
    },
    houseWall: {
      saltCleared: new Array<boolean>(HOUSE_SALT_PATCH_COUNT).fill(false),
      saltClearedCount: 0,
      saltTotal: HOUSE_SALT_PATCH_COUNT,
      allSaltCleared: false,
      switches: [false, false, false],
      currentLoad: 0,
      targetLoad: HOUSE_LOAD_TARGET,
      loadMatched: false,
      solved: false,
    },
    roadsideRelay: {
      levers: [...ROADSIDE_RELAY_INITIAL] as [boolean, boolean, boolean, boolean],
      litCount: ROADSIDE_RELAY_INITIAL.filter(Boolean).length,
      moveCount: 0,
      solved: false,
    },
  };
}

export class NodePuzzleController {
  private pierRotations: number[] = [...PIER_INITIAL_ROTATIONS];
  private pierMoveCount = 0;
  private pierSolved = false;

  private houseSaltCleared: boolean[] = new Array<boolean>(HOUSE_SALT_PATCH_COUNT).fill(false);
  private houseSwitches: [boolean, boolean, boolean] = [false, false, false];
  private houseSolved = false;

  private relayLevers: [boolean, boolean, boolean, boolean] = [
    ...ROADSIDE_RELAY_INITIAL,
  ] as [boolean, boolean, boolean, boolean];
  private relayMoveCount = 0;
  private relaySolved = false;

  public reset(): void {
    this.pierRotations = [...PIER_INITIAL_ROTATIONS];
    this.pierMoveCount = 0;
    this.pierSolved = false;

    this.houseSaltCleared = new Array<boolean>(HOUSE_SALT_PATCH_COUNT).fill(false);
    this.houseSwitches = [false, false, false];
    this.houseSolved = false;

    this.relayLevers = [...ROADSIDE_RELAY_INITIAL] as [boolean, boolean, boolean, boolean];
    this.relayMoveCount = 0;
    this.relaySolved = false;
  }

  public hydrateSolvedNodeIds(nodeIds: Iterable<string>): void {
    for (const id of nodeIds) {
      if (id === 'node_1_start') {
        this.pierRotations = [...PIER_SOLVED_ROTATIONS];
        this.pierSolved = true;
      } else if (id === 'node_2_detour') {
        this.houseSaltCleared = new Array<boolean>(HOUSE_SALT_PATCH_COUNT).fill(true);
        this.houseSwitches = [false, true, true];
        this.houseSolved = true;
      } else if (id === 'node_3_generator') {
        this.relayLevers = [true, true, true, true];
        this.relaySolved = true;
      }
    }
  }

  public isSolved(nodeId: RouteNodeId): boolean {
    if (nodeId === 'node_1_start') return this.pierSolved;
    if (nodeId === 'node_2_detour') return this.houseSolved;
    return this.relaySolved;
  }

  public rotatePierTile(index: number): { changed: boolean; newlySolved: boolean } {
    if (this.pierSolved) return { changed: false, newlySolved: false };
    if (!Number.isInteger(index) || index < 0 || index >= this.pierRotations.length) {
      return { changed: false, newlySolved: false };
    }
    this.pierRotations[index] = (this.pierRotations[index] + 1) % 4;
    this.pierMoveCount += 1;

    const flow = evaluatePierFlow(this.pierRotations);
    if (flow.outputEnergized) {
      this.pierSolved = true;
      return { changed: true, newlySolved: true };
    }
    return { changed: true, newlySolved: false };
  }

  public wipeHouseSaltPatch(index: number): { changed: boolean; newlySolved: boolean } {
    if (this.houseSolved) return { changed: false, newlySolved: false };
    if (!Number.isInteger(index) || index < 0 || index >= this.houseSaltCleared.length) {
      return { changed: false, newlySolved: false };
    }
    if (this.houseSaltCleared[index]) {
      return { changed: false, newlySolved: false };
    }
    this.houseSaltCleared[index] = true;
    const newlySolved = this.checkHouseSolved();
    return { changed: true, newlySolved };
  }

  public toggleHouseLoadSwitch(index: number): { changed: boolean; newlySolved: boolean } {
    if (this.houseSolved) return { changed: false, newlySolved: false };
    if (!Number.isInteger(index) || index < 0 || index >= 3) {
      return { changed: false, newlySolved: false };
    }
    this.houseSwitches[index] = !this.houseSwitches[index];
    const newlySolved = this.checkHouseSolved();
    return { changed: true, newlySolved };
  }

  private getHouseCurrentLoad(): number {
    let total = 0;
    for (let i = 0; i < HOUSE_LOAD_SWITCHES.length; i += 1) {
      if (this.houseSwitches[i]) {
        total += HOUSE_LOAD_SWITCHES[i].delta;
      }
    }
    return total;
  }

  private checkHouseSolved(): boolean {
    const allSaltCleared = this.houseSaltCleared.every(Boolean);
    const loadMatched = this.getHouseCurrentLoad() === HOUSE_LOAD_TARGET;
    if (allSaltCleared && loadMatched) {
      this.houseSolved = true;
      return true;
    }
    return false;
  }

  public toggleRoadsideRelay(index: number): { changed: boolean; newlySolved: boolean } {
    if (this.relaySolved) return { changed: false, newlySolved: false };
    if (!Number.isInteger(index) || index < 0 || index >= ROADSIDE_RELAY_MASKS.length) {
      return { changed: false, newlySolved: false };
    }
    for (const target of ROADSIDE_RELAY_MASKS[index]) {
      this.relayLevers[target] = !this.relayLevers[target];
    }
    this.relayMoveCount += 1;

    if (this.relayLevers.every(Boolean)) {
      this.relaySolved = true;
      return { changed: true, newlySolved: true };
    }
    return { changed: true, newlySolved: false };
  }

  public resetRoadsideRelay(): boolean {
    if (this.relaySolved) return false;
    this.relayLevers = [...ROADSIDE_RELAY_INITIAL] as [boolean, boolean, boolean, boolean];
    this.relayMoveCount = 0;
    return true;
  }

  public getSnapshot(ctx: {
    nearNodeId: RouteNodeId | null;
    nearNodeSeq: number | null;
    nearNodeLabel: string | null;
    nearNodeAlreadySolved: boolean;
    nearNodeLockedByOrder: boolean;
    openNodeId: RouteNodeId | null;
  }): NodePuzzleSnapshotData {
    const flow = evaluatePierFlow(this.pierRotations);
    const saltClearedCount = this.houseSaltCleared.filter(Boolean).length;
    const allSaltCleared = saltClearedCount === HOUSE_SALT_PATCH_COUNT;
    const currentLoad = this.getHouseCurrentLoad();
    const loadMatched = currentLoad === HOUSE_LOAD_TARGET;
    const litCount = this.relayLevers.filter(Boolean).length;

    return {
      nearNodeId: ctx.nearNodeId,
      nearNodeSeq: ctx.nearNodeSeq,
      nearNodeLabel: ctx.nearNodeLabel,
      nearNodeAlreadySolved: ctx.nearNodeAlreadySolved,
      nearNodeLockedByOrder: ctx.nearNodeLockedByOrder,
      openNodeId: ctx.openNodeId,
      pierBridge: {
        rows: 2,
        cols: 3,
        tiles: PIER_TILE_KINDS.map((kind, i) => ({
          kind,
          rotation: this.pierRotations[i],
          energized: flow.energized[i],
        })),
        solved: this.pierSolved,
        outputEnergized: flow.outputEnergized,
        moveCount: this.pierMoveCount,
      },
      houseWall: {
        saltCleared: [...this.houseSaltCleared],
        saltClearedCount,
        saltTotal: HOUSE_SALT_PATCH_COUNT,
        allSaltCleared,
        switches: [...this.houseSwitches] as [boolean, boolean, boolean],
        currentLoad,
        targetLoad: HOUSE_LOAD_TARGET,
        loadMatched,
        solved: this.houseSolved,
      },
      roadsideRelay: {
        levers: [...this.relayLevers] as [boolean, boolean, boolean, boolean],
        litCount,
        moveCount: this.relayMoveCount,
        solved: this.relaySolved,
      },
    };
  }
}
