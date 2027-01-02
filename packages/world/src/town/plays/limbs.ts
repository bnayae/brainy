import * as T from "three";

// How something with weight moves: it follows what it should do a little late, goes a little too far, and comes back. And how
// an arm or a leg bends so that its end is where it should be.

const X = new T.Vector3(1, 0, 0);
const Y = new T.Vector3(0, 1, 0);
const Z = new T.Vector3(0, 0, 1);
export const turnX = (a: number) => new T.Quaternion().setFromAxisAngle(X, a);
export const turnY = (a: number) => new T.Quaternion().setFromAxisAngle(Y, a);
export const turnZ = (a: number) => new T.Quaternion().setFromAxisAngle(Z, a);

/** The longest step that it is counted in, so that a slow picture doesn't shake it. */
const STEP = 1 / 90;
/** Several numbers that go together to where they should be, each with its own speed. */
export class Spring {
  readonly now: number[];
  readonly #fast: number[];
  /** `often`: how many times in a second it would swing. `soft`: 1 stops at once, and less goes further and comes back. */
  constructor(
    at: readonly number[],
    public often: number,
    public soft: number,
  ) {
    this.now = [...at];
    this.#fast = at.map(() => 0);
  }
  /** `back`: before it goes it moves a little the other way, as whoever jumps bends first. */
  step(dt: number, to: readonly number[], back = 0, was?: readonly number[]) {
    if (dt <= 0) return this.now;
    const w = this.often * Math.PI * 2;
    const n = Math.max(1, Math.ceil(dt / STEP));
    const h = dt / n;
    for (let s = 0; s < n; s++)
      this.now.forEach((v, i) => {
        const goal = to[i] ?? 0;
        const moves = was && back ? ((goal - (was[i] ?? goal)) / dt) * back * this.soft * w : 0;
        const f =
          (this.#fast[i] ?? 0) + h * (w * w * (goal - v) - 2 * this.soft * w * (this.#fast[i] ?? 0) - moves);
        this.#fast[i] = f;
        this.now[i] = v + h * f;
      });
    return this.now;
  }
  /** There at once, and still. */
  set(at: readonly number[]) {
    at.forEach((v, i) => {
      this.now[i] = v;
      this.#fast[i] = 0;
    });
  }
  /** A push. */
  push(by: readonly number[]) {
    by.forEach((v, i) => {
      this.#fast[i] = (this.#fast[i] ?? 0) + v;
    });
  }
  get fast(): readonly number[] {
    return this.#fast;
  }
}

/** One part of a limb: where it begins, how it is turned, and how much longer it is than it was made. */
export interface Part {
  at: T.Vector3;
  turn: T.Quaternion;
  long: number;
}
const way = new T.Vector3();
const side = new T.Vector3();
/** It is no longer than this next to how it was made. */
const MOST = 1.12;
/**
 * Two parts of a limb from `from`, so that its end is at `to`, and the joint between them goes towards `bends`. `a` and `b`
 * are the two parts as they were made, and `base` is how what they hang on is turned.
 */
export function reach(
  from: T.Vector3,
  to: T.Vector3,
  bends: T.Vector3,
  a: T.Vector3,
  b: T.Vector3,
  base: T.Quaternion,
): [upper: Part, lower: Part, end: T.Vector3] {
  const [la, lb] = [a.length(), b.length()];
  way.subVectors(to, from);
  const far = Math.max(1e-4, way.length());
  way.divideScalar(far);
  const long = Math.min(MOST, Math.max(1, far / (la + lb - 1e-4)));
  const [p, q] = [la * long, lb * long];
  // It never folds altogether.
  const d = Math.min(p + q - 1e-4, Math.max(Math.abs(p - q) + 0.25 * Math.min(p, q), far));
  const along = (d * d + p * p - q * q) / (2 * d);
  const out = Math.sqrt(Math.max(0, p * p - along * along));
  side.copy(bends).addScaledVector(way, -bends.dot(way));
  if (side.lengthSq() < 1e-6) side.set(0, -1, 0).addScaledVector(way, way.y);
  side.normalize();
  const mid = from.clone().addScaledVector(way, along).addScaledVector(side, out);
  const end = from.clone().addScaledVector(way, d);
  const upper = aim(a, mid.clone().sub(from), base);
  const lower = aim(b, end.clone().sub(mid), upper);
  return [{ at: from.clone(), turn: upper, long }, { at: mid, turn: lower, long }, end];
}
/** Turned as `base`, and then the shortest way, until what was `a` looks along `to`. */
function aim(a: T.Vector3, to: T.Vector3, base: T.Quaternion) {
  const was = a.clone().applyQuaternion(base).normalize();
  return new T.Quaternion().setFromUnitVectors(was, to.normalize()).multiply(base);
}
/** How much `q` turns around `axis`, as an angle. */
export function twistOf(q: T.Quaternion, axis: T.Vector3) {
  const d = q.x * axis.x + q.y * axis.y + q.z * axis.z;
  const a = 2 * Math.atan2(d, q.w);
  return Math.atan2(Math.sin(a), Math.cos(a));
}
