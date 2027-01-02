import * as T from "three";
import type { Craft } from "./craft";
import {
  AWAY_WITH_IT,
  Feat,
  FLIES,
  type Friend,
  type Fruit,
  HELD,
  LETS,
  LIFT,
  mix,
  OPEN,
  oneOf,
  put,
  REACH,
  type Troupe,
} from "./feat";
import { appleHalf, blush, face, starred } from "./fruits";
import { thing } from "./inked";
import type { Mood } from "./monkey";
import { type Point, pops } from "./steps";
import { BOTH, BOX, SIDE } from "./toss";

// Whoever plays takes an apple and opens it across its middle, and there is a star in it: five seeds, each in its own small
// room. One half flies up to the monkey, and the other one is eaten here.

const WIDE = 0.2;
const TURNS = 0.4;
const OPENS = 0.55;
const TURNED = 0.25;
const EATS = 2.2;
/** It looks to the street, so that one sees what is in it. */
const SHOWS = 0.75;
const CHEST: Point = [0, 1.2, 0.34];
/** What lies open looks this way: up, and to whoever looks. */
const WAY = new T.Vector3(0.08, 0.62, 0.78).normalize();
const LIES = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), WAY);
const GOLD = ["#ffe9a8", "#ffd35c", "#fff6dc"] as const;

export class Star extends Feat {
  readonly feat = "star";
  readonly spot = [-0.42, 3.9] as const;
  readonly near = new T.Vector3(-0.5, 0.75, 3.3);
  protected readonly next = { take: "grabs", twist: "opens", throw: "turned" };
  readonly #friend: Friend;
  readonly #whole: T.Group;
  /** The one that stays here, and the one that flies. */
  readonly #halves: readonly T.Group[];
  readonly #glow: T.Sprite;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, friend: Friend, fruit: Fruit) {
    super(craft, calm, troupe);
    this.#friend = friend;
    const [skin, inside] = [blush(craft), starred(craft)];
    this.#whole = oneOf(craft, fruit);
    this.#halves = [0, 1].map(() => {
      const g = new T.Group();
      g.add(
        thing(craft, appleHalf(), { shine: 0.9, map: skin, line: 0.0012 }),
        thing(craft, face(), { matte: true, map: inside, line: 0 }),
      );
      return g;
    });
    this.#glow = this.b.light;
    this.b.group.add(this.#whole, ...this.#halves);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (["take", "grabs", "turns"].includes(now)) return "take" as const;
    if (now === "twist" || now === "opens") return "twist" as const;
    return ["throw", "turned", "throws"].includes(now) ? ("toss" as const) : null;
  }
  get mood(): Mood | null {
    const { now } = this.b;
    if (now === "eats" || now === "gone") return "eats";
    return ["throw", "turned", "throws"].includes(now) ? "waits" : null;
  }
  override get under() {
    return this.b.now === "throw" ? { at: this.mine(CHEST), wide: 0.85 } : null;
  }
  shot(upright: boolean): [Point, Point, number] {
    const { now } = this.b;
    if (now === "take" || now === "grabs") return BOX(upright);
    if (["turns", "twist", "opens", "throw"].includes(now))
      return upright ? [[0, 1.95, 8.1], [0.08, 2, 3.4], 42] : [[0.5, 1.65, 8], [0.1, 2.07, 3.4], 34];
    return BOTH(upright);
  }
  protected goes() {
    const { b } = this;
    const ends = (long: number, next: string) => b.over(long) && b.go(next);
    if (b.now === "grabs") ends(REACH + LIFT, "turns");
    else if (b.now === "turns") ends(TURNS, "twist");
    else if (b.now === "opens") ends(OPENS + 0.25, "throw");
    else if (b.now === "turned") ends(TURNED, "throws");
    else if (b.now === "throws") ends(LETS + FLIES, "eats");
    else if (b.now === "eats") {
      this.got = true;
      ends(EATS, "gone");
    }
  }
  protected override began(step: string) {
    if (step !== "opens") return;
    const { x, y, z } = this.mine(CHEST);
    this.b.spurt([x, y + 0.05, z], 9, 0.9, 0.012, GOLD);
  }
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    const { Left } = load.hands;
    const whole = ["grabs", "turns", "twist"].includes(now);
    this.#whole.visible = whole;
    const [mine, its] = this.#halves as [T.Group, T.Group];
    mine.visible = this.took && !whole && now !== "gone";
    its.visible = mine.visible && now !== "eats";
    if (["turns", "twist", "opens", "throw"].includes(now)) this.faces = SHOWS;
    else if (now === "turned" || now === "throws") this.faces = SIDE;
    else if (now === "eats") this.faces = SIDE - 0.75;
    const held = this.mine(CHEST);
    if (now === "take") this.looks(this.from);
    else if (now === "grabs") {
      this.takes(this.#whole, WIDE, CHEST, OPEN);
      this.looks(this.#whole.position);
    } else if (now === "turns" || now === "twist") {
      const k = now === "twist" ? 1 : this.part(0, TURNS);
      this.#whole.position.copy(held);
      this.#whole.scale.setScalar(WIDE);
      this.has("Right", held, 1, WIDE, mix(OPEN.palm, [1, 0.1, 0], k), mix(OPEN.along, [0.2, 0.3, 0.9], k));
      this.has("Left", held, k, WIDE, [-1, 0.1, 0], [-0.2, 0.3, 0.9]);
      this.looks(held);
    } else if (now === "opens" || now === "throw") this.#shows(now);
    else if (mine.visible) {
      this.#eats(now, mine);
      const hand = this.#friend.at("hand");
      if (now === "turned") {
        const k = this.part(0, TURNED);
        its.position.copy(this.mine(mix([-0.14, CHEST[1], CHEST[2]], HELD, k)));
        this.has("Right", its.position, 1, WIDE, OPEN.palm, OPEN.along);
        this.looks(hand);
      } else if (now === "throws") {
        const flown = this.throws(its, hand, WIDE, 0.17);
        its.rotation.set(flown * 6.3 + 0.5, 0, 0);
      } else {
        load.hands.Right.much = 0;
        this.rests();
      }
    }
    if (now === "gone") Left.much = 0;
    const light = now === "opens" ? this.part(0.2, 0.3) : now === "throw" ? 1 : 0;
    this.#glow.visible = light > 0.01;
    this.#glow.position.copy(held).addScaledVector(WAY, -0.12);
    this.#glow.scale.setScalar(0.9 + (b.calm ? 0 : 0.05 * Math.sin(b.t * 3)));
    this.#glow.material.opacity = 0.5 * light;
  }
  /** Both halves side by side, and the star in each. */
  #shows(now: string) {
    const { b } = this;
    const k = now === "opens" ? pops(b.part(0, OPENS * 0.8)) : 1;
    // They turn once they are apart, and not through each other.
    const turns = now === "opens" ? this.part(OPENS * 0.25, OPENS * 0.7) : 1;
    const out = this.way(WAY);
    this.#halves.forEach((h, i) => {
      const e = i ? -1 : 1;
      const shut = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-e, 0, 0));
      const at = this.mine([CHEST[0] + e * 0.135 * k, CHEST[1], CHEST[2]]);
      put(h, { at, turn: shut.slerp(LIES, turns) }, WIDE);
      this.has(
        i ? "Right" : "Left",
        at,
        1,
        WIDE,
        mix([-e, 0.1, 0], [out[0] - e * 0.5, out[1] + 0.3, out[2] * 0.4], turns),
        [-e * 0.2, 0.3, 0.9],
      );
    });
    this.looks(this.mine(CHEST));
  }
  /** The left hand keeps one, and brings it to the mouth. */
  #eats(now: string, mine: T.Group) {
    const { b, load } = this;
    const up = now === "eats" ? this.part(0.35, 0.4) * (1 - this.part(1.35, 0.35)) : 0;
    const chews = b.calm ? 0 : 0.012 * Math.sin(b.t * 9) * up;
    const goes = now === "eats" ? this.part(EATS - 0.5, 0.45) : 0;
    const held = mix([0.14, CHEST[1], CHEST[2]], AWAY_WITH_IT, goes);
    const at = this.mine(held).lerp(this.lips(0.045, chews - 0.01), up);
    put(mine, { at, turn: LIES }, WIDE);
    this.has("Left", at, 1, WIDE, mix([-0.3, 0.9, 0.3], [-0.5, 0.5, -0.6], up), [-0.25, 0.4, 0.85]);
    if (now !== "eats") return;
    load.glad = this.part(0.2, 0.3);
    this.bite(0.4, 0.85, EATS - 0.5);
    this.looks(up > 0.4 ? null : this.#friend.at("mouth"));
  }
}
