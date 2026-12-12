/**
 * Procedural Web Audio: every sound is synthesized from oscillators and a
 * noise buffer, with no audio file. The context is created on the first user
 * gesture (browsers require it), sound starts muted and the preference is
 * persisted through the game state.
 */

export interface AudioDeps {
  initialEnabled: boolean;
  onToggle(enabled: boolean): void;
}

const MASTER_GAIN = 0.45;

export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSources: AudioScheduledSourceNode[] = [];
  private birdTimer = 0;
  private enabled: boolean;

  constructor(private readonly deps: AudioDeps) {
    this.enabled = deps.initialEnabled;
    const unlock = (): void => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.ensureContext();
      if (this.enabled) this.startAmbient();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.deps.onToggle(enabled);
    if (enabled) {
      this.ensureContext();
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
  }

  /** Creates (or resumes) the context; only a gesture may do this. */
  ensureContext(): AudioContext | null {
    if (!this.context) {
      const Ctor = window.AudioContext;
      if (!Ctor) return null;
      try {
        this.context = new Ctor();
      } catch {
        return null;
      }
      this.master = this.context.createGain();
      this.master.gain.value = MASTER_GAIN;
      this.master.connect(this.context.destination);
      this.noise = this.makeNoise(this.context, 1.2);
    }
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  private makeNoise(context: AudioContext, seconds: number): AudioBuffer {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    return buffer;
  }

  // ------------------------------------------------------------------ sfx

  /** Plays one named effect; unknown names are silent. */
  play(name: string): void {
    if (!this.enabled) return;
    const context = this.ensureContext();
    if (!context || !this.master) return;
    const now = context.currentTime;
    switch (name) {
      case 'chop':
        this.noiseBurst(now, 0.16, 900, 0.5);
        this.tone(now, 95, 0.18, 'sine', 0.32);
        break;
      case 'mine':
        this.tone(now, 740, 0.09, 'triangle', 0.22);
        this.tone(now + 0.03, 520, 0.16, 'triangle', 0.18);
        this.noiseBurst(now, 0.08, 2400, 0.22);
        break;
      case 'clink':
        this.tone(now, 1180, 0.07, 'square', 0.1);
        this.tone(now + 0.05, 880, 0.1, 'square', 0.07);
        break;
      case 'coin':
        this.tone(now, 988, 0.09, 'sine', 0.2);
        this.tone(now + 0.08, 1319, 0.14, 'sine', 0.18);
        break;
      case 'water':
        this.noiseBurst(now, 0.4, 1600, 0.28, 'bandpass');
        break;
      case 'pickup':
        this.tone(now, 660, 0.08, 'sine', 0.2);
        this.tone(now + 0.06, 990, 0.1, 'sine', 0.16);
        break;
      case 'eat':
        this.tone(now, 320, 0.06, 'square', 0.1);
        this.tone(now + 0.1, 280, 0.08, 'square', 0.1);
        break;
      case 'plant':
        this.tone(now, 330, 0.12, 'sine', 0.16);
        break;
      case 'till':
        this.noiseBurst(now, 0.14, 500, 0.3);
        this.tone(now, 120, 0.12, 'sine', 0.16);
        break;
      case 'place':
        this.tone(now, 220, 0.12, 'triangle', 0.22);
        this.noiseBurst(now, 0.1, 700, 0.2);
        break;
      case 'upgrade':
        [523, 659, 784, 1047].forEach((frequency, index) => this.tone(now + index * 0.09, frequency, 0.18, 'triangle', 0.18));
        break;
      case 'rest':
        this.tone(now, 392, 0.5, 'sine', 0.12);
        this.tone(now + 0.1, 523, 0.6, 'sine', 0.1);
        break;
      case 'footstep':
        this.noiseBurst(now, 0.05, 500, 0.08);
        break;
      default:
        break;
    }
  }

  private tone(start: number, frequency: number, duration: number, type: OscillatorType, gain: number): void {
    const context = this.context;
    if (!context || !this.master) return;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private noiseBurst(
    start: number,
    duration: number,
    cutoff: number,
    gain: number,
    type: BiquadFilterType = 'lowpass',
  ): void {
    const context = this.context;
    if (!context || !this.master || !this.noise) return;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(cutoff, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.4), start + duration);
    const env = context.createGain();
    env.gain.setValueAtTime(gain, start);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(env).connect(this.master);
    source.start(start, Math.random() * 0.4, duration + 0.05);
  }

  // -------------------------------------------------------------- ambience

  /** River hush plus occasional bird chirps, only while sound is on. */
  startAmbient(): void {
    const context = this.context;
    if (!context || !this.master || !this.enabled || this.ambientGain) return;
    const gain = context.createGain();
    gain.gain.value = 0.05;
    gain.connect(this.master);
    this.ambientGain = gain;

    if (this.noise) {
      const river = context.createBufferSource();
      river.buffer = this.noise;
      river.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      river.connect(filter).connect(gain);
      river.start();
      this.ambientSources.push(river);
    }

    const chirp = (): void => {
      if (!this.enabled || !this.context || !this.ambientGain) return;
      const now = this.context.currentTime;
      const base = 1800 + Math.random() * 1400;
      const osc = this.context.createOscillator();
      const env = this.context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + 0.16);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(env).connect(this.ambientGain);
      osc.start(now);
      osc.stop(now + 0.2);
      this.birdTimer = window.setTimeout(chirp, 2200 + Math.random() * 4200);
    };
    this.birdTimer = window.setTimeout(chirp, 1200);
  }

  stopAmbient(): void {
    window.clearTimeout(this.birdTimer);
    this.birdTimer = 0;
    for (const source of this.ambientSources) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    this.ambientSources = [];
    this.ambientGain?.disconnect();
    this.ambientGain = null;
  }

  dispose(): void {
    this.stopAmbient();
    void this.context?.close();
    this.context = null;
    this.master = null;
    this.noise = null;
  }
}
