export class CoastalAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private seaGain: GainNode | null = null;
  private seaFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private hearthGain: GainNode | null = null;
  private crackleTimer: number | null = null;
  private stormLevel = 0.34;
  private seaLevel = 0.34;
  private windGust = 1.0;
  private hearthLevel = 0;
  private generatorOsc: OscillatorNode | null = null;
  private generatorGain: GainNode | null = null;
  private muted = false;
  private initialized = false;

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);

      const bufferSize = this.ctx.sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.4;
      }

      const seaSource = this.ctx.createBufferSource();
      seaSource.buffer = noiseBuffer;
      seaSource.loop = true;

      const seaFilter = this.ctx.createBiquadFilter();
      seaFilter.type = 'lowpass';
      seaFilter.frequency.value = 340;
      this.seaFilter = seaFilter;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.095;
      lfoGain.gain.value = 0.04;
      lfo.connect(lfoGain);

      this.seaGain = this.ctx.createGain();
      this.seaGain.gain.value = 0.12;
      lfoGain.connect(this.seaGain.gain);

      seaSource.connect(seaFilter);
      seaFilter.connect(this.seaGain);
      this.seaGain.connect(this.masterGain);

      seaSource.start();
      lfo.start();

      // Softened pink-ish rain bed (less harsh hiss on phone speakers than raw white noise)
      const rainBufferSize = this.ctx.sampleRate * 3;
      const rainBuffer = this.ctx.createBuffer(1, rainBufferSize, this.ctx.sampleRate);
      const rainData = rainBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < rainBufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        rainData[i] = (b0 + b1 + b2 + white * 0.14) * 1.15;
      }
      const rainSource = this.ctx.createBufferSource();
      rainSource.buffer = rainBuffer;
      rainSource.loop = true;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1350;
      rainFilter.Q.value = 0.62;
      this.rainFilter = rainFilter;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.025;
      rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSource.start();

      // Dedicated low howling coastal wind bed modulated smoothly by visual wind gusts
      const windSource = this.ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.45;
      this.windFilter = windFilter;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.015;
      windSource.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSource.start();

      // Warm low stove hearth hum inside Melahat's safe haven
      const hearthOsc = this.ctx.createOscillator();
      hearthOsc.type = 'triangle';
      hearthOsc.frequency.value = 68;
      const hearthFilter = this.ctx.createBiquadFilter();
      hearthFilter.type = 'lowpass';
      hearthFilter.frequency.value = 180;
      this.hearthGain = this.ctx.createGain();
      this.hearthGain.gain.value = 0.0;
      hearthOsc.connect(hearthFilter);
      hearthFilter.connect(this.hearthGain);
      this.hearthGain.connect(this.masterGain);
      hearthOsc.start();

      // Gentle occasional wood-stove crackle while inside the safe haven
      this.crackleTimer = window.setInterval(() => {
        if (this.hearthLevel > 0.25 && !this.muted && this.ctx?.state === 'running') {
          this.playStoveCrackle();
        }
      }, 950);

      this.initialized = true;
      this.setAtmosphereMix(this.stormLevel, this.hearthLevel, this.seaLevel);
    } catch {
      // Ignore audio failures on restricted devices
    }
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.48, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setAtmosphereMix(
    stormLevel: number,
    hearthLevel: number,
    seaLevelOverride?: number,
    windGustOverride?: number,
  ): void {
    this.stormLevel = Math.min(1, Math.max(0, stormLevel));
    this.seaLevel = Math.min(1, Math.max(0, seaLevelOverride ?? stormLevel));
    this.hearthLevel = Math.min(1, Math.max(0, hearthLevel));
    this.windGust = Math.min(2.6, Math.max(0.45, windGustOverride ?? 1.0));
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const gustNorm = (this.windGust - 0.45) / 2.15;
    if (this.seaGain) {
      this.seaGain.gain.setTargetAtTime(0.032 + this.seaLevel * 0.215, now, 0.3);
    }
    if (this.seaFilter) {
      // Muffle distant sea roar naturally inland and inside Melahat's house
      this.seaFilter.frequency.setTargetAtTime(155 + this.seaLevel * 410 + gustNorm * 45, now, 0.32);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(this.stormLevel * 0.088, now, 0.28);
    }
    if (this.rainFilter) {
      this.rainFilter.frequency.setTargetAtTime(1180 + this.stormLevel * 380, now, 0.32);
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(this.stormLevel * (0.042 + gustNorm * 0.058), now, 0.36);
    }
    if (this.windFilter) {
      this.windFilter.frequency.setTargetAtTime(240 + gustNorm * 280, now, 0.4);
    }
    if (this.hearthGain) {
      this.hearthGain.gain.setTargetAtTime(this.hearthLevel * 0.055, now, 0.3);
    }
  }

  private playStoveCrackle(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    if (Math.random() > 0.55) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(900 + Math.random() * 1400, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.028);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.018 * this.hearthLevel, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  playStormThunderSoft(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 1.6);
    filter.type = 'lowpass';
    filter.frequency.value = 115;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.0);
  }

  /** Low stressed hull-timber groan used sparingly during the storm sinking beat. */
  playStormCreakSoft(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const base = 78 + Math.random() * 28;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.62, now + 0.42);
    osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + 0.72);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240 + Math.random() * 90, now);
    filter.Q.value = 3.6;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.042, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  /** Subtle damp iron mooring ring / cleat rattle during peak storm pitch. */
  playMetalRiggingClink(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    oscA.type = 'triangle';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(520 + Math.random() * 110, now);
    oscB.frequency.setValueAtTime(845 + Math.random() * 160, now);
    filter.type = 'bandpass';
    filter.frequency.value = 760;
    filter.Q.value = 2.4;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 0.26);
    oscB.stop(now + 0.26);
  }

  /** Faint distant coastal seagull call echoing across the bay after the storm subsides. */
  playDistantGullSoft(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const triggerCry = (offset: number, startHz: number, peakHz: number, endHz: number, dur: number, peakGain: number) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startHz, t);
      osc.frequency.exponentialRampToValueAtTime(peakHz, t + dur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(endHz, t + dur);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((startHz + peakHz) * 0.5, t);
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(peakGain, t + dur * 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    };
    triggerCry(0, 1480 + Math.random() * 140, 1860 + Math.random() * 180, 1260, 0.56, 0.018);
    triggerCry(0.66, 1340 + Math.random() * 120, 1620 + Math.random() * 120, 1140, 0.42, 0.011);
  }

  playBreathSoft(gainScale = 1): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const scale = Math.max(0.15, Math.min(1, gainScale));
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.55);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.5);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045 * scale, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.55);
  }

  /** Weak involuntary human wake-up inhale followed by a slow tired exhale on the wet beach. */
  playAwakeningGaspSoft(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const triggerBreath = (
      offset: number,
      duration: number,
      startHz: number,
      endHz: number,
      peak: number,
    ) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const len = Math.max(128, Math.floor(this.ctx.sampleRate * duration));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.14 * w) / 1.14;
        data[i] = last * 1.9;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(startHz, t);
      filter.frequency.exponentialRampToValueAtTime(endHz, t + duration * 0.9);
      filter.Q.value = 1.9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peak, t + duration * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(t);
      src.stop(t + duration + 0.04);
    };

    // Short sharp gasp of cold air -> slight pause -> shaky exhale
    triggerBreath(0.0, 0.42, 320, 680, 0.072);
    triggerBreath(0.62, 0.88, 520, 210, 0.052);
  }

  playDoorToggle(opening: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Soft timber hinge creak
    const creak = this.ctx.createOscillator();
    const creakFilter = this.ctx.createBiquadFilter();
    const creakGain = this.ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(opening ? 195 : 235, now);
    creak.frequency.exponentialRampToValueAtTime(opening ? 268 : 168, now + 0.22);
    creakFilter.type = 'bandpass';
    creakFilter.frequency.setValueAtTime(opening ? 580 : 420, now);
    creakFilter.Q.value = 3.2;
    creakGain.gain.setValueAtTime(0.001, now);
    creakGain.gain.linearRampToValueAtTime(0.022, now + 0.05);
    creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    creak.connect(creakFilter);
    creakFilter.connect(creakGain);
    creakGain.connect(this.masterGain);
    creak.start(now);
    creak.stop(now + 0.26);

    // Distinct wooden frame thud / iron latch click on close (or latch unhook on open)
    const latch = this.ctx.createOscillator();
    const latchGain = this.ctx.createGain();
    const latchStart = opening ? now : now + 0.14;
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(opening ? 210 : 122, latchStart);
    latch.frequency.exponentialRampToValueAtTime(opening ? 95 : 46, latchStart + (opening ? 0.06 : 0.11));
    latchGain.gain.setValueAtTime(0.001, latchStart);
    latchGain.gain.linearRampToValueAtTime(opening ? 0.048 : 0.092, latchStart + 0.008);
    latchGain.gain.exponentialRampToValueAtTime(0.001, latchStart + (opening ? 0.075 : 0.13));
    latch.connect(latchGain);
    latchGain.connect(this.masterGain);
    latch.start(latchStart);
    latch.stop(latchStart + (opening ? 0.08 : 0.14));
  }

  playLanternWarmAwaken(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const body = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(196, now);
    body.frequency.exponentialRampToValueAtTime(261.63, now + 0.55);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(392, now + 0.08);
    overtone.frequency.exponentialRampToValueAtTime(329.63, now + 0.85);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    body.connect(gain);
    overtone.connect(gain);
    gain.connect(this.masterGain);
    body.start(now);
    overtone.start(now + 0.08);
    body.stop(now + 1.2);
    overtone.stop(now + 1.1);
  }

  playFootstep(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(105 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.075);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playWoodFootstep(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const body = this.ctx.createOscillator();
    const click = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(148 + Math.random() * 26, now);
    body.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    click.type = 'sine';
    click.frequency.setValueAtTime(340 + Math.random() * 60, now);
    click.frequency.exponentialRampToValueAtTime(135, now + 0.045);
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    gain.gain.setValueAtTime(0.068, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    body.connect(filter);
    click.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    body.start(now);
    click.start(now);
    body.stop(now + 0.1);
    click.stop(now + 0.06);
  }

  playNodeDiscovery(stepIndex: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const baseFreqs = [330, 392, 493.88];
    const freq = baseFreqs[stepIndex % baseFreqs.length];

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.15);
    osc2.stop(now + 1.15);
  }

  playGeneratorStart(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(220, now);
    click.frequency.exponentialRampToValueAtTime(80, now + 0.05);
    clickGain.gain.setValueAtTime(0.12, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    click.connect(clickGain);
    clickGain.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.07);

    this.stopGeneratorHum();
    const hum = this.ctx.createOscillator();
    const humFilter = this.ctx.createBiquadFilter();
    const humGain = this.ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(38, now);
    hum.frequency.exponentialRampToValueAtTime(58, now + 0.9);

    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(140, now);

    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.09, now + 0.5);

    hum.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(this.masterGain);
    hum.start(now);

    this.generatorOsc = hum;
    this.generatorGain = humGain;
  }

  playLampIgnite(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freqs = [261.63, 329.63, 392.0, 493.88];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.06);

      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.075, now + i * 0.06 + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 3.2);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + 3.3);
    }
  }

  playGeneratorFailClunk(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playSparkError(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playRelayConnect(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(280, now);
    click.frequency.exponentialRampToValueAtTime(120, now + 0.06);
    clickGain.gain.setValueAtTime(0.11, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    click.connect(clickGain);
    clickGain.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.08);

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(440, now + 0.05);
    chimeGain.gain.setValueAtTime(0.001, now + 0.05);
    chimeGain.gain.linearRampToValueAtTime(0.085, now + 0.09);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    chime.connect(chimeGain);
    chimeGain.connect(this.masterGain);
    chime.start(now + 0.05);
    chime.stop(now + 0.6);
  }

  playTraceRevealSoft(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(293.66, now);
    osc.frequency.exponentialRampToValueAtTime(349.23, now + 0.5);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  playLanternToggle(on: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Short mechanical brass latch click (higher crisp click on open, lower muted latch on close)
    const latch = this.ctx.createOscillator();
    const latchFilter = this.ctx.createBiquadFilter();
    const latchGain = this.ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(on ? 520 : 340, now);
    latch.frequency.exponentialRampToValueAtTime(on ? 190 : 115, now + 0.045);

    latchFilter.type = 'bandpass';
    latchFilter.frequency.setValueAtTime(on ? 950 : 620, now);
    latchFilter.Q.setValueAtTime(2.2, now);

    latchGain.gain.setValueAtTime(0.001, now);
    latchGain.gain.linearRampToValueAtTime(on ? 0.085 : 0.068, now + 0.005);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    latch.connect(latchFilter);
    latchFilter.connect(latchGain);
    latchGain.connect(this.masterGain);
    latch.start(now);
    latch.stop(now + 0.065);

    if (on) {
      // Soft subtle glass/warmth settle when the amber wick comes back up
      const settle = this.ctx.createOscillator();
      const settleGain = this.ctx.createGain();
      settle.type = 'sine';
      settle.frequency.setValueAtTime(220, now + 0.02);
      settle.frequency.exponentialRampToValueAtTime(261.63, now + 0.11);

      settleGain.gain.setValueAtTime(0.001, now + 0.02);
      settleGain.gain.linearRampToValueAtTime(0.026, now + 0.05);
      settleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      settle.connect(settleGain);
      settleGain.connect(this.masterGain);
      settle.start(now + 0.02);
      settle.stop(now + 0.15);
    }
  }

  /** Subtle restrained audio shift when Anı Feneri automatically moves between normal, trace, and memory modes. */
  playLanternModeShift(mode: 'normal' | 'trace' | 'memory'): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = mode === 'memory' ? 'sine' : 'triangle';
    const startFreq = mode === 'memory' ? 329.63 : mode === 'trace' ? 277.18 : 220;
    const endFreq = mode === 'memory' ? 392.0 : mode === 'trace' ? 293.66 : 196;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.24);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(mode === 'normal' ? 0.016 : 0.028, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playSpatialEcho(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Gentle low distant timber/water resonance fading softly over ~2.4s
    const body = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    body.type = 'sine';
    body.frequency.setValueAtTime(146.83, now);
    body.frequency.exponentialRampToValueAtTime(138.59, now + 2.2);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(220.0, now + 0.12);
    harmonic.frequency.exponentialRampToValueAtTime(207.65, now + 2.1);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 2.3);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.45);

    body.connect(filter);
    harmonic.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    body.start(now);
    harmonic.start(now + 0.12);
    body.stop(now + 2.5);
    harmonic.stop(now + 2.4);
  }

  playHumanReactionSoft(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 261.63]; // Calm descending D4 -> C4 sigh
    for (let i = 0; i < notes.length; i++) {
      const start = now + i * 0.22;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.042, start + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.1);
    }
  }

  stopGeneratorHum(): void {
    if (this.generatorOsc && this.generatorGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.generatorGain.gain.setTargetAtTime(0.001, now, 0.15);
      const oldOsc = this.generatorOsc;
      window.setTimeout(() => {
        try {
          oldOsc.stop();
        } catch {
          // Already stopped
        }
      }, 450);
    }
    this.generatorOsc = null;
    this.generatorGain = null;
  }

  dispose(): void {
    if (this.crackleTimer !== null) {
      window.clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
    this.stopGeneratorHum();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
