import { stand, type Walk } from "./walk";
import { wayTo } from "./way";

/**
 * Everything in a place that leads to another one: gates, things that open (ways/), what lies on the ground, and what
 * grows somewhere and leads on (hints/). It says which of them somebody is at, from whatever side they came, and which
 * one the button means. Only numbers, like walk.ts: the light is glow.ts, and the button is `Door` in packages/ui.
 */
export interface Crossing {
  /** The id of the place it leads to. */
  to: string;
  x: number;
  z: number;
  /** Which way it looks: 0 is towards us. */
  turn: number;
  /** Half of how wide and of how deep it is, in metres. A round one has the same for both. */
  wide: number;
  deep: number;
  /**
   * How its light lies: all around what is round or lies on the ground, and a strip along what stands there flat, on the
   * side where one is.
   */
  light: "around" | "along";
  /** From how near it is open, in metres from its edge. Without it, from `REACH`. */
  reach?: number;
  /** The button means it already from here, where a place is made to choose from several. It opens as all the others do. */
  calls?: number;
}

/** From how near it is open, in metres from its edge, and how much further one goes away until it closes again. */
export const REACH = 3;
export const LEAVES = 0.7;
const open = (c: Crossing) => c.reach ?? REACH;
/** Whoever is so near to one is right at it, and nowhere else. */
const RIGHT_AT = 0.8;
/** How much nearer another one has to be until the button means that one. */
const NEARER = 0.5;
/** How much further away a large picture on the ground counts. */
const WALKED = 2.2;

/** Where a point is, seen from a crossing: x to the right of whoever stands before it, and z towards them. */
export const seenFrom = (c: Pick<Crossing, "x" | "z" | "turn">, x: number, z: number): [number, number] => {
  const [s, k, dx, dz] = [Math.sin(c.turn), Math.cos(c.turn), x - c.x, z - c.z];
  return [dx * k - dz * s, dx * s + dz * k];
};
/** How far somebody is from its edge. */
export function farFrom(c: Crossing, x: number, z: number): number {
  const [a, b] = seenFrom(c, x, z);
  if (c.light === "around" && c.wide === c.deep) return Math.max(0, Math.hypot(a, b) - c.wide);
  return Math.hypot(Math.max(0, Math.abs(a) - c.wide), Math.max(0, Math.abs(b) - c.deep));
}

/**
 * How much further away a crossing counts when the button picks one. One walks about on a large picture on the ground, so
 * what stands beside it comes first. And whoever is past the end of a door stands before another one.
 */
function behind(c: Crossing, x: number, z: number): number {
  if (c.light === "around") return c.wide === c.deep ? 0 : WALKED;
  return Math.max(0, Math.abs(seenFrom(c, x, z)[0]) - c.wide) / 2;
}

/** How far onto something that lies on the ground one steps until one is in it, in metres. */
export const INTO = 1.4;
/** How far before a ring one turns into it, in metres. */
const TURN = 1.35;
/**
 * The way on foot into a crossing, round everything that stands there, from whatever side one comes. `wait`: where one
 * stands before what wakes up. Onto what lies on the ground one steps from its nearest edge, and into a ring one goes on
 * the side where one is, unless nobody gets to that side. Null: there is no way.
 */
export function wayInto(
  walk: Walk,
  c: Crossing,
  from: [number, number],
  wait?: readonly [number, number] | null,
): [number, number][] | null {
  if (wait) return wayTo(walk, from, [...wait]);
  const [a, b] = seenFrom(c, ...from);
  const out = (p: number, q: number): [number, number] => {
    const [s, k] = [Math.sin(c.turn), Math.cos(c.turn)];
    return [c.x + p * k + q * s, c.z - p * s + q * k];
  };
  if (c.light === "around") {
    const inside = (v: number, half: number) => {
      const most = Math.max(0, half - INTO);
      return Math.min(most, Math.max(-most, v));
    };
    return wayTo(walk, from, stand(walk, ...out(inside(a, c.wide), inside(b, c.deep))));
  }
  const middle = out(0, 0);
  if (Math.abs(a) < 0.7 && Math.abs(b) < TURN + 0.8) return [middle];
  const side = b < 0 ? -1 : 1;
  for (const way of [side, -side]) {
    const by = wayTo(walk, from, out(0, way * TURN));
    if (by) return [...by, middle];
  }
  return null;
}

export class Crossings {
  /** Those that somebody is at now, as they stand around them, one after the other. */
  near: readonly Crossing[] = [];
  /** The one that the button means. */
  chosen: Crossing | null = null;
  readonly all: readonly Crossing[];
  /** One that is there only for a while, such as a hint that is awake. */
  also: Crossing | null = null;
  /** Somebody is on the way to this one, so nobody is at the others, which one only runs past. */
  only: string | null = null;
  /**
   * A secret, while somebody finds out what opens it: that has the button, and this has no door yet. Another one has its
   * door then only for whoever is right at it, or it would look like a way past what is asked here.
   */
  skip: string | null = null;
  /** One that is still closed. Nobody is at it, and it has no light and no door. */
  waits: (to: string) => boolean = () => false;
  /** Somebody chose it, so it stays while they are near it. */
  #held = false;
  /** Those that somebody has looked at already since they came near them. */
  #met = new Set<string>();

  constructor(all: readonly Crossing[]) {
    this.all = all;
  }
  /**
   * Where somebody is now. What comes back is new: the button means this one from here on. `met`: it isn't the first time
   * since they came near it. Undefined: it is as it was. Null: there is none any more.
   */
  step(x: number, z: number): { to: Crossing; met: boolean } | null | undefined {
    const was = this.chosen;
    const all = this.also ? [...this.all, this.also] : this.all;
    const mine = (c: Crossing) => c.to === this.only || (this.#held && c.to === was?.to);
    const right = (c: Crossing) => RIGHT_AT + (c.to === was?.to ? LEAVES / 2 : 0);
    const near = all
      .filter((c) => c.to !== this.skip && !this.waits(c.to) && (!this.only || c.to === this.only))
      .map((c) => ({ c, off: farFrom(c, x, z) }))
      .filter(({ c, off }) => !this.skip || off < right(c) || mine(c))
      .map(({ c, off }) => ({ c, off, far: off + behind(c, x, z) }))
      .filter(
        ({ c, off }) => off < (c.calls ?? open(c)) + (this.near.some((n) => n.to === c.to) ? LEAVES : 0),
      );
    // From left to right, all round where one stands.
    const round = (c: Crossing) => Math.atan2(c.x - x, c.z - z);
    this.near = near.map(({ c }) => c).sort((a, b) => round(b) - round(a));
    for (const to of this.#met) if (!this.near.some((n) => n.to === to)) this.#met.delete(to);
    const now = near.find(({ c }) => c.to === was?.to);
    if (!now) this.#held = false;
    const first = near.reduce<(typeof near)[number] | null>((a, b) => (a && a.far <= b.far ? a : b), null);
    // Whoever chose one that is further away, and then walks up to another one, wants that one.
    const held = this.#held && !(first && now && now.off > open(now.c) + LEAVES && first.off < open(first.c));
    const other = !held && first && now && first.far < now.far - NEARER;
    if (other) this.#held = false;
    this.chosen = (now && !other ? now : first)?.c ?? null;
    if (this.chosen?.to === was?.to) return undefined;
    if (!this.chosen) return null;
    const met = this.#met.has(this.chosen.to);
    this.#met.add(this.chosen.to);
    return { to: this.chosen, met };
  }
  /** Nobody is at any of them, such as while one is led to somewhere. */
  leave() {
    this.near = [];
    this.chosen = null;
    this.#held = false;
    this.#met.clear();
  }
  /** Somebody was led to this one, so the button means it, whatever else is close by. */
  choose(to: string) {
    this.chosen = this.all.find((c) => c.to === to) ?? null;
    if (this.chosen) this.#met.add(to);
    this.#held = !!this.chosen;
  }
  /** The next one of those that somebody is at, round and round. */
  next(): Crossing | null {
    const i = this.near.findIndex((c) => c.to === this.chosen?.to);
    this.chosen = this.near[(i + 1) % (this.near.length || 1)] ?? null;
    if (this.chosen) this.#met.add(this.chosen.to);
    this.#held = true;
    return this.chosen;
  }
}

/** How quickly the picture turns to a crossing, and how far it does while one only runs past. */
const TURNS = 2.8;
const NODS = 0.42;
/** What is further to the side than this, or behind, isn't looked at. */
const HALF = Math.PI / 2 + 0.05;
/** The picture has come far enough round. */
const SEEN = 0.04;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Which way somebody at x and z looks who looks at it. */
export const towards = (c: Pick<Crossing, "x" | "z">, x: number, z: number) => Math.atan2(c.x - x, c.z - z);

/**
 * Whoever comes to a crossing looks at it, once for each time they come. It never holds anybody: who only runs past
 * turns the head a little and then looks ahead again, and who goes on after that keeps the picture as it is.
 */
export class Glance {
  #to: Crossing | null = null;
  /** How far it has turned the picture, which whoever runs past gets back. */
  #given = 0;
  /** Somebody stands there, and sees all of it. Before that it is only a nod. */
  #stood = false;
  /** It was chosen with the arrow, so one sees which one it is also on the way. */
  #asked = false;

  /** Somebody came to one, or left it: then null. `way`: where they are going. */
  at(c: Crossing | null, x: number, z: number, way: number) {
    this.#asked = false;
    this.#to = c && Math.abs(angle(towards(c, x, z) - way)) < HALF ? c : null;
    if (this.#to) this.#stood = false;
  }
  /** One was chosen with the arrow. */
  ask(c: Crossing | null) {
    this.#to = c;
    this.#stood = this.#asked = !!c;
  }
  /** Something else turns the picture now, such as a finger. */
  drop() {
    this.#to = null;
    this.#given = 0;
    this.#stood = this.#asked = false;
  }
  /** What one looks at now. Whoever stands there turns to it too. */
  get to(): Crossing | null {
    return this.#to;
  }
  /** How much further the picture turns now. `looks`: which way it looks. `walks`: somebody is on the way. */
  step(dt: number, looks: number, x: number, z: number, walks: boolean): number {
    const k = 1 - Math.exp(-dt * TURNS);
    if (!this.#to) {
      if (this.#stood) this.#given = 0;
      const back = Math.abs(this.#given) < 0.004 ? -this.#given : -this.#given * k;
      this.#given += back;
      return back;
    }
    // Somebody saw it and goes on: nothing turns under their feet any more.
    if (this.#stood && walks && !this.#asked) {
      this.drop();
      return 0;
    }
    if (!walks) this.#stood = true;
    const off = angle(towards(this.#to, x, z) - looks);
    const most = this.#stood ? Math.PI : NODS;
    const by = (Math.min(most, Math.max(-most, this.#given + off)) - this.#given) * k;
    this.#given += by;
    if (this.#stood && Math.abs(off) < SEEN) this.drop();
    return by;
  }
}
