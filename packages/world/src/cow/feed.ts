import { MathUtils, Vector3 } from "three";
import type { Paint, Player } from "../characters";
import { FINGERS, Hands, newHold, type Side } from "../characters/hands";
import type { Bend, Over } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";
import type { View } from "../yard/film";
import type { Led, Visit } from "../yard/host";
import { between, WHEN } from "./act";
import type { Cow } from "./cow";
import { APPLE, appleOf, cloverOf, GLASS, Glass, SPRIG, Stream, type Thing } from "./things";

// How one feeds her: a hand is held out, she bites, chews and jumps, and then gives milk into a glass under her. All of it
// is counted from the time and from her place, so it is the same for every character, whose joints go along.

export type Food = "clover" | "apple";
type Point = readonly [x: number, y: number, z: number];
const { clamp, lerp } = MathUtils;
const share = (v: number) => clamp(v, 0, 1);
const at = (p: Point) => new Vector3(...p);
const mix = (a: Point, b: Point, k: number): Point => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
  lerp(a[2], b[2], k),
];
/** On a curve from one point to another. */
const curve = (a: Vector3, by: Vector3, b: Vector3, u: number) =>
  a
    .clone()
    .multiplyScalar((1 - u) ** 2)
    .addScaledVector(by, 2 * u * (1 - u))
    .addScaledVector(b, u * u);

// ---- Where things are, from the ground under her

/** Where one stands to feed her, from the food in the air; on the way to her side; and where one kneels. */
const BESIDE: Point = [0.36, 0, 0.13];
const WAY: Point = [1.4, 0, 0.72];
const KNEEL: Point = [0.34, 0, 0.56];
/** Which way one looks in each of them, and with the milk at the end. */
const FACING = { feeds: -Math.PI / 2 + 0.42, kneels: -Math.PI / 2 - 0.36, shows: -Math.PI / 2 + 0.8 };
/** The glass on the grass, and the udder above it. */
const FOOT: Point = [-0.105, 0, 0.055];
const TEAT: Point = [-0.105, 0.193, 0.055];
/** The free hand lies on her side. */
const PET: Point = [-0.3, 0.7, 0.328];
/** From the middle of her muzzle to what is held out to her. */
const FROM_MOUTH: Point = [0.135, -0.01, 0.03];

// ---- The hands

interface Grip {
  along: Point;
  palm: Point;
  from: Point;
  elbow: Point;
  fingers: readonly Point[];
  apart?: readonly number[];
  thumb: readonly [Point, Point];
}
const STEMS: Grip = {
  along: [-0.92, -0.32, 0.06],
  palm: [0.1, 0.05, 1],
  from: [0.075, 0, 0.028],
  elbow: [-0.55, -1, -0.75],
  fingers: [
    [48, 70, 40],
    [58, 76, 44],
    [64, 80, 46],
    [68, 82, 48],
  ],
  thumb: [
    [0.55, 0.45, 0.7],
    [0.85, -0.05, 0.5],
  ],
};
/** An open hand with an apple on it: it lies flat, as one feeds a cow. */
const FLAT: Grip = {
  along: [-0.95, -0.12, 0.05],
  palm: [0.12, 1, 0.12],
  from: [0.085, 0.004, 0.05],
  elbow: [-0.3, -1, -0.55],
  fingers: [
    [14, 18, 10],
    [12, 18, 10],
    [14, 20, 12],
    [20, 24, 14],
  ],
  apart: [5, 1, -3, -8],
  thumb: [
    [0.62, 0.72, 0.3],
    [0.78, 0.5, 0.36],
  ],
};
/** The fingers go round the glass, and the thumb closes from the other side. */
const ROUND: Grip = {
  along: [0, 0, 1],
  palm: [1, 0, 0],
  from: [0.082, 0.004, 0.05],
  elbow: [0.4, -0.6, -0.8],
  fingers: [
    [30, 34, 24],
    [33, 36, 26],
    [36, 38, 27],
    [40, 40, 28],
  ],
  thumb: [
    [0.45, 0.3, 0.85],
    [0.72, -0.28, 0.62],
  ],
};
const PETS: Grip = {
  along: [-0.95, 0.22, -0.1],
  palm: [-0.1, -0.05, -1],
  from: [0.085, 0, 0.02],
  elbow: [0.15, -1, 0.55],
  fingers: [
    [9, 15, 10],
    [10, 17, 11],
    [12, 19, 12],
    [15, 22, 14],
  ],
  apart: [-7, -2, 6, 13],
  thumb: [
    [0.74, 0.6, 0.14],
    [0.93, 0.28, 0.16],
  ],
};

/** What is there while she is fed. It is built with her, so nothing has to be made in the middle. */
export class Table {
  readonly clover: Thing;
  readonly apple: Thing;
  readonly sprig: Thing;
  readonly glass: Glass;
  readonly stream: Stream;
  constructor(paint: Paint) {
    this.clover = cloverOf(paint);
    this.apple = appleOf(paint);
    this.sprig = cloverOf(paint, SPRIG);
    this.glass = new Glass(paint);
    this.stream = new Stream(paint);
    this.clear();
  }
  get all() {
    return [this.clover, this.apple, this.sprig, this.glass, this.stream];
  }
  clear() {
    for (const t of this.all) t.group.visible = false;
  }
  dispose() {
    for (const t of this.all) t.dispose();
  }
}

/** Seconds to come back from wherever it is left. */
const LEAVES = 0.45;

export class Feeding implements Visit, Doing {
  /** Seconds since the food was held out. */
  t = 0;
  readonly look: [number, number] = [17, 8];
  #cow: Cow;
  #who: Player;
  #table: Table;
  #food: Food;
  #took: (() => void) | null;
  /** The ground under her, and the food in the air. */
  readonly #home: Vector3;
  readonly #hold: Vector3;
  #o!: Doer;
  #hands!: Hands;
  /** What the character wears and holds by itself, such as a watch, goes along with its hands. */
  #own: Over | null = null;
  readonly #holds: Record<Side, ReturnType<typeof newHold>> = { Left: newHold(), Right: newHold() };
  /** How much of it is still done after it was left. */
  #stays = 1;
  #left = false;
  #over = false;
  #holdsNow: [Vector3, Vector3] | null = null;

  constructor(cow: Cow, table: Table, food: Food, mouth: Vector3, who: Player, took: () => void) {
    this.#cow = cow;
    this.#who = who;
    this.#table = table;
    this.#food = food;
    this.#took = took;
    this.#home = cow.group.position.clone();
    this.#hold = mouth.clone().add(at(FROM_MOUTH));
    who.over((o) => {
      this.#o = o;
      this.#hands = new Hands(o.body, o.tall);
      this.#own = o.motion.over;
      o.motion.over = this;
      return this;
    });
    table.clear();
    table.glass.fill(0);
  }
  /** Where one stands to begin. */
  static from(mouth: Vector3) {
    return mouth.clone().add(at(FROM_MOUTH)).add(at(BESIDE)).setY(0);
  }
  get left() {
    return this.#left;
  }
  get holds() {
    return this.#holdsNow;
  }

  // ---- The visit

  step(dt: number): Led | null {
    if (this.#over) return null;
    if (this.#left) {
      this.#stays = Math.max(0, this.#stays - dt / LEAVES);
      if (this.#stays === 0) this.dispose();
      return null;
    }
    this.t += dt;
    const { t } = this;
    if (t >= WHEN.bite && this.#took) {
      this.#took();
      this.#took = null;
    }
    if (t >= WHEN.end) {
      const { glass } = this.#table;
      const foot = glass.group.position.clone();
      this.#holdsNow = [foot, foot.clone().add(new Vector3(0, GLASS.high, 0))];
      this.dispose();
      return null;
    }
    const w = between(WHEN.walk, WHEN.beside, t);
    const step = 0.01;
    const speed =
      (between(WHEN.walk, WHEN.beside, t + step) - between(WHEN.walk, WHEN.beside, t - step)) / (2 * step);
    const to = (p: Point) => at(p).add(this.#home);
    const { x, z } = curve(this.#hold.clone().add(at(BESIDE)), to(WAY), to(KNEEL), w);
    const back = between(WHEN.rise + 0.75, WHEN.up + 0.35, t);
    const aside =
      lerp(FACING.feeds, FACING.kneels, between(WHEN.walk + 0.1, WHEN.beside + 0.2, t)) +
      0.35 * Math.sin(Math.PI * w);
    return { x, z, facing: lerp(aside, FACING.shows, back), speed: Math.abs(speed) * 1.1 };
  }
  leave() {
    if (this.#left || this.#over) return;
    this.#left = true;
    // What she has already eaten was given, and what is still in the hand was not.
    this.#took = null;
  }
  view(aspect: number): View {
    const { t } = this;
    const { x, z } = this.#home;
    const h = this.#hold;
    const near = between(1.1, 2.3, t) * (1 - between(WHEN.swallow - 0.35, WHEN.hop + 0.05, t));
    const side = between(WHEN.walk + 0.1, WHEN.beside + 0.5, t);
    const milk = between(WHEN.set - 0.2, WHEN.milk + 0.5, t) * (1 - between(WHEN.full, WHEN.rise + 0.55, t));
    const end = between(WHEN.rise, WHEN.up + 0.3, t);
    const up = aspect < 1;
    const shot = (look: Point, eye: Point, fov: number): View => ({ look, eye, fov });
    const shots = up
      ? {
          wide: shot([h.x - 0.6, 1.02, z], [h.x - 0.02, 1.5, z + 5.55], 44),
          near: shot([h.x - 0.155, h.y + 0.11, z], [h.x + 0.205, h.y + 0.37, z + 4.05], 35),
          side: shot([x + 0.27, 0.66, z], [x - 0.33, 1.05, z + 4.8], 38),
          milk: shot([x - 0.08, 0.3, z], [x - 0.18, 0.6, z + 2.4], 28),
          end: shot([x + 0.4, 0.86, z + 0.2], [x + 0.32, 1.32, z + 5], 38),
        }
      : {
          wide: shot([h.x - 0.24, 0.92, z], [h.x + 0.42, 1.6, z + 5.15], 27),
          near: shot([h.x - 0.075, h.y + 0.18, z], [h.x + 0.365, h.y + 0.39, z + 3.95], 25),
          side: shot([x + 0.3, 0.66, z], [x - 0.33, 1.05, z + 4.8], 26),
          milk: shot([x + 0.06, 0.27, z], [x - 0.08, 0.6, z + 2.4], 19),
          end: shot([x + 0.42, 0.9, z + 0.2], [x + 0.32, 1.32, z + 5], 25),
        };
    let now = shots.wide;
    for (const [to, k] of [
      [shots.near, near],
      [shots.side, side],
      [shots.milk, milk],
      [shots.end, end],
    ] as const)
      now = {
        look: mix(now.look, to.look, k),
        eye: mix(now.eye, to.eye, k),
        fov: lerp(now.fov, to.fov, k),
      };
    // In a picture of another shape as much is seen from side to side as in the one that this was made for, but never less
    // than all of them from top to bottom.
    const wide = up ? 780 / 640 : clamp(2.17 / aspect, 1, 1.5);
    const half = Math.tan(MathUtils.degToRad(now.fov / 2)) * wide;
    return { ...now, fov: MathUtils.radToDeg(2 * Math.atan(half)) };
  }

  // ---- The body

  readonly ease = 1;
  get #low() {
    const { kneel, rise, up } = WHEN;
    return between(kneel, kneel + 1, this.t) * (1 - between(rise + 0.4, up + 0.25, this.t)) * this.#stays;
  }
  /** While one kneels the hips are lower than a body that stands. */
  get air() {
    return -0.5 * this.#low;
  }
  pose(bend: Bend) {
    const { t } = this;
    const q = this.#low;
    const down = between(WHEN.set - 0.75, WHEN.set - 0.05, t) * (1 - between(WHEN.rise + 0.25, WHEN.up, t));
    const off = between(0.15, 0.95, t) * (1 - between(WHEN.bite + 0.25, WHEN.bite + 1.1, t)) * this.#stays;
    bend("Hips", 6 * q + 3 * off, 0, 0);
    bend("Spine", (9 + down * 4) * q + 3 * off, 0, 0);
    bend("Spine1", (10 + down * 5) * q + 3 * off, 8 * down * q, 0);
    bend("Spine2", 7 * q, 12 * down * q, 0);
    bend("RightShoulder", 0, 14 * down * q, 0);
    bend("Neck", 2 * q, 0, 0);
    bend("Head", -9 * q - 3 * off, 24 * q, -6 * q);
    const { rise, up, walk } = WHEN;
    const to: [number, number] =
      t < walk
        ? [17, 8]
        : q > 0.05
          ? [0, 0]
          : t > rise + 0.4
            ? [lerp(0, 10, between(up, up + 0.5, t)), 2]
            : [14, 7];
    this.look[0] = to[0] * this.#stays;
    this.look[1] = to[1] * this.#stays;
    this.#o.motion.mood.smile = Math.max(this.#o.motion.mood.smile, 0.75 * this.#stays);
  }
  hold(dt: number) {
    if (this.#over) return;
    this.#place();
    this.#o.body.group.updateMatrixWorld(true);
    this.#own?.hold(dt);
  }
  #place() {
    const { group } = this.#o.body;
    const { t } = this;
    const q = this.#low;
    const joint = (n: string) => new Vector3().setFromMatrixPosition(this.#o.body.joint(n).matrixWorld);
    /** A point, and a direction, as the body has them: x to its left, y up, z ahead. */
    const own = (x: number, y: number, z: number) => group.localToWorld(new Vector3(x, y, z));
    const way = (p: Point) => at(p).transformDirection(group.matrixWorld);
    // Down on the far knee. The near foot stays flat on the ground.
    if (q > 0.001) {
      const k = between(0.35, 1, q);
      const rise = Math.sin(Math.PI * Math.min(1, q)) * 0.03;
      const much = Math.min(1, q * 6);
      this.#hands.foot(
        "Left",
        joint("LeftFoot").lerp(own(0.095, 0.1, 0.24), q),
        way([0.12, 0, 1]),
        way([0.22, 0.2, 1]),
        much,
      );
      this.#hands.foot(
        "Right",
        joint("RightFoot").lerp(own(-0.08, 0.135 + rise, -0.14), q),
        way([0, -k, lerp(1, 0.42, k)]),
        way([-0.12, -0.25, 1]),
        much,
      );
    }
    if (q > 0.01) {
      const pet = 0.018 * Math.sin(t * 2);
      const on = at(PET)
        .add(this.#home)
        .add(new Vector3(pet, pet * 0.3, 0));
      this.#grip("Left", on, PETS, between(0.45, 1, q));
    }
    this.#feeds(joint, way);
    this.#milks(joint, own, way);
  }
  /** The hand with the food goes out to her, and comes back without it. */
  #feeds(joint: (n: string) => Vector3, way: (p: Point) => Vector3) {
    const { t } = this;
    const { clover, apple, sprig } = this.#table;
    const back = between(WHEN.bite + 0.25, WHEN.bite + 1.05, t);
    const out = between(0.1, 0.95, t) * (1 - back) * this.#stays;
    const flat = this.#food === "apple";
    if (out > 0) {
      const p = joint("RightHand")
        .add(new Vector3(-0.03, -0.075, 0.02))
        .lerp(this.#hold, out);
      p.x -= Math.sin(Math.PI * share((t - WHEN.bite) / 0.22)) * 0.018;
      p.y += 0.005 * Math.sin(t * 2.1);
      const g = flat ? FLAT : STEMS;
      this.#grip("Right", p, { ...g, elbow: way(g.elbow).toArray() }, out);
    }
    const eaten = t >= WHEN.bite + 0.02;
    const held = !eaten && this.#stays > 0.5;
    const tip = joint("RightHandIndex2").lerp(joint("RightHandMiddle3"), 0.5);
    clover.group.visible = held && !flat;
    apple.group.visible = held && flat;
    if (flat) {
      const on = joint("RightHandMiddle1").lerp(tip, 0.35);
      apple.group.position.copy(on).add(new Vector3(0, APPLE * 0.88 + 0.016, 0));
    } else {
      clover.group.position.copy(tip).y -= 0.004;
      clover.group.rotation.set(0.1, 0.2, lerp(2.5, 1.25, out));
    }
    // A few stems still look out of her mouth, and get less.
    const rest = 1 - between(WHEN.chew, WHEN.swallow - 0.7, t);
    sprig.group.visible = eaten && !flat && rest > 0.04 && this.#stays > 0.5;
    if (sprig.group.visible) {
      const { position, rotation, scale } = sprig.group;
      position
        .copy(this.#cow.mouth(0.8, -1.02, 0.18))
        .applyMatrix4(this.#cow.jaw)
        .add(this.#home);
      rotation.set(1.1, 0.3 + 0.25 * Math.sin(t * 12.9), -1.25 + 0.1 * Math.sin(t * 12.9 + 1));
      scale.setScalar(0.3 + 0.62 * rest);
    }
  }
  /** The glass comes from behind the hip, goes down under her, and up again when it is full. */
  #milks(
    joint: (n: string) => Vector3,
    own: (x: number, y: number, z: number) => Vector3,
    way: (p: Point) => Vector3,
  ) {
    const { t } = this;
    const { glass, stream } = this.#table;
    const { set, rise, up, milk, full } = WHEN;
    const there = t >= WHEN.glass && this.#stays > 0.5;
    glass.group.visible = there;
    if (!there) return stream.stop();
    const q = this.#low;
    const foot = at(FOOT).add(this.#home);
    const taken = between(WHEN.glass, WHEN.glass + 0.7, t);
    const down = between(set - 0.75, set, t);
    const lifted = between(rise + 0.1, rise + 0.65, t);
    const shown = between(rise + 0.55, up + 0.35, t);
    const beside = foot.clone().add(new Vector3(0.1, 0.1, 0.34));
    let p = own(-0.21, 0.66, -0.12).lerp(
      own(lerp(-0.2, -0.12, q), lerp(0.68, 0.42, q), lerp(0.17, 0.44, q)),
      taken,
    );
    if (down > 0) p = curve(p, beside, foot, down);
    if (lifted > 0) p = curve(foot, foot.clone().add(new Vector3(0.02, 0.03, 0.2)), beside, lifted);
    if (shown > 0) p.lerp(own(-0.1, 0.98, 0.31), shown);
    const under = down * (1 - shown);
    // While it fills, the hand lets go of it a little.
    const off = between(set + 0.05, set + 0.4, t) * (1 - between(full - 0.15, rise + 0.05, t));
    const middle = p
      .clone()
      .add(new Vector3(0, GLASS.high * lerp(0.55, 0.62, under), 0))
      .addScaledVector(new Vector3(0.24, 0.1, 0.1), off);
    const carried = (1 - shown) * (1 - down);
    const turn = (a: Point, b: Point, c: Point): Point => [
      a[0] * carried + b[0] * under + c[0] * shown,
      a[1] * carried + b[1] * under + c[1] * shown,
      a[2] * carried + b[2] * under + c[2] * shown,
    ];
    const along = way(turn([0.05, -0.55, 0.85], [0.12, -0.62, 0.8], [0.35, -0.12, 1]));
    const palm = way(turn([1, 0.02, -0.05], [1, -0.1, -0.18], [1, -0.04, -0.35]));
    const elbow = way(turn([-0.35, -0.2, -1], [0.75, 0.35, -0.35], [-0.45, -1, -0.45]));
    this.#grip(
      "Right",
      middle,
      {
        ...ROUND,
        fingers: ROUND.fingers.map((f) => f.map((v) => v * (1 - 0.12 * off)) as unknown as Point),
        along: along.toArray(),
        palm: palm.toArray(),
        elbow: elbow.toArray(),
      },
      Math.min(1, taken * 3) * this.#stays,
    );
    glass.group.position.copy(p);
    // What is held is where the hand really is: not every arm is as long.
    if (down < 0.98 || lifted > 0) {
      along.normalize();
      palm.addScaledVector(along, -palm.dot(along)).normalize();
      const thumb = new Vector3().crossVectors(palm, along).negate();
      const { tall } = this.#o;
      const real = joint("RightHand")
        .addScaledVector(along, ROUND.from[0] * tall)
        .addScaledVector(thumb, ROUND.from[1] * tall)
        .addScaledVector(palm, ROUND.from[2] * tall);
      const much = lifted > 0 ? between(0, 0.35, lifted) : 1 - between(0.75, 0.98, down);
      glass.group.position.addScaledVector(real.sub(middle), much);
    }
    glass.fill(0.88 * share((t - milk - 0.1) / (full - milk - 0.1)));
    // The milk runs from her into the glass.
    if (t <= milk || t >= full) return stream.stop();
    const from = at(TEAT).add(this.#home);
    const to = glass.group.position.y + glass.level;
    const [begins, ends] = [share((t - milk) / 0.1), share((full - t) / 0.1)];
    stream.run(from, from.y - (1 - ends) * (from.y - to), from.y - begins * (from.y - to), t);
  }
  #grip(side: Side, p: Vector3, g: Grip, much: number) {
    const h = this.#holds[side];
    h.at.copy(p);
    h.along.set(...g.along);
    h.palm.set(...g.palm);
    h.elbow.set(...g.elbow);
    h.from = g.from;
    this.#hands.hold(side, h, much);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(side, f, g.fingers[i] as Point as [number, number, number], much, g.apart?.[i]);
    });
    this.#hands.lay(side, g.thumb[0], g.thumb[1], much);
  }
  dispose() {
    if (this.#over) return;
    this.#over = true;
    if (this.#o.motion.over === this) this.#o.motion.over = this.#own;
    this.#who.over(null);
    this.#table.clear();
  }
}
