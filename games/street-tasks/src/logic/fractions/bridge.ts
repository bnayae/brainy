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
export const place = ({ ask }: Pick<BridgeTask, "ask">) => ask.n / ask.of;
/** What a place is called in the parts that are asked about. */
export const near = ({ ask }: BridgeTask, at: number) => ({ n: Math.round(at * ask.of), of: ask.of });

/** One shows it by walking: from the 0, one jump after the other. There is nothing to choose. */
export type Reason = "walk";
const rules: Rules<BridgeTask, Here, Miss, Reason> = {
  levels: LEVELS,
  fresh: () => null,
  check(task, at) {
    const off = place(task) - (at ?? 0);
    return at !== null && Math.abs(off) <= (task.marks ? 0.001 : NEAR)
      ? null
      : { at: at ?? 0, more: off > 0 };
  },
  reasons: () => ({ all: ["walk"], right: 0 }),
  example: {
    answer: ({ ask }) => ask.n / ask.of,
    tells: ({ ask }) => [ask.n / ask.of],
    size: ({ ask }) => ask.of + ask.n,
    steps: ({ ask }) => [
      { did: null },
      { did: 0, phase: "done" },
      { did: 1 / ask.of, phase: "done" },
      { did: place({ ask }), phase: "done" },
    ],
  },
};
export type State = StateOf<BridgeTask, Here, Miss, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Bridge extends Flow<BridgeTask, Here, Miss, Reason> {
  /** How many jumps were walked since the 0, or null before one was there. */
  #jumps: number | null = null;
  constructor(o: Options<BridgeTask>) {
    super(rules, o);
  }
  get jumps() {
    const { shows, did, task } = this.state;
    if (shows) return did === null ? null : Math.round(did * task.ask.of);
    return this.state.phase === "done" ? this.state.task.ask.n : this.#jumps;
  }
  /** Somebody is there, while it is shown why. Each part that is behind them is one jump. */
  walk(at: number) {
    if (this.state.phase !== "why") return;
    const { n, of } = this.state.task.ask;
    if (at < 0.02) this.#jumps = 0;
    if (this.#jumps === null) return;
    // One after the other, and none is skipped.
    const on = Math.floor(at * of + 0.12);
    if (on > this.#jumps) this.#jumps = Math.min(n, this.#jumps + 1);
    if (this.#jumps === n) this.explain(0);
  }
  here(at: number) {
    if (!this.free) return;
    const { marks } = this.state.task;
    this.#jumps = null;
    this.change(marks ? Math.round(at * marks) / marks : at);
    this.send();
  }
}
