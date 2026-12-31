import { Color, Quaternion, Vector3 } from "three";
import type { Body } from "../body";
import { FINGERS, Hands, newHold, type Side } from "../hands";
import { type Bend, ease, type Motion } from "../motion";
import type { Paint } from "../paint";
import { Kit } from "./kit";
import { type Mixer, Voice } from "./sound";

export { nth } from "./nth";
export { type Bend, ease };
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Comes out quickly, goes a little too far and settles. */
export const pop = (x: number) => {
  const t = clamp(x);
  return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
};
export const out3 = (x: number) => 1 - (1 - clamp(x)) ** 3;
export const in2 = (x: number) => clamp(x) ** 2;

type Three = [right: number, up: number, ahead: number];

/** Everything that a power needs to know in one frame: who uses it, on what, and what it draws with. */
export class Cast {
  /** Seconds since it began: `t` stops when the power is held on its place, and `u` goes on. */
  t = 0;
  u = 0;
  /** It is there, and stays there for as long as the light pours. */
  held = false;
  /** On the ground, seen from above, and not on a house. */
  ground = false;
  /** The picture is held upright, so everything far away is small. */
  upright = false;
  /** Where the body stands, and what is ahead of it and to its right. */
  readonly me = V();
  readonly fwd = V(0, 0, -1);
  readonly right = V(1, 0, 0);
  /** The thing: its middle, where it faces, its outline and how big it is. */
  readonly to = V();
  readonly n = V(0, 0, 1);
  edge: Vector3[] = [];
  size = 1;
  /** The light that falls from the power on the body. */
  readonly lamp = V();
  bright = 0;
  readonly tall: number;
  readonly kit: Kit;
  readonly color: Color;
  readonly calm: () => boolean;
  readonly motion: Motion;
  readonly #hands: Hands;
  readonly #voice = new Voice();
  readonly #hold = newHold();
  readonly #done = new Set<string>();
  readonly #was: Partial<Record<Side, Vector3>> = {};

  constructor(o: { body: Body; motion: Motion; tall: number; paint: Paint; color: string; calm(): boolean }) {
    this.tall = o.tall;
    this.motion = o.motion;
    this.calm = o.calm;
    this.color = new Color(o.color);
    this.#hands = new Hands(o.body, o.tall);
    this.kit = new Kit(o.paint.inked, o.color, o.calm);
  }
  set mixer(mixer: Mixer) {
    this.#voice.mixer = mixer;
  }
  tone: Voice["tone"] = (...a) => this.#voice.tone(...a);
  puff: Voice["puff"] = (...a) => this.#voice.puff(...a);

  /** Another use of a power begins. */
  begin() {
    this.t = 0;
    this.u = 0;
    this.#done.clear();
  }
  /** Where the body stands and which way it faces. */
  stand(x: number, y: number, z: number, facing: number) {
    this.me.set(x, y, z);
    this.fwd.set(Math.sin(facing), 0, Math.cos(facing));
    this.right.set(-Math.cos(facing), 0, Math.sin(facing));
  }
  /** Once in every use, when its time has come. */
  once(name: string, t: number, f: () => void) {
    if (this.t < t || this.#done.has(name)) return;
    this.#done.add(name);
    f();
  }

  /** A place by the body: to its right, up and ahead, in metres of the resting body. */
  at(r: number, u: number, f: number, v = V()) {
    return v
      .copy(this.me)
      .addScaledVector(this.right, r * this.tall)
      .addScaledVector(this.fwd, f * this.tall)
      .setY(this.me.y + u * this.tall);
  }
  #dir([r, u, f]: Three, v: Vector3) {
    return v.set(0, u, 0).addScaledVector(this.right, r).addScaledVector(this.fwd, f).normalize();
  }
  #raw(name: string, v = V()) {
    return this.motion.at(name, v);
  }
  /**
   * A joint, in the world. On the ground the powers are drawn before the hands are brought to their places, so there a
   * hand is where it was a moment ago.
   */
  joint(name: string, v = V()) {
    this.#raw(name, v);
    const side = /^(Left|Right)Hand/.exec(name)?.[1] as Side | undefined;
    const was = side && this.#was[side];
    if (!this.ground || !was) return v;
    return v.sub(this.#raw(`${side}HandMiddle1`)).add(was);
  }
  palm(side: Side, v = V()) {
    return this.joint(`${side}HandMiddle1`, v);
  }
  /** Remembers where the hands are, once they are in their places. */
  keep() {
    for (const s of ["Left", "Right"] as const) {
      this.#was[s] ??= V();
      this.#raw(`${s}HandMiddle1`, this.#was[s]);
    }
  }
  /**
   * Brings a hand to a place by the body. `along` is where the fingers point and `palm` where the palm looks: to the
   * right, up and ahead. `curl` bends the fingers, in degrees, and `apart` opens them.
   */
  arm(
    side: Side,
    r: number,
    u: number,
    f: number,
    along: Three,
    palm: Three,
    much: number,
    curl = 8,
    apart = 0,
  ) {
    if (much <= 0.001) return;
    const h = this.#hold;
    this.at(r, u, f, h.at);
    this.#dir(along, h.along);
    this.#dir(palm, h.palm);
    h.from = [0.08, 0, 0.01];
    this.#dir([side === "Left" ? -0.8 : 0.8, -0.75, -0.25], h.elbow);
    this.#hands.hold(side, h, much);
    FINGERS.forEach((x, i) => {
      const open = [1, 0.3, -0.5, -1.2][i] as number;
      this.#hands.bend(side, x, [curl, curl * 1.25, curl * 0.8], much, open * apart);
    });
  }
  /** Only the first finger is straight. */
  point(side: Side, much: number) {
    FINGERS.forEach((x, i) => {
      this.#hands.bend(side, x, i ? [62, 80, 46] : [2, 3, 2], much);
    });
  }

  /** On the outline of the thing, from 0 to 1 around it. */
  around(s: number, v = V()) {
    const n = this.edge.length;
    const x = (((s % 1) + 1) % 1) * n;
    const i = Math.floor(x);
    return v.lerpVectors(this.edge[i % n] as Vector3, this.edge[(i + 1) % n] as Vector3, x - i);
  }
  /** Straight to the thing over the ground, also while the body still turns there. */
  get ahead() {
    return V(this.to.x - this.me.x, 0, this.to.z - this.me.z).normalize();
  }
  /** On the ground: so far ahead, and to the right. */
  spot(f: number, r = 0) {
    const a = this.ahead;
    return V(this.me.x + a.x * f - a.z * r, this.floor, this.me.z + a.z * f + a.x * r);
  }
  get floor() {
    return this.me.y + 0.03;
  }
  get far() {
    return Math.hypot(this.to.x - this.me.x, this.to.z - this.me.z);
  }
  dispose() {
    this.kit.dispose();
  }
}

/**
 * One of the powers that a character has besides its own. All of its state is new for every use, so it is a class that
 * is made again each time. It moves the body in `pose` and the hands in `hold`, and draws with the kit in `draw`.
 */
export abstract class Trick {
  /** Seconds: when it is there, and when it is over. */
  abstract readonly hit: number;
  abstract readonly end: number;
  /** In the street: how much it turns away from the thing, from 0 to 1. */
  us(_t: number, _c: Cast) {
    return 0;
  }
  abstract pose(bend: Bend, c: Cast): void;
  abstract hold(c: Cast): void;
  abstract draw(c: Cast): void;
}
export type Kind = new () => Trick;

/** For who asked for less motion: only a quiet light goes there, and this is when. */
export const PLAIN = 1.1;
export const plain = {
  pose(bend: Bend, c: Cast, hit = PLAIN) {
    bend("RightArm", -60 * ease(0, 0.3, c.t) * (1 - ease(hit, hit + 0.3, c.t)), 0, 0);
  },
  draw(c: Cast, hit = PLAIN) {
    const q = ease(0.25, hit, c.t);
    c.at(0.2, 1.25, 0.35, c.lamp).lerp(c.to, q);
    const on = c.t < hit || c.held;
    if (on) c.kit.air.ball(0, c.lamp, 0.3 + 0.2 * q);
    c.bright = on ? 1 : 0;
  },
};
/** The way from up to a direction. */
export const along = (d: Vector3) => new Quaternion().setFromUnitVectors(UP, V().copy(d).normalize());
const UP = V(0, 1, 0);
