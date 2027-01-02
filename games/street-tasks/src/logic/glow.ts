import { buildOf, threesOf } from "./code";
import type { GlowTask, Light } from "./glow-item";
import { shuffled } from "./ladder";

/**
 * Where one is: what DNA is, in a few steps; building the light of the jellyfish; that light; then another light is asked
 * for, and one finds out which letters make it; and at the end one tries whatever one likes.
 */
export type GlowPart = "intro" | "build" | "lit" | "lock" | "free";
/** The points at both sides: three that explain, and three that give a clue. None of them gives the answer alone. */
export const EXPLAINS = ["dna", "chain", "light"] as const;
export const CLUES = ["place", "colour", "letters"] as const;
export type PointId = (typeof EXPLAINS)[number] | (typeof CLUES)[number];
/** How many pictures each has, one after the other, when it isn't one. */
export const PAGES: Partial<Record<PointId, number>> = { dna: 2, light: 2 };
export const INTRO = 4;
export const GLOW_HINTS = 3;
const TURNS = "TCAG";

/** What came of three letters when the lamp was pressed. */
export interface Tested {
  three: string;
  link: string;
  light: Light | null;
  /** What is asked for, another light, the same light with the same letters, a weak one, none, or the chain ends there. */
  kind: "goal" | "other" | "same" | "faint" | "dark" | "stop";
}
export interface GlowState {
  part: GlowPart;
  /** Which step of the beginning. */
  step: number;
  /** The letters that are there already, three for each link. */
  letters: string;
  /** What one can choose for the next link: three letters each, in an order of their own. None when all are there. */
  choices: readonly string[];
  /** Those of them that were tried, and build something else. */
  tried: readonly string[];
  /** What came of the letters in the middle. Null: they were changed, and one doesn't know yet. */
  tested: Tested | null;
  /** What is there came from before, and nobody tried it for what is asked now. */
  fresh: boolean;
  /** Which of the goals is asked for. */
  goal: number;
  /** The point that is open, which of its pictures, and all that were opened. */
  point: PointId | null;
  page: number;
  seen: readonly PointId[];
  hints: number;
}
const EMPTY: GlowState = {
  part: "intro",
  step: 0,
  letters: "",
  choices: [],
  tried: [],
  tested: null,
  fresh: true,
  goal: 0,
  point: null,
  page: 0,
  seen: [],
  hints: 0,
};

/** All the orders of three letters. */
const orders = (three: string) => {
  const [a, b, c] = three;
  return [
    ...new Set([three, `${a}${c}${b}`, `${b}${a}${c}`, `${b}${c}${a}`, `${c}${a}${b}`, `${c}${b}${a}`]),
  ];
};
/** The same letters in another order, that build other links, one of each. What ends the chain isn't among them. */
const othersOf = (three: string, random: () => number): string[] => {
  const links = new Set([buildOf(three), "*"]);
  return shuffled(orders(three), random).filter((o) => !links.has(buildOf(o)) && links.add(buildOf(o)));
};
/**
 * The same protein, written in other letters: each link is built by several threes, and any of them is as right. The
 * lights are asked for in another order too, only that the same light in other letters isn't the first one: before it
 * one has seen that other letters change something.
 */
export function rewritten(task: GlowTask, random: () => number): GlowTask {
  const links = task.links.map((old) => {
    const all = threesOf(buildOf(old.letters)).map((letters) => ({
      letters,
      others: othersOf(letters, random).slice(0, 2),
    }));
    // Where all three letters are alike there is no other order to choose from.
    return (
      shuffled(
        all.filter((l) => l.others.length === 2),
        random,
      )[0] ?? old
    );
  });
  const middle = links[1]?.letters;
  const goals = shuffled(task.goals, random).map((g) => (g.not ? { ...g, not: middle } : g));
  const first = goals.findIndex((g) => !g.not);
  return {
    ...task,
    links,
    goals: [...goals.slice(first, first + 1), ...goals.filter((_, i) => i !== first)],
  };
}

/** The jellyfish that gives light: why it does, and which letters change it. Nothing in it is a mistake: each three builds. */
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
    return this.state.part === "build" ? (this.task.links[this.state.letters.length / 3] ?? null) : null;
  }
  /** The three letters in the middle. */
  get middle() {
    return this.state.letters.slice(3, 6);
  }
  /** The links that the letters build. The one in the middle is known only once it was tested. */
  get links(): readonly string[] {
    const all = (this.state.letters.match(/.{3}/g) ?? []).map(buildOf);
    if (!this.changes) return all;
    const { tested } = this.state;
    if (!tested) return all.map((l, i) => (i === 1 ? "" : l));
    return tested.kind === "stop" ? all.slice(0, 1) : all;
  }
  /** The light there is. */
  get light(): Light | null {
    return this.state.tested?.light ?? null;
  }
  /** One may change the letters in the middle. */
  get changes() {
    return this.state.part === "lock" || this.state.part === "free";
  }
  /** What is asked for now, or null when nothing is. */
  get goal() {
    return this.state.part === "lock" ? (this.task.goals[this.state.goal] ?? null) : null;
  }
  /** The link that gives the light that is asked for. */
  get wanted() {
    return Object.entries(this.task.lights).find(([, light]) => light === this.goal?.light)?.[0] ?? "";
  }
  /** What was asked for is there, and one can go on. */
  get done() {
    return this.state.part === "lock" && this.state.tested?.kind === "goal";
  }
  /** The points that are there now. The clues come with what they are for. */
  get points(): readonly PointId[] {
    const { part } = this.state;
    if (part === "intro") return [];
    return this.changes ? [...EXPLAINS, ...CLUES] : EXPLAINS;
  }
  /** The one point that helps most now, or null: a clue that wasn't seen yet, and after a try that gave another link, the letters. */
  get nextPoint(): PointId | null {
    const { part, point, seen, tested, fresh } = this.state;
    if (part !== "lock" || point || this.done) return null;
    return CLUES.find((c) => !seen.includes(c)) ?? (tested && !fresh ? "letters" : null);
  }
  #mix() {
    const { next } = this;
    return next ? shuffled([next.letters, ...next.others], this.#random) : [];
  }
  /** The next step of the beginning, and after the last one the building begins. */
  on() {
    const { part, step, goal } = this.state;
    if (part === "intro" && step < INTRO - 1) return this.#set({ step: step + 1, hints: 0 });
    if (part === "intro") {
      this.#set({ part: "build", hints: 0 });
      return this.#set({ choices: this.#mix() });
    }
    if (part === "lit") return this.#set({ part: "lock", point: null, hints: 0 });
    if (!this.done) return;
    const last = goal + 1 >= this.task.goals.length;
    // The letters stay as they are, and the light too. What it was for is another thing now.
    const tested = this.state.tested && { ...this.state.tested, kind: "other" as const };
    this.#set({ part: last ? "free" : "lock", goal: goal + 1, tested, fresh: true, point: null, hints: 0 });
  }
  /** One step back in the beginning. */
  before() {
    const { part, step } = this.state;
    if (part === "intro" && step) this.#set({ step: step - 1, hints: 0 });
  }
  /** These three letters for the next link. Others build another link, which doesn't belong there: they stay out. */
  build(i: number): boolean {
    const three = this.state.choices[i];
    const { next } = this;
    if (!three || !next || this.state.tried.includes(three)) return false;
    this.#set({ point: null });
    if (three !== next.letters) {
      this.#set({ tried: [...this.state.tried, three] });
      return false;
    }
    this.#set({ letters: this.state.letters + three, tried: [], hints: 0 });
    this.#set({ choices: this.#mix() });
    if (!this.next) this.#set({ part: "lit", tested: this.#what(this.middle) });
    return true;
  }
  /** One of the three letters in the middle becomes the next one. What was reached stays reached. */
  turn(i: number) {
    if (!this.changes || i < 0 || i > 2) return;
    if (this.done) this.on();
    const { letters } = this.state;
    const at = 3 + i;
    const to = TURNS[(TURNS.indexOf(letters[at] ?? "T") + 1) % TURNS.length] ?? "T";
    this.#set({ letters: letters.slice(0, at) + to + letters.slice(at + 1) });
    this.#set({ tested: null, point: null, hints: 0 });
  }
  /** What comes of these letters. */
  #what(three: string): Tested {
    const link = buildOf(three);
    const light = this.task.lights[link] ?? null;
    const { goal } = this;
    const kind =
      link === "*"
        ? "stop"
        : !light
          ? "dark"
          : light === "faint"
            ? "faint"
            : light !== goal?.light
              ? "other"
              : goal.not === three
                ? "same"
                : "goal";
    return { three, link, light, kind };
  }
  /** The lamp is pressed. Says whether it is what was asked for. */
  test(): boolean {
    if (!this.changes || this.state.tested) return false;
    this.#set({ tested: this.#what(this.middle), fresh: false, point: null, hints: 0 });
    return this.done;
  }
  /** A point is pressed: it opens, goes on to its next picture, or closes. */
  press(id: PointId) {
    if (!this.points.includes(id)) return;
    const { point, page, seen } = this.state;
    if (point === id && page + 1 < (PAGES[id] ?? 1)) return this.#set({ page: page + 1 });
    if (point === id) return this.#set({ point: null, page: 0 });
    this.#set({ point: id, page: 0, seen: seen.includes(id) ? seen : [...seen, id] });
  }
  /** Which threes build a link. */
  threes(link: string) {
    return threesOf(link);
  }
  /** Which link three letters build. */
  linkOf(three: string) {
    return buildOf(three);
  }
  hint() {
    this.#set({ hints: this.state.hints >= GLOW_HINTS ? 1 : this.state.hints + 1, point: null });
  }
  /** Whoever leaves keeps what was reached. */
  leave() {
    if (this.state.hints || this.state.point) this.#set({ hints: 0, point: null });
  }
}
