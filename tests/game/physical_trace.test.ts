import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateTraceVisibility,
  PHYSICAL_TRACE_DEFS,
} from '../../src/game/physicalMemoryTrace';
import {
  clearPuzzleRecord,
  LEGACY_PUZZLE_STORAGE_KEY_V1,
  loadPuzzleRecord,
  loadPuzzleRecordWithMeta,
  PUZZLE_STORAGE_KEY,
  PUZZLE_V1_MIGRATION_FLAG_KEY,
  savePuzzleRecord,
} from '../../src/game/puzzleStorage';
import {
  FIELD_NOTEBOOK_ENTRY_DEFS,
  FieldNotebook,
  selectInspectableTrace,
  TRACE_INSPECT_RADIUS,
} from '../../src/game/fieldNotebook';
import { createInitialGeneratorPuzzleState } from '../../src/game/generatorPuzzle';

test('PHYSICAL_TRACE_DEFS has unique IDs, physical_trace layer, and distinct zone decals', () => {
  assert.ok(PHYSICAL_TRACE_DEFS.length >= 10);
  const ids = new Set(PHYSICAL_TRACE_DEFS.map((d) => d.id));
  assert.equal(ids.size, PHYSICAL_TRACE_DEFS.length, 'Trace IDs must be unique');
  assert.ok(PHYSICAL_TRACE_DEFS.every((d) => d.layer === 'physical_trace'));

  const pierMark = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_pier_mark');
  const houseMark = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_house_wall');
  const relayMark = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_roadside_box');
  assert.equal(pierMark?.decalKey, 'pierCorrosionDecal');
  assert.equal(houseMark?.decalKey, 'houseLegendDecal');
  assert.equal(relayMark?.decalKey, 'relayTraceDecal');
  assert.equal(pierMark?.countsAsCableColorClue, true);
  assert.equal(houseMark?.countsAsCableColorClue, false);
  assert.equal(relayMark?.countsAsCableColorClue, false);
});

test('traces stay completely hidden when lantern is off or player is far away', () => {
  const pierMark = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_pier_mark')!;

  const offNear = evaluateTraceVisibility({
    def: pierMark,
    distanceToLantern: 1.0,
    revealRadius: 5.8,
    lanternActive: 0,
    unlockedStage: 0,
    repaired: false,
    discovered: true,
  });
  assert.equal(offNear.shouldRender, false);
  assert.equal(offNear.illuminatedByLantern, false);
  assert.equal(offNear.shouldMarkDiscovered, false);
  assert.equal(offNear.boostValue, 0);

  const onFar = evaluateTraceVisibility({
    def: pierMark,
    distanceToLantern: 12.0,
    revealRadius: 5.8,
    lanternActive: 1,
    unlockedStage: 0,
    repaired: false,
    discovered: false,
  });
  assert.equal(onFar.shouldRender, false);
  assert.equal(onFar.illuminatedByLantern, false);
  assert.equal(onFar.shouldMarkDiscovered, false);
});

test('turning lantern on near a trace illuminates it and marks discovery only once', () => {
  const pierMark = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_pier_mark')!;

  const firstView = evaluateTraceVisibility({
    def: pierMark,
    distanceToLantern: 2.0,
    revealRadius: 5.8,
    lanternActive: 1,
    unlockedStage: 0,
    repaired: false,
    discovered: false,
  });
  assert.equal(firstView.shouldRender, true);
  assert.equal(firstView.illuminatedByLantern, true);
  assert.equal(firstView.shouldMarkDiscovered, true);
  assert.equal(firstView.discoveredAccent, 1.0);

  const repeatView = evaluateTraceVisibility({
    def: pierMark,
    distanceToLantern: 2.0,
    revealRadius: 5.8,
    lanternActive: 1,
    unlockedStage: 0,
    repaired: false,
    discovered: true,
  });
  assert.equal(repeatView.shouldRender, true);
  assert.equal(repeatView.shouldMarkDiscovered, false);
  assert.ok(repeatView.discoveredAccent > 1.0);
});

test('stage-gated route arrows unlock strictly after their preceding connection node', () => {
  const arrow1 = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_arrow_1')!;
  const arrow4 = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_arrow_4')!;
  const arrow5 = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_arrow_5')!;

  // Stage 0: none of the stage-gated arrows appear even directly under the lantern
  for (const arrow of [arrow1, arrow4, arrow5]) {
    const res = evaluateTraceVisibility({
      def: arrow,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 1,
      unlockedStage: 0,
      repaired: false,
      discovered: false,
    });
    assert.equal(res.shouldRender, false);
    assert.equal(res.shouldMarkDiscovered, false);
  }

  // Stage 1 (Pier solved): arrow1 visible, arrow4 and arrow5 still locked
  assert.equal(
    evaluateTraceVisibility({
      def: arrow1,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 1,
      unlockedStage: 1,
      repaired: false,
      discovered: false,
    }).shouldRender,
    true,
  );
  assert.equal(
    evaluateTraceVisibility({
      def: arrow4,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 1,
      unlockedStage: 1,
      repaired: false,
      discovered: false,
    }).shouldRender,
    false,
  );

  // Stage 2 (House solved): arrow4 visible, arrow5 still locked
  assert.equal(
    evaluateTraceVisibility({
      def: arrow4,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 1,
      unlockedStage: 2,
      repaired: false,
      discovered: false,
    }).shouldRender,
    true,
  );
  assert.equal(
    evaluateTraceVisibility({
      def: arrow5,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 1,
      unlockedStage: 2,
      repaired: false,
      discovered: false,
    }).shouldRender,
    false,
  );

  // Stage 3 (Roadside solved): arrow5 visible leading to generator
  assert.equal(
    evaluateTraceVisibility({
      def: arrow5,
      distanceToLantern: 1.0,
      revealRadius: 5.8,
      lanternActive: 1,
      unlockedStage: 3,
      repaired: false,
      discovered: false,
    }).shouldRender,
    true,
  );
});

test('repaired generator-to-lamp trench receives subtle boost even if lantern turns off', () => {
  const trench = PHYSICAL_TRACE_DEFS.find((d) => d.id === 'trace_lamp_trench')!;
  const before = evaluateTraceVisibility({
    def: trench,
    distanceToLantern: 1.0,
    revealRadius: 5.8,
    lanternActive: 0,
    unlockedStage: 3,
    repaired: false,
    discovered: false,
  });
  assert.equal(before.shouldRender, false);
  assert.equal(before.boostValue, 0);

  const after = evaluateTraceVisibility({
    def: trench,
    distanceToLantern: 10.0,
    revealRadius: 5.8,
    lanternActive: 0,
    unlockedStage: 3,
    repaired: true,
    discovered: false,
  });
  assert.equal(after.shouldRender, true);
  assert.equal(after.boostValue, 1);
  assert.equal(after.illuminatedByLantern, false);
});

test('puzzleStorage loads legacy v2 saves without discoveredTraceIds and persists new ones cleanly', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };

  try {
    // Simulate older v2 save created before discoveredTraceIds existed
    const legacy = {
      version: 2,
      savedAtMs: 123456,
      puzzle: createInitialGeneratorPuzzleState(),
      discoveredNodeIds: ['node_1_start'],
      streetLit: false,
    };
    store.set(PUZZLE_STORAGE_KEY, JSON.stringify(legacy));

    const loadedLegacy = loadPuzzleRecord();
    assert.ok(loadedLegacy);
    assert.deepEqual(loadedLegacy.discoveredNodeIds, ['node_1_start']);
    assert.deepEqual(loadedLegacy.discoveredTraceIds, []);

    // Now save with discoveredTraceIds populated
    assert.equal(
      savePuzzleRecord({
        ...loadedLegacy,
        discoveredTraceIds: ['trace_pier_mark', 'trace_arrow_1'],
      }),
      true,
    );
    const loadedNew = loadPuzzleRecord();
    assert.ok(loadedNew);
    assert.deepEqual(loadedNew.discoveredTraceIds, ['trace_pier_mark', 'trace_arrow_1']);

    clearPuzzleRecord();
    assert.equal(loadPuzzleRecord(), null);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('puzzleStorage migrates legacy v1 save non-destructively without deleting v1 or resurrecting after restart', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };

  try {
    const v1Puzzle = createInitialGeneratorPuzzleState();
    v1Puzzle.discoveredGenerator = true;
    v1Puzzle.tracesRevealed = true;
    v1Puzzle.cluesFound.pier_junction = true;
    v1Puzzle.cluesFound.house_wall_label = true;

    const legacyV1Payload = JSON.stringify({
      version: 1,
      savedAtMs: 9999,
      puzzle: v1Puzzle,
      discoveredNodeIds: ['node_1_start', 'node_2_detour'],
      streetLit: false,
    });
    store.set(LEGACY_PUZZLE_STORAGE_KEY_V1, legacyV1Payload);

    const firstLoad = loadPuzzleRecordWithMeta();
    assert.equal(firstLoad.source, 'migrated_v1');
    assert.equal(firstLoad.hasLegacyV1Backup, true);
    assert.equal(firstLoad.legacyV1Corrupt, false);
    assert.ok(firstLoad.record);
    assert.equal(firstLoad.record.version, 2);
    assert.equal(firstLoad.record.migratedFromVersion, 1);
    assert.deepEqual(firstLoad.record.discoveredNodeIds, ['node_1_start', 'node_2_detour']);
    assert.deepEqual(firstLoad.record.discoveredTraceIds, []);
    assert.equal(firstLoad.record.puzzle.cluesFound.pier_junction, true);
    assert.equal(firstLoad.record.puzzle.tracesRevealed, true);

    // Original v1 backup must NEVER be silently deleted
    assert.equal(store.get(LEGACY_PUZZLE_STORAGE_KEY_V1), legacyV1Payload);
    assert.equal(store.get(PUZZLE_V1_MIGRATION_FLAG_KEY), '1');

    // Explicit restart clears active v2 record, preserves v1 backup, and does NOT resurrect v1 on next load
    clearPuzzleRecord();
    assert.equal(store.get(LEGACY_PUZZLE_STORAGE_KEY_V1), legacyV1Payload);
    const afterRestart = loadPuzzleRecordWithMeta();
    assert.equal(afterRestart.source, 'none');
    assert.equal(afterRestart.record, null);
    assert.equal(afterRestart.hasLegacyV1Backup, true);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('puzzleStorage keeps corrupt v1 backup intact and supports explicit preserveDiscoveredTraces option', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };

  try {
    // 1) Corrupt v1 JSON is preserved intact rather than deleted
    store.set(LEGACY_PUZZLE_STORAGE_KEY_V1, '{broken-json');
    const corruptLoad = loadPuzzleRecordWithMeta();
    assert.equal(corruptLoad.record, null);
    assert.equal(corruptLoad.hasLegacyV1Backup, true);
    assert.equal(corruptLoad.legacyV1Corrupt, true);
    assert.equal(store.get(LEGACY_PUZZLE_STORAGE_KEY_V1), '{broken-json');

    // 2) Explicit preserveDiscoveredTraces retains trace archive while resetting active puzzle state
    const active = createInitialGeneratorPuzzleState();
    active.repairedPort = 'B';
    active.generatorStarted = true;
    savePuzzleRecord({
      version: 2,
      savedAtMs: 555,
      puzzle: active,
      discoveredNodeIds: ['node_1_start', 'node_2_detour', 'node_3_generator'],
      discoveredTraceIds: ['trace_pier_mark', 'trace_house_wall'],
      streetLit: true,
    });

    clearPuzzleRecord({ preserveDiscoveredTraces: true });
    const preserved = loadPuzzleRecord();
    assert.ok(preserved);
    assert.deepEqual(preserved.discoveredNodeIds, []);
    assert.equal(preserved.puzzle.generatorStarted, false);
    assert.equal(preserved.streetLit, false);
    assert.deepEqual(preserved.discoveredTraceIds, ['trace_pier_mark', 'trace_house_wall']);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('FIELD_NOTEBOOK_ENTRY_DEFS covers every physical trace with unique non-empty neutral entries', () => {
  const traceIds = new Set(PHYSICAL_TRACE_DEFS.map((d) => d.id));
  const noteIds = new Set(FIELD_NOTEBOOK_ENTRY_DEFS.map((e) => e.traceId));

  assert.equal(noteIds.size, FIELD_NOTEBOOK_ENTRY_DEFS.length, 'Notebook entry IDs must be unique');
  assert.equal(noteIds.size, traceIds.size, 'Notebook must cover every physical trace 1:1');
  for (const id of traceIds) {
    assert.ok(noteIds.has(id), `Missing notebook entry for physical trace ${id}`);
  }
  for (const entry of FIELD_NOTEBOOK_ENTRY_DEFS) {
    assert.ok(entry.title.trim().length > 0);
    assert.ok(entry.observation.trim().length > 12);
  }
});

test('selectInspectableTrace requires active lantern within inspect radius and favors nearby unlogged traces', () => {
  const logged = new Set<string>(['trace_pier_mark']);

  // Lantern off/dim -> null even when standing right on trace
  assert.equal(
    selectInspectableTrace(
      [{ traceId: 'trace_arrow_1', distance: 0.4, illuminatedByLantern: true, lanternActive: 0.2 }],
      logged,
    ),
    null,
  );

  // Not illuminated -> null
  assert.equal(
    selectInspectableTrace(
      [{ traceId: 'trace_arrow_1', distance: 0.4, illuminatedByLantern: false, lanternActive: 1 }],
      logged,
    ),
    null,
  );

  // Outside inspect radius -> null
  assert.equal(
    selectInspectableTrace(
      [
        {
          traceId: 'trace_arrow_1',
          distance: TRACE_INSPECT_RADIUS + 0.15,
          illuminatedByLantern: true,
          lanternActive: 1,
        },
      ],
      logged,
    ),
    null,
  );

  // Unlogged trace within 0.6m of a closer logged trace is preferred
  const preferred = selectInspectableTrace(
    [
      { traceId: 'trace_pier_mark', distance: 1.0, illuminatedByLantern: true, lanternActive: 1 },
      { traceId: 'trace_arrow_1', distance: 1.45, illuminatedByLantern: true, lanternActive: 1 },
    ],
    logged,
  );
  assert.equal(preferred?.traceId, 'trace_arrow_1');
  assert.equal(preferred?.alreadyLogged, false);

  // Much closer logged trace (>0.6m closer) still surfaces accurately as alreadyLogged
  const loggedTarget = selectInspectableTrace(
    [
      { traceId: 'trace_pier_mark', distance: 0.5, illuminatedByLantern: true, lanternActive: 1 },
      { traceId: 'trace_arrow_1', distance: 1.8, illuminatedByLantern: true, lanternActive: 1 },
    ],
    logged,
  );
  assert.equal(loggedTarget?.traceId, 'trace_pier_mark');
  assert.equal(loggedTarget?.alreadyLogged, true);
});

test('FieldNotebook logs once per trace, hydrates safely, and persists inspectedTraceIds backward-compatibly', () => {
  const notebook = new FieldNotebook();
  const first = notebook.recordInspection('trace_pier_mark');
  assert.equal(first.added, true);
  assert.equal(first.entry?.traceId, 'trace_pier_mark');

  const duplicate = notebook.recordInspection('trace_pier_mark');
  assert.equal(duplicate.added, false);
  assert.equal(notebook.getLoggedIds().length, 1);

  const unknown = notebook.recordInspection('nonexistent_trace');
  assert.equal(unknown.added, false);
  assert.equal(unknown.entry, null);

  notebook.hydrateLoggedIds(['trace_house_wall', 'unknown_id', 'trace_house_wall', 'trace_pier_mark']);
  assert.deepEqual(notebook.getLoggedIds(), ['trace_house_wall', 'trace_pier_mark']);

  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };

  try {
    // Older v2 save without inspectedTraceIds loads as []
    store.set(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({
        version: 2,
        savedAtMs: 100,
        puzzle: createInitialGeneratorPuzzleState(),
        discoveredNodeIds: [],
        discoveredTraceIds: ['trace_pier_mark'],
        streetLit: false,
      }),
    );
    const oldSave = loadPuzzleRecord();
    assert.ok(oldSave);
    assert.deepEqual(oldSave.inspectedTraceIds, []);

    savePuzzleRecord({
      ...oldSave,
      inspectedTraceIds: notebook.getLoggedIds(),
    });
    const reloaded = loadPuzzleRecord();
    assert.deepEqual(reloaded?.inspectedTraceIds, ['trace_house_wall', 'trace_pier_mark']);

    clearPuzzleRecord({ preserveDiscoveredTraces: true });
    const afterPreserve = loadPuzzleRecord();
    assert.deepEqual(afterPreserve?.discoveredTraceIds, ['trace_pier_mark']);
    assert.deepEqual(afterPreserve?.inspectedTraceIds, ['trace_house_wall', 'trace_pier_mark']);

    notebook.reset();
    assert.deepEqual(notebook.getLoggedIds(), []);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});
