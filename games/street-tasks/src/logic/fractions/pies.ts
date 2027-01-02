import { shuffled } from "../ladder";
import { Flow, type Kept, keptOf as kept, type Options, type Rules, type State as StateOf } from "./flow";
import type { PiesTask } from "./item";

/** The stall: every plate is one whole, and slices fill one plate after the other. So more than one whole gets its name. */
export const LEVELS = 4;
/** How many slices lie on each plate. */
export type Plates = readonly number[];
const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);
/** As many plates as it takes. */
export const plates = ({ n, of }: PiesTask) => Math.ceil(n / of);
export const whole = ({ n, of }: PiesTask) => ({ whole: Math.floor(n / of), rest: n % of });
/** How many slices wait. Where one takes as many as one wants there are always some. */
export const waiting = (task: PiesTask, on: Plates) => (task.does === "serve" ? task.n - sum(on) : 6);

/** `spread`: two plates aren't full. Otherwise so many too many, or less than zero when some are missing. */
export interface Miss {
  spread: boolean;
  more: number;
}
/** How it is written: whole ones and what is over, or all of it in slices. */
export type Reason = string;
const rules: Rules<PiesTask, Plates, Miss, Reason> = {
  levels: LEVELS,
  fresh: (task) => Array.from({ length: plates(task) }, () => 0),
  check(task, on) {
    const more = sum(on) - task.n;
    const spread = on.filter((n) => n > 0 && n < task.of).length > 1;
    return more || spread ? { spread: !more, more } : null;
  },
  reasons(task, random) {
    const { n, of } = task;
    const { whole: w, rest } = whole(task);
    const [right, ...others] =
      task.does === "serve"
        ? [
            `${w} ${rest}/${of}`,
            `${of} ${w}/${n}`,
            // What is missing in the place of what is there, or the plate that isn't full as if it were.
            rest * 2 === of ? `${w + 1} ${rest}/${of}` : `${w} ${of - rest}/${of}`,
          ]
        : [`${n}/${of}`, `${w + rest}/${of}`, w + rest === w * of ? `${n}/${of * 2}` : `${w * of}/${of}`];
    const all = shuffled([right as string, ...others], random);
    return { all, right: all.indexOf(right as string) };
  },
  example: {
    kind: ({ does }) => does,
    answer: ({ n, of }) => `${n}/${of}`,
    tells: ({ n, of }) => [`${n}/${of}`],
    size: ({ n, of }) => n + of,
    steps(task) {
      const { whole: w, rest } = whole(task);
      const full = (many: number, more: number) =>
        Array.from({ length: plates(task) }, (_, i) => (i < many ? task.of : i === w ? more : 0));
      return [
        { did: full(0, 0) },
        { did: full(1, 0) },
        { did: full(w, rest) },
        { did: full(w, rest), phase: "done" },
      ];
    },
  },
};
export type State = StateOf<PiesTask, Plates, Miss, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Pies extends Flow<PiesTask, Plates, Miss, Reason> {
  constructor(o: Options<PiesTask>) {
    super(rules, o);
  }
  /** One more slice fits onto this plate. */
  can(plate: number) {
    const { task, did } = this.state;
    return this.free && plate >= 0 && plate < did.length && (did[plate] ?? 0) < task.of;
  }
  /** One slice goes onto a plate. When there are enough of them, it comes from another plate that isn't full. */
  put(plate: number) {
    if (!this.can(plate)) return;
    const { task, did } = this.state;
    const enough = sum(did) >= task.n;
    const from = enough ? did.findLastIndex((n, i) => i !== plate && n > 0 && n < task.of) : -1;
    if (task.does === "serve" && enough && from < 0) return;
    this.change(did.map((n, i) => n + (i === plate ? 1 : i === from ? -1 : 0)));
    if (task.does === "serve" && !waiting(task, this.state.did)) this.send();
  }
  /** Takes one back, where one decides alone how many there are. */
  take() {
    const { did } = this.state;
    const from = did.findLastIndex((n) => n > 0);
    if (this.free && from >= 0) this.change(did.map((n, i) => n - (i === from ? 1 : 0)));
  }
}
