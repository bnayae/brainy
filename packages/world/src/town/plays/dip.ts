import * as T from "three";
import { bowl } from "./bowl";
import type { Craft } from "./craft";
import { AWAY_WITH_IT, Feat, type Fruit, LIFT, mix, REACH, type Troupe } from "./feat";
import { coat, green } from "./fruits";
import { thing } from "./inked";
import { type Point, pops } from "./steps";
import { BOX } from "./toss";

// Whoever plays takes a strawberry, dips it into a small bowl of chocolate, and eats it.

const COMES = 0.45;
const DIPS = 1.35;
const EATS = 2.3;
/** Where the bowl is held, and the strawberry over it, in it, shown, and where one bites into it. */
const BOWL: Point = [0.1, 1.03, 0.37];
const OVER: Point = [0.03, 1.21, 0.39];
const IN: Point = [0.1, 1.095, 0.37];
const SHOWN: Point = [-0.17, 1.25, 0.42];
const MOUTH: Point = [-0.02, 1.37, 0.235];
const BROWN = ["#4a2413", "#6b3820", "#5a2d18"] as const;
/** The fingers hold it by its sides, near its leaves. */
const HOLD: { palm: Point; along: Point } = { palm: [1, 0.15, 0.1], along: [0.35, -0.35, 0.85] };

export class Dip extends Feat {
  readonly feat = "dip";
  readonly spot = [-0.42, 3.9] as const;
  readonly near = new T.Vector3(-0.5, 0.75, 3.3);
  protected readonly next = { take: "grabs", dip: "dips" };
  readonly #wide: number;
  readonly #up: number;
  readonly #one = new T.Group();
  readonly #skin: T.Group;
  readonly #coat: T.Group;
  readonly #left: T.Group;
  readonly #bowl: T.Group;
  #bit = false;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, fruit: Fruit) {
    super(craft, calm, troupe);
    this.#wide = fruit.wide;
    this.#up = fruit.up ?? 0;
    this.#skin = thing(craft, fruit.shape(24), fruit.skin(craft));
    this.#coat = thing(craft, coat(), { shine: 0.9, line: 0.0012 });
    this.#left = thing(craft, green(), { line: 0.001 });
    this.#one.add(this.#skin, this.#coat, this.#left);
    this.#bowl = thing(craft, bowl(), { shine: 0.6, both: true, line: 0.0011 });
    this.b.group.add(this.#one, this.#bowl);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (["take", "grabs"].includes(now)) return "take" as const;
    return ["comes", "dip", "dips"].includes(now) ? ("dip" as const) : null;
  }
  shot(upright: boolean): [Point, Point, number] {
    if (["take", "grabs"].includes(this.b.now)) return BOX(upright, this.#up);
    return upright ? [[0.15, 1.75, 7.1], [-0.38, 1.68, 3.9], 42] : [[0.7, 1.6, 7.2], [-0.35, 1.62, 3.9], 34];
  }
  protected goes() {
    const { b } = this;
    const ends = (long: number, next: string) => b.over(long) && b.go(next);
    if (b.now === "grabs") ends(REACH + LIFT, "comes");
    else if (b.now === "comes") ends(COMES, "dip");
    else if (b.now === "dips") {
      this.#bit = false;
      ends(DIPS, "eats");
    } else if (b.now === "eats") {
      if (!this.#bit && b.over(0.72)) {
        this.#bit = true;
        const { x, y, z } = this.mine(MOUTH);
        b.spurt([x, y, z], 6, 0.6, 0.009, ["#ea4a42", ...BROWN]);
      }
      this.got = true;
      ends(EATS, "gone");
    }
  }
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    const one = this.#one;
    one.visible = this.took && now !== "gone";
    this.#bowl.visible = one.visible && now !== "grabs";
    const eaten = now === "eats" && this.part(0.7, 0.01) > 0;
    this.#skin.visible = !eaten;
    this.#left.visible = eaten;
    this.#coat.visible = !eaten && (now === "eats" || (now === "dips" && b.t > DIPS * 0.42));
    if (now === "take") this.looks(this.from);
    if (!one.visible) return;
    this.faces = 0.12;
    if (now === "grabs") {
      // First one reaches for it, and then turns to the street with it.
      this.faces = b.t < REACH ? Math.PI : 0.9;
      this.takes(one, this.#wide, OVER, HOLD);
      this.looks(one.position);
      return;
    }
    this.rests();
    one.scale.setScalar(this.#wide);
    const comes = now === "comes" ? this.part(0, COMES) : 1;
    const goes = now === "eats" ? this.part(1.5, 0.5) : 0;
    const held = mix(mix(AWAY_WITH_IT, BOWL, comes), AWAY_WITH_IT, goes);
    const at = this.mine(held);
    this.#bowl.position.copy(at);
    this.#bowl.visible = comes > 0.15 && goes < 0.9;
    this.has("Left", at, comes * (1 - goes), 0.15, [0, 1, 0.1], [-0.55, 0.05, 0.8]);
    let to: Point = OVER;
    if (now === "dip") to = [OVER[0], OVER[1] + (b.calm ? 0 : 0.012 * Math.sin(b.t * 2.6)), OVER[2]];
    if (now === "dips") {
      const down = this.part(0, DIPS * 0.35);
      const up = this.part(DIPS * 0.55, DIPS * 0.4);
      const stirs = down * (1 - up) * (b.calm ? 0 : 0.018 * Math.sin(b.t * 14));
      to = mix(mix(OVER, [IN[0] + stirs, IN[1], IN[2]], down), SHOWN, up);
      if (!b.calm && up > 0.2 && up < 0.85) {
        const { x, y, z } = this.mine(to);
        if (Math.sin(b.t * 60) > 0.6) b.spurt([x, y - 0.08, z], 1, 0.06, 0.01, BROWN);
      }
    }
    if (now === "eats") {
      const near = this.part(0.3, 0.36);
      const back = this.part(0.95, 0.35);
      to = mix(mix(mix(SHOWN, MOUTH, near), [-0.16, 1.2, 0.34], back), [-AWAY_WITH_IT[0], 0.82, -0.16], goes);
      load.glad = pops(b.part(0.9, 0.4));
    }
    one.position.copy(this.mine(to));
    one.rotation.set(0, this.yaw, now === "eats" ? 0.5 * this.part(0.3, 0.36) * (1 - goes) : 0);
    if (goes > 0.9) one.visible = false;
    this.has("Right", one.position, 1 - goes, this.#wide, HOLD.palm, HOLD.along);
    this.looks(now === "eats" && b.t > 0.9 ? null : one.position);
  }
}
