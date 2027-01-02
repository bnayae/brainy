import { type Show, shows, solves } from "./fall";
import { type Act, type Id, type Idea, ideas, type Point, type Round, sideOf } from "./round";
import { slips } from "./slope";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** At which round. */
  at: number;
  round: Round;
  /** The question of the whole street is read, and nothing has begun yet. */
  opens: boolean;
  /** What is being shown now. Whoever plays may walk away meanwhile. */
  show: Show | null;
  /** The last choice. */
  picked: Act | null;
  /** It wasn't what one expected. */
  missed: boolean;
  /** What was tried here, and isn't it. */
  tried: Act[];
  hint: boolean;
  done: boolean;
  /** The mark is set, and now one turns the board up by oneself, so far already. Null: nothing is turned. */
  angle: number | null;
  /** The point at the side that is open, and those that were opened in this round and those like it. */
  point: Idea | null;
  seen: readonly Idea[];
  /** How often it wasn't what one expected, and how often it was, in all of the rounds. */
  misses: number;
  hits: number;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  round: Id;
  tried: Act[];
  /** Where the first answer was the right one, and where it wasn't. */
  first: Partial<Record<Id, boolean>>;
}
export interface Options {
  rounds: readonly Round[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  now?(): number;
}
/** The questions that count. */
const COUNT: readonly Id[] = [
  "first",
  "next",
  "float",
  "same",
  "layer",
  "grain",
  "tilt",
  "start",
  "load",
  "dare",
  "around",
];
/** One sees what happens whatever one expected, so there is nothing to try again. */
const ONCE: readonly Id[] = ["first", "twins", "float", "same", "tilt", "start", "load"];
/** As far as the board goes up, in degrees. */
const HIGHEST = 50;

/** The game, without anything that is seen. The view shows `state`, and tells when what it shows is over. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #state: State;
  #since: number;
  #now: () => number;
  #first: Partial<Record<Id, boolean>> = {};

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.rounds.length) throw new Error("No rounds");
    this.#state = this.#start(0);
    this.#resume(o.saved);
  }
  #resume(value: unknown) {
    const { round, tried, first } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    const at = this.#o.rounds.findIndex((r) => r.id === round);
    if (at < 0) return;
    const s = this.#start(at);
    if (Array.isArray(tried) && !ONCE.includes(s.round.id))
      s.tried = s.round.choices.map((c) => c.act).filter((a) => tried.includes(a) && !solves(s.round.id, a));
    for (const id of COUNT) {
      const was = typeof first === "object" ? first?.[id] : undefined;
      if (typeof was === "boolean") this.#first[id] = was;
    }
    this.#state = { ...s, opens: false };
  }
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { at, round, tried, done } = this.#state;
    const on = done ? this.#o.rounds[this.#after(at)] : round;
    if (!on || this.#o.rounds.indexOf(on) === 0) return null;
    return { round: on.id, tried: done ? [] : tried, first: { ...this.#first } };
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#o.rounds;
  }
  get last() {
    return this.#after(this.#state.at) >= this.#o.rounds.length;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }
  #start(at: number): State {
    const round = this.#o.rounds[at] as Round;
    const { misses = 0, hits = 0, seen = [] } = this.#state ?? {};
    return { at, round, opens: !!round.opens, show: null, picked: null, missed: false, tried: [], hint: false, done: false, angle: null, point: null, seen, misses, hits }; // biome-ignore format: in a line
  }
  /** The round after this one. The one with the twins is only for whoever didn't expect what came before it. */
  #after(at: number) {
    return this.#o.rounds[at + 1]?.id === "twins" && this.#first.first !== false ? at + 2 : at + 1;
  }

  /** Something can be chosen now. */
  get ready() {
    const { show, done, opens } = this.#state;
    return !show && !done && !opens;
  }
  act(act: Act) {
    const { round, tried } = this.#state;
    const { id } = round;
    if (!this.ready || !round.choices.some((c) => c.act === act)) return;
    const right = solves(id, act);
    // First the mark, and then one turns it up and sees.
    if (id === "tilt" && this.#state.angle === null)
      return this.#set({ picked: act, angle: 0, point: null, hint: false });
    if (COUNT.includes(id)) this.#first[id] ??= right;
    this.#set({
      show: shows(id, act),
      point: null,
      picked: act,
      missed: !right,
      tried: right || tried.includes(act) ? tried : [...tried, act],
      hint: false,
      done: right || ONCE.includes(id),
      angle: null,
      misses: this.#state.misses + Number(!right),
      hits: this.#state.hits + Number(right && id !== "story"),
    });
  }
  /** The board goes up, or down. Where it can't hold the box any more, the box slides. */
  turn(by: number): number {
    const { angle, show, done, picked } = this.#state;
    if (angle === null || show || done || !picked) return 0;
    const now = Math.min(HIGHEST, Math.max(0, angle + by));
    if (now < slips("wood")) this.#set({ angle: now });
    else this.act(picked);
    return now - angle;
  }
  /** The mark isn't there any more, and one sets another one. */
  let() {
    if (this.#state.angle !== null) this.#set({ angle: null, picked: null });
  }
  /** What was being shown is over, or whoever plays went away in the middle of it. */
  shown() {
    if (!this.#state.show) return;
    this.#set({ show: null });
    const { done, round } = this.#state;
    if (!done) return;
    this.#o.onMoment(round.id);
    if (!this.last) return;
    this.#o.onFinish({
      correct: COUNT.filter((id) => this.#first[id]).length,
      total: COUNT.length,
      durationMs: this.#now() - this.#since,
    });
  }
  /** What one reads now: what to do, or what came out of it. */
  get told(): { title: string; more: string } {
    const { round, opens, show, picked, missed, hint, done } = this.#state;
    if (opens && round.opens) return round.opens;
    // While it falls one looks, and nothing is given away.
    if (show) return { title: round.title, more: round.more };
    const open = round.points?.find((p) => p.id === this.#state.point);
    if (open) return open;
    const why = picked && round.tells[picked];
    if (done) return missed && why ? { title: why, more: round.why } : { title: round.done, more: round.why };
    if (this.#state.angle !== null && round.turns) return { title: round.title, more: round.turns };
    if (hint && round.hint) return { title: round.title, more: round.hint };
    return { title: round.title, more: (missed && why) || round.more };
  }
  /** On: from the question into the story, to the next round, and from the last one to the beginning. */
  next() {
    const { done, show, at, opens } = this.#state;
    if (opens) return this.#set({ opens: false });
    if (done && !show) this.begin(this.last ? 0 : this.#after(at));
  }
  /** The points at the sides, as long as nothing is being shown. `next`: the one that helps most now. */
  get points(): readonly (Point & { side: "left" | "right"; open: boolean; seen: boolean; next: boolean })[] {
    const { round, show, opens, point, seen } = this.#state;
    if (show || opens || !round.points) return [];
    const next = round.points.find((p) => !seen.includes(p.id));
    return ideas.flatMap((id) => {
      const p = round.points?.find((q) => q.id === id);
      if (!p) return [];
      return [
        {
          ...p,
          side: sideOf(id),
          open: point === id,
          seen: seen.includes(id),
          next: p === next && point !== id,
        },
      ];
    });
  }
  /** One of them was pressed. Another press closes it. */
  point(id: string) {
    const it = this.points.find((p) => p.id === id);
    if (!it) return;
    const { seen } = this.#state;
    this.#set({ point: it.open ? null : it.id, seen: it.seen ? seen : [...seen, it.id] });
  }
  /** Any round, from its beginning. */
  begin(at: number) {
    if (!this.#o.rounds[at]) return;
    if (!at) {
      this.#since = this.#now();
      this.#first = {};
    }
    this.#set(this.#start(at));
  }
  get hints() {
    const { hint, round } = this.#state;
    return this.ready && !hint && !!round.hint;
  }
  hint() {
    if (this.hints) this.#set({ hint: true });
  }
}

/** How it goes, for whoever listens. */
export const soFar = (s: State) => ({ wrong: s.misses, right: s.hits, over: s.done, at: s.round.id });
