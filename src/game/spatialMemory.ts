export type SpatialMemoryLayerId = 'spatial_memory';

export interface SpatialMemoryAnchorDef {
  id: string;
  layer: SpatialMemoryLayerId;
  title: string;
  zoneLabel:
    | 'İskele'
    | 'İskele Ucu'
    | 'Ev Duvarı'
    | 'Kilitli Ev'
    | 'Güney Evi'
    | 'Kuzey Evi'
    | 'Batı Evi'
    | 'Arka Bahçe'
    | 'Sahil Sokağı'
    | 'Kuzey Meydanı'
    | 'Güney Meydanı'
    | 'Deniz Feneri';
  x: number;
  z: number;
  detectRadius: number;
  echoDurationSec: number;
  /** Atmospheric, non-definitive fragment — never claims an exact recording or identifies guilt/motive. */
  echoCaption: string;
}

export interface SpatialEchoFrame {
  activeAnchorId: string | null;
  activeTitle: string | null;
  activeCaption: string | null;
  /** 0..1 silhouette & subtle audio/light opacity envelope */
  envelope: number;
  /** Always true: spatial memory echoes never lock movement or camera */
  playerControlPreserved: true;
  /** Subtle shimmer intensity on the fixed ground ring while lantern illuminates nearby anchor */
  nearbyAnchorId: string | null;
  nearbyAnchorTitle: string | null;
  nearbyShimmer: number;
  alreadyExperienced: boolean;
}

export interface SpatialMemorySnapshot {
  totalAnchorCount: number;
  experiencedCount: number;
  nearbyAnchorId: string | null;
  nearbyAnchorTitle: string | null;
  nearbyAlreadyExperienced: boolean;
  activeEchoTitle: string | null;
  activeEchoCaption: string | null;
  playerControlPreserved: true;
}

/**
 * 9 fixed, deterministic spatial memory anchors evenly distributed across every
 * outdoor zone, enterable house interior, and the coastal lighthouse. Zero randomness.
 */
export const SPATIAL_MEMORY_ANCHORS: readonly SpatialMemoryAnchorDef[] = [
  {
    id: 'anchor_pier_watch_silhouette',
    layer: 'spatial_memory',
    title: 'İskeledeki Kısa Yankı',
    zoneLabel: 'İskele',
    x: 14.2,
    z: -7.1,
    detectRadius: 3.4,
    echoDurationSec: 4.4,
    echoCaption:
      'Islak tahtalardan kısa bir halat gıcırtısı yükseliyor; denize bakan silik bir gölge bir an durup dağılıyor.',
  },
  {
    id: 'anchor_street_corner',
    layer: 'spatial_memory',
    title: 'Sokak Köşesindeki Fısıltı',
    zoneLabel: 'Sahil Sokağı',
    x: 0.9,
    z: 4.8,
    detectRadius: 3.4,
    echoDurationSec: 4.2,
    echoCaption:
      'Rüzgârın taşıdığı iki kısa ayak sesi ve kapı sürgüsüne benzer uzak bir tıkırtı parke taşlarında sönüyor.',
  },
  {
    id: 'anchor_locked_house_hearth',
    layer: 'spatial_memory',
    title: 'Kilitli Evdeki Sessiz Duruş',
    zoneLabel: 'Kilitli Ev',
    x: -12.6,
    z: -6.2,
    detectRadius: 3.2,
    echoDurationSec: 4.3,
    echoCaption:
      'Masanın başında bir an bekleyen silik bir figür görünüyor; kâğıt hışırtısı gibi hafif bir ses kesiliveriyor.',
  },
  {
    id: 'anchor_west_garden_gate',
    layer: 'spatial_memory',
    title: 'Arka Bahçe Gölgesi',
    zoneLabel: 'Arka Bahçe',
    x: -22.2,
    z: -9.2,
    detectRadius: 3.4,
    echoDurationSec: 4.2,
    echoCaption:
      'Taş duvarın dibinden geçen yavaş bir el arabası sesi rüzgâra karışıp arka kapıda kayboluyor.',
  },
  {
    id: 'anchor_west_house_window',
    layer: 'spatial_memory',
    title: 'Batı Evi Pencere Yankısı',
    zoneLabel: 'Batı Evi',
    x: -31.8,
    z: -3.2,
    detectRadius: 3.2,
    echoDurationSec: 4.4,
    echoCaption:
      'Perde arkasında kısa süreli bir ışık titremesi beliriyor; dışarıya bakıp çekilen belirsiz bir gölge kalıyor.',
  },
  {
    id: 'anchor_north_yard_depot',
    layer: 'spatial_memory',
    title: 'Kuzey Meydan Makara Sesi',
    zoneLabel: 'Kuzey Meydanı',
    x: -7.2,
    z: -20.8,
    detectRadius: 3.4,
    echoDurationSec: 4.3,
    echoCaption:
      'Taşlarda ağır bir ahşap makaranın kısa yuvarlanma yankısı duyuluyor; ardından derin bir nefes sessizliğe gömülüyor.',
  },
  {
    id: 'anchor_north_house_table',
    layer: 'spatial_memory',
    title: 'Kuzey Evi Masa Yankısı',
    zoneLabel: 'Kuzey Evi',
    x: -24.9,
    z: -25.0,
    detectRadius: 3.2,
    echoDurationSec: 4.2,
    echoCaption:
      'Sandalye çekilmesine benzer boğuk bir ahşap sesi ve kısa bir anahtar şıngırtısı odada yankılanıp diner.',
  },
  {
    id: 'anchor_south_house_hearth',
    layer: 'spatial_memory',
    title: 'Güney Evi Akşam Yankısı',
    zoneLabel: 'Güney Evi',
    x: -14.2,
    z: 13.6,
    detectRadius: 3.2,
    echoDurationSec: 4.3,
    echoCaption:
      'Kapağı kapanan bir sandığın tok sesi ve hafifçe sallanan bir gölge bir an belirip siliniyor.',
  },
  {
    id: 'anchor_lighthouse_watch',
    layer: 'spatial_memory',
    title: 'Fener Odasındaki Nöbet',
    zoneLabel: 'Deniz Feneri',
    x: 38.6,
    z: -8.3,
    detectRadius: 3.2,
    echoDurationSec: 4.6,
    echoCaption:
      'Kayıt masasının yanında düzenli bir dişli tıkırtısı ve uzak dalga sesi birleşiyor; gölge yukarı doğru dağılıyor.',
  },
];

const ANCHOR_MAP = new Map<string, SpatialMemoryAnchorDef>(
  SPATIAL_MEMORY_ANCHORS.map((a) => [a.id, a]),
);

export function getSpatialMemoryAnchor(id: string): SpatialMemoryAnchorDef | null {
  return ANCHOR_MAP.get(id) ?? null;
}

/**
 * Smooth, deterministic fade-in / hold / fade-out envelope (0..1) for a brief spatial echo.
 */
export function evaluateSpatialEchoEnvelope(progress: number): number {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 1) return 0;
  if (progress < 0.22) {
    const t = progress / 0.22;
    return t * t * (3 - 2 * t);
  }
  if (progress > 0.72) {
    const t = (1 - progress) / 0.28;
    return Math.max(0, t * t * (3 - 2 * t));
  }
  return 1;
}

export function createInitialSpatialMemorySnapshot(): SpatialMemorySnapshot {
  return {
    totalAnchorCount: SPATIAL_MEMORY_ANCHORS.length,
    experiencedCount: 0,
    nearbyAnchorId: null,
    nearbyAnchorTitle: null,
    nearbyAlreadyExperienced: false,
    activeEchoTitle: null,
    activeEchoCaption: null,
    playerControlPreserved: true,
  };
}

/**
 * Pure controller for Layer 2 Spatial Memory anchors.
 * Zero energy/battery drain, zero cooldown timers, zero randomness, zero control lock.
 */
export class SpatialMemoryController {
  private readonly experiencedSet = new Set<string>();
  private activeAnchor: SpatialMemoryAnchorDef | null = null;
  private activeElapsedSec = 0;
  private nearbyAnchor: SpatialMemoryAnchorDef | null = null;
  private nearbyShimmer = 0;

  public getExperiencedIds(): string[] {
    return [...this.experiencedSet];
  }

  public isEchoActive(): boolean {
    return this.activeAnchor !== null;
  }

  public canTrigger(
    anchorId: string,
    distanceToLantern: number,
    lanternActive: number,
    lineOfSightClear = true,
  ): boolean {
    const def = ANCHOR_MAP.get(anchorId);
    if (!def) return false;
    if (!lineOfSightClear) return false;
    if (!Number.isFinite(distanceToLantern) || distanceToLantern > def.detectRadius) return false;
    if (!Number.isFinite(lanternActive) || lanternActive <= 0.35) return false;
    return this.activeAnchor === null;
  }

  public triggerEcho(
    anchorId: string,
    distanceToLantern: number,
    lanternActive: number,
    lineOfSightClear = true,
  ): { started: boolean; anchor: SpatialMemoryAnchorDef | null; firstTime: boolean } {
    if (!this.canTrigger(anchorId, distanceToLantern, lanternActive, lineOfSightClear)) {
      return { started: false, anchor: null, firstTime: false };
    }
    const anchor = ANCHOR_MAP.get(anchorId)!;
    const firstTime = !this.experiencedSet.has(anchor.id);
    this.experiencedSet.add(anchor.id);
    this.activeAnchor = anchor;
    this.activeElapsedSec = 0;
    return { started: true, anchor, firstTime };
  }

  public stopActiveEcho(): void {
    this.activeAnchor = null;
    this.activeElapsedSec = 0;
  }

  public update(
    lanternX: number,
    lanternZ: number,
    lanternActive: number,
    deltaSec: number,
    isAnchorVisible?: (anchorId: string, anchor: SpatialMemoryAnchorDef) => boolean,
  ): SpatialEchoFrame {
    const dt = Number.isFinite(deltaSec) && deltaSec > 0 ? Math.min(deltaSec, 0.05) : 0;

    // 1) Nearest fixed anchor within detectRadius (and unobstructed line of sight) while lantern is active
    let bestAnchor: SpatialMemoryAnchorDef | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    const lanternLit = Number.isFinite(lanternActive) && lanternActive > 0.35;
    if (lanternLit) {
      for (const anchor of SPATIAL_MEMORY_ANCHORS) {
        const dist = Math.hypot(lanternX - anchor.x, lanternZ - anchor.z);
        if (dist <= anchor.detectRadius && dist < bestDist) {
          if (isAnchorVisible && !isAnchorVisible(anchor.id, anchor)) {
            continue;
          }
          bestAnchor = anchor;
          bestDist = dist;
        }
      }
    }
    this.nearbyAnchor = bestAnchor;
    this.nearbyShimmer = bestAnchor
      ? Math.max(0, Math.min(1, (1 - bestDist / bestAnchor.detectRadius) * lanternActive))
      : 0;

    // 2) Advance active echo deterministically; stop immediately if lantern is stowed/off
    let envelope = 0;
    if (this.activeAnchor) {
      if (!Number.isFinite(lanternActive) || lanternActive <= 0.04) {
        this.stopActiveEcho();
      } else {
        this.activeElapsedSec += dt;
        const progress = this.activeElapsedSec / this.activeAnchor.echoDurationSec;
        if (progress >= 1) {
          this.stopActiveEcho();
        } else {
          const lanternScale = Math.max(0, Math.min(1, lanternActive));
          envelope = evaluateSpatialEchoEnvelope(progress) * lanternScale;
        }
      }
    }

    return {
      activeAnchorId: this.activeAnchor?.id ?? null,
      activeTitle: this.activeAnchor?.title ?? null,
      activeCaption: this.activeAnchor?.echoCaption ?? null,
      envelope,
      playerControlPreserved: true,
      nearbyAnchorId: this.nearbyAnchor?.id ?? null,
      nearbyAnchorTitle: this.nearbyAnchor?.title ?? null,
      nearbyShimmer: this.nearbyShimmer,
      alreadyExperienced: this.nearbyAnchor
        ? this.experiencedSet.has(this.nearbyAnchor.id)
        : false,
    };
  }

  public toSnapshot(): SpatialMemorySnapshot {
    return {
      totalAnchorCount: SPATIAL_MEMORY_ANCHORS.length,
      experiencedCount: this.experiencedSet.size,
      nearbyAnchorId: this.nearbyAnchor?.id ?? null,
      nearbyAnchorTitle: this.nearbyAnchor?.title ?? null,
      nearbyAlreadyExperienced: this.nearbyAnchor
        ? this.experiencedSet.has(this.nearbyAnchor.id)
        : false,
      activeEchoTitle: this.activeAnchor?.title ?? null,
      activeEchoCaption: this.activeAnchor?.echoCaption ?? null,
      playerControlPreserved: true,
    };
  }

  public reset(): void {
    this.experiencedSet.clear();
    this.activeAnchor = null;
    this.activeElapsedSec = 0;
    this.nearbyAnchor = null;
    this.nearbyShimmer = 0;
  }
}
