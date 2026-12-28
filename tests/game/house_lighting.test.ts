import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeHouseWindowFactor,
  HOUSE_LIGHT_STAGES,
  HouseId,
  HouseLightingSequence,
} from '../../src/game/houseLighting';

const WINDOW_COUNTS: Record<HouseId, number> = {
  locked_house: 6,
  house_north: 4,
  house_south: 4,
  house_west: 4,
};

test('HOUSE_LIGHT_STAGES defines strictly sequential start delays from locked house outward', () => {
  assert.equal(HOUSE_LIGHT_STAGES.length, 4);
  for (let i = 1; i < HOUSE_LIGHT_STAGES.length; i += 1) {
    assert.ok(
      HOUSE_LIGHT_STAGES[i].startDelaySec > HOUSE_LIGHT_STAGES[i - 1].startDelaySec,
      `${HOUSE_LIGHT_STAGES[i].id} should start after ${HOUSE_LIGHT_STAGES[i - 1].id}`,
    );
  }
  assert.equal(HOUSE_LIGHT_STAGES[0].id, 'locked_house');
  assert.equal(HOUSE_LIGHT_STAGES[3].id, 'house_west');
});

test('all houses remain dark before start() and at t = 0 right after start()', () => {
  const seq = new HouseLightingSequence();
  assert.equal(seq.isHouseZoneLit(), false);

  for (const frame of seq.evaluate(0, WINDOW_COUNTS)) {
    assert.equal(frame.level, 0);
    assert.equal(frame.intensity, 0);
    assert.ok(frame.windowLevels.every((w) => w === 0));
  }

  seq.start();
  assert.equal(seq.isHouseZoneLit(), false);
  for (const frame of seq.evaluate(1.0, WINDOW_COUNTS)) {
    assert.equal(frame.level, 0);
  }
});

test('locked_house warms up and marks house zone lit while distant house_west stays dark at t = 1.6s', () => {
  const seq = new HouseLightingSequence();
  seq.start();
  seq.update(1.6);

  assert.equal(seq.isHouseZoneLit(), true);
  const frames = seq.evaluate(5.0, WINDOW_COUNTS);
  const locked = frames.find((f) => f.id === 'locked_house');
  const north = frames.find((f) => f.id === 'house_north');
  const west = frames.find((f) => f.id === 'house_west');

  assert.ok(locked && locked.level > 0 && locked.intensity > 0);
  assert.ok(north && north.level === 0);
  assert.ok(west && west.level === 0);
});

test('individual windows inside a house stagger naturally rather than switching simultaneously', () => {
  const hero = HOUSE_LIGHT_STAGES[0];
  const t = hero.startDelaySec + hero.windowStaggerSec * 1.5;
  const f0 = computeHouseWindowFactor(t, hero, 0);
  const f3 = computeHouseWindowFactor(t, hero, 3);

  assert.ok(f0 > 0);
  assert.equal(f3, 0);
  assert.ok(f0 > f3);
});

test('hydrateLit restores all houses to steady warm state and reset clears them back to dark', () => {
  const seq = new HouseLightingSequence();
  seq.hydrateLit();

  assert.equal(seq.isHouseZoneLit(), true);
  for (const frame of seq.evaluate(10, WINDOW_COUNTS)) {
    assert.equal(frame.level, 1);
    assert.ok(frame.intensity > 0);
    assert.ok(frame.windowLevels.every((w) => w === 1));
  }

  seq.reset();
  assert.equal(seq.isActive(), false);
  assert.equal(seq.isHouseZoneLit(), false);
  for (const frame of seq.evaluate(10, WINDOW_COUNTS)) {
    assert.equal(frame.level, 0);
  }
});
