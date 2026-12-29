import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyLanternButtonGesture,
  cycleContextualLayer,
  resolveContextualLayer,
} from '../../src/game/memoryLantern.ts';

test('resolveContextualLayer applies deterministic Type C priority and clears stale overrides', () => {
  // All 4 present -> human wins by default
  const all = resolveContextualLayer({
    lanternOn: true,
    hasPhysical: true,
    hasSpatial: true,
    hasHuman: true,
    hasElectrical: true,
  });
  assert.equal(all.activeLayer, 'human');
  assert.deepEqual(all.availableLayers, ['human', 'electrical', 'physical', 'spatial']);
  assert.equal(all.canCycle, true);
  assert.equal(all.manualOverrideActive, false);

  // Manual override selects physical when multiple are available
  const overridden = resolveContextualLayer(
    {
      lanternOn: true,
      hasPhysical: true,
      hasSpatial: true,
      hasHuman: false,
      hasElectrical: true,
    },
    'physical',
  );
  assert.equal(overridden.activeLayer, 'physical');
  assert.equal(overridden.manualOverrideActive, true);

  // Stale override clears automatically when only 1 layer remains
  const single = resolveContextualLayer(
    {
      lanternOn: true,
      hasPhysical: false,
      hasSpatial: true,
      hasHuman: false,
      hasElectrical: false,
    },
    'physical',
  );
  assert.equal(single.activeLayer, 'spatial');
  assert.equal(single.canCycle, false);
  assert.equal(single.manualOverrideActive, false);

  // Lantern off hides lantern-dependent layers while keeping nearby human accessible
  const lanternOff = resolveContextualLayer(
    {
      lanternOn: false,
      hasPhysical: true,
      hasSpatial: true,
      hasHuman: true,
      hasElectrical: true,
    },
    'electrical',
  );
  assert.deepEqual(lanternOff.availableLayers, ['human']);
  assert.equal(lanternOff.activeLayer, 'human');
  assert.equal(lanternOff.manualOverrideActive, false);
});

test('cycleContextualLayer wraps forward and backward across available layers only', () => {
  const layers = ['electrical', 'physical', 'spatial'] as const;
  assert.equal(cycleContextualLayer(layers, 'electrical', 1), 'physical');
  assert.equal(cycleContextualLayer(layers, 'spatial', 1), 'electrical');
  assert.equal(cycleContextualLayer(layers, 'electrical', -1), 'spatial');
  assert.equal(cycleContextualLayer(['physical'], 'physical', 1), null);
  assert.equal(cycleContextualLayer([], null, 1), null);
});

test('classifyLanternButtonGesture distinguishes clean tap and vertical swipes from false triggers', () => {
  // Clean taps toggle lantern
  assert.equal(classifyLanternButtonGesture({ dx: 0, dy: 0, durationMs: 120 }), 'toggle_lantern');
  assert.equal(classifyLanternButtonGesture({ dx: 8, dy: -6, durationMs: 240 }), 'toggle_lantern');

  // Deliberate vertical swipes cycle contextual layers (never toggle lantern)
  assert.equal(classifyLanternButtonGesture({ dx: 6, dy: -56, durationMs: 180 }), 'cycle_next');
  assert.equal(classifyLanternButtonGesture({ dx: -4, dy: 64, durationMs: 220 }), 'cycle_prev');

  // False-trigger rejection suite
  // 1) Horizontal accidental brush
  assert.equal(classifyLanternButtonGesture({ dx: 70, dy: 10, durationMs: 180 }), 'none');
  // 2) Diagonal jitter (not clearly vertical)
  assert.equal(classifyLanternButtonGesture({ dx: 40, dy: -46, durationMs: 200 }), 'none');
  // 3) Borderline ambiguous slip (34..37px)
  assert.equal(classifyLanternButtonGesture({ dx: 0, dy: -36, durationMs: 160 }), 'none');
  // 4) Ultra-fast glitch swipe (<70ms)
  assert.equal(classifyLanternButtonGesture({ dx: 0, dy: -60, durationMs: 30 }), 'none');
  // 5) Slow drag past swipe window (>650ms)
  assert.equal(classifyLanternButtonGesture({ dx: 0, dy: -60, durationMs: 850 }), 'none');
  // 6) Long stationary hold past tap window (>350ms)
  assert.equal(classifyLanternButtonGesture({ dx: 2, dy: 2, durationMs: 500 }), 'none');
  // 7) Cancelled pointer or malformed coordinates
  assert.equal(classifyLanternButtonGesture({ dx: 0, dy: -60, durationMs: 180, canceled: true }), 'none');
  assert.equal(classifyLanternButtonGesture({ dx: Number.NaN, dy: -50, durationMs: 180 }), 'none');
});
