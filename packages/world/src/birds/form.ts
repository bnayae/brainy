/**
 * A large bird that soars, in its own measure: half of its open wings is about 1. It looks along x, up is y, and z is to its
 * right. Everything that bends is counted anew for each picture, out of a few angles (`Bent`), and the feathers follow.
 */
export type P = [x: number, y: number, z: number];
/** How one wing is bent now. Angles in radians: up is more than nought. */
export interface Arm {
  /** How far the shoulder lifts it, and how far elbow and wrist bend up after that. */
  shoulder: number;
  elbow: number;
  wrist: number;
  /** From 0, stretched out, to 1, drawn in, as it is when the wing comes up again. */
  fold: number;
  /** How far the long feathers at its end are spread, from 0 to 1, and how much the air bends them up. */
  spread: number;
  curl: number;
  /** How far the wing is turned around itself: its front edge down is more than nought. */
  twist: number;
}
export interface Bent {
  left: Arm;
  right: Arm;
  /** The tail: how far it is spread, turned over to steer, and lowered. */
  tail: { spread: number; roll: number; pitch: number };
  /** The head: to its right, and down. */
  head: { yaw: number; pitch: number };
}

const ALONG = 26;
const ROUND = 7;
const PIECES = 9;
/** Where a round part is, how high its middle, and half of how wide and how high it is. */
export type Ring = readonly [x: number, y: number, wide: number, high: number];
/** How a kind of bird is built. Half of its open wings is about 1, and it looks along x. */
export interface Build {
  /** How long the three parts of an arm are: to the elbow, to the wrist, and the hand. */
  arm: readonly [upper: number, fore: number, hand: number];
  /** How far each of them goes to the front, added to the one before, when it is stretched out. In radians. */
  ahead: readonly [upper: number, fore: number, hand: number];
  /** From its front edge to its back: at the body, how much more behind the elbow, and how much less at its end. */
  broad: readonly [root: number, more: number, less: number];
  /**
   * The long feathers at the end of a wing, from the outermost: how long each is, how wide, how far they fan out, and how
   * much of their width is left at their ends. A bird that soars over land has gaps there, and one over the sea a point.
   */
  fingers: { long: readonly number[]; wide: number; fan: number; narrow: number };
  tail: { long: number; wide: number; many: number; fan: number; from: number };
  body: readonly Ring[];
  /** What goes round its neck, its head, its beak and a leg. */
  collar: readonly Ring[];
  head: readonly Ring[];
  beak: readonly Ring[];
  leg: readonly Ring[];
  /** Where the head turns. */
  neck: P;
  /** Where a wing begins. */
  root: P;
}
/** The innermost finger has so much added to its kind, and the others less. */
export const INNER = 0.3;
/** What a point belongs to, for its colour. */
export const KINDS = { body: 0, wing: 1, finger: 2, tail: 3, head: 4, beak: 5, ruff: 6, leg: 7 } as const;

const step = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: P, b: P): P => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: P): P => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Softly through all of the rings. */
function ringAt(r: readonly Ring[], t: number): Ring {
  const at = Math.min(r.length - 1.0001, t * (r.length - 1));
  const i = Math.floor(at);
  const k = at - i;
  const q = (n: number) => r[Math.min(r.length - 1, Math.max(0, i + n))] as Ring;
  const [a, b, c, d] = [q(-1), q(0), q(1), q(2)];
  return [0, 1, 2, 3].map((n) => {
    const [w, x, y, z] = [a[n], b[n], c[n], d[n]] as [number, number, number, number];
    return x + (k / 2) * (y - w + k * (2 * w - 5 * x + 4 * y - z + k * (3 * (x - y) + z - w)));
  }) as unknown as Ring;
}

/** The points of a bird, and what each of them is. Its places are written anew by `bends`, all else stays. */
export class Form {
  readonly position: Float32Array;
  /** To where the light meets it, and to where its line of ink goes out. */
  readonly normal: Float32Array;
  readonly edge: Float32Array;
  /** Along and across whatever it belongs to, both from 0 to 1, and 1 where it looks down. */
  readonly skin: Float32Array;
  readonly kind: Float32Array;
  readonly index: number[] = [];
  #n = 0;
  readonly #fixed: number;
  /** From here on there are only feathers, which know by themselves to where they look. */
  readonly #flat: number[] = [];
  readonly #skin: number[] = [];
  readonly #kind: number[] = [];
  readonly #first: number[] = [];

  readonly #b: Build;
  constructor(build: Build) {
    this.#b = build;
    this.#body();
    this.#fixed = this.#first.length;
    for (const w of [-1, 1]) this.#wing(w);
    this.#tail();
    this.position = new Float32Array(this.#kind.length * 3);
    this.position.set(this.#first.slice(0, this.#fixed));
    this.normal = new Float32Array(this.position.length);
    this.edge = new Float32Array(this.position.length);
    this.skin = new Float32Array(this.#skin);
    this.kind = new Float32Array(this.#kind);
  }
  get many() {
    return this.kind.length;
  }

  // ---- What belongs to what, once

  #ring(from: number, rings: number, round: number, turn: boolean) {
    for (let i = 0; i < rings - 1; i++)
      for (let j = 0; j < round; j++) {
        const k = (j + 1) % round;
        const [a, b, c, d] = [from + i * round + j, from + i * round + k, from + (i + 1) * round + j, from + (i + 1) * round + k]; // biome-ignore format: four corners
        if (turn) this.index.push(a, b, c, b, d, c);
        else this.index.push(a, c, b, b, c, d);
      }
    // Both of its ends are closed.
    for (const i of [0, rings - 1])
      for (let j = 1; j < round - 1; j++) {
        const s = from + i * round;
        const out = (i === 0) === turn;
        this.index.push(s, out ? s + j + 1 : s + j, out ? s + j : s + j + 1);
      }
  }
  /** A round thing along x, through a few rings: where each is, how high its middle, and half of how wide and how high it is. */
  #tube(kind: number, rings: number, round: number, through: readonly Ring[], z = 0) {
    const from = this.#kind.length;
    for (let i = 0; i < rings; i++) {
      const [x, y, wide, high] = ringAt(through, i / (rings - 1));
      for (let j = 0; j < round; j++) {
        const a = (j / round) * Math.PI * 2;
        this.#first.push(x, y + Math.cos(a) * high, z + Math.sin(a) * wide);
        this.#skin.push(i / (rings - 1), j / round, Math.cos(a) < 0 ? 1 : 0);
        this.#kind.push(kind);
      }
    }
    this.#ring(from, rings, round, true);
  }
  /** Where the points of the head are. */
  head: [from: number, to: number] = [0, 0];
  #body() {
    const b = this.#b;
    this.#tube(KINDS.body, 22, 20, b.body);
    const from = this.#kind.length;
    this.#tube(KINDS.ruff, 9, 20, b.collar);
    this.#tube(KINDS.head, 16, 16, b.head);
    this.#tube(KINDS.beak, 9, 10, b.beak);
    this.head = [from, this.#kind.length];
    // Its feet lie under the tail.
    for (const w of [-1, 1]) this.#tube(KINDS.leg, 8, 7, b.leg, w * 0.032);
  }
  #wing(w: number) {
    const round = ROUND * 2;
    const from = this.#kind.length;
    for (let i = 0; i <= ALONG; i++)
      for (let j = 0; j < round; j++) {
        const under = j >= ROUND;
        const v = under ? 1 - (j - ROUND) / (ROUND - 1) : j / (ROUND - 1);
        this.#skin.push(i / ALONG, v, under ? 1 : 0);
        this.#kind.push(KINDS.wing);
      }
    this.#ring(from, ALONG + 1, round, w > 0);
    for (let f = 0; f < this.#b.fingers.long.length; f++)
      this.#feather(KINDS.finger + (INNER * f) / (this.#b.fingers.long.length - 1), w < 0);
  }
  #tail() {
    for (let f = 0; f < this.#b.tail.many; f++) this.#feather(KINDS.tail, false);
  }
  /** A flat strip that has an upper and a lower side: four points to each of its pieces. */
  #feather(kind: number, turn: boolean) {
    const from = this.#kind.length;
    for (let i = 0; i <= PIECES; i++)
      for (const [v, under] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        // biome-ignore format: four corners
        this.#skin.push(i / PIECES, v, under);
        this.#flat[this.#kind.length] = 1;
        this.#kind.push(kind);
      }
    this.#ring(from, PIECES + 1, 4, turn);
  }

  // ---- Where it all is now

  #put(p: P) {
    this.position[this.#n++] = p[0];
    this.position[this.#n++] = p[1];
    this.position[this.#n++] = p[2];
  }
  bends(b: Bent) {
    this.position.set(this.#first.slice(0, this.#fixed));
    this.#turns(b.head);
    this.#n = this.#fixed;
    this.#spreads(-1, b.left);
    this.#spreads(1, b.right);
    this.#steers(b.tail);
    this.#looks();
  }
  /** To where everything looks now. */
  #looks() {
    const { position: p, edge, normal, index } = this;
    for (let q = 0; q < this.many; q++) if (!this.#flat[q]) edge.fill(0, q * 3, q * 3 + 3);
    for (let i = 0; i < index.length; i += 3) {
      if (this.#flat[index[i] as number]) continue;
      const [a, b, c] = [index[i] as number, index[i + 1] as number, index[i + 2] as number];
      const d = (q: number, k: number) => (p[q * 3 + k] as number) - (p[a * 3 + k] as number);
      const n = cross([d(b, 0), d(b, 1), d(b, 2)], [d(c, 0), d(c, 1), d(c, 2)]);
      for (const q of [a, b, c]) for (let k = 0; k < 3; k++) (edge[q * 3 + k] as number) += n[k] as number;
    }
    for (let q = 0; q < this.many; q++) {
      if (this.#flat[q]) continue;
      const at = q * 3;
      const n = unit([edge[at] as number, edge[at + 1] as number, edge[at + 2] as number]);
      edge.set(n, at);
      normal.set(n, at);
    }
  }
  #turns({ yaw, pitch }: Bent["head"]) {
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const [x0, y0] = this.#b.neck;
    for (let i = this.head[0]; i < this.head[1]; i++) {
      // What is near the neck hardly turns, so that nothing tears there.
      const x = (this.position[i * 3] as number) - x0;
      const y = (this.position[i * 3 + 1] as number) - y0;
      const z = this.position[i * 3 + 2] as number;
      const k = step(-0.01, 0.05, x);
      const [a, h] = [x * cp + y * sp, y * cp - x * sp];
      const [u, v] = [a * cy - z * sy, z * cy + a * sy];
      this.position[i * 3] = x0 + x + (u - x) * k;
      this.position[i * 3 + 1] = y0 + y + (h - y) * k;
      this.position[i * 3 + 2] = z + (v - z) * k;
    }
  }
  #spreads(w: number, a: Arm) {
    // The arm goes out from the shoulder. Its angles go over into each other, so that it bends and never breaks.
    const b = this.#b;
    const [upper, fore, hand] = b.arm;
    const reach = upper + fore + hand;
    const [A, B] = [upper / reach, (upper + fore) / reach];
    const up = (s: number) =>
      a.shoulder + a.elbow * step(A - 0.16, A + 0.16, s) + a.wrist * step(B - 0.13, B + 0.13, s);
    /** To the front is more than nought. */
    const ahead = (s: number) =>
      b.ahead[0] - 0.5 * a.fold + (b.ahead[1] + 1.05 * a.fold) * step(A - 0.14, A + 0.14, s) + (b.ahead[2] - 1.15 * a.fold) * step(B - 0.12, B + 0.12, s); // biome-ignore format: one sum
    let at: P = [b.root[0], b.root[1], w * b.root[2]];
    const line: { at: P; out: P; back: P; over: P }[] = [];
    for (let i = 0; i <= ALONG; i++) {
      const s = i / ALONG;
      const [e, f] = [up(s), ahead(s)];
      const out: P = [Math.sin(f) * Math.cos(e), Math.sin(e), w * Math.cos(f) * Math.cos(e)];
      if (i) at = add(at, out, reach / ALONG);
      // Behind it is the wing, turned a little around the arm.
      const t = a.twist * (0.35 + 0.65 * s) - 0.05;
      const level = unit(add([-1, 0, 0], out, out[0]));
      const over = w > 0 ? unit(cross(level, out)) : unit(cross(out, level));
      const back = unit(
        add([level[0] * Math.cos(t), level[1] * Math.cos(t), level[2] * Math.cos(t)], over, Math.sin(t)),
      );
      line.push({ at, out, back, over: w > 0 ? unit(cross(back, out)) : unit(cross(out, back)) });
    }
    for (let i = 0; i <= ALONG; i++) {
      const s = i / ALONG;
      const l = line[i] as (typeof line)[number];
      // It is broad, and a little broader behind the elbow. At the hand it gives way to the long feathers.
      const wide =
        (b.broad[0] +
          b.broad[1] * Math.sin(Math.min(1, s * 1.25) * Math.PI) -
          b.broad[2] * step(0.72, 1.02, s)) *
        (1 - 0.1 * a.fold);
      const lobe = 1 + 0.035 * Math.abs(Math.sin(s * Math.PI * 9));
      const thick = 0.036 * (1 - 0.55 * s) * (1 - 0.92 * step(0.8, 1, s));
      for (let j = 0; j < ROUND * 2; j++) {
        const under = j >= ROUND;
        const v = under ? 1 - (j - ROUND) / (ROUND - 1) : j / (ROUND - 1);
        const arch = 0.03 * Math.sin(Math.min(1, v * 1.15) * Math.PI) - 0.02 * v * v;
        const half = thick * Math.sqrt(Math.max(0, v)) * (1 - v) ** 0.8 * 2.1 + 0.0016;
        const front = v < 0.001 ? 0 : half * (under ? -0.55 : 1);
        this.#put(add(add(l.at, l.back, (v * lobe - 0.12) * wide), l.over, arch + front));
      }
    }
    const { long, wide, fan, narrow } = b.fingers;
    const many = long.length;
    const end = line[ALONG] as (typeof line)[number];
    for (let f = 0; f < many; f++) {
      const k = f / (many - 1);
      // The first one goes on along the wing, and the last one lies beside the feathers of the arm.
      const s = 1 - 0.27 * k;
      const l = line[Math.round(s * ALONG)] as (typeof line)[number];
      const open =
        (0.02 + k * (fan - 0.12 * a.spread)) * (0.62 + 0.38 * a.spread) + 0.5 * a.fold * (1 - k * 0.5);
      const way = unit(
        add(
          [end.out[0] * Math.cos(open), end.out[1] * Math.cos(open), end.out[2] * Math.cos(open)],
          end.back,
          Math.sin(open),
        ),
      );
      const base = add(add(l.at, l.back, (0.05 + 0.44 * k) * b.broad[0] * 0.8), l.over, 0.003 - f * 0.0016);
      // The air bends the outer ones up, and each lies a little under the one before it.
      const curl = a.curl * (1 - 0.72 * k);
      this.#strip(
        base,
        way,
        end.over,
        (long[f] as number) * (1 - 0.1 * a.fold),
        wide * (1 - 0.1 * k),
        curl,
        w,
        narrow,
        -0.1 + 0.16 * k,
      );
    }
  }
  #steers({ spread, roll, pitch }: Bent["tail"]) {
    const over = unit([Math.sin(pitch), Math.cos(pitch) * Math.cos(roll), Math.cos(pitch) * Math.sin(roll)]);
    const side = unit(cross([1, 0, 0], over));
    const back = unit(cross(over, side));
    const { long, wide, many, fan, from } = this.#b.tail;
    for (let f = 0; f < many; f++) {
      const k = (f / (many - 1)) * 2 - 1;
      const a = k * fan * (0.38 + spread);
      const way = unit(
        add([-back[0] * Math.cos(a), -back[1] * Math.cos(a), -back[2] * Math.cos(a)], side, Math.sin(a)),
      );
      // The middle one lies on top.
      const base = add(add([from, 0, 0], side, k * 0.036), over, 0.004 - Math.abs(k) * 0.01);
      const ahead = way[0] * back[0] + way[1] * back[1] + way[2] * back[2] > 0 ? -1 : 1;
      this.#strip(
        base,
        [way[0] * ahead, way[1] * ahead, way[2] * ahead],
        over,
        long - 0.02 * k * k,
        wide,
        0.1,
        1,
        0.9,
        0,
      );
    }
  }
  /** One feather from its base. `narrow`: how much of its width is left behind its middle, where it gives way to its neighbour. */
  #strip(
    base: P,
    way: P,
    over: P,
    long: number,
    wide: number,
    curl: number,
    w: number,
    narrow: number,
    lean: number,
  ) {
    let at = base;
    for (let i = 0; i <= PIECES; i++) {
      const s = i / PIECES;
      const a = curl * s ** 1.3;
      const go: P = add(
        [way[0] * Math.cos(a), way[1] * Math.cos(a), way[2] * Math.cos(a)],
        over,
        Math.sin(a),
      );
      if (i) at = add(at, go, long / PIECES);
      const up = add(
        [over[0] * Math.cos(a), over[1] * Math.cos(a), over[2] * Math.cos(a)],
        way,
        -Math.sin(a),
      );
      const flat = w > 0 ? unit(cross(up, go)) : unit(cross(go, up));
      const side = unit(add(flat, up, lean));
      const full =
        (1 - (1 - narrow) * step(0.34, 0.6, s)) *
        (1 - step(0.8, 1.02, s) * 0.86) *
        (0.6 + 0.4 * step(0, 0.15, s));
      const half = (wide * full) / 2;
      for (const [q, t] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ] as const) {
        // biome-ignore format: four corners
        const face = unit(add([up[0] * t, up[1] * t, up[2] * t], side, q * 0.22));
        this.normal.set(face, this.#n);
        this.edge.set(unit(add([side[0] * q, side[1] * q, side[2] * q], up, t * 0.5)), this.#n);
        this.#put(add(add(at, side, q * half), up, t * 0.0017));
      }
    }
  }
}
