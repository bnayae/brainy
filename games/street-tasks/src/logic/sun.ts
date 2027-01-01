import type { SunTask } from "./sun-item";

/** What one looks at: the ring of an eye, or the skin under a strong sun or a weak one. */
export const VIEWS = ["eye", "strong", "weak"] as const;
export type View = (typeof VIEWS)[number];
export interface SunState {
  view: View;
  /** How much melanin there is, from 0 to 100. */
  amount: number;
  /** One sets the amount now. */
  sets: boolean;
  hints: number;
}
export const SUN_HINTS = 3;

/** One material, more of it or less. In an eye it is a colour, and in the skin it is a shade that the sun goes through. */
export class Shade {
  readonly task: SunTask;
  readonly #random: () => number;
  state: SunState = { view: "eye", amount: 50, sets: false, hints: 0 };
  constructor(task: SunTask, random: () => number = Math.random) {
    this.task = task;
    this.#random = random;
  }
  #set(now: Partial<SunState>) {
    this.state = { ...this.state, ...now };
  }
  /** Each time another amount, so that none of them is the one that one begins with. */
  open() {
    this.state = { view: "eye", amount: Math.round(this.#random() * 100), sets: false, hints: 0 };
  }
  look(i: number) {
    const view = VIEWS[i];
    if (!view || view === this.state.view || this.state.sets) return;
    this.#set({ view, hints: 0 });
  }
  /** One begins to set the amount, or is done with it. */
  press() {
    this.#set({ sets: !this.state.sets });
  }
  /** So much more or less of it. Gives how much really changed. */
  turn(by: number): number {
    const amount = Math.min(100, Math.max(0, this.state.amount + by));
    const changed = amount - this.state.amount;
    if (changed) this.#set({ amount });
    return changed;
  }
  /** How much light comes through the skin. In an eye it isn't told. */
  get through(): number {
    const { view, amount } = this.state;
    return view === "eye" ? 0 : this.task.suns[view] * (1 - (this.task.holds * amount) / 100);
  }
  /** What the light does in the skin: too much of it, too little, or both needs are met. */
  get says(): "much" | "little" | "both" {
    const { through, task } = this;
    return through > task.most ? "much" : through < task.enough ? "little" : "both";
  }
  /** How well each of the two does, from 0 to 1. */
  get needs(): { vitamin: number; folic: number } {
    const { through, task } = this;
    return {
      vitamin: Math.min(1, through / task.enough),
      folic: Math.min(1, Math.max(0.12, 1 - (through - task.most) / (1 - task.most))),
    };
  }
  hint() {
    this.#set({ hints: this.state.hints >= SUN_HINTS ? 1 : this.state.hints + 1 });
  }
  leave() {
    if (this.state.hints || this.state.sets) this.#set({ hints: 0, sets: false });
  }
}
