import type { Point2D } from './types';

/**
 * Exact, immutable 8-stage opening chapter sequence for Mahalle: Son Işık.
 * No 9th stage. Zero energy/battery/survival meters, zero timers/penalties.
 */
export const OPENING_STAGE_IDS = [
  'storm',
  'awakening',
  'memory_gap',
  'physical_state',
  'find_lantern',
  'discover_traces',
  'follow_light',
  'safe_haven',
] as const;

export type OpeningStageId = (typeof OPENING_STAGE_IDS)[number];

export const OPENING_STAGE_TITLES: Record<OpeningStageId, string> = {
  storm: 'Fırtına',
  awakening: 'Kıyıda Uyanış',
  memory_gap: 'Hafıza Boşluğu',
  physical_state: 'Fiziksel Durum',
  find_lantern: "Anı Feneri'ni Bulma",
  discover_traces: 'İzleri Keşfetme',
  follow_light: 'Işığa Yönelme',
  safe_haven: 'Güvenli Alan',
};

/** Coastal world anchor points (verified clear of all solid colliders) */
export const OPENING_WAKE_POS: Point2D = { x: 2.4, z: 7.4 };
export const OPENING_LANTERN_POS: Point2D = { x: 2.9, z: 4.35 };
export const OPENING_LANTERN_PICKUP_RADIUS = 2.65;
export const OPENING_TRACE_IDS = [
  'trace_opening_driftwood',
  'trace_opening_wet_steps',
  'trace_opening_porch_mud',
] as const;
export const OPENING_REQUIRED_TRACE_COUNT = 2;

export const MELAHAT_HOUSE_ID = 'house_south' as const;
export const MELAHAT_PORCH_LIGHT_POS: Point2D = { x: -10.1, z: 12.0 };
export const MELAHAT_STOVE_LOCAL_POS = { x: 1.35, z: -2.45 };
export const MELAHAT_FIGURE_WORLD_POS: Point2D = { x: -12.85, z: 10.35 };

export const OPENING_STORM_DURATION_SEC = 7.8;
export const OPENING_AWAKENING_DURATION_SEC = 9.4;
export const OPENING_MEMORY_GAP_DURATION_SEC = 3.8;
export const OPENING_PHYSICAL_BEAT_SEC = 3.4;

/**
 * Pure human eyelid opening curve (0 = fully shut, 1 = wide open) during first-person beach awakening.
 * Models two groggy blinks clearing salt water before focusing cleanly on the grounded taka wreck.
 */
export function evaluateAwakeningEyelids(progress01: number): {
  eyelidOpen: number;
  focusHazeIntensity: number;
} {
  const p = Math.max(0, Math.min(1, progress01));
  const smoothstep = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  let eyelidOpen = 0;
  if (p < 0.08) {
    // Still unconscious on wet sand
    eyelidOpen = 0;
  } else if (p < 0.2) {
    // First weak flutter half-open
    eyelidOpen = smoothstep(0.08, 0.2, p) * 0.42;
  } else if (p < 0.26) {
    // Heavy slow blink shut
    eyelidOpen = 0.42 * (1 - smoothstep(0.2, 0.26, p)) + 0.05 * smoothstep(0.2, 0.26, p);
  } else if (p < 0.37) {
    // Eyes struggle open wider while pushing up onto forearm
    eyelidOpen = 0.05 + smoothstep(0.26, 0.37, p) * 0.65;
  } else if (p < 0.42) {
    // Quick instinctive blink clearing salt spray
    eyelidOpen = 0.7 * (1 - smoothstep(0.37, 0.4, p)) + 0.14 * smoothstep(0.37, 0.4, p);
    if (p >= 0.4) {
      eyelidOpen = 0.14 + smoothstep(0.4, 0.42, p) * 0.72;
    }
  } else if (p < 0.56) {
    // Eyes settle open cleanly to spot the grounded taka wreck
    eyelidOpen = 0.86 + smoothstep(0.42, 0.56, p) * 0.14;
  } else {
    eyelidOpen = 1.0;
  }

  // Groggy salt-water haze fades in inverse proportion to wakefulness
  const wakeClear = smoothstep(0.12, 0.62, p);
  const focusHazeIntensity = Math.max(0, Math.min(1, (1 - wakeClear) * 0.85));

  return { eyelidOpen, focusHazeIntensity };
}

export interface OpeningChapterSnapshot {
  active: boolean;
  completed: boolean;
  stage: OpeningStageId;
  stageIndex: number; // 1..8
  stageTitle: string;
  stageCaption: string | null;
  /** 0..1 screen darkness / blackout veil (1 = deep blackout between storm & awakening) */
  screenVeilOpacity: number;
  /** 0..1 natural human eyelid opening (0 = shut eyelids, 1 = wide open) */
  eyelidOpen: number;
  /** 0..1 soft salt-water / groggy peripheral haze (zero backdrop-filter) */
  focusHazeIntensity: number;
  /** 0..1 subtle lightning glint intensity during storm stage */
  lightningFlash: number;
  /** 0..1 memory-gap edge haze intensity */
  memoryHazeIntensity: number;
  /** 0..1 physical fatigue/cold shiver intensity (visual & audio only; never penalizes progress) */
  coldIntensity: number;
  /** 0.52..1.0 natural movement speed multiplier (slow while recovering, 1.0 in safe haven) */
  movementSpeedFactor: number;
  /** 0..1 storm sound intensity (drops smoothly inside Melahat's house) */
  stormAudioLevel: number;
  /** 0..1 warm wood-stove sound intensity inside Melahat's house */
  hearthAudioLevel: number;
  /** 0..1 distant beacon glow emphasis for Melahat's doorway */
  beaconGlowLevel: number;
  /** Whether the player has picked up & warmed the dormant Anı Feneri */
  lanternFound: boolean;
  /** Whether the player can currently tap to pick up the dormant Anı Feneri */
  canPickUpLantern: boolean;
  /** Whether the player currently controls movement & camera */
  playerHasControl: boolean;
  /** Count of discovered opening physical traces (visual observation only) */
  shoreTracesObserved: number;
  requiredShoreTraces: number;
  /** Whether Melahat's warm welcome card is ready inside the safe haven */
  melahatPresent: boolean;
  melahatLine: string | null;
  /** Brief non-blocking skip affordance ONLY during initial storm/awakening cutscene beats */
  canSkipIntroBeat: boolean;
}

export interface OpeningUpdateInput {
  dt: number;
  playerPos: Point2D;
  playerMovedDist: number;
  insideMelahatHouse: boolean;
  nearMelahatPorch: boolean;
  observedShoreTraceIds: ReadonlySet<string>;
  /** True only while the discovered Anı Feneri is held and actively illuminating the shore. */
  lanternActive: boolean;
}

/**
 * Pure deterministic controller for the 8-stage playable opening chapter.
 * Zero energy/hunger/thirst/temperature management, zero death timers, zero penalties.
 */
export class OpeningChapterController {
  private active = false;
  private completed = false;
  private stage: OpeningStageId = 'storm';
  private stageElapsed = 0;
  private walkedDistSinceWake = 0;
  private lanternFound = false;
  private coldIntensity = 1.0;
  private speedFactor = 0.56;
  private stormAudioLevel = 0.0;
  private hearthAudioLevel = 0.0;
  private beaconGlowLevel = 0.25;
  private screenVeilOpacity = 0.0;
  private eyelidOpen = 1.0;
  private focusHazeIntensity = 0.0;
  private lightningFlash = 0.0;
  private memoryHazeIntensity = 0.0;
  private canPickUpLantern = false;
  private shoreTracesObserved = 0;
  private insideSafeHaven = false;
  private recoveryElapsed = 0;

  public startFresh(): void {
    this.active = true;
    this.completed = false;
    this.stage = 'storm';
    this.stageElapsed = 0;
    this.walkedDistSinceWake = 0;
    this.lanternFound = false;
    this.coldIntensity = 1.0;
    this.speedFactor = 0.56;
    this.stormAudioLevel = 1.0;
    this.hearthAudioLevel = 0.0;
    this.beaconGlowLevel = 0.12;
    this.screenVeilOpacity = 0.85;
    this.eyelidOpen = 1.0;
    this.focusHazeIntensity = 0.0;
    this.lightningFlash = 0.0;
    this.memoryHazeIntensity = 0.0;
    this.canPickUpLantern = false;
    this.shoreTracesObserved = 0;
    this.insideSafeHaven = false;
    this.recoveryElapsed = 0;
  }

  /** Marks opening as already completed (used for returning saves / resuming main street). */
  public markCompleted(): void {
    this.active = false;
    this.completed = true;
    this.stage = 'safe_haven';
    this.lanternFound = true;
    this.coldIntensity = 0.0;
    this.speedFactor = 1.0;
    this.stormAudioLevel = 0.22;
    this.hearthAudioLevel = 0.0;
    this.beaconGlowLevel = 0.45;
    this.screenVeilOpacity = 0.0;
    this.eyelidOpen = 1.0;
    this.focusHazeIntensity = 0.0;
    this.lightningFlash = 0.0;
    this.memoryHazeIntensity = 0.0;
    this.canPickUpLantern = false;
    this.insideSafeHaven = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isCompleted(): boolean {
    return this.completed;
  }

  public getStage(): OpeningStageId {
    return this.stage;
  }

  public getStageElapsed(): number {
    return this.stageElapsed;
  }

  public isLanternFound(): boolean {
    return this.lanternFound;
  }

  public hasPlayerControl(): boolean {
    if (!this.active) return true;
    return this.stage !== 'storm' && this.stage !== 'awakening';
  }

  /** Skips only the brief non-interactive storm/awakening beats straight into shore control. */
  public skipIntroBeat(): boolean {
    if (!this.active) return false;
    if (this.stage === 'storm' || this.stage === 'awakening') {
      this.stage = 'memory_gap';
      this.stageElapsed = 0;
      this.screenVeilOpacity = 0.14;
      this.eyelidOpen = 1.0;
      this.focusHazeIntensity = 0.0;
      this.lightningFlash = 0;
      this.memoryHazeIntensity = 0.65;
      this.stormAudioLevel = 0.72;
      this.beaconGlowLevel = 0.42;
      return true;
    }
    return false;
  }

  public pickUpLantern(playerPos: Point2D): boolean {
    if (!this.active || this.lanternFound || !this.hasPlayerControl()) return false;
    const dist = Math.hypot(
      playerPos.x - OPENING_LANTERN_POS.x,
      playerPos.z - OPENING_LANTERN_POS.z,
    );
    if (dist > OPENING_LANTERN_PICKUP_RADIUS) return false;

    this.lanternFound = true;
    this.canPickUpLantern = false;
    if (
      this.stage === 'memory_gap' ||
      this.stage === 'physical_state' ||
      this.stage === 'find_lantern'
    ) {
      this.stage = 'discover_traces';
      this.stageElapsed = 0;
      this.memoryHazeIntensity = 0.12;
      this.beaconGlowLevel = Math.max(this.beaconGlowLevel, 0.58);
    }
    return true;
  }

  /** Finishes the opening cleanly once the player has reached Melahat's house. */
  public finishOpening(): boolean {
    if (!this.active || this.stage !== 'safe_haven') return false;
    this.active = false;
    this.completed = true;
    this.coldIntensity = 0.0;
    this.speedFactor = 1.0;
    this.screenVeilOpacity = 0.0;
    this.eyelidOpen = 1.0;
    this.focusHazeIntensity = 0.0;
    this.memoryHazeIntensity = 0.0;
    this.lightningFlash = 0.0;
    return true;
  }

  public update(input: OpeningUpdateInput): void {
    const dt = Number.isFinite(input.dt) && input.dt > 0 ? Math.min(input.dt, 0.05) : 0;
    if (!this.active) {
      // Soft ambient house stove transition even after the opening chapter completes
      const targetHearth = input.insideMelahatHouse ? 0.85 : 0.0;
      const targetStorm = input.insideMelahatHouse ? 0.14 : 0.34;
      this.hearthAudioLevel += (targetHearth - this.hearthAudioLevel) * Math.min(1, dt * 2.5);
      this.stormAudioLevel += (targetStorm - this.stormAudioLevel) * Math.min(1, dt * 2.0);
      return;
    }

    this.stageElapsed += dt;
    this.insideSafeHaven = input.insideMelahatHouse;

    let observedCount = 0;
    for (const id of OPENING_TRACE_IDS) {
      if (input.observedShoreTraceIds.has(id)) observedCount += 1;
    }
    this.shoreTracesObserved = observedCount;

    if (this.hasPlayerControl()) {
      this.walkedDistSinceWake += Math.max(0, input.playerMovedDist);
      const distToLantern = Math.hypot(
        input.playerPos.x - OPENING_LANTERN_POS.x,
        input.playerPos.z - OPENING_LANTERN_POS.z,
      );
      this.canPickUpLantern = !this.lanternFound && distToLantern <= OPENING_LANTERN_PICKUP_RADIUS;
    } else {
      this.canPickUpLantern = false;
    }

    // State transitions following the exact 8-stage narrative arc
    if (this.stage === 'storm') {
      const p = Math.min(1, this.stageElapsed / OPENING_STORM_DURATION_SEC);
      // Open-sea storm fade-in -> wave battle -> deep blackout (1.0) masking seamless shore swap
      if (p < 0.16) {
        this.screenVeilOpacity = 0.92 * (1 - p / 0.16);
      } else if (p >= 0.8) {
        const fade = (p - 0.8) / 0.2;
        this.screenVeilOpacity = Math.min(1, fade * fade * (3 - 2 * fade));
      } else {
        this.screenVeilOpacity = 0.0;
      }
      this.eyelidOpen = 1.0;
      this.focusHazeIntensity = p >= 0.8 ? (p - 0.8) / 0.2 * 0.45 : 0.0;
      // Distant lightning illuminates the pitching 20 m taka silhouette during open-sea struggle
      const flashA = Math.exp(-Math.pow((p - 0.34) * 28, 2)) * 0.56;
      const flashB = Math.exp(-Math.pow((p - 0.62) * 24, 2)) * 0.68;
      const flashC = Math.exp(-Math.pow((p - 0.78) * 26, 2)) * 0.48;
      this.lightningFlash = Math.min(0.75, flashA + flashB + flashC);
      // Roaring sea peaks during wave struggle then muffles under darkness
      this.stormAudioLevel =
        p < 0.76 ? 0.92 + Math.sin(p * Math.PI) * 0.08 : 1.0 - ((p - 0.76) / 0.24) * 0.62;
      this.hearthAudioLevel = 0;
      this.coldIntensity = 1.0;
      this.speedFactor = 0.56;
      this.beaconGlowLevel = 0.12;
      this.memoryHazeIntensity = 0;

      if (this.stageElapsed >= OPENING_STORM_DURATION_SEC) {
        this.stage = 'awakening';
        this.stageElapsed = 0;
        this.screenVeilOpacity = 1.0;
        this.eyelidOpen = 0.0;
        this.focusHazeIntensity = 0.85;
        this.lightningFlash = 0;
      }
      return;
    }

    if (this.stage === 'awakening') {
      const p = Math.min(1, this.stageElapsed / OPENING_AWAKENING_DURATION_SEC);
      // First-person blackout lifts quickly as human eyelids begin to flutter open on wet sand
      this.screenVeilOpacity = p < 0.14 ? Math.max(0, 1 - p / 0.14) : 0;
      const eyes = evaluateAwakeningEyelids(p);
      this.eyelidOpen = eyes.eyelidOpen;
      this.focusHazeIntensity = eyes.focusHazeIntensity;
      this.lightningFlash = 0;
      // Muffled unconscious surf opens up clearly as player breathes and stands up
      this.stormAudioLevel = p < 0.25 ? 0.38 + (p / 0.25) * 0.26 : 0.64 + (p - 0.25) * 0.06;
      this.hearthAudioLevel = 0;
      this.coldIntensity = 0.98;
      this.speedFactor = 0.56;
      this.beaconGlowLevel = 0.24 + p * 0.18;
      this.memoryHazeIntensity = p < 0.52 ? 0.16 : 0.16 + ((p - 0.52) / 0.48) * 0.36;

      if (this.stageElapsed >= OPENING_AWAKENING_DURATION_SEC) {
        this.stage = 'memory_gap';
        this.stageElapsed = 0;
        this.screenVeilOpacity = 0;
        this.eyelidOpen = 1.0;
        this.focusHazeIntensity = 0.0;
        this.memoryHazeIntensity = 0.58;
      }
      return;
    }

    // Playable stages (player keeps uninterrupted control!)
    this.lightningFlash = 0;
    this.eyelidOpen = 1.0;
    this.focusHazeIntensity = Math.max(0, this.focusHazeIntensity - dt * 1.4);
    this.screenVeilOpacity = Math.max(0, this.screenVeilOpacity - dt * 1.4);

    if (this.stage === 'memory_gap') {
      this.memoryHazeIntensity = Math.max(
        0.18,
        0.68 * (1 - Math.min(1, this.stageElapsed / OPENING_MEMORY_GAP_DURATION_SEC) * 0.65),
      );
      if (
        this.stageElapsed >= OPENING_MEMORY_GAP_DURATION_SEC ||
        this.walkedDistSinceWake >= 2.1
      ) {
        this.stage = 'physical_state';
        this.stageElapsed = 0;
      }
    } else if (this.stage === 'physical_state') {
      this.memoryHazeIntensity = Math.max(0, this.memoryHazeIntensity - dt * 0.28);
      if (
        this.stageElapsed >= OPENING_PHYSICAL_BEAT_SEC ||
        this.canPickUpLantern ||
        this.walkedDistSinceWake >= 4.0
      ) {
        this.stage = 'find_lantern';
        this.stageElapsed = 0;
      }
    } else if (this.stage === 'find_lantern') {
      this.memoryHazeIntensity = Math.max(0, this.memoryHazeIntensity - dt * 0.35);
      // Naturally allow moving into Melahat's house even if player walks past the wreck
      if (this.lanternFound) {
        this.stage = 'discover_traces';
        this.stageElapsed = 0;
      }
    } else if (this.stage === 'discover_traces') {
      this.memoryHazeIntensity = 0;
      // Reaching the porch or entering the house must never silently skip the shore investigation.
      // The two traces count only after the player has drawn and activated the lantern.
      if (
        input.lanternActive &&
        this.shoreTracesObserved >= OPENING_REQUIRED_TRACE_COUNT
      ) {
        this.stage = input.insideMelahatHouse ? 'safe_haven' : 'follow_light';
        this.stageElapsed = 0;
      }
    } else if (this.stage === 'follow_light') {
      this.memoryHazeIntensity = 0;
      if (input.insideMelahatHouse) {
        this.stage = 'safe_haven';
        this.stageElapsed = 0;
      }
    } else if (this.stage === 'safe_haven') {
      this.memoryHazeIntensity = 0;
      if (input.insideMelahatHouse) {
        this.recoveryElapsed += dt;
      }
    }

    // Smooth physical recovery & atmosphere contrast (no penalty, no meters!)
    const targetCold =
      this.stage === 'safe_haven' && input.insideMelahatHouse
        ? Math.max(0, 0.35 - this.recoveryElapsed * 0.14)
        : this.stage === 'follow_light'
          ? 0.42
          : this.stage === 'discover_traces'
            ? 0.58
            : this.lanternFound
              ? 0.68
              : 0.92;
    this.coldIntensity += (targetCold - this.coldIntensity) * Math.min(1, dt * 1.4);

    const targetSpeed =
      this.stage === 'safe_haven' || input.insideMelahatHouse
        ? 1.0
        : this.stage === 'follow_light'
          ? 0.88
          : this.stage === 'discover_traces'
            ? 0.8
            : this.lanternFound
              ? 0.72
              : 0.58;
    this.speedFactor += (targetSpeed - this.speedFactor) * Math.min(1, dt * 1.8);

    const targetStormAudio = input.insideMelahatHouse
      ? 0.14
      : this.stage === 'safe_haven'
        ? 0.24
        : this.stage === 'follow_light'
          ? 0.44
          : 0.64;
    this.stormAudioLevel += (targetStormAudio - this.stormAudioLevel) * Math.min(1, dt * 1.8);

    const targetHearth = input.insideMelahatHouse ? 0.92 : input.nearMelahatPorch ? 0.24 : 0.0;
    this.hearthAudioLevel += (targetHearth - this.hearthAudioLevel) * Math.min(1, dt * 2.2);

    const targetBeacon =
      this.stage === 'follow_light' || this.stage === 'safe_haven'
        ? 1.0
        : this.stage === 'discover_traces'
          ? 0.78
          : this.lanternFound
            ? 0.62
            : 0.44;
    this.beaconGlowLevel += (targetBeacon - this.beaconGlowLevel) * Math.min(1, dt * 1.4);
  }

  private resolveCaption(): string | null {
    if (!this.active) return null;
    switch (this.stage) {
      case 'storm': {
        const p = Math.min(1, this.stageElapsed / OPENING_STORM_DURATION_SEC);
        if (p < 0.34) return 'Açık denizde fırtına… dalgalar yükseliyor.';
        if (p < 0.8) return 'Taka dev dalgalarla boğuşuyor…';
        return 'Sonra soğuk bir karanlık…';
      }
      case 'awakening': {
        const p = Math.min(1, this.stageElapsed / OPENING_AWAKENING_DURATION_SEC);
        if (p < 0.48) return 'Tuzlu su… nefes almak zor. Kumsalda gözlerin aralanıyor.';
        return 'Kayalıklarda… o büyük taka enkazı.';
      }
      case 'memory_gap':
        return 'Tekneye ve bu kıyıya dair hiçbir anı yok.';
      case 'physical_state':
        return 'Omuzlar üşüyor, adımlar ağır.';
      case 'find_lantern':
        return 'Enkazın yanında sönük bir pirinç fener duruyor.';
      case 'discover_traces':
        if (!this.lanternFound) return 'Enkazın yanındaki Anı Feneri’ni bul.';
        if (!this.canPickUpLantern && this.shoreTracesObserved === 0) {
          return 'Anı Feneri Cep’te. Envanterden eline alıp ışığını yak; kıyıdaki izler belirginleşecek.';
        }
        if (this.shoreTracesObserved < OPENING_REQUIRED_TRACE_COUNT) {
          return `Anı Feneri’nin ışığıyla kıyıdaki izleri incele (${this.shoreTracesObserved}/${OPENING_REQUIRED_TRACE_COUNT}).`;
        }
        return 'İzler birbirini takip ediyor. Sıcak ev ışığına giden patikayı izle.';
      case 'follow_light':
        return 'Patika yolun ucunda, soğuk geceden ayrı duran sıcak bir ev ışığı yanıyor.';
      case 'safe_haven':
        return null;
    }
  }

  public toSnapshot(): OpeningChapterSnapshot {
    const idx = OPENING_STAGE_IDS.indexOf(this.stage) + 1;
    return {
      active: this.active,
      completed: this.completed,
      stage: this.stage,
      stageIndex: idx,
      stageTitle: OPENING_STAGE_TITLES[this.stage],
      stageCaption: this.resolveCaption(),
      screenVeilOpacity: this.screenVeilOpacity,
      eyelidOpen: this.eyelidOpen,
      focusHazeIntensity: this.focusHazeIntensity,
      lightningFlash: this.lightningFlash,
      memoryHazeIntensity: this.memoryHazeIntensity,
      coldIntensity: this.coldIntensity,
      movementSpeedFactor: this.speedFactor,
      stormAudioLevel: this.stormAudioLevel,
      hearthAudioLevel: this.hearthAudioLevel,
      beaconGlowLevel: this.beaconGlowLevel,
      lanternFound: this.lanternFound,
      canPickUpLantern: this.canPickUpLantern,
      playerHasControl: this.hasPlayerControl(),
      shoreTracesObserved: this.shoreTracesObserved,
      requiredShoreTraces: OPENING_REQUIRED_TRACE_COUNT,
      melahatPresent: this.active && this.stage === 'safe_haven' && this.insideSafeHaven,
      melahatLine:
        this.active && this.stage === 'safe_haven' && this.insideSafeHaven
          ? 'Işıkta kaldın… Gel, sobanın yanına geç. Üşümüşsün.'
          : null,
      canSkipIntroBeat:
        this.active && (this.stage === 'storm' || this.stage === 'awakening'),
    };
  }
}

export function createInactiveOpeningSnapshot(completed = true): OpeningChapterSnapshot {
  const c = new OpeningChapterController();
  if (completed) c.markCompleted();
  return c.toSnapshot();
}
