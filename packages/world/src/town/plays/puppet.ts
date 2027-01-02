import * as T from "three";
import { Line, laid } from "./bent-arm";
import type { Craft } from "./craft";
import { CUTS, type Cut, type Limb, Limbs } from "./cutouts";
import type { Mien } from "./mien";
import { POINT as FINE_POINT, POSE, SPOTS, TAIL } from "./pose-map";

// The capuchin as it was painted, hanging by one hand from the edge of its van. It was taken apart into its head, its body,
// its arms and its tail (model/stall/pose.py), and every part turns to whoever looks. What it does with a hand is done by an
// arm of the same painting that bends, on the joints that the monkey moves (monkey.ts).

/** So large it is next to how its bones were made. */
export const SIZE = 1.2;
/** How large a point of the sheet with the arms is, as the monkey sees it. */
const POINT = 0.000883 / SIZE;
const v = (p: readonly [number, number, number] | readonly number[] = [0, 0, 0]) =>
  new T.Vector3(p[0], p[1], p[2]);

/** Where its joints are now, as the monkey itself sees them. */
export interface Joints {
  /** So much higher it is than it sits: it jumps a little. */
  up: number;
  /** How far its head looks to a side, down, and how far it leans over. */
  head: { side: number; nod: number; tilt: number };
  arms: {
    shoulder: T.Vector3;
    elbow: T.Vector3;
    wrist: T.Vector3;
    palm: T.Vector3;
    /** Where its fingers point. */
    ahead: T.Vector3;
    shut: number;
  }[];
  /** How much each part of its tail is turned on from the one before. */
  tail: readonly number[];
  mien: Mien;
  /** The body hangs from its shoulder, and swings around that by so much. */
  sways: number;
  /** What hangs from its knees is late: how far each leg is turned. */
  legs: readonly [number, number];
  /** To which side and how high it looks, from -1 to 1 each. */
  gaze: readonly [number, number];
  /** From -1 to 1. */
  breath: number;
  /** It hangs by its right hand, and does everything with the other one. */
  hangs: boolean;
  /** An apple lies in its left hand, as in the painting: how much that is turned, and how much of it is seen yet. */
  has: { turns: number; seen: number } | null;
  /** The same apple on its way between its hand and the basket. */
  flies: { at: T.Vector3; turns: number } | null;
  /** Half an apple, where its left hand has one. */
  half: T.Vector3 | null;
}
/** How wide half an apple is in its hand. */
const HALF = 0.17;
/** Into so many it is cut between two points, so that it is round. */
const CUTS_OF = 4;
/** The middle of its tail in the painting, and half as wide as it is there. A width is a place along a third line. */
const MIDDLE = new T.CatmullRomCurve3(TAIL.path.map(v))
  .getPoints((TAIL.path.length - 1) * CUTS_OF)
  .map(({ x, y, z }) => [x, y, z] as const);
const HANGS = TAIL.at.map(v);
const Z = new T.Vector3(0, 0, 1);
/** Its tail, when each part of it goes on a little further to a side. */
function bent(turns: readonly number[]) {
  const points = [(HANGS[0] as T.Vector3).clone()];
  let by = 0;
  for (let i = 1; i < HANGS.length; i++) {
    by += turns[i - 1] ?? 0;
    const way = (HANGS[i] as T.Vector3).clone().sub(HANGS[i - 1] as T.Vector3);
    points.push((points[i - 1] as T.Vector3).clone().add(way.applyAxisAngle(Z, by)));
  }
  return new T.CatmullRomCurve3(points).getPoints((HANGS.length - 1) * CUTS_OF);
}

/** Its knees, and its elbow in the arm that was painted with the apple, in points of their paintings. */
const KNEES = [
  [125, 560],
  [505, 545],
] as const;
const WAIST = [280, 360] as const;
const LAP = [300, 560] as const;
/** The same waist, as the monkey sees it. */
const BACK = new T.Vector3(-0.03, 0.3, 0);
const ELBOW = [0.71 * 678, 0.63 * 650] as const;
const soft = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const around = ([x, y]: readonly [number, number], px: number, py: number, by: number) => {
  const [c, s] = [Math.cos(by), Math.sin(by)];
  return [x + (px - x) * c - (py - y) * s, y + (px - x) * s + (py - y) * c] as const;
};
/** Each half of an arm as it is laid, and how long it was painted from joint to joint. */
const LAID = { upper: laid(CUTS.upper, 12), fore: laid(CUTS.fore, 12) };
const long = ({ a, b, size }: { a: readonly number[]; b: readonly number[]; size: readonly number[] }) =>
  Math.hypot(...[0, 1].map((i) => ((b[i] as number) - (a[i] as number)) * (size[i] as number))) * POINT;
const LONG = { upper: long(CUTS.upper), fore: long(CUTS.fore) };
/** In so many seconds another way to hold a hand is there. */
const TURNS = 0.14;
interface Hand {
  cut: "palm" | "grip";
  flips: boolean;
}
interface Held extends Hand {
  was: Hand | null;
  k: number;
}
/** Whether a hand is so near to its face that it is before it. */
const atFace = (p?: T.Vector3) => !!p && p.y > 0.44 && Math.abs(p.x) < 0.31 && p.z < 0.34;

export class Puppet {
  /** Where its mouth is, and where its arms begin. */
  static readonly MOUTH = v(SPOTS.mouth);
  /** The same in its painted face itself: what is there has to be drawn nearer, before it. */
  static readonly LIPS = v([SPOTS.mouth[0] + 0.018, SPOTS.mouth[1] - 0.045, POSE.smile.from[2]]);
  /** Around that it leans when it sits. */
  static readonly SEAT = v([-0.02, 0.15, 0]);
  static readonly SHOULDERS = SPOTS.shoulders.map(v);
  /** Where its left hand is while it has an apple. */
  static readonly HAS = v(SPOTS.palm);
  readonly #limbs: Limbs;
  /** How each hand is held, and how it was held a moment ago. */
  readonly #hands: Held[] = [0, 1].map(() => ({
    cut: "palm",
    flips: false,
    was: null,
    k: 1,
  }));
  /** `apple`: one lies in its left hand as in the painting, as long as it has nothing else to do. */
  constructor(
    craft: Craft,
    readonly apple = true,
  ) {
    this.#limbs = new Limbs(craft, 240, 4);
  }
  get mesh() {
    return this.#limbs.mesh;
  }
  /** A hand closes or turns over, and is narrow for a moment. */
  #holds(i: number, r: Joints["arms"][number], dt: number) {
    const h = this.#hands[i] as Held;
    h.k = Math.min(1, h.k + dt / TURNS);
    const cut = r.shut > (h.cut === "grip" ? 0.47 : 0.58) ? "grip" : "palm";
    const x = (cut === "grip" ? -1 : 1) * r.ahead.x;
    const flips = Math.abs(x) < 0.3 && cut === h.cut ? h.flips : x > 0;
    if (cut !== h.cut || flips !== h.flips) {
      if (dt > 0) [h.was, h.k] = [{ cut: h.cut, flips: h.flips }, 0];
      [h.cut, h.flips] = [cut, flips];
    }
    return h;
  }
  draw(j: Joints, own: T.Matrix4, dt = 0) {
    const l = this.#limbs;
    const size = own.getMaxScaleOnAxis();
    const at = (p: T.Vector3) =>
      p
        .clone()
        .setY(p.y + j.up)
        .applyMatrix4(own);
    const unit = POINT * size;
    const hung = Puppet.SHOULDERS[1] as T.Vector3;
    /** What hangs from its shoulder goes with it. */
    const pivot = j.hangs ? hung : Puppet.SEAT;
    const sways = (p: T.Vector3) => p.sub(pivot).applyAxisAngle(Z, j.sways).add(pivot);
    const bows = j.hangs ? (j.legs[0] + j.legs[1]) / 4 : 0;
    /** A part of the painting, turned by so much around its first point. */
    const part = (
      cut: Cut,
      of: keyof typeof POSE,
      near: number,
      { turn = 0, off = v(), comes = 0, ...more }: { turn?: number; off?: T.Vector3 } & Partial<Limb> = {},
    ) => {
      const { a, b, from, to } = POSE[of];
      const first = v(from);
      const way = v(to).sub(first).applyAxisAngle(Z, turn);
      first.add(off);
      const last = first.clone().add(way);
      const ends = { from: at(sways(first)), to: at(sways(last)), a, b };
      l.put({ cut, ...ends, scale: FINE_POINT * size, near: near * size, comes: comes * size, ...more });
    };
    // Something that keeps its size: `end` is where its second point is, and it lies along `way`.
    const lies = (
      cut: Cut,
      end: T.Vector3,
      way: T.Vector3,
      wide: number,
      near: number,
      flips: boolean,
      turned = 1,
    ) => {
      const { a, b, size: s } = CUTS[cut] as unknown as Record<"a" | "b" | "size", [number, number]>;
      const long = Math.hypot((b[0] - a[0]) * s[0], (b[1] - a[1]) * s[1]) * POINT * wide;
      const from = end.clone().addScaledVector(way.clone().normalize(), -long);
      const to = from.clone().lerp(end, turned);
      l.put({ cut, from: at(from), to: at(to), a, b, scale: unit * wide, near: near * size, flips });
    };
    const lines = j.arms.map((r) => {
      // Where its elbow is in the depth isn't seen, and a part that points at whoever looks has no way to lie.
      const elbow = r.elbow.clone().setZ(r.elbow.z * 0.4 + (r.shoulder.z + r.wrist.z) * 0.3);
      return new Line(r.shoulder, elbow, r.wrist);
    });
    /** One half of an arm: the upper one goes on around the elbow, and the other one begins before it. */
    const half = (i: number, cut: "upper" | "fore", wide: number) => {
      const line = lines[i];
      if (!line) return;
      const [from, to] = cut === "upper" ? [0, line.elbow] : [line.elbow, line.long];
      const on = LAID[cut];
      l.bends(
        cut,
        on.map((p) => p.path),
        // What is past its joints keeps its size.
        on.map(({ k }) => {
          const past = (k < 0 ? k : Math.max(0, k - 1)) * LONG[cut] * wide;
          return at(line.at(from + (to - from) * Math.min(1, Math.max(0, k)) + past));
        }),
        unit * wide,
        { near: 0.1 * size, flips: i === 1, straight: true },
      );
    };
    const upper = (i: number) => half(i, "upper", 0.86);
    const fore = (i: number) => {
      const r = j.arms[i];
      if (!r) return;
      half(i, "fore", 0.8);
      // Its thumb is up, on whichever side its fingers are. To change how it is held it turns in and out again.
      const h = this.#holds(i, r, dt);
      const before = h.was && h.k < 0.5;
      const { cut, flips } = before ? (h.was as Hand) : h;
      const turned = h.was ? 0.62 + 0.38 * Math.abs(2 * h.k - 1) : 1;
      lies(cut, r.palm, r.ahead, cut === "grip" ? 0.92 : 0.72, 0.11, flips, turned);
    };
    const [gx, gy] = j.gaze;
    l.looks.set(gx * 0.018, -gy * 0.016, gx * 0.034, -gy * 0.03);
    l.begin();
    l.bends(
      "tail",
      MIDDLE,
      bent(j.tail).map((p) =>
        at(
          j.hangs
            ? sways(
                p
                  .sub(BACK)
                  .applyAxisAngle(Z, -bows * 0.9)
                  .add(BACK),
              )
            : p,
        ),
      ),
      FINE_POINT * size,
    );
    // It holds on, so its arm stays where it is, and the shoulder turns.
    if (j.hangs) {
      const { a, b, from, to } = POSE.armR;
      const ends = { from: at(v(from)), to: at(v(to)), a, b };
      l.put({ cut: "armR", ...ends, scale: FINE_POINT * size, near: 0.08 * size });
    }
    // Sitting, its feet hang down before what it sits on, and what it holds is still before its chest.
    const [w, h] = CUTS.body.size;
    part("body", "body", 0.05, {
      comes: j.hangs ? 0 : 0.14,
      bends: {
        into: [6, 12],
        to: (x, y) => {
          // Its chest goes out and in. Its legs hang from its knees, each of them a little in its own time.
          const chest = 1 + 0.014 * j.breath * (1 - soft(0.35, 0.55, y / h));
          const side = soft(0.56, 0.62, x / w);
          const hangs = soft(0.5, 0.78, y / h);
          const at = w * 0.45 + (x - w * 0.45) * chest;
          // Its back bends where its waist is, and all that is under it goes along.
          const waist = (p: readonly [number, number]) =>
            around(WAIST, p[0], p[1], bows * soft(0.2, 0.62, p[1] / h));
          // Sitting it leans over from where it sits.
          const [px, py] = j.hangs ? [at, y] : around(LAP, at, y, -j.sways * (1 - soft(0.28, 0.58, y / h)));
          const [a, b] = KNEES.map((k, i) => waist(around(k, px, py, hangs * (j.legs[i] as number)))) as [
            readonly [number, number],
            readonly [number, number],
          ];
          return [a[0] + (b[0] - a[0]) * side, a[1] + (b[1] - a[1]) * side];
        },
      },
    });
    const painted = !!j.has && j.has.seen >= 1;
    const free = painted ? [] : j.hangs ? [0] : [0, 1];
    // Its head is before its shoulders. Only a hand that is at its face is before that.
    const first = free.filter((i) => !atFace(j.arms[i]?.palm));
    for (const i of free) upper(i);
    for (const i of first) fore(i);
    if (j.has) {
      const { turns, seen } = j.has;
      part("armL", "armL", 0.07, {
        turn: turns,
        seen,
        bends: {
          into: [6, 6],
          // The lower half of it goes a little further than the upper one.
          to: (x, y) =>
            around(
              ELBOW,
              x,
              y,
              -Math.min(0.12, Math.max(-0.12, turns)) * 0.9 * soft(-90, 90, ELBOW[0] - x + y - ELBOW[1]),
            ),
        },
      });
    }
    if (j.flies) {
      const { a, b } = { a: [0.5, 1], b: [0.5, 0] } as const;
      const up = new T.Vector3(-Math.sin(j.flies.turns), Math.cos(j.flies.turns), 0).multiplyScalar(0.09);
      const ends = { from: at(j.flies.at.clone().sub(up)), to: at(j.flies.at.clone().add(up)), a, b };
      l.put({ cut: "apple3", ...ends, scale: FINE_POINT * size, near: 0.16 * size });
    }
    const { side, nod, tilt } = j.head;
    const { head, was } = j.mien;
    // The head that was painted hanging has a piece of its neck, which would stand out beside it when it sits.
    const neck = (cut: Cut) => j.hangs || cut !== "blink";
    const held = { turn: tilt * 0.5, off: v([side * 0.05, -Math.max(-0.2, nod) * 0.05, 0]) };
    part(head.shut, "smile", 0.09, { ...held, wakes: { ...head, cut: head.wakes, neck: neck(head.shut) } });
    if (was)
      part(was.shut, "smile", 0.09, {
        ...held,
        seen: was.seen,
        wakes: { cut: was.shut, lids: 0, mouth: 0, chin: false, neck: neck(was.shut) },
      });
    for (const i of free) if (!first.includes(i)) fore(i);
    if (j.half) {
      const { size: s } = CUTS.appleHalf;
      const r = v([0, HALF / 2, 0]);
      const [from, to] = [at(j.half.clone().sub(r)), at(j.half.clone().add(r))];
      const scale = (HALF / s[0]) * size;
      l.put({ cut: "appleHalf", from, to, a: [0.5, 1], b: [0.5, 0], scale, near: 0.14 * size });
    }
    l.done();
  }
}
