import * as T from "three";
import {
  Bench,
  type ByHand,
  between,
  board,
  type Does,
  ease,
  type Lies,
  lies,
  type Point,
  pops,
  turned,
} from "./bench";
import type { Craft } from "./craft";
import { face, orange, peel, pulp, rod, zest } from "./fruits";
import { Crowd, joined, type Paint, thing, toned } from "./inked";
import { blade } from "./metal";

// One orange is taken from the box, and squeezed by hand over a glass. Each press turns half of it on the cone, and the
// juice comes up by a quarter. Two presses for each half, and the glass goes into the bag.

const GLASS = [0.27, 0, 0.02] as const;
const BOARD = [-0.3, 0, 0.06] as const;
/** How wide the orange is on the table, and how high it lies on the board. */
const WIDE = 0.27;
const LOW = WIDE / 2 + 0.03;
const PRESSES = 4;
/** The side of the glass from its foot up: how wide, and how high. */
const SIDE = [
  [0, 0],
  [0.078, 0],
  [0.088, 0.016],
  [0.112, 0.33],
] as const;
const HIGH = 0.33;
/** As high as the juice comes, and where the cone stands. */
const FULL = 0.27;
const CONE = HIGH + 0.075;
const FLIES = 0.55;
const CUTS = 0.3;
const MOVES = 0.42;
const TURNS = 0.44;
const LIFTS = 0.5;
const GIVES = 1.5;
const JUICE = ["#ffa726", "#ffb640", "#f58a1f"] as const;

const around = (points: readonly (readonly [number, number])[], n = 32) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    n,
  );
/** A cone with ridges, as they squeeze an orange. */
const cone = () => {
  const g = around(
    [...Array(9)].map((_, i) => [0.001 + 0.072 * (1 - (i / 8) ** 1.7), i * 0.0125]),
    64,
  );
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const k = 1 + 0.13 * Math.cos(Math.atan2(z, x) * 9);
    at.setX(i, x * k);
    at.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
};
const CUT: readonly [Lies, Lies] = [
  lies([BOARD[0] - 0.004, LOW, BOARD[2]], turned(0, 0.5, -Math.PI / 2)),
  lies([BOARD[0] + 0.004, LOW, BOARD[2]], turned(0, 0.5, Math.PI / 2)),
];
const OPEN: readonly [Lies, Lies] = [
  lies([BOARD[0] + 0.11, LOW, BOARD[2] + 0.11], turned(0.72, 0.1)),
  lies([BOARD[0] - 0.13, LOW, BOARD[2] - 0.03], turned(0.72, 0.1)),
];
/** What is left of a half lies with its hollow side down. */
const EMPTY: Lies = lies([BOARD[0] + 0.13, 0.036, BOARD[2] + 0.12], turned(Math.PI - 0.05, 2.4));
const ON = (turn: number, y = 0): Lies => lies([GLASS[0], CONE + 0.045 + y, GLASS[2]], turned(Math.PI, turn));

export class Juicer implements ByHand {
  readonly #b: Bench;
  readonly #whole: Crowd;
  readonly #peel: Crowd;
  readonly #face: Crowd;
  readonly #knife: T.Group;
  readonly #press: T.Group;
  readonly #cup = new T.Group();
  readonly #fill: T.Group;
  readonly #top: T.Group;
  readonly #stream: T.Group;
  readonly #treat: T.Group;
  readonly #upto = { value: 0 };
  #level = 0;
  #did = 0;
  /** The fruit in the box that it is, and how wide it is there. */
  #from: Lies = lies([0, 0, 0]);
  #wide = WIDE;
  #got = false;

  constructor(craft: Craft, at: readonly [x: number, z: number], calm: boolean) {
    const b = new Bench(craft, at, calm);
    this.#b = b;
    const part = (shape: T.BufferGeometry, paint: Paint = {}) => thing(craft, shape, paint);
    b.group.add(part(board(0.25, [BOARD[0], 0.015, BOARD[2]]), { map: b.map, line: 0.0012 }));
    this.#whole = new Crowd(craft, orange(), 1, { shine: 1, line: 0.0012 });
    this.#peel = new Crowd(craft, peel("#ffffff"), 2, { map: zest(craft), shine: 0.5, line: 0.0012 });
    this.#face = new Crowd(craft, face(), 2, { map: pulp(craft), line: 0, matte: true });
    this.#knife = part(blade(0.3, 0.055), { map: b.map, shine: 0.4, line: 0.0011 });
    // It stands on the rim of the glass: a dish with a lip, and the cone in it.
    this.#press = part(
      joined([
        toned(
          around([
            [0.05, 0.012],
            [0.118, 0],
            [0.16, 0.03],
            [0.172, 0.062],
            [0.162, 0.066],
            [0.148, 0.038],
            [0.07, 0.026],
          ]),
          "#dfe9e2",
        ),
        toned(
          around([
            [0.172, 0.058],
            [0.179, 0.064],
            [0.168, 0.071],
          ]),
          "#3f9c93",
        ),
        toned(new T.TorusGeometry(0.045, 0.012, 9, 22).rotateY(0.5).translate(0.2, 0.035, -0.1), "#dfe9e2"),
        toned(cone().translate(0, 0.026, 0), "#f3f6ee"),
      ]),
      { shine: 0.9, both: true, line: 0.0011 },
    );
    const glass = part(
      joined([
        toned(around(SIDE), "#dcebf3"),
        toned(new T.TorusGeometry(0.112, 0.006, 8, 36).rotateX(Math.PI / 2).translate(0, HIGH, 0), "#f4fbff"),
      ]),
      { clear: 0.16, glass: true, both: true, line: 0 },
    );
    for (const m of glass.children) m.renderOrder = 4;
    this.#fill = part(toned(around(SIDE.map(([r, y]) => [r * 0.93, y + 0.006])), "#f0800f"), {
      line: 0,
      shine: 0.25,
      upto: this.#upto,
    });
    this.#top = part(rod(1, 1, 0.004, "#ffb02e", [0, 0, 0]), { line: 0, matte: true });
    this.#stream = part(rod(0.009, 0.012, 1, "#ffab2e", [0, -0.5, 0]), { line: 0, shine: 0.5 });
    const slice = [0, 1, 2, 3].map((i) =>
      toned(
        new T.BoxGeometry(0.108, 0.006, 0.022).rotateZ((i * Math.PI) / 4).translate(0.1, HIGH + 0.012, 0.01),
        "#ffe2a6",
      ),
    );
    this.#treat = part(
      joined([
        rod(0.01, 0.01, 0.44, "#e8483a", [-0.03, 0.27, 0], [0, 0, 0.2]),
        rod(0.066, 0.066, 0.016, "#f58a1f", [0.1, HIGH + 0.012, 0.01], [Math.PI / 2, 0, 0]),
        rod(0.057, 0.057, 0.02, "#ffae3d", [0.1, HIGH + 0.012, 0.01], [Math.PI / 2, 0, 0]),
        ...slice,
      ]),
      { shine: 0.4, line: 0.0009 },
    );
    this.#cup.add(this.#fill, this.#top, this.#stream, this.#treat, glass);
    b.group.add(this.#whole.group, this.#peel.group, this.#face.group, this.#knife, this.#press, this.#cup);
    this.stop();
  }
  get does(): Does | null {
    const { now } = this.#b;
    if (now === "take" || now === "flies" || now === "cuts") return "take";
    return now === "squeeze" || now === "turns" || now === "swaps" ? "squeeze" : null;
  }
  get waits() {
    return this.#b.now === "take" || this.#b.now === "squeeze";
  }
  get got() {
    return this.#got;
  }
  get under() {
    return this.#b.now === "squeeze" ? { at: this.#on(ON(0).at), wide: 0.3 } : null;
  }
  #on(at: T.Vector3) {
    return at.clone().add(this.#b.group.position);
  }
  /** The fruit isn't in the box any more. */
  get took() {
    return !["", "take"].includes(this.#b.now);
  }
  get over() {
    return this.#b.now === "gone";
  }
  shot(upright: boolean) {
    return this.#b.shot(upright);
  }
  stop() {
    this.#b.stop();
    this.#did = this.#level = 0;
    this.#got = false;
    this.#pose();
  }
  start(at: T.Vector3, wide: number) {
    this.stop();
    this.#from = { at: this.#b.in(at), turn: turned(0.9) };
    this.#wide = wide;
    this.#b.go("take");
  }
  press() {
    if (this.#b.now === "take") this.#b.go("flies");
    else if (this.#b.now === "squeeze") {
      this.#did++;
      this.#b.go("turns");
      const [x, , z] = GLASS;
      this.#b.spurt([x, CONE + 0.02, z + 0.1], 9, 0.9, 0.017, JUICE);
    }
  }
  step(dt: number, _cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null) {
    const b = this.#b;
    b.step(dt);
    if (!b.now) return;
    const ends = (long: number, next: string) => {
      if (!b.over(long)) return false;
      b.go(next);
      return true;
    };
    if (b.now === "flies" && ends(FLIES + 0.12, "cuts")) {
      b.flash([BOARD[0], LOW + 0.03, BOARD[2] + 0.1], 1.25);
      b.spurt([BOARD[0], LOW + 0.05, BOARD[2]], 8, 0.9, 0.014, JUICE);
    } else if (b.now === "cuts") ends(CUTS + MOVES + 0.1, "squeeze");
    else if (b.now === "turns")
      ends(TURNS, this.#did === PRESSES ? "lifts" : this.#did === 2 ? "swaps" : "squeeze");
    else if (b.now === "swaps") ends(MOVES, "squeeze");
    else if (b.now === "lifts") ends(LIFTS, "gives");
    else if (b.now === "gives") ends(GIVES, "gone");
    this.#got ||= b.now === "lifts";
    const to = (this.#did / PRESSES) * FULL;
    this.#level += (to - this.#level) * (b.calm ? 1 : 1 - Math.exp(-dt * 5));
    this.#pose(me);
  }
  #pose(me: readonly [x: number, z: number] | null = null) {
    const b = this.#b;
    const { now } = b;
    // The orange that flies over is as large as in the box, and becomes as large as the table needs it.
    const flies = now === "flies" ? ease(b.part(0, FLIES)) : 0;
    const whole = now === "flies";
    if (whole)
      this.#whole.set(
        0,
        between(
          this.#from,
          lies([BOARD[0], LOW, BOARD[2]], turned(0, 0.3)),
          flies,
          0.35,
          this.#wide + (WIDE - this.#wide) * flies,
        ),
      );
    this.#whole.done(whole ? 1 : 0);
    // The knife comes down at the end of that, and goes up again.
    const down =
      now === "flies" ? ease(b.part(FLIES - 0.1, 0.22)) : now === "cuts" ? 1 - ease(b.part(0.05, 0.28)) : 0;
    this.#knife.visible = down > 0;
    this.#knife.position.set(BOARD[0] + 0.02, 0.05 + (1 - down) * 0.55, BOARD[2] + 0.17);
    this.#knife.rotation.set(0, Math.PI / 2 + 0.5, (1 - down) * 0.5);
    this.#halves(now);
    const lifts = now === "lifts" ? ease(b.part(0, LIFTS * 0.8)) : now === "gives" || now === "gone" ? 1 : 0;
    const way = between(
      lies([GLASS[0], HIGH, GLASS[2]]),
      lies([BOARD[0] - 0.02, 0.03, BOARD[2] - 0.02], turned(0, 0.8)),
      lifts,
      0.16,
    );
    way.decompose(this.#press.position, this.#press.quaternion, this.#press.scale);
    this.#glass(now, me);
    const away = now === "gives" || now === "gone";
    b.shades([
      [BOARD[0], BOARD[2], 0.54, 0],
      ...(away ? [] : [[GLASS[0], GLASS[2], 0.24, 0] as const]),
      ...(now === "flies" ? [[BOARD[0], BOARD[2], 0.24, 0.03, 0.4 * (1 - b.part(0, FLIES))] as const] : []),
    ]);
  }
  #halves(now: string) {
    const b = this.#b;
    const cut = !["", "take", "flies"].includes(now);
    if (cut) {
      const squeezed = (n: number): Point => [
        WIDE * (1 + n * 0.03),
        WIDE * (1 - n * 0.16),
        WIDE * (1 + n * 0.03),
      ];
      const pressed = now === "turns" ? b.part(0, TURNS) : 1;
      const first = this.#did <= 2 && !(now === "swaps" && b.part(0, 0.2) >= 1);
      const turns = (this.#did - 1 + ease(pressed)) * 1.9;
      const on = ON(turns, now === "turns" ? -Math.sin(Math.PI * pressed) * 0.022 : 0);
      const opens = now === "cuts" ? pops(b.part(0, CUTS)) : 1;
      const goes = now === "cuts" ? ease(b.part(CUTS, MOVES)) : 1;
      const swaps = now === "swaps" ? ease(b.part(0, MOVES)) : 1;
      const less = Math.max(0, Math.min(2, this.#did) - (now === "turns" && first ? 1 - pressed : 0));
      const more = Math.max(0, this.#did - 2 - (now === "turns" && !first ? 1 - pressed : 0));
      const open = [0, 1].map((i) => {
        const m = between(CUT[i as 0 | 1], OPEN[i as 0 | 1], opens, 0);
        const l = lies([0, 0, 0]);
        m.decompose(l.at, l.turn, new T.Vector3());
        return l;
      }) as [Lies, Lies];
      const gone = now === "swaps" || this.#did > 2;
      const all = [
        gone
          ? between(on, EMPTY, now === "swaps" ? swaps : 1, 0.18, squeezed(less))
          : between(open[0], on, goes, 0.2, squeezed(less)),
      ].map((m) => m.clone());
      const last = this.#did > 2 || now === "swaps";
      const ends = ["lifts", "gives", "gone"].includes(now);
      all.push(
        ends
          ? between(
              on,
              lies([BOARD[0] - 0.02, 0.15, BOARD[2] - 0.02], turned(Math.PI, 2)),
              now === "lifts" ? ease(b.part(0, LIFTS * 0.8)) : 1,
              0.16,
              squeezed(more),
            )
          : between(open[1], on, last ? swaps : 0, 0.24, squeezed(more)),
      );
      all.forEach((m, i) => {
        this.#peel.set(i, m);
        this.#face.set(i, m);
      });
    }
    this.#peel.done(cut ? 2 : 0);
    this.#face.done(cut ? 2 : 0);
  }
  /** How full the glass is, and its way to whoever plays. */
  #glass(now: string, me: readonly [x: number, z: number] | null) {
    const b = this.#b;
    const high = 0.012 + this.#level;
    this.#upto.value = high;
    const r = (0.088 + ((high - 0.016) / (HIGH - 0.016)) * 0.024) * 0.92;
    this.#top.scale.set(r, 1, r);
    this.#top.position.y = high;
    this.#fill.visible = this.#top.visible = this.#level > 0.004;
    const runs = now === "turns" && !b.calm && b.t > 0.05;
    this.#stream.visible = runs;
    this.#stream.position.y = HIGH;
    this.#stream.scale.set(1, Math.max(0.01, HIGH - high), 1);
    const on = now === "gives" || now === "gone";
    const dressed = now === "lifts" ? pops(b.part(LIFTS * 0.45, LIFTS * 0.5)) : on ? 1 : 0;
    this.#treat.visible = dressed > 0;
    this.#treat.scale.setScalar(Math.max(0.001, dressed));
    const up = on ? 1 - (1 - b.part(0, 0.45)) ** 3 : 0;
    const over = on ? ease(b.part(0.8, 0.6)) : 0;
    const gone = now === "gone";
    this.#cup.visible = !gone;
    this.#cup.position.set(GLASS[0] - up * GLASS[0], up * 0.16, GLASS[2] + up * 0.35).lerp(b.bag(me), over);
    this.#cup.position.y += Math.sin(Math.PI * over) * 0.25;
    this.#cup.scale.setScalar((1 + up * 0.25) * (1 - over * 0.8));
    this.#cup.rotation.y = on ? b.t * 1.6 : 0;
    const { light } = b;
    light.visible = on && !gone && !b.calm;
    light.position.copy(this.#cup.position);
    light.position.y += 0.2 * (1 - over);
    light.position.z -= 0.3;
    light.scale.setScalar(Math.max(0.001, 1.15 * up * (1 - over * 0.6)));
    light.material.opacity = 0.75;
  }
}
