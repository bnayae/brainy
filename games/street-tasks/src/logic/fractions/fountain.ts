import { shuffled } from "../ladder";
import { Flow, type Kept, keptOf as kept, type Options, type Rules, type State as StateOf } from "./flow";
import { type Fraction, inParts } from "./fraction";
import type { FountainTask } from "./item";

/**
 * The fountain: a wheel of eight equal parts. Whoever stands on a part floods it or dries it, and says when it is done.
 * What is learned is that a fraction counts equal parts of one whole.
 */
export const PARTS = 8;
export const LEVELS = 3;

/** How many of the eight are under water in the end. */
export const goal = ({ dry, ask }: FountainTask): number => {
  const many = inParts(ask, PARTS) ?? 0;
  return dry ? PARTS - many : many;
};
/** The parts that are wet, in the order in which they came. */
export type Wet = readonly number[];
const first = (n: number) => Array.from({ length: n }, (_, i) => i);

export interface Miss {
  /** So many too many, or less than zero: so many are missing. */
  more: number;
  /** The parts that one sees it by: those that came last, or the next dry ones. */
  marked: number[];
  /** The bottom number wasn't looked at: as many parts are wet as the top one says. */
  counted: boolean;
}
export function check(task: FountainTask, wet: Wet): Miss | null {
  const more = wet.length - goal(task);
  if (!more) return null;
  const dry = first(PARTS).filter((i) => !wet.includes(i));
  return {
    more,
    marked: more > 0 ? wet.slice(-more) : dry.slice(0, -more),
    counted: task.ask.of !== PARTS && !task.dry && wet.length === task.ask.n,
  };
}

/** A drawing of a wheel. `of`: so many of all eight. `against`: the wet ones beside the dry ones, which is another question. */
export interface Reason {
  kind: "of" | "against";
  n: number;
}
export function reasons(task: FountainTask, random: () => number) {
  const wet = goal(task);
  const right: Reason = { kind: "of", n: wet };
  // The same wheel with what is dry in the place of what is wet. Where that is the same, one part is missing.
  const other = task.ask.of !== PARTS && task.ask.n !== wet ? task.ask.n : PARTS - wet;
  const all = shuffled<Reason>(
    [right, { kind: "of", n: other === wet ? wet - 1 : other }, { kind: "against", n: wet }],
    random,
  );
  return { all, right: all.indexOf(right) };
}

const rules: Rules<FountainTask, Wet, Miss, Reason> = {
  levels: LEVELS,
  fresh: ({ wet }) => first(wet),
  check,
  reasons,
  example: {
    kind: ({ dry, ask }) => (dry ? "dry" : ask.of === PARTS ? "eighths" : "larger"),
    answer: goal,
    // In a half there are four eighths, so somebody who is asked for a half looks at quarters.
    tells: (task) => [goal(task), ...(task.ask.of === PARTS ? [] : [PARTS / task.ask.of])],
    size: goal,
    steps(task) {
      const to = goal(task);
      const some = first(task.dry || task.ask.of === PARTS ? 1 : PARTS / task.ask.of);
      return [
        { did: [] },
        { did: task.dry ? [] : some },
        { did: first(to) },
        { did: first(to), phase: "done" },
      ];
    },
  },
};
export type State = StateOf<FountainTask, Wet, Miss, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);

export class Fountain extends Flow<FountainTask, Wet, Miss, Reason> {
  constructor(o: Options<FountainTask>) {
    super(rules, o);
  }
  /** Floods a part, or dries it. */
  turn(part: number) {
    const { did } = this.state;
    this.change(did.includes(part) ? did.filter((i) => i !== part) : [...did, part]);
  }
}
export type { Fraction };
