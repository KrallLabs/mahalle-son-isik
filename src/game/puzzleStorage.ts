import {
  clonePuzzleState,
  createInitialGeneratorPuzzleState,
  GeneratorPuzzleState,
  TerminalPortId,
} from './generatorPuzzle';
import {
  normalizePersistedInventory,
  PersistedInventoryState,
} from './inventory';

export const PUZZLE_STORAGE_KEY = 'mahalle_son_isik_puzzle_v2';
export const LEGACY_PUZZLE_STORAGE_KEY_V1 = 'mahalle_son_isik_puzzle_v1';
/** Marks that an existing v1 save was already handled so explicit restarts do not resurrect v1. */
export const PUZZLE_V1_MIGRATION_FLAG_KEY = 'mahalle_son_isik_v1_migrated';

export interface PersistedPuzzleRecord {
  version: 2;
  savedAtMs: number;
  puzzle: GeneratorPuzzleState;
  discoveredNodeIds: string[];
  /** Optional physical trace discovery IDs (backward-compatible with older v2 saves) */
  discoveredTraceIds?: string[];
  /** Optional physical trace IDs explicitly inspected & logged in the field notebook */
  inspectedTraceIds?: string[];
  streetLit: boolean;
  /** Optional opening chapter completion flag (backward-compatible with older saves) */
  openingCompleted?: boolean;
  /** Optional unified Cep/Çanta inventory state (backward-compatible with older saves) */
  inventory?: PersistedInventoryState;
  /** Present when migrated non-destructively from mahalle_son_isik_puzzle_v1 */
  migratedFromVersion?: 1;
}

export type PuzzleLoadSource = 'v2' | 'migrated_v1' | 'none';

export interface PuzzleLoadResult {
  record: PersistedPuzzleRecord | null;
  source: PuzzleLoadSource;
  hasLegacyV1Backup: boolean;
  legacyV1Corrupt: boolean;
}

export interface ClearPuzzleOptions {
  /**
   * Explicitly decides whether discoveredTraceIds are kept when resetting the active puzzle.
   * Defaults to false to preserve current full-replay behavior until product policy changes.
   */
  preserveDiscoveredTraces?: boolean;
}

function getSafeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function normalizeRecordPayload(
  raw: Record<string, unknown>,
  targetVersion: 2,
  migratedFromV1: boolean,
): PersistedPuzzleRecord | null {
  const rawPuzzleObj = raw.puzzle;
  if (!rawPuzzleObj || typeof rawPuzzleObj !== 'object') {
    return null;
  }
  const rawPuzzle = rawPuzzleObj as Partial<GeneratorPuzzleState>;
  const base = createInitialGeneratorPuzzleState();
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

  const discoveredNodeIds = Array.isArray(raw.discoveredNodeIds)
    ? raw.discoveredNodeIds.filter((id): id is string => typeof id === 'string')
    : [];
  const discoveredTraceIds = Array.isArray(raw.discoveredTraceIds)
    ? raw.discoveredTraceIds.filter((id): id is string => typeof id === 'string')
    : [];
  const inspectedTraceIds = Array.isArray(raw.inspectedTraceIds)
    ? raw.inspectedTraceIds.filter((id): id is string => typeof id === 'string')
    : [];

  const record: PersistedPuzzleRecord = {
    version: targetVersion,
    savedAtMs: typeof raw.savedAtMs === 'number' ? raw.savedAtMs : Date.now(),
    puzzle: merged,
    discoveredNodeIds,
    discoveredTraceIds,
    inspectedTraceIds,
    streetLit: Boolean(raw.streetLit || merged.streetLit),
    openingCompleted:
      typeof raw.openingCompleted === 'boolean' ? raw.openingCompleted : undefined,
    inventory: normalizePersistedInventory(raw.inventory),
  };
  if (migratedFromV1 || raw.migratedFromVersion === 1) {
    record.migratedFromVersion = 1;
  }
  return record;
}

/**
 * Pure helper to inspect and convert a legacy v1 JSON string into a v2 record
 * without touching localStorage or deleting the original v1 backup.
 */
export function parseLegacyV1Record(rawJson: string): PersistedPuzzleRecord | null {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.version !== undefined && parsed.version !== 1) return null;
    return normalizeRecordPayload(parsed, 2, true);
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

export function loadPuzzleRecordWithMeta(): PuzzleLoadResult {
  const storage = getSafeStorage();
  if (!storage) {
    return { record: null, source: 'none', hasLegacyV1Backup: false, legacyV1Corrupt: false };
  }

  let hasLegacyV1Backup = false;
  let legacyRaw: string | null = null;
  try {
    legacyRaw = storage.getItem(LEGACY_PUZZLE_STORAGE_KEY_V1);
    hasLegacyV1Backup = legacyRaw !== null;
  } catch {
    hasLegacyV1Backup = false;
  }

  // 1) Prefer active v2 record
  try {
    const raw = storage.getItem(PUZZLE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown> | null;
      if (parsed && parsed.version === 2) {
        const record = normalizeRecordPayload(parsed, 2, false);
        if (record) {
          return { record, source: 'v2', hasLegacyV1Backup, legacyV1Corrupt: false };
        }
      }
    }
  } catch (err) {
    console.warn('[puzzleStorage] v2 kayıt okunamadı:', err);
  }

  // 2) Non-destructive one-time migration from legacy v1 if v2 does not exist yet
  if (legacyRaw !== null) {
    let alreadyMigrated = false;
    try {
      alreadyMigrated = storage.getItem(PUZZLE_V1_MIGRATION_FLAG_KEY) === '1';
    } catch {
      alreadyMigrated = false;
    }
    if (alreadyMigrated) {
      return { record: null, source: 'none', hasLegacyV1Backup: true, legacyV1Corrupt: false };
    }

    const migrated = parseLegacyV1Record(legacyRaw);
    if (!migrated) {
      console.warn(
        '[puzzleStorage] Eski v1 kayıt ayrıştırılamadı; veri kaybı olmaması için silinmeden korundu.',
      );
      return { record: null, source: 'none', hasLegacyV1Backup: true, legacyV1Corrupt: true };
    }

    // Write migrated v2 copy and mark migration handled; NEVER delete LEGACY_PUZZLE_STORAGE_KEY_V1
    try {
      storage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(migrated));
      storage.setItem(PUZZLE_V1_MIGRATION_FLAG_KEY, '1');
    } catch (err) {
      console.warn('[puzzleStorage] v1→v2 geçişi yazılamadı:', err);
    }
    return { record: migrated, source: 'migrated_v1', hasLegacyV1Backup: true, legacyV1Corrupt: false };
  }

  return { record: null, source: 'none', hasLegacyV1Backup: false, legacyV1Corrupt: false };
}

export function loadPuzzleRecord(): PersistedPuzzleRecord | null {
  return loadPuzzleRecordWithMeta().record;
}

/**
 * Resets active v2 puzzle state while NEVER deleting the legacy v1 backup key.
 * If a v1 record exists, sets PUZZLE_V1_MIGRATION_FLAG_KEY so an explicit restart
 * does not silently resurrect the old v1 save on next reload.
 */
export function clearPuzzleRecord(options: ClearPuzzleOptions = {}): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const preserveTraces = Boolean(options.preserveDiscoveredTraces);
    let keptTraceIds: string[] = [];
    let keptInspectedTraceIds: string[] = [];
    if (preserveTraces) {
      const current = loadPuzzleRecordWithMeta().record;
      keptTraceIds = current?.discoveredTraceIds ?? [];
      keptInspectedTraceIds = current?.inspectedTraceIds ?? [];
    }

    if (storage.getItem(LEGACY_PUZZLE_STORAGE_KEY_V1) !== null) {
      storage.setItem(PUZZLE_V1_MIGRATION_FLAG_KEY, '1');
    }

    if (preserveTraces && (keptTraceIds.length > 0 || keptInspectedTraceIds.length > 0)) {
      savePuzzleRecord({
        version: 2,
        savedAtMs: Date.now(),
        puzzle: createInitialGeneratorPuzzleState(),
        discoveredNodeIds: [],
        discoveredTraceIds: keptTraceIds,
        inspectedTraceIds: keptInspectedTraceIds,
        streetLit: false,
      });
    } else {
      storage.removeItem(PUZZLE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}
