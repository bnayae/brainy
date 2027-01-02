/**
 * Climbing a wall in any direction. Only numbers: where the body is on it, and which hand and which foot holds where.
 * `u` goes to the right of whoever stands before the wall, and `v` up from the ground, in metres.
 */
export interface Wall {
  /** Where its middle stands on the ground, and which way it looks. */
  x: number;
  z: number;
  turn: number;
  /** There is something to hold on to. */
  holds(u: number, v: number): boolean;
  /** How far the wall stands out there, in front of the middle. */
  out(u: number, v: number): number;
  /** Where its lower part ends that stands out further: one holds on to that edge until one is over it. */
  ledge?: number;
  /** The lowest edge that one catches, and how far to each side. */
  edge: number;
  from: number;
  to: number;
}
export const LIMBS = ["LeftHand", "RightHand", "LeftFoot", "RightFoot"] as const;
export type Limb = (typeof LIMBS)[number];
/** Where each of them is when nothing moves, seen from the hips. One looks at the wall, so the left hand is on the left. */
const HOME: Readonly<Record<Limb, readonly [u: number, v: number]>> = {
  LeftHand: [-0.27, 0.94],
  RightHand: [0.29, 0.8],
  LeftFoot: [-0.29, -0.3],
  RightFoot: [0.26, -0.47],
};
/** A hand goes together with the foot of the other side, as in crawling. */
const PAIRS = [
  ["LeftHand", "RightFoot"],
  ["RightHand", "LeftFoot"],
] as const;
/** How fast one climbs, up, down and to the sides. */
export const SPEED = 2;
/** How long a step is, as the way of the body between two steps of the same pair. */
const STRIDE = 0.44;
/** How far from the hips hands and feet come, measured on the bodies with the shoulders and the toes stretched. */
export const REACH = { Hand: 1.24, Foot: 0.88 } as const;
const far = (l: Limb) => REACH[l.endsWith("Foot") ? "Foot" : "Hand"];
/** How far a hand or a foot comes off the wall on its way. */
const LIFTS = { Hand: 0.13, Foot: 0.1 } as const;

export interface Hold {
  u: number;
  v: number;
  /** How far out it is, and how far off the wall while it is on its way. */
  out: number;
  off: number;
  /** From 0 to 1 on the way to the next hold, and 1 while it holds. */
  k: number;
}
interface Step extends Hold {
  from: [u: number, v: number, out: number];
  to: [u: number, v: number, out: number];
}
/** A hand gets no further into the wall than this, seen from the front of the body. */
const DEEP = 0.34;
/** Whoever climbs over a ledge comes in as their hips are so far above it. */
const OVER = [0.05, 0.6] as const;
const soft = (t: number) => t * t * (3 - 2 * t);

export class Climb {
  readonly wall: Wall;
  /** The hips, and how fast they go. */
  u: number;
  v: number;
  du = 0;
  dv = 0;
  /** How long one has been on the wall. */
  t = 0;
  readonly limbs: Record<Limb, Step>;
  #next: 0 | 1 = 0;
  #still = 0;

  constructor(wall: Wall, u: number, v: number) {
    this.wall = wall;
    this.u = u;
    this.v = v;
    const at = (limb: Limb): Step => {
      const to = this.#spot(u + HOME[limb][0], v + HOME[limb][1]);
      return { u: to[0], v: to[1], out: to[2], off: 0, k: 1, from: to, to };
    };
    this.limbs = Object.fromEntries(LIMBS.map((l) => [l, at(l)])) as Record<Limb, Step>;
  }
  /** `x` and `y`: the stick, from -1 to 1. */
  step(dt: number, x: number, y: number) {
    this.t += dt;
    const much = Math.min(1, Math.hypot(x, y));
    const way = Math.hypot(x, y) || 1;
    const k = 1 - Math.exp(-dt * 9);
    // A climb goes in pulls, one for each pair of hands and feet.
    const pull = (0.72 + 0.56 * Math.sin(Math.PI * Math.min(1, this.#along()))) * this.#slack();
    this.du += ((x / way) * much * SPEED * pull - this.du) * k;
    this.dv += ((y / way) * much * SPEED * pull - this.dv) * k;
    const { wall } = this;
    let [u, v] = [this.u + this.du * dt, this.v + this.dv * dt];
    // And nobody leaves a hold behind that is out of reach.
    for (const l of LIMBS) {
      const s = this.limbs[l];
      const way = Math.hypot(u - s.u, v - s.v);
      if (way <= far(l)) continue;
      u = s.u + ((u - s.u) * far(l)) / way;
      v = s.v + ((v - s.v) * far(l)) / way;
    }
    // Where there is no wall one goes along its edge.
    if (wall.holds(u, this.v)) this.u = u;
    else this.du = 0;
    if (wall.holds(this.u, v)) this.v = v;
    else this.dv = 0;
    this.#steps(dt);
  }
  /** Nobody gets ahead of their own hands and feet: 1, and less while one of them is nearly stretched. */
  #slack() {
    const over = LIMBS.map((l) => {
      const { u, v } = this.limbs[l];
      return Math.hypot(u - this.u, v - this.v) - far(l) + 0.14;
    });
    return 1 - 0.75 * Math.min(1, Math.max(0, Math.max(...over) / 0.14));
  }
  /** How far the body is between two steps, from 0 to 1. */
  #along() {
    const one = this.limbs[PAIRS[this.#next][0]];
    const home = HOME[PAIRS[this.#next][0]];
    return Math.hypot(this.u + home[0] - one.u, this.v + home[1] - one.v) / STRIDE;
  }
  #steps(dt: number) {
    const speed = Math.hypot(this.du, this.dv);
    this.#still = speed > 0.12 ? 0 : this.#still + dt;
    const busy = LIMBS.some((l) => this.limbs[l].k < 1);
    const long = Math.min(0.36, Math.max(0.14, (STRIDE / 2 / Math.max(0.1, speed)) * 0.92));
    if (!busy) {
      const pair = PAIRS[this.#next];
      const off = this.#along() * STRIDE;
      if (speed > 0.12 && off > STRIDE / 2 - 0.02) {
        // Ahead of where the body will be.
        const lead = STRIDE / 2 / speed;
        for (const l of pair) this.#sends(l, this.du * lead, this.dv * lead);
        this.#next = this.#next ? 0 : 1;
      } else if (this.#still > 0.12 && off > 0.05) {
        for (const l of pair) this.#sends(l, 0, 0);
        this.#next = this.#next ? 0 : 1;
      } else if (this.#still > 0.12) this.#next = this.#next ? 0 : 1;
    }
    for (const l of LIMBS) {
      const s = this.limbs[l];
      if (s.k >= 1) continue;
      // The foot comes a little after the hand.
      s.k = Math.min(1, s.k + dt / (l.endsWith("Foot") ? long * 1.12 : long));
      const e = soft(s.k);
      s.u = s.from[0] + (s.to[0] - s.from[0]) * e;
      s.v = s.from[1] + (s.to[1] - s.from[1]) * e;
      s.out = s.from[2] + (s.to[2] - s.from[2]) * e;
      s.off = Math.sin(Math.PI * s.k) * LIFTS[l.endsWith("Foot") ? "Foot" : "Hand"];
    }
  }
  #sends(l: Limb, u: number, v: number) {
    const s = this.limbs[l];
    s.from = [s.u, s.v, s.out];
    s.to = this.#spot(this.u + HOME[l][0] + u, this.v + HOME[l][1] + v);
    s.k = 0;
  }
  /** Where one really holds on: on the wall, or on the edge of a ledge while the wall behind it is too far away. */
  #spot(u: number, v: number): [number, number, number] {
    const { wall } = this;
    const out = wall.out(u, v);
    if (wall.ledge === undefined || v < wall.ledge || out > this.out - DEEP) return [u, v, out];
    return [u, wall.ledge, wall.out(u, wall.ledge - 0.05) - 0.06];
  }
  /** Where a point of the wall is in the world, so far in front of it. */
  at(u: number, v: number, off = 0): [x: number, y: number, z: number] {
    const { x, z, turn, out } = this.wall;
    return place(x, z, turn, u, out(u, v) + off, v);
  }
  /** Where a hand or a foot is now. */
  held(limb: Limb, off = 0): [x: number, y: number, z: number] {
    const { x, z, turn } = this.wall;
    const s = this.limbs[limb];
    return place(x, z, turn, s.u, s.out + s.off + off, s.v);
  }
  /** How far the wall stands out where the body is. Over a ledge it goes in softly, and never through the edge. */
  get out(): number {
    const { wall, u, v } = this;
    const own = wall.out(u, v);
    if (wall.ledge === undefined || v < wall.ledge) return own;
    const k = soft(Math.min(1, Math.max(0, (v - wall.ledge - OVER[0]) / (OVER[1] - OVER[0]))));
    return wall.out(u, wall.ledge - 0.05) * (1 - k) + own * k;
  }
}
export const place = (
  x: number,
  z: number,
  turn: number,
  u: number,
  out: number,
  y: number,
): [number, number, number] => [
  x + u * Math.cos(turn) + out * Math.sin(turn),
  y,
  z - u * Math.sin(turn) + out * Math.cos(turn),
];
/** Where somebody in the street is, seen from a wall: along it, and how far before its middle. */
export const before = ({ x, z, turn }: Pick<Wall, "x" | "z" | "turn">, a: number, b: number) => {
  const [dx, dz] = [a - x, b - z];
  return {
    u: dx * Math.cos(turn) - dz * Math.sin(turn),
    out: dx * Math.sin(turn) + dz * Math.cos(turn),
  };
};
