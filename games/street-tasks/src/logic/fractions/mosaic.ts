import { shuffled } from "../ladder";
import { Flow, type Kept, keptOf as kept, type Options, type Rules, type State as StateOf } from "./flow";
import { type Fraction, fraction, simplest } from "./fraction";
import type { MosaicTask } from "./item";

/**
 * A floor of tiles: a part of an amount, and a part of a part. One stands on a tile, and as many columns and rows as there
 * are up to it light up. Where both are lit is the one times the other.
 */
export const LEVELS = 4;
/** So many rows from the far side and so many columns from the left. */
export interface Lit {
  rows: number;
  columns: number;
}
/** A part of an amount is only cut into columns, and all the rows are lit. */
export const size = ({ across, down, rows }: MosaicTask) => ({ rows: down?.of ?? rows, columns: across.of });
export const goal = ({ across, down, rows }: MosaicTask): Lit => ({
  rows: down?.n ?? rows,
  columns: across.n,
});
export const litAt = (task: MosaicTask, at: { row: number; column: number }): Lit => ({
  rows: task.down ? at.row + 1 : task.rows,
  columns: at.column + 1,
});
export function answer(task: MosaicTask): Fraction {
  const { rows, columns } = goal(task);
  const all = size(task);
  return fraction(rows * columns, all.rows * all.columns);
}
export function shorter(task: MosaicTask): Fraction | null {
  const less = simplest(answer(task));
  return less.of === answer(task).of ? null : less;
}
/** What is written: how many tiles, or the way to them. */
export type Reason = string;
const rules: Rules<MosaicTask, Lit | null, Lit, Reason> = {
  levels: LEVELS,
  fresh: () => null,
  check(task, lit) {
    const to = goal(task);
    return lit && lit.rows === to.rows && lit.columns === to.columns
      ? null
      : (lit ?? { rows: 0, columns: 0 });
  },
  reasons(task, random) {
    const { across, down, rows } = task;
    const [right, ...others] = down
      ? [
          `${down.n}×${across.n}/${down.of}×${across.of}`,
          `${down.n}+${across.n}/${down.of}+${across.of}`,
          `${down.n}×${across.n}/${down.of}+${across.of}`,
        ]
      : [`${across.n} × ${rows}`, `${across.n} + ${rows}`, `${across.of} × ${rows}`];
    const all = shuffled([right as string, ...others], random);
    return { all, right: all.indexOf(right as string) };
  },
  example: {
    kind: ({ down }) => (down ? "part" : "amount"),
    answer: (task) => `${answer(task).n}`,
    tells: (task) => [`${answer(task).n}`, ...(task.down ? [] : [`${task.rows}`])],
    size: (task) => size(task).rows * size(task).columns,
    steps(task) {
      const to = goal(task);
      const all = size(task);
      const some = task.down ? { rows: to.rows, columns: all.columns } : { rows: all.rows, columns: 1 };
      return [
        { did: { rows: 0, columns: 0 } },
        { did: some, phase: "done" },
        { did: to, phase: "done" },
        { did: to, phase: "done" },
      ];
    },
  },
};
export type State = StateOf<MosaicTask, Lit | null, Lit, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Mosaic extends Flow<MosaicTask, Lit | null, Lit, Reason> {
  constructor(o: Options<MosaicTask>) {
    super(rules, o);
  }
  light(at: { row: number; column: number }) {
    if (!this.free) return;
    this.change(litAt(this.state.task, at));
    this.send();
  }
}
