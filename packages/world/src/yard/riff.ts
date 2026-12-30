import { BEATS, CHORDS, LAST, song } from "../band/song";
import type { Hit } from "../instruments";
import { BEAT, BEFORE } from "./shine";

/** Half steps from the low E of a guitar. */
const roots: Record<(typeof CHORDS)[number], number> = { E: 0, G: 3, A: 5 };
/** How the chords are struck in every two beats: when, and for how long. */
const strums = [
  [0, 0.95],
  [1, 0.45],
  [1.5, 0.45],
] as const;
/** A tune over the chords, one note for each half beat of the second half. Another one each time. Our own. */
const tunes = [
  [24, 27, 29, 31, 34, 31, 29, 27, 29, 31, 34, 36],
  [36, 34, 31, 29, 31, 34, 31, 29, 27, 29, 27, 24],
  [24, 24, 31, 29, 27, 29, 31, 34, 36, 34, 36, 39],
];
const hz = (half: number) => 82.41 * 2 ** (half / 12);

/** A short piece of rock, made on the spot: a guitar with its amplifier, a bass and drums. Returns how to stop it. */
export function play(context: AudioContext, out: AudioNode, which: number): () => void {
  const t0 = context.currentTime + BEFORE;
  const at = (beat: number) => t0 + beat * BEAT;
  const all = new GainNode(context, { gain: 0.55 });
  all.connect(new DynamicsCompressorNode(context, { threshold: -14, ratio: 5 })).connect(out);

  // The amplifier: it bends the wave, and the cabinet takes the sharp edge off.
  const bend = new Float32Array(1024).map((_, i) => Math.tanh((i / 511.5 - 1) * 9) * 0.9);
  const drive = new WaveShaperNode(context, { curve: bend, oversample: "2x" });
  drive
    .connect(new BiquadFilterNode(context, { type: "highpass", frequency: 95 }))
    .connect(new BiquadFilterNode(context, { type: "peaking", frequency: 900, Q: 0.8, gain: 4 }))
    .connect(new BiquadFilterNode(context, { type: "lowpass", frequency: 4200, Q: 0.6 }))
    .connect(new GainNode(context, { gain: 0.2 }))
    .connect(all);
  const string = (
    f: number,
    from: number,
    long: number,
    gain: number,
    to: AudioNode,
    type: OscillatorType,
  ) => {
    const g = new GainNode(context, { gain: 0 });
    g.gain.setValueAtTime(0, from);
    g.gain.linearRampToValueAtTime(gain, from + 0.006);
    g.gain.exponentialRampToValueAtTime(gain * 0.45, from + long * 0.8);
    g.gain.linearRampToValueAtTime(0, from + long);
    g.connect(to);
    for (const off of [-4, 4]) {
      const o = new OscillatorNode(context, { type, frequency: f, detune: off });
      o.connect(g);
      o.start(from);
      o.stop(from + long + 0.02);
    }
  };
  const chord = (root: number, beat: number, long: number) => {
    for (const h of [0, 7, 12]) string(hz(root + h), at(beat), long * BEAT, 0.22, drive, "sawtooth");
    string(hz(root) / 2, at(beat), long * BEAT, 0.34, all, "triangle");
  };
  const noise = new AudioBuffer({ length: context.sampleRate, sampleRate: context.sampleRate });
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hiss = (beat: number, long: number, gain: number, type: BiquadFilterType, frequency: number) => {
    const g = new GainNode(context, { gain });
    g.gain.setValueAtTime(gain, at(beat));
    g.gain.exponentialRampToValueAtTime(0.0008, at(beat) + long);
    const s = new AudioBufferSourceNode(context, { buffer: noise });
    s.connect(new BiquadFilterNode(context, { type, frequency })).connect(g).connect(all);
    s.start(at(beat), Math.random() * 0.4);
    s.stop(at(beat) + long + 0.02);
  };
  const kick = (beat: number) => {
    const g = new GainNode(context, { gain: 0.95 });
    g.gain.setValueAtTime(0.95, at(beat));
    g.gain.exponentialRampToValueAtTime(0.001, at(beat) + 0.22);
    const o = new OscillatorNode(context, { type: "sine", frequency: 150 });
    o.frequency.setValueAtTime(150, at(beat));
    o.frequency.exponentialRampToValueAtTime(46, at(beat) + 0.11);
    o.connect(g).connect(all);
    o.start(at(beat));
    o.stop(at(beat) + 0.24);
  };
  const snare = (beat: number, gain = 0.42) => {
    hiss(beat, 0.17, gain, "bandpass", 1900);
    string(190, at(beat), 0.07, gain * 0.5, all, "triangle");
  };
  const tom = (beat: number, from: number, gain: number) => {
    const g = new GainNode(context, { gain });
    g.gain.setValueAtTime(gain, at(beat));
    g.gain.exponentialRampToValueAtTime(0.001, at(beat) + 0.26);
    const o = new OscillatorNode(context, { type: "sine", frequency: from });
    o.frequency.setValueAtTime(from, at(beat));
    o.frequency.exponentialRampToValueAtTime(from * 0.55, at(beat) + 0.2);
    o.connect(g).connect(all);
    o.start(at(beat));
    o.stop(at(beat) + 0.28);
  };
  // What the drummer hits is what is heard.
  const drum: Record<Hit, (beat: number, much: number) => void> = {
    kick: (b) => kick(b),
    snare: (b, much) => snare(b, 0.42 * much),
    tomR: (b, much) => tom(b, 230, 0.7 * much),
    tomL: (b, much) => tom(b, 175, 0.75 * much),
    floor: (b, much) => tom(b, 120, 0.85 * much),
    hat: (b, much) => hiss(b, 0.05, 0.13 * much, "highpass", 8500),
    ride: (b, much) => hiss(b, b === LAST ? 1.2 : 0.07, 0.13 * much, "highpass", 7500),
    crash: (b) => hiss(b, 1.5, 0.36, "highpass", 4800),
  };
  for (const { beat, what, much } of song.drums) drum[what](beat, much ?? 1);
  // The guitars and the bass, and the last chord that rings.
  CHORDS.forEach((name, i) => {
    const root = roots[name];
    if (i * 2 === LAST) chord(root, LAST, BEATS - LAST + 0.9);
    else for (const [on, long] of strums) chord(root, i * 2 + on, long);
    // The keys hold the chord high above.
    for (const h of [24, 31, 36]) string(hz(root + h), at(i * 2), 1.9 * BEAT, 0.028, all, "square");
  });
  (tunes[which % tunes.length] as number[]).forEach((h, i) => {
    string(hz(h), at(4 + i / 2), BEAT * 0.52, 0.17, drive, "sawtooth");
  });
  return () => {
    all.gain.setTargetAtTime(0, context.currentTime, 0.06);
    setTimeout(() => all.disconnect(), 500);
  };
}
