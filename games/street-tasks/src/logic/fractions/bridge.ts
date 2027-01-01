import { shuffled } from "../ladder";
import { Flow, type Kept, keptOf as kept, type Options, type Rules, type State as StateOf } from "./flow";
import type { BridgeTask } from "./item";

/** The bridge from 0 to 1: a fraction is a number, and it has a place. One walks there and says: here. */
export const LEVELS = 4;
/** Without marks one is right when it is as near as this. It is nearer than half of any part that is asked for. */
const NEAR = 0.045;

/** Where somebody said "here", from 0 to 1. On a marked bridge it is the nearest mark. */
export type Here = number | null;
export interface Miss {
  at: number;
  /** Further on, or back. */
  more: boolean;
}
export const place = ({ ask }: BridgeTask) => ask.n / ask.of;
/** What a place is called in the parts that are asked about. */
export const near = ({ ask }: BridgeTask, at: number) => ({ n: Math.round(at * ask.of), of: ask.of });

/** So many jumps of one size from the 0. The others mix up how many and how large. */
export type Reason = string;
const rules: Rules<BridgeTask, Here, Miss, Reason> = {
  levels: LEVELS,
  fresh: () => null,
  check(task, at) {
    const off = place(task) - (at ?? 0);
    return at !== null && Math.abs(off) <= (task.marks ? 0.001 : NEAR)
      ? null
      : { at: at ?? 0, more: off > 0 };
  },
  reasons({ ask: { n, of } }, random) {
    const right = `${n} × 1/${of}`;
    const all = shuffled([right, `${of} × 1/${n}`, `${n} × ${of}`], random);
    return { all, right: all.indexOf(right) };
  },
};
export type State = StateOf<BridgeTask, Here, Miss, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Bridge extends Flow<BridgeTask, Here, Miss, Reason> {
  constructor(o: Options<BridgeTask>) {
    super(rules, o);
  }
  here(at: number) {
    if (!this.open) return;
    const { marks } = this.state.task;
    this.change(marks ? Math.round(at * marks) / marks : at);
    this.send();
  }
}
