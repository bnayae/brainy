import {
  type Hangs,
  type Idea as InWater,
  mirrored,
  type Physics,
  type Push,
  type Rails,
  type Scene as Seen,
  STANDS,
  type StageName,
  spots,
  type Thought,
  type Tilt,
  views,
} from "@brainy/world/physics";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import {
  type Act,
  type Id,
  type Layer,
  type Load,
  MARKS,
  type Ride,
  rolls,
  type Session,
  type Show,
  type State,
  slips,
  stops,
} from "../logic";
import { layerNames } from "./signs";

/** Metres from the middle of the circles: nearer than the first one chooses, and further than the second one went away. */
const NEAR = 2.9;
const AWAY = 3.6;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** How steep the board is while one chooses, in degrees. */
const REST = 6;
const stages: Partial<Record<Id, StageName>> = {
  ...{ float: "water", same: "water", around: "earth" },
  ...{ layer: "slope", grain: "slope", tilt: "slope", start: "slope", load: "slope", dare: "slope" },
  ...{ puff: "cart", wall: "cart", stones: "cart", size: "cart" },
};
const stageOf = (id: Id): StageName => stages[id] ?? "tree";
const hangs: Partial<Record<Id, Hangs>> = { first: "iron", twins: "twins", next: "apple" };
/** From the camera for a round of each place. */
const from = {
  tree: views.tree,
  water: views.water,
  slope: views.slope,
  cart: views.cart,
  earth: views.hill,
};
/** From right to left. One alone is in the middle, and two have the middle between them. */
const places = ({ choices: [a, b, c] }: State["round"]) =>
  (c ? [a, b, c] : b ? [a, null, b] : [null, a, null]).map((it) => it ?? null);
/** What is in this circle now, if anything. */
export function choiceAt(state: State, spot: string | null) {
  const i = spots.findIndex((s) => s.id === spot);
  const s = spots[i];
  if (!s || state.opens || state.done || state.angle !== null || s.stage !== stageOf(state.round.id))
    return null;
  return places(state.round)[i % 3] ?? null;
}
/** What one already knows from the rounds before. What one is asked about isn't among it. */
const known: Partial<Record<Id, readonly Layer[]>> = {
  ...{ layer: [], grain: [], dare: ["ice", "smooth", "rough", "coarse", "rubber"] },
};
const markOf = (on: Layer) => ({ name: layerNames[on], at: slips(on) });
/** What the board shows when it stands still. */
function tiltOf({
  round: { id },
  board = { on: "wood" },
  done,
  tried,
  picked,
  point,
  angle,
  show,
}: State): Tilt {
  const marks =
    id === "dare"
      ? [{ name: "הסימן", at: slips(board.on), colour: "green" }]
      : id === "tilt"
        ? picked && picked in MARKS
          ? [{ name: "סימנת כאן", at: MARKS[picked as keyof typeof MARKS] }]
          : []
        : id === "layer" || id === "grain"
          ? [...tried, ...(done && !show && picked && !tried.includes(picked) ? [picked] : [])].map((a) =>
              markOf(a as Layer),
            )
          : [];
  const tries = id === "layer" || id === "grain" || id === "dare";
  // Until one tries something else the dare has ordinary wood on it.
  const on = (tries && done && picked ? picked : id === "dare" ? "wood" : board.on) as Layer;
  const lowered = id === "start" && done;
  const asks = id === "tilt" || id === "dare" ? board.on : null;
  return {
    on,
    angle: lowered ? (board.to ?? REST) : done ? slips(on) : (angle ?? REST),
    slid: done && !(lowered && (board.to ?? REST) < stops(on)),
    halted: lowered && (board.to ?? REST) < stops(on),
    two: id === "load",
    marks,
    known: (known[id] ?? (["ice", "wood", "rubber"] as const)).filter((l) => l !== asks).map(markOf),
    forces: id === "tilt" && angle !== null,
    idea: point as Thought | null,
  };
}
/** What one ride of the cart is called on its mark, next to the one that it is compared with. */
const named = (id: Id, { stones, wall, big }: Load) =>
  id === "wall"
    ? wall
      ? "עם קיר"
      : "בלי קיר"
    : id === "size"
      ? big
        ? "בלון גדול"
        : "בלון קטן"
      : stones
        ? `${stones} אבנים`
        : "ריקה";
/** What the cart shows when it stands still. */
function railsOf({ round: { id }, ride, done, point }: State): Rails {
  const { mouth, before, now } = ride as Ride;
  const { lasts, far, at } = rolls(now);
  const mark = (load: Load) => ({ name: named(id, load), far: rolls(load).far });
  const more = { mouth, wall: now.wall, stones: now.stones, small: !now.big, knows: id !== "puff", idea: point as Push | null }; // biome-ignore format: in a line
  if (!done) return { ...more, far: 0, full: 1, flags: before ? [mark(before)] : [] };
  // After the first time one looks once more at the moment in which the two push one another.
  if (!before)
    return { ...more, far: at(lasts * 0.9), full: 0.72, blows: true, knows: true, flags: [{ name: "עד כאן", far }] }; // biome-ignore format: in a line
  return { ...more, far, full: 0, flags: [mark(before), mark(now)] };
}
/** From the side to which the air has room. */
const viewsOf = (ride?: Ride) => (ride?.mouth === "left" ? { ...views, ...mirrored } : views);
/** What is seen when nothing moves. */
const seen = (state: State): Seen => {
  const stage = stageOf(state.round.id);
  const still = { hour: "dusk", hangs: null, fell: 0 } as const;
  if (stage === "slope") return { ...still, tilt: tiltOf(state) };
  return stage === "cart" ? { ...still, rails: railsOf(state) } : orchardOf(state);
};
const orchardOf = ({ round: { id }, wet, tree, throws, done, tried, picked, point }: State): Seen => ({
  hour: id === "around" ? "night" : "noon",
  hangs: id === "story" && !done ? null : (hangs[id] ?? null),
  drop: tree,
  fell: id === "next" ? (done ? 4 : 3) : done && hangs[id] ? 4 : 0,
  guess: id === "next" && !done && tried.length ? Number(picked ?? tried.at(-1)) : null,
  water: wet ? { left: wet.swapped ? wet.sinks : wet.floats, right: wet.swapped ? wet.floats : wet.sinks, cubes: id === "same" } : null, // biome-ignore format: in a line
  wet: done,
  idea: point as InWater | null,
  speeds:
    id === "around"
      ? [...tried, ...(done ? (["8"] as Act[]) : [])].map(
          (a) => throws?.[a as keyof typeof throws] ?? Number(a),
        )
      : [],
});

/**
 * What the orchard shows for what is done. It only follows the session, and tells it when something that takes time is
 * over. Without the 3D (`town` and `orchard` are null) the same goes on, and only faster.
 */
export class Scene {
  #session: Session;
  #sound: Sound;
  #town: Town | null = null;
  #orchard: Physics | null = null;
  #stop: () => void;
  #was: State;
  #gone = false;
  /** Counts what was begun, so that what is over already says nothing. */
  #turn = 0;
  #changes = false;
  /** The camera stands where one sees the circles. */
  #chooses = false;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  /** The place is ready, or gone. Whoever left in the middle of something finds it as it is afterwards. */
  attach(town: Town | null, orchard: Physics | null) {
    this.#town = town;
    this.#orchard = orchard;
    this.#turn++;
    this.#changes = false;
    this.#session.shown();
    const now = this.#session.state;
    this.#was = now;
    orchard?.set(seen(now));
    this.#chooses = false;
    if (orchard) orchard.every = () => this.#near();
    if (orchard) town?.over(orchard.wonders);
    if (now.opens) this.#opens(now);
    this.#signs();
  }
  /** What is asked before the first step: of the whole street one sees all of it, and of the cart only the cart. */
  #opens({ ride }: State) {
    this.#town?.look(ride ? viewsOf(ride).cart : views.way);
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }
  /** Whoever wants to walk does, whatever is being shown. */
  walk() {
    if (this.#session.state.opens) this.#session.next();
    if (!this.#chooses) this.#town?.look(null);
  }
  /** Whether one chooses now, and stands by the circles. Then one sees all of them, and what they are about. */
  #close(): boolean {
    const { round, opens, done, show, angle } = this.#session.state;
    if (!this.#town || opens || done || show || angle !== null) return false;
    const { x, z } = this.#town.at;
    const at = STANDS[stageOf(round.id)];
    return Math.hypot(x - at.x, z - at.z) < (this.#chooses ? AWAY : NEAR);
  }
  #near() {
    const { show, angle } = this.#session.state;
    if (this.#close() !== this.#chooses && !show && angle === null) this.#back();
  }
  /** The camera goes to where one chooses, or back to the player. */
  #back() {
    const { round, ride, opens, done } = this.#session.state;
    this.#chooses = this.#close();
    if (this.#chooses) this.#town?.look(ride ? viewsOf(ride).cart : from[stageOf(round.id)]);
    // What was solved is looked at as long as one wants to.
    else if (!done && !opens) this.#town?.look(null);
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    if (now.show && now.show !== was.show) void this.#play(now.show);
    else if (now.point !== was.point) this.#think(now);
    else if (now.angle !== was.angle) this.#turns(now, was);
    else if (now.round !== was.round || (was.done && !now.done) || now.opens !== was.opens)
      this.#begin(now, stageOf(was.round.id) !== stageOf(now.round.id));
    this.#signs();
  }
  /** One looks up the way, to where it goes on, and may walk meanwhile. */
  async #ahead(turn: number) {
    this.#town?.look(views.ahead);
    await wait(2600);
    if (!this.#gone && turn === this.#turn) this.#back();
  }
  #think({ round, point }: State) {
    const stage = stageOf(round.id);
    if (stage === "slope") this.#orchard?.slope.think(point as Thought | null);
    else if (stage === "cart") this.#orchard?.cart.think(point as Push | null);
    else this.#orchard?.water.think(point as InWater | null);
  }
  /** One turns the board up by oneself, and meanwhile whoever plays stands aside. */
  #turns(now: State, was: State) {
    if (now.angle === null) return this.#back();
    if (was.angle === null) {
      this.#chooses = false;
      this.#town?.look(views.slides);
      this.#orchard?.slope.pin(tiltOf(now));
    }
    this.#orchard?.slope.turn(now.angle);
  }
  /** `goes`: it goes on at another place. */
  #begin(now: State, goes: boolean) {
    const turn = ++this.#turn;
    this.#chooses = false;
    if (now.opens) this.#opens(now);
    else this.#back();
    if (goes && stageOf(now.round.id) === "slope" && !this.#chooses) void this.#ahead(turn);
    if (!this.#orchard) return;
    // The circles come once what was there before is gone.
    this.#changes = true;
    void this.#orchard.to(seen(now)).then(() => {
      if (this.#gone || turn !== this.#turn) return;
      this.#changes = false;
      this.#signs();
    });
  }
  /** The circles of this round, and once it is solved there are none. */
  #signs() {
    const { round, done, show, opens, angle } = this.#session.state;
    const over = opens || done || !!show || angle !== null || this.#changes;
    this.#orchard?.rings.show(
      stageOf(round.id),
      places(round).map((c) => (c && !over ? c.word : null)),
    );
    // Only where there is a single one. Among several, the one that calls would be taken for the answer.
    const calls = !over && round.choices.length === 1 ? `${stageOf(round.id)}-1` : null;
    this.#town?.beckon(calls);
  }
  async #play(show: Show) {
    const turn = ++this.#turn;
    this.#changes = false;
    const on = () => !this.#gone && turn === this.#turn;
    const [town, orchard] = [this.#town, this.#orchard];
    if (town && orchard) {
      const view =
        show.what === "story"
          ? views.legend
          : show.what === "throw"
            ? views.earth
            : show.what === "drop"
              ? views.drop
              : show.what === "raise" || show.what === "lower"
                ? views.slides
                : show.what === "puff"
                  ? viewsOf(this.#session.state.ride)[show.load.wall ? "apart" : "rolls"]
                  : views.fall;
      town.look(view);
      // First one stands there and the camera too, so that nothing of it is missed.
      for (let i = 0; i < 40 && on() && !town.stands; i++) await wait(50);
      if (on()) await wait(450);
      if (on()) await this.#shows(orchard, show);
    } else await wait(300);
    if (!on()) return;
    const { done, missed, round } = this.#session.state;
    if (done && !missed) {
      this.#sound.play("right");
      if (round.id !== "story") town?.glad();
    }
    // It is looked at for a moment, and then one chooses again.
    if (!done && town) await wait(900);
    if (!on()) return;
    this.#session.shown();
    if (!done) this.#back();
  }
  #slides() {
    this.#sound.play("throw");
  }
  async #shows(orchard: Physics, show: Show) {
    switch (show.what) {
      case "story": {
        const over = orchard.legend();
        await wait(820);
        this.#sound.play("thud");
        return over;
      }
      case "fall":
        this.#sound.play("throw");
        return orchard.fall();
      case "next":
        this.#sound.play("throw");
        return orchard.fall(4);
      case "mark":
        return orchard.guess(show.units);
      case "drop": {
        const over = orchard.water.drop();
        await wait(480);
        this.#sound.play("thud");
        return over;
      }
      case "raise":
        await orchard.slope.raise(show.on, show.to, show.two);
        this.#slides();
        await orchard.slope.slide();
        return orchard.slope.pin(tiltOf({ ...this.#session.state, show: null }));
      case "lower":
        await orchard.slope.raise(show.on, show.from);
        this.#slides();
        return orchard.slope.slide(show.to, show.stops);
      case "puff": {
        const state = { ...this.#session.state, show: null };
        this.#sound.play("throw");
        await orchard.cart.puff(rolls(show.load));
        if (state.round.id !== "puff") return orchard.cart.pin(railsOf(state));
        // So far it came. And then the same moment once more.
        orchard.cart.pin(railsOf(state));
        await wait(700);
        return orchard.cart.go(railsOf(state));
      }
      case "throw":
        this.#sound.play("throw");
        return orchard.throwAt(show.speed);
    }
  }
}
