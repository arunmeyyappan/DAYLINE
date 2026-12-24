export type AmbienceKind =
  | 'off'
  | 'rain'
  | 'brown'
  | 'deep'
  | 'ocean'
  | 'fire'
  | 'night';

export const AMBIENCE_OPTIONS: Array<{
  value: AmbienceKind;
  label: string;
  hint: string;
}> = [
  { value: 'off', label: 'Off', hint: 'Silence' },
  { value: 'rain', label: 'Rain', hint: 'Soft rainfall' },
  { value: 'ocean', label: 'Ocean', hint: 'Slow rolling waves' },
  { value: 'fire', label: 'Fireplace', hint: 'Warm crackling glow' },
  { value: 'brown', label: 'Brown noise', hint: 'Warm low rumble' },
  { value: 'deep', label: 'Deep focus', hint: 'Low, steady pad' },
  { value: 'night', label: 'Night', hint: 'Quiet evening air' },
];

/**
 * Procedural ambience generated with the Web Audio API — no audio files, no
 * external requests. Everything is created lazily after a user gesture.
 */
class AmbienceEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private kind: AmbienceKind = 'off';
  private volume = 0.5;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    if (!this.context) {
      try {
        this.context = new Ctor();
        this.master = this.context.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.context.destination);
      } catch {
        this.context = null;
        this.master = null;
      }
    }
    return this.context;
  }

  private createNoiseBuffer(context: AudioContext, brown: boolean): AudioBuffer {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < length; index += 1) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[index] = last * 3.2;
      } else {
        data[index] = white;
      }
    }
    return buffer;
  }

  private stopNodes(): void {
    for (const node of this.nodes) {
      try {
        if (node instanceof AudioBufferSourceNode || node instanceof OscillatorNode) {
          node.stop();
        }
      } catch {
        // Node already stopped.
      }
      try {
        node.disconnect();
      } catch {
        // Already disconnected.
      }
    }
    this.nodes = [];
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.05);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  getKind(): AmbienceKind {
    return this.kind;
  }

  stop(): void {
    this.stopNodes();
    this.kind = 'off';
  }

  async play(kind: AmbienceKind): Promise<void> {
    if (kind === 'off') {
      this.stop();
      return;
    }
    const context = this.ensureContext();
    if (!context || !this.master) return;
    if (context.state === 'suspended') {
      try {
        await context.resume();
      } catch {
        // Autoplay restriction — the next tap will retry.
      }
    }
    this.stopNodes();
    this.kind = kind;

    if (kind === 'brown') {
      const source = context.createBufferSource();
      source.buffer = this.createNoiseBuffer(context, true);
      source.loop = true;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 520;
      const gain = context.createGain();
      gain.gain.value = 0.55;
      source.connect(lowpass).connect(gain).connect(this.master);
      source.start();
      this.nodes.push(source, lowpass, gain);
      return;
    }

    if (kind === 'rain') {
      const source = context.createBufferSource();
      source.buffer = this.createNoiseBuffer(context, false);
      source.loop = true;
      const highpass = context.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 700;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 5200;
      const gain = context.createGain();
      gain.gain.value = 0.22;
      // Gentle swell so the rain feels alive.
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.12;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.05;
      lfo.connect(lfoGain).connect(gain.gain);
      source.connect(highpass).connect(lowpass).connect(gain).connect(this.master);
      source.start();
      lfo.start();
      this.nodes.push(source, highpass, lowpass, gain, lfo, lfoGain);
      return;
    }

    if (kind === 'ocean') {
      const source = context.createBufferSource();
      source.buffer = this.createNoiseBuffer(context, true);
      source.loop = true;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 820;
      const gain = context.createGain();
      gain.gain.value = 0.42;
      // Slow, deep swell — roughly one wave every 14 seconds.
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.2;
      lfo.connect(lfoGain).connect(gain.gain);
      source.connect(lowpass).connect(gain).connect(this.master);
      source.start();
      lfo.start();
      this.nodes.push(source, lowpass, gain, lfo, lfoGain);
      return;
    }

    if (kind === 'fire') {
      const source = context.createBufferSource();
      source.buffer = this.createNoiseBuffer(context, true);
      source.loop = true;
      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 900;
      const gain = context.createGain();
      gain.gain.value = 0.45;
      const flicker = context.createOscillator();
      flicker.type = 'triangle';
      flicker.frequency.value = 1.7;
      const flickerGain = context.createGain();
      flickerGain.gain.value = 0.09;
      flicker.connect(flickerGain).connect(gain.gain);
      source.connect(lowpass).connect(gain).connect(this.master);
      source.start();
      flicker.start();
      this.nodes.push(source, lowpass, gain, flicker, flickerGain);

      // A faint high hiss for the crackle layer.
      const crackle = context.createBufferSource();
      crackle.buffer = this.createNoiseBuffer(context, false);
      crackle.loop = true;
      const highpass = context.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 2400;
      const crackleGain = context.createGain();
      crackleGain.gain.value = 0.035;
      crackle.connect(highpass).connect(crackleGain).connect(this.master);
      crackle.start();
      this.nodes.push(crackle, highpass, crackleGain);
      return;
    }

    if (kind === 'night') {
      const gain = context.createGain();
      gain.gain.value = 0.11;
      gain.connect(this.master);
      for (const frequency of [329.63, 493.88]) {
        const osc = context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        const oscGain = context.createGain();
        oscGain.gain.value = frequency > 400 ? 0.18 : 0.35;
        osc.connect(oscGain).connect(gain);
        osc.start();
        this.nodes.push(osc, oscGain);
      }
      const air = context.createBufferSource();
      air.buffer = this.createNoiseBuffer(context, false);
      air.loop = true;
      const bandpass = context.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 3200;
      bandpass.Q.value = 0.7;
      const airGain = context.createGain();
      airGain.gain.value = 0.035;
      const tremolo = context.createOscillator();
      tremolo.frequency.value = 5.5;
      const tremoloGain = context.createGain();
      tremoloGain.gain.value = 0.02;
      tremolo.connect(tremoloGain).connect(airGain.gain);
      air.connect(bandpass).connect(airGain).connect(this.master);
      air.start();
      tremolo.start();
      this.nodes.push(air, bandpass, airGain, tremolo, tremoloGain, gain);
      return;
    }

    // Deep focus: two soft, slightly detuned sine pads plus a low noise bed.
    const gain = context.createGain();
    gain.gain.value = 0.14;
    gain.connect(this.master);
    for (const frequency of [110, 164.81, 220.4]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const oscGain = context.createGain();
      oscGain.gain.value = frequency > 200 ? 0.22 : 0.45;
      osc.connect(oscGain).connect(gain);
      osc.start();
      this.nodes.push(osc, oscGain);
    }
    const noise = context.createBufferSource();
    noise.buffer = this.createNoiseBuffer(context, true);
    noise.loop = true;
    const noiseGain = context.createGain();
    noiseGain.gain.value = 0.25;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 300;
    noise.connect(lowpass).connect(noiseGain).connect(this.master);
    noise.start();
    this.nodes.push(noise, lowpass, noiseGain, gain);
  }

  /** A soft, short chime when a timer completes. Safe to call without a gesture. */
  chime(): void {
    const context = this.ensureContext();
    if (!context || !this.master) return;
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    const now = context.currentTime;
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const gain = context.createGain();
      const start = now + index * 0.16;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain).connect(context.destination);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  }
}

export const ambience = new AmbienceEngine();
