import {
  CatmullRomCurve3,
  type Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Shape,
  type Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { along, type Bend, type Cast, clamp, nth, out3, pop, V } from "./cast";
import type { Solids } from "./kit/solids";

export { along };
/** One turn, for something small. The same object each time. */
export const turn = (x: number, y: number, z: number) => turned.setFromEuler(euler.set(x, y, z));
export const turned = new Quaternion();
const euler = new Euler();
export const none = new Quaternion();
export const SKY = V(0, 1, 0);
/** What is far away on a small upright picture is drawn bigger. */
export const big = (c: Cast, much = 1.5) => (c.upright && !c.ground ? much : 1);
export const empty = (n: number) => Array.from({ length: n }, () => V());
/** `n` points of a line: `f` lays each of them, by how far along it is, from 0 to 1. */
export const line = (n: number, f: (s: number, v: Vector3) => void) =>
  Array.from({ length: n }, (_, i) => {
    const v = V();
    f(i / (n - 1), v);
    return v;
  });
/** Two directions in the plane of a thing that faces `n`: across, and up. */
export const flat = (n: Vector3) => {
  const s = V()
    .crossVectors(Math.abs(n.y) > 0.5 ? V(0, 0, -1) : SKY, n)
    .normalize();
  return [s, V().crossVectors(n, s).normalize()] as const;
};

// Ways to stand.
export const legs = (b: Bend, k: number, deep = 1) => {
  for (const [s, w] of [
    ["Left", 1],
    ["Right", -1],
  ] as const) {
    b(`${s}UpLeg`, -58 * k * deep, 0, 8 * w * k);
    b(`${s}Leg`, 80 * k * deep, 0, 0);
    b(`${s}Foot`, -22 * k * deep, 0, 0);
  }
};
export const stride = (b: Bend, k: number) => {
  b("LeftUpLeg", -28 * k, 0, 5 * k);
  b("LeftLeg", 32 * k, 0, 0);
  b("LeftFoot", -8 * k, 0, 0);
  b("RightUpLeg", 14 * k, 0, -6 * k);
  b("RightLeg", 8 * k, 0, 0);
  b("RightFoot", -14 * k, 0, 0);
};
export const kneel = (b: Bend, k: number) => {
  b("RightUpLeg", -20 * k, 0, -4 * k);
  b("RightLeg", 118 * k, 0, 0);
  b("RightFoot", 30 * k, 0, 0);
  b("LeftUpLeg", -96 * k, 0, 8 * k);
  b("LeftLeg", 104 * k, 0, 0);
  b("LeftFoot", -10 * k, 0, 0);
  b("Spine", 24 * k, 0, 0);
  b("Head", -14 * k, 0, 0);
};

// Simple solid things, in one size, for whatever is built of them.
export const box = (c: Cast, n: number, r = 0.12) =>
  c.kit.solids(`box${n}-${r}`, () => new RoundedBoxGeometry(1, 1, 1, 3, r), n, { line: 0.014 });
export const ball = (c: Cast, n: number) =>
  c.kit.solids(`ball${n}`, () => new IcosahedronGeometry(0.5, 3), n, { line: 0.014 });
export const rod = (c: Cast, n: number) =>
  c.kit.solids(`rod${n}`, () => new CylinderGeometry(0.5, 0.5, 1, 18), n, { line: 0.014 });
export const cone = (c: Cast, n: number) =>
  c.kit.solids(`cone${n}`, () => new ConeGeometry(0.5, 1, 16), n, { line: 0.014 });
/** A leaf that bends to its tip, one unit long. */
export const leaf = () => {
  const s = new Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.42, 0.35, 0, 1);
  s.quadraticCurveTo(-0.42, 0.35, 0, 0);
  const g = new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 5 });
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.35 * p.getY(i) ** 2 - 0.5 * Math.abs(p.getX(i)));
  g.computeVertexNormals();
  return g;
};

/** A closed ring that isn't round: `lobes` waves around it. */
export function wavy(
  c: Cast,
  i: number,
  mid: Vector3,
  axis: Vector3,
  r: number,
  wide: number,
  much: number,
  lobes: number,
  amp: number,
  from = 0,
) {
  if (much < 0.01) return;
  const x = Math.abs(axis.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  x.addScaledVector(axis, -x.dot(axis)).normalize();
  const y = V().crossVectors(axis, x);
  for (let k = 0; k < 61; k++) {
    const a = from + (k / 60) * Math.PI * 2,
      q = r * (1 + amp * Math.cos(lobes * (a - from)));
    (L[k] as Vector3)
      .copy(mid)
      .addScaledVector(x, Math.cos(a) * q)
      .addScaledVector(y, Math.sin(a) * q);
  }
  c.kit.cord(i, L.slice(0, 61), wide * 1.25, much);
}
/** The outline of the target, pushed out by `off(corner share)`. */
export function outline(
  c: Cast,
  i: number,
  wide: number,
  much: number,
  move?: (p: Vector3, s: number) => void,
) {
  const n = 60;
  for (let k = 0; k <= n; k++) {
    c.around(k / n, L[k] as Vector3);
    move?.(L[k] as Vector3, k / n);
  }
  c.kit.cord(i, L.slice(0, n + 1), wide * 1.25, much);
}
const L = empty(64);

/** A thing made of parts, which can stand anywhere, and whose parts can fly in one after another. Front is +z and up is +y. */
export class Rig {
  readonly p = V();
  readonly q = new Quaternion();
  s = 1;
  much = 1;
  #m = new Matrix4();
  #e = new Euler();
  #k = new Quaternion();
  look(dir: Vector3, up: Vector3) {
    const z = V().copy(dir).normalize(),
      x = V().crossVectors(up, z);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize();
    this.q.setFromRotationMatrix(this.#m.makeBasis(x, V().crossVectors(z, x), z));
    return this;
  }
  spin(axis: Vector3, a: number) {
    this.q.multiply(this.#k.setFromAxisAngle(axis, a));
    return this;
  }
  to(x: number, y: number, z: number, v = V()) {
    return v
      .set(x, y, z)
      .multiplyScalar(this.s * this.much)
      .applyQuaternion(this.q)
      .add(this.p);
  }
  /** `k` is how much of it is there: under 1 it is still on its way in. */
  put(
    of: Solids,
    i: number,
    at: [number, number, number],
    size: [number, number, number],
    tint?: Color,
    tilt: [number, number, number] = [0, 0, 0],
    k = 1,
  ) {
    const w = this.s * this.much;
    if (k <= 0 || w < 0.01) return of.hide(i);
    const a = i * 2.399 + size[0] * 9,
      far = 1 - pop(k);
    const v = V(
      at[0] + Math.cos(a) * 1.1 * far,
      at[1] + Math.abs(Math.sin(a)) * 0.9 * far,
      at[2] + Math.sin(a * 1.7) * 0.8 * far,
    )
      .multiplyScalar(w)
      .applyQuaternion(this.q)
      .add(this.p);
    const q = new Quaternion()
        .setFromEuler(this.#e.set(tilt[0] + 4 * (1 - clamp(k)), tilt[1] + 3 * (1 - clamp(k)), tilt[2]))
        .premultiply(this.q),
      g = Math.min(1, k * 3);
    of.put(i, v, q, V(size[0], size[1], size[2]).multiplyScalar(w * g), tint, tint ? 0.94 : 0);
  }
}
/** A way with a direction and an up for each place on it, which doesn't twist by itself. */
export class Way {
  readonly at: Vector3[];
  readonly dir: Vector3[] = [];
  readonly up: Vector3[] = [];
  readonly long: number;
  constructor(list: Vector3[], n = 110, up = SKY) {
    const curve = new CatmullRomCurve3(list, false, "centripetal");
    curve.arcLengthDivisions = 160;
    this.at = curve.getSpacedPoints(n);
    this.long = curve.getLength();
    const u = V().copy(up);
    this.at.forEach((_, i) => {
      const d = V()
        .subVectors(nth(this.at, Math.min(n, i + 1)), nth(this.at, Math.max(0, i - 1)))
        .normalize();
      u.addScaledVector(d, -u.dot(d)).normalize();
      this.dir.push(d);
      this.up.push(V().copy(u));
    });
  }
  #mix(l: Vector3[], k: number, v: Vector3) {
    const x = clamp(k) * (l.length - 1),
      i = Math.min(l.length - 2, Math.floor(x));
    return v.lerpVectors(nth(l, i), nth(l, i + 1), x - i);
  }
  p(k: number, v = V()) {
    return this.#mix(this.at, k, v);
  }
  d(k: number, v = V()) {
    return this.#mix(this.dir, k, v).normalize();
  }
  u(k: number, v = V()) {
    return this.#mix(this.up, k, v).normalize();
  }
}
/** From the ground by the body to the thing: over the ground, and up when it is on a wall. */
export const road = (c: Cast, near: number, right: number, last: number) => {
  const a = c.spot(near, right),
    b = V().copy(c.to);
  if (c.ground || c.n.y > 0.5) {
    const m = V().lerpVectors(a, b, 0.5);
    return new Way([
      a,
      m,
      b.addScaledVector(V().subVectors(a, c.to).setY(0).normalize(), last * 0.6).setY(a.y),
    ]);
  }
  const z = big(c),
    foot = V()
      .copy(b)
      .addScaledVector(c.n, 1.3 * z)
      .setY(c.floor),
    low = Math.max(0.5, b.y - last - c.floor);
  return new Way([
    a,
    V().lerpVectors(a, foot, 0.4),
    V().lerpVectors(a, foot, 0.8),
    foot,
    V()
      .copy(b)
      .addScaledVector(c.n, 0.5 * z)
      .setY(c.floor + 0.42 * low),
    V()
      .copy(b)
      .addScaledVector(c.n, 0.4)
      .setY(c.floor + 0.75 * low),
    V()
      .copy(b)
      .addScaledVector(c.n, 0.4)
      .setY(c.floor + low),
  ]);
};
/** Rings that go out from where it landed. */
export const loops = (c: Cast, i: number, t: number, hit: number, r = 1) => {
  const z = big(c),
    x = c.held && t >= hit ? (c.u * 1.5) % 1 : (t - hit) / 0.45;
  if (t >= hit && x < 1)
    for (let j = 0; j < 2; j++)
      wavy(
        c,
        i + j,
        V().copy(c.to).addScaledVector(c.n, 0.08),
        c.n,
        (0.2 + (0.8 + 0.4 * j) * out3(x)) * r * z,
        0.035 * z,
        1 - x,
        5,
        0.03,
      );
};
