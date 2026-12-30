import assert from 'node:assert/strict';
import test from 'node:test';
import {
  InventorySystem,
  resolveRightArmRotationX,
} from '../../src/game/inventory';
import {
  AUTO_LANTERN_MODE_LABELS,
  AUTO_MODE_PRIORITY_ORDER,
  AutoLanternModeController,
  classifyLanternButtonGesture,
  evaluateDistanceWithHysteresis,
  MEMORY_ENTER_CONFIRM_S,
  MEMORY_ENTER_RADIUS_M,
  MEMORY_EXIT_LINGER_S,
  MEMORY_EXIT_RADIUS_M,
  TRACE_ENTER_CONFIRM_S,
  TRACE_ENTER_RADIUS_M,
  TRACE_EXIT_LINGER_S,
  TRACE_EXIT_RADIUS_M,
} from '../../src/game/memoryLantern';
import {
  setLanternBasicFocus,
  stepLanternBasicState,
  toggleLanternBasicState,
} from '../../src/game/simulation';

function advance(
  controller: AutoLanternModeController,
  steps: number,
  dt: number,
  lanternInHand: boolean,
  hasTraceTrigger: boolean,
  hasMemoryTrigger: boolean,
) {
  let snap = controller.getSnapshot(false);
  for (let i = 0; i < steps; i++) {
    snap = controller.update({ dt, lanternInHand, hasTraceTrigger, hasMemoryTrigger });
  }
  return snap;
}

test('1. Cepteki Anı Feneri elde görünmez ve başlangıçta kapalıdır', () => {
  const inventory = new InventorySystem();
  inventory.addItem('ani_feneri', 'cep');
  const controller = new AutoLanternModeController();

  assert.equal(inventory.getSection('ani_feneri'), 'cep');
  assert.equal(inventory.getHeldItemId(), null);
  assert.equal(controller.getMode(), 'off');
  assert.equal(controller.getSnapshot().active, false);
  assert.equal(controller.getSnapshot().label, null);

  const armRelaxed = resolveRightArmRotationX({
    heldItemId: inventory.getHeldItemId(),
    lanternFocused: false,
    melahatResting: false,
    isFemale: false,
    swing: 0,
    elapsed: 0,
    cold: 0,
  });
  const armHolding = resolveRightArmRotationX({
    heldItemId: 'ani_feneri',
    lanternFocused: false,
    melahatResting: false,
    isFemale: false,
    swing: 0,
    elapsed: 0,
    cold: 0,
  });
  assert.ok(Math.abs(armRelaxed) < 0.01, 'Cepteyken sağ kol doğal şekilde aşağıda olmalı');
  assert.ok(armHolding > 0.5, 'Fener eldeyken sağ kol yukarı kalkmalı');
});

test('2. Tek fener düğmesi Anı Fenerini cepten ele alır ve açar', () => {
  const inventory = new InventorySystem();
  inventory.addItem('ani_feneri', 'cep');
  const controller = new AutoLanternModeController();

  const holdRes = inventory.holdItem('ani_feneri', 'manual');
  assert.equal(holdRes.changed, true);
  assert.equal(inventory.getHeldItemId(), 'ani_feneri');
  assert.equal(inventory.getSection('ani_feneri'), 'cep');

  const next = toggleLanternBasicState({ on: false, focused: false }, true);
  assert.equal(next.on, true);
  const modeSnap = controller.update({
    dt: 0.05,
    lanternInHand: next.on && inventory.getHeldItemId() === 'ani_feneri',
    hasTraceTrigger: false,
    hasMemoryTrigger: false,
  });
  assert.equal(modeSnap.mode, 'normal');
  assert.equal(modeSnap.active, true);
});

test('3. Aynı düğmeye tekrar basmak feneri anında kapatıp cebe geri koyar', () => {
  const inventory = new InventorySystem();
  inventory.addItem('ani_feneri', 'cep');
  inventory.holdItem('ani_feneri', 'manual');

  const controller = new AutoLanternModeController();
  advance(controller, 10, 0.05, true, false, true);
  assert.equal(controller.getMode(), 'memory');

  // Toggle off -> stow immediately with ZERO linger
  const next = toggleLanternBasicState({ on: true, focused: true }, false);
  assert.equal(next.on, false);
  assert.equal(next.focused, false);
  const rel = inventory.releaseHeldItem();
  assert.equal(rel.changed, true);
  assert.equal(inventory.getHeldItemId(), null);

  const stowSnap = controller.update({
    dt: 0.016,
    lanternInHand: false,
    hasTraceTrigger: true,
    hasMemoryTrigger: true,
  });
  assert.equal(stowSnap.mode, 'off');
  assert.equal(stowSnap.active, false);
  assert.equal(stowSnap.label, null);
  assert.equal(stowSnap.transitionChanged, true);
});

test('4. Fener elde değilken hiçbir otomatik mod aktifleşmez', () => {
  const controller = new AutoLanternModeController();
  const snap = advance(controller, 120, 0.05, false, true, true);
  assert.equal(snap.mode, 'off');
  assert.equal(snap.active, false);
  assert.equal(snap.label, null);
});

test('5. Fener eldeyken tetikleyici yoksa varsayılan mod Normal Aydınlatma olur', () => {
  const controller = new AutoLanternModeController();
  const snap = advance(controller, 20, 0.05, true, false, false);
  assert.equal(snap.mode, 'normal');
  assert.equal(snap.active, true);
  assert.equal(snap.label, AUTO_LANTERN_MODE_LABELS.normal);
  assert.equal(snap.label, 'Normal Aydınlatma');
});

test('6. Gerçek fiziksel iz tetiklendiğinde otomatik Fiziksel İz moduna geçer', () => {
  const controller = new AutoLanternModeController();
  advance(controller, 2, 0.05, true, false, false);
  assert.equal(controller.getMode(), 'normal');

  // Wait less than confirmation debounce -> still normal
  advance(controller, 1, TRACE_ENTER_CONFIRM_S * 0.5, true, true, false);
  assert.equal(controller.getMode(), 'normal');

  // Complete confirmation debounce -> trace mode
  const snap = advance(controller, 2, TRACE_ENTER_CONFIRM_S * 0.6, true, true, false);
  assert.equal(snap.mode, 'trace');
  assert.equal(snap.label, 'Fiziksel İz');
});

test('7. Fiziksel izden uzaklaşınca yumuşak gecikme sonrası Normal Aydınlatma moduna döner', () => {
  const controller = new AutoLanternModeController();
  advance(controller, 6, 0.05, true, true, false);
  assert.equal(controller.getMode(), 'trace');

  // Short loss stays latched (prevents flicker)
  advance(controller, 1, TRACE_EXIT_LINGER_S * 0.5, true, false, false);
  assert.equal(controller.getMode(), 'trace');

  // Full exit linger clears trace -> back to normal
  const snap = advance(controller, 4, TRACE_EXIT_LINGER_S * 0.4, true, false, false);
  assert.equal(snap.mode, 'normal');
  assert.equal(snap.label, 'Normal Aydınlatma');
});

test('8. Anı noktası tetiklendiğinde Fiziksel İz ve Normal üzerinde Anı Görüntüsü açılır', () => {
  const controller = new AutoLanternModeController();
  advance(controller, 6, 0.05, true, true, false);
  assert.equal(controller.getMode(), 'trace');

  advance(controller, 1, MEMORY_ENTER_CONFIRM_S * 0.5, true, true, true);
  assert.equal(controller.getMode(), 'trace');

  const snap = advance(controller, 2, MEMORY_ENTER_CONFIRM_S * 0.7, true, true, true);
  assert.equal(snap.mode, 'memory');
  assert.equal(snap.label, 'Anı Görüntüsü');
});

test('9. Anı Görüntüsü bittiğinde iz varsa Fiziksel İz, yoksa Normal Aydınlatma moduna döner', () => {
  const controllerA = new AutoLanternModeController();
  advance(controllerA, 8, 0.05, true, true, true);
  assert.equal(controllerA.getMode(), 'memory');
  advance(controllerA, 5, MEMORY_EXIT_LINGER_S * 0.35, true, true, false);
  assert.equal(controllerA.getMode(), 'trace');

  const controllerB = new AutoLanternModeController();
  advance(controllerB, 8, 0.05, true, false, true);
  assert.equal(controllerB.getMode(), 'memory');
  advance(controllerB, 5, MEMORY_EXIT_LINGER_S * 0.35, true, false, false);
  assert.equal(controllerB.getMode(), 'normal');
});

test('10. Eşzamanlı tetikleyicilerde öncelik sırası memory > trace > normal olur', () => {
  assert.deepEqual(AUTO_MODE_PRIORITY_ORDER, ['memory', 'trace', 'normal']);

  const controller = new AutoLanternModeController();
  const both = advance(controller, 10, 0.05, true, true, true);
  assert.equal(both.mode, 'memory');

  // Drop memory only -> trace remains active
  const traceOnly = advance(controller, 15, 0.05, true, true, false);
  assert.equal(traceOnly.mode, 'trace');

  // Drop trace -> normal remains active
  const normalOnly = advance(controller, 20, 0.05, true, false, false);
  assert.equal(normalOnly.mode, 'normal');
});

test('11. Sınırda hızlı hareket/titreme modlarda yanıp sönmeye yol açmaz (histerezis + debounce)', () => {
  assert.ok(TRACE_EXIT_RADIUS_M > TRACE_ENTER_RADIUS_M);
  assert.ok(MEMORY_EXIT_RADIUS_M > MEMORY_ENTER_RADIUS_M);

  // Spatial distance hysteresis
  assert.equal(evaluateDistanceWithHysteresis(3.5, false, TRACE_ENTER_RADIUS_M, TRACE_EXIT_RADIUS_M), false);
  assert.equal(evaluateDistanceWithHysteresis(3.5, true, TRACE_ENTER_RADIUS_M, TRACE_EXIT_RADIUS_M), true);
  assert.equal(evaluateDistanceWithHysteresis(4.2, true, TRACE_ENTER_RADIUS_M, TRACE_EXIT_RADIUS_M), false);
  assert.equal(evaluateDistanceWithHysteresis(4.1, false, MEMORY_ENTER_RADIUS_M, MEMORY_EXIT_RADIUS_M), false);
  assert.equal(evaluateDistanceWithHysteresis(4.1, true, MEMORY_ENTER_RADIUS_M, MEMORY_EXIT_RADIUS_M), true);

  // Single-frame jitter spikes never cause flicker
  const controller = new AutoLanternModeController();
  advance(controller, 2, 0.05, true, false, false);
  let transitions = 0;
  for (let i = 0; i < 20; i++) {
    const jitter = i % 2 === 0;
    const snap = controller.update({
      dt: 0.03,
      lanternInHand: true,
      hasTraceTrigger: jitter,
      hasMemoryTrigger: false,
    });
    if (snap.transitionChanged) transitions++;
  }
  assert.equal(transitions, 0, 'Kısa süreli sınır titremesi mod değişimi yaratmamalı');
  assert.equal(controller.getMode(), 'normal');
});

test('12. Çekme/koyma ve eşya değişimi döngülerinde envanterde çoğalma veya kayıp olmaz', () => {
  const inventory = new InventorySystem();
  inventory.addItem('ani_feneri', 'cep');

  for (let i = 0; i < 15; i++) {
    inventory.holdItem('ani_feneri', 'manual');
    assert.equal(inventory.getHeldItemId(), 'ani_feneri');
    // Switch to Gözlem Defteri (turns lantern off in engine)
    inventory.holdItem('gozlem_defteri', 'manual');
    assert.equal(inventory.getHeldItemId(), 'gozlem_defteri');
    inventory.releaseHeldItem();
    assert.equal(inventory.getHeldItemId(), null);
  }

  const snap = inventory.toSnapshot();
  const lanternMatches = [...snap.pocketItems, ...snap.bagItems].filter((item) => item.id === 'ani_feneri');
  const notebookMatches = [...snap.pocketItems, ...snap.bagItems].filter((item) => item.id === 'gozlem_defteri');
  assert.equal(lanternMatches.length, 1, 'Anı Feneri tam olarak 1 kez bulunmalı');
  assert.equal(lanternMatches[0].section, 'cep', 'Anı Feneri yalnızca Cep bölümünde kalmalı');
  assert.equal(notebookMatches.length, 1, 'Gözlem Defteri çoğalmamalı');
});

test('13. Kayıt/yeniden yükleme sonrası Anı Feneri güvenli şekilde Cepte ve kapalı başlar', () => {
  const firstSession = new InventorySystem();
  firstSession.addItem('ani_feneri', 'cep');
  firstSession.holdItem('ani_feneri', 'manual');
  const saved = firstSession.serialize();

  const reloaded = new InventorySystem();
  reloaded.hydrate(saved, true);
  assert.equal(reloaded.hasItem('ani_feneri'), true);
  assert.equal(reloaded.getSection('ani_feneri'), 'cep');
  assert.equal(reloaded.getHeldItemId(), null, 'Kayıt sonrası fener elde kilitli gelmemeli');

  const controller = new AutoLanternModeController();
  const initSnap = controller.update({
    dt: 0.016,
    lanternInHand: reloaded.getHeldItemId() === 'ani_feneri',
    hasTraceTrigger: true,
    hasMemoryTrigger: true,
  });
  assert.equal(initSnap.mode, 'off');
  assert.equal(initSnap.active, false);
});

test('14. Mobil dokunma ayrımı korunur ve pil/enerji/süre sınırı yoktur', () => {
  // Steady tap toggles cleanly; horizontal drag/camera brush and canceled touches are rejected
  assert.equal(classifyLanternButtonGesture({ dx: 4, dy: -6, durationMs: 120 }), 'toggle_lantern');
  assert.equal(classifyLanternButtonGesture({ dx: 60, dy: 0, durationMs: 180 }), 'none');
  assert.equal(classifyLanternButtonGesture({ dx: 2, dy: 2, durationMs: 80, canceled: true }), 'none');

  // Focus never works unless lantern is held and on
  const offFocus = setLanternBasicFocus({ on: false, focused: false }, true);
  assert.equal(offFocus.on, false);
  assert.equal(offFocus.focused, false);

  // Zero battery drain, energy consumption, charge, or timeout over 15 minutes of continuous use
  let state = { on: true, focused: true };
  for (let sec = 0; sec < 900; sec++) {
    state = stepLanternBasicState(state, 1);
  }
  assert.equal(state.on, true);
  assert.equal(state.focused, true);
  assert.equal('battery' in state, false);
  assert.equal('energy' in state, false);
  assert.equal('cooldown' in state, false);
});
