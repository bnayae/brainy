/**
 * A large bird, in its own measure: half of its open wings is about 1. It looks along x, up is y, and z is to its right.
 * Here is what it is made of, once. What bends is a few lines: one along each arm, and the tail. They are counted anew for
 * each picture (`lines`), and the graphics chip puts every feather where it belongs on them (wing.glsl.ts).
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
  /** How many long feathers the arm has, from the body to where those of the hand begin. */
  arms: number;
  /**
   * The long feathers at the end of a wing, from the outermost: how long each is, how wide, how far they fan out, and how
   * much of their width is left at their ends. A bird that soars over land has gaps there, and one over the sea a point.
   */
  fingers: { long: readonly number[]; wide: number; fan: number; narrow: number };
  tail: { long: number; wide: number; many: number; fan: number; from: number };
  body: readonly Ring[];
  /** What goes round its neck, its head, its beak and a leg. */
  collar: readonly Ring[];
  /** The loose pointed feathers that stand out around it. */
  ruff: { many: number; long: number; wide: number; out: number };
  head: readonly Ring[];
  beak: readonly Ring[];
  leg: readonly Ring[];
  /** Where the head turns. */
  neck: P;
  /** Where a wing begins. */
  root: P;
}

const ALONG = 26;
const ACROSS = 7;
const PIECES = 9;
/** The small feathers cover so much of the wing from its front, and the long ones of the arm come out from under them. */
const COVERS = 0.6;
/** So many points has the line along an arm. */
export const POINTS = 18;
/** What a point belongs to, for its colour. */
export const KINDS = {
  body: 0,
  wing: 1,
  finger: 2,
  arm: 3,
  tail: 4,
  head: 5,
  beak: 6,
  ruff: 7,
  leg: 8,
} as const;

const step = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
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
/** From the front edge of a wing to its back, at a part of the way out. */
const broadAt = ({ broad: [root, more, less] }: Build, s: number) =>
  root + more * Math.sin(Math.min(1, s * 1.25) * Math.PI) - less * step(0.72, 1.02, s);
/** How far in front of the line of the arm the wing begins, in parts of how broad it is. */
const BEFORE = 0.12;

/** One long feather: on which line, where its base is, where it goes, and how it is made. */
interface Quill {
  kind: number;
  /** Which line it is on: 0 is the left arm, 1 the right one, 2 the tail. */
  line: 0 | 1 | 2;
  /** Where on the line its base is, and where the line says what is out and what is back for it. From 0 to 1. */
  base: number;
  from: number;
  /** How far behind the line, and above it. */
  back: number;
  over: number;
  /** To where it goes: 0 is out along the line, a right angle is back. At rest, and what spreading and folding add. */
  angle: readonly [rest: number, spread: number, fold: number];
  long: number;
  wide: number;
  /** How much of the curl of its wing it takes, how far it leans to its side, and how much of its width is left at its end. */
  curl: number;
  lean: number;
  narrow: number;
  /** Its end is broad and round, and not a point. */
  blunt: boolean;
  /** Which one of its row it is, from the outermost (0) to the innermost (1). */
  order: number;
}

/** The points of a bird. */
export class Form {
  /** What doesn't bend stands where it is. Of a wing: how far behind the line of its arm, and above it. */
  readonly position: number[] = [];
  readonly normal: number[] = [];
  /** Along and across whatever it belongs to, and 1 where it looks down. */
  readonly skin: number[] = [];
  /** Its kind, and which one of a row it is. */
  readonly kind: number[] = [];
  /** How it moves: 0 stands still, 1 turns with the head, 2 is on a wing, 3 is a feather. Then the line, and where on it. */
  readonly rides: number[] = [];
  /** Only for feathers: how far along it, how far to its side, which side of it, and how far it leans. */
  readonly blade: number[] = [];
  /** Only for feathers: to where it goes at rest, what spreading and folding add, and how long it is. */
  readonly goes: number[] = [];
  readonly index: number[] = [];
  readonly #b: Build;

  constructor(build: Build) {
    this.#b = build;
    this.#body();
    for (const line of [0, 1] as const) this.#wing(line);
    this.#tail();
  }
  get many() {
    return this.kind.length / 2;
  }
  #add(o: {
    p: P;
    n?: P;
    skin: P;
    kind: number;
    order?: number;
    rides: readonly [number, number, number, number];
    blade?: readonly [number, number, number, number];
    goes?: readonly [number, number, number, number];
  }) {
    this.position.push(...o.p);
    this.normal.push(...(o.n ?? [0, 1, 0]));
    this.skin.push(...o.skin);
    this.kind.push(o.kind, o.order ?? 0);
    this.rides.push(...o.rides);
    this.blade.push(...(o.blade ?? [0, 0, 0, 0]));
    this.goes.push(...(o.goes ?? [0, 0, 0, 0]));
  }
  #grid(from: number, rows: number, columns: number, turn: boolean) {
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < columns - 1; j++) {
        const a = from + i * columns + j;
        const [b, c, d] = [a + 1, a + columns, a + columns + 1];
        if (turn) this.index.push(a, b, c, b, d, c);
        else this.index.push(a, c, b, b, c, d);
      }
  }
  /** A round thing along x, through a few rings. Its seam is on its back, where the painting of it meets itself. */
  #tube(
    kind: number,
    rings: number,
    round: number,
    through: readonly Ring[],
    head: boolean,
    z = 0,
    hump: (x: number, turn: number) => number = () => 1,
  ) {
    const from = this.many;
    const at = Array.from({ length: rings }, (_, i) => ringAt(through, i / (rings - 1)));
    at.forEach(([x, y, wide, high], i) => {
      const [a, b] = [at[Math.max(0, i - 1)] as Ring, at[Math.min(rings - 1, i + 1)] as Ring];
      const long = b[0] - a[0] || 1;
      // How fast it gets narrower tells how far it looks back or ahead.
      const slope = (b[2] + b[3] - a[2] - a[3]) / 2 / long;
      const end = i === 0 || i === rings - 1;
      for (let j = 0; j <= round; j++) {
        const q = (j / round) * Math.PI * 2;
        const [c, s] = [Math.cos(q), Math.sin(q)];
        // The last ring closes to a point.
        const k = end ? 0.02 : hump(x, q);
        this.#add({
          p: [x, y + c * high * k, z + s * wide * k],
          n: unit([-slope, c / Math.max(high, 1e-3) / 20, s / Math.max(wide, 1e-3) / 20].map((v, n) => (n ? v * ((wide + high) / 2) * 20 : v)) as P), // biome-ignore format: one turn
          skin: [i / (rings - 1), j / round, c < 0 ? 1 : 0],
          kind,
          rides: [head ? 1 : 0, 0, 0, 0],
        });
      }
    });
    this.#grid(from, rings, round + 1, true);
  }
  #body() {
    const b = this.#b;
    // Where the wings join it is broad and high, as the large muscles of flight lie there.
    const [shoulder] = b.root;
    this.#tube(KINDS.body, 30, 26, b.body, false, 0, (x, q) => {
      const near = Math.exp(-(((x - shoulder + 0.015) / 0.075) ** 2));
      const side = Math.max(0, Math.cos(Math.abs(q > Math.PI ? q - 2 * Math.PI : q) - 0.95)) ** 3;
      return 1 + 0.26 * near * side;
    });
    this.#tube(KINDS.ruff, 11, 22, b.collar, true);
    this.#down();
    this.#tube(KINDS.head, 18, 18, b.head, true);
    this.#tube(KINDS.beak, 10, 10, b.beak, true);
    // Its feet lie under the tail.
    for (const w of [-1, 1]) this.#tube(KINDS.leg, 8, 7, b.leg, false, w * 0.032);
  }
  /** Loose feathers that stand out from it: pointed ones around the neck, and a few along the belly and over the legs. */
  #down() {
    const { body, collar, ruff } = this.#b;
    const luck = (n: number) => Math.abs(Math.sin(n * 91.7) * 437.5) % 1;
    const last = collar.length - 1;
    for (let i = 0; i < ruff.many; i++) {
      const row = i % 3;
      const q = ((i + 0.5 * luck(i)) / ruff.many) * Math.PI * 2;
      const [x, y, wide, high] = ringAt(collar, 0.92 - row * 0.16);
      const end = collar[last] as Ring;
      this.#lock(KINDS.ruff, 1, [Math.min(x, end[0]), y, wide * 0.95, high * 0.95], q, {
        long: ruff.long * (0.75 + 0.5 * luck(i + 40)),
        wide: ruff.wide * (0.8 + 0.5 * luck(i + 80)),
        out: ruff.out * (1.1 - 0.25 * row) * (0.8 + 0.4 * luck(i + 120)),
        order: luck(i + 160),
      });
    }
    // What has no ruff has close and smooth feathers on its body too.
    if (!ruff.many) return;
    for (let i = 0; i < 46; i++) {
      // Most of them are below and behind, and none is where the wings are.
      const q = Math.PI + (luck(i) - 0.5) * 4.1;
      const ring = ringAt(body, 0.1 + 0.68 * luck(i + 30));
      this.#lock(KINDS.body, 0, ring, q, {
        long: 0.05 + 0.045 * luck(i + 60),
        wide: 0.016 + 0.01 * luck(i + 90),
        out: 0.16 + 0.2 * luck(i + 120),
        order: luck(i + 150),
      });
    }
  }
  /** One of them: from a ring, at a part of its round, back and a little out, bent, and with a point. */
  #lock(
    kind: number,
    how: number,
    [x, y, wide, high]: Ring,
    q: number,
    o: { long: number; wide: number; out: number; order: number },
  ) {
    const out: P = [0, Math.cos(q), Math.sin(q)];
    const side: P = [0, -Math.sin(q), Math.cos(q)];
    const from = this.many;
    const pieces = 5;
    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces;
      // It lifts off, and its point comes back towards the body.
      const up = o.out * o.long * (t * 1.5 - 0.62 * t * t) - 0.004 * (1 - t);
      const half =
        (o.wide / 2) * (i === pieces ? 0.04 : Math.sin((0.28 + 0.72 * (1 - t)) * Math.PI * 0.5) ** 0.8);
      for (const k of [-1, 0, 1])
        this.#add({
          p: [
            x - t * o.long,
            y + out[1] * (high + up) + side[1] * half * k,
            out[2] * (wide + up) + side[2] * half * k,
          ],
          n: unit([0.25, out[1] + side[1] * k * 0.5, out[2] + side[2] * k * 0.5]),
          skin: [
            1 - t,
            kind === KINDS.ruff ? 0.5 + k * 0.5 : q / (Math.PI * 2) + k * 0.02,
            Math.cos(q) < 0 ? 1 : 0,
          ],
          kind,
          order: 1 + o.order,
          rides: [how, 0, 0, 0],
        });
    }
    this.#grid(from, pieces + 1, 3, false);
  }
  /** The arm with its small feathers, and then the long ones. */
  #wing(line: 0 | 1) {
    const b = this.#b;
    for (const under of [0, 1]) {
      const from = this.many;
      for (let i = 0; i <= ALONG; i++) {
        const s = i / ALONG;
        const wide = broadAt(b, s);
        const thick = 0.036 * (1 - 0.55 * s) * (1 - 0.8 * step(0.8, 1, s));
        const shape = (v: number): [back: number, over: number] => {
          const arch = 0.03 * Math.sin(Math.min(1, v * 1.15) * Math.PI) - 0.02 * v * v;
          const k = v / COVERS;
          const half = thick * Math.sqrt(k) * Math.max(0, 1 - k) ** 0.8 * 2.1 + 0.0032;
          return [(v - BEFORE) * wide, arch + (v === 0 ? 0 : half * (under ? -0.55 : 1))];
        };
        for (let j = 0; j < ACROSS; j++) {
          // Closer together at its front edge, where it is round.
          const v = COVERS * (j / (ACROSS - 1)) ** 1.35;
          const [back, over] = shape(v);
          const [p, q] = [shape(Math.max(0, v - 0.02)), shape(v + 0.02)];
          const along = unit([0, q[0] - p[0], q[1] - p[1]]);
          this.#add({
            p: [0, back, over],
            n: under ? [0, along[2], -along[1]] : [0, -along[2], along[1]],
            skin: [s, v / COVERS, under],
            kind: KINDS.wing,
            rides: [2, line, s, s],
          });
        }
      }
      this.#grid(from, ALONG + 1, ACROSS, (line === 1) === (under === 0));
    }
    const { long, wide, fan, narrow } = b.fingers;
    long.forEach((l, f) => {
      const k = f / (long.length - 1);
      this.#quill({
        kind: KINDS.finger,
        line,
        // The first one goes on along the wing, and the last one lies beside the feathers of the arm.
        base: 1 - 0.27 * k,
        from: 1,
        back: (0.05 + 0.44 * k) * b.broad[0] * 0.8,
        over: 0.003 - f * 0.0016,
        angle: [0.0124 + k * fan * 0.62, 0.0076 + k * (fan * 0.38 - 0.12), 0.5 - 0.25 * k],
        long: l,
        wide: wide * (1 - 0.1 * k),
        // The air bends the outer ones up, and each lies a little under the one before it.
        curl: 1 - 0.72 * k,
        lean: -0.1 + 0.16 * k,
        narrow,
        blunt: false,
        order: k,
      });
    });
    const many = b.arms;
    for (let f = 0; f < many; f++) {
      const k = f / (many - 1);
      const s = 0.735 * (1 - k) + 0.01 * k;
      const broad = broadAt(b, s);
      const back = 0.36 * broad;
      // Those near the hand go on into it, and those at the body go straight back.
      const rest = 1.2 + 0.42 * step(0, 0.75, k);
      this.#quill({
        kind: KINDS.arm,
        line,
        base: s,
        from: s,
        back,
        // It comes out from under the small feathers, and the wing is arched there.
        over: 0.019 - 0.0003 * f,
        angle: [rest, 0.02, 0.1 * (1 - k)],
        long: ((1 - BEFORE) * broad - back) * (1.02 + 0.05 * Math.sin(f * 2.4) * (narrow < 0.8 ? 1 : 0.4)),
        wide: ((b.arm[0] + b.arm[1] + b.arm[2]) * 0.73 * 2) / many,
        curl: -0.35,
        lean: 0.07,
        narrow: 1,
        blunt: true,
        order: k,
      });
    }
  }
  #tail() {
    const { long, wide, many, fan } = this.#b.tail;
    for (let f = 0; f < many; f++) {
      const k = (f / (many - 1)) * 2 - 1;
      this.#quill({
        kind: KINDS.tail,
        line: 2,
        base: 0,
        from: 0,
        // The middle one lies on top.
        back: k * 0.036,
        over: 0.004 - Math.abs(k) * 0.01,
        angle: [k * fan * 0.38, k * fan, 0],
        long: (long - 0.03 * k * k) * (1 + 0.025 * Math.sin(f * 2.7)),
        wide,
        curl: 1,
        lean: 0.05,
        // Beside each other at its base, and each by itself at the edge.
        narrow: 0.82,
        blunt: true,
        order: Math.abs(k),
      });
    }
  }
  /** A flat strip that has an upper and a lower side. */
  #quill(o: Quill) {
    const first = this.many;
    for (const face of [1, -1]) {
      const from = this.many;
      for (let i = 0; i <= PIECES; i++) {
        const t = (i / PIECES) ** 0.9;
        const full =
          (1 - (1 - o.narrow) * step(0.34, 0.6, t)) *
          (1 - step(o.blunt ? 0.88 : 0.8, 1.02, t) * (o.blunt ? 0.62 : 0.86)) *
          (0.6 + 0.4 * step(0, 0.15, t));
        for (const q of [-1, 1])
          this.#add({
            p: [o.curl, o.back, o.over],
            skin: [t, (q + 1) / 2, face < 0 ? 1 : 0],
            kind: o.kind,
            order: o.order,
            rides: [3, o.line, o.base, o.from],
            blade: [t, (q * o.wide * full) / 2, face, o.lean],
            goes: [...o.angle, o.long],
          });
      }
      this.#grid(from, PIECES + 1, 2, (o.line !== 1) === face > 0);
    }
    // Its two edges are closed too, so that one sees it also when it comes straight at us.
    const under = first + (PIECES + 1) * 2;
    for (let i = 0; i < PIECES; i++)
      for (const q of [0, 1]) {
        const [a, b, c, d] = [0, 2, 0, 2].map((n, k) => (k < 2 ? first : under) + i * 2 + q + n) as [number, number, number, number]; // biome-ignore format: four corners
        if ((o.line !== 1) === (q === 0)) this.index.push(a, b, c, b, d, c);
        else this.index.push(a, c, b, b, c, d);
      }
  }
}

/** So many points have all lines together: two arms, and the tail. */
export const LINES = POINTS * 2 + 1;
/** Writes where the lines are now: for each point its place, what is out from there, and what is back. */
export function lines(b: Build, bent: Bent, at: Float32Array, out: Float32Array, back: Float32Array) {
  const [upper, fore, hand] = b.arm;
  const reach = upper + fore + hand;
  const [A, B] = [upper / reach, (upper + fore) / reach];
  const put = (to: Float32Array, n: number, [x, y, z]: P) => {
    to[n * 3] = x;
    to[n * 3 + 1] = y;
    to[n * 3 + 2] = z;
  };
  [bent.left, bent.right].forEach((a, side) => {
    const w = side ? 1 : -1;
    let [x, y, z]: P = [b.root[0], b.root[1], w * b.root[2]];
    for (let i = 0; i < POINTS; i++) {
      const s = i / (POINTS - 1);
      // The arm goes out from the shoulder. Its angles go over into each other, so that it bends and never breaks.
      const e = a.shoulder + a.elbow * step(A - 0.16, A + 0.16, s) + a.wrist * step(B - 0.13, B + 0.13, s);
      const f =
        b.ahead[0] -
        0.5 * a.fold +
        (b.ahead[1] + 1.05 * a.fold) * step(A - 0.14, A + 0.14, s) +
        (b.ahead[2] - 1.15 * a.fold) * step(B - 0.12, B + 0.12, s);
      const o: P = [Math.sin(f) * Math.cos(e), Math.sin(e), w * Math.cos(f) * Math.cos(e)];
      if (i) {
        const long = reach / (POINTS - 1);
        x += o[0] * long;
        y += o[1] * long;
        z += o[2] * long;
      }
      // Behind it is the wing, turned a little around the arm.
      const t = a.twist * (0.35 + 0.65 * s) - 0.05;
      const level = unit([-1 + o[0] * o[0], o[1] * o[0], o[2] * o[0]]);
      const over = unit(w > 0 ? cross(level, o) : cross(o, level));
      const [c, n] = [Math.cos(t), Math.sin(t)];
      const k = side * POINTS + i;
      put(at, k, [x, y, z]);
      put(out, k, o);
      put(
        back,
        k,
        unit([level[0] * c + over[0] * n, level[1] * c + over[1] * n, level[2] * c + over[2] * n]),
      );
    }
  });
  const { roll, pitch } = bent.tail;
  const over = unit([Math.sin(pitch), Math.cos(pitch) * Math.cos(roll), Math.cos(pitch) * Math.sin(roll)]);
  const side = unit(cross([1, 0, 0], over));
  const rear = unit(cross(side, over));
  const last = POINTS * 2;
  put(at, last, [b.tail.from, 0, 0]);
  put(out, last, rear[0] > 0 ? [-rear[0], -rear[1], -rear[2]] : rear);
  put(back, last, side);
}
