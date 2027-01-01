import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { JETS, type JetsTask, type Way } from "./jets-item";
import { shuffled } from "./ladder";

/** Numbers in a row that one sees as jets of water: one finds what is alike in every step, and goes on with it. */
export const LEVELS = 5;
export type Offer = number | Way;

/** How high the jet is that stands there, counted from 0. */
export function highOf({ how, start, by, more }: JetsTask, i: number): number {
  if (how === "times") return start * by ** i;
  return start + by * i + (how === "grow" ? (more * i * (i - 1)) / 2 : 0);
}
/** Which one is asked about, and how many stand there. */
export const askedAt = (t: JetsTask) =>
  (t.ask === "far" ? JETS.far : t.ask === "gap" ? t.gap + 1 : JETS.row) - 1;
export const manyOf = (t: JetsTask) => (t.ask === "far" ? JETS.far : JETS.row);
export const answerOf = (t: JetsTask) => highOf(t, askedAt(t));

/** A way to reckon the tenth one: the first one and nine steps, ten times the first one, only the steps, or ten of them. */
export function sumOf({ start, by }: JetsTask, way: Way): string {
  const jumps = JETS.far - 1;
  switch (way) {
    case "steps":
      return `${start}+${jumps}×${by}`;
    case "times":
      return `${JETS.far}×${start}`;
    case "none":
      return `${jumps}×${by}`;
    case "over":
      return `${start}+${JETS.far}×${by}`;
  }
}
/** What one gets for what was chosen. */
export function worth({ start, by }: JetsTask, offer: Offer): number {
  const jumps = JETS.far - 1;
  switch (offer) {
    case "steps":
      return start + jumps * by;
    case "times":
      return JETS.far * start;
    case "none":
      return jumps * by;
    case "over":
      return start + JETS.far * by;
    default:
      return offer;
  }
}
export const rightOf = (t: JetsTask) =>
  t.offers.findIndex((o) => o === (t.ask === "far" ? "steps" : answerOf(t)));
/** By how much each one differs from the one before. The first one has nothing before it. */
export const stepAt = (t: JetsTask, i: number) => highOf(t, i) - highOf(t, i - 1);

/** What is alike in every step: so much more, so many times as much, or a step that changes. Or how many steps there are. */
export type Reason = `+${number}` | `−${number}` | `×${number}` | `${number}` | "same" | "larger" | "twice";
const signed = (n: number): Reason => (n < 0 ? `−${-n}` : `+${n}`);
const rules: PickRules<JetsTask, Offer, Reason> = {
  levels: LEVELS,
  options: (t) => t.offers,
  right: (t, offer) => t.offers.indexOf(offer as never) === rightOf(t),
  reasons(t, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    if (t.ask === "far") return mix(`${JETS.far - 1}`, `${JETS.far}`, `${JETS.far + 1}`);
    if (t.how === "grow") return mix("larger", "same", "twice");
    // The last step alone fits a sum as well, and only the one before it says that it doesn't.
    if (t.how === "times") return mix(`×${t.by}`, signed(stepAt(t, 1)), signed(stepAt(t, 2)));
    const other = t.by > 0 && t.by !== t.start ? "×2" : signed(-t.by);
    return mix(signed(t.by), signed(t.by + Math.sign(t.by)), other);
  },
};
export type State = PickState<JetsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Jets extends Picks<JetsTask, Offer, Reason> {
  constructor(o: Options<JetsTask>) {
    super(rules, o);
  }
}
