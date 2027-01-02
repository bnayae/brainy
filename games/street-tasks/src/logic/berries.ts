import type { BerriesTask } from "./berries-item";
import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { treatOf as comes, type Sum, worth } from "./fruit";
import { shuffled } from "./ladder";

/** Strawberries out of two or three baskets, into trays of ten. One says how many places it takes before they are poured. */
export const LEVELS = 5;
export const TRAY = 10;
export const sumOf = (t: BerriesTask) => t.parts.reduce((a, b) => a + b, 0);
export const isRight = (t: BerriesTask, n: number) => n === sumOf(t);
export const rightOf = (t: BerriesTask) => t.offers.findIndex((n) => isRight(t, n));
/** The next whole tens from here. */
export const roundOf = (n: number) => Math.ceil(n / TRAY) * TRAY;
/** Of three baskets, the two that fill a tray, and the one that is left. */
export const pairOf = ({ parts }: BerriesTask): readonly [one: number, other: number, rest: number] => {
  const rest = parts.findIndex((_, i) => parts.reduce((a, b, j) => (j === i ? a : a + b), 0) === TRAY);
  const [one = 0, other = 0] = parts.filter((_, i) => i !== rest).map((n) => parts.indexOf(n));
  return [one, rest >= 0 && other === one ? parts.lastIndexOf(parts[one] ?? 0) : other, rest];
};

/** The way there in two steps, over a round number. */
export const stepsOf = (t: BerriesTask): readonly [first: number, then: number] => {
  const [a = 0, b = 0] = t.parts;
  switch (t.ask) {
    // From the larger one, and then on.
    case "both":
      return [Math.max(a, b), Math.min(a, b)];
    // What fills the tray, and what is left of the second basket.
    case "ten":
      return [TRAY - a, b - (TRAY - a)];
    case "three":
      return [TRAY, sumOf(t) - TRAY];
    // Whole tens, and the ones of both.
    case "tens":
      return [a - (a % TRAY) + b - (b % TRAY), (a % TRAY) + (b % TRAY)];
    // Whole tens in place of the second, and how many too many that is.
    case "near":
      return [a + roundOf(b), roundOf(b) - b];
  }
};
const rules: PickRules<BerriesTask, number, Sum> = {
  levels: LEVELS,
  options: (t) => t.offers,
  right: isRight,
  reasons(t, random) {
    const mix = (right: Sum, ...others: Sum[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    const [a = 0, b = 0] = t.parts;
    const [x, y] = stepsOf(t);
    const sum = sumOf(t);
    switch (t.ask) {
      // The same strawberries, the other way round.
      case "both":
        return mix(`${b}+${a}`, `${a}+${sum}`, `${b}+${sum}`);
      case "ten":
        return mix(`${TRAY}+${y}`, `${TRAY}+${b}`, `${a}+${y}`);
      case "three": {
        const [one, , rest] = pairOf(t);
        const [p = 0, r = 0] = [t.parts[one], t.parts[rest]];
        return mix(`${TRAY}+${r}`, `${TRAY}+${p === r ? p + 1 : p}`, `${p + r}+${r}`);
      }
      // Who forgets the tray that the ones fill is ten short, and who counts it twice has ten too many.
      case "tens":
        return mix(`${x}+${y}`, `${x}+${y > TRAY ? y - TRAY : y + TRAY}`, `${x + TRAY}+${y}`);
      case "near":
        return mix(`${x}−${y}`, `${x}+${y}`, `${x}−${TRAY - y}`);
    }
  },
  example: {
    kind: ({ ask }) => ask,
    answer: sumOf,
    tells: (t) => [sumOf(t), ...stepsOf(t)],
    size: sumOf,
    steps: () => [false, true, true],
  },
};

export { worth };

/** What lies in one place: one of the first basket, of the second or the third, or nothing. `empty`: nothing came there. */
export type Lies = 0 | 1 | 2 | "empty" | "spare";
/** So many lie beside each other. */
export const colsOf = (places: number) => (places <= TRAY ? TRAY / 2 : TRAY);
/** Which basket each strawberry came from, in the order in which the trays are filled. */
export function order(t: BerriesTask): (0 | 1 | 2)[] {
  const all = (of: number, n: number) => Array.from({ length: n }, () => of as 0 | 1 | 2);
  const [a = 0, b = 0] = t.parts;
  if (t.ask === "three") return pairOf(t).flatMap((i) => all(i, t.parts[i] ?? 0));
  if (t.ask === "tens") {
    const [x, y] = [a % TRAY, b % TRAY];
    return [...all(0, a - x), ...all(1, b - y), ...all(0, x), ...all(1, y)];
  }
  return t.parts.flatMap((n, i) => all(i, n));
}
/** So many places were made ready. Some may stay empty, or some strawberries find none. */
export function packed(t: BerriesTask, said: number): { places: Lies[]; out: number } {
  const from = order(t);
  const places = Array.from({ length: said }, (_, i): Lies => from[i] ?? "empty");
  // One sees where the whole tens would end.
  if (said === from.length && t.ask === "near") for (let i = 0; i < stepsOf(t)[1]; i++) places.push("spare");
  return { places, out: Math.max(0, from.length - said) };
}

export type State = PickState<BerriesTask, Sum>;
export const treatOf = (s: State, nth: number) => comes(s, nth);
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Berries extends Picks<BerriesTask, number, Sum> {
  constructor(o: Options<BerriesTask>) {
    super(rules, o);
  }
}
