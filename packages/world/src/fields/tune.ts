/** Seconds that a field blooms for. */
export const SONG = 4.8;
const BEAT = 0.3;
/** Half steps from C. Our own: a small tune that goes up like a plant, another one each time. */
const tunes = [
  [0, 4, 7, 9, 7, 12, 9, 7, 9, 12, 16, 14, 12, 16, 19, 24],
  [7, 9, 12, 14, 12, 16, 14, 12, 9, 12, 14, 16, 19, 16, 19, 24],
  [12, 7, 9, 12, 16, 12, 14, 9, 12, 14, 16, 19, 21, 19, 16, 24],
];
const chords = [
  [0, 4, 7],
  [5, 9, 12],
  [7, 11, 14],
  [0, 7, 16],
];
const hz = (half: number) => 261.6 * 2 ** (half / 12);

/** Plucked strings and a little bell, made on the spot. Returns how to stop it. */
export function play(context: AudioContext, out: AudioNode, which: number): () => void {
  const t0 = context.currentTime + 0.3;
  const all = new GainNode(context, { gain: 0.5 });
  all.connect(out);
  const pluck = (f: number, at: number, loud: number, long = 0.7, type: OscillatorType = "triangle") => {
    const o = new OscillatorNode(context, { type, frequency: f });
    const g = new GainNode(context, { gain: 0 });
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0006, at + long);
    o.connect(g).connect(all);
    o.start(at);
    o.stop(at + long + 0.05);
  };
  (tunes[which % tunes.length] ?? []).forEach((n, i) => {
    pluck(hz(n), t0 + i * BEAT, 0.3, 0.9);
    pluck(hz(n + 12), t0 + i * BEAT, 0.07, 0.5, "sine");
  });
  chords.forEach((c, k) => {
    for (const beat of [0, 1.5, 3])
      c.forEach((n, i) => {
        pluck(hz(n - 12), t0 + (k * 4 + beat) * BEAT + i * 0.022, 0.13, 1.1);
      });
    pluck(hz((c[0] ?? 0) - 24), t0 + k * 4 * BEAT, 0.3, 1.2, "sine");
  });
  return () => {
    all.gain.setTargetAtTime(0, context.currentTime, 0.06);
    setTimeout(() => all.disconnect(), 500);
  };
}
