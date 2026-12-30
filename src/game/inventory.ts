/**
 * Unified Cep (Pocket) + Çanta (Bag) inventory and temporary held-item system
 * for Mahalle: Son Işık.
 *
 * Pure TypeScript module (zero Three.js / React imports) so every invariant
 * is deterministically unit-testable in Node.
 *
 * Design invariants:
 * - Every owned item lives in strictly ONE section ('cep' or 'canta'); never duplicated.
 * - `heldItemId` is strictly separate from storage location: holding an item never removes
 *   it from Cep/Çanta, and releasing it simply returns its visual representation to storage.
 * - Only ONE physical item may be held in the character's right hand at a time.
 * - Anı Feneri lives in 'cep', carries zero battery/energy/cooldown mechanics, and is only
 *   raised into the player's hand temporarily during use or explicit "Eline al".
 * - No arbitrary client capacity or weight limit is invented here (no silent deletion ever).
 */

export type InventorySection = 'cep' | 'canta';

export type InventoryItemId = 'ani_feneri' | 'gozlem_defteri';

export type InventoryItemIcon = 'lantern' | 'notebook';

export type HeldItemReason = 'manual' | 'focus' | 'inspect' | 'echo';

export interface InventoryItemDef {
  id: InventoryItemId;
  name: string;
  description: string;
  defaultSection: InventorySection;
  /** When true, the item stays anchored to its defaultSection with clear player feedback. */
  lockedToSection: boolean;
  lockedReason?: string;
  holdable: boolean;
  icon: InventoryItemIcon;
}

export interface InventoryItemEntry {
  id: InventoryItemId;
  name: string;
  description: string;
  section: InventorySection;
  lockedToSection: boolean;
  lockedReason: string | null;
  holdable: boolean;
  held: boolean;
  icon: InventoryItemIcon;
}

export interface PersistedInventoryState {
  version: 1;
  items: Array<{
    id: string;
    section: InventorySection;
  }>;
  /** Optional persisted manual hold (transient focus/inspect holds never persist). */
  heldItemId?: string | null;
}

export interface InventorySnapshot {
  open: boolean;
  pocketItems: InventoryItemEntry[];
  bagItems: InventoryItemEntry[];
  heldItemId: InventoryItemId | null;
  heldItemName: string | null;
  heldItemSection: InventorySection | null;
  heldReason: HeldItemReason | null;
  hasMemoryLantern: boolean;
  /** Explicit policy: no arbitrary client slot/weight limit enforced until product design specifies one. */
  capacityPolicyLabel: string;
  lastNotice: string | null;
}

export const INVENTORY_ITEM_DEFS: Record<InventoryItemId, InventoryItemDef> = {
  ani_feneri: {
    id: 'ani_feneri',
    name: 'Anı Feneri',
    description:
      'Kıyıda bulunan pirinç fener. Pil veya enerji tüketmez; cepte taşınır, gerektiğinde geçici olarak ele alınır.',
    defaultSection: 'cep',
    lockedToSection: true,
    lockedReason: 'Anı Feneri her zaman Cep bölümünde taşınır.',
    holdable: true,
    icon: 'lantern',
  },
  gozlem_defteri: {
    id: 'gozlem_defteri',
    name: 'Gözlem Defteri',
    description:
      'İncelenen fiziksel izlerin tarafsız notlarını saklayan yıpranmış saha defteri.',
    defaultSection: 'canta',
    lockedToSection: false,
    holdable: true,
    icon: 'notebook',
  },
};

export const INVENTORY_CAPACITY_POLICY_LABEL = 'Sınır belirlenmedi';

const VALID_ITEM_ID_SET = new Set<string>(Object.keys(INVENTORY_ITEM_DEFS));

export function isValidInventoryItemId(id: string): id is InventoryItemId {
  return VALID_ITEM_ID_SET.has(id);
}

export function getInventoryItemDef(id: InventoryItemId): InventoryItemDef {
  return INVENTORY_ITEM_DEFS[id];
}

export function createEmptyInventorySnapshot(): InventorySnapshot {
  return {
    open: false,
    pocketItems: [],
    bagItems: [
      {
        ...INVENTORY_ITEM_DEFS.gozlem_defteri,
        section: 'canta',
        lockedReason: null,
        held: false,
      },
    ],
    heldItemId: null,
    heldItemName: null,
    heldItemSection: null,
    heldReason: null,
    hasMemoryLantern: false,
    capacityPolicyLabel: INVENTORY_CAPACITY_POLICY_LABEL,
    lastNotice: null,
  };
}

export function normalizePersistedInventory(raw: unknown): PersistedInventoryState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) return undefined;

  const seen = new Set<string>();
  const normalizedItems: Array<{ id: string; section: InventorySection }> = [];
  for (const entry of obj.items) {
    if (!entry || typeof entry !== 'object') continue;
    const itemObj = entry as Record<string, unknown>;
    const id = itemObj.id;
    const section = itemObj.section;
    if (typeof id !== 'string' || !isValidInventoryItemId(id)) continue;
    if (seen.has(id)) continue; // Strict deduplication
    const def = INVENTORY_ITEM_DEFS[id];
    const resolvedSection: InventorySection = def.lockedToSection
      ? def.defaultSection
      : section === 'cep' || section === 'canta'
        ? section
        : def.defaultSection;
    seen.add(id);
    normalizedItems.push({ id, section: resolvedSection });
  }

  const heldRaw = obj.heldItemId;
  const heldItemId =
    typeof heldRaw === 'string' && isValidInventoryItemId(heldRaw) && seen.has(heldRaw)
      ? heldRaw
      : null;

  return {
    version: 1,
    items: normalizedItems,
    heldItemId,
  };
}

export interface InventoryActionResult {
  changed: boolean;
  notice: string | null;
}

export class InventorySystem {
  private readonly order: InventoryItemId[] = [];
  private readonly sections = new Map<InventoryItemId, InventorySection>();
  private heldItemId: InventoryItemId | null = null;
  private heldReason: HeldItemReason | null = null;
  private open = false;
  private lastNotice: string | null = null;

  constructor() {
    this.reset(false);
  }

  /**
   * Resets inventory for a fresh run.
   * Gözlem Defteri starts in Çanta; Anı Feneri is added only when picked up in Opening Stage 5
   * (or immediately when `includeLantern` is true for completed-opening runs).
   */
  public reset(includeLantern = false): void {
    this.order.length = 0;
    this.sections.clear();
    this.heldItemId = null;
    this.heldReason = null;
    this.open = false;
    this.lastNotice = null;

    this.addItem('gozlem_defteri', 'canta');
    if (includeLantern) {
      this.addItem('ani_feneri', 'cep');
    }
    this.lastNotice = null;
  }

  public isOpen(): boolean {
    return this.open;
  }

  public setOpen(open: boolean): boolean {
    if (this.open === open) return false;
    this.open = open;
    return true;
  }

  public hasItem(id: InventoryItemId): boolean {
    return this.sections.has(id);
  }

  public getSection(id: InventoryItemId): InventorySection | null {
    return this.sections.get(id) ?? null;
  }

  public getHeldItemId(): InventoryItemId | null {
    return this.heldItemId;
  }

  public getHeldReason(): HeldItemReason | null {
    return this.heldReason;
  }

  public getLastNotice(): string | null {
    return this.lastNotice;
  }

  public clearNotice(): boolean {
    if (this.lastNotice === null) return false;
    this.lastNotice = null;
    return true;
  }

  /**
   * Adds an item without duplicating it or silently deleting anything.
   * If already owned, preserves its existing storage location.
   */
  public addItem(id: InventoryItemId, targetSection?: InventorySection): InventoryActionResult {
    const def = INVENTORY_ITEM_DEFS[id];
    if (!def) {
      return { changed: false, notice: null };
    }
    if (this.sections.has(id)) {
      return { changed: false, notice: null };
    }

    const resolvedSection: InventorySection = def.lockedToSection
      ? def.defaultSection
      : targetSection ?? def.defaultSection;

    this.order.push(id);
    this.sections.set(id, resolvedSection);
    this.lastNotice =
      resolvedSection === 'cep'
        ? `${def.name} Cep bölümüne yerleştirildi.`
        : `${def.name} Çanta bölümüne eklendi.`;
    return { changed: true, notice: this.lastNotice };
  }

  /**
   * Moves a non-locked item between Cep and Çanta while keeping a single copy.
   * If the item is locked to its section (e.g. Anı Feneri in Cep), leaves it untouched
   * and returns a visible explanation.
   */
  public moveItem(id: InventoryItemId, targetSection: InventorySection): InventoryActionResult {
    const def = INVENTORY_ITEM_DEFS[id];
    const currentSection = this.sections.get(id);
    if (!def || !currentSection) {
      return { changed: false, notice: null };
    }
    if (currentSection === targetSection) {
      return { changed: false, notice: null };
    }
    if (def.lockedToSection) {
      this.lastNotice = def.lockedReason ?? `${def.name} bu bölümden taşınamaz.`;
      return { changed: false, notice: this.lastNotice };
    }

    this.sections.set(id, targetSection);
    this.lastNotice =
      targetSection === 'cep'
        ? `${def.name} Cep bölümüne taşındı.`
        : `${def.name} Çanta bölümüne taşındı.`;
    return { changed: true, notice: this.lastNotice };
  }

  /**
   * Temporarily places a single owned item in the player's hand without removing it
   * from Cep or Çanta. Any previously held item automatically returns to its storage section.
   */
  public holdItem(id: InventoryItemId, reason: HeldItemReason = 'manual'): InventoryActionResult {
    const def = INVENTORY_ITEM_DEFS[id];
    const section = this.sections.get(id);
    if (!def || !section || !def.holdable) {
      return { changed: false, notice: null };
    }
    if (this.heldItemId === id) {
      // Promote transient hold to manual if player explicitly selects "Eline al"
      if (reason === 'manual' && this.heldReason !== 'manual') {
        this.heldReason = 'manual';
        return { changed: true, notice: null };
      }
      return { changed: false, notice: null };
    }

    const prevId = this.heldItemId;
    this.heldItemId = id;
    this.heldReason = reason;

    if (reason === 'manual') {
      if (prevId) {
        const prevDef = INVENTORY_ITEM_DEFS[prevId];
        const prevSec = this.sections.get(prevId) === 'cep' ? 'Cep' : 'Çanta';
        this.lastNotice = `${prevDef.name} ${prevSec} bölümüne döndü; ${def.name} elde.`;
      } else {
        this.lastNotice = `${def.name} geçici olarak ele alındı.`;
      }
    }
    return { changed: true, notice: reason === 'manual' ? this.lastNotice : null };
  }

  /**
   * Returns the currently held item visually to its storage section (Cep or Çanta).
   * Never removes or deletes the item from inventory.
   */
  public releaseHeldItem(reasonFilter?: HeldItemReason[]): InventoryActionResult {
    if (!this.heldItemId) {
      return { changed: false, notice: null };
    }
    if (reasonFilter && this.heldReason && !reasonFilter.includes(this.heldReason)) {
      return { changed: false, notice: null };
    }

    const def = INVENTORY_ITEM_DEFS[this.heldItemId];
    const section = this.sections.get(this.heldItemId) ?? def.defaultSection;
    const wasManual = this.heldReason === 'manual';

    this.heldItemId = null;
    this.heldReason = null;

    if (wasManual) {
      this.lastNotice =
        section === 'cep'
          ? `${def.name} Cep bölümüne geri konuldu.`
          : `${def.name} Çanta bölümüne geri konuldu.`;
      return { changed: true, notice: this.lastNotice };
    }
    return { changed: true, notice: null };
  }

  /**
   * Hydrates inventory from persisted state with strict deduplication and backward compatibility.
   * Ensures Gözlem Defteri is always present and guarantees Anı Feneri is in Cep if `ensureLantern` is true.
   */
  public hydrate(raw: unknown, ensureLantern: boolean): void {
    const normalized = normalizePersistedInventory(raw);
    this.order.length = 0;
    this.sections.clear();
    this.heldItemId = null;
    this.heldReason = null;
    this.lastNotice = null;

    if (normalized) {
      for (const entry of normalized.items) {
        if (!isValidInventoryItemId(entry.id) || this.sections.has(entry.id)) continue;
        this.order.push(entry.id);
        this.sections.set(entry.id, entry.section);
      }
    }

    // Ensure foundational explorer notebook exists on older saves without inventory field
    if (!this.sections.has('gozlem_defteri')) {
      this.order.push('gozlem_defteri');
      this.sections.set('gozlem_defteri', 'canta');
    }

    // Guarantee Anı Feneri ownership never gets lost on legacy saves past opening
    if (ensureLantern && !this.sections.has('ani_feneri')) {
      this.order.unshift('ani_feneri');
      this.sections.set('ani_feneri', 'cep');
    }

    // Default after reload: keep Anı Feneri tucked safely in Cep unless player explicitly holds another item
    if (normalized?.heldItemId && isValidInventoryItemId(normalized.heldItemId)) {
      if (this.sections.has(normalized.heldItemId) && normalized.heldItemId !== 'ani_feneri') {
        this.heldItemId = normalized.heldItemId;
        this.heldReason = 'manual';
      }
    }
  }

  public serialize(): PersistedInventoryState {
    return {
      version: 1,
      items: this.order.map((id) => ({
        id,
        section: this.sections.get(id) ?? INVENTORY_ITEM_DEFS[id].defaultSection,
      })),
      // Do not persist Anı Feneri as permanently stuck in hand across reloads
      heldItemId: this.heldItemId && this.heldItemId !== 'ani_feneri' ? this.heldItemId : null,
    };
  }

  public toSnapshot(): InventorySnapshot {
    const pocketItems: InventoryItemEntry[] = [];
    const bagItems: InventoryItemEntry[] = [];

    for (const id of this.order) {
      const def = INVENTORY_ITEM_DEFS[id];
      const section = this.sections.get(id) ?? def.defaultSection;
      const entry: InventoryItemEntry = {
        id: def.id,
        name: def.name,
        description: def.description,
        section,
        lockedToSection: def.lockedToSection,
        lockedReason: def.lockedReason ?? null,
        holdable: def.holdable,
        held: this.heldItemId === id,
        icon: def.icon,
      };
      if (section === 'cep') {
        pocketItems.push(entry);
      } else {
        bagItems.push(entry);
      }
    }

    const heldDef = this.heldItemId ? INVENTORY_ITEM_DEFS[this.heldItemId] : null;
    return {
      open: this.open,
      pocketItems,
      bagItems,
      heldItemId: this.heldItemId,
      heldItemName: heldDef ? heldDef.name : null,
      heldItemSection: this.heldItemId ? (this.sections.get(this.heldItemId) ?? null) : null,
      heldReason: this.heldReason,
      hasMemoryLantern: this.sections.has('ani_feneri'),
      capacityPolicyLabel: INVENTORY_CAPACITY_POLICY_LABEL,
      lastNotice: this.lastNotice,
    };
  }
}

export interface RightArmPoseInput {
  heldItemId: InventoryItemId | null;
  lanternFocused: boolean;
  melahatResting: boolean;
  isFemale: boolean;
  swing: number;
  elapsed: number;
  cold: number;
}

/**
 * Pure arm pose helper so the right arm rests naturally while Anı Feneri sits in Cep,
 * and smoothly raises forward only when holding an item (lantern or notebook).
 */
export function resolveRightArmRotationX(input: RightArmPoseInput): number {
  if (input.melahatResting) return 0.28;
  if (input.heldItemId === 'ani_feneri') {
    if (input.lanternFocused) {
      return input.isFemale ? 1.04 : 0.96;
    }
    return input.isFemale
      ? 0.78 + Math.sin(input.elapsed * 2.0) * 0.04 + input.swing * 0.08
      : 0.72 + Math.sin(input.elapsed * 1.9) * 0.04 + input.swing * 0.1;
  }
  if (input.heldItemId === 'gozlem_defteri') {
    return input.isFemale
      ? 0.84 + Math.sin(input.elapsed * 1.8) * 0.025 + input.swing * 0.06
      : 0.78 + Math.sin(input.elapsed * 1.8) * 0.025 + input.swing * 0.08;
  }
  // Empty hand: natural relaxed arm swing mirroring the left arm
  return (input.isFemale ? input.swing * 0.52 : input.swing * 0.36) + (input.cold > 0.25 ? 0.12 * input.cold : 0);
}
