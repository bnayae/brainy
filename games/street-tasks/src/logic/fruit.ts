import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import type { FruitTask } from "./fruit-item";
import { shuffled } from "./ladder";

/** Oranges in a box: rows that are all as long. What one knows of one box helps with the next one. */
export const LEVELS = 5;
/** What one can choose: how many in each row, or what the two parts of the box come to. */
export type Offer = number | { of: number; part: number };
/** What lies in the box now. Rows come first, as in the house: 4 × 6 are four rows of six. */
export interface Packed {
  rows: number;
  cols: number;
  /** Places that stay empty, in the last row, and oranges that found no place. */
  empty: number;
  out: number;
}
const even = (fruits: number, each: number): Packed => {
  const rows = Math.ceil(fruits / each);
  return { rows, cols: each, empty: rows * each - fruits, out: 0 };
};
/** The round number of columns that is the next one, and how many there are more of than one wants. */
export const roundOf = (cols: number) => Math.ceil(cols / 10) * 10;
/** The second part of a large box: what lies beside the ten, or what is too much. */
export const partOf = (t: FruitTask & { ask: "split" | "near" }) => {
  const each = t.ask === "split" ? t.cols - 10 : roundOf(t.cols) - t.cols;
  const of = t.rows * (t.ask === "split" ? 10 : roundOf(t.cols));
  return { each, of, part: t.rows * each };
};
export const fruitsOf = (t: FruitTask) => (t.ask === "pack" ? t.fruits : t.rows * t.cols);
/** What comes of packing so many in each row. */
export const packed = (t: FruitTask & { ask: "pack" | "half" }, each: number): Packed => {
  if (t.ask === "pack") return even(t.fruits, each);
  const rows = t.rows / 2;
  const left = t.rows * t.cols - rows * each;
  return { rows, cols: each, empty: Math.max(0, -left), out: Math.max(0, left) };
};

function offers(t: FruitTask): readonly Offer[] {
  if (t.ask === "pack" || t.ask === "half") return t.offers;
  const { each, of, part } = partOf(t);
  // Who forgets that it is so in every row adds or takes away only those of one row. Who mixes up the sides of the box
  // takes the other number, and who counts a column too many has a row more than there is.
  const wrong =
    t.ask === "split"
      ? [
          { of, part: each },
          { of, part: t.cols },
        ]
      : [
          { of, part: each },
          { of, part: part + t.rows },
        ];
  const all: Offer[] = [...wrong];
  all.splice(t.place, 0, { of, part });
  return all;
}
export const isRight = (t: FruitTask, o: Offer): boolean => {
  if (t.ask === "pack" || t.ask === "half") {
    if (typeof o !== "number") return false;
    const { empty, out } = packed(t, o);
    return empty === 0 && out === 0;
  }
  return typeof o !== "number" && o.part === partOf(t).part;
};
export const rightOf = (t: FruitTask) => offers(t).findIndex((o) => isRight(t, o));
/** How many lie in each row, when it is packed as it should be. */
export const eachOf = (t: FruitTask): number =>
  t.ask === "pack" || t.ask === "half" ? (offers(t)[rightOf(t)] as number) : t.cols;
/** A way to write it: so many rows of so many. */
export type Sum = `${number}${"×" | "+" | "−"}${number}`;
export const worth = (s: string) => {
  const [, a = 0, sign, b = 0] = /^(\d+)([×+−])(\d+)$/.exec(s) ?? [];
  return sign === "×" ? +a * +b : sign === "+" ? +a + +b : +a - +b;
};
/** How one knows it: what the box is called now, what happened to its rows, or where the second number comes from. */
export type Reason = Sum | "twice" | "two" | "same";
const rules: PickRules<FruitTask, Offer, Reason> = {
  levels: LEVELS,
  options: offers,
  right: isRight,
  reasons(t, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    if (t.ask === "half") return mix("twice", "two", "same");
    if (t.ask === "pack") {
      const each = eachOf(t);
      const rows = t.fruits / each;
      // The box was turned: what were rows are columns now. In a square there is nothing to mix up.
      if (rows === each) return mix(`${each}×${each}`, `${each}×${each - 1}`, `${each}+${each}`);
      return mix(`${each}×${rows}`, `${each}×${each}`, `${rows}×${rows}`);
    }
    const { each } = partOf(t);
    return mix(`${t.rows}×${each}`, `${t.rows}+${each}`, `${t.rows}×${t.cols}`);
  },
  example: {
    kind: ({ ask }) => ask,
    answer: (t) => (t.ask === "pack" || t.ask === "half" ? eachOf(t) : partOf(t).part),
    tells: (t) =>
      t.ask === "pack"
        ? [eachOf(t), t.fruits / eachOf(t)]
        : t.ask === "half"
          ? [eachOf(t)]
          : [partOf(t).part, partOf(t).of, fruitsOf(t)],
    size: fruitsOf,
    steps: () => [false, true, true],
  },
};
export type State = PickState<FruitTask, Reason>;
/** So many of the first ones end with something that one does by hand, and later one of so many. */
const FIRST = 2;
const LATER = 5;
/**
 * Whether one does something by hand with the fruit once this is solved. It comes now and then, and always when somebody
 * was wrong, tried another number and found it without a hint. `nth`: how many were solved before it.
 */
export const treatOf = ({ did, hints }: Pick<State, "did" | "hints">, nth: number): boolean =>
  nth < FIRST || (nth - FIRST + 1) % LATER === 0 || (did.tried.length > 0 && !hints);
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Fruit extends Picks<FruitTask, Offer, Reason> {
  constructor(o: Options<FruitTask>) {
    super(rules, o);
  }
}
