import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateSpatialEchoEnvelope,
  SPATIAL_MEMORY_ANCHORS,
  SpatialMemoryController,
} from '../../src/game/spatialMemory.ts';
import { isInsideWalkableZones, WALKABLE_ZONES, WORLD_OBSTACLES } from '../../src/game/worldLayout.ts';

test('SPATIAL_MEMORY_ANCHORS contains 9 fixed deterministic anchors evenly distributed on walkable ground', () => {
  assert.equal(SPATIAL_MEMORY_ANCHORS.length, 9);
  const ids = new Set<string>();
  const zonesCovered = new Set<string>();

  for (const anchor of SPATIAL_MEMORY_ANCHORS) {
    assert.equal(anchor.layer, 'spatial_memory');
    assert.equal(ids.has(anchor.id), false, `Duplicate anchor id ${anchor.id}`);
    ids.add(anchor.id);
    zonesCovered.add(anchor.zoneLabel);
    assert.ok(anchor.detectRadius > 0);
    assert.ok(anchor.echoDurationSec >= 3 && anchor.echoDurationSec <= 6);
    assert.ok(
      isInsideWalkableZones(anchor.x, anchor.z, WALKABLE_ZONES),
      `Anchor ${anchor.id} outside walkable zones`,
    );

    for (const obs of WORLD_OBSTACLES) {
      const inside =
        anchor.x >= obs.collider.minX - 0.25 &&
        anchor.x <= obs.collider.maxX + 0.25 &&
        anchor.z >= obs.collider.minZ - 0.25 &&
        anchor.z <= obs.collider.maxZ + 0.25;
      assert.equal(inside, false, `Anchor ${anchor.id} overlaps obstacle ${obs.id}`);
    }
  }
  assert.ok(zonesCovered.size >= 8, `Expected anchors distributed across >= 8 distinct zones, got ${zonesCovered.size}`);
});

test('evaluateSpatialEchoEnvelope fades cleanly from 0 to 1 and back to 0', () => {
  assert.equal(evaluateSpatialEchoEnvelope(0), 0);
  assert.equal(evaluateSpatialEchoEnvelope(-0.5), 0);
  assert.equal(evaluateSpatialEchoEnvelope(1), 0);
  assert.equal(evaluateSpatialEchoEnvelope(1.5), 0);
  assert.equal(evaluateSpatialEchoEnvelope(Number.NaN), 0);

  const mid = evaluateSpatialEchoEnvelope(0.5);
  assert.equal(mid, 1);

  const fadeIn = evaluateSpatialEchoEnvelope(0.11);
  const fadeOut = evaluateSpatialEchoEnvelope(0.86);
  assert.ok(fadeIn > 0 && fadeIn < 1);
  assert.ok(fadeOut > 0 && fadeOut < 1);
});

test('SpatialMemoryController requires active lantern and proximity, never locks control, and completes cleanly', () => {
  const controller = new SpatialMemoryController();
  const anchor = SPATIAL_MEMORY_ANCHORS[0];

  // Lantern off -> cannot trigger even at anchor center
  assert.equal(controller.triggerEcho(anchor.id, 0.2, 0).started, false);
  // Far away with lantern on -> cannot trigger
  assert.equal(controller.triggerEcho(anchor.id, anchor.detectRadius + 1.0, 1).started, false);

  // Near with lantern on -> starts cleanly
  const start = controller.triggerEcho(anchor.id, 0.8, 1);
  assert.equal(start.started, true);
  assert.equal(start.firstTime, true);
  assert.equal(controller.isEchoActive(), true);

  // Step through entire duration; control stays preserved at every tick
  let sawPeak = false;
  for (let i = 0; i < 120; i += 1) {
    const frame = controller.update(anchor.x, anchor.z, 1, 0.05);
    assert.equal(frame.playerControlPreserved, true);
    if (frame.envelope > 0.95) sawPeak = true;
  }
  assert.equal(sawPeak, true);
  assert.equal(controller.isEchoActive(), false);

  // Can be revisited anytime without energy/cooldown, marking firstTime=false
  const replay = controller.triggerEcho(anchor.id, 0.5, 1);
  assert.equal(replay.started, true);
  assert.equal(replay.firstTime, false);
  assert.equal(controller.toSnapshot().experiencedCount, 1);

  controller.reset();
  assert.equal(controller.isEchoActive(), false);
  assert.equal(controller.toSnapshot().experiencedCount, 0);
});
