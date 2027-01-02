import type { Pair, Which } from "./pair";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/**
 * ask: choose a mouth. says: the chosen one says its word. oops: the mistake is alive. see: what changed, and choose again.
 * yes: right. ear: only by ear. told: what it was. end: all the pairs.
 */
export type Step = "ask" | "says" | "oops" | "see" | "yes" | "ear" | "told" | "end";
export type Side = 0 | 1;
export interface State {
  /** At which pair, in the order of this time. */
  at: number;
  pair: Pair;
  step: Step;
  /** Which word the left mirror says, and which the right one. */
  sides: readonly [Which, Which];
  /** The mirror that was chosen last. */
  chosen: Side | null;
  /** The mistake came alive in this pair, so the two are worth comparing also after it is right. */
  missed: boolean;
  /** What was heard, in the round by ear, and whether it was told right. */
  heard: Which | null;
  right: boolean;
  /** A hint is open. */
  hint: boolean;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  order: string[];
  at: number;
  /** Only the ear is left in this pair. */
  ear: boolean;
}
export interface Options {
  pairs: readonly Pair[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  now?(): number;
  random?(): number;
}

/** The game, without anything that is seen or heard. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #pairs: readonly Pair[];
  #state: State;
  #since: number;
  #now: () => number;
  #random: () => number;
  /** Which pairs were told right by ear. */
  #ears = new Set<string>();

  constructor(o: Options) {
    if (!o.pairs.length) throw new Error("No pairs");
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#random = o.random ?? Math.random;
    this.#since = this.#now();
    const { order, at, ear } = this.#read(o.saved);
    this.#pairs = order;
    this.#state = this.#start(at, ear ? "ear" : "ask");
  }
  #read(value: unknown): { order: readonly Pair[]; at: number; ear: boolean } {
    const { order, at, ear } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    const { pairs } = this.#o;
    const old = Array.isArray(order) ? order.map((id) => pairs.find((p) => p.id === id)) : [];
    const whole = new Set(old).size === pairs.length && old.every((p) => !!p);
    if (!whole || !Number.isInteger(at) || !old[at as number])
      return { order: this.#mix(), at: 0, ear: false };
    return { order: old as Pair[], at: at as number, ear: ear === true };
  }
  /** Another order every time, so that it doesn't always open with the same words. */
  #mix(): Pair[] {
    const out = [...this.#o.pairs];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.#random() * (i + 1));
      [out[i], out[j]] = [out[j] as Pair, out[i] as Pair];
    }
    return out;
  }
  #start(at: number, step: "ask" | "ear"): State {
    return {
      at,
      pair: this.#pairs[at] as Pair,
      step,
      sides: this.#random() < 0.5 ? ["want", "got"] : ["got", "want"],
      chosen: null,
      missed: false,
      heard: step === "ear" ? this.#draw() : null,
      right: false,
      hint: false,
    };
  }
  #draw(): Which {
    return this.#random() < 0.5 ? "want" : "got";
  }
  get begun(): Begun | null {
    const { at, step } = this.#state;
    if (step === "end" || (!at && (step === "ask" || step === "says"))) return null;
    const over = step === "told";
    if (over && at === this.#pairs.length - 1) return null;
    return {
      order: this.#pairs.map((p) => p.id),
      at: over ? at + 1 : at,
      ear: step === "yes" || step === "ear",
    };
  }
  get state() {
    return this.#state;
  }
  /** In the order of this time. */
  get pairs() {
    return this.#pairs;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }

  /** One chooses a mirror now. */
  get chooses() {
    return ["ask", "see", "ear"].includes(this.#state.step);
  }
  /** This mirror can be chosen: while one compares, not the one that was wrong. */
  can(side: Side | null): side is Side {
    const { step, chosen } = this.#state;
    return side !== null && this.chooses && !(step === "see" && side === chosen);
  }
  choose(side: Side) {
    if (!this.can(side)) return;
    const { step, sides, heard, pair } = this.#state;
    if (step !== "ear") return this.#set({ step: "says", chosen: side, hint: false });
    const right = sides[side] === heard;
    if (right) this.#ears.add(pair.id);
    this.#set({ step: "told", chosen: side, right, hint: false });
    this.#o.onMoment(pair.id);
  }
  /** The chosen mouth has said its word, or whoever plays went away in the middle of it. */
  said() {
    const { step, sides, chosen } = this.#state;
    if (step !== "says" || chosen === null) return;
    if (sides[chosen] === "want") this.#set({ step: "yes" });
    else this.#set({ step: "oops", missed: true });
  }
  /** On to what comes next, where nothing has to be chosen. */
  next() {
    const { step, at } = this.#state;
    if (step === "oops") this.#set({ step: "see" });
    else if (step === "yes") this.#set({ step: "ear", chosen: null, heard: this.#draw(), hint: false });
    else if (step === "told") {
      if (at < this.#pairs.length - 1) return this.#set(this.#start(at + 1, "ask"));
      this.#set({ step: "end", hint: false });
      this.#o.onFinish({
        correct: this.#ears.size,
        total: this.#pairs.length,
        durationMs: this.#now() - this.#since,
      });
    } else if (step === "end") this.#again();
  }
  #again() {
    this.#pairs = this.#mix();
    this.#ears.clear();
    this.#since = this.#now();
    this.#set(this.#start(0, "ask"));
  }
  /** Any pair, from its beginning. */
  begin(id: string) {
    const at = this.#pairs.findIndex((p) => p.id === id);
    if (at >= 0) this.#set(this.#start(at, "ask"));
  }
  /** Where the word that she wants is. */
  get answer(): Side {
    return this.#state.sides[0] === "want" ? 0 : 1;
  }
  get hints() {
    return this.chooses;
  }
  hint() {
    if (this.chooses) this.#set({ hint: true });
  }
  /** The hint was shown. */
  hinted() {
    if (this.#state.hint) this.#set({ hint: false });
  }
}

/** How it goes, for whoever listens around the game: each choice by its look, and then the one by ear. */
export const soFar = ({ step, right, pair }: State) => ({
  wrong: Number(step === "oops" || (step === "told" && !right)),
  right: Number(step === "yes" || (step === "told" && right)),
  over: step === "told" || step === "end",
  at: pair.id,
});
