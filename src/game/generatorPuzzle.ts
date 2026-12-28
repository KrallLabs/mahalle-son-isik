export type GeneratorPuzzlePhase =
  | 'UNDISCOVERED'
  | 'DISCOVERED'
  | 'TRACES_REVEALED'
  | 'CLUES_UNDERSTOOD'
  | 'CONNECTION_REPAIRED'
  | 'GENERATOR_STARTED';

export type TerminalPortId = 'A' | 'B' | 'C';

export type TerminalShapeId = 'triangle' | 'circle' | 'square';

export type PuzzleClueId = 'pier_junction' | 'house_wall_label' | 'roadside_box';

export interface PuzzleClueDef {
  id: PuzzleClueId;
  nodeId: string;
  label: string;
  shortNote: string;
  detailText: string;
}

export interface TerminalPortDef {
  id: TerminalPortId;
  shape: TerminalShapeId;
  label: string;
  tag: string;
  feedbackWhenSelected: string;
  isCorrect: boolean;
}

export interface MaintenanceLegendEntry {
  shape: TerminalShapeId;
  colorName: string;
  swatchHex: string;
}

export const MAINTENANCE_LEGEND: readonly MaintenanceLegendEntry[] = [
  { shape: 'triangle', colorName: 'Mavi', swatchHex: '#4c96d8' },
  { shape: 'circle', colorName: 'Kehribar', swatchHex: '#e6a32e' },
  { shape: 'square', colorName: 'Yeşil', swatchHex: '#49a870' },
] as const;

export const OLD_CABLE_COLOR_LABEL = 'Kehribar Sarı';

export const PUZZLE_CLUE_DEFS: readonly PuzzleClueDef[] = [
  {
    id: 'pier_junction',
    nodeId: 'node_1_start',
    label: 'İskele Bağlantısı',
    shortNote: 'Deniz hattı ayrılıyor',
    detailText:
      'Tuzdan aşınmış iskele kutusu: ana hat burada iskeleden ayrılıp ev duvarına doğru uzanıyor.',
  },
  {
    id: 'house_wall_label',
    nodeId: 'node_2_detour',
    label: 'Ev Duvarı Etiketi',
    shortNote: 'Renk ↔ şekil tablosu',
    detailText:
      'Güney duvardaki bakım etiketi: Mavi → Üçgen, Kehribar → Daire, Yeşil → Kare.',
  },
  {
    id: 'roadside_box',
    nodeId: 'node_3_generator',
    label: 'Yol Kenarı Kutusu',
    shortNote: 'Tek hat jeneratöre gider',
    detailText:
      'Kaldırım kenarındaki rögar kapağı: aynı kablo hattı buradan doğrudan jeneratör bölmesine giriyor.',
  },
] as const;

export const TERMINAL_PORT_DEFS: readonly TerminalPortDef[] = [
  {
    id: 'A',
    shape: 'triangle',
    label: 'A · Üçgen',
    tag: 'Uç 1',
    feedbackWhenSelected:
      'Sigorta attı ve kısa bir kıvılcım çıktı. Eski kablo rengini bakım etiketiyle yeniden eşleştirin.',
    isCorrect: false,
  },
  {
    id: 'B',
    shape: 'circle',
    label: 'B · Daire',
    tag: 'Uç 2',
    feedbackWhenSelected:
      'Daire ucu yerine oturdu. Onarılan sokak hattına enerji verilebilir.',
    isCorrect: true,
  },
  {
    id: 'C',
    shape: 'square',
    label: 'C · Kare',
    tag: 'Uç 3',
    feedbackWhenSelected:
      'Sigorta attı: bu uç eski kablo rengiyle eşleşmiyor. İlerleme korunuyor, yeniden deneyin.',
    isCorrect: false,
  },
] as const;

export interface GeneratorPuzzleState {
  phase: GeneratorPuzzlePhase;
  discoveredGenerator: boolean;
  triedStartWhileBroken: boolean;
  tracesRevealed: boolean;
  cluesFound: Record<PuzzleClueId, boolean>;
  repairedPort: TerminalPortId | null;
  wrongAttempts: number;
  lastFeedback: string | null;
  lastAttemptError: boolean;
  generatorStarted: boolean;
  streetLit: boolean;
}

export interface GeneratorPuzzleSnapshotData {
  phase: GeneratorPuzzlePhase;
  discoveredGenerator: boolean;
  triedStartWhileBroken: boolean;
  tracesRevealed: boolean;
  cluesFound: Record<PuzzleClueId, boolean>;
  cluesFoundCount: number;
  totalClues: number;
  canRepair: boolean;
  repairedPort: TerminalPortId | null;
  wrongAttempts: number;
  lastFeedback: string | null;
  lastAttemptError: boolean;
  panelOpen: boolean;
  nearClueLabel: string | null;
  nearClueDetail: string | null;
}

export function createInitialGeneratorPuzzleState(): GeneratorPuzzleState {
  return {
    phase: 'UNDISCOVERED',
    discoveredGenerator: false,
    triedStartWhileBroken: false,
    tracesRevealed: false,
    cluesFound: {
      pier_junction: false,
      house_wall_label: false,
      roadside_box: false,
    },
    repairedPort: null,
    wrongAttempts: 0,
    lastFeedback: null,
    lastAttemptError: false,
    generatorStarted: false,
    streetLit: false,
  };
}

export function countFoundClues(clues: Record<PuzzleClueId, boolean>): number {
  let count = 0;
  for (const def of PUZZLE_CLUE_DEFS) {
    if (clues[def.id]) count += 1;
  }
  return count;
}

export function clueIdForNodeId(nodeId: string): PuzzleClueId | null {
  const found = PUZZLE_CLUE_DEFS.find((c) => c.nodeId === nodeId);
  return found ? found.id : null;
}

export function recomputePuzzlePhase(state: GeneratorPuzzleState): GeneratorPuzzlePhase {
  if (state.generatorStarted) return 'GENERATOR_STARTED';
  if (state.repairedPort === 'B') return 'CONNECTION_REPAIRED';
  const clueCount = countFoundClues(state.cluesFound);
  if (clueCount >= PUZZLE_CLUE_DEFS.length && state.tracesRevealed) return 'CLUES_UNDERSTOOD';
  if (state.tracesRevealed) return 'TRACES_REVEALED';
  if (state.discoveredGenerator || clueCount >= 1) return 'DISCOVERED';
  return 'UNDISCOVERED';
}

export class GeneratorPuzzle {
  private state: GeneratorPuzzleState;

  constructor(initial?: GeneratorPuzzleState | null) {
    this.state = initial ? clonePuzzleState(initial) : createInitialGeneratorPuzzleState();
    this.state.phase = recomputePuzzlePhase(this.state);
  }

  public getState(): GeneratorPuzzleState {
    return clonePuzzleState(this.state);
  }

  public getPhase(): GeneratorPuzzlePhase {
    return this.state.phase;
  }

  public markGeneratorDiscovered(): boolean {
    if (this.state.discoveredGenerator) return false;
    this.state.discoveredGenerator = true;
    this.state.phase = recomputePuzzlePhase(this.state);
    if (!this.state.lastFeedback) {
      this.state.lastFeedback =
        'Jeneratör sessiz. İskele, ev duvarı ve yol kenarı noktalarını Anı Feneri ile inceleyin.';
      this.state.lastAttemptError = false;
    }
    return true;
  }

  public recordBrokenStartAttempt(): { changed: boolean; feedback: string } {
    this.state.discoveredGenerator = true;
    this.state.triedStartWhileBroken = true;
    const clueCount = countFoundClues(this.state.cluesFound);
    const feedback =
      clueCount < PUZZLE_CLUE_DEFS.length
        ? 'Jeneratör çalışmıyor. Kol boşa düşüyor — üç kablo noktasını da incelemelisiniz.'
        : 'Önce bağlantı kutusundaki doğru şekilli ucu bağlamalısınız.';
    this.state.lastFeedback = feedback;
    this.state.lastAttemptError = true;
    this.state.phase = recomputePuzzlePhase(this.state);
    return { changed: true, feedback };
  }

  public markTracesRevealed(): boolean {
    if (this.state.tracesRevealed) return false;
    this.state.tracesRevealed = true;
    this.state.phase = recomputePuzzlePhase(this.state);
    if (this.state.phase === 'TRACES_REVEALED') {
      this.state.lastFeedback =
        'Fener ışığında eski kablo izi belirdi: renk Kehribar Sarı. Ev duvarındaki tabloyla eşleştirin.';
      this.state.lastAttemptError = false;
    }
    return true;
  }

  public discoverClue(clueId: PuzzleClueId): boolean {
    if (this.state.cluesFound[clueId]) return false;
    this.state.cluesFound[clueId] = true;
    const def = PUZZLE_CLUE_DEFS.find((c) => c.id === clueId);
    const prevPhase = this.state.phase;
    this.state.phase = recomputePuzzlePhase(this.state);
    if (def) {
      this.state.lastFeedback = def.detailText;
      this.state.lastAttemptError = false;
    }
    if (prevPhase !== this.state.phase && this.state.phase === 'CLUES_UNDERSTOOD') {
      this.state.lastFeedback =
        'Üç nokta ve fener izi tamam. Eski kablo rengini ev duvarındaki tabloyla eşleştirip ucu seçin.';
      this.state.lastAttemptError = false;
    }
    return true;
  }

  public canRepairConnection(): boolean {
    if (this.state.generatorStarted || this.state.repairedPort === 'B') return false;
    return (
      this.state.tracesRevealed &&
      countFoundClues(this.state.cluesFound) >= PUZZLE_CLUE_DEFS.length
    );
  }

  public attemptConnectPort(portId: TerminalPortId): {
    accepted: boolean;
    repaired: boolean;
    feedback: string;
    isError: boolean;
  } {
    if (this.state.generatorStarted) {
      return {
        accepted: false,
        repaired: true,
        feedback: 'Jeneratör zaten çalışıyor.',
        isError: false,
      };
    }

    if (this.state.repairedPort === 'B') {
      return {
        accepted: true,
        repaired: true,
        feedback: 'Bağlantı hazır. Şimdi jeneratör kolunu çekebilirsiniz.',
        isError: false,
      };
    }

    const def = TERMINAL_PORT_DEFS.find((p) => p.id === portId);
    if (!def) {
      return {
        accepted: false,
        repaired: false,
        feedback: 'Geçersiz bağlantı ucu.',
        isError: true,
      };
    }

    if (!this.canRepairConnection()) {
      const feedback =
        'Hangi ucun doğru olduğu henüz net değil. Önce Anı Feneri ile kablo izini ve üç bağlantı noktasını tamamlayın.';
      this.state.lastFeedback = feedback;
      this.state.lastAttemptError = true;
      return {
        accepted: false,
        repaired: false,
        feedback,
        isError: true,
      };
    }

    if (!def.isCorrect) {
      this.state.wrongAttempts += 1;
      this.state.lastFeedback = def.feedbackWhenSelected;
      this.state.lastAttemptError = true;
      // Wrong attempts NEVER wipe progress or lock out clues
      return {
        accepted: false,
        repaired: false,
        feedback: def.feedbackWhenSelected,
        isError: true,
      };
    }

    this.state.repairedPort = portId;
    this.state.lastFeedback = def.feedbackWhenSelected;
    this.state.lastAttemptError = false;
    this.state.phase = recomputePuzzlePhase(this.state);
    return {
      accepted: true,
      repaired: true,
      feedback: def.feedbackWhenSelected,
      isError: false,
    };
  }

  public canStartGeneratorNow(): boolean {
    return !this.state.generatorStarted && this.state.repairedPort === 'B';
  }

  public startGenerator(): boolean {
    if (!this.canStartGeneratorNow()) return false;
    this.state.discoveredGenerator = true;
    this.state.generatorStarted = true;
    this.state.lastFeedback = 'Jeneratör çalışmaya başladı. Sahil sokağına enerji akıyor.';
    this.state.lastAttemptError = false;
    this.state.phase = recomputePuzzlePhase(this.state);
    return true;
  }

  public markStreetLit(): boolean {
    if (!this.state.generatorStarted || this.state.streetLit) return false;
    this.state.streetLit = true;
    return true;
  }

  public reset(): void {
    this.state = createInitialGeneratorPuzzleState();
  }

  public hydrateFrom(saved: GeneratorPuzzleState): void {
    this.state = clonePuzzleState(saved);
    this.state.phase = recomputePuzzlePhase(this.state);
  }

  public toSnapshot(
    panelOpen: boolean,
    nearClue: { label: string; detail: string } | null,
  ): GeneratorPuzzleSnapshotData {
    return {
      phase: this.state.phase,
      discoveredGenerator: this.state.discoveredGenerator,
      triedStartWhileBroken: this.state.triedStartWhileBroken,
      tracesRevealed: this.state.tracesRevealed,
      cluesFound: { ...this.state.cluesFound },
      cluesFoundCount: countFoundClues(this.state.cluesFound),
      totalClues: PUZZLE_CLUE_DEFS.length,
      canRepair: this.canRepairConnection(),
      repairedPort: this.state.repairedPort,
      wrongAttempts: this.state.wrongAttempts,
      lastFeedback: this.state.lastFeedback,
      lastAttemptError: this.state.lastAttemptError,
      panelOpen,
      nearClueLabel: nearClue?.label ?? null,
      nearClueDetail: nearClue?.detail ?? null,
    };
  }
}

export function clonePuzzleState(s: GeneratorPuzzleState): GeneratorPuzzleState {
  const rawClues = (s.cluesFound ?? {}) as Partial<Record<string, boolean>>;
  return {
    phase: s.phase,
    discoveredGenerator: Boolean(s.discoveredGenerator),
    triedStartWhileBroken: Boolean(s.triedStartWhileBroken),
    tracesRevealed: Boolean(s.tracesRevealed),
    cluesFound: {
      pier_junction: Boolean(rawClues.pier_junction),
      house_wall_label: Boolean(rawClues.house_wall_label),
      roadside_box: Boolean(rawClues.roadside_box),
    },
    repairedPort:
      s.repairedPort === 'A' || s.repairedPort === 'B' || s.repairedPort === 'C'
        ? s.repairedPort
        : null,
    wrongAttempts:
      Number.isFinite(s.wrongAttempts) && s.wrongAttempts >= 0 ? Math.floor(s.wrongAttempts) : 0,
    lastFeedback: typeof s.lastFeedback === 'string' ? s.lastFeedback : null,
    lastAttemptError: Boolean(s.lastAttemptError),
    generatorStarted: Boolean(s.generatorStarted),
    streetLit: Boolean(s.streetLit),
  };
}
