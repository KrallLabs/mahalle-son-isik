export type ElectricalLayerId = 'electrical_mechanical';

export type ElectricalReadingTarget = 'node_box' | 'generator' | 'none';

export type ElectricalReadingStatus =
  | 'off'
  | 'idle'
  | 'node_damaged'
  | 'node_locked'
  | 'node_energized'
  | 'generator_disconnected'
  | 'generator_ready'
  | 'generator_running';

export interface ElectricalReadingInput {
  lanternOn: boolean;
  nearNodeId: string | null;
  nearNodeLabel: string | null;
  nearNodeAlreadySolved: boolean;
  nearNodeLockedByOrder: boolean;
  nearGenerator: boolean;
  generatorStarted: boolean;
  portRepaired: boolean;
}

export interface ElectricalReading {
  layer: ElectricalLayerId;
  active: boolean;
  targetKind: ElectricalReadingTarget;
  statusCode: ElectricalReadingStatus;
  label: string | null;
  /** Strictly factual electrical condition — never reveals puzzle solutions or port answers. */
  detail: string | null;
  /** Compile-time design contract: lantern never auto-solves or chooses answers. */
  autoSolvesPuzzle: false;
  revealsTerminalSolution: false;
}

export function createIdleElectricalReading(): ElectricalReading {
  return {
    layer: 'electrical_mechanical',
    active: false,
    targetKind: 'none',
    statusCode: 'idle',
    label: null,
    detail: null,
    autoSolvesPuzzle: false,
    revealsTerminalSolution: false,
  };
}

/**
 * Pure read-only Layer 4 (Electrical / Mechanical Trace) adapter wrapping the existing
 * generator, cable route, and node puzzle states without mutating or solving any of them.
 * Zero energy/battery consumption, zero cooldown, zero spoilers.
 */
export function evaluateElectricalLanternReading(
  input: ElectricalReadingInput,
): ElectricalReading {
  if (!input.lanternOn) {
    return {
      layer: 'electrical_mechanical',
      active: false,
      targetKind: 'none',
      statusCode: 'off',
      label: null,
      detail: null,
      autoSolvesPuzzle: false,
      revealsTerminalSolution: false,
    };
  }

  if (input.nearGenerator) {
    if (input.generatorStarted) {
      return {
        layer: 'electrical_mechanical',
        active: true,
        targetKind: 'generator',
        statusCode: 'generator_running',
        label: 'Hat Durumu: Jeneratör',
        detail: 'Jeneratör çalışıyor; ana hat enerjili.',
        autoSolvesPuzzle: false,
        revealsTerminalSolution: false,
      };
    }
    if (input.portRepaired) {
      return {
        layer: 'electrical_mechanical',
        active: true,
        targetKind: 'generator',
        statusCode: 'generator_ready',
        label: 'Hat Durumu: Jeneratör',
        detail: 'Çıkış bağlantısı kurulu; çalıştırma kolu hazır.',
        autoSolvesPuzzle: false,
        revealsTerminalSolution: false,
      };
    }
    return {
      layer: 'electrical_mechanical',
      active: true,
      targetKind: 'generator',
      statusCode: 'generator_disconnected',
      label: 'Hat Durumu: Jeneratör',
      detail: 'Çıkış bağlantısı kesik; panel üzerinden onarım gerekiyor.',
      autoSolvesPuzzle: false,
      revealsTerminalSolution: false,
    };
  }

  if (input.nearNodeId && input.nearNodeLabel) {
    if (input.nearNodeAlreadySolved) {
      return {
        layer: 'electrical_mechanical',
        active: true,
        targetKind: 'node_box',
        statusCode: 'node_energized',
        label: `Hat Durumu: ${input.nearNodeLabel}`,
        detail: 'Bağlantı kurulu ve hat enerjili.',
        autoSolvesPuzzle: false,
        revealsTerminalSolution: false,
      };
    }
    if (input.nearNodeLockedByOrder) {
      return {
        layer: 'electrical_mechanical',
        active: true,
        targetKind: 'node_box',
        statusCode: 'node_locked',
        label: `Hat Durumu: ${input.nearNodeLabel}`,
        detail: 'Bu noktaya henüz önceki hattan akım ulaşmıyor.',
        autoSolvesPuzzle: false,
        revealsTerminalSolution: false,
      };
    }
    return {
      layer: 'electrical_mechanical',
      active: true,
      targetKind: 'node_box',
      statusCode: 'node_damaged',
      label: `Hat Durumu: ${input.nearNodeLabel}`,
      detail: 'Bağlantı kesik; kutunun onarılması gerekiyor.',
      autoSolvesPuzzle: false,
      revealsTerminalSolution: false,
    };
  }

  return createIdleElectricalReading();
}
