import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HOUSE_LOAD_SWITCHES,
  HOUSE_LOAD_TARGET,
  HOUSE_SALT_PATCH_COUNT,
  NodePuzzleController,
  ROADSIDE_RELAY_INITIAL,
  ROADSIDE_RELAY_MASKS,
} from '../../src/game/nodePuzzles';

function baseCtx() {
  return {
    nearNodeId: null as null,
    nearNodeSeq: null as null,
    nearNodeLabel: null as null,
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    openNodeId: null as null,
  };
}

test('Pier 2x3 conduit bridge starts energized at input only and solves cleanly via BFS', () => {
  const ctrl = new NodePuzzleController();
  let snap = ctrl.getSnapshot(baseCtx());

  assert.equal(snap.pierBridge.solved, false);
  assert.equal(snap.pierBridge.outputEnergized, false);
  // Tile 0 starts aligned horizontally so input flow is immediately visible
  assert.equal(snap.pierBridge.tiles[0].energized, true);
  assert.equal(snap.pierBridge.tiles[5].energized, false);

  // Rotate idx 1 twice (0->2: W-S), idx 4 twice (2->0: N-E), idx 5 once (0->1: W-E)
  assert.equal(ctrl.rotatePierTile(1).newlySolved, false);
  assert.equal(ctrl.rotatePierTile(1).newlySolved, false);
  // Flow should now reach tile 1 but not output yet
  snap = ctrl.getSnapshot(baseCtx());
  assert.equal(snap.pierBridge.tiles[1].energized, true);
  assert.equal(snap.pierBridge.solved, false);

  assert.equal(ctrl.rotatePierTile(4).newlySolved, false);
  assert.equal(ctrl.rotatePierTile(4).newlySolved, false);
  snap = ctrl.getSnapshot(baseCtx());
  assert.equal(snap.pierBridge.tiles[4].energized, true);
  assert.equal(snap.pierBridge.solved, false);

  const win = ctrl.rotatePierTile(5);
  assert.equal(win.newlySolved, true);
  snap = ctrl.getSnapshot(baseCtx());
  assert.equal(snap.pierBridge.solved, true);
  assert.equal(snap.pierBridge.outputEnergized, true);
  assert.equal(snap.pierBridge.tiles[5].energized, true);
  assert.equal(ctrl.isSolved('node_1_start'), true);
});

test('House wall load puzzle has a unique winning subset and requires clearing all salt patches', () => {
  const winningSubsets: number[][] = [];
  for (let mask = 0; mask < 8; mask += 1) {
    let sum = 0;
    const picked: number[] = [];
    for (let i = 0; i < HOUSE_LOAD_SWITCHES.length; i += 1) {
      if ((mask & (1 << i)) !== 0) {
        sum += HOUSE_LOAD_SWITCHES[i].delta;
        picked.push(i);
      }
    }
    if (sum === HOUSE_LOAD_TARGET) {
      winningSubsets.push(picked);
    }
  }
  assert.deepEqual(winningSubsets, [[1, 2]]);

  const ctrl = new NodePuzzleController();
  // Matching load BEFORE wiping all salt patches does NOT solve the puzzle
  ctrl.toggleHouseLoadSwitch(1); // +5
  ctrl.toggleHouseLoadSwitch(2); // -2 -> total 3
  let snap = ctrl.getSnapshot(baseCtx());
  assert.equal(snap.houseWall.loadMatched, true);
  assert.equal(snap.houseWall.allSaltCleared, false);
  assert.equal(snap.houseWall.solved, false);

  for (let i = 0; i < HOUSE_SALT_PATCH_COUNT - 1; i += 1) {
    assert.equal(ctrl.wipeHouseSaltPatch(i).newlySolved, false);
  }
  const win = ctrl.wipeHouseSaltPatch(HOUSE_SALT_PATCH_COUNT - 1);
  assert.equal(win.newlySolved, true);
  snap = ctrl.getSnapshot(baseCtx());
  assert.equal(snap.houseWall.allSaltCleared, true);
  assert.equal(snap.houseWall.solved, true);
  assert.equal(ctrl.isSolved('node_2_detour'), true);
});

test('Roadside 4-lever linked relay puzzle has a unique solution (levers 1, 2, 3) and resets cleanly', () => {
  const solutions: number[] = [];
  for (let mask = 0; mask < 16; mask += 1) {
    const state = [...ROADSIDE_RELAY_INITIAL];
    for (let i = 0; i < 4; i += 1) {
      if ((mask & (1 << i)) !== 0) {
        for (const t of ROADSIDE_RELAY_MASKS[i]) {
          state[t] = !state[t];
        }
      }
    }
    if (state.every(Boolean)) {
      solutions.push(mask);
    }
  }
  // Mask 0b0111 = indices 0, 1, 2 (labels 1, 2, 3)
  assert.deepEqual(solutions, [0b0111]);

  const ctrl = new NodePuzzleController();
  ctrl.toggleRoadsideRelay(3);
  assert.equal(ctrl.getSnapshot(baseCtx()).roadsideRelay.moveCount, 1);
  assert.equal(ctrl.resetRoadsideRelay(), true);
  assert.equal(ctrl.getSnapshot(baseCtx()).roadsideRelay.moveCount, 0);
  assert.deepEqual(ctrl.getSnapshot(baseCtx()).roadsideRelay.levers, [...ROADSIDE_RELAY_INITIAL]);

  assert.equal(ctrl.toggleRoadsideRelay(0).newlySolved, false);
  assert.equal(ctrl.toggleRoadsideRelay(1).newlySolved, false);
  const win = ctrl.toggleRoadsideRelay(2);
  assert.equal(win.newlySolved, true);
  assert.deepEqual(ctrl.getSnapshot(baseCtx()).roadsideRelay.levers, [true, true, true, true]);
  assert.equal(ctrl.isSolved('node_3_generator'), true);
});

test('NodePuzzleController hydrates saved node IDs and resets cleanly', () => {
  const ctrl = new NodePuzzleController();
  ctrl.hydrateSolvedNodeIds(['node_1_start', 'node_2_detour']);
  assert.equal(ctrl.isSolved('node_1_start'), true);
  assert.equal(ctrl.isSolved('node_2_detour'), true);
  assert.equal(ctrl.isSolved('node_3_generator'), false);

  const snap = ctrl.getSnapshot(baseCtx());
  assert.equal(snap.pierBridge.outputEnergized, true);
  assert.equal(snap.houseWall.allSaltCleared, true);
  assert.equal(snap.houseWall.currentLoad, HOUSE_LOAD_TARGET);

  ctrl.reset();
  assert.equal(ctrl.isSolved('node_1_start'), false);
  assert.equal(ctrl.isSolved('node_2_detour'), false);
  assert.equal(ctrl.getSnapshot(baseCtx()).houseWall.saltClearedCount, 0);
});
