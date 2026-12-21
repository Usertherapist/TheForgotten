import { SaveSystem } from './SaveSystem';

export type MusicTheme = 'menu' | 'village' | 'castle' | 'boss' | 'victory' | 'none';

/**
 * Procedural Web Audio API Dark-Fantasy Synthesizer (Option A: melancholic piano,
 * ethereal strings, cold wind ambience, oppressive castle drones, crisp combat SFX).
 * Zero external audio dependency required — works instantly offline & on mobile.
 */
class AudioSystemImpl {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private currentTheme: MusicTheme = 'none';
  private loopTimer: number | null = null;
  private windNode: AudioNode | null = null;
  private musicVolume = 0.55;
  private sfxVolume = 0.7;
  private stepIdx = 0;

  constructor() {
    const s = SaveSystem.loadSettings();
    this.musicVolume = s.musicVolume;
    this.sfxVolume = s.sfxVolume;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.sfxGain.gain.value = this.sfxVolume;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  public playTheme(theme: MusicTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.stopMusic();
    if (theme === 'none') return;
    this.unlock();
    if (!this.ctx || !this.musicGain) return;

    this.stepIdx = 0;
    this.startWindAmbience(theme === 'boss' ? 0.06 : 0.045);

    const sequences: Record<Exclude<MusicTheme, 'none'>, { tempoMs: number; notes: number[]; drone: number }> = {
      // D minor / Aeolian melancholic piano
      menu: { tempoMs: 920, notes: [293.66, 349.23, 440.0, 329.63, 261.63, 349.23, 392.0, 293.66], drone: 73.42 },
      village: { tempoMs: 780, notes: [293.66, 329.63, 349.23, 440.0, 392.0, 349.23, 329.63, 261.63], drone: 73.42 },
      castle: { tempoMs: 680, notes: [220.0, 261.63, 246.94, 196.0, 220.0, 311.13, 293.66, 174.61], drone: 55.0 },
      boss: { tempoMs: 280, notes: [146.83, 146.83, 174.61, 164.81, 146.83, 220.0, 207.65, 196.0], drone: 73.42 },
      victory: { tempoMs: 850, notes: [293.66, 369.99, 440.0, 587.33, 523.25, 440.0, 369.99, 440.0], drone: 146.83 },
    };

    const seq = sequences[theme];
    const tick = () => {
      if (!this.ctx || !this.musicGain || this.currentTheme !== theme) return;
      const now = this.ctx.currentTime;
      const freq = seq.notes[this.stepIdx % seq.notes.length];

      // Melancholic piano/bell voice
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = theme === 'boss' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(theme === 'boss' ? 900 : 1400, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(theme === 'boss' ? 0.14 : 0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (seq.tempoMs / 1000) * 1.9);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + (seq.tempoMs / 1000) * 2.0);

      // Low atmospheric drone every 4 beats
      if (this.stepIdx % 4 === 0) {
        const dOsc = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        dOsc.type = 'sine';
        dOsc.frequency.setValueAtTime(seq.drone, now);
        dGain.gain.setValueAtTime(0.001, now);
        dGain.gain.linearRampToValueAtTime(theme === 'castle' || theme === 'boss' ? 0.18 : 0.11, now + 0.4);
        dGain.gain.linearRampToValueAtTime(0.001, now + (seq.tempoMs / 1000) * 4.2);
        dOsc.connect(dGain);
        dGain.connect(this.musicGain);
        dOsc.start(now);
        dOsc.stop(now + (seq.tempoMs / 1000) * 4.3);
      }

      this.stepIdx++;
    };

    tick();
    this.loopTimer = window.setInterval(tick, seq.tempoMs);
  }

  private startWindAmbience(level: number): void {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.value = level;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start();
    this.windNode = noise;
  }

  public stopMusic(): void {
    if (this.loopTimer !== null) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.windNode) {
      try {
        (this.windNode as AudioBufferSourceNode).stop();
      } catch {
        // ignore
      }
      this.windNode = null;
    }
  }

  // ---- Crisp Synthesized SFX ----

  public playSword(comboStep: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Noise whoosh
    const dur = comboStep === 3 ? 0.24 : 0.14;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    const baseFreq = comboStep === 1 ? 900 : comboStep === 2 ? 1200 : 1650;
    filt.frequency.setValueAtTime(baseFreq, now);
    filt.frequency.exponentialRampToValueAtTime(260, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);

    // Subtle turquoise metallic ring on combo 3
    if (comboStep === 3) {
      this.playTone(620, 290, 0.22, 'triangle', 0.22);
    }
  }

  public playHit(heavy = false): void {
    this.unlock();
    this.playTone(heavy ? 140 : 210, 48, heavy ? 0.19 : 0.12, 'sawtooth', heavy ? 0.38 : 0.28);
  }

  public playPlayerHurt(): void {
    this.unlock();
    this.playTone(170, 62, 0.24, 'sawtooth', 0.35);
  }

  public playJump(): void {
    this.unlock();
    this.playTone(190, 380, 0.12, 'sine', 0.18);
  }

  public playDash(): void {
    this.unlock();
    this.playTone(520, 140, 0.15, 'triangle', 0.22);
  }

  public playShrine(): void {
    this.unlock();
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.01, 0.65, 'sine', 0.22), idx * 95);
    });
  }

  public playLorePickup(): void {
    this.unlock();
    this.playTone(523.25, 659.25, 0.3, 'triangle', 0.2);
    window.setTimeout(() => this.playTone(783.99, 783.99, 0.4, 'sine', 0.18), 110);
  }

  public playUiClick(): void {
    this.unlock();
    this.playTone(480, 320, 0.07, 'triangle', 0.16);
  }

  public playBossSweep(): void {
    this.unlock();
    this.playTone(280, 75, 0.35, 'sawtooth', 0.35);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}

export const AudioSystem = new AudioSystemImpl();
