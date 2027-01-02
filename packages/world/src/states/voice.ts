import type { Sound } from "../street/sound";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const SECONDS = 3;

/**
 * What one hears of the water: a thin stream while the lake fills, a deep crash when the wall breaks, and then the river
 * that goes on, far softer. Made on the spot from noise, and it goes quiet together with everything else of the game.
 */
export class Voice {
  readonly #sound: Pick<Sound, "mixer">;
  #on?: {
    context: AudioContext;
    all: GainNode;
    stream: GainNode;
    river: GainNode;
    source: AudioBufferSourceNode;
  };
  #crashed = false;

  constructor(sound: Pick<Sound, "mixer">) {
    this.#sound = sound;
  }
  #begin() {
    const mixer = this.#sound.mixer;
    if (!mixer || this.#on?.context === mixer.context) return this.#on;
    const c = mixer.context;
    const buffer = c.createBuffer(1, c.sampleRate * SECONDS, c.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The end of it goes over into its beginning, so that one doesn't hear it go round.
    const over = Math.round(c.sampleRate * 0.2);
    for (let i = 0; i < over; i++) {
      const k = i / over;
      const j = d.length - over + i;
      d[j] = (d[j] ?? 0) * Math.sqrt(1 - k) + (d[i] ?? 0) * Math.sqrt(k);
    }
    const source = new AudioBufferSourceNode(c, { buffer, loop: true, loopStart: 0.2, loopEnd: SECONDS });
    const all = new GainNode(c, { gain: 1 });
    const stream = new GainNode(c, { gain: 0 });
    const river = new GainNode(c, { gain: 0 });
    source.connect(new BiquadFilterNode(c, { type: "bandpass", frequency: 1900, Q: 0.7 })).connect(stream);
    source.connect(new BiquadFilterNode(c, { type: "lowpass", frequency: 620, Q: 0.3 })).connect(river);
    stream.connect(all);
    river.connect(all);
    all.connect(mixer.out);
    source.start();
    this.#on = { context: c, all, stream, river, source };
    return this.#on;
  }
  /** `runs`: how much water comes down, from 0 to 1. `broke`: how many seconds ago the wall broke, or less than 0. */
  step(runs: number, broke: number) {
    const loud = broke >= 0;
    // Nothing is made for a valley where no water was heard yet.
    if (!this.#on && !loud && runs <= 0) return;
    const on = this.#begin();
    if (!on) return;
    const t = on.context.currentTime;
    on.stream.gain.setTargetAtTime(loud ? 0.02 : 0.05 * clamp(runs * 3), t, 0.25);
    // A flood comes at once, and sinks for some seconds to a river that doesn't get in the way of anything.
    const now = loud ? 0.1 + 0.55 * Math.exp(-Math.max(0, broke - 0.5) / 1.6) : 0;
    on.river.gain.setTargetAtTime(now, t, loud ? 0.07 : 0.5);
    if (loud && !this.#crashed && broke < 1) this.#crash(on.context, on.all, t);
    this.#crashed = loud;
  }
  /** Stones that hit one another as they fall, each a little later and softer. */
  #crash(c: AudioContext, out: AudioNode, t: number) {
    for (let i = 0; i < 9; i++) {
      const at = t + 0.05 + i * 0.11 + Math.random() * 0.07;
      const low = 52 + Math.random() * 60;
      const tone = new OscillatorNode(c, { type: "triangle", frequency: low * 1.7 });
      const gain = new GainNode(c, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.3 * 0.82 ** i, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
      tone.frequency.setValueAtTime(low * 1.7, at);
      tone.frequency.exponentialRampToValueAtTime(low, at + 0.2);
      tone.connect(gain).connect(out);
      tone.start(at);
      tone.stop(at + 0.4);
    }
  }
  dispose() {
    const on = this.#on;
    this.#on = undefined;
    if (!on) return;
    on.all.gain.setTargetAtTime(0, on.context.currentTime, 0.02);
    on.source.stop(on.context.currentTime + 0.2);
  }
}
