import { leaps, type Show, shows, solves } from "./fall";
import { counts, fill, further, HELPS, hintOf, kindOf, land, leaves, marked, offered, reachOf, type Side, type Trip, testedOf, toldOf, turned, type WorldId } from "./leap"; // biome-ignore format: in a line
import { type Chance, type Made, make, ordered, told } from "./made";
import {
  type Act,
  type Id,
  type Idea,
  ideas,
  isWorld,
  onRails,
  type Point,
  type Round,
  sideOf,
} from "./round";
import { slips } from "./slope";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State extends Made {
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
  /** One is in another world, and sets the mark there. Null: at home. */
  trip: Trip | null;
  /** Where one jumped since this began, and all of them are looked at together. */
  been: readonly WorldId[];
  all: boolean;
  /** The point at the side that is open, and those that were opened in this round and those like it. */
  point: Idea | null;
  seen: readonly Idea[];
  /** Brought here by what one saw in another subject, and one's own place in the street waits. */
  visits: boolean;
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
  /** The worlds where one has jumped. */
  worlds?: readonly WorldId[];
}
export interface Options {
  rounds: readonly Round[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  /** From 0 to 1, as Math.random. */
  chance?: Chance;
  now?(): number;
}
/** The questions that count. */
const COUNT: readonly Id[] = [
  "first",
  "next",
  "float",
  "same",
  "leap",
  "layer",
  "grain",
  "tilt",
  "start",
  "load",
  "dare",
  "puff",
  "wall",
  "stones",
  "size",
  "around",
];
/** One sees what happens whatever one expected, so there is nothing to try again. */
const ONCE: readonly Id[] = [
  "first",
  "twins",
  "float",
  "same",
  "leap",
  "tilt",
  "start",
  "load",
  "puff",
  "wall",
  "stones",
  "size",
];
/** So many worlds, and then one looks at all of them together. */
const WORLDS = 3;
/** After so many that were worked out well one does it alone, until something doesn't come out. */
const ALONE = 2;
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
  /** In the order of this time, and how each of those that are made up came out the last time. */
  #rounds: readonly Round[];
  readonly #made: Partial<Record<Id, Made>> = {};
  readonly #chance: Chance;
  /** Every world where one was, until one was in all of them. */
  #worlds: WorldId[] = [];
  /** How many were worked out without a mistake, one after the other, and whether one does it alone now. */
  #row = 0;
  #alone = false;
  /** What waits for the end of a visit. */
  #waits: Begun | null = null;

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.rounds.length) throw new Error("No rounds");
    this.#chance = o.chance ?? Math.random;
    this.#rounds = ordered(o.rounds, this.#chance);
    this.#state = this.#start(0);
    this.#resume(o.saved);
  }
  #order(now?: string, was?: (id: Id) => boolean) {
    this.#rounds = ordered(this.#o.rounds, this.#chance, now, was);
  }
  /** Where this round is, and it is among them. -1: there is none. */
  #find(id: unknown) {
    if (typeof id !== "string" || !this.#o.rounds.some((r) => r.id === id)) return -1;
    // At the cart there isn't each of them every time.
    if (!this.#rounds.some((r) => r.id === id)) this.#order(id);
    return this.#rounds.findIndex((r) => r.id === id);
  }
  #resume(value: unknown) {
    const { round, tried, first, worlds } = (
      typeof value === "object" && value ? value : {}
    ) as Partial<Begun>;
    if (this.#find(round) < 0) return;
    if (Array.isArray(worlds)) this.#worlds = worlds.filter((w) => isWorld(w));
    for (const id of COUNT) {
      const was = typeof first === "object" ? first?.[id] : undefined;
      if (typeof was === "boolean") this.#first[id] = was;
    }
    // What one did already stays behind, whatever comes first this time.
    this.#order(round, (id) => this.#first[id] !== undefined);
    const s = this.#start(this.#find(round));
    if (Array.isArray(tried) && !ONCE.includes(s.round.id))
      s.tried = s.round.choices
        .map((c) => c.act)
        .filter((a) => tried.includes(a) && !solves(s.round.id, a, s));
    this.#state = { ...s, opens: false };
  }
  /** What is in the middle now and is worth coming back to, or null. A visit isn't: what waits is what was there before it. */
  get begun(): Begun | null {
    const { at, round, tried, done, visits } = this.#state;
    if (visits) return this.#waits && { ...this.#waits, first: { ...this.#first } };
    const on = done ? this.#rounds[this.#after(at)] : round;
    if (!on || on.id === this.#rounds[0]?.id) return null;
    return {
      round: on.id,
      tried: done ? [] : tried,
      first: { ...this.#first },
      ...(this.#worlds.length && { worlds: this.#worlds }),
    };
  }
  get state() {
    return this.#state;
  }
  /** All that there are. */
  get rounds() {
    return this.#o.rounds;
  }
  get last() {
    return this.#after(this.#state.at) >= this.#rounds.length;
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
    const plain = this.#rounds[at] as Round;
    const { id } = plain;
    const how =
      id === "leap"
        ? { offers: offered(this.#worlds, this.#chance) }
        : make(id, this.#chance, this.#made[id]);
    if (how) this.#made[id] = how;
    // What is said of each world is chosen once one is there (leap.ts).
    const choices = (how?.offers ?? []).flatMap((act) => plain.choices.find((c) => c.act === act) ?? []);
    const round = id === "leap" ? { ...plain, choices } : how ? told(plain, how) : plain;
    const { misses = 0, hits = 0, seen = [] } = this.#state ?? {};
    const { ride, board, wet, tree, throws, offers } = how ?? {};
    return { ride, board, wet, tree, throws, offers, at, round, opens: !!round.opens, show: null, picked: null, missed: false, tried: [], hint: false, done: false, angle: null, trip: null, been: [], all: false, point: null, seen, visits: false, misses, hits }; // biome-ignore format: in a line
  }
  /** The round after this one. The one with the twins is only for whoever didn't expect what came before it. */
  #after(at: number) {
    return this.#rounds[at + 1]?.id === "twins" && this.#first.first !== false ? at + 2 : at + 1;
  }

  /** Something can be chosen now. */
  get ready() {
    const { show, done, opens, trip } = this.#state;
    return !show && !done && !opens && !trip;
  }
  act(act: Act) {
    const { round, tried } = this.#state;
    const { id } = round;
    if (!this.ready || !round.choices.some((c) => c.act === act)) return;
    // First one goes there, and nobody is asked anything before.
    if (id === "leap" && isWorld(act))
      return this.#set({ picked: act, trip: land(act, this.#chance, this.#alone ? "alone" : "guess"), point: null, hint: false }); // biome-ignore format: in a line
    const right = solves(id, act, this.#state);
    // First the mark, and then one turns it up and sees.
    if (id === "tilt" && this.#state.angle === null)
      return this.#set({ picked: act, angle: 0, point: null, hint: false });
    if (COUNT.includes(id)) this.#first[id] ??= right;
    this.#set({
      show: shows(id, act, this.#state),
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
    const { angle, show, done, picked, board } = this.#state;
    if (angle === null || show || done || !picked) return 0;
    const now = Math.min(HIGHEST, Math.max(0, angle + by));
    if (now < slips(board?.on ?? "wood")) this.#set({ angle: now });
    else this.act(picked);
    return now - angle;
  }
  /** In another world: the mark goes up or down, or there are more metres or fewer. Gives how much really changed. */
  mark(by: number): number {
    const { trip, show, done } = this.#state;
    if (!trip || show || done) return 0;
    if (trip.step === "guess") {
      this.guess(by > 0 ? "more" : "less");
      return 0;
    }
    const now = turned(trip, by);
    if (now === trip) return 0;
    // After the jump it is over once both are the same.
    const over = !!trip.came && marked(now);
    this.#set({ trip: now, missed: false, hint: false, ...(over && { done: true }) });
    if (over) this.#over();
    return counts(now) ? now.n - trip.n : now.mark - trip.mark;
  }
  /** Higher than a metre, or not so high. Whoever guesses it goes on to work it out. */
  guess(side: Side) {
    const { trip, show } = this.#state;
    if (trip?.step !== "guess" || show) return;
    const right = side === reachOf(trip.world);
    if (!right) this.#row = 0;
    this.#set({ trip: right ? further(trip) : { ...trip, guessed: side, off: true }, point: null, hint: false, missed: !right }); // biome-ignore format: in a line
  }
  /** What the button does there: the next step of the sum, and after it the jump. */
  leap() {
    const { trip, show, done, misses, hits, been } = this.#state;
    if (!trip || show || done || trip.came || trip.step === "guess") return;
    const right = marked(trip);
    if (!leaves(trip)) {
      if (!right) this.#row = 0;
      return this.#set({ trip: right ? further(trip) : { ...trip, off: true }, point: null, hint: false, missed: !right }); // biome-ignore format: in a line
    }
    this.#first.leap ??= right;
    this.#row = right ? this.#row + 1 : 0;
    this.#alone = this.#row >= ALONE;
    this.#worlds = [...this.#worlds.filter((w) => w !== trip.world), trip.world];
    this.#set({
      show: leaps(trip),
      point: null,
      hint: false,
      missed: !right,
      done: right,
      been: [...been, trip.world],
      misses: misses + Number(!right),
      hits: hits + Number(right),
    });
    // After the last of them all of them are new again.
    if (this.#worlds.length >= 8) this.#worlds = [trip.world];
  }
  /** Home from another world, to choose again. */
  home() {
    const { trip, show, done } = this.#state;
    if (!trip || show) return;
    if (done || trip.came) return this.#on();
    this.#set({ trip: null, picked: null, point: null, hint: false, missed: false });
  }
  /** The mark isn't there any more, and one sets another one. */
  let() {
    if (this.#state.angle !== null) this.#set({ angle: null, picked: null });
  }
  /** What was being shown is over, or whoever plays went away in the middle of it. */
  shown() {
    if (!this.#state.show) return;
    const { done, trip } = this.#state;
    // It came out otherwise, so one sets it right.
    this.#set({ show: null, ...(trip && !done && { trip: { ...trip, came: true } }) });
    if (done) this.#over();
  }
  #over() {
    const { round } = this.#state;
    // In the other worlds it is a whole discovery once they stand beside one another.
    if (round.id !== "leap" || this.#state.been.length >= WORLDS) this.#o.onMoment(round.id);
    if (!this.last) return;
    const counts = COUNT.filter((id) => this.#rounds.some((r) => r.id === id));
    this.#o.onFinish({
      correct: counts.filter((id) => this.#first[id]).length,
      total: counts.length,
      durationMs: this.#now() - this.#since,
    });
  }
  /** What one reads now: what to do, or what came out of it. */
  get told(): { title: string; more: string } {
    const { round, opens, show, picked, missed, hint, done, visits, trip, all } = this.#state;
    const first = (visits && round.comes) || round.opens;
    if (opens && first) return first;
    if (all && round.ends) return round.ends.all;
    // While it falls one looks, and nothing is given away.
    if (show) return trip ? testedOf(round, trip) : { title: round.title, more: round.more };
    const open = this.#points.find((p) => p.id === this.#state.point);
    if (open) return open;
    if (trip) {
      const told = toldOf(round, trip, done);
      const more = hint && !done && hintOf(round, trip);
      return more ? { ...told, more } : told;
    }
    const why = picked && round.tells[picked];
    if (done) return missed && why ? { title: why, more: round.why } : { title: round.done, more: round.why };
    if (this.#state.angle !== null && round.turns) return { title: round.title, more: round.turns };
    if (hint && round.hint) return { title: round.title, more: round.hint };
    return { title: round.title, more: (missed && why) || round.more };
  }
  /** On: from the question into the story, to the next round, and from the last one to the beginning. */
  next() {
    const { done, show, at, opens, visits } = this.#state;
    if (opens) return this.#set({ opens: false });
    if (!done || show) return;
    if (this.#state.trip) return this.#on();
    const to = this.last ? 0 : this.#after(at);
    const on = visits && onRails.includes(this.#rounds[to]?.id as Id);
    // A visit ends where the next place begins, and whoever was in the middle of the street goes on from there.
    if (visits && !on && this.#waits) return this.leave();
    this.#begin(to, on);
  }
  /** From this world to another one, or to where all of them stand together. What was before stays as it was. */
  #on() {
    const { been, at, visits } = this.#state;
    if (been.length >= WORLDS) return this.#set({ trip: null, all: true, done: true, missed: false });
    this.#set({ ...this.#start(at), opens: false, visits, been });
  }
  /** What they say now. In another world only those that help at this step, about that world. At home there are none beside the ruler. */
  get #points(): readonly Point[] {
    const { round, trip, done } = this.#state;
    if (round.id !== "leap") return round.points ?? [];
    if (!trip || done) return [];
    const kinds = kindOf(round, trip.world).points;
    const here = (round.points ?? []).filter((p) => HELPS[trip.step].includes(p.id));
    return here.map((p) => {
      const it = { ...p, ...kinds?.[p.id] };
      return { ...it, title: fill(it.title, trip), more: fill(it.more, trip) };
    });
  }
  /** The points at the sides, as long as nothing is being shown. `next`: the one that helps most now. */
  get points(): readonly (Point & { side: "left" | "right"; open: boolean; seen: boolean; next: boolean })[] {
    const { show, opens, point, seen } = this.#state;
    const all = this.#points;
    if (show || opens) return [];
    const next = all.find((p) => !seen.includes(p.id));
    return ideas.flatMap((id) => {
      const p = all.find((q) => q.id === id);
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
  begin(id: string) {
    this.#begin(this.#find(id));
  }
  #begin(at: number, visits = false) {
    if (!this.#rounds[at]) return;
    // What comes after the first one is another each time. It stands where it stood.
    if (["layer", "puff"].includes(this.#rounds[at]?.id ?? "")) this.#order();
    if (!visits) this.#waits = null;
    if (!at) {
      this.#since = this.#now();
      this.#first = {};
    }
    this.#set({ ...this.#start(at), visits });
  }
  /** Another subject leads to this round. One's own place in the street waits meanwhile. */
  visit(id: string) {
    const at = this.#find(id);
    if (at < 0) return;
    const waits = this.#state.visits ? this.#waits : this.begun;
    this.#begin(at, true);
    this.#waits = waits;
    this.#set({ opens: !!(this.#state.round.comes ?? this.#state.round.opens) });
  }
  /** The visit is over, also in the middle of it: back to where one was. */
  leave() {
    if (!this.#state.visits) return;
    const waits = this.#waits && { ...this.#waits, first: { ...this.#waits.first, ...this.#first } };
    this.#waits = null;
    this.#state = this.#start(0);
    this.#resume(waits);
    this.#set({});
  }
  get hints() {
    const { hint, round, trip, show, done } = this.#state;
    const asked = round.id === "leap" ? !!trip && !show && !done : this.ready;
    return asked && !hint && !!round.hint;
  }
  hint() {
    if (this.hints) this.#set({ hint: true });
  }
}

/** How it goes, for whoever listens. */
export const soFar = (s: State) => ({ wrong: s.misses, right: s.hits, over: s.done, at: s.round.id });
