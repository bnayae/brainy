import type { Stage, Word } from "./pair";

/** How much of what: two forms of the mouth, by their names. */
export type Mix = [form: string, much: number][];
/** The mouth at one moment of a word. */
export interface Now {
  mix: Mix;
  stage: number;
  /** How much air goes out now, and how much the throat hums. */
  blow: number;
  hum: number;
  meets: Stage["meets"];
  /** It doesn't move now. */
  still: boolean;
  /** What the air is like: how round and sharp, how open the way is, and how round the lips are. */
  flow: { sharp: number; open: number; round: number };
}
/** The end of a word when one looks slowly, and its first moment where it bursts: in the recording, and slowly. */
const TAIL = { real: 0.26, slow: 0.7 };
const BURST = { real: 0.03, slow: 0.07 };

type Clock = (readonly [real: number, slow: number])[];
const clocks = new WeakMap<Word, Clock>();
/** The two clocks of a word: the seconds of the recording, and of the slow look. */
function clockOf(w: Word): Clock {
  const old = clocks.get(w);
  if (old) return old;
  const out: [number, number][] = [];
  let s = 0;
  for (const { from, burst, slow } of w.stages) {
    out.push([from, s]);
    if (burst) out.push([from + BURST.real, s + BURST.slow]);
    s += slow;
  }
  out.push([w.end, s], [w.end + TAIL.real, s + TAIL.slow]);
  clocks.set(w, out);
  return out;
}
/** From one clock to the other. Outside of it both go on alike. */
function turn(clock: Clock, v: number, from: 0 | 1, to: 0 | 1): number {
  const [first, last] = [clock[0], clock.at(-1)] as [Clock[number], Clock[number]];
  // Slowly nothing is before the beginning.
  if (v <= first[from]) return first[to] + (from ? 0 : v - first[from]);
  for (let i = 1; i < clock.length; i++) {
    const [a, b] = [clock[i - 1], clock[i]] as [Clock[number], Clock[number]];
    if (v <= b[from]) return a[to] + ((b[to] - a[to]) * (v - a[from])) / (b[from] - a[from]);
  }
  return last[to] + (v - last[from]);
}
/** When it is in the recording, for a moment of the slow look. */
export const real = (w: Word, slow: number) => turn(clockOf(w), slow, 1, 0);
/** And the other way round. */
export const slowly = (w: Word, t: number) => turn(clockOf(w), t, 0, 1);
/** How long the slow look is, in seconds, and where the word itself ends in it. */
export const long = (w: Word) => clockOf(w).at(-1)?.[1] ?? 0;
export const ends = (w: Word) => clockOf(w).at(-2)?.[1] ?? 0;

export const stageAt = (w: Word, t: number) =>
  Math.max(
    0,
    w.stages.findLastIndex((s) => t >= s.from - 1e-4),
  );
export const keyStage = (w: Word) => w.stages.findIndex((s) => s.key);
/** The middle of the part where the two words differ, in the recording. */
export function keyTime(w: Word): number {
  const k = keyStage(w);
  const s = w.stages[k] as Stage;
  const to = w.stages[k + 1]?.from ?? w.end;
  const from = Math.max(s.from, -0.04);
  if (s.burst) return from + (to - from) * 0.55;
  return s.from < 0 ? Math.max(0, from) + Math.max(0, to) * 0.3 : (from + to) / 2;
}
/** The same place in the other word: the same part of it, and where the two differ its middle. */
export function same(a: Word, b: Word, t: number): number {
  const i = stageAt(a, t);
  if (i === keyStage(a) && a.stages.length !== b.stages.length) return keyTime(b);
  const j = Math.min(i, b.stages.length - 1);
  const [from, to] = [a.stages[i]?.from ?? 0, a.stages[i + 1]?.from ?? a.end];
  const [start, end] = [b.stages[j]?.from ?? 0, b.stages[j + 1]?.from ?? b.end];
  return start + Math.min(1, Math.max(0, (t - from) / (to - from))) * (end - start);
}

const ease = (a: number, b: number, v: number) => {
  const q = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
/** What the air is like in the forms that make a noise of it. */
const flows: Record<string, Now["flow"]> = {
  th: { sharp: 0, open: 0, round: 0 },
  s: { sharp: 0.34, open: 0, round: 0 },
  sh: { sharp: 0.68, open: 0, round: 0.7 },
  v: { sharp: 0.05, open: 0, round: 0 },
};
const plain: Now["flow"] = { sharp: 0.17, open: 0.55, round: 0.2 };

export function at(w: Word, t: number): Now {
  const { keys } = w;
  let i = 0;
  while (i < keys.length - 2 && t > (keys[i + 1]?.[0] ?? 0)) i++;
  const [[a, one], [b, two]] = [keys[i], keys[i + 1]] as [Word["keys"][number], Word["keys"][number]];
  const much = one === two ? 0 : ease(a, b, t);
  const stage = stageAt(w, t);
  const s = w.stages[stage] as Stage;
  const before = t < s.from;
  const after = t > w.end;
  // The first sound doesn't begin at once, and the last one fades.
  const comes = stage || !s.air ? 1 : ease(-0.1, 0.02, t);
  return {
    mix:
      much <= 0
        ? [[one, 1]]
        : much >= 1
          ? [[two, 1]]
          : [
              [one, 1 - much],
              [two, much],
            ],
    stage,
    blow: before ? 0 : s.air * comes * (1 - ease(w.end - 0.12, w.end, t)),
    hum: before || after ? 0 : (s.hum ?? 0),
    meets: after ? undefined : s.meets,
    still: one === two || t <= (keys[0]?.[0] ?? 0) || t >= (keys.at(-1)?.[0] ?? 0),
    flow: flows[t < (a + b) / 2 ? one : two] ?? plain,
  };
}

/** The parts of a word as they are written over its line: two that come one after another on the same letters are one. */
export function track(w: Word) {
  const all = long(w);
  const parts = w.stages.map((s, i) => ({
    on: s.on,
    stages: [i],
    from: slowly(w, s.from) / all,
    to: (i + 1 < w.stages.length ? slowly(w, w.stages[i + 1]?.from ?? 0) : ends(w)) / all,
  }));
  return {
    /** Where each part begins, from 0 to 1. */
    begins: parts.map((p) => p.from),
    letters: parts.reduce<typeof parts>((out, p) => {
      const old = out.at(-1);
      if (old && String(old.on) === String(p.on)) {
        old.to = p.to;
        old.stages.push(...p.stages);
      } else out.push({ ...p, stages: [...p.stages] });
      return out;
    }, []),
  };
}
