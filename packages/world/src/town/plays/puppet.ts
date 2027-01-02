import * as T from "three";
import type { Craft } from "./craft";
import { CUTS, type Cut, Limbs } from "./cutouts";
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

/** What its face does: it smiles, its mouth is open, it is happy with its eyes shut, or it thinks. */
export type Face = "smile" | "open" | "happy" | "thinks";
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
  face: Face | "blink";
  /** It hangs by its right hand, and does everything with the other one. */
  hangs: boolean;
  /** An apple lies in its left hand, as in the painting, which goes up and down a little. Null: it does something with it. */
  has: number | null;
  /** Half an apple, where its left hand has one. */
  half: T.Vector3 | null;
}
const FACES: Record<Joints["face"], Cut> = {
  smile: "smile",
  open: "open",
  happy: "happy",
  thinks: "thinks",
  blink: "blink",
};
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

export class Puppet {
  /** Where its mouth is, and where its arms begin. */
  static readonly MOUTH = v(SPOTS.mouth);
  /** The same in its painted face itself: what is there has to be drawn nearer, before it. */
  static readonly LIPS = v([SPOTS.mouth[0] + 0.018, SPOTS.mouth[1] - 0.045, POSE.smile.from[2]]);
  static readonly SHOULDERS = SPOTS.shoulders.map(v);
  /** Where its left hand is while it has an apple. */
  static readonly HAS = v(SPOTS.palm);
  readonly #limbs: Limbs;
  /** `apple`: one lies in its left hand as in the painting, as long as it has nothing else to do. */
  constructor(
    craft: Craft,
    readonly apple = true,
  ) {
    this.#limbs = new Limbs(craft, 64, 4);
  }
  get mesh() {
    return this.#limbs.mesh;
  }
  draw(j: Joints, own: T.Matrix4) {
    const l = this.#limbs;
    const size = own.getMaxScaleOnAxis();
    const at = (p: T.Vector3) =>
      p
        .clone()
        .setY(p.y + j.up)
        .applyMatrix4(own);
    const unit = POINT * size;
    /** A part of the painting, turned by so much around its first point. */
    const part = (cut: Cut, of: keyof typeof POSE, near: number, turn = 0, off = v()) => {
      const { a, b, from, to } = POSE[of];
      const first = v(from);
      const way = v(to).sub(first).applyAxisAngle(Z, turn);
      first.add(off);
      l.put({
        cut,
        from: at(first),
        to: at(first.clone().add(way)),
        a,
        b,
        scale: FINE_POINT * size,
        near: near * size,
      });
    };
    const limb = (cut: Cut, from: T.Vector3, to: T.Vector3, wide: number, near: number, flips: boolean) => {
      const { a, b } = CUTS[cut] as unknown as { a: [number, number]; b: [number, number] };
      l.put({ cut, from: at(from), to: at(to), a, b, scale: unit * wide, near: near * size, flips });
    };
    // Something that keeps its size: `end` is where its second point is, and it lies along `way`.
    const lies = (cut: Cut, end: T.Vector3, way: T.Vector3, wide: number, near: number, flips: boolean) => {
      const { a, b, size: s } = CUTS[cut] as unknown as Record<"a" | "b" | "size", [number, number]>;
      const long = Math.hypot((b[0] - a[0]) * s[0], (b[1] - a[1]) * s[1]) * POINT * wide;
      const from = end.clone().addScaledVector(way.clone().normalize(), -long);
      l.put({ cut, from: at(from), to: at(end), a, b, scale: unit * wide, near: near * size, flips });
    };
    const arm = (i: number) => {
      const r = j.arms[i];
      if (!r) return;
      limb("upper", r.shoulder, r.elbow, 0.86, 0.1, i === 1);
      limb("fore", r.elbow, r.wrist, 0.8, 0.1, i === 1);
      // Its thumb is up, on whichever side its fingers are.
      if (r.shut > 0.55) lies("grip", r.palm, r.ahead, 0.92, 0.11, r.ahead.x < 0);
      else lies("palm", r.palm, r.ahead, 0.72, 0.11, r.ahead.x > 0.02);
    };
    l.begin();
    l.bends("tail", MIDDLE, bent(j.tail).map(at), FINE_POINT * size);
    if (j.hangs) part("armR", "armR", 0.08);
    part("body", "body", 0.05);
    if (j.has !== null) part("armL", "armL", 0.07, j.has);
    else arm(0);
    const { side, nod, tilt } = j.head;
    part(FACES[j.face], "smile", 0.09, tilt * 0.5, v([side * 0.05, -Math.max(-0.2, nod) * 0.05, 0]));
    if (!j.hangs) arm(1);
    // What it brings to its mouth is before its face.
    if (j.has === null && (j.arms[0]?.palm.y ?? 0) > 0.42) arm(0);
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
