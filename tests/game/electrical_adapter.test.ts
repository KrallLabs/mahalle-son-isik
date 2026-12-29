import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateElectricalLanternReading,
} from '../../src/game/electricalMemoryAdapter.ts';

test('evaluateElectricalLanternReading stays inactive when lantern is off or away from hardware', () => {
  const off = evaluateElectricalLanternReading({
    lanternOn: false,
    nearNodeId: 'node_1_start',
    nearNodeLabel: 'İskele Bağlantısı',
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    nearGenerator: false,
    generatorStarted: false,
    portRepaired: false,
  });
  assert.equal(off.active, false);
  assert.equal(off.statusCode, 'off');
  assert.equal(off.autoSolvesPuzzle, false);
  assert.equal(off.revealsTerminalSolution, false);

  const idle = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: null,
    nearNodeLabel: null,
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    nearGenerator: false,
    generatorStarted: false,
    portRepaired: false,
  });
  assert.equal(idle.active, false);
  assert.equal(idle.statusCode, 'idle');
});

test('evaluateElectricalLanternReading reports factual node states without revealing solutions', () => {
  const damaged = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: 'node_1_start',
    nearNodeLabel: 'İskele Bağlantısı',
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    nearGenerator: false,
    generatorStarted: false,
    portRepaired: false,
  });
  assert.equal(damaged.active, true);
  assert.equal(damaged.layer, 'electrical_mechanical');
  assert.equal(damaged.statusCode, 'node_damaged');
  assert.equal(damaged.autoSolvesPuzzle, false);
  assert.equal(damaged.revealsTerminalSolution, false);

  const locked = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: 'node_2_detour',
    nearNodeLabel: 'Ev Duvarı Bağlantısı',
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: true,
    nearGenerator: false,
    generatorStarted: false,
    portRepaired: false,
  });
  assert.equal(locked.statusCode, 'node_locked');

  const live = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: 'node_1_start',
    nearNodeLabel: 'İskele Bağlantısı',
    nearNodeAlreadySolved: true,
    nearNodeLockedByOrder: false,
    nearGenerator: false,
    generatorStarted: false,
    portRepaired: false,
  });
  assert.equal(live.statusCode, 'node_energized');
});

test('evaluateElectricalLanternReading reports generator states strictly without spoiling terminal port B', () => {
  const disc = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: null,
    nearNodeLabel: null,
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    nearGenerator: true,
    generatorStarted: false,
    portRepaired: false,
  });
  assert.equal(disc.statusCode, 'generator_disconnected');
  assert.equal(disc.autoSolvesPuzzle, false);
  assert.equal(disc.revealsTerminalSolution, false);
  assert.equal(/daire|port b|b portu/i.test(disc.detail ?? ''), false);

  const ready = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: null,
    nearNodeLabel: null,
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    nearGenerator: true,
    generatorStarted: false,
    portRepaired: true,
  });
  assert.equal(ready.statusCode, 'generator_ready');

  const running = evaluateElectricalLanternReading({
    lanternOn: true,
    nearNodeId: null,
    nearNodeLabel: null,
    nearNodeAlreadySolved: false,
    nearNodeLockedByOrder: false,
    nearGenerator: true,
    generatorStarted: true,
    portRepaired: true,
  });
  assert.equal(running.statusCode, 'generator_running');
});
