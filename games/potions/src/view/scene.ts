import {
  ASIDE,
  type Brew,
  CAULDRON,
  onGlass,
  PLACES,
  type Room,
  SCALE,
  type Sign,
  START,
  stepOf,
} from "@brainy/world/potions";
import type { Sound } from "@brainy/world/street";
import {
  answerOf,
  type Bottle,
  EVEN,
  far,
  GLOW,
  HEATS,
  type Heat,
  isRight,
  type Session,
  SIDES,
  type Side,
  type Spot,
  type State,
  type Task,
  TURNS,
} from "../logic";
import { lines, MARK } from "./signs";

/** What the page shows of what goes on: how strong and how long it shone, which beat it is, and what was poured. */
export interface Gauge {
  bright: number;
  long: number;
  beat: number;
  /** How many parts of each pour are in already. */
  parts: number;
  /** A number that changes while one looks on. */
  number: number | null;
  /** Which marks the crystal reached. */
  reached: readonly number[];
}
const NOTHING: Gauge = { bright: 0, long: 0, beat: 0, parts: 0, number: null, reached: [] };

/** How a colour looks that has currents in it. */
const pale = (hex: string, k: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
const brew = (colour: string, light: number, k = 0.75): Brew => ({ colour, bright: pale(colour, k), light });
const scale = (at: number): Brew => brew(SCALE[Math.round(at)] ?? SCALE[EVEN] ?? "#ffffff", 1.25);
/** The glow before it began, and how strong it shines by its parts. */
const DARK = brew("#4a7cab", 0.72, 0.65);
const shines = (parts: number) =>
  brew(parts < 1.5 ? "#4a9fd8" : "#62ccff", 0.3 + 0.7 * parts, parts < 1.5 ? 0.6 : 0.85);
const LIQUID = brew("#7fb8e8", 1.1);
const WATER = brew("#9fdcf2", 1);
/** The three bottles over the cauldron, for each potion. */
const BOTTLES: Record<State["potion"], [Brew, Brew, Brew]> = {
  light: [brew("#bfeaf5", 1), brew("#dfe9f2", 1), brew("#8fb4ff", 1)],
  ice: [brew("#8fc4ee", 1), WATER, brew("#8fc4ee", 1)],
  colour: [brew(SCALE[1], 1), WATER, brew(SCALE[12] ?? "#654fdb", 1)],
};
/** What is in a bottle on the shelf. */
export const filled = ({ potion, side }: Bottle): Brew =>
  potion === "light" ? shines(3) : potion === "ice" ? brew("#d5ecfa", 1, 0.9) : scale(sideColour(side));
/** Where on the scale it is when this is left over. */
export const sideColour = (s: Side) => ({ acid: 1, even: EVEN, base: 13 })[s];

/** From the places of the task, in tenths of a metre, to the glass. */
const MIDDLE = 1.1;
export const onPot = ({ x, y }: Spot) => onGlass(x / 10, MIDDLE + y / 10);
/** So fast the crystal grows, in tenths of a metre a second. */
const PACE = 4.2;
/** How long it shines for one part of its time, in seconds, and how long one looks on after it is over. */
const PART = 1.15;
const STAYS = 1;
/** In what comes one after the other: seconds for each. */
const POUR = 0.34;
const TENFOLD = 1.5;

/** Where the marks stand when one counts beats: the first, the second, and a dot for each gap. */
export function wayOf(t: Extract<Task, { ask: "when" }>) {
  const side = -Math.sign(t.touch.x);
  const gap = Math.min(3.4, 15 / t.far);
  const at = (n: number): Spot => ({ x: t.touch.x + side * gap * n, y: t.touch.y });
  return {
    gap,
    near: at(t.near),
    far: at(t.far),
    dots: Array.from({ length: t.far - 1 }, (_, i) => at(i + 1)),
  };
}
/** The heat that was chosen, or that a change leads to. Whoever turns it right gets where it is enough. */
function heatOf(t: Task, i: number): Heat {
  if (t.ask === "need") return HEATS[i] as Heat;
  if (t.ask !== "mend") return "cold";
  if (isRight(t, i) && TURNS[i] !== "same")
    return HEATS.find((h) => GLOW[h].bright >= t.need.bright && GLOW[h].long >= t.need.long) ?? t.was;
  const by = TURNS[i] === "warmer" ? 1 : TURNS[i] === "colder" ? -1 : 0;
  return HEATS[Math.max(0, Math.min(2, HEATS.indexOf(t.was) + by))] as Heat;
}

/** What happens once a bottle is full. Never the same twice in a row. */
const JOYS = ["wave", "pulse", "swirl", "sparks"] as const;

/** Shows in the room what the session knows. It waits while something is explained, and goes on from there. */
export class Scene {
  readonly #s: Session;
  readonly #sound: Sound;
  readonly #stop: () => void;
  readonly #listeners = new Set<() => void>();
  #room: Room | null = null;
  #gauge = NOTHING;
  #shown: State | null = null;
  #t = 0;
  #joy: (typeof JOYS)[number] = "wave";
  #glad = Number.POSITIVE_INFINITY;
  /** Everything waits, such as while a board is read. */
  still = false;

  constructor(session: Session, sound: Sound) {
    this.#s = session;
    this.#sound = sound;
    this.#stop = session.subscribe(() => this.#see());
  }
  get gauge() {
    return this.#gauge;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #tell(g: Partial<Gauge>) {
    const now = { ...this.#gauge, ...g };
    const same = (Object.keys(now) as (keyof Gauge)[]).every(
      (k) => String(now[k]) === String(this.#gauge[k]),
    );
    if (same) return;
    this.#gauge = now;
    for (const f of this.#listeners) f();
  }
  attach(room: Room | null) {
    this.#room = room;
    this.#shown = null;
    room?.flasks.show(this.#s.state.shelf.map(filled), true);
    this.#see();
  }
  /** What the places on the floor say now. */
  signs(s: State): Sign[] {
    const { task: t } = s;
    if (s.phase === "why") return [{ drawing: lines.dot }, { drawing: lines.dot }, { drawing: lines.dot }];
    return this.#s.order.map((i): Sign => {
      if (t.ask === "need") return { drawing: [lines.cold, lines.mild, lines.warm][i] };
      if (t.ask === "mend") return { drawing: [lines.warmer, lines.same, lines.colder][i] };
      if (t.ask === "left") return { colour: SCALE[sideColour(SIDES[i] as Side)] };
      if ("of" in t) return { text: `${t.of[i]}` };
      return { drawing: MARK[i] };
    });
  }
  #see() {
    const s = this.#s.state;
    const was = this.#shown;
    this.#shown = s;
    const room = this.#room;
    if (s.task !== was?.task) {
      this.#t = 0;
      this.#tell(NOTHING);
    }
    if (s.phase === "runs" && was?.phase !== "runs") {
      this.#t = 0;
      this.#tell({ ...NOTHING, reached: [] });
      this.#sound.play("pour");
      // One steps aside, and sees all of it.
      room?.go(ASIDE[0], ASIDE[1]);
    }
    if (s.phase !== was?.phase && was) {
      if (s.phase === "off" || (s.phase === "why" && was.phase === "why")) this.#sound.play("thud");
      if (s.phase === "fill" || (s.phase === "why" && was.phase === "runs")) this.#sound.play("right");
      // To where no sign is hidden, unless one goes somewhere by oneself.
      if (s.phase === "off" || s.phase === "ask" || (s.phase === "why" && was.phase === "runs"))
        room?.go(START[0], START[1]);
      if (s.phase === "fill") {
        this.#t = 0;
        room?.go(ASIDE[0], ASIDE[1]);
      }
      if (s.phase === "done") this.#fills(s);
    }
    if (!room) {
      // Without the 3D what would be shown there is over at once.
      if (s.phase === "runs") queueMicrotask(() => this.#end());
      return;
    }
    const { places, painting, flasks } = room;
    places.there = this.#s.ready;
    places.closed.clear();
    for (const i of [0, 1, 2]) if (!this.#s.open(i)) places.closed.add(i);
    const signs = s.phase === "why" ? `why ${s.why?.of}` : s.task;
    if (this.#signs !== signs || !was) places.signs(this.signs(s));
    this.#signs = signs;
    if (s.shelf !== was?.shelf && s.phase !== "done") flasks.show(s.shelf.map(filled));
    if (painting && s.task !== was?.task) this.#rest(s);
  }
  #signs: unknown;

  /** How it stands before anything was tried. */
  #rest({ task: t, potion }: State) {
    const p = this.#room?.painting;
    if (!p) return;
    BOTTLES[potion].forEach((b, i) => {
      p.bottles[i as 0 | 1 | 2] = b;
      this.#room?.pours.colour(i, b.colour, b.bright);
    });
    // The crystal that it begins with comes by hand, so there is nothing in that bottle.
    p.fill[2] = potion === "ice" ? 0 : 0.72;
    p.boils = 0;
    p.stirs = 0.1;
    p.frozen = 0;
    p.grows = false;
    p.other.z = 0;
    if (this.#room) this.#room.pours.much.fill(0);
    switch (t.ask) {
      case "need":
      case "mend":
        p.brew = DARK;
        break;
      case "half":
        p.brew = shines(1);
        break;
      case "last":
      case "when":
      case "meet": {
        p.brew = LIQUID;
        const put = (v: typeof p.touch, s: Spot, z: number) =>
          v.set(CAULDRON.x + s.x / 10, MIDDLE + s.y / 10, z);
        put(p.touch, t.touch, 0);
        if (t.ask === "meet") put(p.other, t.other, 1);
        // So far one saw it grow already.
        if (t.ask === "when") p.frozen = (far(t.touch, wayOf(t).near) + 0.15) / 10;
        break;
      }
      case "left":
        p.brew = scale(EVEN);
        break;
      case "hid":
        p.brew = scale(stepOf(t.had + t.pour));
        break;
      case "water":
        p.brew = scale(t.from);
    }
  }

  /** Every moment, from the room. */
  tick(dt: number) {
    const s = this.#s.state;
    const p = this.#room?.painting;
    if (!p || this.still || s.point) return;
    this.#joys(dt);
    if (s.phase === "fill" || s.phase === "done") this.#again(s.task, dt, p);
    if (s.phase !== "runs" || s.chosen === null) return;
    this.#t += dt;
    if (this.#run(s.task, s.chosen, this.#t, p)) this.#end();
  }
  /** What is ready to be poured: a light that is over is made once more, and ice is warmed until it's liquid again. */
  #again(t: Task, dt: number, p: NonNullable<Room["painting"]>) {
    const was = this.#t;
    this.#t += dt;
    if (t.ask === "need" || t.ask === "mend") {
      const pours = this.#room?.pours;
      if (was < 0.9) pours?.much.fill(this.#t < 0.9 ? 1 : 0);
      if (was < 0.9 && this.#t >= 0.9) p.brew = shines(GLOW[heatOf(t, answerOf(t))].bright);
    }
    if ("touch" in t && p.frozen > 0) p.frozen = Math.max(0, p.frozen - dt * 1.3);
  }
  #end() {
    const s = this.#s.state;
    if (s.phase !== "runs") return;
    const p = this.#room?.painting;
    if (p) {
      p.boils = 0;
      p.grows = false;
      this.#room?.pours.much.fill(0);
    }
    this.#tell(this.#last(s.task, s.chosen ?? 0));
    this.#s.over();
  }
  /** What the page shows when it is over, however it came there. */
  #last(t: Task, i: number): Partial<Gauge> {
    if (t.ask === "need" || t.ask === "mend") return { ...GLOW[heatOf(t, i)] };
    if (t.ask === "half") return { number: t.from / 2 ** t.steps, parts: t.steps };
    if (t.ask === "last" || t.ask === "meet") return { reached: [0, 1, 2] };
    if (t.ask === "when") return { beat: t.far * t.beats, reached: [0, 1] };
    if (t.ask === "left") return { parts: t.pours.reduce((n, p) => n + Math.abs(p), 0) };
    if (t.ask === "water") return { number: t.of[answerOf(t)], parts: t.times };
    return { parts: Math.abs(t.pour) };
  }
  /** One moment of it, `at` seconds after it began. True: it is over. */
  #run(t: Task, i: number, at: number, p: NonNullable<Room["painting"]>): boolean {
    const pours = this.#room?.pours;
    switch (t.ask) {
      case "need":
      case "mend": {
        const { bright, long } = GLOW[heatOf(t, i)];
        const lit = at - 0.9;
        if (pours) pours.much.fill(at < 0.9 && t.ask === "need" ? 1 : 0);
        p.boils = lit > 0 && lit < long * PART ? bright / 4 : 0;
        if (lit <= 0) return false;
        const over = lit >= long * PART;
        p.brew = over ? DARK : shines(bright);
        this.#tell({ bright, long: Math.min(long, Math.floor((lit / PART) * 4) / 4) });
        return lit > long * PART + STAYS;
      }
      case "half": {
        const step = Math.min(t.steps, Math.floor(at / 1.2));
        p.brew = shines(Math.min(4.5, 1 + step * 1.15));
        p.boils = step / 3;
        this.#tell({ number: t.from / 2 ** step, parts: step });
        return at > t.steps * 1.2 + STAYS + 0.6;
      }
      case "last":
      case "meet": {
        const grown = Math.max(0, at - 0.3) * PACE;
        const way = t.marks.map((m) => Math.min(far(m, t.touch), t.ask === "meet" ? far(m, t.other) : 99));
        // Until the last mark, and where two meet until they do.
        const end = t.ask === "meet" ? far(t.touch, t.other) / 2 : Math.max(...way);
        p.frozen = Math.min(grown, end + 0.3) / 10;
        p.grows = grown < end;
        const reached = [0, 1, 2].filter((k) => (way[k] ?? 99) <= grown);
        if (reached.length > this.#gauge.reached.length) this.#sound.play("bell");
        this.#tell({ reached });
        return grown > end + PACE * 1.4;
      }
      case "when": {
        const { near, far: to } = wayOf(t);
        const all = t.far * t.beats;
        const beat = Math.min(0.55, 6.5 / all);
        const now = t.near * t.beats + Math.max(0, at - 0.4) / beat;
        const k = Math.min(1, now / all);
        const grown = k * far(t.touch, to);
        p.frozen = (Math.max(grown, far(t.touch, near)) + 0.15) / 10;
        p.grows = k < 1;
        const count = Math.min(all, Math.floor(now));
        if (count !== this.#gauge.beat && this.#gauge.beat) this.#sound.play("tap");
        this.#tell({ beat: count, reached: k < 1 ? [0] : [0, 1] });
        return now > all + STAYS / beat;
      }
      case "left": {
        const parts = Math.floor(at / POUR);
        let [n, left] = [parts, 0];
        let from = -1;
        for (const q of t.pours) {
          const here = Math.min(Math.abs(q), n);
          left += Math.sign(q) * here;
          if (n < Math.abs(q) && from < 0) from = q > 0 ? 0 : 2;
          n -= here;
        }
        const all = t.pours.reduce((m, q) => m + Math.abs(q), 0);
        pours?.much.fill(0);
        if (from >= 0 && pours) pours.much[from] = 1;
        p.boils = from >= 0 ? 0.5 : 0;
        p.stirs = 0.5;
        p.brew = scale(stepOf(left));
        this.#tell({ parts: Math.min(all, parts) });
        return at > all * POUR + STAYS;
      }
      case "hid": {
        // As it would have been with so much in it: first that, and then what was poured in.
        const had = Math.sign(t.had) * (t.of[i] ?? 1);
        const parts = Math.min(Math.abs(t.pour), Math.floor(Math.max(0, at - 1.3) / POUR));
        const runs = at > 1.3 && parts < Math.abs(t.pour);
        if (pours) pours.much[t.pour > 0 ? 0 : 2] = runs ? 1 : 0;
        p.boils = runs ? 0.5 : 0;
        p.brew = scale(stepOf(had + Math.sign(t.pour) * parts));
        this.#tell({ parts });
        return at > 1.3 + Math.abs(t.pour) * POUR + STAYS + 0.3;
      }
      case "water": {
        const times = Math.min(t.times, Math.floor(at / TENFOLD));
        if (pours) pours.much[1] = at < t.times * TENFOLD && at % TENFOLD < TENFOLD * 0.7 ? 1 : 0;
        const now = t.from < EVEN ? t.from + times : t.from - times;
        p.stirs = 0.5;
        p.brew = scale(now);
        this.#tell({ number: now, parts: times });
        return at > t.times * TENFOLD + STAYS;
      }
    }
  }

  /** The tap runs, and the room is glad with whoever made it. */
  #fills(s: State) {
    const mine = s.shelf.at(-1);
    if (!mine) return;
    const others = JOYS.filter((j) => j !== this.#joy);
    this.#joy = others[Math.floor(Math.random() * others.length)] ?? "wave";
    this.#glad = 0;
    this.#sound.play("pour");
    this.#room?.flasks.fill(filled(mine));
  }
  #joys(dt: number) {
    const p = this.#room?.painting;
    const was = this.#glad;
    this.#glad += dt;
    if (!p || was > 3.4) return;
    const at = this.#glad;
    const first = (t: number) => was < t && at >= t;
    if (first(0.9)) {
      this.#sound.play("bell");
      this.#room?.player?.glad();
      if (this.#joy === "wave") this.#room?.player?.cheer();
    }
    const on = at > 0.9 && at < 3;
    if (this.#joy === "pulse") p.brew = { ...p.brew, light: on ? 2 + Math.sin(at * 7) : 1.4 };
    if (this.#joy === "swirl") p.stirs = on ? 1 : 0.1;
    if (this.#joy === "sparks") p.boils = on ? 1 : 0;
  }
  /** Where the three places are, for whoever presses one from afar. */
  go(i: number) {
    const at = PLACES[i];
    if (at) this.#room?.go(at[0], at[1]);
  }
  dispose() {
    this.#stop();
    this.#listeners.clear();
  }
}
