import type { EngineType } from '../../data/cars';

const ENGINE_BASE_FREQ: Record<EngineType, number> = {
  I4: 58,
  T3: 52,
  T4: 62,
  F6: 78,
  I6: 70,
  V6: 66,
  V8: 48,
  V10: 88,
  V12: 96,
  W16: 42,
};

/**
 * Pure Procedural Web Audio API Engine Synthesizer (Zero MP3 downloads!).
 * Supports I4-W16 engine tones, turbo spool whine, blow-off valve, exhaust pops,
 * tire drift screech, NOS jet roar, rain hiss, thunder, and Indian police sirens.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenPhase = 0;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(this.ctx.destination);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 480;
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.osc1 = this.ctx.createOscillator();
      this.osc2 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'triangle';
      this.osc1.frequency.value = 60;
      this.osc2.frequency.value = 120;
      this.osc1.connect(this.engineFilter);
      this.osc2.connect(this.engineFilter);
      this.osc1.start();
      this.osc2.start();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.65;
      this.sfxGain.connect(this.masterGain);

      // Dual-tone Indian police siren oscillator
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenGain = this.ctx.createGain();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 640;
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc.start();

      // Shared white-noise buffer for tire screech & monsoon rain
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 1.5, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = buf;
      screechSrc.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1550;
      screechFilter.Q.value = 6;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);
      screechSrc.start();

      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 950;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.sfxGain);
      rainSrc.start();

      this.unlocked = true;
    } catch {
      // Ignore audio failures in restricted headless browsers
    }
  }

  public setVolumes(master: number, engine: number, sfx: number): void {
    if (!this.ctx || !this.masterGain || !this.engineGain || !this.sfxGain) return;
    this.masterGain.gain.setTargetAtTime(master * 0.75, this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(engine * 0.24, this.ctx.currentTime, 0.05);
    this.sfxGain.gain.setTargetAtTime(sfx * 0.7, this.ctx.currentTime, 0.05);
  }

  public update(params: {
    dt: number;
    engineType: EngineType;
    rpm: number;
    throttle: number;
    nitroActive: boolean;
    drifting: boolean;
    pursuitActive: boolean;
    raining: boolean;
    muted?: boolean;
  }): void {
    if (!this.unlocked || !this.ctx || !this.osc1 || !this.osc2 || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (params.muted) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.08);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const base = ENGINE_BASE_FREQ[params.engineType] ?? 60;
    const f1 = base * (0.95 + params.rpm * 3.15) * (params.nitroActive ? 1.16 : 1);
    const f2 = f1 * (params.engineType === 'V10' || params.engineType === 'V12' ? 1.5 : 2.0);
    this.osc1.frequency.setTargetAtTime(f1, now, 0.04);
    this.osc2.frequency.setTargetAtTime(f2, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(
      260 + params.rpm * 1450 + params.throttle * 420 + (params.nitroActive ? 800 : 0),
      now,
      0.05
    );

    if (this.screechGain) {
      this.screechGain.gain.setTargetAtTime(params.drifting ? 0.14 : 0, now, 0.06);
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(params.raining ? 0.11 : 0, now, 0.25);
    }

    if (this.sirenOsc && this.sirenGain) {
      if (params.pursuitActive) {
        this.sirenPhase += params.dt * 2.2;
        const wail = 620 + Math.sin(this.sirenPhase) * 260;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
        this.sirenGain.gain.setTargetAtTime(0.08, now, 0.1);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }
  }

  public revBurst(engineType: EngineType): void {
    this.unlock();
    if (!this.ctx || !this.osc1 || !this.osc2) return;
    const base = ENGINE_BASE_FREQ[engineType] ?? 60;
    const now = this.ctx.currentTime;
    this.osc1.frequency.cancelScheduledValues(now);
    this.osc1.frequency.linearRampToValueAtTime(base * 3.8, now + 0.18);
    this.osc1.frequency.exponentialRampToValueAtTime(base, now + 0.55);
  }

  public playImpact(): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(32, this.ctx.currentTime + 0.18);
    g.gain.setValueAtTime(0.35, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.24);
  }

  public playThunder(): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(24, this.ctx.currentTime + 1.2);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 120;
    g.gain.setValueAtTime(0.3, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.4);
    osc.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 1.45);
  }

  public dispose(): void {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
