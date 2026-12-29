import assert from 'node:assert/strict';
import test from 'node:test';
import { FIELD_NOTEBOOK_ENTRY_DEFS } from '../../src/game/fieldNotebook.ts';
import {
  HUMAN_MEMORY_ENCOUNTERS,
  HumanMemoryController,
} from '../../src/game/humanMemory.ts';
import { SPATIAL_MEMORY_ANCHORS } from '../../src/game/spatialMemory.ts';
import {
  isInsideWalkableZones,
  ROUTE_NODE_DEFS,
  WALKABLE_ZONES,
  WORLD_OBSTACLES,
} from '../../src/game/worldLayout.ts';

test('HUMAN_MEMORY_ENCOUNTERS defines 4 clear walkable residents linked to existing notebook traces', () => {
  assert.equal(HUMAN_MEMORY_ENCOUNTERS.length, 4);
  const traceIds = new Set(FIELD_NOTEBOOK_ENTRY_DEFS.map((e) => e.traceId));
  const residentIds = new Set<string>();

  for (const enc of HUMAN_MEMORY_ENCOUNTERS) {
    assert.equal(enc.layer, 'human_memory');
    assert.equal(residentIds.has(enc.id), false, `Duplicate resident id ${enc.id}`);
    residentIds.add(enc.id);
    assert.ok(
      isInsideWalkableZones(enc.x, enc.z, WALKABLE_ZONES),
      `Resident ${enc.id} outside walkable zones`,
    );
    assert.ok(
      traceIds.has(enc.requiredTraceId),
      `requiredTraceId ${enc.requiredTraceId} must exist in Field Notebook`,
    );

    for (const obs of WORLD_OBSTACLES) {
      const inside =
        enc.x >= obs.collider.minX - 0.3 &&
        enc.x <= obs.collider.maxX + 0.3 &&
        enc.z >= obs.collider.minZ - 0.3 &&
        enc.z <= obs.collider.maxZ + 0.3;
      assert.equal(inside, false, `Resident ${enc.id} overlaps obstacle ${obs.id}`);
    }
    for (const node of ROUTE_NODE_DEFS) {
      assert.ok(
        Math.hypot(enc.x - node.x, enc.z - node.z) > 3.0,
        `Resident ${enc.id} too close to route node ${node.id}`,
      );
    }
    for (const anchor of SPATIAL_MEMORY_ANCHORS) {
      assert.ok(
        Math.hypot(enc.x - anchor.x, enc.z - anchor.z) > 3.0,
        `Resident ${enc.id} too close to spatial anchor ${anchor.id}`,
      );
    }
  }
});

test('HumanMemoryController unlocks evidence dialogue strictly after notebook inspection and preserves control', () => {
  const controller = new HumanMemoryController();
  const enc = HUMAN_MEMORY_ENCOUNTERS[0];
  const emptyLogs = new Set<string>();
  const inspectedLogs = new Set<string>([enc.requiredTraceId]);

  // Far away -> cannot open dialogue
  controller.update(0, 12, emptyLogs, 0.05);
  assert.equal(controller.openDialogue(), false);

  // Near without inspecting required trace -> base line available, evidence option strictly locked
  const nearFrame = controller.update(enc.x + 0.8, enc.z + 0.5, emptyLogs, 0.05);
  assert.equal(nearFrame.playerControlPreserved, true);
  assert.equal(controller.openDialogue(), true);

  const lockedSnap = controller.toSnapshot();
  assert.equal(lockedSnap.dialogueOpen, true);
  assert.equal(lockedSnap.evidenceUnlocked, false);
  assert.equal(lockedSnap.evidenceAsked, false);
  assert.equal(lockedSnap.activeLine, enc.baseLine);
  assert.equal(controller.askAboutEvidence(emptyLogs).answered, false);

  // After inspecting trace_pier_mark in Field Notebook -> evidence option unlocks and triggers brief emotional reaction
  controller.update(enc.x + 0.8, enc.z + 0.5, inspectedLogs, 0.05);
  assert.equal(controller.toSnapshot().evidenceUnlocked, true);

  const ask = controller.askAboutEvidence(inspectedLogs);
  assert.equal(ask.answered, true);
  assert.equal(ask.firstTime, true);
  assert.equal(ask.cue, 'quiet_remembrance');

  const afterAsk = controller.toSnapshot();
  assert.equal(afterAsk.evidenceAsked, true);
  assert.equal(afterAsk.activeLine, enc.evidenceReply);
  assert.equal(afterAsk.emotionalCue, 'quiet_remembrance');
  assert.equal(afterAsk.playerControlPreserved, true);

  // Step through reaction smoothly
  const reactingFrame = controller.update(enc.x + 0.8, enc.z + 0.5, inspectedLogs, 0.05);
  assert.ok(reactingFrame.reactionEnvelope > 0);
  assert.equal(reactingFrame.playerControlPreserved, true);

  // Walking away auto-closes the non-blocking dialogue cleanly
  controller.update(enc.x + 10, enc.z + 10, inspectedLogs, 0.05);
  assert.equal(controller.toSnapshot().dialogueOpen, false);

  controller.reset();
  assert.equal(controller.toSnapshot().evidenceAsked, false);
});
