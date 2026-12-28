import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clueIdForNodeId,
  createInitialGeneratorPuzzleState,
  GeneratorPuzzle,
  MAINTENANCE_LEGEND,
  OLD_CABLE_COLOR_LABEL,
  recomputePuzzlePhase,
  TERMINAL_PORT_DEFS,
} from '../../src/game/generatorPuzzle.ts';

test('generatorPuzzle_startsUndiscoveredAndTracksBrokenAttempt', () => {
  const puzzle = new GeneratorPuzzle();
  assert.equal(puzzle.getPhase(), 'UNDISCOVERED');
  assert.equal(puzzle.canStartGeneratorNow(), false);
  assert.equal(puzzle.canRepairConnection(), false);

  const broken = puzzle.recordBrokenStartAttempt();
  assert.equal(broken.changed, true);
  assert.equal(puzzle.getPhase(), 'DISCOVERED');
  assert.equal(puzzle.getState().triedStartWhileBroken, true);
  assert.ok(broken.feedback.includes('çalışmıyor'));
});

test('generatorPuzzle_requiresTracesAndAllThreeNodesBeforeRepair', () => {
  const puzzle = new GeneratorPuzzle();
  puzzle.markGeneratorDiscovered();
  puzzle.discoverClue('pier_junction');
  assert.equal(puzzle.canRepairConnection(), false);

  // Even 2 clues + traces still blocks repair until the 3rd node (roadside_box) is inspected
  puzzle.discoverClue('house_wall_label');
  assert.equal(puzzle.markTracesRevealed(), true);
  assert.equal(puzzle.getPhase(), 'TRACES_REVEALED');
  assert.equal(puzzle.canRepairConnection(), false);

  const premature = puzzle.attemptConnectPort('B');
  assert.equal(premature.accepted, false);
  assert.equal(premature.isError, true);

  // 3rd node unlocks CLUES_UNDERSTOOD and enables terminal repair
  puzzle.discoverClue('roadside_box');
  assert.equal(puzzle.getPhase(), 'CLUES_UNDERSTOOD');
  assert.equal(puzzle.canRepairConnection(), true);
});

test('generatorPuzzle_twoClueColorToShapeDeductionMatchesCorrectPort', () => {
  const legendEntry = MAINTENANCE_LEGEND.find((entry) =>
    OLD_CABLE_COLOR_LABEL.startsWith(entry.colorName),
  );
  assert.ok(legendEntry, 'Old cable color must match an entry in MAINTENANCE_LEGEND');
  assert.equal(legendEntry.shape, 'circle');

  const correctPorts = TERMINAL_PORT_DEFS.filter((p) => p.isCorrect);
  assert.equal(correctPorts.length, 1);
  assert.equal(correctPorts[0].id, 'B');
  assert.equal(correctPorts[0].shape, legendEntry.shape);
});

test('generatorPuzzle_wrongPortsTriggerFuseErrorWithoutWipingProgress', () => {
  const puzzle = new GeneratorPuzzle();
  puzzle.markGeneratorDiscovered();
  puzzle.markTracesRevealed();
  puzzle.discoverClue('pier_junction');
  puzzle.discoverClue('house_wall_label');
  puzzle.discoverClue('roadside_box');
  assert.equal(puzzle.getPhase(), 'CLUES_UNDERSTOOD');

  const wrongA = puzzle.attemptConnectPort('A');
  assert.equal(wrongA.accepted, false);
  assert.equal(wrongA.repaired, false);
  assert.equal(wrongA.isError, true);
  assert.ok(wrongA.feedback.toLowerCase().includes('sigorta'));
  assert.equal(puzzle.getState().wrongAttempts, 1);
  assert.equal(puzzle.getPhase(), 'CLUES_UNDERSTOOD');
  assert.equal(puzzle.getState().cluesFound.pier_junction, true);
  assert.equal(puzzle.getState().cluesFound.house_wall_label, true);
  assert.equal(puzzle.getState().cluesFound.roadside_box, true);

  const wrongC = puzzle.attemptConnectPort('C');
  assert.equal(wrongC.accepted, false);
  assert.equal(wrongC.isError, true);
  assert.ok(wrongC.feedback.toLowerCase().includes('sigorta'));
  assert.equal(puzzle.getState().wrongAttempts, 2);
  assert.equal(puzzle.getPhase(), 'CLUES_UNDERSTOOD');
});

test('generatorPuzzle_correctPortRepairsAndUnlocksGeneratorStart', () => {
  const puzzle = new GeneratorPuzzle();
  puzzle.markGeneratorDiscovered();
  puzzle.markTracesRevealed();
  puzzle.discoverClue('pier_junction');
  puzzle.discoverClue('house_wall_label');
  puzzle.discoverClue('roadside_box');

  assert.equal(puzzle.startGenerator(), false);

  const ok = puzzle.attemptConnectPort('B');
  assert.equal(ok.accepted, true);
  assert.equal(ok.repaired, true);
  assert.equal(ok.isError, false);
  assert.equal(puzzle.getPhase(), 'CONNECTION_REPAIRED');
  assert.equal(puzzle.canStartGeneratorNow(), true);

  assert.equal(puzzle.startGenerator(), true);
  assert.equal(puzzle.getPhase(), 'GENERATOR_STARTED');
  assert.equal(puzzle.getState().generatorStarted, true);
  assert.equal(puzzle.getState().streetLit, false);
  assert.equal(puzzle.markStreetLit(), true);
  assert.equal(puzzle.getState().streetLit, true);

  assert.equal(puzzle.startGenerator(), false);
});

test('generatorPuzzle_hydratesConsistentlyAndResetsCleanly', () => {
  const base = createInitialGeneratorPuzzleState();
  base.discoveredGenerator = true;
  base.tracesRevealed = true;
  base.cluesFound.pier_junction = true;
  base.cluesFound.house_wall_label = true;
  base.cluesFound.roadside_box = true;
  base.repairedPort = 'B';
  base.generatorStarted = true;
  base.streetLit = true;
  assert.equal(recomputePuzzlePhase(base), 'GENERATOR_STARTED');

  const restored = new GeneratorPuzzle(base);
  assert.equal(restored.getPhase(), 'GENERATOR_STARTED');
  assert.equal(restored.getState().streetLit, true);
  assert.equal(restored.getState().repairedPort, 'B');

  restored.reset();
  assert.equal(restored.getPhase(), 'UNDISCOVERED');
  assert.equal(restored.getState().generatorStarted, false);
  assert.equal(restored.getState().repairedPort, null);
  assert.equal(restored.getState().streetLit, false);
});

test('clueIdForNodeId_mapsAllThreeDistributedRouteNodes', () => {
  assert.equal(clueIdForNodeId('node_1_start'), 'pier_junction');
  assert.equal(clueIdForNodeId('node_2_detour'), 'house_wall_label');
  assert.equal(clueIdForNodeId('node_3_generator'), 'roadside_box');
  assert.equal(clueIdForNodeId('unknown_node'), null);
});
