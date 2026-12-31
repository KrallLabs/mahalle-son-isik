import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELD_NOTEBOOK_ENTRY_DEFS } from '../../src/game/fieldNotebook';
import { createInitialGeneratorPuzzleState } from '../../src/game/generatorPuzzle';
import {
  evaluateAwakeningEyelids,
  MELAHAT_FIGURE_WORLD_POS,
  MELAHAT_HOUSE_ID,
  MELAHAT_PORCH_LIGHT_POS,
  OPENING_AWAKENING_DURATION_SEC,
  OPENING_LANTERN_PICKUP_RADIUS,
  OPENING_LANTERN_POS,
  OPENING_MEMORY_GAP_DURATION_SEC,
  OPENING_PHYSICAL_BEAT_SEC,
  OPENING_REQUIRED_TRACE_COUNT,
  OPENING_STORM_DURATION_SEC,
  OPENING_TRACE_IDS,
  OPENING_WAKE_POS,
  OpeningChapterController,
} from '../../src/game/openingChapter';
import { PHYSICAL_TRACE_DEFS } from '../../src/game/physicalMemoryTrace';
import {
  loadPuzzleRecord,
  PUZZLE_STORAGE_KEY,
  savePuzzleRecord,
} from '../../src/game/puzzleStorage';
import { PLAYER_RADIUS, pointCollides } from '../../src/game/simulation';
import {
  ENTERABLE_HOUSE_SPECS,
  isInsideWalkableZones,
  WALKABLE_ZONES,
  WORLD_COLLIDERS,
} from '../../src/game/worldLayout';

function advanceOpening(
  controller: OpeningChapterController,
  totalSec: number,
  options: {
    playerPos?: { x: number; z: number };
    playerMovedDist?: number;
    insideMelahatHouse?: boolean;
    nearMelahatPorch?: boolean;
    observedShoreTraceIds?: ReadonlySet<string>;
    lanternActive?: boolean;
  } = {},
): void {
  const dt = 0.05;
  const steps = Math.ceil(totalSec / dt);
  for (let i = 0; i < steps; i += 1) {
    controller.update({
      dt,
      playerPos: options.playerPos ?? OPENING_WAKE_POS,
      playerMovedDist: options.playerMovedDist ?? 0,
      insideMelahatHouse: options.insideMelahatHouse ?? false,
      nearMelahatPorch: options.nearMelahatPorch ?? false,
      observedShoreTraceIds: options.observedShoreTraceIds ?? new Set<string>(),
      lanternActive: options.lanternActive ?? false,
    });
  }
}

test('openingChapter_exactEightStagesAndCleanCompletion', () => {
  const c = new OpeningChapterController();
  c.startFresh();
  assert.equal(c.toSnapshot().stage, 'storm');
  assert.equal(c.toSnapshot().stageIndex, 1);
  assert.equal(c.hasPlayerControl(), false);

  advanceOpening(c, OPENING_STORM_DURATION_SEC + 0.1);
  assert.equal(c.toSnapshot().stage, 'awakening');
  assert.equal(c.toSnapshot().stageIndex, 2);
  assert.equal(c.hasPlayerControl(), false);

  advanceOpening(c, OPENING_AWAKENING_DURATION_SEC + 0.1);
  assert.equal(c.toSnapshot().stage, 'memory_gap');
  assert.equal(c.toSnapshot().stageIndex, 3);
  assert.equal(c.hasPlayerControl(), true);

  advanceOpening(c, OPENING_MEMORY_GAP_DURATION_SEC + 0.1);
  assert.equal(c.toSnapshot().stage, 'physical_state');
  assert.equal(c.toSnapshot().stageIndex, 4);

  advanceOpening(c, OPENING_PHYSICAL_BEAT_SEC + 0.1);
  assert.equal(c.toSnapshot().stage, 'find_lantern');
  assert.equal(c.toSnapshot().stageIndex, 5);
  assert.equal(c.isLanternFound(), false);

  // Far pickup must fail; nearby pickup wakes dormant lantern and advances to stage 6
  assert.equal(c.pickUpLantern({ x: -5, z: 12 }), false);
  assert.equal(c.pickUpLantern(OPENING_LANTERN_POS), true);
  assert.equal(c.isLanternFound(), true);
  assert.equal(c.toSnapshot().stage, 'discover_traces');
  assert.equal(c.toSnapshot().stageIndex, 6);

  // Observing required shore traces transitions naturally to stage 7
  const seen = new Set<string>(OPENING_TRACE_IDS.slice(0, OPENING_REQUIRED_TRACE_COUNT));
  advanceOpening(c, 0.1, {
    playerPos: { x: -1.2, z: 9.0 },
    observedShoreTraceIds: seen,
    lanternActive: true,
  });
  assert.equal(c.toSnapshot().stage, 'follow_light');
  assert.equal(c.toSnapshot().stageIndex, 7);

  // Entering Melahat's house reaches stage 8 and quiets the storm behind the stove
  advanceOpening(c, 2.5, {
    playerPos: { x: -12.4, z: 12.0 },
    insideMelahatHouse: true,
  });
  const havenSnap = c.toSnapshot();
  assert.equal(havenSnap.stage, 'safe_haven');
  assert.equal(havenSnap.stageIndex, 8);
  assert.equal(havenSnap.melahatPresent, true);
  assert.ok(havenSnap.melahatLine && havenSnap.melahatLine.length > 0);
  assert.ok(havenSnap.hearthAudioLevel > havenSnap.stormAudioLevel);
  assert.ok(havenSnap.movementSpeedFactor > 0.98);

  // Finishing opening unlocks full neighborhood cleanly
  assert.equal(c.finishOpening(), true);
  assert.equal(c.isActive(), false);
  assert.equal(c.isCompleted(), true);
});

test('openingChapter_houseAndPorchCannotSkipLanternOrShoreInvestigation', () => {
  const c = new OpeningChapterController();
  c.startFresh();
  c.skipIntroBeat();

  // Entering the house before finding the lantern cannot mark it as found or finish the chapter.
  advanceOpening(c, 0.1, { insideMelahatHouse: true });
  assert.equal(c.toSnapshot().stage, 'memory_gap');
  assert.equal(c.isLanternFound(), false);

  // Reach the lantern and find it, but do not activate it or inspect the required traces.
  assert.equal(c.pickUpLantern(OPENING_LANTERN_POS), true);
  advanceOpening(c, 0.1, {
    playerPos: OPENING_LANTERN_POS,
    insideMelahatHouse: true,
    nearMelahatPorch: true,
    observedShoreTraceIds: new Set<string>(OPENING_TRACE_IDS.slice(0, OPENING_REQUIRED_TRACE_COUNT)),
    lanternActive: false,
  });
  assert.equal(c.toSnapshot().stage, 'discover_traces');

  // The required observations advance only when the held lantern is actively illuminating them.
  advanceOpening(c, 0.1, {
    playerPos: OPENING_LANTERN_POS,
    observedShoreTraceIds: new Set<string>(OPENING_TRACE_IDS.slice(0, OPENING_REQUIRED_TRACE_COUNT)),
    lanternActive: true,
  });
  assert.equal(c.toSnapshot().stage, 'follow_light');
});

test('openingChapter_zeroSurvivalMetersOrPenaltyFields', () => {
  const c = new OpeningChapterController();
  c.startFresh();
  const keys = Object.keys(c.toSnapshot());
  for (const forbidden of [
    'energy',
    'battery',
    'charge',
    'hunger',
    'thirst',
    'temperature',
    'health',
    'hp',
    'timer',
    'countdown',
    'cooldown',
    'penalty',
    'death',
  ]) {
    assert.equal(
      keys.some((k) => k.toLowerCase().includes(forbidden)),
      false,
      `Forbidden survival/penalty field matched: ${forbidden}`,
    );
  }
});

test('openingChapter_skipIntroSkipsOnlyStormAndAwakening', () => {
  const c = new OpeningChapterController();
  c.startFresh();
  assert.equal(c.toSnapshot().canSkipIntroBeat, true);
  assert.equal(c.skipIntroBeat(), true);
  assert.equal(c.toSnapshot().stage, 'memory_gap');
  assert.equal(c.hasPlayerControl(), true);
  assert.equal(c.toSnapshot().canSkipIntroBeat, false);
  assert.equal(c.skipIntroBeat(), false);
});

test('openingChapter_speedRecoversNaturallyWithoutPenalty', () => {
  const c = new OpeningChapterController();
  c.startFresh();
  c.skipIntroBeat();
  const initialSpeed = c.toSnapshot().movementSpeedFactor;
  assert.ok(initialSpeed >= 0.52 && initialSpeed < 0.7);

  c.pickUpLantern(OPENING_LANTERN_POS);
  advanceOpening(c, 2.0, { playerPos: OPENING_LANTERN_POS });
  const afterLanternSpeed = c.toSnapshot().movementSpeedFactor;
  assert.ok(afterLanternSpeed > initialSpeed);

  advanceOpening(c, 2.0, {
    playerPos: { x: -12.4, z: 12.0 },
    insideMelahatHouse: true,
  });
  assert.ok(c.toSnapshot().movementSpeedFactor > 0.95);
});

test('openingChapter_lanternPickupRequiresProximityAndControl', () => {
  const c = new OpeningChapterController();
  c.startFresh();
  assert.equal(c.pickUpLantern(OPENING_LANTERN_POS), false);

  c.skipIntroBeat();
  assert.equal(
    c.pickUpLantern({
      x: OPENING_LANTERN_POS.x + OPENING_LANTERN_PICKUP_RADIUS + 0.5,
      z: OPENING_LANTERN_POS.z,
    }),
    false,
  );
  assert.equal(
    c.pickUpLantern({
      x: OPENING_LANTERN_POS.x + OPENING_LANTERN_PICKUP_RADIUS * 0.6,
      z: OPENING_LANTERN_POS.z,
    }),
    true,
  );
});

test('openingChapter_worldAnchorsAndTracesClearOfCollidersAndHaveNotebookEntries', () => {
  for (const [label, pt] of [
    ['OPENING_WAKE_POS', OPENING_WAKE_POS],
    ['OPENING_LANTERN_POS', OPENING_LANTERN_POS],
    ['MELAHAT_PORCH_LIGHT_POS', MELAHAT_PORCH_LIGHT_POS],
  ] as const) {
    assert.ok(
      isInsideWalkableZones(pt.x, pt.z, WALKABLE_ZONES),
      `${label} must lie inside walkable zones`,
    );
    assert.equal(
      pointCollides(pt.x, pt.z, WORLD_COLLIDERS, PLAYER_RADIUS),
      false,
      `${label} must not collide with solid obstacles`,
    );
  }

  const melahatHouse = ENTERABLE_HOUSE_SPECS.find((s) => s.id === MELAHAT_HOUSE_ID);
  assert.ok(melahatHouse, 'Melahat house_south spec must exist');
  assert.ok(
    MELAHAT_FIGURE_WORLD_POS.x >= melahatHouse.interiorBounds.minX &&
      MELAHAT_FIGURE_WORLD_POS.x <= melahatHouse.interiorBounds.maxX &&
      MELAHAT_FIGURE_WORLD_POS.z >= melahatHouse.interiorBounds.minZ &&
      MELAHAT_FIGURE_WORLD_POS.z <= melahatHouse.interiorBounds.maxZ,
    'Melahat figure must stand inside house_south interiorBounds',
  );

  for (const traceId of OPENING_TRACE_IDS) {
    const def = PHYSICAL_TRACE_DEFS.find((t) => t.id === traceId);
    assert.ok(def, `Missing physical trace definition for ${traceId}`);
    assert.ok(
      isInsideWalkableZones(def.x, def.z, WALKABLE_ZONES),
      `Opening trace ${traceId} must be walkable`,
    );
    assert.equal(
      pointCollides(def.x, def.z, WORLD_COLLIDERS, 0.25),
      false,
      `Opening trace ${traceId} must not sit inside a collider`,
    );
    assert.ok(
      FIELD_NOTEBOOK_ENTRY_DEFS.some((n) => n.traceId === traceId),
      `Opening trace ${traceId} must have a matching notebook entry`,
    );
  }
});

test('puzzleStorage_openingCompletedFieldIsBackwardCompatible', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };

  try {
    const legacyPayload = {
      version: 2 as const,
      savedAtMs: Date.now(),
      puzzle: createInitialGeneratorPuzzleState(),
      discoveredNodeIds: [],
      discoveredTraceIds: [],
      inspectedTraceIds: [],
      streetLit: false,
    };
    store.set(PUZZLE_STORAGE_KEY, JSON.stringify(legacyPayload));
    const legacy = loadPuzzleRecord();
    assert.ok(legacy);
    assert.equal(legacy.openingCompleted, undefined);

    assert.equal(
      savePuzzleRecord({
        ...legacyPayload,
        openingCompleted: true,
      }),
      true,
    );
    const completed = loadPuzzleRecord();
    assert.ok(completed);
    assert.equal(completed.openingCompleted, true);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('openingChapter_stormBlackoutAndHumanEyelidBlinksSequence', () => {
  const shut = evaluateAwakeningEyelids(0.02);
  const flutter = evaluateAwakeningEyelids(0.19);
  const blinkShut = evaluateAwakeningEyelids(0.26);
  const awake = evaluateAwakeningEyelids(0.7);
  assert.equal(shut.eyelidOpen, 0);
  assert.ok(flutter.eyelidOpen > 0.3);
  assert.ok(blinkShut.eyelidOpen < flutter.eyelidOpen, 'heavy blink should close eyelids briefly');
  assert.equal(awake.eyelidOpen, 1.0);
  assert.equal(awake.focusHazeIntensity, 0.0);

  const c = new OpeningChapterController();
  c.startFresh();
  // End of storm fades cleanly to blackout so taka swaps unseen
  advanceOpening(c, OPENING_STORM_DURATION_SEC - 0.05);
  assert.ok(c.toSnapshot().screenVeilOpacity > 0.9, 'storm should end in blackout fade');
  assert.match(c.toSnapshot().stageCaption ?? '', /karanlık/i);

  // Transition into first-person awakening starts with eyes closed
  advanceOpening(c, 0.15);
  assert.equal(c.toSnapshot().stage, 'awakening');
  assert.equal(c.toSnapshot().eyelidOpen, 0);

  // Mid-late awakening focuses caption on noticing the grounded taka wreck
  advanceOpening(c, OPENING_AWAKENING_DURATION_SEC * 0.62);
  assert.match(c.toSnapshot().stageCaption ?? '', /taka enkazı/i);
  assert.equal(c.toSnapshot().eyelidOpen, 1.0);

  // Skip cleanly restores eyelids & clears haze
  c.skipIntroBeat();
  assert.equal(c.toSnapshot().eyelidOpen, 1.0);
  assert.equal(c.toSnapshot().focusHazeIntensity, 0.0);
  assert.equal(c.hasPlayerControl(), true);
});
