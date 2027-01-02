import { onAtlas, type Plot, type Point, plots } from "@brainy/world/town/atlas";
import { mapOf, streetOf } from "@brainy/world/town/places";
import { layPins, type Spot } from "./pins";

/** The screen, in pixels, and how much of it is taken at the top and at the bottom. */
export interface Screen {
  wide: number;
  high: number;
  top: number;
  foot: number;
}
/** A place or a game as it stands on the screen now. */
export interface Pin {
  id: string;
  /** The middle of its box, in pixels of the screen. */
  x: number;
  y: number;
  /** The spot that it is about. */
  spot: Spot;
  /** That spot is off the screen. */
  away: boolean;
}

/** From how far a finger drags, and doesn't touch. */
export const DRAGS = 8;
/** A throw slows down like the globe does, and what is asked for comes like there too (town/globe). */
const SLOWS = 2.6;
const COMES = 4.2;
/** How fast the map comes back from beyond its end, and how far beyond it a finger can pull it, in pixels. */
const BACK = 6;
const GIVES = 110;
/**
 * How much is seen beyond the end of the city, in metres. To the sides a wide screen may see more, or one couldn't drag it
 * straight down to a place that is narrower than the screen.
 */
const ENDS = 6;
const KEEPS = 13;
/** How fast a name takes its place, and the most pixels in a second that it runs there. */
const SETTLES = 12;
const RUNS = 2400;
/** How far one may drag from where the map opened until only what is on the screen keeps its name, in pixels. */
const LEAVES = 70;
/** How much of the next place is seen when the map opens, and from how much on a place says its name, in pixels. */
const SHOWS: Spot = [100, 104];

const between = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(Math.max(v, a), b));
const within = (p: Plot, [x, y]: Point) =>
  x >= p.left && y >= p.top && x <= p.left + p.wide && y <= p.top + p.high;
/** Later ones lie on top. */
const order = Object.keys(plots).reverse();
/** The place that is at a point of the map. */
export const placeAt = (at: Point) => order.find((id) => within(plots[id] as Plot, at));

/**
 * How one moves over the map of the city: dragging, throwing, its soft ends, and where the names stand meanwhile. It
 * knows nothing of how it looks. Places are in metres (town/atlas.ts), and the screen is in pixels.
 */
export class Roam {
  /** What is in the middle of the free part of the screen. */
  look: Point = [0, 0];
  /** Pixels for each metre. */
  scale = 1;
  pins: Pin[] = [];
  /** Whoever plays. When that is off the screen it waits at the edge. */
  me: { x: number; y: number; spot: Spot; away: boolean } = { x: 0, y: 0, spot: [0, 0], away: false };
  #o: { spot: string; at: string; me: Point; shut: readonly string[]; calm?: boolean };
  #screen: Screen = { wide: 0, high: 0, top: 0, foot: 0 };
  #speed: Point = [0, 0];
  #goes: Point | null = null;
  #held = false;
  /** Where one looked when everything was put in its place. */
  #laid: Point = [0, 0];
  /** Where the map opens on this screen, and where the names stand then. */
  #starts: Point = [0, 0];
  #first = new Map<string, Spot>();
  /** What the finger did just now, to know how fast it lets go. */
  #trail: { time: number; x: number; y: number }[] = [];

  constructor(options: { spot: string; at: string; me: Point; shut: readonly string[]; calm?: boolean }) {
    this.#o = options;
  }

  /** The place in the middle of the screen, or the one closest to it. */
  get over(): string {
    const at = placeAt(this.look);
    if (at) return at;
    const far = (p: Plot) => Math.hypot(...off(nearest(p, this.look), this.look));
    return order.reduce((a, b) => (far(plots[b] as Plot) < far(plots[a] as Plot) ? b : a));
  }
  /** It moves by itself, after a throw or on the way to somewhere. */
  get runs(): boolean {
    return !!this.#goes || Math.hypot(...this.#speed) * this.scale > 60;
  }
  /** Which pictures are needed now: what is on the screen, and what is half a screen away from it. */
  get near(): string[] {
    const { wide, high } = this.#screen;
    const box = this.#box(-wide / 2, -high / 2);
    return order.filter((id) => {
      const [w, h] = meet(plots[id] as Plot, box);
      return w > 0 && h > 0;
    });
  }

  /** The screen has this size from now on. The first time it opens where whoever plays is. */
  size(screen: Screen) {
    // Whoever hasn't dragged it yet still sees it as it opens, also when the screen turns or a part of it is taken.
    const opens = !this.#screen.wide || this.#home;
    this.#screen = screen;
    this.scale = Math.min(18, Math.sqrt(screen.wide * screen.high) / 46);
    this.#starts = this.#rest();
    const look = opens ? this.#starts : this.#hold(this.look);
    this.look = this.#starts;
    this.#first.clear();
    this.#lay(0);
    this.#first = new Map(this.pins.map((p) => [p.id, [p.x, p.y]]));
    this.look = look;
    this.#speed = [0, 0];
    this.#goes = null;
    this.#lay(0);
  }

  grab(time: number) {
    this.#held = true;
    this.#goes = null;
    this.#speed = [0, 0];
    this.#trail = [{ time, x: 0, y: 0 }];
  }
  /** The finger has moved since `grab`, in pixels. */
  drag(x: number, y: number, time: number) {
    const last = this.#trail.at(-1);
    if (!this.#held || !last) return;
    this.#move([(last.x - x) / this.scale, (last.y - y) / this.scale]);
    this.#trail = [...this.#trail.filter((t) => time - t.time < 90), { time, x, y }];
  }
  drop(time: number) {
    const [from, to] = [this.#trail[0], this.#trail.at(-1)];
    this.#held = false;
    this.#trail = [];
    // Whoever holds still before letting go doesn't throw.
    if (!from || !to || this.#o.calm || time - to.time > 60 || to.time - from.time < 8) return;
    const each = -1000 / (to.time - from.time) / this.scale;
    this.#speed = [(to.x - from.x) * each, (to.y - from.y) * each];
  }
  /** A wheel, or the arrows of a keyboard: this many pixels further. */
  push(x: number, y: number) {
    const from = this.#goes ?? this.look;
    this.#to([from[0] + x / this.scale, from[1] + y / this.scale]);
  }
  /** Back to whoever plays. */
  home() {
    this.#to(this.#starts);
  }
  #to(at: Point) {
    this.#speed = [0, 0];
    this.#goes = this.#hold(at);
  }

  /** What a touch at this point of the screen means: the place that is there, if it isn't the one that one is in. */
  touch(x: number, y: number): string | undefined {
    const [mx, my] = this.#middle;
    const id = placeAt([this.look[0] + (x - mx) / this.scale, this.look[1] + (y - my) / this.scale]);
    return id === this.#o.spot ? undefined : id;
  }

  /** One picture further. Says whether anything still moves. */
  step(dt: number): boolean {
    const was = this.#laid;
    if (!this.#held) {
      const held = this.#hold(this.look);
      const out = off(held, this.look);
      const beyond = Math.hypot(...out) > 0.01;
      if (this.#goes) {
        const much = this.#o.calm ? 1 : 1 - Math.exp(-dt * COMES);
        const way = off(this.#goes, this.look);
        this.look = [this.look[0] + way[0] * much, this.look[1] + way[1] * much];
        if (Math.hypot(...way) * this.scale < 0.5) {
          this.look = this.#goes;
          this.#goes = null;
        }
      } else {
        const slows = Math.exp(-dt * (beyond ? 14 : SLOWS));
        this.#speed = [this.#speed[0] * slows, this.#speed[1] * slows];
        if (Math.hypot(...this.#speed) * this.scale < 8) this.#speed = [0, 0];
        const much = beyond ? (this.#o.calm ? 1 : 1 - Math.exp(-dt * BACK)) : 0;
        this.look = [
          this.look[0] + this.#speed[0] * dt + out[0] * much,
          this.look[1] + this.#speed[1] * dt + out[1] * much,
        ];
      }
    }
    const settles = this.#lay(dt);
    return this.#held || !!this.#goes || settles || Math.hypot(...off(this.look, was)) * this.scale > 0.02;
  }

  /** Where a point of the map is on the screen. */
  on([x, y]: Point): Spot {
    const [mx, my] = this.#middle;
    return [mx + (x - this.look[0]) * this.scale, my + (y - this.look[1]) * this.scale];
  }
  get #middle(): Spot {
    const { wide, high, top, foot } = this.#screen;
    return [wide / 2, (top + high - foot) / 2];
  }

  /** A finger goes wherever there is a place. Beyond that the map gives less and less. */
  #move(by: Point) {
    const next: Point = [this.look[0] + by[0], this.look[1] + by[1]];
    const over = (p: Point) => closest(Object.values(plots), p);
    const [now, then] = [over(this.look), over(next)];
    const had = Math.hypot(...off(this.look, now)) * this.scale;
    const gets = Math.hypot(...off(next, then)) * this.scale;
    if (gets <= had || gets < 0.5) this.look = next;
    else {
      const share = Math.max(0, 1 - had / GIVES) ** 2;
      this.look = [this.look[0] + by[0] * share, this.look[1] + by[1] * share];
    }
  }
  /** The nearest point that the map stays at: over a place, and where the city ends, seeing only a little beyond it. */
  #hold(at: Point, ids: readonly string[] = order): Point {
    const { wide, high, top, foot } = this.#screen;
    const half = [wide, high - top - foot].map((v) => v / 2 / this.scale - ENDS) as Point;
    half[0] = Math.min(KEEPS, half[0]);
    return closest(
      ids.flatMap((id) => stands(id, half)),
      at,
    );
  }
  /** The free part of the screen on the map, smaller by this many pixels on each side. */
  #box(x = 0, y = 0, look = this.look): Plot {
    const { wide, high, top, foot } = this.#screen;
    const [w, h] = [(wide - 2 * x) / this.scale, (high - top - foot - 2 * y) / this.scale];
    return { left: look[0] - w / 2, top: look[1] - h / 2, wide: w, high: h };
  }

  /** Where the map opens: on whoever plays, and moved only as far as it takes to see that there is more beside this place. */
  #rest(): Point {
    const { spot, me } = this.#o;
    const start = this.#hold(me, [spot]);
    const need = SHOWS.map((v) => (v + 6) / this.scale) as Point;
    let best: Point | undefined;
    for (const id of order) {
      const p = plots[id] as Plot;
      if (id === spot) continue;
      const view = this.#box(0, 0, start);
      const by = [0, 1].map((k) => {
        const [a, l] = k ? [p.top, p.high] : [p.left, p.wide];
        const [b, m] = k ? [view.top, view.high] : [view.left, view.wide];
        const want = Math.min(need[k] as number, l);
        return Math.max(0, a + want - (b + m)) || Math.min(0, a + l - want - b);
      }) as Point;
      const at: Point = [start[0] + by[0], start[1] + by[1]];
      // Whoever plays stays well on the screen.
      if (!within(this.#box(40, 52, at), me) || Math.hypot(...off(this.#hold(at), at)) > 0.01) continue;
      if (!best || Math.hypot(...off(at, start)) < Math.hypot(...off(best, start))) best = at;
    }
    return best ?? start;
  }

  /**
   * The map is where it opened, or almost: everything one gets to from here is there, also what is off the screen. Whoever
   * drags it away looks at the places themselves, and there every name stands on its own.
   */
  get #home(): boolean {
    return Math.hypot(...off(this.look, this.#starts)) * this.scale < LEAVES;
  }
  /** What stands on the map now, and where it wants to be. */
  #marks(): { id: string; at: Point }[] {
    const { spot, at, shut } = this.#o;
    const home = this.#home;
    const view = this.#box(4, 4);
    const room = SHOWS.map((v) => v / this.scale) as Point;
    const out: { id: string; at: Point }[] = [];
    for (const [id, p] of Object.entries(plots)) {
      const map = mapOf(id);
      if (!map) continue;
      const start = onAtlas(id, map.start);
      if (id !== spot) {
        const seen = meet(p, view);
        const gate = mapOf(spot)?.gates[id];
        if (seen[0] >= room[0] && seen[1] >= room[1])
          // Its name stays on it, however little of it is seen.
          out.push({
            id,
            at: [0, 1].map((k) => {
              const [a, l] = k ? [p.top, p.high] : [p.left, p.wide];
              const [b, m] = k ? [view.top, view.high] : [view.left, view.wide];
              const half = (room[k] as number) / 2;
              return between(start[k] as number, Math.max(a, b) + half, Math.min(a + l, b + m) - half);
            }) as Point,
          });
        else if (gate && home) out.push({ id, at: onAtlas(spot, gate) });
        // The way back to the square is always there.
        else if (id === "square") out.push({ id, at: start });
      } else if (at !== spot && (home || within(view, start))) out.push({ id, at: start });
      for (const [game, gate] of Object.entries(map.gates)) {
        if (streetOf(game) !== id || game === at || shut.includes(game)) continue;
        const there = onAtlas(id, gate);
        if ((id === spot && home) || within(view, there)) out.push({ id: game, at: there });
      }
    }
    return out.filter((m) => !shut.includes(m.id));
  }
  /** Everything takes its place, softly. Says whether something is still on its way. */
  #lay(dt: number): boolean {
    const moved = off(this.look, this.#laid);
    this.#laid = this.look;
    const { wide, high, top, foot } = this.#screen;
    const small = Math.min(wide, high) < 600;
    const size: Spot = small ? [96, 98] : [116, 118];
    const area = { left: 6, top, right: wide - 6, bottom: high - foot - 8 };
    const mine = this.on(this.#o.me);
    const me: Spot = [
      between(mine[0], area.left + 30, area.right - 30),
      between(mine[1], area.top + 36, area.bottom - 42),
    ];
    this.me = { x: me[0], y: me[1], spot: mine, away: Math.hypot(...off(mine, me)) > 30 };
    const marks = this.#marks();
    const spots = marks.map((m) => this.on(m.at));
    const inArea = ([x, y]: Spot): Spot => [
      between(x, area.left + size[0] / 2, area.right - size[0] / 2),
      between(y, area.top + size[1] / 2, area.bottom - size[1] / 2),
    ];
    // At first they only go along with the map, as they stood when it opened. So none of them runs across the others.
    const by = off(this.look, this.#starts);
    const along = marks.map(({ id }): Spot | undefined => {
      const at = this.#home ? this.#first.get(id) : undefined;
      if (!at) return undefined;
      const now: Spot = [at[0] - by[0] * this.scale, at[1] - by[1] * this.scale];
      return id === "square" ? inArea(now) : now;
    });
    const rest = layPins(
      spots.filter((_, i) => !along[i]),
      area,
      size,
      [me, ...along.filter((p) => !!p)],
    );
    const places = along.map((p) => p ?? (rest.shift() as Spot));
    const much = dt && !this.#o.calm ? 1 - Math.exp(-dt * SETTLES) : 1;
    let settles = false;
    this.pins = marks.map(({ id }, i) => {
      const [spot, to] = [spots[i] as Spot, places[i] as Spot];
      const old = this.pins.find((p) => p.id === id);
      let [x, y] = to;
      if (old) {
        // With the map first, and then to where it has room.
        const from: Spot = [old.x - moved[0] * this.scale, old.y - moved[1] * this.scale];
        const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
        const k = dt && !this.#o.calm ? Math.min(much, (RUNS * dt) / (long || 1)) : 1;
        [x, y] = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
        // Whatever is on the screen whole stays so. What went off it at first comes back softly.
        const whole = inArea([old.x, old.y]).every((v, k) => Math.abs(v - (k ? old.y : old.x)) < 1);
        if (id === "square" || (!along[i] && whole)) [x, y] = inArea([x, y]);
        if (Math.hypot(x - to[0], y - to[1]) < 0.3) [x, y] = to;
        else settles = true;
      }
      const away = spot[0] < 0 || spot[1] < 0 || spot[0] > wide || spot[1] > high;
      return { id, x, y, spot, away };
    });
    return settles;
  }
}

const off = (a: readonly [number, number], b: readonly [number, number]): Point => [a[0] - b[0], a[1] - b[1]];
/** What lies beside each place, side by side: left, right, top and bottom. */
const beside = Object.fromEntries(
  Object.entries(plots).map(([id, p]) => {
    const [x, y] = [p.left + p.wide, p.top + p.high];
    const sides: Plot[] = [
      { ...p, left: p.left - 4, wide: 4 },
      { ...p, left: x, wide: 4 },
      { ...p, top: p.top - 4, high: 4 },
      { ...p, top: y, high: 4 },
    ];
    return [
      id,
      sides.map((side, i) => {
        const near = Object.keys(plots).filter((to) => {
          const [w, h] = meet(plots[to] as Plot, side);
          return to !== id && w > 0 && h > 0;
        });
        const k = i < 2 ? 1 : 0;
        const long = near.reduce((sum, to) => sum + meet(plots[to] as Plot, side)[k], 0);
        return { near, whole: long > 0.9 * (k ? p.high : p.wide) };
      }),
    ];
  }),
);
/**
 * Where the middle of the screen may stay over a place, for a screen that reaches this far from there. Towards the end of
 * the city it stops earlier, so that the screen isn't half empty, and towards another place there is a way without a gap.
 */
function stands(id: string, reach: Point): Plot[] {
  const p = plots[id] as Plot;
  const sides = beside[id] ?? [];
  const from: Point = [p.left, p.top];
  const long: Point = [p.wide, p.high];
  // For left to right, and for top to bottom: from where to where.
  const all = [0, 1].map((k) => {
    const size = long[k] as number;
    const [a, b] = [0, 1].map((i) =>
      sides[2 * k + i]?.whole ? -2 : Math.min(Math.max(reach[k] as number, 0), size / 2),
    ) as [number, number];
    return [(from[k] as number) + a, (from[k] as number) + size - b];
  }) as [Point, Point];
  const box = ([[l, r], [t, b]]: readonly [Point, Point]): Plot => ({
    left: l,
    top: t,
    wide: r - l,
    high: b - t,
  });
  const ways = sides.flatMap(({ near, whole }, i) =>
    whole
      ? []
      : near.map((to) => {
          const q = plots[to] as Plot;
          const [along, k] = i < 2 ? [1, 0] : [0, 1];
          const [start, end] = along ? [q.top, q.top + q.high] : [q.left, q.left + q.wide];
          const [a, b] = all[along] as Point;
          const much = Math.max(reach[along] as number, 0);
          const first = from[along] as number;
          let low = start > first ? Math.max(a, start + much) : a;
          let high = end < first + (long[along] as number) ? Math.min(b, end - much) : b;
          // A place too narrow for the screen has a way through its middle.
          if (low > high) low = high = between((start + end) / 2, a, b);
          const way: Point = [...(all[k] as Point)];
          const edge = from[k] as number;
          if (i % 2) way[1] = edge + (long[k] as number) + 2;
          else way[0] = edge - 2;
          return box(along ? [way, [low, high]] : [[low, high], way]);
        }),
  );
  return [box(all), ...ways];
}
/** The nearest point of a box. */
const nearest = (p: Plot, [x, y]: Point): Point => [
  between(x, p.left, p.left + p.wide),
  between(y, p.top, p.top + p.high),
];
const closest = (boxes: readonly Plot[], at: Point): Point =>
  boxes
    .map((p) => nearest(p, at))
    .reduce((a, b) => (Math.hypot(...off(b, at)) < Math.hypot(...off(a, at)) ? b : a));
/** How wide and how high the part is that two boxes share. */
function meet(a: Plot, b: Plot): Point {
  return [
    Math.min(a.left + a.wide, b.left + b.wide) - Math.max(a.left, b.left),
    Math.min(a.top + a.high, b.top + b.high) - Math.max(a.top, b.top),
  ];
}
