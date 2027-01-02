import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { JETS, type JetsTask, type Way } from "./jets-item";
import { shuffled } from "./ladder";

/** Numbers in a row that one sees as jets of water: one finds what is alike in every step, and goes on with it. */
export const LEVELS = 5;
/** How high a jet is, or how many jumps there are to the tenth one. */
export type Offer = number;

/** How high the jet is that stands there, counted from 0. */
export function highOf({ how, start, by, more }: JetsTask, i: number): number {
  if (how === "times") return start * by ** i;
  return start + by * i + (how === "grow" ? (more * i * (i - 1)) / 2 : 0);
}
/** In the first level every jump is seen, and who found the next jet finds the one after it alone. */
export const isFirst = (t: JetsTask) => t.level === 0;
/** Which one is asked about, and how many have their place there. */
export const askedAt = (t: JetsTask) => (t.ask === "far" ? t.to : t.ask === "gap" ? t.gap + 1 : JETS.row) - 1;
export const manyOf = (t: JetsTask) => (t.ask === "far" ? t.to : JETS.row + (isFirst(t) ? 1 : 0));
export const answerOf = (t: JetsTask) => highOf(t, askedAt(t));
/** From the first jet to the far one. */
export const jumpsOf = (t: JetsTask) => t.to - 1;

/** A way to reckon the tenth one: the first one and nine steps, ten times the first one, only the steps, or ten of them. */
export function sumOf(t: JetsTask, way: Way): string {
  const { start, by, to } = t;
  switch (way) {
    case "steps":
      return `${start}+${jumpsOf(t)}×${by}`;
    case "times":
      return `${to}×${start}`;
    case "none":
      return `${jumpsOf(t)}×${by}`;
    case "over":
      return `${start}+${to}×${by}`;
  }
}
/** What one gets in that way. */
export function worth(t: JetsTask, way: Way): number {
  const { start, by, to } = t;
  switch (way) {
    case "steps":
      return start + jumpsOf(t) * by;
    case "times":
      return to * start;
    case "none":
      return jumpsOf(t) * by;
    case "over":
      return start + to * by;
  }
}
export const rightOf = (t: JetsTask) => t.offers.indexOf(t.ask === "far" ? jumpsOf(t) : answerOf(t));
/** By how much each one differs from the one before. The first one has nothing before it. */
export const stepAt = (t: JetsTask, i: number) => highOf(t, i) - highOf(t, i - 1);

/**
 * What is alike in every step: so much more, so many times as much, or a step that changes. In the first level it is how
 * high the one after it is, and for the tenth one it is the way to reckon it.
 */
export type Reason =
  `+${number}` | `−${number}` | `×${number}` | `${number}` | "same" | "larger" | "twice" | Way;
/** Only looked at, as examples: fewer jumps than to the tenth one, and three times as much instead of twice. */
const shown = (t: Pick<JetsTask, "ask" | "start" | "by"> & Partial<JetsTask>): JetsTask => ({
  id: `shown-${t.ask}-${t.start}-${t.by}-${t.gap}-${t.to}`,
  level: t.ask === "far" ? 4 : 2,
  how: "add",
  more: 1,
  gap: 2,
  to: JETS.far,
  offers: [1, 2, 3],
  ...t,
});
const NEARER = [
  shown({ ask: "far", start: 4, by: 3, to: 6 }),
  shown({ ask: "far", start: 2, by: 5, to: 5 }),
  shown({ ask: "far", start: 5, by: 2, to: 7 }),
];
const THREE = [
  shown({ ask: "gap", how: "times", start: 1, by: 3, gap: 2 }),
  shown({ ask: "gap", how: "times", start: 1, by: 3, gap: 3 }),
  shown({ ask: "gap", how: "times", start: 2, by: 3, gap: 1 }),
];
const signed = (n: number): Reason => (n < 0 ? `−${-n}` : `+${n}`);
const rules: PickRules<JetsTask, Offer, Reason> = {
  levels: LEVELS,
  options: (t) => t.offers,
  right: (t, offer) => t.offers.indexOf(offer) === rightOf(t),
  reasons(t, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    if (t.ask === "far") return mix("steps", "none", t.start === t.by ? "over" : "times");
    if (isFirst(t)) {
      const next = highOf(t, JETS.row);
      return mix(`${next}`, `${next + 1}`, `${next + (t.by > 2 ? -1 : 2)}`);
    }
    if (t.how === "grow") return mix("larger", "same", "twice");
    // The last step alone fits a sum as well, and only the one before it says that it doesn't.
    if (t.how === "times") return mix(`×${t.by}`, signed(stepAt(t, 1)), signed(stepAt(t, 2)));
    const other = t.by > 0 && t.by !== t.start ? "×2" : signed(-t.by);
    return mix(signed(t.by), signed(t.by + Math.sign(t.by)), other);
  },
  example: {
    among: (t) => (t.ask === "far" ? NEARER : t.how === "times" ? THREE : null),
    kind: (t) => `${t.how} ${isFirst(t)} ${t.ask === "far"}`,
    answer: (t) => (t.ask === "far" ? jumpsOf(t) : answerOf(t)),
    tells: (t) => [
      answerOf(t),
      ...(t.ask === "far" ? [jumpsOf(t)] : isFirst(t) ? [highOf(t, JETS.row)] : []),
    ],
    size: (t) => Math.max(...Array.from({ length: JETS.row }, (_, i) => highOf(t, i))),
    steps: () => [false, false, true],
  },
};
export type State = PickState<JetsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Jets extends Picks<JetsTask, Offer, Reason> {
  constructor(o: Options<JetsTask>) {
    super(rules, o);
  }
}
