import {
  clonePuzzleState,
  createInitialGeneratorPuzzleState,
  GeneratorPuzzleState,
  TerminalPortId,
} from './generatorPuzzle';

export const PUZZLE_STORAGE_KEY = 'mahalle_son_isik_puzzle_v2';

export interface PersistedPuzzleRecord {
  version: 2;
  savedAtMs: number;
  puzzle: GeneratorPuzzleState;
  discoveredNodeIds: string[];
  streetLit: boolean;
}

function getSafeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function savePuzzleRecord(record: PersistedPuzzleRecord): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch (err) {
    console.warn('[puzzleStorage] Kayıt yazılamadı:', err);
    return false;
  }
}

export function loadPuzzleRecord(): PersistedPuzzleRecord | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PUZZLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPuzzleRecord>;
    if (!parsed || parsed.version !== 2 || !parsed.puzzle) {
      return null;
    }

    const base = createInitialGeneratorPuzzleState();
    const rawPuzzle = parsed.puzzle;
    const repairedPort: TerminalPortId | null =
      rawPuzzle.repairedPort === 'A' ||
      rawPuzzle.repairedPort === 'B' ||
      rawPuzzle.repairedPort === 'C'
        ? rawPuzzle.repairedPort
        : null;

    const merged = clonePuzzleState({
      ...base,
      ...rawPuzzle,
      repairedPort,
      cluesFound: {
        ...base.cluesFound,
        ...(rawPuzzle.cluesFound ?? {}),
      },
    });

    const discoveredNodeIds = Array.isArray(parsed.discoveredNodeIds)
      ? parsed.discoveredNodeIds.filter((id): id is string => typeof id === 'string')
      : [];

    return {
      version: 2,
      savedAtMs: typeof parsed.savedAtMs === 'number' ? parsed.savedAtMs : Date.now(),
      puzzle: merged,
      discoveredNodeIds,
      streetLit: Boolean(parsed.streetLit || merged.streetLit),
    };
  } catch (err) {
    console.warn('[puzzleStorage] Kayıt okunamadı:', err);
    return null;
  }
}

export function clearPuzzleRecord(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(PUZZLE_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}
