import { Vector3 } from "three";

/** A turn that begins softly and ends softly: to the right and up, in radians, between two points along the way. */
type Bend = readonly [from: number, to: number, right: number, up: number];
/** How wide it is at a few points along the way, in metres. Between them it changes softly. */
type Width = readonly (readonly [at: number, radius: number])[];

export interface Part {
  readonly id: PartId;
  /** What it goes on from. */
  readonly from?: PartId;
  readonly long: number;
  readonly width: Width;
  readonly bends: readonly Bend[];
  /** How many signals drift here, from 0 to 1. */
  readonly signal: number;
  /** How much light comes from where it leads, from 0 to 1. */
  readonly light: number;
  /** At a fork: which side it is on. 1 is the right. */
  readonly side: -1 | 0 | 1;
  /** It leads away from the place, and the blood brings one back to the fork. */
  readonly away?: true;
}
export type PartId = "trunk" | "near" | "nearNot" | "small" | "smallNot" | "venule";
/** To which side it goes at the two forks. */
export type Turns = readonly [1 | -1, 1 | -1];

/**
 * Where the gap in the wall is: about how far along the last part, on which side, in radians from the right towards up,
 * and where two cells meet in the painted picture of the wall (model/vessel/wall.py), from its corner.
 */
export const GAP = { at: 36, angle: 0.12, seam: [0.507, 0.614] as const };

/** All the vessels of one way. At the second fork the wrong side is wider, so that only the signals show the way. */
export function vessels([first, second]: Turns): Part[] {
  const fork = (side: 1 | -1): Bend => [0, 12, side * 0.62, 0];
  return [
    {
      id: "trunk",
      long: 108,
      width: [
        [0, 2.5],
        [82, 2.6],
        [108, 3.5],
      ],
      bends: [
        [22, 56, 0.75, 0.2],
        [56, 94, -0.85, -0.35],
      ],
      signal: 0.4,
      light: 0.8,
      side: 0,
    },
    {
      id: "near",
      from: "trunk",
      long: 78,
      width: [
        [0, 3.5],
        [5, 3.15],
        [10, 1.9],
        [14, 1.9],
        [62, 2.1],
        [78, 3.1],
      ],
      bends: [fork(first), [20, 46, -first * 0.7, 0.3], [44, 68, first * 0.3, -0.25]],
      signal: 1,
      light: 1,
      side: first,
    },
    {
      id: "nearNot",
      from: "trunk",
      long: 58,
      width: [
        [0, 3.5],
        [5, 3.15],
        [10, 1.9],
        [14, 1.9],
        [58, 2],
      ],
      bends: [fork(-first as 1 | -1), [20, 50, first * 0.5, -0.3]],
      signal: 0.14,
      light: 0.1,
      side: -first as 1 | -1,
      away: true,
    },
    {
      id: "small",
      from: "near",
      long: 66,
      width: [
        [0, 3.1],
        [5, 2.75],
        [10, 1.65],
        [14, 1.6],
        [30, 1.12],
        [54, 1.12],
        [66, 1.7],
      ],
      bends: [fork(second), [20, 42, -second * 0.8, 0.25], [40, 64, second * 0.5, -0.2]],
      signal: 1,
      light: 0.5,
      side: second,
    },
    {
      id: "smallNot",
      from: "near",
      long: 52,
      width: [
        [0, 3.1],
        [5, 2.9],
        [10, 2.15],
        [52, 2.05],
      ],
      bends: [fork(-second as 1 | -1), [20, 46, second * 0.5, -0.25]],
      signal: 0.3,
      light: 0.5,
      side: -second as 1 | -1,
      away: true,
    },
    {
      id: "venule",
      from: "small",
      long: 64,
      width: [
        [0, 1.7],
        [16, 2.2],
        [64, 2.3],
      ],
      bends: [
        [2, 24, -0.35, 0.1],
        [44, 64, -0.5, 0.2],
      ],
      signal: 1,
      light: 1,
      side: 0,
    },
  ];
}

const STEP = 0.5;
/** A point on the way, and which way is forward, up and right there. */
export interface Frame {
  at: Vector3;
  ahead: Vector3;
  up: Vector3;
  right: Vector3;
}
export const frame = (): Frame => ({
  at: new Vector3(),
  ahead: new Vector3(0, 0, -1),
  up: new Vector3(0, 1, 0),
  right: new Vector3(1, 0, 0),
});

/** The middle of one vessel, from one end to the other. */
export class Way {
  readonly part: Part;
  readonly before?: Way;
  /** What goes on from its end. Two at a fork. */
  readonly next: Way[] = [];
  /** How far its beginning is from the beginning of the whole way, in metres. */
  readonly start: number;
  /** Twelve numbers for each step: the point, forward, up and right. */
  readonly #line: Float32Array;
  readonly #many: number;

  constructor(part: Part, before?: Way) {
    this.part = part;
    this.before = before;
    before?.next.push(this);
    this.start = before ? before.start + before.long : 0;
    this.#many = Math.round(part.long / STEP);
    this.#line = new Float32Array((this.#many + 1) * 12);
    const f = frame();
    before?.frame(before.part.long, f);
    const old = new Vector3();
    for (let i = 0; i <= this.#many; i++) {
      [f.at, f.ahead, f.up, f.right].forEach((v, k) => {
        v.toArray(this.#line, i * 12 + k * 3);
      });
      const s = (i + 0.5) * STEP;
      let [right, up] = [0, 0];
      for (const [a, b, r, u] of part.bends)
        if (s > a && s < b) {
          const rate = ((1 - Math.cos((2 * Math.PI * (s - a)) / (b - a))) * STEP) / (b - a);
          right += r * rate;
          up += u * rate;
        }
      old.copy(f.ahead);
      f.ahead.addScaledVector(f.right, right).addScaledVector(f.up, up).normalize();
      f.at.addScaledVector(old.add(f.ahead).normalize(), STEP);
      f.right.addScaledVector(f.ahead, -f.right.dot(f.ahead)).normalize();
      f.up.crossVectors(f.right, f.ahead).normalize();
    }
  }
  get long() {
    return this.part.long;
  }
  /** How wide it is there, in metres from the middle. */
  radius(s: number): number {
    const { width } = this.part;
    if (s < 0 && this.before) return this.before.radius(this.before.long + s);
    let [a, r] = width[0] as [number, number];
    for (const [b, q] of width) {
      if (s <= b) {
        const t = b > a ? Math.max(0, (s - a) / (b - a)) : 0;
        return r + (q - r) * t * t * (3 - 2 * t);
      }
      [a, r] = [b, q];
    }
    return r;
  }
  /** What is there. Before its beginning it is the vessel that it comes from, and after its end it goes straight on. */
  frame(s: number, out: Frame): Frame {
    if (s < 0 && this.before) return this.before.frame(this.before.long + s, out);
    if (s > this.long && this.next.length === 1) return (this.next[0] as Way).frame(s - this.long, out);
    const t = Math.min(this.#many, Math.max(0, s / STEP));
    const i = Math.min(this.#many - 1, Math.floor(t));
    const k = t - i;
    const l = this.#line;
    [out.at, out.ahead, out.up, out.right].forEach((v, n) => {
      const a = i * 12 + n * 3;
      const mix = (j: number) =>
        (l[a + j] as number) + ((l[a + 12 + j] as number) - (l[a + j] as number)) * k;
      v.set(mix(0), mix(1), mix(2));
    });
    const over = s < 0 ? s : Math.max(0, s - this.long);
    if (over) out.at.addScaledVector(out.ahead, over);
    return out;
  }
  /** How far a point is from the middle, and where along it, looked for between two places. */
  nearest(p: Vector3, from: number, to: number): { far: number; s: number } {
    const a = Math.max(0, Math.floor(from / STEP));
    const b = Math.min(this.#many, Math.ceil(to / STEP));
    const l = this.#line;
    let [best, at] = [Number.POSITIVE_INFINITY, 0];
    for (let i = a; i < b; i++) {
      const k = i * 12;
      const [x, y, z] = [l[k] as number, l[k + 1] as number, l[k + 2] as number];
      const [dx, dy, dz] = [(l[k + 12] as number) - x, (l[k + 13] as number) - y, (l[k + 14] as number) - z];
      const [ex, ey, ez] = [p.x - x, p.y - y, p.z - z];
      const t = Math.min(1, Math.max(0, (ex * dx + ey * dy + ez * dz) / (STEP * STEP)));
      const d = (ex - dx * t) ** 2 + (ey - dy * t) ** 2 + (ez - dz * t) ** 2;
      if (d < best) [best, at] = [d, (i + t) * STEP];
    }
    return { far: Math.sqrt(best), s: at };
  }
}

/** All the ways of one journey, each joined to the one it comes from. */
export function network(turns: Turns): Map<PartId, Way> {
  const all = new Map<PartId, Way>();
  for (const p of vessels(turns)) all.set(p.id, new Way(p, p.from && all.get(p.from)));
  return all;
}
