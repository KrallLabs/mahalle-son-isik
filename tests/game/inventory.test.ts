import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyInventorySnapshot,
  INVENTORY_CAPACITY_POLICY_LABEL,
  InventorySystem,
  normalizePersistedInventory,
  resolveRightArmRotationX,
} from '../../src/game/inventory.ts';
import {
  LEGACY_PUZZLE_STORAGE_KEY_V1,
  loadPuzzleRecordWithMeta,
  PUZZLE_STORAGE_KEY,
  savePuzzleRecord,
} from '../../src/game/puzzleStorage.ts';
import { createInitialGeneratorPuzzleState } from '../../src/game/generatorPuzzle.ts';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { localStorage: mockStorage };
  return {
    store,
    restore() {
      (globalThis as { window?: unknown }).window = prevWindow;
    },
  };
}

test('inventory initializes fresh run with Gözlem Defteri in Çanta and Anı Feneri absent until pickup', () => {
  const inv = new InventorySystem();
  const snap = inv.toSnapshot();

  assert.equal(snap.open, false);
  assert.equal(snap.pocketItems.length, 0);
  assert.equal(snap.bagItems.length, 1);
  assert.equal(snap.bagItems[0].id, 'gozlem_defteri');
  assert.equal(snap.heldItemId, null);
  assert.equal(snap.hasMemoryLantern, false);
  assert.equal(snap.capacityPolicyLabel, INVENTORY_CAPACITY_POLICY_LABEL);

  const empty = createEmptyInventorySnapshot();
  assert.equal(empty.bagItems[0].id, 'gozlem_defteri');
});

test('Anı Feneri is added strictly to Cep, never held permanently, and cannot be duplicated', () => {
  const inv = new InventorySystem();
  const first = inv.addItem('ani_feneri', 'cep');
  assert.equal(first.changed, true);
  assert.equal(inv.getSection('ani_feneri'), 'cep');
  assert.equal(inv.getHeldItemId(), null, 'picking up lantern must stow it in Cep, not permanently in hand');

  // Even if someone calls addItem targeting 'canta', Anı Feneri stays single-copy in 'cep'
  const dup = inv.addItem('ani_feneri', 'canta');
  assert.equal(dup.changed, false);

  const snap = inv.toSnapshot();
  assert.equal(snap.pocketItems.length, 1);
  assert.equal(snap.pocketItems[0].id, 'ani_feneri');
  assert.equal(snap.pocketItems[0].held, false);
  assert.equal(snap.bagItems.some((i) => i.id === 'ani_feneri'), false);
});

test('open/close state toggles cleanly without altering items or held status', () => {
  const inv = new InventorySystem();
  inv.addItem('ani_feneri', 'cep');
  assert.equal(inv.setOpen(true), true);
  assert.equal(inv.isOpen(), true);
  assert.equal(inv.setOpen(true), false);
  assert.equal(inv.setOpen(false), true);
  assert.equal(inv.isOpen(), false);
  assert.equal(inv.hasItem('ani_feneri'), true);
  assert.equal(inv.hasItem('gozlem_defteri'), true);
});

test('holding an item keeps it in storage, allows only one item in hand, and returns cleanly on release', () => {
  const inv = new InventorySystem();
  inv.addItem('ani_feneri', 'cep');

  // Hold Anı Feneri manually -> still exists in Cep
  inv.holdItem('ani_feneri', 'manual');
  assert.equal(inv.getHeldItemId(), 'ani_feneri');
  assert.equal(inv.getSection('ani_feneri'), 'cep');
  assert.equal(inv.toSnapshot().pocketItems[0].held, true);

  // Holding Gözlem Defteri automatically returns Anı Feneri to Cep (single-hand invariant)
  inv.holdItem('gozlem_defteri', 'manual');
  assert.equal(inv.getHeldItemId(), 'gozlem_defteri');
  assert.equal(inv.toSnapshot().pocketItems[0].held, false);
  assert.equal(inv.toSnapshot().bagItems[0].held, true);
  assert.ok(inv.getLastNotice()?.includes('Anı Feneri'));

  // Release returns Gözlem Defteri visually to Çanta without deleting it
  inv.releaseHeldItem();
  assert.equal(inv.getHeldItemId(), null);
  assert.equal(inv.hasItem('gozlem_defteri'), true);
  assert.equal(inv.getSection('gozlem_defteri'), 'canta');
});

test('transient focus/inspect/echo holds release cleanly while preserving manual holds', () => {
  const inv = new InventorySystem();
  inv.addItem('ani_feneri', 'cep');

  inv.holdItem('ani_feneri', 'focus');
  assert.equal(inv.getHeldItemId(), 'ani_feneri');
  assert.equal(inv.releaseHeldItem(['inspect']).changed, false, 'wrong reason filter must not drop active focus');
  assert.equal(inv.releaseHeldItem(['focus']).changed, true);
  assert.equal(inv.getHeldItemId(), null);

  // Manual hold survives transient auto-release
  inv.holdItem('ani_feneri', 'manual');
  assert.equal(inv.releaseHeldItem(['focus', 'inspect', 'echo']).changed, false);
  assert.equal(inv.getHeldItemId(), 'ani_feneri');
  assert.equal(inv.releaseHeldItem().changed, true);
  assert.equal(inv.getHeldItemId(), null);
});

test('moving between Cep and Çanta preserves uniqueness and shows visible lock rule for Anı Feneri', () => {
  const inv = new InventorySystem();
  inv.addItem('ani_feneri', 'cep');

  // Locked Anı Feneri stays in Cep and emits a clear explanation
  const lockedMove = inv.moveItem('ani_feneri', 'canta');
  assert.equal(lockedMove.changed, false);
  assert.equal(inv.getSection('ani_feneri'), 'cep');
  assert.ok(lockedMove.notice?.includes('Cep'));

  // Transferable Gözlem Defteri moves atomically between Çanta and Cep with zero duplication
  const toPocket = inv.moveItem('gozlem_defteri', 'cep');
  assert.equal(toPocket.changed, true);
  assert.equal(inv.getSection('gozlem_defteri'), 'cep');
  assert.equal(inv.toSnapshot().pocketItems.length, 2);
  assert.equal(inv.toSnapshot().bagItems.length, 0);

  const toBag = inv.moveItem('gozlem_defteri', 'canta');
  assert.equal(toBag.changed, true);
  assert.equal(inv.getSection('gozlem_defteri'), 'canta');
  assert.equal(inv.toSnapshot().pocketItems.length, 1);
  assert.equal(inv.toSnapshot().bagItems.length, 1);
});

test('normalizePersistedInventory deduplicates corrupt entries and enforces valid sections', () => {
  const normalized = normalizePersistedInventory({
    version: 1,
    items: [
      { id: 'ani_feneri', section: 'canta' }, // forced back to 'cep'
      { id: 'ani_feneri', section: 'cep' }, // duplicate dropped
      { id: 'gozlem_defteri', section: 'cep' },
      { id: 'gozlem_defteri', section: 'canta' }, // duplicate dropped
      { id: 'invalid_phantom', section: 'canta' }, // unknown dropped
    ],
    heldItemId: 'invalid_phantom',
  });
  assert.ok(normalized);
  assert.equal(normalized.items.length, 2);
  assert.deepEqual(normalized.items[0], { id: 'ani_feneri', section: 'cep' });
  assert.deepEqual(normalized.items[1], { id: 'gozlem_defteri', section: 'cep' });
  assert.equal(normalized.heldItemId, null);
});

test('puzzleStorage preserves inventory state across save/reload and stays backward-compatible with legacy saves', () => {
  const env = installMockLocalStorage();
  try {
    // 1) Save with Anı Feneri in Cep and Gözlem Defteri moved to Cep + held manually
    const inv = new InventorySystem();
    inv.addItem('ani_feneri', 'cep');
    inv.moveItem('gozlem_defteri', 'cep');
    inv.holdItem('gozlem_defteri', 'manual');

    savePuzzleRecord({
      version: 2,
      savedAtMs: Date.now(),
      puzzle: createInitialGeneratorPuzzleState(),
      discoveredNodeIds: [],
      streetLit: false,
      openingCompleted: true,
      inventory: inv.serialize(),
    });

    const loaded = loadPuzzleRecordWithMeta();
    assert.equal(loaded.source, 'v2');
    assert.ok(loaded.record?.inventory);

    const restored = new InventorySystem();
    restored.hydrate(loaded.record.inventory, true);
    assert.equal(restored.getSection('ani_feneri'), 'cep');
    assert.equal(restored.getSection('gozlem_defteri'), 'cep');
    assert.equal(restored.getHeldItemId(), 'gozlem_defteri');

    // 2) Anı Feneri never persists as permanently stuck in hand on reload
    inv.holdItem('ani_feneri', 'manual');
    const serialized = inv.serialize();
    assert.equal(serialized.heldItemId, null);

    // 3) Legacy v1 save without inventory still migrates non-destructively & grants Anı Feneri in Cep when past opening
    env.store.clear();
    env.store.set(
      LEGACY_PUZZLE_STORAGE_KEY_V1,
      JSON.stringify({
        version: 1,
        savedAtMs: 1234,
        puzzle: createInitialGeneratorPuzzleState(),
        discoveredNodeIds: ['node_1_start'],
        streetLit: false,
      }),
    );
    const legacyLoaded = loadPuzzleRecordWithMeta();
    assert.equal(legacyLoaded.source, 'migrated_v1');
    assert.ok(env.store.has(LEGACY_PUZZLE_STORAGE_KEY_V1), 'v1 backup must never be deleted');
    assert.ok(env.store.has(PUZZLE_STORAGE_KEY));

    const legacyInv = new InventorySystem();
    legacyInv.hydrate(legacyLoaded.record?.inventory, true);
    assert.equal(legacyInv.getSection('ani_feneri'), 'cep');
    assert.equal(legacyInv.getSection('gozlem_defteri'), 'canta');
    assert.equal(legacyInv.getHeldItemId(), null);
  } finally {
    env.restore();
  }
});

test('resolveRightArmRotationX relaxes arm when hands are empty and raises it clearly while holding items', () => {
  const relaxed = resolveRightArmRotationX({
    heldItemId: null,
    lanternFocused: false,
    melahatResting: false,
    isFemale: false,
    swing: 0,
    elapsed: 0,
    cold: 0,
  });
  const holdingLantern = resolveRightArmRotationX({
    heldItemId: 'ani_feneri',
    lanternFocused: false,
    melahatResting: false,
    isFemale: false,
    swing: 0,
    elapsed: 0,
    cold: 0,
  });
  const focusingLantern = resolveRightArmRotationX({
    heldItemId: 'ani_feneri',
    lanternFocused: true,
    melahatResting: false,
    isFemale: false,
    swing: 0,
    elapsed: 0,
    cold: 0,
  });
  const holdingNotebook = resolveRightArmRotationX({
    heldItemId: 'gozlem_defteri',
    lanternFocused: false,
    melahatResting: false,
    isFemale: true,
    swing: 0,
    elapsed: 0,
    cold: 0,
  });

  assert.equal(relaxed, 0);
  assert.ok(holdingLantern > 0.65);
  assert.ok(focusingLantern > holdingLantern);
  assert.ok(holdingNotebook > 0.7);
});
