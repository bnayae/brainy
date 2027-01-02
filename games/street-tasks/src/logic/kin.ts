import type { KinTask } from "./kin-item";
import { climb, ground, LATELY, pick, type Rung, shuffled } from "./ladder";

/** Who is asked about, who is closer to it and who is further away, and at how many places each of them differs. */
export interface KinThree {
  /** `who-near-far=near`, so that the same one doesn't come again soon, and neither does its answer. */
  id: string;
  level: number;
  who: string;
  near: string;
  far: string;
  /** What one sees would say the other one: both swim, or both fly. */
  trap: boolean;
}
/** The points at the sides. None of them says who is closer. */
export const KIN_POINTS = ["protein", "time", "sure"] as const;
export type KinPoint = (typeof KIN_POINTS)[number];
export const KIN_PAGES: Partial<Record<KinPoint, number>> = { protein: 2 };
export const KIN_HINTS = 3;
export const KIN_TOP = 2;
/** One protein can mislead, so only where it is clear: so much further is the one that is further. */
const CLEAR = 6;
/** With such a gap one sees it at once. */
const WIDE = 10;

const together = (a: readonly string[], b: readonly string[]) => {
  const i = a.findIndex((x, k) => x !== b[k]);
  return i < 0 ? a.length : i;
};
/** All threes where the protein says the same as the tree of life, and says it clearly. First those where the eye is wrong. */
export function threesOfKin(task: KinTask): KinThree[] {
  const all: KinThree[] = [];
  const { beings } = task;
  const differ = (a: number, b: number) => task.differ[a]?.[b] ?? 0;
  for (const [w, who] of beings.entries())
    for (const [n, near] of beings.entries())
      for (const [f, far] of beings.entries()) {
        if (w === n || n === f || w === f) continue;
        const gap = differ(w, f) - differ(w, n);
        if (together(who.branch, near.branch) <= together(who.branch, far.branch) || gap < CLEAR) continue;
        const trap = !!who.looks && who.looks === far.looks && near.looks !== who.looks;
        all.push({
          id: `${who.id}-${near.id}-${far.id}=${near.id}`,
          level: trap && gap >= WIDE ? 0 : gap >= WIDE ? 1 : 2,
          who: who.id,
          near: near.id,
          far: far.id,
          trap,
        });
      }
  return all;
}

/** One guesses, looks at both, and then one sees on the tree why it is so. */
export type KinPart = "ask" | "look" | "tree";
export interface KinState {
  part: KinPart;
  three: KinThree;
  /** The two that one chooses from, as they lie there. */
  two: readonly [string, string];
  guess: number | null;
  /** Which of the two were compared, and which one is seen now. Null: one only sees how one compares. */
  seen: readonly number[];
  shown: number | null;
  point: KinPoint | null;
  page: number;
  /** The points that were opened. */
  opened: readonly KinPoint[];
  hints: number;
  /** How many one found out in this visit. */
  found: number;
}

/** Who is close to whom, by how many places one and the same protein differs. A guess is never a mistake: one finds out. */
export class Kin {
  readonly #task: KinTask;
  readonly #threes: readonly KinThree[];
  readonly #random: () => number;
  #rung: Rung = ground;
  #lately: string[] = [];
  state: KinState;

  constructor(task: KinTask, random: () => number = Math.random) {
    this.#task = task;
    this.#threes = threesOfKin(task);
    this.#random = random;
    this.state = this.#ask({ opened: [], found: 0 });
  }
  #ask({ opened, found }: Pick<KinState, "opened" | "found">): KinState {
    // Somebody else is asked about than just now.
    const old = this.#lately[this.#lately.length - 1]?.split("-")[0];
    const others = this.#threes.filter((t) => t.who !== old);
    // Whoever got to the top meets everybody: also those that are far apart.
    const level = this.#rung.at < KIN_TOP ? this.#rung.at : KIN_TOP - (this.#random() < 0.5 ? 1 : 0);
    const three = pick(others, level, this.#lately, this.#random);
    this.#lately = [...this.#lately, three.id].slice(-LATELY);
    const [a, b] = shuffled([three.near, three.far], this.#random);
    return {
      part: "ask",
      three,
      two: [a ?? three.near, b ?? three.far],
      guess: null,
      seen: [],
      shown: null,
      point: null,
      page: 0,
      opened,
      hints: 0,
      found,
    };
  }
  #set(now: Partial<KinState>) {
    this.state = { ...this.state, ...now };
  }
  being(id: string) {
    return this.#task.beings.find((b) => b.id === id);
  }
  /** At how many places the protein of these two differs. */
  between(a: string, b: string) {
    const at = (id: string) => this.#task.beings.findIndex((x) => x.id === id);
    return this.#task.differ[at(a)]?.[at(b)] ?? 0;
  }
  /** So many places are compared. */
  get places() {
    return Math.max(...this.#task.beings.map((b) => b.beads));
  }
  /** Both were compared, and one can go on. */
  get done() {
    return this.state.part === "look" && this.state.seen.length === 2;
  }
  /** It came out as one thought. Null: nobody guessed yet. */
  get thought() {
    const { guess, two, three } = this.state;
    return guess === null ? null : two[guess] === three.near;
  }
  /** One thinks that this one is closer. */
  guess(i: number) {
    if (this.state.part !== "ask" || !this.state.two[i]) return;
    this.#set({ part: "look", guess: i, point: null, page: 0, hints: 0 });
  }
  /** One counts where this one differs. */
  look(i: number) {
    const { part, two, seen } = this.state;
    if (part !== "look" || !two[i]) return;
    this.#set({
      shown: i,
      seen: seen.includes(i) ? seen : [...seen, i],
      point: null,
      page: 0,
      hints: 0,
    });
  }
  /** From the two numbers to the tree, and from there to others. */
  on() {
    const { part, opened, found } = this.state;
    if (this.done) return this.#set({ part: "tree", point: null, page: 0, hints: 0, found: found + 1 });
    if (part !== "tree") return;
    this.#rung = climb(this.#rung, this.thought ? 0 : 1, 0, KIN_TOP);
    this.state = this.#ask({ opened, found });
  }
  /** So many pictures a point has. What the ring shows is told only to whoever has seen a ring. */
  pages(id: KinPoint) {
    return this.state.shown === null ? 1 : (KIN_PAGES[id] ?? 1);
  }
  /** A point is pressed: it opens, goes on to its next picture, or closes. */
  press(id: KinPoint) {
    const { point, page, opened } = this.state;
    if (point === id && page + 1 < this.pages(id)) return this.#set({ page: page + 1 });
    if (point === id) return this.#set({ point: null, page: 0 });
    this.#set({ point: id, page: 0, opened: opened.includes(id) ? opened : [...opened, id] });
  }
  hint() {
    this.#set({ hints: this.state.hints >= KIN_HINTS ? 1 : this.state.hints + 1, point: null, page: 0 });
  }
  /** Whoever leaves finds it as it was, without what was open. */
  leave() {
    if (this.state.hints || this.state.point) this.#set({ hints: 0, point: null, page: 0 });
  }
}
