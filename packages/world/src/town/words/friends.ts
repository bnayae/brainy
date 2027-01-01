import * as T from "three";
import type { Player } from "../../characters";
import { Hands, newHold, type Side } from "../../characters/hands";
import type { Bend } from "../../characters/motion";
import type { Doer, Doing } from "../../characters/strike";
import { Model } from "./goods";
import type { Shelf } from "./models";

/** What one can do, so that whoever looks sees which verb it is. */
export const acts = ["run", "wave", "drink", "eat", "jump", "read"] as const;
export type Act = (typeof acts)[number];
/** What one holds for it, and how big it is, in metres. */
const HOLDS: Partial<Record<Act, readonly [thing: string, size: number]>> = {
  drink: ["cup", 0.2],
  eat: ["apple", 0.15],
  read: ["book", 0.34],
};
/** Seconds of one sip or bite, and of one jump. */
const SIPS = 2.4;
const JUMPS = 0.95;
/** How fast somebody runs around their place, in metres a second, and how far from it. */
const RUNS = 2.5;
const ROUND = 0.52;
/** And how fast to another place. */
const GOES = 3;
const soft = (dt: number, k: number) => 1 - Math.exp(-dt * k);
const wave01 = (t: number) => 0.5 - 0.5 * Math.cos(t * 2 * Math.PI);

/** What the arms, the knees and the eyes do. The hands go where the thing is. */
export class Does implements Doing {
  readonly look: [number, number] = [0, 2];
  act: Act | null = null;
  /** Something that is held high in both hands: where its middle is. Whoever draws it follows. */
  carries: T.Vector3 | null = null;
  #high = 0;
  /** A point in the street that a hand is on. */
  reaches: T.Vector3 | null = null;
  readonly #on = new T.Vector3();
  #out = 0;
  /** How much of it is there, from 0 to 1, and for how long it goes on, in seconds. */
  much = 0;
  t = 0;
  readonly thing = new Model();
  readonly #o: Doer;
  readonly #hands: Hands;
  readonly #holds = { Left: newHold(), Right: newHold() };
  readonly #back = new T.Matrix4();
  readonly #away = new T.Matrix4();
  readonly #near = new T.Vector3();

  constructor(o: Doer) {
    this.#o = o;
    this.#hands = new Hands(o.body, o.tall);
    this.thing.mesh.visible = false;
    o.motion.over = this;
  }
  get ease() {
    return this.act === "run" ? 0 : 1 - Math.max(this.much, this.#high, this.#out);
  }
  get air() {
    return this.act === "jump" ? 0.3 * Math.max(0, Math.sin(this.#jump * 2 * Math.PI)) * this.much : 0;
  }
  get #jump() {
    return (this.t / JUMPS) % 1;
  }
  pose(bend: Bend) {
    const w = this.much;
    if (this.#out > 0.02) bend("Spine", 9 * this.#out, 0, 0);
    if (this.act === "jump") {
      // Down on the knees before it, and long in the air.
      const low = Math.max(0, -Math.sin(this.#jump * 2 * Math.PI)) * w;
      const up = Math.max(0, Math.sin(this.#jump * 2 * Math.PI)) * w;
      for (const s of ["Left", "Right"] as const) {
        bend(`${s}UpLeg`, -46 * low, 0, 0);
        bend(`${s}Leg`, 84 * low + 16 * up, 0, 0);
        bend(`${s}Foot`, -38 * low + 24 * up, 0, 0);
        bend(`${s}Arm`, 24 * low - 20 * up, 0, (s === "Left" ? 1 : -1) * 58 * up);
      }
      bend("Hips", 16 * low, 0, 0);
      bend("Spine", 8 * low - 5 * up, 0, 0);
      this.look[1] = 2 - 8 * up;
      return;
    }
    this.look[1] =
      this.#out > 0.02
        ? 2 + 22 * this.#out
        : this.act === "read"
          ? 24 * w
          : this.act === "drink"
            ? 2 - 12 * this.#sip * w
            : 2;
  }
  /** From 0, in front of the chest, to 1, at the mouth. */
  get #sip() {
    return T.MathUtils.smootherstep(wave01(this.t / SIPS), 0.25, 0.7);
  }
  /** Nothing of it is seen any more. */
  get rests() {
    return !this.carries && this.#high < 0.03 && this.#out < 0.03;
  }
  /** Both hands hold it over the head, so that one sees it from behind too. */
  #lifts(dt: number) {
    this.#high += ((this.carries ? 1 : 0) - this.#high) * soft(dt, 11);
    if (this.#high < 0.02) return;
    const { body, tall } = this.#o;
    const back = this.#back.copy(body.group.matrixWorld);
    const y = body.at("Head").y + 0.36;
    for (const side of ["Left", "Right"] as Side[]) {
      const s = side === "Left" ? 1 : -1;
      const h = this.#holds[side];
      h.at.set((s * 0.2) / tall, y - 0.06, 0.07).applyMatrix4(back);
      h.along.set(-s * 0.15, 1, 0.1).transformDirection(back);
      h.palm.set(-s, -0.1, 0).transformDirection(back);
      h.elbow.set(s, -0.2, 0.25).transformDirection(back);
      h.from = [0.085, 0.01, 0.03];
      this.#hands.hold(side, h, this.#high);
    }
    this.carries?.set(0, y + 0.2 / tall, 0.07).applyMatrix4(back);
  }
  /** Where the mouth is now, in the street. */
  mouth(to: T.Vector3) {
    const { body } = this.#o;
    return to.set(0, body.at("Head").y + 0.055, 0.14).applyMatrix4(body.group.matrixWorld);
  }
  /** The hand that is closer to it goes there. */
  #touches(dt: number) {
    this.#out += ((this.reaches ? 1 : 0) - this.#out) * soft(dt, this.reaches ? 7 : 12);
    if (this.reaches) this.#on.copy(this.reaches);
    if (this.#out < 0.02) return;
    const back = this.#back.copy(this.#o.body.group.matrixWorld);
    const side: Side =
      this.#near.copy(this.#on).applyMatrix4(this.#away.copy(back).invert()).x > 0.02 ? "Left" : "Right";
    const s = side === "Left" ? 1 : -1;
    const h = this.#holds[side];
    h.at.copy(this.#on);
    h.along.set(-s * 0.25, 0.25, 1).transformDirection(back);
    h.palm.set(-s, -0.1, 0.25).transformDirection(back);
    h.elbow.set(s * 0.6, -1, -0.2).transformDirection(back);
    h.from = [0.085, 0.01, 0.03];
    this.#hands.hold(side, h, this.#out);
  }
  hold(dt = 0) {
    this.#lifts(dt);
    this.#touches(dt);
    const { mesh } = this.thing;
    const w = this.much;
    const has = this.act ? HOLDS[this.act] : undefined;
    mesh.visible = !!has && w > 0.05;
    if (!has) return;
    const { body, tall } = this.#o;
    this.#back.copy(body.group.matrixWorld);
    /** From the body that looks along z, in its own metres, to the world. */
    const at = (x: number, y: number, z: number, to: T.Vector3) => to.set(x, y, z).applyMatrix4(this.#back);
    const way = (x: number, y: number, z: number, to: T.Vector3) =>
      to.set(x, y, z).transformDirection(this.#back);
    const k = this.#sip;
    const both = this.act === "read";
    const eats = this.act === "eat";
    const high = body.at("Head").y;
    const mix = T.MathUtils.lerp;
    const middle: readonly [number, number, number] = both
      ? [0, high - 0.2 + 0.01 * Math.sin(this.t * 1.7), 0.3]
      : [mix(-0.13, -0.012, k), mix(high - 0.16, high + 0.055, k), mix(0.27, eats ? 0.135 : 0.15, k)];
    for (const side of (both ? ["Left", "Right"] : ["Right"]) as Side[]) {
      const s = side === "Left" ? 1 : -1;
      const h = this.#holds[side];
      const half = (has[1] / tall) * (both ? 0.36 : this.act === "eat" ? 0.42 : 0.4);
      at(middle[0] + s * half, middle[1] - (both ? 0.07 : 0.01), middle[2], h.at);
      way(-s * (both ? 0.1 : 0.45), both ? 0.5 : 0.3, 0.85, h.along);
      way(-s, both ? 0 : 0.1, both ? 0.1 : -0.2, h.palm);
      way(s * 0.5, -1, -0.15, h.elbow);
      h.from = [0.085, 0.01, 0.03];
      this.#hands.hold(side, h, w);
      for (const [f, by] of [
        ["Index", 34],
        ["Middle", 40],
        ["Ring", 44],
        ["Pinky", 48],
      ] as const)
        this.#hands.bend(side, f, [by * 0.8, by, by * 0.7], w);
    }
    at(...middle, mesh.position);
    mesh.quaternion.setFromRotationMatrix(this.#back);
    // A cup leans to the mouth, and a book is turned to whoever reads it.
    mesh.rotateY(both ? Math.PI : this.act === "drink" ? Math.PI / 2 : 0.4);
    if (both) mesh.rotateX(0.5);
    else if (this.act === "drink") mesh.rotateZ(0.75 * k);
    mesh.scale.setScalar(has[1] * w);
  }
  dispose() {}
}

/** Somebody who does what a sentence says, as long as it is true. */
export class Friend {
  readonly who: Player;
  readonly he: boolean;
  /** What is seen of them besides themselves. */
  readonly group = new T.Group();
  #at: readonly [x: number, z: number] = [0, 0];
  readonly #shade: T.Mesh;
  shown = true;
  /** What a sentence calls them, and nothing when it isn't about them. */
  name = "";
  #does: Does | null = null;
  #act: Act | null = null;
  #things: Shelf | null = null;
  #runs = 0;
  #round = 0;
  #turn = 0;
  #waved = 9;
  #way: { z: number; speed: number } | null = null;
  #goes: readonly [x: number, z: number] | null = null;
  /** Where they look while they stand: 0 is to whoever plays. */
  #looks = 0;

  constructor(who: Player, he: boolean, shade: T.Mesh) {
    this.who = who;
    this.he = he;
    this.name = he ? "he" : "she";
    this.#shade = shade;
    who.over((o) => {
      this.#does = new Does(o);
      return this.#does;
    });
    this.group.add(shade);
    if (this.#does) this.group.add((this.#does as Does).thing.mesh);
  }
  /** Where they stand from now on. */
  put(x: number, z: number) {
    this.#at = [x, z];
    this.#round = 0;
    this.#way = null;
    this.#goes = null;
    this.#looks = 0;
    this.shown = true;
  }
  /** Runs there on their own feet, and looks that way then. */
  goes(x: number, z: number, looks = 0) {
    this.#goes = [x, z];
    this.#looks = looks;
  }
  /** On the way somewhere. */
  get going() {
    return !!this.#goes;
  }
  /** Runs into the street, by somebody else's clock: how far they are, and how fast, in metres a second. */
  runs(z: number, speed: number) {
    this.#way = { z, speed };
  }
  /** Nobody sees them for now. */
  away() {
    this.shown = false;
    this.#act = null;
    this.#goes = null;
    this.#runs = 0;
    if (this.#does) this.#does.act = null;
    this.carries(null);
    this.reaches(null);
  }
  get at() {
    return this.#at;
  }
  get things() {
    return this.#things;
  }
  /** The things that one holds. */
  gets(things: Shelf) {
    this.#things = things;
  }
  get act() {
    return this.#act;
  }
  /** Holds something high from now on, or nothing. */
  carries(to: T.Vector3 | null) {
    if (this.#does) this.#does.carries = to;
  }
  mouth(to: T.Vector3) {
    return this.#does?.mouth(to) ?? to;
  }
  /** Puts a hand there, or takes it away. */
  reaches(to: T.Vector3 | null) {
    if (this.#does) this.#does.reaches = to;
  }
  /** Nothing: stands there. */
  does(act: Act | null) {
    if (this.#act === "wave" && act !== "wave") this.who.cheer(false);
    this.#act = act;
  }
  step(dt: number, up: boolean, calm: boolean) {
    const d = this.#does;
    if (!d || !this.shown) return;
    const act = this.#goes ? null : this.#act;
    // What was done comes to its end before something else begins.
    if (d.act !== act) {
      d.much += (0 - d.much) * soft(dt, 9);
      if (d.much < 0.04 || !d.act) {
        d.act = act;
        d.much = 0;
        d.t = 0;
        const has = act && HOLDS[act];
        const shape = has && this.#things?.shapes.get(has[0]);
        if (shape && this.#things) d.thing.lay(shape, this.#things.painting);
      }
    } else if (act) d.much += (1 - d.much) * soft(dt, 6);
    d.t += dt * (calm ? 0.6 : 1);
    this.#runs += ((act === "run" ? 1 : 0) - this.#runs) * soft(dt, act === "run" ? 3 : 5);
    const k = this.#runs < 0.02 ? 0 : this.#runs;
    this.#round += (dt * RUNS * k) / ROUND;
    const [x, z] = this.#at;
    if (this.#way) {
      const { z: on, speed } = this.#way;
      this.#turn += Math.atan2(-Math.sin(this.#turn), -Math.cos(this.#turn)) * soft(dt, 9);
      this.who.move(dt, { x, y: 0, z: on, facing: this.#turn, speed, turn: 0 }, { upright: up });
      this.#shade.position.set(x, 0.02, on);
      return;
    }
    if (this.#goes) {
      const [dx, dz] = [this.#goes[0] - x, this.#goes[1] - z];
      const far = Math.hypot(dx, dz);
      const step = Math.min(far, GOES * dt);
      if (far > 0.02) {
        const off = Math.atan2(dx, dz) - this.#turn;
        this.#turn += Math.atan2(Math.sin(off), Math.cos(off)) * soft(dt, 12);
        this.#at = [x + (dx / far) * step, z + (dz / far) * step];
        const now = { x: this.#at[0], y: 0, z: this.#at[1], facing: this.#turn, speed: GOES, turn: 0 };
        this.who.move(dt, now, { upright: up });
        this.#shade.position.set(this.#at[0], 0.02, this.#at[1]);
        return;
      }
      this.#at = this.#goes;
      this.#goes = null;
    }
    const px = x + Math.sin(this.#round) * ROUND * k;
    const pz = z + Math.cos(this.#round) * ROUND * k;
    const goal = k > 0.25 ? this.#round + Math.PI / 2 : this.#looks;
    const off = Math.atan2(Math.sin(goal - this.#turn), Math.cos(goal - this.#turn));
    this.#turn += off * soft(dt, 10);
    this.#waved += dt;
    if (act === "wave" && this.#waved > 2.05) {
      this.#waved = 0;
      this.who.cheer();
    }
    this.who.move(dt, { x: px, y: 0, z: pz, facing: this.#turn, speed: RUNS * k, turn: 0 }, { upright: up });
    this.#shade.position.set(px, 0.02, pz);
  }
}
/** Only one of them is there, always the same one: she tells her story from one place to the next. */
export function one(friends: readonly Friend[], at: readonly [x: number, z: number]): Friend | undefined {
  const her = friends.findLast((f) => !f.he);
  for (const f of friends) {
    f.does(null);
    f.name = "she";
    if (f === her) f.put(...at);
    else f.away();
  }
  return her;
}
