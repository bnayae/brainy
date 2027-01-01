import { buildOf } from "./code";
import type { GlowTask } from "./glow-item";
import { shuffled } from "./ladder";

type Letter = GlowTask["changes"][number]["letters"][number];
/** What is there of the nine letters, and what was done last. */
export interface GlowState {
  /** The letters that are there already, three for each link. */
  letters: string;
  /** What one can choose for the next link: three letters each, in an order of their own. None when all are there. */
  choices: readonly string[];
  /** Those of them that were tried, and build something else. */
  tried: readonly string[];
  /** The last change after the light was there, or null. */
  last: { at: number; from: Letter; to: Letter; same: boolean } | null;
  changes: number;
  hints: number;
}
export const GLOW_HINTS = 3;
const EMPTY: GlowState = { letters: "", choices: [], tried: [], last: null, changes: 0, hints: 0 };

/**
 * One builds three links of the protein that gives a jellyfish its light, each of three letters, and then there is
 * light. From there on nothing is right or wrong: one changes a letter, and sees what becomes of it.
 */
export class Glow {
  readonly task: GlowTask;
  readonly #random: () => number;
  state: GlowState = EMPTY;

  constructor(task: GlowTask, random: () => number = Math.random) {
    this.task = task;
    this.#random = random;
  }
  #set(now: Partial<GlowState>) {
    this.state = { ...this.state, ...now };
  }
  /** The link that is asked for now, and its letters, or null when all are there. */
  get next() {
    return this.task.links[this.state.letters.length / 3] ?? null;
  }
  /** The light it gives, or null while it isn't whole. */
  get light(): "green" | "blue" | null {
    return this.next ? null : (this.task.lights[this.links[1] ?? ""] ?? null);
  }
  /** The links that the letters build. */
  get links(): readonly string[] {
    return (this.state.letters.match(/.{3}/g) ?? []).map(buildOf);
  }
  #mix() {
    const { next } = this;
    if (!next) return [];
    return shuffled([next.letters, ...next.others], this.#random);
  }
  /** From the beginning. */
  open() {
    this.state = EMPTY;
    this.#set({ choices: this.#mix() });
  }
  /** These three letters for the next link. Others build another link, which doesn't belong there: they stay out. */
  build(i: number): boolean {
    const three = this.state.choices[i];
    const { next } = this;
    if (!three || !next || this.state.tried.includes(three)) return false;
    if (three !== next.letters) {
      this.#set({ tried: [...this.state.tried, three] });
      return false;
    }
    this.#set({ letters: this.state.letters + three, tried: [], hints: 0 });
    this.#set({ choices: this.#mix() });
    return true;
  }
  /** At one of the places that can be changed, the next of its letters comes. */
  change(i: number) {
    const change = this.task.changes[i];
    if (this.next || !change) return;
    const { at, letters } = change;
    const from = this.state.letters[at] as Letter;
    const to = letters[(letters.indexOf(from) + 1) % letters.length] ?? from;
    const was = this.links;
    this.#set({ letters: this.state.letters.slice(0, at) + to + this.state.letters.slice(at + 1) });
    const same = this.links.join("") === was.join("");
    this.#set({ last: { at, from, to, same }, changes: this.state.changes + 1, hints: 0 });
  }
  hint() {
    this.#set({ hints: this.state.hints >= GLOW_HINTS ? 1 : this.state.hints + 1 });
  }
  leave() {
    if (this.state.hints) this.#set({ hints: 0 });
  }
}
