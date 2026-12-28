export type HouseId = 'locked_house' | 'house_north' | 'house_south' | 'house_west';

export interface HouseLightStageDef {
  id: HouseId;
  label: string;
  /** Delay in seconds after the street lamps turn on */
  startDelaySec: number;
  /** Ramp duration from dark to steady warm amber */
  rampDurationSec: number;
  /** Window-by-window sub-delay in seconds for natural interior switching */
  windowStaggerSec: number;
  /** Target steady emissive intensity multiplier */
  targetIntensity: number;
  /** Subtle seed for organic breathing & startup flicker */
  seed: number;
}

export const HOUSE_LIGHT_STAGES: readonly HouseLightStageDef[] = [
  {
    id: 'locked_house',
    label: 'Kilitli Ev',
    startDelaySec: 1.0,
    rampDurationSec: 1.4,
    windowStaggerSec: 0.34,
    targetIntensity: 1.35,
    seed: 1.2,
  },
  {
    id: 'house_north',
    label: 'Kuzey Evi',
    startDelaySec: 2.5,
    rampDurationSec: 1.25,
    windowStaggerSec: 0.38,
    targetIntensity: 1.22,
    seed: 2.7,
  },
  {
    id: 'house_south',
    label: 'Güney Evi',
    startDelaySec: 3.9,
    rampDurationSec: 1.25,
    windowStaggerSec: 0.42,
    targetIntensity: 1.18,
    seed: 4.1,
  },
  {
    id: 'house_west',
    label: 'Batı Evi',
    startDelaySec: 5.4,
    rampDurationSec: 1.35,
    windowStaggerSec: 0.36,
    targetIntensity: 1.25,
    seed: 5.8,
  },
] as const;

export interface HouseLightFrame {
  id: HouseId;
  /** Overall house power factor [0..1] */
  level: number;
  /** Scaled emissive intensity with natural breathing */
  intensity: number;
  /** Per-window factor [0..1] for up to 6 windows */
  windowLevels: number[];
}

export function computeHouseWindowFactor(
  elapsedSinceStreetLit: number,
  stage: HouseLightStageDef,
  windowIndex: number,
): number {
  const localT = elapsedSinceStreetLit - stage.startDelaySec - windowIndex * stage.windowStaggerSec;
  if (localT <= 0) return 0;

  const progress = Math.min(1, localT / stage.rampDurationSec);
  // Smooth ease-out curve
  const eased = 1 - Math.pow(1 - progress, 2.4);

  // Brief realistic warm-filament settle blink during the first 0.28s only
  if (localT < 0.28) {
    const dip = 0.72 + 0.28 * Math.sin(localT * 42 + stage.seed + windowIndex * 1.9);
    return Math.max(0, Math.min(1, eased * dip));
  }
  return Math.max(0, Math.min(1, eased));
}

export class HouseLightingSequence {
  private active = false;
  private elapsedSec = 0;
  private hydratedFull = false;

  public reset(): void {
    this.active = false;
    this.elapsedSec = 0;
    this.hydratedFull = false;
  }

  public start(): void {
    if (this.active) return;
    this.active = true;
    this.elapsedSec = 0;
  }

  public hydrateLit(): void {
    this.active = true;
    this.hydratedFull = true;
    this.elapsedSec = 20;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getElapsedSec(): number {
    return this.elapsedSec;
  }

  public update(dt: number): void {
    if (!this.active) return;
    this.elapsedSec = Math.min(3600, this.elapsedSec + Math.max(0, dt));
  }

  public isHouseZoneLit(): boolean {
    if (!this.active) return false;
    if (this.hydratedFull) return true;
    const hero = HOUSE_LIGHT_STAGES[0];
    return this.elapsedSec >= hero.startDelaySec + 0.35;
  }

  public evaluate(totalTimeSec: number, windowCounts: Record<HouseId, number>): HouseLightFrame[] {
    return HOUSE_LIGHT_STAGES.map((stage) => {
      const count = Math.max(1, windowCounts[stage.id] ?? 4);
      if (!this.active) {
        return {
          id: stage.id,
          level: 0,
          intensity: 0,
          windowLevels: new Array<number>(count).fill(0),
        };
      }

      const windowLevels: number[] = [];
      let sum = 0;
      for (let i = 0; i < count; i += 1) {
        const f = this.hydratedFull
          ? 1
          : computeHouseWindowFactor(this.elapsedSec, stage, i);
        windowLevels.push(f);
        sum += f;
      }
      const level = sum / count;
      const breath = 0.94 + 0.06 * Math.sin(totalTimeSec * 0.85 + stage.seed);
      return {
        id: stage.id,
        level,
        intensity: level * stage.targetIntensity * breath,
        windowLevels,
      };
    });
  }
}
