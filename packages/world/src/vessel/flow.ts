import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { type Air, bodyMatter } from "./matter";
import { frame, type Way } from "./path";
import { lightOf } from "./wall";

const MANY = 84;
/** How far ahead the blood is drawn, and how far behind, in metres. */
const SIGHT = { ahead: 58, behind: 7 };
/** Half of a red cell, in metres, as everything is drawn here. */
export const CELL = 0.44;

/** A red blood cell: round, and thinner in its middle. */
function cell(): BufferGeometry {
  const side = 18;
  // How thick it is at each distance from the middle.
  const line: [r: number, h: number][] = [
    [0, 0.075],
    [0.35, 0.1],
    [0.62, 0.175],
    [0.84, 0.17],
    [0.97, 0.085],
    [1, 0],
  ];
  const all = [
    ...line,
    ...line
      .slice(0, -1)
      .reverse()
      .map(([r, h]) => [r, -h] as [number, number]),
  ];
  const position: number[] = [];
  const index: number[] = [];
  all.forEach(([r, h], i) => {
    for (let j = 0; j <= side; j++) {
      const a = (j / side) * 2 * Math.PI;
      position.push(Math.cos(a) * r * CELL, h * 2 * CELL, Math.sin(a) * r * CELL);
      if (i < all.length - 1 && j < side) {
        const k = i * (side + 1) + j;
        const n = k + side + 1;
        if (i > 0) index.push(k, k + 1, n);
        if (i < all.length - 2) index.push(n, k + 1, n + 1);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Where the circle closes the two ends are one.
  const n = g.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i < all.length; i++) {
    const [a, b] = [i * (side + 1), i * (side + 1) + side];
    const v = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)] as const;
    for (const k of [a, b]) n.setXYZ(k, v[0] / 2, v[1] / 2, v[2] / 2);
  }
  return g;
}

interface Red {
  way: Way;
  s: number;
  /** Where it is across the vessel, as a share of the room there is. */
  x: number;
  y: number;
  turn: Quaternion;
  axis: Vector3;
  spin: number;
  /** How hard it was pushed aside. */
  push: Vector3;
  big: number;
}
/** What is seen of one vessel now. */
interface Seen {
  way: Way;
  from: number;
  to: number;
}

/** The red cells that the blood carries, around whoever swims there. */
export class Flow {
  readonly mesh: InstancedMesh;
  /** What one sees now: this vessel, and what goes on from it. */
  seen: Seen[] = [];
  /** Where each of them is now, for whoever bumps into it. */
  readonly #at = Array.from({ length: MANY }, () => new Vector3());
  readonly #all: Red[] = [];
  /** How much light there is around each of them. */
  readonly #lit = new InstancedBufferAttribute(new Float32Array(MANY), 1);
  readonly #f = frame();
  readonly #m = new Matrix4();
  readonly #size = new Vector3();

  constructor(a: Air) {
    this.mesh = new InstancedMesh(cell(), bodyMatter(a, { color: "#c20f22" }), MANY);
    this.mesh.geometry.setAttribute("lit", this.#lit);
    this.mesh.frustumCulled = false;
  }

  /** How fast the blood is there, in metres a second. In the smallest vessels it is the slowest. */
  static speed(r: number) {
    return 4.3 + 2.9 * Math.min(1, Math.max(0, (r - 1.1) / 1.1));
  }

  look(way: Way, s: number) {
    const to = s + SIGHT.ahead;
    this.seen = [{ way, from: Math.max(0, s - SIGHT.behind), to: Math.min(way.long, to) }];
    if (s < SIGHT.behind && way.before)
      this.seen.push({ way: way.before, from: way.before.long + s - SIGHT.behind, to: way.before.long });
    const more = (w: Way, left: number) => {
      if (left <= 0) return;
      for (const n of w.next) {
        this.seen.push({ way: n, from: 0, to: Math.min(n.long, left) });
        more(n, left - n.long);
      }
    };
    more(way, to - way.long);
    // The other side of a fork is still seen for a while after one has chosen.
    if (s < 16 && way.before)
      for (const n of way.before.next) if (n !== way) this.seen.push({ way: n, from: 0, to: 26 });
  }
  /** Fills all that is seen, as if the blood had always been there. */
  fill() {
    this.#all.length = 0;
    for (let i = 0; i < MANY; i++) this.#all.push(this.#new(i % 7 === 0 ? undefined : Math.random()));
  }
  #new(share?: number): Red {
    const many = this.seen.reduce((n, v) => n + (v.to - v.from), 0);
    let left = (share ?? 0.8 + 0.2 * Math.random()) * many;
    let it = this.seen[0] as Seen;
    for (const v of this.seen) {
      it = v;
      if (left < v.to - v.from) break;
      left -= v.to - v.from;
    }
    const a = Math.random() * 2 * Math.PI;
    const r = Math.sqrt(0.06 + 0.94 * Math.random());
    const r3 = () => Math.random() * 2 - 1;
    return {
      way: it.way,
      s: Math.min(it.to, it.from + left),
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      turn: new Quaternion(r3(), r3(), r3(), r3()).normalize(),
      axis: new Vector3(r3(), r3(), r3()).normalize(),
      spin: 0.4 + Math.random() * 1.3,
      push: new Vector3(),
      big: 0.86 + Math.random() * 0.28,
    };
  }

  /** `me` is whoever swims there, and `eye` is the camera. Gives back how many were bumped into. */
  tick(dt: number, pulse: number, me: Vector3, size: number, eye: Vector3): number {
    let bumps = 0;
    const turn = new Quaternion();
    const [line, aim] = [new Vector3(), new Vector3()];
    this.#all.forEach((c, i) => {
      const r = c.way.radius(c.s);
      const mid = c.x * c.x + c.y * c.y;
      c.s += Flow.speed(r) * pulse * (1 - 0.4 * mid) * dt;
      if (c.s > c.way.long && c.way.next.length) {
        const old = c.way;
        c.s -= old.long;
        c.way = old.next.find((n) => n.part.side * c.x > 0) ?? (old.next[0] as Way);
      }
      const v = this.seen.find((q) => q.way === c.way);
      if (!v || c.s < v.from - 1 || c.s > v.to + 2) {
        const fresh = this.#new();
        Object.assign(c, fresh);
      }
      // Where one compares the two sides of a fork, the middle is left clear.
      const open = c.way.next.length > 1 ? c.way.long - c.s : c.way.part.side ? c.s * 2 : 99;
      const aside =
        1 + (Math.max(1, 0.72 / Math.sqrt(mid + 0.001)) - 1) * Math.min(1, Math.max(0, (34 - open) / 12));
      const room = Math.max(0, r - CELL * 1.05) * aside;
      c.way.frame(c.s, this.#f);
      const at = this.#at[i] as Vector3;
      at.copy(this.#f.at)
        .addScaledVector(this.#f.right, c.x * room)
        .addScaledVector(this.#f.up, c.y * room);
      at.add(c.push);
      const near = size + CELL * 0.8;
      const d = at.distanceTo(me);
      if (d < near) {
        if (c.push.lengthSq() < 0.02) bumps++;
        c.push.addScaledVector(at.sub(me).normalize(), (near - d) * 0.9);
        c.spin = Math.min(5, c.spin + 2);
        at.multiplyScalar(near).add(me);
      }
      c.push.multiplyScalar(Math.exp(-dt * 1.5)).clampLength(0, 1.1);
      c.spin += (0.9 - c.spin) * Math.min(1, dt * 0.7);
      c.turn.premultiply(turn.setFromAxisAngle(c.axis, c.spin * dt));
      // In the narrow vessels it has to stretch.
      const tight = Math.min(1, Math.max(0, (1.5 - r) / 0.45));
      // None of them is right in front of the camera, or hides the one who swims.
      line.copy(me).sub(eye);
      const share = Math.min(0.9, Math.max(0, line.dot(aim.copy(at).sub(eye)) / line.lengthSq()));
      const beside = share > 0 ? aim.addScaledVector(line, -share).length() : 9;
      const clear = Math.min(
        1,
        Math.max(0, (at.distanceTo(eye) - 0.9) / 1.3),
        0.25 + Math.max(0, beside - 0.35) * 1.3,
      );
      const shrink = c.big * clear * (1 - 0.1 * tight);
      this.#m.compose(
        at,
        c.turn,
        this.#size.set(shrink * (1 + tight * 0.16), shrink, shrink * (1 - tight * 0.2)),
      );
      this.mesh.setMatrixAt(i, this.#m);
      this.#lit.setX(i, lightOf(c.way, c.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.#lit.needsUpdate = true;
    return bumps;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as { dispose(): void }).dispose();
    this.mesh.dispose();
  }
}
