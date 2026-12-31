// What is heard in a piece of music, as numbers: how loud it is, how strong the bass is, and when its beats fall.
// It brings nothing in, so the tool that cuts the clips (tools/music/cut.mjs) can use it as it is.

/** Numbers a second in what is kept of the loudness. */
export const RATE = 20;
/** Numbers a second while the beats are looked for. */
const FINE = 100;

export interface Heard {
  seconds: number;
  /** How loud it is, `RATE` times a second, from 0 to 1. 1 is the loudest of the piece. */
  loud: number[];
  /** The same for the bass and the big drum only. */
  low: number[];
  /** When the beats fall, in seconds. */
  beats: number[];
}

/** `samples` is the piece in one channel, and `rate` how many of them there are in a second. */
export function listen(samples: Float32Array, rate: number): Heard {
  const seconds = samples.length / rate;
  const { all, bands } = energy(samples, rate);
  return {
    seconds,
    loud: shrink(all, seconds),
    low: shrink(bands[0] as Float64Array, seconds),
    beats: beatsOf(bands),
  };
}

/** The energy of the whole and of three bands (low, middle and high), `FINE` times a second. */
function energy(samples: Float32Array, rate: number) {
  const n = Math.ceil((samples.length / rate) * FINE);
  const all = new Float64Array(n);
  const bands = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  const [a, b] = [150, 2500].map((f) => 1 - Math.exp((-2 * Math.PI * f) / rate)) as [number, number];
  let [l1, l2, m1, m2] = [0, 0, 0, 0];
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] as number;
    l1 += a * (x - l1);
    l2 += a * (l1 - l2);
    m1 += b * (x - m1);
    m2 += b * (m1 - m2);
    const at = Math.min(n - 1, Math.floor((i / rate) * FINE));
    [x, l2, m2 - l2, x - m2].forEach((v, k) => {
      const to = (k ? bands[k - 1] : all) as Float64Array;
      to[at] = (to[at] as number) + v * v;
    });
  }
  const one = rate / FINE;
  for (const e of [all, ...bands]) for (let i = 0; i < n; i++) e[i] = Math.sqrt((e[i] as number) / one);
  return { all, bands };
}

/** Fewer numbers, and the loudest is 1. A few single peaks don't make the rest look quiet. */
function shrink(e: Float64Array, seconds: number): number[] {
  const each = FINE / RATE;
  const out = Array.from({ length: Math.ceil(seconds * RATE) }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < each; k++) sum += (e[Math.min(e.length - 1, i * each + k)] as number) ** 2;
    return Math.sqrt(sum / each);
  });
  const most = [...out].sort((p, q) => p - q)[Math.floor(out.length * 0.98)] || 1;
  return out.map((v) => Math.min(1, v / most));
}

/** How much is new in every moment: a drum, or a chord that begins. */
function news(bands: Float64Array[]) {
  const n = (bands[0] as Float64Array).length;
  const out = new Float64Array(n);
  bands.forEach((e, k) => {
    const most = e.reduce((p, q) => Math.max(p, q), 0) || 1;
    // The big drum says the most about the beat.
    const weight = [1.6, 1, 0.7][k] as number;
    const at = (i: number) => Math.log(1 + (60 * (e[Math.max(0, i)] as number)) / most);
    for (let i = 1; i < n; i++)
      out[i] = (out[i] as number) + weight * Math.max(0, at(i) - Math.max(at(i - 1), at(i - 2)));
  });
  // Over what is usual around it, so that a quiet part has beats too.
  const wide = FINE / 2;
  let sum = 0;
  const mean = new Float64Array(n);
  for (let i = -wide; i < n; i++) {
    sum += (out[i + wide] ?? 0) - (out[i - wide - 1] ?? 0);
    if (i >= 0) mean[i] = sum / (2 * wide + 1);
  }
  const all = out.reduce((p, q) => p + q, 0) / n || 1;
  return out.map((v, i) => Math.max(0, v - (mean[i] as number)) / ((mean[i] as number) + all * 0.3));
}

/** The time between two beats, in steps of `FINE`: what repeats the most, and rather around 130 a minute. */
function step(on: Float64Array) {
  const same = (lag: number) => {
    let sum = 0;
    for (let i = lag; i < on.length; i++) sum += (on[i] as number) * (on[i - lag] as number);
    return sum / (on.length - lag);
  };
  const [least, most] = [Math.floor((60 / 185) * FINE), Math.ceil((60 / 75) * FINE)];
  const all = Array.from({ length: most * 4 + 4 }, (_, i) => (i > 10 && i < on.length / 2 ? same(i) : 0));
  let best = { lag: FINE / 2, much: -1 };
  // Between two whole steps too: four beats later a small mistake is seen.
  for (let lag = least; lag <= most; lag += 0.125) {
    const near = (x: number) => {
      const i = Math.floor(x);
      return (all[i] ?? 0) * (1 - (x - i)) + (all[i + 1] ?? 0) * (x - i);
    };
    const repeats = near(lag) + 0.7 * near(lag * 2) + 0.7 * near(lag * 4);
    const much = repeats * Math.exp(-0.5 * (Math.log2((lag * 130) / (60 * FINE)) / 0.7) ** 2);
    if (much > best.much) best = { lag, much };
  }
  return best.lag;
}

/** The beats: each about one step after the other, and as much as possible where something begins. */
function beatsOf(bands: Float64Array[]): number[] {
  const on = news(bands);
  const n = on.length;
  if (n < FINE * 2 || !on.some((v) => v > 0)) return [];
  const long = step(on);
  const [score, from] = [new Float64Array(n), new Int32Array(n).fill(-1)];
  // The hit is spread a little, so a beat that is one step off is still a beat.
  const hit = (i: number) => (on[i] ?? 0) + 0.5 * ((on[i - 1] ?? 0) + (on[i + 1] ?? 0));
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let k = Math.round(long * 0.6); k <= long * 1.6 && k <= i; k++) {
      const s = (score[i - k] as number) - 260 * Math.log(k / long) ** 2;
      if (s > best) {
        best = s;
        from[i] = i - k;
      }
    }
    score[i] = hit(i) + best;
  }
  let last = n - 1;
  for (let i = Math.max(0, n - Math.ceil(long)); i < n; i++)
    if ((score[i] as number) > (score[last] as number)) last = i;
  const out: number[] = [];
  for (let i = last; i >= 0; i = from[i] as number) out.unshift(i / FINE);
  return out;
}
