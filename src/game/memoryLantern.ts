export type LanternLayerId = 'physical' | 'spatial' | 'human' | 'electrical';

export const LANTERN_LAYER_LABELS: Record<LanternLayerId, string> = {
  human: 'İnsan',
  electrical: 'Hat',
  physical: 'İz',
  spatial: 'Yankı',
};

/**
 * Deterministic Type C contextual priority order when multiple nearby signals overlap:
 * 1) human (active resident interaction)
 * 2) electrical (nearby damaged/live junction box or generator bay)
 * 3) physical (illuminated physical trace within inspect radius)
 * 4) spatial (nearby fixed spatial memory echo anchor)
 */
export const CONTEXTUAL_PRIORITY_ORDER: readonly LanternLayerId[] = [
  'human',
  'electrical',
  'physical',
  'spatial',
];

export interface LanternContextAvailability {
  lanternOn: boolean;
  hasPhysical: boolean;
  hasSpatial: boolean;
  hasHuman: boolean;
  hasElectrical: boolean;
}

export interface LanternContextSnapshot {
  activeLayer: LanternLayerId | null;
  availableLayers: LanternLayerId[];
  activeLabel: string | null;
  canCycle: boolean;
  manualOverrideActive: boolean;
}

export type LanternGestureResult = 'toggle_lantern' | 'cycle_next' | 'cycle_prev' | 'none';

export interface LanternGestureInput {
  dx: number;
  dy: number;
  durationMs: number;
  canceled?: boolean;
}

export const GESTURE_TAP_MAX_MOVE_PX = 34;
export const GESTURE_TAP_MAX_DURATION_MS = 350;
export const GESTURE_SWIPE_MIN_VERTICAL_PX = 38;
export const GESTURE_SWIPE_MIN_DURATION_MS = 70;
export const GESTURE_SWIPE_MAX_DURATION_MS = 650;
export const GESTURE_SWIPE_VERTICAL_DOMINANCE = 1.45;

export function createEmptyLanternContextSnapshot(): LanternContextSnapshot {
  return {
    activeLayer: null,
    availableLayers: [],
    activeLabel: null,
    canCycle: false,
    manualOverrideActive: false,
  };
}

/**
 * Resolves the active contextual layer (Type C) with optional non-locking manual override.
 * Never invents unavailable layers and auto-clears override when <= 1 layer is present.
 */
export function resolveContextualLayer(
  availability: LanternContextAvailability,
  manualOverride: LanternLayerId | null = null,
): LanternContextSnapshot {
  const availableLayers: LanternLayerId[] = [];
  for (const layer of CONTEXTUAL_PRIORITY_ORDER) {
    if (layer === 'human' && availability.hasHuman) {
      // Resident conversation can still be reached naturally even if lantern is closed
      availableLayers.push(layer);
    } else if (!availability.lanternOn) {
      continue;
    } else if (layer === 'electrical' && availability.hasElectrical) {
      availableLayers.push(layer);
    } else if (layer === 'physical' && availability.hasPhysical) {
      availableLayers.push(layer);
    } else if (layer === 'spatial' && availability.hasSpatial) {
      availableLayers.push(layer);
    }
  }

  if (availableLayers.length === 0) {
    return createEmptyLanternContextSnapshot();
  }

  const canCycle = availableLayers.length >= 2;
  const overrideValid =
    canCycle && manualOverride !== null && availableLayers.includes(manualOverride);
  const activeLayer = overrideValid ? manualOverride : availableLayers[0];

  return {
    activeLayer,
    availableLayers,
    activeLabel: LANTERN_LAYER_LABELS[activeLayer],
    canCycle,
    manualOverrideActive: overrideValid,
  };
}

/**
 * Cycles one step forward or backward across currently available contextual layers only.
 * Returns null if fewer than 2 layers are present so no empty mode state is ever selected.
 */
export function cycleContextualLayer(
  availableLayers: readonly LanternLayerId[],
  currentLayer: LanternLayerId | null,
  direction: 1 | -1,
): LanternLayerId | null {
  if (availableLayers.length < 2) {
    return null;
  }
  const currentIdx = currentLayer ? availableLayers.indexOf(currentLayer) : 0;
  const baseIdx = currentIdx >= 0 ? currentIdx : 0;
  const nextIdx = (baseIdx + direction + availableLayers.length) % availableLayers.length;
  return availableLayers[nextIdx];
}

/**
 * One-handed gesture classifier attached strictly to the Anı Feneri button.
 * Engineered to eliminate accidental camera/joystick interference and false triggers:
 * - Short steady tap -> toggle_lantern
 * - Deliberate vertical swipe up -> cycle_next
 * - Deliberate vertical swipe down -> cycle_prev
 * - Horizontal brush, diagonal jitter, cancelled pointer, lag spike, or micro-drag -> none
 */
export function classifyLanternButtonGesture(input: LanternGestureInput): LanternGestureResult {
  if (input.canceled) return 'none';
  if (
    !Number.isFinite(input.dx) ||
    !Number.isFinite(input.dy) ||
    !Number.isFinite(input.durationMs)
  ) {
    return 'none';
  }
  if (input.durationMs < 0) return 'none';

  const absX = Math.abs(input.dx);
  const absY = Math.abs(input.dy);

  // Deliberate vertical swipe (only when clearly vertical and within natural thumb-flick window)
  if (
    absY >= GESTURE_SWIPE_MIN_VERTICAL_PX &&
    absY >= absX * GESTURE_SWIPE_VERTICAL_DOMINANCE &&
    input.durationMs >= GESTURE_SWIPE_MIN_DURATION_MS &&
    input.durationMs <= GESTURE_SWIPE_MAX_DURATION_MS
  ) {
    return input.dy < 0 ? 'cycle_next' : 'cycle_prev';
  }

  // Clean steady tap (rejects borderline drags >= 34px or long holds > 350ms)
  if (
    absX < GESTURE_TAP_MAX_MOVE_PX &&
    absY < GESTURE_TAP_MAX_MOVE_PX &&
    input.durationMs <= GESTURE_TAP_MAX_DURATION_MS
  ) {
    return 'toggle_lantern';
  }

  return 'none';
}

// ---------------------------------------------------------------------------
// Anı Feneri — Otomatik 3 Mod Sistemi (manuel mod menüsü veya pil yoktur)
// Öncelik: memory (Anı Görüntüsü) > trace (Fiziksel İz) > normal (Normal Aydınlatma)
// Fener elde değilse durum anında 'off' olur ve hiçbir mod çalışmaz.
// ---------------------------------------------------------------------------

export type AutoLanternMode = 'off' | 'normal' | 'trace' | 'memory';

export const AUTO_LANTERN_MODE_LABELS: Record<Exclude<AutoLanternMode, 'off'>, string> = {
  normal: 'Normal Aydınlatma',
  trace: 'Fiziksel İz',
  memory: 'Anı Görüntüsü',
};

export const AUTO_LANTERN_MODE_TINTS: Record<AutoLanternMode, number> = {
  off: 0xffb463,
  normal: 0xffc078,
  trace: 0xf2a447,
  memory: 0xdec7a4,
};

export const AUTO_MODE_PRIORITY_ORDER: readonly Exclude<AutoLanternMode, 'off'>[] = [
  'memory',
  'trace',
  'normal',
];

export const TRACE_ENTER_RADIUS_M = 3.2;
export const TRACE_EXIT_RADIUS_M = 3.9;
export const MEMORY_ENTER_RADIUS_M = 3.8;
export const MEMORY_EXIT_RADIUS_M = 4.6;

export const MEMORY_ENTER_CONFIRM_S = 0.12;
export const MEMORY_EXIT_LINGER_S = 0.45;
export const TRACE_ENTER_CONFIRM_S = 0.15;
export const TRACE_EXIT_LINGER_S = 0.55;

export interface AutoLanternModeInput {
  dt: number;
  lanternInHand: boolean;
  hasTraceTrigger: boolean;
  hasMemoryTrigger: boolean;
}

export interface AutoLanternModeSnapshot {
  mode: AutoLanternMode;
  active: boolean;
  label: string | null;
  modeTintHex: number;
  transitionChanged: boolean;
}

export function createIdleAutoLanternModeSnapshot(): AutoLanternModeSnapshot {
  return {
    mode: 'off',
    active: false,
    label: null,
    modeTintHex: AUTO_LANTERN_MODE_TINTS.off,
    transitionChanged: false,
  };
}

/**
 * Spatial hysteresis helper preventing rapid edge flicker when walking across a trigger boundary.
 */
export function evaluateDistanceWithHysteresis(
  distance: number,
  currentlyActive: boolean,
  enterRadius: number,
  exitRadius: number,
): boolean {
  if (!Number.isFinite(distance) || distance < 0) return false;
  return currentlyActive ? distance <= exitRadius : distance <= enterRadius;
}

/**
 * Deterministic automatic mode controller for Anı Feneri.
 * - Strictly 'off' whenever the lantern is not held in hand (zero background scanning).
 * - Transitions immediately to 'off' when stowed back in Cep.
 * - Applies short enter confirmation & exit linger timers to prevent flicker on rapid movement.
 * - Never includes battery, energy drain, charging, cooldown, or manual mode selection.
 */
export class AutoLanternModeController {
  private currentMode: AutoLanternMode = 'off';
  private memoryEnterTimer = 0;
  private memoryExitTimer = 0;
  private memoryLatched = false;
  private traceEnterTimer = 0;
  private traceExitTimer = 0;
  private traceLatched = false;

  getMode(): AutoLanternMode {
    return this.currentMode;
  }

  getSnapshot(transitionChanged = false): AutoLanternModeSnapshot {
    const mode = this.currentMode;
    return {
      mode,
      active: mode !== 'off',
      label: mode === 'off' ? null : AUTO_LANTERN_MODE_LABELS[mode],
      modeTintHex: AUTO_LANTERN_MODE_TINTS[mode],
      transitionChanged,
    };
  }

  reset(): void {
    this.currentMode = 'off';
    this.memoryEnterTimer = 0;
    this.memoryExitTimer = 0;
    this.memoryLatched = false;
    this.traceEnterTimer = 0;
    this.traceExitTimer = 0;
    this.traceLatched = false;
  }

  update(input: AutoLanternModeInput): AutoLanternModeSnapshot {
    const prevMode = this.currentMode;
    const dt = Number.isFinite(input.dt) ? Math.max(0, Math.min(0.25, input.dt)) : 0;

    if (!input.lanternInHand) {
      this.reset();
      return this.getSnapshot(prevMode !== 'off');
    }

    // Memory trigger debounce & linger
    if (input.hasMemoryTrigger) {
      this.memoryExitTimer = 0;
      if (!this.memoryLatched) {
        this.memoryEnterTimer += dt;
        if (this.memoryEnterTimer >= MEMORY_ENTER_CONFIRM_S) {
          this.memoryLatched = true;
          this.memoryEnterTimer = 0;
        }
      }
    } else {
      this.memoryEnterTimer = 0;
      if (this.memoryLatched) {
        this.memoryExitTimer += dt;
        if (this.memoryExitTimer >= MEMORY_EXIT_LINGER_S) {
          this.memoryLatched = false;
          this.memoryExitTimer = 0;
        }
      }
    }

    // Trace trigger debounce & linger
    if (input.hasTraceTrigger) {
      this.traceExitTimer = 0;
      if (!this.traceLatched) {
        this.traceEnterTimer += dt;
        if (this.traceEnterTimer >= TRACE_ENTER_CONFIRM_S) {
          this.traceLatched = true;
          this.traceEnterTimer = 0;
        }
      }
    } else {
      this.traceEnterTimer = 0;
      if (this.traceLatched) {
        this.traceExitTimer += dt;
        if (this.traceExitTimer >= TRACE_EXIT_LINGER_S) {
          this.traceLatched = false;
          this.traceExitTimer = 0;
        }
      }
    }

    // Strict priority: memory > trace > normal
    let nextMode: Exclude<AutoLanternMode, 'off'> = 'normal';
    if (this.memoryLatched) {
      nextMode = 'memory';
    } else if (this.traceLatched) {
      nextMode = 'trace';
    }

    this.currentMode = nextMode;
    return this.getSnapshot(nextMode !== prevMode);
  }
}

