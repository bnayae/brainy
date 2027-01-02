import { shuffled } from "../ladder";
import { Flow, type Kept, keptOf as kept, type Options, type Rules, type State as StateOf } from "./flow";
import type { LightsTask } from "./item";
import { lightsIn } from "./written";

export { decimal, lightsIn, percent } from "./written";

/**
 * The floor of light in ten columns of ten: a column is a tenth, one light is a hundredth, and a hundred of them are one whole.
 * So a fraction, a decimal number and percents are ways of writing the same lights.
 */
export const LEVELS = 5;
export const COLUMN = 10;
/** So many lights there are up to a tile: whole columns from the left, and then one by one from the far side. */
export const upTo = (at: { row: number; column: number }) => at.column * COLUMN + at.row + 1;
/** How many lights are asked for, or each of both that are compared. */
export const wants = ({ asked }: LightsTask) => asked.map(lightsIn);
/** What is offered to go to while it is worked on. Only two that are compared have that. */
export const options = ({ does, asked: [a = "", b = ""] }: LightsTask): readonly string[] =>
  does === "compare" ? [a, "=", b] : [];
const more = (task: LightsTask) => {
  const [a = 0, b = 0] = wants(task);
  return a === b ? 1 : a > b ? 0 : 2;
};

/** So many lights are lit, and which of the options was chosen and which were before. */
export interface Did {
  lit: number;
  pick: number | null;
  tried: readonly number[];
}
/** How many lights it was, or what was chosen. */
export type Miss = { lit: number } | { pick: number };
/** The same amount written in another way. Of two that are compared: how many lights each of them is. */
export type Reason = string;
const nothing: Did = { lit: 0, pick: null, tried: [] };
const sign = (a: number, b: number) => (a === b ? "=" : a > b ? ">" : "<");
const both = (a: number, b: number) => `${a} ${sign(a, b)} ${b}`;
/** What stands after the point, read as if it were a whole number, and its digits put together. */
const digits = (text: string) => Number(text.split(".")[1]);
const summed = (text: string) => [...(text.split(".")[1] ?? "")].reduce((sum, d) => sum + Number(d), 0);

const rules: Rules<LightsTask, Did, Miss, Reason> = {
  levels: LEVELS,
  fresh: () => nothing,
  check(task, { lit, pick }) {
    if (task.does === "compare") return pick === more(task) ? null : { pick: pick ?? -1 };
    return lit === wants(task)[0] ? null : { lit };
  },
  reasons(task, random) {
    const [a = 0, b = 0] = wants(task);
    if (task.does === "light") {
      const all = task.offers ?? [];
      return { all, right: all.findIndex((o) => lightsIn(o) === a) };
    }
    const [p = "", q = ""] = task.asked;
    const right = both(a, b);
    const tens = (n: number) => (n < COLUMN ? n * COLUMN : n);
    const wrong = [
      // 0.5 read as five lights, because 5 stands there.
      both(digits(p), digits(q)),
      // Each digit read as so many lights, in one of them or in both.
      both(a, summed(q)),
      both(summed(p), b),
      both(summed(p), summed(q)),
      // The nought of 0.07 left out.
      both(tens(a), tens(b)),
    ];
    const all = shuffled([right, ...[...new Set(wrong)].filter((w) => w !== right).slice(0, 2)], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: ({ id }) => id.slice(0, id.indexOf("-")),
    answer: ({ does, asked, offers }) =>
      does === "compare"
        ? asked.join(" ")
        : (offers?.find((o) => lightsIn(o) === lightsIn(asked[0] ?? "")) ?? ""),
    tells: (task) => [rules.example.answer(task)],
    size: (task) => Math.max(...wants(task)) + (wants(task).some((n) => n % COLUMN) ? 100 : 0),
    steps(task) {
      const [a = 0, b = 0] = wants(task);
      const lit = (n: number): Did => ({ ...nothing, lit: n });
      if (task.does === "compare")
        return [
          { did: nothing },
          { did: lit(a) },
          { did: lit(b) },
          { did: { ...nothing, pick: more(task) }, phase: "done" },
        ];
      return [{ did: nothing }, { did: lit(first(task)) }, { did: lit(a) }, { did: lit(a), phase: "done" }];
    },
  },
};
/** What one lights first: one of equal parts, and otherwise the whole columns. */
export function first(task: LightsTask): number {
  const [n = 0] = wants(task);
  const [top = "", of = ""] = task.asked[0]?.split("/") ?? [];
  if (of && Number(of) !== 10 && Number(of) !== 100) return top === "1" ? 0 : 100 / Number(of);
  return n <= COLUMN ? 0 : n % COLUMN ? n - (n % COLUMN) : COLUMN;
}
export type State = StateOf<LightsTask, Did, Miss, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Lights extends Flow<LightsTask, Did, Miss, Reason> {
  constructor(o: Options<LightsTask>) {
    super(rules, o);
  }
  get compares() {
    return this.state.task.does === "compare";
  }
  /** All the lights up to this tile. */
  light(at: { row: number; column: number }) {
    if (!this.free || this.compares) return;
    this.change({ ...nothing, lit: upTo(at) });
    this.send();
  }
  can(i: number) {
    const { task, did } = this.state;
    return this.free && this.compares && i >= 0 && i < options(task).length && !did.tried.includes(i);
  }
  choose(i: number) {
    if (!this.can(i)) return;
    this.change({ ...nothing, pick: i, tried: [...this.state.did.tried, i] });
    this.send();
  }
}

/**
 * What one may find out before one decides: what a column is, what one light is, what percents are, what a part of it all is,
 * and of two numbers what their digits say, whether a longer one is more, and what a nought at the end does.
 */
export type Clue = "column" | "light" | "percent" | "share" | "digits" | "longer" | "nought";
const named = (text: string) => text.includes("/") && !/\/100?$/.test(text);
export function cluesOf({ does, asked, offers = [] }: LightsTask): readonly Clue[] {
  if (does === "compare") return ["digits", "longer", "nought"];
  const all = [...asked, ...offers];
  const percents = all.some((t) => t.endsWith("%"));
  // A third one that is offered may only be a mistake.
  const shares =
    named(rules.example.answer({ does, asked, offers } as LightsTask) as string) || asked.some(named);
  return [...(shares ? (["share"] as const) : []), "column", percents ? "percent" : "light"];
}
