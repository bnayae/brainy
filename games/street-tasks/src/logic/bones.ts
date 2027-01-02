import { Example, type ExamplePage, type Showing, show } from "@brainy/game-sdk";
import type { BoneTask } from "./bones-item";
import { shuffled } from "./ladder";

/** How many hints there are: where it is in our body, and what it does there. The plate never shows it. */
export const BONE_HINTS = 2;
/** So long one stands on a bone until it counts, in seconds: who only walks over one hasn't chosen it. */
export const STAYS = 0.45;

export interface BonesState {
  task: BoneTask;
  /** `found`: one stands on it, and sees it in every body. `over`: that was the last one. */
  phase: "ask" | "found" | "over";
  /** The name of the other bone that one chose last. */
  other: string | null;
  hints: number;
  /** How many were found in this round. */
  found: number;
  /** Which of the two lines about it is told now. */
  told: 0 | 1;
  /** This is another bone that one looks at, and which step of it. */
  shows?: ExamplePage;
}

/**
 * One bone, and the same one in every body. A name is asked for, one walks onto that bone in the plate, and then it
 * shows itself in a person, a dog and a flying fox.
 */
export class Bones {
  readonly #all: readonly BoneTask[];
  readonly #random: () => number;
  #round: readonly BoneTask[];
  #stood: { name: string; since: number } | null = null;
  #own: BonesState;
  readonly #example = new Example<BonesState>();
  #looked = 0;

  constructor(all: readonly BoneTask[], random: () => number = Math.random) {
    this.#all = all;
    this.#random = random;
    this.#round = this.#mixed();
    this.#own = this.#asks(0);
  }
  /** What is seen now: what is asked, or the example. */
  get state(): BonesState {
    return this.#example.now ?? this.#own;
  }
  /** Another bone, and how one finds it in the plate. */
  example(way: Showing) {
    const s = this.#own;
    if (way === "open" && s.phase !== "ask") return;
    show(this.#example, way, () => {
      const others = this.#all.filter((t) => t.id !== s.task.id);
      const task = others[this.#looked++ % Math.max(1, others.length)];
      if (!task) return [];
      return [0, 1, 2].map((step) => ({ ...s, task, other: null, hints: 0, shows: { step, of: 3 } }));
    });
  }
  get many() {
    return this.#all.length;
  }
  /** The thigh comes first: it is large in the plate, and in everybody one sees at once what is different about it. */
  #mixed() {
    const first = this.#all.filter((t) => t.id === "thigh");
    return [...first, ...shuffled([...this.#all.filter((t) => t.id !== "thigh")], this.#random)];
  }
  #asks(found: number): BonesState {
    const task = this.#round[found];
    if (!task) throw new Error("There is no bone to look for");
    return { task, phase: "ask", other: null, hints: 0, found, told: 0 };
  }
  /** What is under the feet now, or null. Gives whether that was the one just now. */
  stand(name: string | null, dt: number): boolean {
    const s = this.#own;
    if (s.phase !== "ask" || this.#example.on) return false;
    if (!name) {
      this.#stood = null;
      return false;
    }
    if (this.#stood?.name !== name) this.#stood = { name, since: 0 };
    const stood = this.#stood;
    const before = stood.since;
    stood.since += dt;
    if (before >= STAYS || stood.since < STAYS) return false;
    if (!s.task.plate.includes(name)) {
      this.#own = { ...s, other: name };
      return false;
    }
    const found = s.found + 1;
    this.#own = { ...s, phase: "found", other: null, found };
    return true;
  }
  /** On to what else there is to say about it, to the next one, to the end, or to a new round. */
  next() {
    const { phase, found, told } = this.#own;
    if (phase === "ask") return;
    if (phase === "found" && !told) {
      this.#own = { ...this.#own, told: 1 };
      return;
    }
    // Whoever still stands on the last one hasn't chosen it again.
    if (phase === "over") {
      this.#round = this.#mixed();
      this.#own = this.#asks(0);
    } else this.#own = found < this.#round.length ? this.#asks(found) : { ...this.#own, phase: "over" };
  }
  hint() {
    const s = this.#own;
    if (s.phase === "ask" && !this.#example.on)
      this.#own = { ...s, hints: Math.min(BONE_HINTS, s.hints + 1) };
  }
  /** Whoever goes away and comes back is asked the same again. What was found stays. */
  leave() {
    this.#example.close();
    this.#stood = null;
    if (this.#own.phase === "ask") this.#own = { ...this.#own, other: null, hints: 0 };
  }
}
