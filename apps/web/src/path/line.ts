/** The mountain in numbers: where every lantern stands, and which part of the picture of the rock is under it. */

/** What the picture of the rock is made of (model/mountain): one unit is 100 pixels of a phone. */
export const ROCK = {
  /** So much of a slope before the first step, and above the line in the picture. */
  left: 2.2,
  top: 3.55,
  deep: 5.2,
  /** One step of the picture, and how much higher it ends. After `steps` of them it begins anew, that much higher. */
  run: 0.3,
  up: 0.19805,
  steps: 14,
} as const;
const { run: R, up: UP, steps: K, left: LEFT } = ROCK;
/** Where in a step the path rises. The rest of it is flat. */
const [RISE, FLAT] = [0.5, 0.95];

/**
 * How wide the flat after a lantern is: a longer time without a new one is a longer way, and never a fall. What came day
 * after day is steep, and after two weeks there is a ledge to stand on.
 */
export const flatFor = (days: number) => {
  const d = Math.max(0, days);
  return Math.min(0.5, 0.05 + 0.033 * Math.log2(1 + d / 2.5) + 0.012 * Math.max(0, d - 12));
};
/** And the rise itself. */
const RISES = 0.1;
/** Whoever plays stands on the last flat, so there is room. */
const STAND = 0.38;

/** A strip of the rock, as it lies in the picture and in the world. */
export interface Strip {
  /** In steps of the picture, from 0. */
  from: number;
  to: number;
  /** In the world. */
  x: number;
  w: number;
}

/** The line of one child: a step up for every thing that was understood, and the time between them to the side. */
export class Line {
  /** Where each lantern stands, and the next one, that isn't lit. */
  readonly lanterns: readonly { x: number; z: number }[];
  readonly next: { x: number; z: number };
  readonly who: { x: number; z: number };
  /** Of the steps that are lit and the next one. */
  readonly strips: readonly Strip[];
  readonly #days: readonly (number | null)[];
  readonly #today: number;

  constructor(days: readonly (number | null)[], today: number) {
    this.#days = days;
    this.#today = today;
    const strips: Strip[] = [];
    const lanterns: { x: number; z: number }[] = [];
    let x = 0;
    for (let i = 0; i <= days.length; i++) {
      strips.push({ from: i + RISE, to: i + FLAT, x, w: RISES });
      x += RISES;
      lanterns.push({ x: x + 0.02, z: (i + 1) * UP });
      const day = days[i] ?? null;
      const after = i + 1 < days.length ? (days[i + 1] ?? null) : null;
      const wide =
        i === days.length
          ? 0.06
          : i === days.length - 1
            ? STAND
            : flatFor(day === null || after === null ? 0 : after - day);
      // The picture ends in the middle of a flat, so each flat is two strips.
      const half = (wide * (1 - FLAT)) / (1 - FLAT + RISE);
      strips.push({ from: i + FLAT, to: i + 1, x, w: half });
      strips.push({ from: i + 1, to: i + 1 + RISE, x: x + half, w: wide - half });
      x += wide;
    }
    this.strips = strips;
    this.next = lanterns.pop() as { x: number; z: number };
    this.lanterns = lanterns;
    const last = lanterns.at(-1);
    this.who = last ? { x: last.x + 0.2, z: last.z } : { x: -0.28, z: before(-0.28) };
  }
  /** Where the mountain goes on by itself, after all that has a lantern. */
  get end() {
    const last = this.strips.at(-1) as Strip;
    return last.x + last.w;
  }
  /** How high the path is there. */
  at(x: number): number {
    if (x <= 0) return x < -LEFT ? before(-LEFT) + (x + LEFT) * (UP / R) : before(x);
    const s = this.strips.find((q) => x < q.x + q.w);
    if (!s) return (this.lanterns.length + 1) * UP + beyond(x - this.end);
    const k = Math.floor(s.from);
    const f = s.from - k === RISE ? (x - s.x) / s.w : 1;
    return (k + (s.from === k ? 0 : f * f * (3 - 2 * f))) * UP;
  }
  /** Where something of the picture is in the world: `s` in steps. */
  over(s: number): number {
    const q = this.strips.find((p) => s >= p.from && s <= p.to);
    if (q) return q.x + ((s - q.from) / (q.to - q.from)) * q.w;
    return s < RISE ? (s - RISE) * R : this.end + (s - (this.lanterns.length + 1) - RISE) * R;
  }
  /** Where a day is, between the lanterns that have one. Null before the first of them. */
  ofDay(day: number): number | null {
    const known = this.#days.flatMap((d, i) => {
      const at = this.lanterns[i];
      return d === null || !at ? [] : [{ d, x: at.x }];
    });
    const first = known[0];
    if (!first) return null;
    known.push({ d: Math.max(this.#today, known.at(-1)?.d ?? 0), x: this.who.x });
    if (day < first.d) return null;
    const i = known.findIndex((k) => k.d >= day);
    const b = known[i];
    const a = known[i - 1];
    if (!b) return this.who.x;
    if (!a || a.d === b.d) return b.x;
    return a.x + ((day - a.d) / (b.d - a.d)) * (b.x - a.x);
  }
}
/** The slope before the first step, as the picture has it: the same from the left edge of it up to where it meets the steps. */
export const before = (x: number) => -0.34 * Math.max(0, -x) ** 0.9;
/** What nobody knows yet: the same slope again and again, and it rises more and more. */
export const beyond = (over: number) => {
  const x = Math.max(0, over);
  const turn = Math.floor(x / LEFT);
  return before(x - (turn + 1) * LEFT) - (turn + 1) * before(-LEFT) + 0.16 * x ** 1.5;
};
export const PERIOD = K * R;
export const HIGHER = K * UP;
