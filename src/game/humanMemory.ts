export type HumanMemoryLayerId = 'human_memory';

export type HumanEmotionalCue = 'neutral' | 'quiet_remembrance';

export interface HumanMemoryEncounterDef {
  id: string;
  layer: HumanMemoryLayerId;
  displayName: string;
  zoneLabel: 'Sahil Sokağı' | 'İskele' | 'İskele Ucu' | 'Kilitli Ev' | 'Kuzey Meydanı' | 'Güney Meydanı';
  x: number;
  z: number;
  interactRadius: number;
  /** Single previously inspected physical trace ID required to unlock the evidence dialogue option. */
  requiredTraceId: string;
  baseLine: string;
  evidencePromptLabel: string;
  /** Short emotional reaction — never detects lies, guilt, or solves puzzles. */
  evidenceReply: string;
  reactionDurationSec: number;
}

export interface HumanMemoryFrame {
  nearbyResidentId: string | null;
  activeResidentId: string | null;
  reactionEnvelope: number;
  emotionalCue: HumanEmotionalCue;
  /** Always true: dialogues never lock movement or camera */
  playerControlPreserved: true;
}

export interface HumanMemorySnapshot {
  nearbyResidentId: string | null;
  nearbyResidentName: string | null;
  dialogueOpen: boolean;
  activeSpeakerName: string | null;
  activeLine: string | null;
  evidenceUnlocked: boolean;
  evidenceAsked: boolean;
  evidencePromptLabel: string | null;
  emotionalCue: HumanEmotionalCue;
  playerControlPreserved: true;
}

/**
 * Four neutral, unnamed neighborhood residents evenly distributed across the coastal map.
 * Each dialogue evidence option strictly requires inspecting a matching Field Notebook trace.
 * Zero lie detection, zero guilt attribution, zero canon story spoilers.
 */
export const HUMAN_MEMORY_ENCOUNTERS: readonly HumanMemoryEncounterDef[] = [
  {
    id: 'resident_harbor_neighbor',
    layer: 'human_memory',
    displayName: 'Mahalle Sakini',
    zoneLabel: 'Sahil Sokağı',
    x: 2.85,
    z: -4.1,
    interactRadius: 3.1,
    requiredTraceId: 'trace_pier_mark',
    baseLine:
      'Fırtınadan beri iskele tarafı çok sessiz. Elindeki fener eski akşamları hatırlattı.',
    evidencePromptLabel: 'İskele Tuz İzi hakkında sor',
    evidenceReply:
      'Tuz öyle kolay çıkmaz... O akşam oradan gelen ıslak kablo kokusunu hâlâ hatırlıyorum. Bir süre konuşamayıp denize bakmıştım.',
    reactionDurationSec: 3.4,
  },
  {
    id: 'resident_north_fisher',
    layer: 'human_memory',
    displayName: 'Balıkçı',
    zoneLabel: 'Kuzey Meydanı',
    x: -3.2,
    z: -22.2,
    interactRadius: 3.1,
    requiredTraceId: 'trace_north_yard_spool',
    baseLine:
      'Kuzey rıhtımı geceleri hep rüzgârlı olur. Eski halatları toplarken vaktin nasıl geçtiğini unutuyorum.',
    evidencePromptLabel: 'Kablo Makarası İzi hakkında sor',
    evidenceReply:
      'O makarayı fırtınadan bir gün önce ağır ağır sürüklemişlerdi. Sesini duyduğumda pencereyi aralamış, sonra sessizce kapatmıştım.',
    reactionDurationSec: 3.4,
  },
  {
    id: 'resident_south_elder',
    layer: 'human_memory',
    displayName: 'Kıyı Sakini',
    zoneLabel: 'Güney Meydanı',
    x: -6.8,
    z: 21.8,
    interactRadius: 3.1,
    requiredTraceId: 'trace_south_plaza_scuff',
    baseLine:
      'Buralar eskiden daha kalabalıktı. Akşamüstü fenerler yandığında herkes meydanda biraz soluklanırdı.',
    evidencePromptLabel: 'Güney Meydan İzi hakkında sor',
    evidenceReply:
      'Taşta kalan o tekerlek izini hatırlıyorum... Yağmur başlamadan önce aceleyle geçip gittiler, arkalarından sadece rüzgâr kaldı.',
    reactionDurationSec: 3.4,
  },
  {
    id: 'resident_lighthouse_keeper',
    layer: 'human_memory',
    displayName: 'İskele Bekçisi',
    zoneLabel: 'İskele Ucu',
    x: 27.4,
    z: -8.8,
    interactRadius: 3.1,
    requiredTraceId: 'trace_pier_end_mooring',
    baseLine:
      'Deniz feneri hâlâ yavaşça dönüyor. Buradan kıyıdaki bütün ışıklar ayrı ayrı görünür.',
    evidencePromptLabel: 'İskele Ucu Halat İzi hakkında sor',
    evidenceReply:
      'Kalın halat gerginken çıkardığı sesi hiç unutmam. O gece iskele ucunda uzun süre sessizlik olmuş, sonra fener yeniden dönmüştü.',
    reactionDurationSec: 3.6,
  },
];

const ENCOUNTER_MAP = new Map<string, HumanMemoryEncounterDef>(
  HUMAN_MEMORY_ENCOUNTERS.map((e) => [e.id, e]),
);

export function createInitialHumanMemorySnapshot(): HumanMemorySnapshot {
  return {
    nearbyResidentId: null,
    nearbyResidentName: null,
    dialogueOpen: false,
    activeSpeakerName: null,
    activeLine: null,
    evidenceUnlocked: false,
    evidenceAsked: false,
    evidencePromptLabel: null,
    emotionalCue: 'neutral',
    playerControlPreserved: true,
  };
}

/**
 * Pure controller for Layer 3 Human Memory dialogue links.
 * Strictly checks explicit Field Notebook inspection before revealing the evidence question.
 * Zero energy/battery drain, zero cooldowns, zero lie/guilt judgment, zero control lock.
 */
export class HumanMemoryController {
  private nearbyEncounter: HumanMemoryEncounterDef | null = null;
  private openEncounter: HumanMemoryEncounterDef | null = null;
  private evidenceAskedIds = new Set<string>();
  private reactionRemainingSec = 0;
  private reactionDurationSec = 1;
  private lastLoggedIds: ReadonlySet<string> = new Set();

  public openDialogue(encounterId?: string): boolean {
    const target = encounterId
      ? ENCOUNTER_MAP.get(encounterId) ?? null
      : this.nearbyEncounter;
    if (!target || this.nearbyEncounter?.id !== target.id) {
      return false;
    }
    this.openEncounter = target;
    return true;
  }

  public closeDialogue(): void {
    this.openEncounter = null;
  }

  public askAboutEvidence(loggedTraceIds: ReadonlySet<string>): {
    answered: boolean;
    firstTime: boolean;
    cue: HumanEmotionalCue;
  } {
    if (!this.openEncounter) {
      return { answered: false, firstTime: false, cue: 'neutral' };
    }
    if (!loggedTraceIds.has(this.openEncounter.requiredTraceId)) {
      return { answered: false, firstTime: false, cue: 'neutral' };
    }
    const firstTime = !this.evidenceAskedIds.has(this.openEncounter.id);
    this.evidenceAskedIds.add(this.openEncounter.id);
    this.reactionDurationSec = this.openEncounter.reactionDurationSec;
    this.reactionRemainingSec = this.openEncounter.reactionDurationSec;
    return { answered: true, firstTime, cue: 'quiet_remembrance' };
  }

  public update(
    playerX: number,
    playerZ: number,
    loggedTraceIds: ReadonlySet<string>,
    deltaSec: number,
  ): HumanMemoryFrame {
    this.lastLoggedIds = loggedTraceIds;
    const dt = Number.isFinite(deltaSec) && deltaSec > 0 ? Math.min(deltaSec, 0.05) : 0;

    let best: HumanMemoryEncounterDef | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const enc of HUMAN_MEMORY_ENCOUNTERS) {
      const dist = Math.hypot(playerX - enc.x, playerZ - enc.z);
      if (dist <= enc.interactRadius && dist < bestDist) {
        best = enc;
        bestDist = dist;
      }
    }
    this.nearbyEncounter = best;

    // Non-blocking auto-close if player walks away from the resident
    if (this.openEncounter) {
      const openDist = Math.hypot(playerX - this.openEncounter.x, playerZ - this.openEncounter.z);
      if (openDist > this.openEncounter.interactRadius + 0.85) {
        this.openEncounter = null;
      }
    }

    let reactionEnvelope = 0;
    if (this.reactionRemainingSec > 0) {
      this.reactionRemainingSec = Math.max(0, this.reactionRemainingSec - dt);
      const t = 1 - this.reactionRemainingSec / this.reactionDurationSec;
      reactionEnvelope = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
    }

    const activeCue: HumanEmotionalCue =
      this.reactionRemainingSec > 0 ||
      (this.openEncounter !== null && this.evidenceAskedIds.has(this.openEncounter.id))
        ? 'quiet_remembrance'
        : 'neutral';

    return {
      nearbyResidentId: this.nearbyEncounter?.id ?? null,
      activeResidentId: this.openEncounter?.id ?? null,
      reactionEnvelope,
      emotionalCue: activeCue,
      playerControlPreserved: true,
    };
  }

  public toSnapshot(): HumanMemorySnapshot {
    const active = this.openEncounter;
    const evidenceUnlocked = active ? this.lastLoggedIds.has(active.requiredTraceId) : false;
    const evidenceAsked = active ? this.evidenceAskedIds.has(active.id) : false;
    const activeCue: HumanEmotionalCue =
      active && (evidenceAsked || this.reactionRemainingSec > 0)
        ? 'quiet_remembrance'
        : 'neutral';

    return {
      nearbyResidentId: this.nearbyEncounter?.id ?? null,
      nearbyResidentName: this.nearbyEncounter?.displayName ?? null,
      dialogueOpen: active !== null,
      activeSpeakerName: active?.displayName ?? null,
      activeLine: active ? (evidenceAsked ? active.evidenceReply : active.baseLine) : null,
      evidenceUnlocked,
      evidenceAsked,
      evidencePromptLabel: active && evidenceUnlocked ? active.evidencePromptLabel : null,
      emotionalCue: activeCue,
      playerControlPreserved: true,
    };
  }

  public reset(): void {
    this.nearbyEncounter = null;
    this.openEncounter = null;
    this.evidenceAskedIds.clear();
    this.reactionRemainingSec = 0;
  }
}
