import { BEAT } from "./shine";

/** The notes of the low string, in half steps from E. Four bars, one chord each, and the last hit. */
const songs = [
  { chords: [0, 8, 3, 10], picks: [0, 1.5, 2, 3, 3.5], solo: [12, 15, 17, 15, 19, 17, 15, 12] },
  { chords: [0, 3, 5, 10], picks: [0, 0.5, 1.5, 2.5, 3], solo: [19, 17, 15, 17, 12, 15, 17, 22] },
  { chords: [0, 5, 8, 10], picks: [0, 1, 1.5, 2.5, 3.5], solo: [12, 12, 15, 17, 22, 19, 17, 15] },
];
const hz = (half: number) => 82.41 * 2 ** (half / 12);

/** A short piece of rock, made on the spot: a guitar with its amplifier, a bass and drums. Returns how to stop it. */
export function play(context: AudioContext, out: AudioNode, which: number): () => void {
  const song = songs[which % songs.length] as (typeof songs)[number];
  const t0 = context.currentTime + 0.05;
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
  song.chords.forEach((root, bar) => {
    song.picks.forEach((p, i) => {
      chord(root, bar * 4 + p, (song.picks[i + 1] ?? 4) - p - 0.06);
    });
    for (let b = 0; b < 4; b += 0.5) hiss(bar * 4 + b, b % 1 ? 0.05 : 0.08, 0.13, "highpass", 7500);
    kick(bar * 4);
    kick(bar * 4 + 1.5);
    kick(bar * 4 + 2);
    snare(bar * 4 + 1);
    snare(bar * 4 + 3);
  });
  // The last two bars have a tune over them, and the last beats run over the drums.
  song.solo.forEach((h, i) => {
    string(hz(h + 24), at(8 + i), BEAT * 0.95, 0.2, drive, "sawtooth");
  });
  for (let i = 0; i < 4; i++) snare(15 + i / 4, 0.24 + i * 0.06);
  hiss(0, 1.3, 0.3, "highpass", 5200);
  hiss(16, 1.9, 0.42, "highpass", 4600);
  kick(16);
  snare(16, 0.5);
  chord(0, 16, 3.6);
  return () => {
    all.gain.setTargetAtTime(0, context.currentTime, 0.06);
    setTimeout(() => all.disconnect(), 500);
  };
}
