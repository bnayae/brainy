/**
 * The song of a canary, made on the spot: every note is a short whistle that bends and trembles, high above the voices of
 * people. Nobody's recording is played.
 */
export class Song {
  readonly #mixer: () => { context: AudioContext; out: AudioNode } | null;
  #n = 0;
  constructor(mixer: () => { context: AudioContext; out: AudioNode } | null) {
    this.#mixer = mixer;
  }
  /** One note. `much`: how strong she is, from 0 to 1. */
  note(much = 1) {
    const m = this.#mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime + 0.01;
    const tune = [3150, 3720, 3420, 4180, 3900, 3300, 4450, 3980];
    const f = (tune[this.#n++ % tune.length] as number) * (0.86 + 0.14 * much);
    const long = 0.2 + 0.05 * much;
    const loud = 0.05 + 0.13 * much;
    const voice = new OscillatorNode(c, { type: "sine", frequency: f });
    voice.frequency.setValueAtTime(f * 0.88, t);
    voice.frequency.exponentialRampToValueAtTime(f * 1.13, t + long * 0.28);
    voice.frequency.exponentialRampToValueAtTime(f * (0.84 + 0.12 * much), t + long);
    const shake = new OscillatorNode(c, { frequency: 27 + 8 * much });
    const wide = new GainNode(c, { gain: f * 0.035 * much });
    shake.connect(wide).connect(voice.frequency);
    const over = new OscillatorNode(c, { type: "sine", frequency: f * 2 });
    const thin = new GainNode(c, { gain: 0.16 });
    const gain = new GainNode(c, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(loud, t + 0.022);
    gain.gain.setValueAtTime(loud, t + long * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0006, t + long + 0.05);
    // The hall answers, twice and softly.
    const hall = new DelayNode(c, { delayTime: 0.19, maxDelayTime: 1 });
    const back = new GainNode(c, { gain: 0.24 });
    const dull = new BiquadFilterNode(c, { type: "lowpass", frequency: 2600 });
    voice.connect(gain);
    over.connect(thin).connect(gain);
    gain.connect(out);
    gain.connect(hall).connect(dull).connect(back).connect(out);
    back.connect(hall);
    for (const o of [voice, shake, over]) {
      o.start(t);
      o.stop(t + long + 0.1);
    }
    voice.onended = () => setTimeout(() => back.disconnect(), 900);
  }
  /** A note that she can't hold: it starts, trembles, breaks off and slides down, with hardly any breath after it. */
  crack(much = 1) {
    const m = this.#mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime + 0.01;
    for (const [at, f, long, loud] of [
      [0, 3050, 0.13, 0.085],
      [0.17, 2350, 0.07, 0.05],
      [0.27, 1900, 0.16, 0.03],
    ] as const) {
      const voice = new OscillatorNode(c, { type: "triangle", frequency: f });
      voice.frequency.setValueAtTime(f, t + at);
      voice.frequency.exponentialRampToValueAtTime(f * 0.72, t + at + long);
      const shake = new OscillatorNode(c, { type: "square", frequency: 46 });
      const wide = new GainNode(c, { gain: f * 0.06 });
      shake.connect(wide).connect(voice.frequency);
      const gain = new GainNode(c, { gain: 0 });
      gain.gain.setValueAtTime(0, t + at);
      gain.gain.linearRampToValueAtTime(loud * much, t + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0004, t + at + long);
      voice.connect(gain).connect(out);
      for (const o of [voice, shake]) {
        o.start(t + at);
        o.stop(t + at + long + 0.02);
      }
    }
  }
  /** Whoever carries her hums to her, much lower than she sings. */
  hum() {
    const m = this.#mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime + 0.01;
    const f = [392, 440, 523][this.#hums++ % 3] as number;
    const voice = new OscillatorNode(c, { type: "triangle", frequency: f });
    const gain = new GainNode(c, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.46);
    voice.connect(gain).connect(out);
    voice.start(t);
    voice.stop(t + 0.5);
  }
  #hums = 0;
  /** Something light and soft comes down on wood. */
  thud() {
    const m = this.#mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime + 0.01;
    const low = new OscillatorNode(c, { type: "sine", frequency: 190 });
    low.frequency.setValueAtTime(190, t);
    low.frequency.exponentialRampToValueAtTime(85, t + 0.12);
    const gain = new GainNode(c, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.2);
    low.connect(gain).connect(out);
    low.start(t);
    low.stop(t + 0.22);
  }
  /** Air that goes by, for so many seconds. */
  rush(long = 2.4, much = 1) {
    const m = this.#mixer();
    if (!m) return;
    const { context: c, out } = m;
    const t = c.currentTime;
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const air = new AudioBufferSourceNode(c, { buffer: n, loop: true });
    const band = new BiquadFilterNode(c, { type: "bandpass", frequency: 240, Q: 0.7 });
    band.frequency.setValueAtTime(200, t);
    band.frequency.exponentialRampToValueAtTime(620, t + long * 0.45);
    band.frequency.exponentialRampToValueAtTime(230, t + long);
    const gain = new GainNode(c, { gain: 0 });
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.16 * much, t + long * 0.35);
    gain.gain.linearRampToValueAtTime(0.0001, t + long);
    air.connect(band).connect(gain).connect(out);
    air.start(t);
    air.stop(t + long + 0.05);
  }
}
