import {
  type Ask,
  EVEN,
  enough,
  far,
  fits,
  GLOW,
  HEATS,
  isRight,
  keyOf,
  type Need,
  type Spot,
  sideOf,
  sum,
  type Task,
  watered,
} from "./item";

export type Random = () => number;
const whole = (r: Random, from: number, to: number) => from + Math.floor(r() * (to - from + 1));
const one = <V>(r: Random, all: readonly V[]): V => all[Math.floor(r() * all.length)] as V;
export const shuffled = <V>(all: readonly V[], r: Random): V[] => {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j] as V, a[i] as V];
  }
  return a;
};
type Made<A extends Ask> = Omit<Extract<Task, { ask: A }>, "order" | "level">;

/** What is in the cauldron, as it is seen from before it: so wide and so high, in tenths of a metre, from its middle. */
export const POT = { wide: 9, low: -4, top: 5 } as const;
const inside = (r: Random): Spot => {
  const y = whole(r, POT.low, POT.top - 1);
  // Narrower at the foot.
  const wide = y < -2 ? 6 : POT.wide - 1;
  return { x: whole(r, -wide, wide), y };
};
/** Two marks are never so close that one covers the other. */
const APART = 5;
const spread = (all: readonly Spot[]) =>
  all.every((a, i) => all.every((b, j) => i >= j || far(a, b) >= APART));
/** Three numbers of which one is right and each of the others comes from a real mistake, in any order. */
function three(
  r: Random,
  right: number,
  near: readonly number[],
  more: readonly number[],
): [number, number, number] {
  const all = new Set([right]);
  for (const n of [...shuffled([...new Set(near)], r), ...more])
    if (all.size < 3 && Number.isInteger(n) && n > 0) all.add(n);
  for (let n = right + 1; all.size < 3; n++) all.add(n);
  return shuffled([...all], r) as [number, number, number];
}

const needs: readonly Need[] = [1, 2, 3, 4].flatMap((bright) =>
  [1, 2, 3, 4].map((long) => ({ bright, long })),
);
const oneIsEnough = (n: Need) => HEATS.filter((h) => enough(h, n)).length === 1;

const makers: { [A in Ask]: (r: Random) => Made<A> | null } = {
  need(r) {
    const need = one(r, needs.filter(oneIsEnough));
    return { ask: "need", place: whole(r, 0, 3), need };
  },
  mend(r) {
    // It was too weak, or it went out too early. And now and then it was just what one needs.
    const [was, fine] = [one(r, HEATS), r() < 0.25];
    const need = one(
      r,
      needs.filter((n) =>
        fine ? enough(was, n) : oneIsEnough(n) && GLOW[was].bright < n.bright !== GLOW[was].long < n.long,
      ),
    );
    return { ask: "mend", place: whole(r, 0, 3), was, need };
  },
  half(r) {
    const steps = whole(r, 1, 3);
    const from = whole(r, steps === 1 ? 2 : 1, 6) * 2 ** steps;
    const right = from / 2 ** steps;
    // Only halved once, shared by the number of steps, taken away, or made longer.
    const near = [from / 2, from / steps, from / (steps + 1), from - steps * 2, from * 2].filter(
      (n) => n !== right,
    );
    return { ask: "half", from, steps, of: three(r, right, near, [right + 2, right + 4]) };
  },
  last(r) {
    const touch: Spot = { x: whole(r, -8, 8), y: r() < 0.6 ? POT.top : whole(r, POT.low + 1, POT.top) };
    const marks: [Spot, Spot, Spot] = [inside(r), inside(r), inside(r)];
    const [a = 0, b = 0, c = 0] = marks.map((m) => far(m, touch)).sort((p, q) => q - p);
    // One sees which is the farthest, and still has to look.
    return a - b >= 1.6 && a - b < 7 && c > 2.5 && spread(marks) ? { ask: "last", touch, marks } : null;
  },
  when(r) {
    const near = whole(r, 1, 3);
    const to = whole(r, near + 1, 6);
    const beats = whole(r, 2, 5);
    const right = to * beats;
    // Only counted the gaps, added the gaps, took the way from the first mark alone, or one gap too many.
    const wrong = [to, near * beats + (to - near), (to - near) * beats, right + beats, right - beats];
    const side = one(r, [-1, 1]);
    return {
      ask: "when",
      touch: { x: -side * 8, y: whole(r, 1, 4) },
      near,
      far: to,
      beats,
      of: three(
        r,
        right,
        wrong.filter((n) => n !== right && n !== near * beats),
        [right + 1, right + 2],
      ),
    };
  },
  meet(r) {
    const touch: Spot = { x: -whole(r, 5, 8), y: whole(r, -1, POT.top) };
    const other: Spot = { x: whole(r, 5, 8), y: whole(r, -1, POT.top) };
    const right: Spot = { x: (touch.x + other.x) / 2, y: (touch.y + other.y) / 2 };
    const [a, b] = [inside(r), inside(r)];
    const unlike = (m: Spot) => Math.abs(far(m, touch) - far(m, other)) > 4;
    const fine = unlike(a) && unlike(b) && [a, b].every((m) => far(m, touch) > 3 && far(m, other) > 3);
    const marks = shuffled([right, a, b], r) as [Spot, Spot, Spot];
    return fine && spread(marks) ? { ask: "meet", touch, other, marks } : null;
  },
  left(r) {
    const want = one(r, ["acid", "even", "base"] as const);
    for (;;) {
      const pours = Array.from({ length: whole(r, 2, 4) }, () => whole(r, 1, 5) * one(r, [-1, 1]));
      // Both are in it, and one has to think what is left: it isn't simply what came last.
      const both = pours.some((p) => p > 0) && pours.some((p) => p < 0);
      if (both && sideOf(sum(pours)) === want && Math.abs(sum(pours)) <= 5) return { ask: "left", pours };
    }
  },
  hid(r) {
    const sign = one(r, [-1, 1]);
    const [had, put] = [whole(r, 1, 5), whole(r, 1, 5)];
    const made = { ask: "hid", had: sign * had, pour: -sign * put } as const;
    const all = [1, 2, 3, 4, 5, 6];
    const t = { ...made, of: [1, 2, 3], order: [0, 1, 2], level: 0 } as Extract<Task, { ask: "hid" }>;
    const wrong = shuffled(
      all.filter((n) => !fits(t, n)),
      r,
    ).slice(0, 2);
    return wrong.length < 2
      ? null
      : { ...made, of: shuffled([had, ...wrong], r) as [number, number, number] };
  },
  water(r) {
    const times = whole(r, 1, 3);
    const acid = r() < 0.5;
    const from = acid ? whole(r, 1, EVEN - 1 - times) : whole(r, EVEN + 1 + times, 13);
    const right = watered(from, times);
    const away = from + (acid ? -times : times);
    // The wrong way, past the middle, one step too few or too many, or as if nothing happened.
    const near = [away, right + 1, right - 1, from, EVEN * 2 - right].filter(
      (n) => n !== right && n > 0 && n < 15,
    );
    return { ask: "water", from, times, of: three(r, right, near, [EVEN]) };
  },
};

/** How many of the last ones of a kind don't come back. */
export const LATELY = 8;
/**
 * A new exercise of this kind. It was never written down: it comes from the rules, has exactly one right answer, and is none
 * of the last ones.
 */
export function make(ask: Ask, level: number, lately: readonly string[], r: Random): Task {
  let any: Task | null = null;
  for (let i = 0; i < 4000; i++) {
    const made = makers[ask](r);
    if (!made) continue;
    // Warmth stands from cold to warm as on a thermometer. What has no order of its own stands in any.
    const fixed = ask === "need" || ask === "mend";
    const t = { ...made, level, order: fixed ? [0, 1, 2] : shuffled([0, 1, 2], r) } as Task;
    if ([0, 1, 2].filter((k) => isRight(t, k)).length !== 1) continue;
    any ??= t;
    if (!lately.includes(keyOf(t))) return t;
  }
  if (!any) throw new Error(`No exercise of ${ask}`);
  return any;
}
