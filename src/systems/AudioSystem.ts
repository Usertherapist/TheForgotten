import { SaveSystem } from './SaveSystem';

export type MusicTheme = 'menu' | 'village' | 'castle' | 'boss' | 'victory' | 'none';

/**
 * Dark-Fantasy Cinematic Web Audio Synthesizer.
 * - Non-repetitive, haunting ambient soundscapes tailored to each map (Menu, Forest, Castle, Boss, Victory)
 * - Multi-variation visceral combat SFX (3 sword slash types, 3 impact types, scary enemy/player death tolls)
 */
class AudioSystemImpl {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private currentTheme: MusicTheme = 'none';
  private activeNodes: AudioNode[] = [];
  private timers: number[] = [];
  private musicVolume = 0.55;
  private sfxVolume = 0.75;

  constructor() {
    const s = SaveSystem.loadSettings();
    this.musicVolume = s.musicVolume;
    this.sfxVolume = s.sfxVolume;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.08);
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

    if (theme === 'menu') {
      // Haunting cathedral drone + slow breathing dark pad + rare ghostly piano chime
      this.startDarkPad([65.41, 98.0, 155.56], 0.09, 320); // C2, G2, Eb3
      this.startWindLayer(0.038, 280, 3.0);
      this.scheduleOrganicChimes([261.63, 311.13, 392.0, 415.3, 293.66], 2600, 4800, 0.075, 'sine');
    } else if (theme === 'village') {
      // The Overgrown Wilds: eerie hollow forest drone + misty wind + sparse melancholic harp notes
      this.startDarkPad([73.42, 110.0, 174.61], 0.085, 380); // D2, A2, F3
      this.startWindLayer(0.048, 420, 2.2);
      this.scheduleOrganicChimes([293.66, 329.63, 349.23, 440.0, 523.25, 261.63], 1800, 3900, 0.07, 'triangle');
    } else if (theme === 'castle') {
      // The Crownless Keep: oppressive sub-bass + dissonant minor-second dark choir + distant iron bell tolls
      this.startDarkPad([55.0, 58.27, 82.41], 0.10, 260); // A1, Bb1 (dissonant!), E2
      this.startWindLayer(0.032, 210, 4.0);
      this.scheduleBellTolls([110.0, 130.81, 103.83], 4200, 7500, 0.11);
    } else if (theme === 'boss') {
      // The Sunken Forge (Iron Warden): ominous forge sub-rumble + heavy slow war-drum heartbeat + anvil clangs
      this.startDarkPad([48.99, 73.42, 103.83], 0.12, 300); // G1, D2, Ab2 (Phrygian menace)
      this.startWindLayer(0.045, 190, 2.5);
      this.scheduleBossHeartbeat();
      this.scheduleBellTolls([146.83, 155.56, 110.0], 3200, 5600, 0.10);
    } else if (theme === 'victory') {
      // Warm resolving dark-fantasy strings
      this.startDarkPad([146.83, 220.0, 277.18, 369.99], 0.08, 650);
      this.scheduleOrganicChimes([293.66, 369.99, 440.0, 587.33], 2200, 4000, 0.07, 'sine');
    }
  }

  private startDarkPad(freqs: number[], volume: number, cutoffHz: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 1.4;

    // Slow LFO gently breathing the filter cutoff so the drone feels alive and haunting
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = cutoffHz * 0.35;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.001, now);
    padGain.gain.linearRampToValueAtTime(volume, now + 2.2);

    filter.connect(padGain);
    padGain.connect(this.musicGain);
    this.activeNodes.push(lfo, lfoGain, filter, padGain);

    for (const f of freqs) {
      for (const detune of [-4, 4]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(now);
        this.activeNodes.push(osc);
      }
    }
  }

  private startWindLayer(level: number, freq: number, q: number): void {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.value = level;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start();
    this.activeNodes.push(noise, filter, gain);
  }

  private scheduleOrganicChimes(
    notes: number[],
    minMs: number,
    maxMs: number,
    vol: number,
    type: OscillatorType
  ): void {
    const theme = this.currentTheme;
    const trigger = () => {
      if (!this.ctx || !this.musicGain || this.currentTheme !== theme) return;
      const now = this.ctx.currentTime;
      const freq = notes[Math.floor(Math.random() * notes.length)];

      // Main note + soft delayed echo for cavernous atmosphere
      [0, 0.38].forEach((delay, idx) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const filt = this.ctx.createBiquadFilter();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + delay);
        filt.type = 'lowpass';
        filt.frequency.value = 1200;

        const peak = idx === 0 ? vol : vol * 0.42;
        g.gain.setValueAtTime(0.0005, now + delay);
        g.gain.exponentialRampToValueAtTime(peak, now + delay + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0004, now + delay + 2.8);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.musicGain);
        osc.start(now + delay);
        osc.stop(now + delay + 2.9);
      });

      const nextDelay = minMs + Math.random() * (maxMs - minMs);
      const id = window.setTimeout(trigger, nextDelay);
      this.timers.push(id);
    };

    const id = window.setTimeout(trigger, 900);
    this.timers.push(id);
  }

  private scheduleBellTolls(freqs: number[], minMs: number, maxMs: number, vol: number): void {
    const theme = this.currentTheme;
    const trigger = () => {
      if (!this.ctx || !this.musicGain || this.currentTheme !== theme) return;
      const now = this.ctx.currentTime;
      const base = freqs[Math.floor(Math.random() * freqs.length)];
      // Inharmonic metallic bell partials
      [1, 2.01, 2.76].forEach((mult, idx) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * mult, now);
        const amp = vol / (idx + 1);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(amp, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 3.6 - idx * 0.7);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 3.7);
      });
      const id = window.setTimeout(trigger, minMs + Math.random() * (maxMs - minMs));
      this.timers.push(id);
    };
    const id = window.setTimeout(trigger, 1400);
    this.timers.push(id);
  }

  private scheduleBossHeartbeat(): void {
    const theme = this.currentTheme;
    const beat = () => {
      if (!this.ctx || !this.musicGain || this.currentTheme !== theme) return;
      // Heavy double war-drum thump (lub-dub)
      this.playMusicThump(86, 36, 0.28, 0.22);
      const id2 = window.setTimeout(() => {
        if (this.currentTheme === theme) this.playMusicThump(72, 32, 0.34, 0.16);
      }, 310);
      this.timers.push(id2);
      const id = window.setTimeout(beat, 1380);
      this.timers.push(id);
    };
    const id = window.setTimeout(beat, 400);
    this.timers.push(id);
  }

  private playMusicThump(startF: number, endF: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  public stopMusic(): void {
    for (const id of this.timers) clearTimeout(id);
    this.timers = [];
    for (const n of this.activeNodes) {
      try {
        if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
          (n as AudioScheduledSourceNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];
  }

  // ---- Multi-Variation Scary & Visceral Combat SFX ----

  public playSword(attackVariant: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const variant = ((attackVariant - 1 + Math.floor(Math.random() * 2)) % 3) + 1;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // 1. Air-cleave filtered noise whoosh
    const dur = variant === 2 ? 0.22 : 0.16;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const env = Math.sin((i / ch.length) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = variant === 3 ? 3.2 : 1.8;
    const startHz = (variant === 1 ? 1100 : variant === 2 ? 780 : 1550) * pitchJitter;
    const endHz = (variant === 1 ? 240 : variant === 2 ? 160 : 340) * pitchJitter;
    filt.frequency.setValueAtTime(startHz, now);
    filt.frequency.exponentialRampToValueAtTime(endHz, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);

    // 2. Cold steel metallic blade ring
    this.playTone(
      (variant === 2 ? 520 : 880) * pitchJitter,
      (variant === 2 ? 180 : 320) * pitchJitter,
      0.14,
      'triangle',
      0.14
    );
  }

  public playHit(heavy = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const variant = Math.floor(Math.random() * 3);
    const jitter = 0.9 + Math.random() * 0.2;

    // Deep flesh/armor impact thud
    const baseF = (heavy ? 135 : 175 + variant * 22) * jitter;
    this.playTone(baseF, 42, heavy ? 0.22 : 0.14, 'sawtooth', heavy ? 0.42 : 0.32);

    // Sharp metallic armor clang overtone
    this.playTone((640 + variant * 140) * jitter, 210, 0.11, 'square', heavy ? 0.14 : 0.09);

    // Short visceral crunch noise burst
    const now = this.ctx.currentTime;
    const dur = heavy ? 0.12 : 0.08;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = heavy ? 900 : 1300;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.35 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playPlayerHurt(): void {
    this.unlock();
    // Visceral low bone-impact + eerie descending groan
    this.playTone(155, 48, 0.26, 'sawtooth', 0.38);
    this.playTone(260, 95, 0.22, 'triangle', 0.22);
  }

  public playEnemyDeath(): void {
    this.unlock();
    // Haunting ghostly descent + metallic armor collapse
    this.playTone(290, 52, 0.55, 'sawtooth', 0.24);
    this.playTone(460, 120, 0.45, 'triangle', 0.16);
    window.setTimeout(() => this.playTone(115, 44, 0.28, 'sine', 0.28), 120);
  }

  public playPlayerDeath(): void {
    this.unlock();
    // Deep Soulslike dark cathedral death toll + ominous sub-bass drop
    this.playTone(110, 38, 1.4, 'sawtooth', 0.32);
    this.playTone(220, 82, 1.2, 'sine', 0.28);
    this.playTone(303.6, 130, 0.9, 'triangle', 0.14); // dissonant partial
  }

  public playJump(): void {
    this.unlock();
    this.playTone(165, 310, 0.11, 'sine', 0.15);
  }

  public playDash(): void {
    this.unlock();
    // Crisp leather/gravel slide whoosh
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = 0.24;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(680, now);
    filt.frequency.exponentialRampToValueAtTime(220, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playShrine(): void {
    this.unlock();
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.005, 0.95, 'sine', 0.2), idx * 110);
    });
  }

  public playUiClick(): void {
    this.unlock();
    this.playTone(420, 260, 0.06, 'triangle', 0.14);
  }

  public playBossSweep(): void {
    this.unlock();
    // Massive heavy iron slam + dark metallic roar
    this.playTone(190, 42, 0.45, 'sawtooth', 0.4);
    this.playTone(95, 34, 0.5, 'sine', 0.36);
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
