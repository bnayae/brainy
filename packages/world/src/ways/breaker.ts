import { Vector3 } from "three";
import type { Body } from "../characters/body";
import { FINGERS, Hands, newHold, type Side } from "../characters/hands";
import { type Bend, Motion } from "../characters/motion";
import { Strokes } from "../characters/powers/strokes";
import type { Doer, Doing } from "../characters/strike";
import { clamp, soft } from "./kit";
import type { Blow } from "./swing";

/** Somebody's robot and the thing that it breaks. Whoever has the thing moves these, and both bodies follow. */
export interface Breaks extends Pick<Blow, "lands" | "up" | "fall" | "back"> {
  /** Where the robot stands, and where its feet are when it strikes: in the world. */
  stands: Vector3;
  strikes: Vector3;
  /** From 0, nothing, to 1, all of it is there. And from 0 to 1, how much of it is light again, from the head down. */
  built: number;
  gone: number;
  /** Which blow this is: one hand, and then the other. */
  blow: number;
}
/** How high the robot is, in metres. */
const TOP = 1.62;
const SKY = new Vector3(0, 1, 0);
/** Where its hands are, before a blow and drawn back for one: to its side, up, and ahead. */
const GUARD = new Vector3(0.17, 1.02, 0.27);
const BACK = new Vector3(0.34, 1.12, -0.2);

/**
 * Who has a robot doesn't strike by himself. His metal hand draws it out of the ground, he shows it where, and it breaks
 * the thing with its fists. What it touches breaks at that moment, and then it is light again.
 */
export class Breaker implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly #o: Doer;
  readonly #do: Breaks;
  readonly #bot: Body;
  readonly #moves: Motion;
  readonly #his: Hands;
  readonly #its: Hands;
  readonly #air: Strokes;
  readonly #hold = newHold();
  readonly #calm: () => boolean;
  #t = 0;
  #last = 0;

  constructor(o: Doer & { helper: NonNullable<Doer["helper"]> }, breaks: Breaks) {
    const { body, color, inked, calm } = o.helper;
    this.#o = o;
    this.#do = breaks;
    this.#bot = body;
    this.#calm = calm;
    this.#his = new Hands(o.body, o.tall);
    this.#its = new Hands(body, o.tall);
    this.#moves = new Motion(body, o.tall);
    this.#moves.over = { pose: (bend) => this.#strikes(bend), hold: () => this.#fists() };
    this.#air = new Strokes(inked, color, calm, 5, 1);
    body.group.parent?.add(this.#air.group);
    o.motion.over = this;
  }
  /** The robot isn't busy with something else, such as running to a sign. Then nothing of this is left in the air. */
  get free() {
    const free = this.#o.motion.over === this;
    if (!free) this.#air.clear();
    return free;
  }
  /** How much he builds, and how much he shows the way. */
  get #much() {
    const { built, gone, up, back } = this.#do;
    const there = 1 - soft(0, 0.8, gone);
    const shows = soft(0.85, 1, built) * there;
    return { builds: soft(0, 0.25, built) * (1 - soft(0.85, 1, built)), shows, hit: up * (1 - back) * there };
  }

  pose(bend: Bend) {
    const { builds, shows, hit } = this.#much;
    bend("Spine", 5 * builds + 3 * hit, -9 * builds - 5 * shows - 5 * hit, 0);
    bend("Spine2", 4 * builds + 3 * hit, -8 * builds - 5 * shows - 5 * hit, 0);
    bend("LeftUpLeg", -12 * builds - 9 * hit, 4 * builds, 3 * builds);
    bend("LeftLeg", 18 * builds + 13 * hit, 0, 0);
    this.look[0] = -34 * builds - 14 * shows;
    this.look[1] = 4 * builds;
    const { mood } = this.#o.motion;
    mood.focus = Math.max(mood.focus, 0.5 * builds + 0.4 * hit);
    mood.smile = Math.max(mood.smile, soft(0, 0.3, this.#do.gone));
  }
  hold(dt: number) {
    this.#t += dt;
    const { builds, shows, hit } = this.#much;
    const much = Math.max(builds, shows);
    if (much > 0.01) {
      const body = this.#o.body.group;
      const to = (x: number, y: number, z: number, v: Vector3) =>
        v.set(x, y, z).transformDirection(body.matrixWorld);
      const h = this.#hold;
      h.from = [0, 0, 0];
      to(0.9, -0.7, -0.2, h.elbow);
      if (builds > shows) {
        // The open metal hand goes up with what it builds.
        body.localToWorld(h.at.set(0.3, 0.84 + 0.42 * this.#do.built, 0.4));
        to(0.05, 0.3, 0.95, h.along);
        to(-0.1, -1, 0.2, h.palm);
      } else {
        body.localToWorld(h.at.set(0.2 - 0.05 * hit, 1.1 + 0.05 * hit, 0.34 + 0.16 * hit));
        to(-0.15, 0.1, 1, h.along);
        to(0.3, -1, 0, h.palm);
      }
      this.#his.hold("Left", h, much);
      FINGERS.forEach((f, i) => {
        this.#his.bend("Left", f, builds > shows || !i ? [4, 8, 6] : [62, 70, 40], much, [8, 2, -5, -12][i]);
      });
    }
    this.#robot(dt);
  }

  /** Brings the robot to where it is now. */
  #robot(dt: number) {
    const { stands, strikes, lands, built, gone, up, fall, back } = this.#do;
    const { group } = this.#bot;
    const air = this.#air;
    air.clear();
    air.step(dt);
    group.visible = built > 0 && gone < 1;
    if (!group.visible) return;
    const seen = (p: Vector3, out: Vector3) => this.#o.counted?.in(out.copy(p)) ?? out.copy(p);
    const [from, to, on] = [seen(stands, v1), seen(strikes, v2), seen(lands, v3)];
    const goes = fall * (1 - back);
    const jump = this.#calm() ? 0 : Math.sin(Math.PI * clamp(fall)) * 0.12 + Math.sin(Math.PI * back) * 0.05;
    group.position.lerpVectors(from, to, goes - 0.14 * up * (1 - fall));
    group.rotation.y = Math.atan2(on.x - group.position.x, on.z - group.position.z);
    const floor = group.position.y;
    group.position.y += jump;
    group.updateMatrixWorld(true);
    this.#moves.update(dt, 0, 0);
    const whole = built >= 1 && gone <= 0;
    const edge = floor + TOP * (gone > 0 ? 1 - gone : built);
    this.#bot.cut(whole ? 99 : edge);

    const at = v4.copy(group.position);
    const turns = this.#calm() ? 0 : this.#t;
    if (!whole) {
      const much = gone > 0 ? 1 - gone * 0.5 : 1;
      air.ring(0, v5.copy(at).setY(edge), SKY, 0.4, 0.02, much);
      if (built < 1) {
        air.ring(1, v6.copy(at).setY(floor + 0.04), SKY, 0.56, 0.011, 0.8, 0.72, turns * 4);
        // A thread of light from his fingers to the edge that is being built.
        const hand = this.#o.motion.at("LeftHandMiddle1", v6);
        thread.forEach((p, j) => {
          const x = j / (thread.length - 1);
          p.copy(hand).lerp(v5, x);
          p.y += Math.sin(x * Math.PI) * 0.12 + (this.#calm() ? 0 : 0.014 * Math.sin(x * 21 + this.#t * 37));
        });
        air.line(2, thread, 0.011, 0.9);
      }
    }
    // The moment that it touches.
    if (fall >= 1 && this.#last < 1)
      air.sparks(on, 20, { speed: [1, 6], life: [0.14, 0.36], wide: 0.009, fall: 2 });
    this.#last = fall;
    if (fall >= 1) air.ball(0, on, 0.34, 1 - soft(0, 0.5, back));
  }
  /** Its body goes back for a blow, and then into it. */
  #strikes(bend: Bend) {
    const { up, fall, back, blow } = this.#do;
    const s = blow % 2 ? -1 : 1;
    const [wind, hit] = [up * (1 - fall), fall * (1 - back)];
    bend("Hips", 7 * hit, s * (16 * wind - 14 * hit), 0);
    for (const n of ["Spine", "Spine1", "Spine2"]) bend(n, 5 * hit - 3 * wind, s * (9 * wind - 10 * hit), 0);
    bend("Head", 0, s * (-26 * wind + 26 * hit), 0);
    const [front, rear] = s > 0 ? ["Right", "Left"] : ["Left", "Right"];
    bend(`${front}UpLeg`, -14 - 26 * hit, 0, 0);
    bend(`${front}Leg`, 18 + 22 * hit, 0, 0);
    bend(`${rear}UpLeg`, 4 + 18 * hit, 0, 0);
    bend(`${rear}Leg`, 14 + 4 * hit, 0, 0);
    bend(`${rear}Foot`, -10 - 12 * hit, 0, 0);
  }
  /** One fist goes to the point, and the other one stays before its chest. */
  #fists() {
    const { lands, up, fall, back, blow } = this.#do;
    const { group } = this.#bot;
    const on = this.#o.counted?.in(v7.copy(lands)) ?? v7.copy(lands);
    for (const side of SIDES) {
      const w = side === "Left" ? 1 : -1;
      const mine = (blow % 2 ? "Right" : "Left") === side;
      const wind = mine ? up * (1 - fall) : 0;
      const hit = mine ? fall * (1 - back) : 0;
      const h = this.#hold;
      const rest = v8.copy(GUARD).lerp(BACK, wind);
      rest.x *= w;
      group.localToWorld(rest);
      h.at.copy(rest).lerp(on, hit);
      const shoulder = this.#moves.at(`${side}Arm`, v9);
      const ahead = v10.set(-0.25 * w, 0.35 * (1 - wind), 1).transformDirection(group.matrixWorld);
      h.along
        .copy(on)
        .sub(shoulder)
        .normalize()
        .multiplyScalar(hit)
        .addScaledVector(ahead, 1 - hit);
      h.palm.set(-w, -0.6, 0).transformDirection(group.matrixWorld);
      h.elbow.set(0.8 * w, -0.7, -0.4).transformDirection(group.matrixWorld);
      h.from = FIST;
      this.#its.hold(side, h);
      for (const f of FINGERS) this.#its.bend(side, f, [76, 88, 52]);
      this.#its.lay(side, [0.62, 0.36, 0.7], [0.7, -0.35, 0.62]);
    }
  }
  dispose() {
    // Something else of his may have the robot already.
    if (this.#o.motion.over === this) {
      this.#o.motion.over = null;
      this.#bot.group.visible = false;
    }
    Object.assign(this.#do, { built: 0, gone: 0 });
    this.#air.group.removeFromParent();
    this.#air.dispose();
  }
}
const SIDES: readonly Side[] = ["Left", "Right"];
/** From the wrist to the front of a closed hand. */
const FIST = [0.105, 0, 0.012] as const;
const thread = Array.from({ length: 16 }, () => new Vector3());
const [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10] = Array.from({ length: 10 }, () => new Vector3()) as [
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
];
