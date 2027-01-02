import { Lately } from "@brainy/game-sdk";
import { answer, judge, type Metal, type Mix, type Verdict } from "./alloy";
import { type Kind, kinds, type Made, made, plateOf, testOf } from "./made";
import type { Order, Plate } from "./order";
import { type Clue, cluesOf, type Found, firstOf, type Origin, rightOf } from "./origin";
import type { Attempt, Script } from "./script";

/** What is remembered between visits: how many plates are ready, which things were made, and what was asked lately. */
export interface Kept {
  made: number;
  things?: readonly string[];
  lately?: readonly string[];
  /** What was found out about where metal comes from (origin.ts). Without it, nothing yet. */
  found?: Found;
}
export const nothing: Kept = { made: 0 };
/** Reads what was kept, whatever is there. */
export function keptOf(value: unknown, plates: number): Kept {
  const v = (typeof value === "object" && value ? value : {}) as Partial<Kept>;
  return {
    made: Number.isInteger(v.made) ? Math.min(plates, Math.max(0, v.made as number)) : 0,
    ...(Array.isArray(v.things) && { things: v.things.filter((x) => typeof x === "string") }),
    ...(Array.isArray(v.lately) && { lately: v.lately.filter((x) => typeof x === "string") }),
    ...(Number.isInteger(v.found) &&
      (v.found as number) > 0 && { found: Math.min(3, v.found as number) as Found }),
  };
}
/** One chooses one of a few things, until it is the right one. */
export interface Choice {
  /** The right one, once it was found. Until then -1. */
  found: number;
  /** Those that were chosen and aren't it. */
  wrong: readonly number[];
  pick(i: number): void;
}
/** Two plates of the same bronze: one only cooled, and the other was hammered too. In the order that one reads. */
export const PAIR = ["cooled", "hammered"] as const;
/**
 * The trial of the two: guess: which one bends more. load: the same weight comes down on both. seen: what came of it.
 * look: into both, to see why. A guess is no answer, so none is wrong.
 */
export interface Trial {
  at: "guess" | "load" | "seen" | "look";
  guess: (typeof PAIR)[number] | null;
}
/**
/**
 * What is found out about a thing that was made. guess: what will happen. press: it waits for the hammer. show: it
 * happens. seen: what came of it. Here too no guess is wrong.
 */
export interface Trying {
  /** Which of the tries of this order. */
  at: number;
  step: "guess" | "press" | "show" | "seen";
  guess: number | null;
}
/**
 * know: which bar is which. trial: two plates under the same weight. mix: choosing the parts. pour: it is cast. strike: the plate waits for the hammer, and is tried.
 * origin: between two orders, where the metals come from. told: what came out. try: what a thing is good for, and what not. why: how it is known that it works. fit: the plate goes to the giant. done: before the next order. over: the end of a test.
 */
export type Phase =
  "origin" | "know" | "trial" | "mix" | "pour" | "strike" | "told" | "try" | "why" | "fit" | "done" | "over";
export interface Told {
  order: Order;
  mix: Mix;
  verdict: Verdict;
}
export interface State {
  /** At the bench, and not walking around. */
  open: boolean;
  /** The material that one makes now, and the order for it. */
  script: Script;
  order: Order;
  phase: Phase;
  mix: Mix;
  /** At which question about the bars one is, and what was pressed there and isn't it. */
  know: { at: number; wrong: Metal[]; right: boolean };
  trial: Trial;
  trying: Trying;
  verdict: Verdict | null;
  /** The hammer was lifted, and now one sees what it does. */
  struck: boolean;
  /** What was poured last for this order and didn't hold, while one is at the parts again. */
  tried: { mix: Mix; verdict: Verdict } | null;
  /** The last plate of this order didn't hold. It stays so through another try, until one holds. */
  missed: boolean;
  /** How many hints are open. */
  hints: number;
  why: { wrong: number[]; picked: number | null };
  test: { at: number; count: number; all: Told[] } | null;
  made: number;
  /** The materials whose thing was made, and stands in the forge. */
  things: readonly string[];
  /** A card that came just now, and wasn't looked at yet. */
  card: string | null;
  /** Where the metals come from, while that is asked, and what was found out about it. */
  origin: Origin | null;
  found: Found;
}
export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface Options {
  /** The materials that can be made here. The giant is of the first. */
  scripts: readonly Script[];
  kept: Kept;
  keep(kept: Kept): void;
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** Whether a card is in the collection already, and a new one that goes into it. */
  has(card: string): boolean;
  give(card: string): void;
  /** The mine that copper comes from. Without it nothing is asked about that. */
  mine?: {
    /** Whether one can go there now. */
    there(): boolean;
    /** Stones were brought from it. */
    ore(): boolean;
    /** They are gone into the fire, or `wants` more of them. */
    took(): void;
    wants(): void;
  };
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  random?(): number;
  now?(): number;
}
/** An order in the middle, for the next time. */
export interface Begun {
  order: string;
  mix: Mix;
  hints: number;
}
interface Pending {
  script: Script;
  made: Made;
}
const TEST = 5;
/** So many exercises aren't asked again. There are a few more of them. */
const LATELY = 8;
const shuffled = <V>(all: readonly V[], random: () => number): V[] => {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j] as V, a[i] as V];
  }
  return a;
};

/** The game at the bench, without anything that is seen. The view shows `state`, and tells when what it shows is over. */
export class Session {
  #o: Options;
  #giant: Script;
  #build: Order[];
  #listeners = new Set<() => void>();
  #state: State;
  #left: Order[] = [];
  #lately: Lately;
  #since = 0;
  #random: () => number;
  #now: () => number;

  constructor(o: Options) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#now = o.now ?? Date.now;
    const [giant] = o.scripts;
    if (!giant) throw new Error("No materials");
    this.#giant = giant;
    this.#build = giant.orders.filter((x) => x.use === "build");
    if (!this.#build.length) throw new Error("No orders");
    this.#lately = new Lately(
      {
        read: () => ({ lately: o.kept.lately }),
        write: () => this.#kept(),
      },
      LATELY,
    );
    this.#state = {
      ...this.#next(o.kept.made, o.kept.things ?? [], this.#waits(o.saved)),
      open: false,
      test: null,
      made: o.kept.made,
      things: o.kept.things ?? [],
      card: null,
      origin: null,
      found: o.kept.found ?? 0,
    };
    this.#resume(o.saved);
  }
  #resume(value: unknown) {
    const { order, mix, hints } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    if (order !== this.#state.order.id || this.#state.order.know || !mix) return;
    const whole = (n: unknown, max: number) =>
      Number.isInteger(n) ? Math.min(max, Math.max(0, n as number)) : 0;
    this.#state.hints = whole(hints, this.#state.order.hints.length);
    this.#state.mix = { ...this.#state.mix };
    // Whoever was at the parts already knows what came before them.
    this.#state.phase = "mix";
    for (const m of ["base", "extra"] as const)
      if (!this.given.includes(m)) this.#state.mix[m] = whole(mix[m], this.#state.script.most[m]);
  }
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { order, phase, mix, hints, test } = this.#state;
    if (test || order.know || !["mix", "strike", "told"].includes(phase)) return null;
    const { mix: first } = this.#start(order, this.#state.script);
    if (!hints && mix.base === first.base && mix.extra === first.extra) return null;
    return { order: order.id, mix, hints };
  }
  get state() {
    return this.#state;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }

  /** The plates of the giant that are ready. */
  get plates(): Plate[] {
    return this.#build.slice(0, this.#state.made).map((o) => o.plate as Plate);
  }
  get count() {
    return this.#build.length;
  }
  /** The giant is whole. */
  get whole() {
    return this.#state.made >= this.#build.length;
  }
  /** What the numbers on the bench can't be changed to, because they were given. */
  get given(): (keyof Mix)[] {
    const { ask, know } = this.#state.order;
    if (know) return ["base", "extra"];
    return (["base", "extra"] as const).filter((m) => ask[m] !== undefined);
  }
  get ready() {
    const { phase, mix } = this.#state;
    return phase === "mix" && mix.base + mix.extra > 0;
  }

  /** The next order, ready to begin. `same`: the one that waited in the middle the last time. */
  #next(count: number, things: readonly string[], same?: Pending) {
    const order = this.#build[count];
    if (order) return this.#start(order);
    // Once the giant is whole there is always something else to make, with numbers of its own.
    const script = same?.script ?? this.#material(things);
    const other = same?.made ?? this.#other(made(script, 2));
    return this.#start(plateOf(script, other, this.#random, !things.includes(script.id)), script);
  }
  /** First what was never made, and then any, but not the one before. */
  #material(things: readonly string[]): Script {
    const { scripts } = this.#o;
    const last = this.#lately.all.at(-1);
    const before = scripts.find((x) => made(x, 2).some((m) => m.id === last));
    const fresh = scripts.filter((x) => x.thing && !things.includes(x.id));
    const others = scripts.filter((x) => x !== before);
    const from = fresh.length ? fresh : others.length ? others : scripts;
    return from[Math.floor(this.#random() * from.length)] as Script;
  }
  #kept() {
    const { all } = this.#lately;
    const { made, things, found } = this.#state;
    this.#o.keep({
      made,
      ...(found && { found }),
      ...(things.length && { things }),
      ...(all.length && { lately: all }),
    });
  }
  #other(from: readonly Made[]): Made {
    return this.#lately.other(from, (m) => m.id, this.#random);
  }
  /** Which of the exercises waited in the middle the last time. */
  #waits(saved: unknown): Pending | undefined {
    const id = (saved as Partial<Begun> | null | undefined)?.order;
    for (const script of this.#o.scripts) {
      const one = made(script, 2).find((m) => m.id === id);
      if (one) return { script, made: one };
    }
    return undefined;
  }
  #start(order: Order, script = this.#giant) {
    const { ask, know } = order;
    return {
      script,
      order,
      phase: (know ? "know" : order.trial ? "trial" : "mix") as Phase,
      mix: know ? answer(script, ask) : { base: ask.base ?? 0, extra: ask.extra ?? 0 },
      know: { at: 0, wrong: [], right: false },
      trial: { at: "guess", guess: null } as Trial,
      trying: { at: 0, step: "guess", guess: null } as Trying,
      verdict: null,
      struck: false,
      tried: null,
      missed: false,
      hints: 0,
      why: { wrong: [], picked: null },
    };
  }

  /** Comes to the bench. */
  come() {
    if (!this.#state.open) this.#set({ open: true, ...this.#asks() });
  }

  // ---- Where the metals come from
  /** What is asked about that before this order, when there is something and nobody is in the middle of a plate. */
  #asks(s: State = this.#state): Partial<State> {
    const { phase, order, test, made, found, know, trial, origin } = s;
    const { mine } = this.#o;
    if (origin || test || !mine?.there() || made < 1 || found >= 3) return {};
    const starts =
      phase === firstOf(order) &&
      (phase !== "know" || (!know.at && !know.right && !know.wrong.length)) &&
      (phase !== "trial" || trial.at === "guess") &&
      !this.begun &&
      !s.tried;
    if (!starts || (found === 1 && !mine.ore())) return {};
    const at = found === 0 ? "where" : found === 1 ? "ore" : "tin";
    return { phase: "origin", origin: this.#origin(at) };
  }
  #origin(at: Origin["at"]): Origin {
    return { at, of: shuffled(cluesOf(at).of, this.#random), wrong: [], right: false, look: null };
  }
  /** One can go to where copper comes from, so that is asked some time. */
  get digs() {
    return !!this.#o.mine?.there();
  }
  /** What is asked before the order that waits. */
  get asks(): "where" | "ore" | "tin" | null {
    const at = (this.#state.origin ?? this.#asks().origin)?.at;
    return at === "where" || at === "ore" || at === "tin" ? at : null;
  }
  #finds(found: Found) {
    this.#state = { ...this.#state, found };
    this.#kept();
    return { found };
  }
  /** Looks at one of the things on the bench from close by, or back: null. */
  peek(look: Clue | null) {
    const { origin } = this.#state;
    if (!origin || (look && !cluesOf(origin.at).clues.includes(look))) return;
    this.#set({ origin: { ...origin, look } });
  }
  #where(i: number) {
    const { origin } = this.#state;
    const it = origin?.of[i];
    if (!origin || !it || origin.right || origin.wrong.includes(i)) return;
    if (!rightOf(it))
      return this.#set({ origin: { ...origin, look: null, wrong: [...origin.wrong, i], last: i } });
    this.#set({
      origin: { ...origin, look: null, right: true, last: i },
      ...(origin.at === "tin" && this.#finds(3)),
    });
  }
  /** On: from the right answer to the stone, from there to the opening, and from the last one back to the work. */
  on() {
    const { origin } = this.#state;
    if (!origin) return;
    if (origin.at === "where" && origin.right) return this.#set({ origin: this.#origin("stone") });
    if (origin.at === "stone") {
      this.#o.mine?.wants();
      this.#o.onMoment("malachite");
      return this.#set({ origin: this.#origin("open"), ...this.#finds(1) });
    }
    if (origin.at === "open" || (origin.at === "tin" && origin.right)) this.#set(this.#works());
  }
  /** To the order that waited meanwhile. */
  #works(): Partial<State> {
    return { phase: firstOf(this.#state.order), origin: null };
  }
  /** What was brought goes into the fire. The view shows it, and then says `melted`. */
  smelt() {
    const { origin } = this.#state;
    if (origin?.at === "ore") this.#set({ origin: this.#origin("melts") });
  }
  melted() {
    const { origin } = this.#state;
    if (origin?.at !== "melts") return;
    this.#o.mine?.took();
    this.#set({ origin: this.#origin("tin"), ...this.#finds(2) });
  }

  /** Goes away from it, at any moment. What was begun waits there, and what is only being shown is over at once. */
  leave() {
    if (!this.#state.open) return;
    if (this.#state.phase === "pour" || this.#state.phase === "strike") this.cast();
    if (this.#state.phase === "fit") this.fitted();
    this.weighed();
    this.melted();
    this.shown();
    const { phase, test, origin, made, things } = this.#state;
    // What was found out is told, and the opening stays. A question waits as it is.
    if (origin?.at === "stone") this.on();
    const now = this.#state.origin;
    if (now?.at === "open" || (now?.at === "tin" && now.right))
      return this.#set({ ...this.#works(), open: false });
    if (now) return this.#set({ origin: { ...now, look: null }, open: false });
    if (phase === "over" || (test && phase === "done"))
      return this.#set({ ...this.#next(made, things), test: null, open: false });
    if (phase === "done") this.#set(this.#next(made, things));
    this.#set({ open: false });
  }

  /** What one chooses from now, in the order that it is shown: a bar or a reason. */
  get choice(): Choice | null {
    const { phase, know, order, why, trial, origin } = this.#state;
    const ask = order.know?.[know.at];
    if (phase === "origin" && origin?.of.length)
      return {
        found: origin.right ? (origin.last ?? -1) : -1,
        wrong: origin.wrong,
        pick: (i) => this.#where(i),
      };
    if (phase === "know" && ask)
      return {
        found: know.right ? ask.of.indexOf(ask.right) : -1,
        wrong: know.wrong.map((m) => ask.of.indexOf(m)),
        pick: (i) => {
          const metal = ask.of[i];
          if (metal) this.pick(metal);
        },
      };
    if (phase === "trial" && trial.at === "guess")
      return {
        found: -1,
        wrong: [],
        pick: (i) => {
          const guess = PAIR[i];
          if (guess) this.guess(guess);
        },
      };
    if (phase === "try" && this.#state.trying.step === "guess")
      return { found: -1, wrong: [], pick: (i) => this.expect(i) };
    if (phase === "why" && order.why)
      return {
        found: this.understood ? (why.picked ?? -1) : -1,
        wrong: why.wrong,
        pick: (i) => this.explain(i),
      };
    return null;
  }

  // ---- Which bar is which
  pick(metal: Metal) {
    const { phase, know, order } = this.#state;
    const ask = order.know?.[know.at];
    if (phase !== "know" || !ask || know.right || know.wrong.includes(metal)) return;
    this.#set({
      know: metal === ask.right ? { ...know, right: true } : { ...know, wrong: [...know.wrong, metal] },
    });
  }
  /** On from an answer about the bars. */
  known() {
    const { phase, know, order } = this.#state;
    if (phase !== "know" || !know.right) return;
    if (know.at + 1 < (order.know?.length ?? 0))
      return this.#set({ know: { at: know.at + 1, wrong: [], right: false } });
    this.#set({ phase: "mix" });
  }

  // ---- Why a plate is hammered
  guess(guess: (typeof PAIR)[number]) {
    const { phase, trial } = this.#state;
    if (phase === "trial" && trial.at === "guess") this.#set({ trial: { at: "load", guess } });
  }
  /** The weight came down. */
  weighed() {
    const { phase, trial } = this.#state;
    if (phase === "trial" && trial.at === "load") this.#set({ trial: { ...trial, at: "seen" } });
  }

  // ---- What a thing is good for
  /** What is tried now. */
  get attempt(): Attempt | null {
    const { phase, script, order, trying } = this.#state;
    const at = order.tries?.[trying.at];
    return (phase === "try" && at !== undefined && script.thing?.tries[at]) || null;
  }
  expect(guess: number) {
    const { trying } = this.#state;
    const { attempt } = this;
    if (trying.step !== "guess" || !attempt?.guesses[guess]) return;
    this.#set({ trying: { ...trying, guess, step: attempt.press ? "press" : "show" } });
  }
  /** What one wanted to see was shown. */
  shown() {
    const { phase, trying } = this.#state;
    if (phase === "try" && trying.step === "show") this.#set({ trying: { ...trying, step: "seen" } });
  }
  #tried() {
    const { trying, order } = this.#state;
    if (trying.step !== "seen") return;
    if (trying.at + 1 < (order.tries?.length ?? 0))
      return this.#set({ trying: { at: trying.at + 1, step: "guess", guess: null } });
    this.#set({ phase: "why" });
  }

  // ---- The parts
  /** Answers how much really changed, for there is a least and a most. */
  add(part: keyof Mix, by: number): number {
    const { phase, mix, script } = this.#state;
    if (phase !== "mix" || this.given.includes(part)) return 0;
    const now = Math.min(script.most[part], Math.max(0, mix[part] + by));
    if (now !== mix[part]) this.#set({ mix: { ...mix, [part]: now } });
    return now - mix[part];
  }
  hint() {
    const { phase, hints, order, test } = this.#state;
    if (phase === "mix" && !test && hints < order.hints.length) this.#set({ hints: hints + 1 });
  }
  /** Into the furnace. The view shows it, and then says `poured`. */
  pour() {
    const { script, order, mix } = this.#state;
    if (!this.ready) return;
    this.#set({ phase: "pour", struck: false, verdict: judge(script, order.ask, mix) });
  }
  /** The plate lies on the anvil, and waits for whoever plays. */
  poured() {
    if (this.#state.phase === "pour") this.#set({ phase: "strike" });
  }
  /** The hammer is lifted. The view shows what it does, and then says `cast`. */
  strike() {
    const { phase, trying } = this.#state;
    if (phase === "try" && trying.step === "press") return this.#set({ trying: { ...trying, step: "show" } });
    if (this.#state.phase === "strike" && !this.#state.struck) this.#set({ struck: true });
  }
  /** Something is being shown, and nothing else can begin until it is over. */
  get busy() {
    const { phase, struck, trial, trying, origin } = this.#state;
    return (
      origin?.at === "melts" ||
      (phase === "try" && trying.step === "show") ||
      (phase === "trial" && trial.at === "load") ||
      phase === "pour" ||
      phase === "fit" ||
      (phase === "strike" && struck)
    );
  }
  cast() {
    const { phase, order, mix, verdict, test } = this.#state;
    if ((phase !== "pour" && phase !== "strike") || !verdict) return;
    this.#set({
      phase: "told",
      missed: !verdict.right,
      ...(test && { test: { ...test, all: [...test.all, { order, mix, verdict }] } }),
    });
    if (!this.#build.includes(order)) this.#lately.add(order.id);
  }
  /** On from what came out: to the why, to another try, or to the next question of a test. And from the trial to the parts. */
  goOn() {
    const { phase, verdict, order, mix, test, made, things, trial } = this.#state;
    if (phase === "try") return this.#tried();
    if (phase === "trial" && trial.at === "seen") return this.#set({ trial: { ...trial, at: "look" } });
    if (phase === "trial" && trial.at === "look") return this.#set({ phase: "mix" });
    if (phase === "done") {
      this.#set(this.#next(made, things));
      // Among the plates of the giant. From one thing to another material nothing comes between (`come` may still ask).
      const asks = this.whole ? {} : this.#asks();
      if (asks.origin) this.#set(asks);
      return;
    }
    if (phase !== "told" || !verdict) return;
    if (test) return this.#ask();
    if (!verdict.right) return this.#set({ phase: "mix", verdict: null, tried: { mix, verdict } });
    if (order.tries?.length) return this.#set({ phase: "try" });
    this.#set(order.why ? { phase: "why" } : { phase: "done" });
  }

  // ---- Why it works
  explain(i: number) {
    const { phase, why, order } = this.#state;
    const reason = order.why?.reasons[i];
    if (phase !== "why" || !reason || why.wrong.includes(i) || this.#understood) return;
    this.#set({ why: { picked: i, wrong: reason.right ? why.wrong : [...why.wrong, i] } });
  }
  get #understood() {
    const { order, why } = this.#state;
    return why.picked !== null && !!order.why?.reasons[why.picked]?.right;
  }
  get understood() {
    return this.#understood;
  }
  /** On from the why: the plate goes to the giant. The view shows it, and then says `fitted`. */
  fit() {
    if (this.#state.phase === "why" && this.#understood) this.#set({ phase: "fit" });
  }
  fitted() {
    const { phase, order, made, things, script } = this.#state;
    if (phase !== "fit") return;
    const now = this.whole ? made : made + 1;
    // A card is a surprise. It comes once, after something was understood, and nothing was promised for it.
    const card = order.card && !this.#o.has(order.card) ? order.card : null;
    const all = script.thing && !things.includes(script.id) ? [...things, script.id] : things;
    this.#set({ phase: "done", made: now, things: all, card });
    this.#kept();
    if (card) this.#o.give(card);
    // A plate that was made up is the same moment as the one of the giant that it is like.
    this.#o.onMoment(order.plate ?? order.id);
  }
  seen() {
    if (this.#state.card) this.#set({ card: null });
  }

  // ---- The menu
  /** A test: orders of all kinds, one try for each, and no hints. */
  examine() {
    if (this.busy) return;
    this.#left = this.#questions();
    this.#since = this.#now();
    this.#set({ open: true, origin: null, test: { at: 0, count: this.#left.length, all: [] } });
    this.#ask();
  }
  /** Of every kind about as many, in any order, and none twice. */
  #questions(): Order[] {
    let all = made(this.#giant, 1);
    const turns = [...shuffled(kinds, this.#random), ...shuffled(kinds, this.#random)].slice(0, TEST);
    return shuffled(turns, this.#random).map((kind: Kind) => {
      const one = this.#other(all.filter((m) => m.kind === kind));
      all = all.filter((m) => m !== one);
      return testOf(this.#giant, one);
    });
  }
  #ask() {
    const { test } = this.#state;
    if (!test) return;
    const order = this.#left.shift();
    if (order) return this.#set({ ...this.#start(order), test: { ...test, at: test.all.length } });
    this.#set({ phase: "over" });
    this.#o.onFinish({
      correct: test.all.filter((t) => t.verdict.right).length,
      total: test.count,
      durationMs: this.#now() - this.#since,
    });
  }
  /** Back to the plates of the giant. */
  practise() {
    const { made, things } = this.#state;
    if (this.busy) return;
    this.#set({ ...this.#next(made, things), origin: null, test: null, open: true });
    // One came to the bench by this too. The other things begin at once, as from one of them to the next.
    if (!this.whole) this.#set(this.#asks());
  }
  /** The giant is taken apart, one begins with his foot, and the other things are gone. The cards stay. */
  again() {
    if (this.busy) return;
    this.#set({ ...this.#next(0, []), made: 0, things: [], origin: null, test: null });
    this.#kept();
  }
}

/** How it goes, for whoever listens around the game. Each plate is a round of its own. */
export function soFar({ phase, know, why, verdict, order, test, origin }: State) {
  const told = phase === "told" && verdict ? verdict.right : null;
  const reasons = order.why?.reasons;
  return {
    wrong: (origin?.wrong.length ?? 0) + know.wrong.length + why.wrong.length + Number(told === false),
    right:
      Number(!!origin?.right) +
      Number(know.right) +
      Number(told === true) +
      Number(why.picked !== null && !!reasons?.[why.picked]?.right),
    over: phase === "over" || (phase === "done" && !test),
    at: test ? "test" : origin ? `origin ${origin.at}` : order.id,
  };
}
