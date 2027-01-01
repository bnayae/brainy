/** Where bacteria gather under the scratch, from the left to the right. */
export const places = ["left", "middle", "right"] as const;
export type Place = (typeof places)[number];

export interface Germ {
  id: number;
  place: Place;
  /** Which one it came out of, when one became two. Null: it came in through the scratch. */
  from: number | null;
  /** Who swallowed it, and for how long it has been inside. */
  by: number | null;
  since: number;
}
export type Phase = "leaves" | "waits" | "goes" | "eats" | "spent";
/** A white blood cell. */
export interface Eater {
  id: number;
  kind: "macrophage" | "neutrophil";
  phase: Phase;
  /** Where it was sent. */
  at: Place | null;
  /** How many more it can swallow. */
  room: number;
  /** For how long it has been in this phase. */
  since: number;
}
/** How a round begins: how many bacteria in each place, and after how many seconds each of them becomes two. */
export interface Wave {
  germs: Partial<Record<Place, number>>;
  splits: Partial<Record<Place, number>>;
}

/** At most so many in one place. A phone draws all of them (docs/speed.md). */
export const MOST = 16;
/** A real one swallows from 3 to 20 and is finished (specs/2027-01-01-1329-immune-battle.md). */
export const ROOM = 10;
/** So many wait at the vessel, and another one comes after so many seconds. */
export const WAITING = 4;
const COMES = 6;
/** How long things take, in seconds. */
export const TIMES = {
  enters: 0.35,
  leaves: 1.8,
  goes: { macrophage: 1.5, neutrophil: 1.2 },
  bite: { macrophage: 0.5, neutrophil: 0.4 },
  inside: 2.4,
  spent: 2.6,
} as const;
/** In how many seconds one place that is full takes all the light from the cells, and in how many a clean one gives it back. */
const DIMS = 62;
const HEALS = 26;

/**
 * The battle under the skin, second by second. It knows no colour and no picture: whoever shows it looks at `germs`, `eaters`
 * and `light`, and finds each of them by its id.
 */
export class Battle {
  germs: Germ[] = [];
  eaters: Eater[] = [];
  /** How much light the living cells have, from 0 to 1. */
  light = 1;
  /** The vessel was asked for help, and is wide. */
  wide = false;
  /** Nothing splits and no light goes. Who is on the way arrives. */
  calm = false;
  #id = 1;
  #soon: { place: Place; at: number }[] = [];
  #splits: Wave["splits"] = {};
  #since: Record<Place, number> = { left: 0, middle: 0, right: 0 };
  #comes = 0;

  constructor() {
    this.eaters.push(this.#eater("macrophage", "waits", Number.POSITIVE_INFINITY));
  }
  #eater(kind: Eater["kind"], phase: Phase, room: number): Eater {
    return { id: this.#id++, kind, phase, at: null, room, since: 0 };
  }
  /** Another wave comes in. Those who are there already count, so that nothing vanishes. */
  begin({ germs, splits }: Wave) {
    this.calm = false;
    this.light = Math.max(this.light, 0.999);
    this.#splits = splits;
    this.#since = { left: 0, middle: 0, right: 0 };
    this.#soon = [];
    for (const place of places) {
      const here = this.at(place);
      const want = germs[place] ?? 0;
      for (const g of here.slice(want)) this.germs.splice(this.germs.indexOf(g), 1);
      for (let i = here.length; i < want; i++)
        this.#soon.push({ place, at: (i - here.length + 1) * TIMES.enters });
    }
  }
  /** All of it as it is when nothing moves any more: for whoever comes back, or asked for less motion. */
  settle() {
    for (const { place } of this.#soon) this.#enter(place);
    this.#soon = [];
    this.germs = this.germs.filter((g) => g.by === null);
    this.eaters = this.eaters.filter((e) => e.phase !== "spent");
    for (const e of this.eaters) Object.assign(e, { phase: "waits", at: null, since: 9 });
  }
  /** Those that nobody swallowed yet. */
  at(place: Place) {
    return this.germs.filter((g) => g.place === place && g.by === null);
  }
  /** How many are still there, or about to come in. */
  get left() {
    return this.germs.filter((g) => g.by === null).length + this.#soon.length;
  }
  get waiting() {
    return this.eaters.filter(
      (e) => e.kind === "neutrophil" && (e.phase === "waits" || e.phase === "leaves"),
    );
  }
  get macrophage() {
    return this.eaters.find((e) => e.kind === "macrophage") as Eater;
  }
  #enter(place: Place, from: number | null = null) {
    this.germs.push({ id: this.#id++, place, from, by: null, since: 0 });
  }

  /** The vessel gets wide, and the first ones squeeze out. */
  call() {
    if (this.wide) return;
    this.wide = true;
    this.#comes = 0;
    for (let i = 0; i < WAITING; i++) this.#leave(-i * 0.45);
  }
  /** As before anyone called: for whoever begins from the start again. */
  narrow() {
    this.wide = false;
    this.eaters = this.eaters.filter((e) => e.kind === "macrophage");
  }
  #leave(since = 0) {
    this.eaters.push({ ...this.#eater("neutrophil", "leaves", ROOM), since });
  }
  /** Sends one there. Null: nobody is free now. */
  send(kind: Eater["kind"], place: Place): Eater | null {
    const one =
      kind === "macrophage"
        ? this.macrophage
        : this.eaters.find(
            (e) => e.kind === kind && (e.phase === "waits" || (e.phase === "leaves" && e.since > 0.6)),
          );
    if (!one || (one.at === place && one.phase !== "waits")) return null;
    Object.assign(one, { at: place, phase: "goes", since: 0 });
    return one;
  }

  step(dt: number) {
    for (const g of this.germs) g.since += dt;
    this.germs = this.germs.filter((g) => g.by === null || g.since < TIMES.inside);
    for (const s of this.#soon) s.at -= dt;
    for (const s of this.#soon.filter((s) => s.at <= 0)) this.#enter(s.place);
    this.#soon = this.#soon.filter((s) => s.at > 0);
    for (const e of this.eaters) this.#eats(e, dt);
    this.eaters = this.eaters.filter((e) => e.phase !== "spent" || e.since < TIMES.spent);
    if (this.calm) return;
    this.#grow(dt);
    if (!this.wide) return;
    this.#comes += dt;
    if (this.waiting.length >= WAITING) this.#comes = 0;
    else if (this.#comes > COMES) {
      this.#comes = 0;
      this.#leave();
    }
  }
  #eats(e: Eater, dt: number) {
    e.since += dt;
    const on = (phase: Phase, at = e.at) => Object.assign(e, { phase, at, since: 0 });
    if (e.phase === "leaves" && e.since > TIMES.leaves) return void on("waits");
    if (e.phase === "goes" && e.since > TIMES.goes[e.kind]) return void on("eats");
    if (e.phase !== "eats") return;
    if (e.room <= 0) return void on("spent");
    const [germ] = this.at(e.at as Place);
    if (!germ) {
      // Whoever found the place clean is free again.
      if (e.since > 0.6) on("waits", null);
      return;
    }
    if (e.since < TIMES.bite[e.kind]) return;
    e.since = 0;
    e.room--;
    germ.by = e.id;
    germ.since = 0;
  }
  #grow(dt: number) {
    let dark = 0;
    for (const place of places) {
      const here = this.at(place);
      dark += here.length / MOST;
      const every = this.#splits[place];
      if (!every || !here.length) {
        this.#since[place] = 0;
        continue;
      }
      this.#since[place] += dt;
      if (this.#since[place] < every) continue;
      this.#since[place] = 0;
      for (const g of here.slice(0, MOST - here.length)) this.#enter(place, g.id);
    }
    this.light = Math.min(1, Math.max(0, this.light + dt * (dark ? -dark / DIMS : 1 / HEALS)));
  }
}
