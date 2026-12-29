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
