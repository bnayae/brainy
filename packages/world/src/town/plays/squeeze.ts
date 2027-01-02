import * as T from "three";
import { around } from "./bowl";
import { BARREL, type Corner, ON, SPOT, TO } from "./corner";
import type { Craft } from "./craft";
import { arc, Feat, LIFT, mix, put, REACH, type Troupe } from "./feat";
import { rod } from "./fruits";
import { thing, toned } from "./inked";
import { half, juice, straw, whole } from "./solid";
import { type Point, pops, turned } from "./steps";

// Whoever plays opens an orange with both hands, and squeezes half of it over a glass: with each press more juice comes.
// Then the monkey gets the glass, and drinks it through a straw until it is empty.

const WIDE = 0.2;
const TURNS = 0.45;
const OPENS = 0.6;
const MOVES = 0.5;
const PRESSES = 3;
const SQUEEZES = 0.5;
const DRESSES = 0.5;
const SERVES = 0.85;
const DRINKS = 2.3;
const HIGH = 0.27;
const FULL = 0.215;
/** The side of the glass from its foot up: how wide, and how high. */
const SIDE = [
  [0, 0],
  [0.064, 0],
  [0.072, 0.014],
  [0.092, HIGH],
] as const;
/** Where the glass stands on the board, and where the other half lies. */
const GLASS = new T.Vector3(BARREL[0] - 0.1, ON, BARREL[1] + 0.05);
const LEFT = new T.Vector3(BARREL[0] + 0.24, ON + 0.1, BARREL[1] + 0.08);
/** Before the chest, as whoever plays sees it. */
const CHEST: Point = [-0.02, 1.2, 0.33];
const OVER = new T.Vector3(GLASS.x, ON + HIGH + 0.1, GLASS.z);
const JUICE = ["#ffa726", "#ffb640", "#f58a1f"] as const;
/** The tip of the straw, from the foot of the glass, and how far the glass leans to whoever drinks from it. */
const TIP = [-0.0496, 0.4286, 0] as const;
const LEANS = 0.24;
/** Its face is a painting: the straw is so far before it, so that one sees it end at the lips. */
const BEFORE = 0.17;

export class Squeeze extends Feat {
  readonly feat = "juice";
  readonly spot = SPOT;
  readonly near = new T.Vector3(SPOT[0] + 0.1, 0.85, 3.1);
  protected readonly next = { take: "grabs", press: "squeezes", serve: "serves" };
  readonly #corner: Corner;
  readonly #whole: T.Group;
  readonly #halves: readonly T.Group[];
  readonly #cup = new T.Group();
  readonly #fill: T.Group;
  readonly #top = new T.Group();
  readonly #straw = new T.Group();
  readonly #stream: T.Group;
  readonly #upto = { value: 0 };
  #did = 0;
  #level = 0;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, corner: Corner) {
    super(craft, calm, troupe);
    this.#corner = corner;
    const { b } = this;
    this.#whole = whole(craft, "orange");
    this.#halves = [0, 1].map(() => half(craft, "orange"));
    const glass = thing(craft, toned(around(SIDE), "#dcebf3"), {
      clear: 0.16,
      glass: true,
      both: true,
      line: 0,
    });
    for (const m of glass.children) m.renderOrder = 4;
    const edge = thing(
      craft,
      toned(new T.TorusGeometry(0.0925, 0.0055, 8, 40).rotateX(Math.PI / 2).translate(0, HIGH, 0), "#c3cfdd"),
      { shine: 0.5, line: 0.001 },
    );
    const inside = around(SIDE.map(([r, y]) => [r * 0.965, y + 0.004]));
    this.#fill = juice(craft, inside, 0.18, HIGH, this.#upto);
    this.#top.add(
      thing(craft, rod(1, 1, 0.004, "#f6a72c", [0, 0, 0]), { line: 0, matte: true }),
      // A little foam around it.
      thing(
        craft,
        toned(new T.TorusGeometry(0.965, 0.05, 6, 40).rotateX(Math.PI / 2).scale(1, 0.1, 1), "#f7e2b0"),
        { line: 0, matte: true },
      ),
    );
    const sip = straw(craft, 0.0105, 0.42);
    sip.rotation.z = 0.18;
    sip.position.set(-0.012, 0.222, 0);
    this.#straw.add(sip);
    this.#stream = thing(craft, rod(0.009, 0.013, 1, "#ffab2e", [0, -0.5, 0]), { line: 0, shine: 0.5 });
    this.#cup.add(this.#fill, this.#top, this.#straw, edge, glass);
    b.group.add(this.#whole, ...this.#halves, this.#cup, this.#stream);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (["take", "grabs", "turns", "opens", "moves"].includes(now)) return "take" as const;
    if (now === "press" || now === "squeezes") return "press" as const;
    return ["dress", "serve", "serves"].includes(now) ? ("serve" as const) : null;
  }
  shot(upright: boolean) {
    return this.#corner.shot(upright, ["moves", "press", "squeezes"].includes(this.b.now) ? 0.7 : 0);
  }
  override stop() {
    this.#did = this.#level = 0;
    super.stop();
  }
  protected override began(step: string) {
    if (step === "squeezes") this.#did++;
  }
  protected goes() {
    const { b } = this;
    const ends = (long: number, next: string) => b.over(long) && b.go(next);
    if (b.now === "grabs") ends(REACH + LIFT, "turns");
    else if (b.now === "turns") {
      if (ends(TURNS, "opens")) {
        const { x, y, z } = this.mine(CHEST);
        b.spurt([x, y + 0.05, z], 8, 0.8, 0.013, JUICE);
      }
    } else if (b.now === "opens") ends(OPENS, "moves");
    else if (b.now === "moves") ends(MOVES, "press");
    else if (b.now === "squeezes") {
      if (b.t < 0.05) b.spurt([OVER.x, OVER.y - 0.05, OVER.z + 0.05], 3, 0.6, 0.012, JUICE);
      ends(SQUEEZES, this.#did >= PRESSES ? "dress" : "press");
    } else if (b.now === "dress") ends(DRESSES, "serve");
    else if (b.now === "serves") {
      this.got ||= b.over(SERVES);
      ends(SERVES + DRINKS + 0.6, "gone");
    }
  }
  protected pose(dt: number) {
    const { b, load } = this;
    const { now } = b;
    const { Left, Right } = load.hands;
    if (this.took && now !== "grabs" && now !== "gone") this.faces = TO;
    const whole = now === "grabs" || now === "turns";
    this.#whole.visible = whole;
    // It isn't there when something else happens here.
    this.#cup.visible = now !== "";
    const open = this.took && !whole && now !== "gone";
    for (const h of this.#halves) h.visible = open;
    Right.rod = Left.rod = null;
    load.glad = 0;
    if (now === "take") this.looks(this.from);
    if (now === "grabs") {
      this.takes(this.#whole, WIDE, CHEST, { palm: [1, 0.1, 0], along: [0.35, 0.15, 0.9] });
      this.looks(this.#whole.position);
    } else if (now === "turns") {
      const at = this.mine(CHEST);
      this.#whole.position.copy(at);
      this.#whole.scale.setScalar(WIDE);
      this.has("Right", at, 1, WIDE, [1, 0.1, 0], [0.35, 0.15, 0.9]);
      this.has("Left", at, this.part(0.05, TURNS - 0.1), WIDE, [-1, 0.1, 0], [-0.35, 0.15, 0.9]);
      this.looks(at);
    } else if (open) this.#opens(now);
    if (now === "gone") Right.much = Left.much = 0;
    this.#glass(now, dt);
    this.#drinks(now);
    const over = ["moves", "press", "squeezes", "dress", "serve"].includes(now) || whole || now === "opens";
    b.shades([
      ...(over ? [[GLASS.x, GLASS.z, 0.2, ON] as const] : []),
      ...(open && now !== "opens" ? [[LEFT.x, LEFT.z, WIDE * 0.9, ON] as const] : []),
    ]);
  }
  /** Both halves: one is squeezed, and the other one waits on the board. */
  #opens(now: string) {
    const { b, load } = this;
    const [mine, other] = this.#halves as [T.Group, T.Group];
    const yaw = this.yaw;
    const twist = now === "opens" ? pops(b.part(0.05, OPENS * 0.6)) : 1;
    const goes = now === "opens" ? 0 : now === "moves" ? this.part(0, MOVES) : 1;
    // They were one: their cut sides look at each other, and then up.
    const cut = (e: number) =>
      turned(0.25, yaw + Math.PI, 0).multiply(turned(0, 0, e * (Math.PI / 2 - 1.15 * twist)));
    const apart = (e: number) =>
      this.mine([CHEST[0] + e * 0.17 * twist, CHEST[1] + 0.02 * twist, CHEST[2] + 0.02]);
    const squeezed = now === "squeezes" && !b.calm ? Math.sin(Math.PI * b.part(0, SQUEEZES)) : 0;
    const less = Math.max(0, this.#did - (now === "squeezes" ? 1 - b.part(0, SQUEEZES) : 0)) / PRESSES;
    const down = turned(Math.PI, yaw);
    const ends = now === "dress" ? this.part(0, 0.45) : now === "serve" || now === "serves" ? 1 : 0;
    const at = arc(apart(-1), OVER, goes, 0.06).lerp(
      new T.Vector3(LEFT.x + 0.1, ON + 0.045, LEFT.z - 0.24),
      ends,
    );
    put(mine, { at, turn: cut(-1).slerp(down, goes) }, WIDE);
    mine.scale.set(
      WIDE * (1 + 0.06 * less),
      WIDE * (1 - 0.3 * less - 0.28 * squeezed),
      WIDE * (1 - 0.34 * squeezed),
    );
    put(other, { at: arc(apart(1), LEFT, goes, 0.1), turn: cut(1).slerp(turned(0.62, 0.15), goes) }, WIDE);
    if (now === "opens") {
      this.has("Right", mine.position, 1, WIDE, mix([1, 0.1, 0], [0.45, 0.9, 0.1], twist), [0.35, 0.1, 0.9]);
      this.has(
        "Left",
        other.position,
        1,
        WIDE,
        mix([-1, 0.1, 0], [-0.45, 0.9, 0.1], twist),
        [-0.35, 0.1, 0.9],
      );
      this.looks(mine.position);
      return;
    }
    const lets = now === "dress" ? 1 - this.part(0.35, 0.15) : ends ? 0 : 1;
    // The hand lies on it as it is now, flatter with each press, and the fingers close on its side.
    const palm = mix([0.45, 0.9, 0.1], [0.5, -0.85, 0.05], goes);
    const long = Math.hypot(...palm);
    const { x: rx, y: ry } = mine.scale;
    const wide = 1 / Math.hypot(Math.hypot(palm[0], palm[2]) / long / rx, palm[1] / long / ry);
    this.has("Right", mine.position, lets, wide, palm, mix([0.35, 0.1, 0.9], [0.1, -0.15, 1], goes));
    load.lean = (now === "moves" ? goes : 1 - ends) * (0.14 + 0.1 * squeezed);
    // The left hand puts the other half down, and then it holds the glass.
    const { Left } = load.hands;
    if (now === "moves") {
      if (goes < 0.72)
        this.has(
          "Left",
          other.position,
          1 - this.part(MOVES * 0.5, MOVES * 0.2),
          WIDE,
          [-0.45, 0.9, 0.1],
          [-0.35, 0.1, 0.9],
        );
      else this.#holds(this.part(MOVES * 0.72, MOVES * 0.28));
    } else if (now !== "serves") this.#holds(1);
    if (now !== "serves") this.looks(now === "serve" ? this.#corner.out(0, 0.68, 0.1) : OVER);
    if (now === "serves") {
      const k = this.part(0, SERVES);
      this.#holds(1 - this.part(SERVES, 0.25));
      load.lean = 0.42 * Math.sin(Math.PI * 0.5 * k) * (1 - this.part(SERVES + 0.1, 0.4));
      load.twist = 12 * k * (1 - this.part(SERVES + 0.1, 0.4));
      load.glad = this.part(SERVES + 0.3, 0.5);
      this.looks(this.#corner.out(0, 0.62, 0.2));
    }
    Left.rod = null;
  }
  /** The left hand around the glass. */
  #holds(much: number) {
    const at = this.#cup.position.clone();
    at.y += HIGH * 0.5;
    this.has("Left", at, much, 0.165, [-1, 0, -0.15], [-0.1, 0.05, 1]);
  }
  #glass(now: string, dt: number) {
    const { b } = this;
    const c = this.#corner;
    const k = now === "serves" ? this.part(0, SERVES) : now === "gone" ? 1 : 0;
    const drinks = now === "serves" ? this.part(SERVES + 0.35, DRINKS - 0.5) : now === "gone" ? 1 : 0;
    // It leans on its lap, and the straw ends in its mouth, also while it nods.
    const turn = new T.Quaternion()
      .setFromAxisAngle(new T.Vector3(0, 1, 0), c.turn)
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -LEANS));
    const lap = c.lips(BEFORE).sub(new T.Vector3(...TIP).applyQuaternion(turn));
    this.#cup.position.copy(arc(GLASS, lap, k, 0.16));
    this.#cup.quaternion.identity().slerp(turn, k);
    const to = (this.#did / PRESSES) * FULL;
    this.#level += (to - this.#level) * (b.calm || !dt ? 1 : 1 - Math.exp(-dt * 5));
    const high = 0.012 + this.#level * (1 - drinks);
    this.#upto.value = high;
    const r = (0.072 + ((high - 0.014) / (HIGH - 0.014)) * 0.02) * 0.95;
    this.#top.scale.set(r, 1, r);
    this.#top.position.y = high;
    this.#fill.visible = this.#top.visible = high > 0.018;
    const straw =
      now === "dress" ? pops(b.part(0.12, 0.35)) : ["serve", "serves", "gone"].includes(now) ? 1 : 0;
    this.#straw.visible = straw > 0;
    this.#straw.scale.setScalar(Math.max(0.001, straw));
    const runs = now === "squeezes" && !b.calm && b.t > 0.06 && b.t < SQUEEZES - 0.04;
    this.#stream.visible = runs;
    const from = OVER.y - 0.02;
    this.#stream.position.set(GLASS.x, from, GLASS.z);
    this.#stream.scale.set(1, Math.max(0.01, from - ON - high), 1);
  }
  #drinks(now: string) {
    const { b } = this;
    const c = this.#corner;
    const m = c.monkey;
    m.do("sits");
    const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
    if (now === "press" || now === "squeezes" || now === "dress" || now === "serve") {
      // It can hardly wait, and claps.
      const wants = now === "serve";
      const claps = b.calm || wants ? 0 : Math.max(0, Math.sin(b.t * 11)) * 0.07;
      m.plays = {
        left: wants ? v(-0.15, 0.42, 0.46) : v(-0.07 - claps, 0.42, 0.4),
        right: wants ? v(0.15, 0.42, 0.46) : v(0.07 + claps, 0.42, 0.4),
        nod: 0.2,
        side: -0.3,
        tilt: wants ? 0.14 : 0,
        face: wants ? "open" : "happy",
        ...(!wants && {
          palms: { left: [1, 0.1, 0.1], right: [-1, 0.1, 0.1] },
          grips: { left: 0.15, right: 0.15 },
        }),
      };
    } else if (now === "serves" || now === "gone") {
      const its = c.in(this.#cup.position);
      if (now === "serves") m.sees = this.#cup.position.clone();
      const near = now === "gone" ? 1 : this.part(SERVES * 0.45, SERVES * 0.5);
      const sips = b.calm ? 0 : 0.012 * Math.sin(b.t * 9) * near;
      m.plays = {
        left: v(-0.17, 0.42, 0.46).lerp(v(its.x - 0.1, its.y + 0.15, its.z), near),
        right: v(0.17, 0.42, 0.46).lerp(v(its.x + 0.1, its.y + 0.15, its.z), near),
        nod: 0.16 + sips,
        side: 0,
        tilt: 0,
        face: "happy",
        // Around the cup, one from each side.
        palms: { left: [1, 0.12, -0.25], right: [-1, 0.12, -0.25] },
        grips: { left: 0.6, right: 0.6 },
      };
    } else m.plays = null;
  }
}
