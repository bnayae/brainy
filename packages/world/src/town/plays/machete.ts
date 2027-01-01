import * as T from "three";
import { Bench, type ByHand, between, board, type Does, ease, type Lies, lies, pops, turned } from "./bench";
import type { Craft } from "./craft";
import { bitten, face, flesh, melon, peel, quarter, sides, stripes } from "./fruits";
import { Crowd, joined, type Paint, thing, toned } from "./inked";
import { blade } from "./metal";

// One melon is put aside on a board, and cut by hand: into two halves, and one half into two quarters. Each piece says what
// it is. Then one bites into a quarter, and goes on. All the other melons stay whole.

/** How wide it is on the board, and how high its middle is then. */
const WIDE = 0.44;
const MID = WIDE / 2 + 0.03;
const FLIES = 0.6;
/** The blade comes down, and what it cut falls open. */
const DOWN = 0.13;
const OPENS = 0.5;
const ASIDE = 0.45;
const BITES = 0.42;
const EATS = 1.5;
/** How high what is written is. */
const NAME = 0.3;
const RED = ["#ee4046", "#ff6a5c", "#f2545b"] as const;
const SEEDS = ["#2a1013", "#ee4046", "#2a1013"] as const;
/** The way the blade goes the first time. */
const YAW = 0.55;
const CUT: readonly [Lies, Lies] = [
  lies([-0.004, MID, 0], turned(0, YAW, -Math.PI / 2)),
  lies([0.004, MID, 0], turned(0, YAW, Math.PI / 2)),
];
const HALVES: readonly [Lies, Lies] = [
  lies([-0.25, MID, 0.02], turned(0.6, 0.12, -0.12)),
  lies([0.25, MID, 0.02], turned(0.6, -0.12, 0.12)),
];
/** One half goes to the back, and the other to the middle, to be cut once more. */
const BACK = lies([0, MID, -0.25], turned(0.7));
const NEXT = lies([0, MID, 0.12], turned(0.3));
const PARTS: readonly [Lies, Lies] = [
  lies([0, MID, 0.12], turned(0.3 - Math.PI / 4)),
  lies([0, MID, 0.12], turned(0.3 + Math.PI / 4)),
];
const QUARTERS: readonly [Lies, Lies] = [
  lies([-0.245, MID, 0.12], turned(0.12, 0.2)),
  lies([0.245, MID, 0.12], turned(0.12, -0.2)),
];
/** Over the board and not over the half behind, so that the bite is seen against the wood. */
const MOUTH = lies([-0.13, MID + 0.3, 0.74], turned(-0.32, 0.12));
const REST = lies([0.02, 0.045, -0.33], turned(-Math.PI / 2, 0.05));

export class Machete implements ByHand {
  readonly #b: Bench;
  readonly #whole: Crowd;
  readonly #peel: Crowd;
  readonly #face: Crowd;
  readonly #quarter: Crowd;
  readonly #sides: Crowd;
  /** The quarter that one bites into, and what one sees in the bite. */
  readonly #mine = new T.Group();
  readonly #bites = { value: bitten.map(() => new T.Vector4(0, 9, 0, 0)) };
  readonly #knife: T.Group;
  readonly #names: readonly T.Mesh[];
  #from: Lies = lies([0, 0, 0]);
  #wide = WIDE;
  #got = false;

  constructor(craft: Craft, at: readonly [x: number, z: number], calm: boolean) {
    const b = new Bench(craft, at, calm);
    this.#b = b;
    const part = (shape: T.BufferGeometry, paint: Paint = {}) => thing(craft, shape, paint);
    b.group.add(part(board(0.5, [0, 0.015, 0]).scale(1, 1, 0.72), { map: b.map, line: 0.0012 }));
    const [skin, red] = [stripes(craft), flesh(craft)];
    const rind = { shine: 0.7, map: skin, line: 0.0013 };
    const wet = { matte: true, map: red, line: 0 };
    this.#whole = new Crowd(craft, melon(), 1, rind);
    this.#peel = new Crowd(craft, peel("#ffffff"), 2, rind);
    this.#face = new Crowd(craft, face(), 2, wet);
    this.#quarter = new Crowd(craft, quarter(), 2, rind);
    this.#sides = new Crowd(craft, sides(), 2, wet);
    const bites = this.#bites;
    this.#mine.add(part(quarter(), { ...rind, bites }), part(sides(), { ...wet, bites }));
    const inner = part(
      joined(
        bitten.map(([x, y, z, r]) => toned(new T.SphereGeometry(r, 18, 14).translate(x, y, z), "#ff918c")),
      ),
      { within: true, line: 0, matte: true },
    );
    this.#inner = inner;
    this.#mine.add(inner);
    this.#knife = part(blade(0.62, 0.13), { map: b.map, shine: 0.35, line: 0.0012 });
    this.#names = ["1/2", "1/2", "1/4", "1/4"].map((t) => {
      const m = craft.words(t, 0.001);
      m.renderOrder = 10;
      b.group.add(m);
      return m;
    });
    b.group.add(
      ...[this.#whole, this.#peel, this.#face, this.#quarter, this.#sides].map((c) => c.group),
      this.#mine,
      this.#knife,
    );
    this.stop();
  }
  readonly #inner: T.Group;
  get does(): Does | null {
    const { now } = this.#b;
    if (now === "take" || now === "flies") return "take";
    if (now === "cut" || now === "cuts") return "cut";
    if (now === "aside" || now === "again" || now === "parts") return "again";
    return now === "bite" || now === "bites" ? "bite" : null;
  }
  get waits() {
    return ["take", "cut", "again", "bite"].includes(this.#b.now);
  }
  get got() {
    return this.#got;
  }
  get under() {
    const at = { cut: CUT[0].at, again: NEXT.at, bite: QUARTERS[0].at }[this.#b.now];
    return at ? { at: at.clone().add(this.#b.group.position), wide: WIDE } : null;
  }
  /** The fruit isn't in the box any more. */
  get took() {
    return !["", "take"].includes(this.#b.now);
  }
  get over() {
    return this.#b.now === "gone";
  }
  shot(upright: boolean) {
    // The names of the halves stand over them.
    return this.#b.shot(upright, 0.22);
  }
  stop() {
    this.#b.stop();
    this.#got = false;
    for (const v of this.#bites.value) v.set(0, 9, 0, 0);
    this.#pose();
  }
  start(at: T.Vector3, wide: number) {
    this.stop();
    this.#from = { at: this.#b.in(at), turn: turned(0.9) };
    this.#wide = wide;
    this.#b.go("take");
  }
  press() {
    const next = { take: "flies", cut: "cuts", again: "parts", bite: "bites" }[this.#b.now];
    if (next) this.#b.go(next);
  }
  #hit = false;
  step(dt: number, _cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null) {
    const b = this.#b;
    b.step(dt);
    if (!b.now) return;
    const { now } = b;
    const ends = (long: number, next: string) => b.over(long) && b.go(next);
    const cuts = now === "cuts" || now === "parts";
    if (!cuts && now !== "bites") this.#hit = false;
    // It is open as soon as the blade is through.
    if (cuts && !this.#hit && b.t >= DOWN) {
      this.#hit = true;
      const first = now === "cuts";
      const { at } = first ? CUT[0] : NEXT;
      b.flash([at.x, at.y + 0.05, at.z + 0.25], first ? 0.95 : -0.1);
      b.spurt([at.x, at.y + 0.1, at.z], 16, 1.3, 0.02, RED);
    }
    if (now === "flies") ends(FLIES + 0.15, "cut");
    else if (now === "cuts") ends(DOWN + OPENS + 0.35, "aside");
    else if (now === "aside") ends(ASIDE, "again");
    else if (now === "parts") ends(DOWN + OPENS, "bite");
    else if (now === "bites") {
      if (!this.#hit && b.over(BITES)) {
        this.#hit = true;
        this.#got = true;
        bitten.forEach(([x, y, z, r], i) => void this.#bites.value[i]?.set(x, y, z, r));
        b.spurt([0, MOUTH.at.y + 0.04, MOUTH.at.z + 0.05], 20, 1.25, 0.019, SEEDS);
      }
      ends(EATS, "gone");
    }
    this.#pose(me);
  }
  #pose(me: readonly [x: number, z: number] | null = null) {
    const b = this.#b;
    const { now } = b;
    const open = now === "cuts" && b.t >= DOWN;
    const halves = open || ["aside", "again"].includes(now);
    const parted = (now === "parts" && b.t >= DOWN) || ["bite", "bites", "gone"].includes(now);
    const whole = now === "flies" || now === "cut" || (now === "cuts" && !open);
    if (whole) {
      const k = now === "flies" ? ease(b.part(0, FLIES)) : 1;
      const size = this.#wide + (WIDE - this.#wide) * k;
      // It gives in a little when it lands.
      const land = now === "flies" ? Math.sin(Math.PI * b.part(FLIES, 0.15)) * 0.07 : 0;
      this.#whole.set(
        0,
        between(this.#from, lies([0, MID, 0], turned(0.1, YAW)), k, 0.4, [size, size * (1 - land), size]),
      );
    }
    this.#whole.done(whole ? 1 : 0);
    let n = 0;
    const half = (m: T.Matrix4) => {
      this.#peel.set(n, m);
      this.#face.set(n++, m);
    };
    const scale = WIDE;
    if (halves) {
      const k = open ? pops(b.part(DOWN, OPENS * 0.8)) : 1;
      const goes = now === "aside" ? ease(b.part(0, ASIDE)) : now === "again" ? 1 : 0;
      for (const i of [0, 1] as const)
        half(
          goes
            ? between(HALVES[i], i ? NEXT : BACK, goes, 0.12, scale)
            : between(CUT[i], HALVES[i], k, 0.03, scale),
        );
    } else if (now === "parts" && !parted) for (const l of [BACK, NEXT]) half(between(l, l, 0, 0, scale));
    else if (parted) half(between(BACK, BACK, 0, 0, scale));
    this.#peel.done(n);
    this.#face.done(n);
    const eats = now === "bites" || now === "gone";
    n = 0;
    if (parted)
      for (const i of [0, 1] as const) {
        if (eats && !i) continue;
        const k = now === "parts" ? pops(b.part(DOWN, OPENS * 0.8)) : 1;
        const m = between(PARTS[i], QUARTERS[i], k, 0.05, scale);
        this.#quarter.set(n, m);
        this.#sides.set(n++, m);
      }
    this.#quarter.done(n);
    this.#sides.done(n);
    this.#eaten(now, me);
    this.#blade(now);
    this.#write(now, parted);
    const under = (l: Lies) => [l.at.x, l.at.z, WIDE * 0.9, 0.03] as const;
    b.shades([
      [0, 0, 1.05, 0],
      ...(now === "flies" ? [[0, 0, WIDE * 0.9, 0.03, 0.4 * (1 - b.part(0, FLIES))] as const] : []),
      ...(whole && now !== "flies" ? [under(CUT[0])] : []),
      ...(halves
        ? [under(now === "again" ? BACK : HALVES[0]), under(now === "again" ? NEXT : HALVES[1])]
        : []),
      ...(parted ? [under(BACK), ...(eats ? [] : [under(QUARTERS[0])]), under(QUARTERS[1])] : []),
    ]);
  }
  /** It comes near, there is a bite in it, and the rest goes along. */
  #eaten(now: string, me: readonly [x: number, z: number] | null) {
    const b = this.#b;
    this.#mine.visible = now === "bites";
    if (now !== "bites") return;
    const near = ease(b.part(0, BITES * 0.85));
    const away = ease(b.part(1, 0.5));
    const shakes = Math.sin(Math.PI * b.part(BITES - 0.03, 0.2));
    between(QUARTERS[0], MOUTH, near, 0.05, WIDE * (1 + near * 0.12)).decompose(
      this.#mine.position,
      this.#mine.quaternion,
      this.#mine.scale,
    );
    this.#inner.visible = this.#hit;
    this.#mine.position.y -= shakes * 0.035;
    this.#mine.position.lerp(b.bag(me), away);
    this.#mine.scale.multiplyScalar(1 - away * 0.85);
  }
  #blade(now: string) {
    const b = this.#b;
    const first = now === "cut" || now === "cuts" || now === "flies";
    const sways = b.calm ? 0 : Math.sin(b.t * 2.2) * 0.02;
    /** Over the whole one, and at the side of the half that is cut next. */
    const over = (is: boolean) =>
      is
        ? lies([0.17, MID + 0.36 + sways, 0.3], turned(0, YAW - Math.PI / 2, -0.3))
        : lies([0.5, NEXT.at.y + 0.42 + sways, NEXT.at.z + 0.02], turned(0, 0.12, -0.5));
    const low: Lies = first
      ? lies([0.12, 0.09, 0.2], turned(0, YAW - Math.PI / 2, 0.02))
      : lies([0.3, 0.09, NEXT.at.z], turned(0, 0.12, 0.02));
    let m: T.Matrix4;
    if (now === "flies") m = between(REST, over(true), ease(b.part(FLIES * 0.6, 0.3)), 0.1);
    else if (now === "cuts" || now === "parts")
      // Down through it, and then out of the way, so that one sees what came of it.
      m =
        b.t < DOWN + 0.1
          ? between(over(first), low, ease(b.part(0, DOWN)))
          : between(low, over(false), ease(b.part(DOWN + 0.1, 0.35)), 0.1);
    else if (now === "cut" || now === "aside" || now === "again") m = between(over(first), low, 0);
    else if (now === "bite") m = between(over(false), REST, ease(b.part(0, 0.4)), 0.1);
    else m = between(REST, REST, 0);
    m.decompose(this.#knife.position, this.#knife.quaternion, this.#knife.scale);
  }
  /** What each piece is, over it. */
  #write(now: string, parted: boolean) {
    const b = this.#b;
    const k = b.part(DOWN + 0.12, 0.3);
    const first = now === "cuts" ? (b.t > DOWN ? pops(k) : 0) : now === "aside" || now === "again" ? 1 : 0;
    const goes = now === "aside" ? ease(b.part(0, ASIDE)) : now === "again" ? 1 : 0;
    const then = parted ? (now === "parts" ? pops(k) : 1) : 0;
    const keeps = parted || now === "parts" ? 1 : first;
    const to = goes || +parted || +(now === "parts");
    /** Over a piece as one sees it, or under it. */
    const put = (i: number, { at: [x, y, z] }: { at: readonly number[] }, over: number, much: number) => {
      const m = this.#names[i];
      if (!m) return;
      m.visible = much > 0.01;
      m.position.set(x as number, (y as number) + over * 0.72, (z as number) - over * 0.69);
      m.scale.setScalar(NAME * Math.max(0.001, much));
    };
    const way = (a: Lies, b: Lies) => ({ at: a.at.clone().lerp(b.at, to).toArray() });
    put(0, way(HALVES[0], BACK), 0.38, keeps);
    put(1, way(HALVES[1], NEXT), 0.38 - 0.75 * to, now === "parts" ? 1 - then : first);
    put(
      2,
      { at: QUARTERS[0].at.toArray() },
      -0.33,
      now === "bites" ? 1 - b.part(0, 0.25) : now === "gone" ? 0 : then,
    );
    put(3, { at: QUARTERS[1].at.toArray() }, -0.33, then);
  }
}
