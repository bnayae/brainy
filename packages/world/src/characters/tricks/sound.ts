/** Where the sounds go, or null while there is no sound. The street and the yard have one: see street/sound.ts. */
export type Mixer = () => { context: AudioContext; out: AudioNode } | null;

interface Shape {
  /** Where the pitch goes. */
  to?: number;
  /** Seconds until it begins, and until it is as loud as it gets. */
  at?: number;
  up?: number;
}

/** Each power has a sound of its own, made on the spot. */
export class Voice {
  mixer: Mixer = () => null;
  #noise: AudioBuffer | null = null;

  /** A clear note. `shake`: how many times a second it trembles. */
  tone(f: number, long: number, loud: number, o: Shape & { type?: OscillatorType; shake?: number } = {}) {
    const m = this.mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime + (o.at ?? 0);
    const s = new OscillatorNode(c, { type: o.type ?? "triangle", frequency: f });
    s.frequency.setValueAtTime(f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + long * 0.9);
    if (o.shake) {
      const shake = new OscillatorNode(c, { frequency: o.shake });
      shake.connect(new GainNode(c, { gain: f * 0.02 })).connect(s.frequency);
      shake.start(t);
      shake.stop(t + long);
    }
    s.connect(envelope(c, out, t, o.up ?? 0.008, long, loud));
    s.start(t);
    s.stop(t + long + 0.05);
  }
  /** Air, water and everything that has no note. A bigger `q` is a narrower sound. */
  puff(f: number, long: number, loud: number, o: Shape & { q?: number } = {}) {
    const m = this.mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime + (o.at ?? 0);
    if (!this.#noise) {
      this.#noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.#noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = new AudioBufferSourceNode(c, { buffer: this.#noise, loop: true });
    const band = new BiquadFilterNode(c, { type: "bandpass", frequency: f, Q: o.q ?? 0.9 });
    band.frequency.setValueAtTime(f, t);
    band.frequency.exponentialRampToValueAtTime(o.to ?? f, t + long);
    s.connect(band).connect(envelope(c, out, t, o.up ?? 0.02, long, loud * 2));
    s.start(t, Math.random());
    s.stop(t + long + 0.05);
  }
}
function envelope(c: AudioContext, out: AudioNode, t: number, up: number, long: number, loud: number) {
  const g = new GainNode(c, { gain: 0 });
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(loud, t + up);
  g.gain.exponentialRampToValueAtTime(0.0006, t + long);
  g.connect(out);
  return g;
}
