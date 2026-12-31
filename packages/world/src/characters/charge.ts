import { Group, Vector3 } from "three";
import type { Body } from "./body";
import { FINGERS, Hands, newHold } from "./hands";
import { type Bend, ease, type Motion, type Over } from "./motion";
import type { Paint } from "./paint";
import { Ray } from "./powers/ray";
import { Watch } from "./watch";

/** The hand that sends, with the watch on it. The other one turns the ring. */
const SENDS = "Right";
const TURNS = "Left";
const DEG = Math.PI / 180;

export interface ChargeOptions {
  body: Body;
  motion: Motion;
  tall: number;
  paint: Paint;
  color: string;
  calm(): boolean;
  /** The font of the number on the dial. */
  font?: string;
}

/**
 * Setting an amount of energy on the watch, and beaming it straight from the hand in a steady ray. It moves the body
 * over standing and running, and draws the watch, its dial and the ray.
 */
export class Charge implements Over {
  readonly group = new Group();
  readonly watch: Watch;
  readonly ray: Ray;
  #o: ChargeOptions;
  #hands: Hands;
  /** What is asked for, and how far the body is into it. */
  #open = false;
  #to: Vector3 | null = null;
  #strong = 1;
  #opened = 0;
  #aimed = 0;
  #aim = new Vector3(0, 0.1, 3);
  #turn = 0;
  #turned = 0;
  #time = 0;
  #sends = newHold();
  #turns = newHold();

  constructor(o: ChargeOptions) {
    this.#o = o;
    this.#hands = new Hands(o.body, o.tall);
    this.watch = new Watch(o.body, SENDS, o.tall, o.paint, o.color, o.font);
    this.ray = new Ray(o.paint.inked, o.color, o.calm);
    this.group.add(this.watch.group, this.ray.group);
    o.motion.over = this;
  }

  /** Raises the watch and opens its dial, or lets it down. */
  set(open: boolean) {
    this.#open = open;
    if (open) this.#to = null;
  }
  /** What stands on the dial: how many steps the ring was turned, how full it is, and the number. */
  dial(steps: number, share: number, text: string) {
    this.#turn = steps;
    this.watch.set(this.#turned / 24, share, text);
  }
  /** Beams at a place in the world, for as long as it isn't called again with null. The place may move. */
  beam(to: Vector3 | null, strong = 1) {
    this.#to = to;
    this.#strong = strong;
    if (to) this.#open = false;
  }
  /** Which way to face for it, or null when any way will do. */
  facing(from: Vector3): number | null {
    if (this.#to) return Math.atan2(this.#to.x - from.x, this.#to.z - from.z) + 0.32;
    return this.#open ? 0 : null;
  }
  /** Busy with the watch or with the ray. */
  get busy() {
    return this.#opened > 0.02 || this.#aimed > 0.02;
  }
  /** The ray has got to its place. */
  get there() {
    return this.ray.there;
  }

  pose(bend: Bend, dt: number) {
    this.#time += dt;
    const go = (a: number, to: number, up: number, down: number) =>
      to > a ? Math.min(to, a + dt / up) : Math.max(to, a - dt / down);
    this.#opened = go(this.#opened, this.#open ? 1 : 0, 0.32, 0.26);
    this.#aimed = go(this.#aimed, this.#to ? 1 : 0, 0.24, 0.3);
    this.#turned += (this.#turn - this.#turned) * (1 - Math.exp(-dt * 18));
    if (this.#to) this.#aim.lerp(this.#to, this.#aimed < 0.3 ? 1 : 1 - Math.exp(-dt * 20));
    const { calm, motion } = this.#o;
    const w = ease(0, 1, this.#opened);
    const a = ease(0, 1, this.#aimed);
    const mood = motion.mood;
    // Eyes on the dial.
    bend("Neck", 8, -5, 0, w);
    bend("Head", 12, -7, -3, w);
    bend("Spine1", 3, 0, 0, w);
    mood.focus = Math.max(mood.focus, 0.45 * w, 0.8 * a);
    // A wide stand against the push of the ray: the left leg in front, the body behind the hand, and a small shake.
    const shake = calm() || a < 0.9 ? 0 : 0.35 * Math.sin(this.#time * 61) + 0.25 * Math.sin(this.#time * 47);
    bend("Hips", 7 + shake, 0, 0, a);
    bend("LeftUpLeg", -34, 8, 5, a);
    bend("LeftLeg", 38, 0, 0, a);
    bend("LeftFoot", -11, 0, -4, a);
    bend("RightUpLeg", 13, -16, -9, a);
    bend("RightLeg", 9, 0, 0, a);
    bend("RightFoot", -20, -6, 8, a);
    bend("Spine", 2, 12, 0, a);
    bend("Spine1", 0, 12, 0, a);
    bend("Spine2", shake, 8, 0, a);
    bend("Neck", -4, -14, 0, a);
    bend("Head", -5, -16, 2, a);
    bend("RightShoulder", 0, 14, 0, a);
    mood.lift = Math.max(mood.lift, calm() ? 0 : 0.55 * a);
  }

  hold(dt: number) {
    const w = ease(0, 1, this.#opened);
    const a = ease(0, 1, this.#aimed);
    if (w > 0) this.#setting(w);
    if (a > 0) this.#beaming(a);
    this.watch.lit = 0.35 + 0.65 * Math.max(w, a);
    this.watch.open = w;
    this.watch.step(dt);
    this.ray.much +=
      ((this.#to && this.#aimed > 0.85 ? this.#strong : 0) - this.ray.much) * (1 - Math.exp(-dt * 26));
    this.ray.step(dt);
  }

  #out = (x: number, y: number, z: number, v: Vector3) => this.#o.body.group.localToWorld(v.set(x, y, z));
  #way = (x: number, y: number, z: number, v: Vector3) =>
    v.set(x, y, z).transformDirection(this.#o.body.group.matrixWorld);

  /** The fist up beside the chest, the watch to us, and the fingers of the other hand on its ring from the side. */
  #setting(much: number) {
    const { body, tall } = this.#o;
    const h = this.#sends;
    const high = body.at("Spine2").y;
    this.#out(-0.11, high + 0.1, 0.2, h.at);
    this.#way(0.42, 0.9, 0.05, h.along);
    this.#way(-0.2, 0.08, -0.97, h.palm);
    h.from = [0, 0, 0];
    this.#way(-0.9, -0.6, 0.9, h.elbow);
    // The forearm turns as far as the hand does, because the watch sits on it.
    this.#hands.hold(SENDS, h, much, 1);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(SENDS, f, [58 + i * 4, 78, 48], much);
    });
    this.#hands.lay(SENDS, [0.62, 0.3, 0.72], [0.55, -0.62, 0.55], much);
    body.group.updateMatrixWorld(true);
    this.watch.step(0);

    // The other hand comes from its own side. The thumb is below the ring and two fingers above it, and they go round
    // with it, and back for the next hold.
    const t = this.#turns;
    const swing = 20 * Math.sin(this.#turned * 0.5 * Math.PI) * DEG;
    const { at, out } = this.watch;
    const flat = this.#way(-1, 0.3, 0, v1);
    flat.addScaledVector(out, -flat.dot(out)).normalize();
    t.at
      .copy(at)
      .addScaledVector(flat, -0.012 * tall)
      .addScaledVector(out, -0.003 * tall);
    t.along.copy(flat).addScaledVector(out, -0.12);
    t.palm.copy(out).negate().addScaledVector(flat, -0.12).applyAxisAngle(flat, swing);
    t.from = [0.128, 0.012, 0.045];
    this.#way(0.7, -0.8, -0.3, t.elbow);
    this.#hands.hold(TURNS, t, much);
    this.#hands.bend(TURNS, "Index", [30, 44, 24], much, 6);
    this.#hands.bend(TURNS, "Middle", [38, 48, 28], much);
    this.#hands.bend(TURNS, "Ring", [66, 74, 44], much);
    this.#hands.bend(TURNS, "Pinky", [74, 80, 48], much);
    this.#hands.lay(TURNS, [0.62, 0.1, 0.78], [0.9, -0.05, 0.42], much);
  }

  /** The arm straight at the place, the hand open like a wall, and the ray out of its middle. */
  #beaming(much: number) {
    const { body, tall } = this.#o;
    const h = this.#sends;
    const from = body.joint(`${SENDS}Arm`).getWorldPosition(new Vector3());
    const way = v1.copy(this.#aim).sub(from).normalize();
    const back = this.#o.calm() || !this.ray.there ? 0 : 0.006 * Math.sin(this.#time * 53);
    h.at.copy(from).addScaledVector(way, (0.475 + back) * tall);
    const up = v2.set(0, 1, 0).addScaledVector(way, -way.y).normalize();
    h.along.copy(up).addScaledVector(way, 0.22);
    h.palm.copy(way).addScaledVector(up, -0.22);
    h.from = [0.074, 0, 0.016];
    this.#way(-0.6, -0.9, -0.2, h.elbow);
    this.#hands.hold(SENDS, h, much);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(SENDS, f, [5, 9, 7], much, [9, 2, -5, -13][i]);
    });
    this.#hands.lay(SENDS, [0.42, 0.88, 0.2], [0.6, 0.78, 0.15], much);
    this.ray.from.copy(h.at).addScaledVector(way, 0.035 * tall);
    this.ray.to.copy(this.#aim);
    // The other hand holds the forearm still, under the watch.
    const t = this.#turns;
    const fore = body.joint(`${SENDS}ForeArm`).getWorldPosition(v2);
    const wrist = body.joint(`${SENDS}Hand`).getWorldPosition(v3);
    const arm = wrist.clone().sub(fore).normalize();
    t.at.copy(wrist).addScaledVector(arm, -0.085 * tall);
    this.#way(-1, 0.1, 0.1, t.along);
    t.along.addScaledVector(arm, -t.along.dot(arm)).normalize();
    t.palm.crossVectors(t.along, arm);
    if (t.palm.y < 0) t.palm.negate();
    t.from = [0.07, 0, 0.05];
    this.#way(0.7, -0.8, 0, t.elbow);
    this.#hands.hold(TURNS, t, much);
    FINGERS.forEach((f) => {
      this.#hands.bend(TURNS, f, [34, 48, 30], much);
    });
    this.#hands.lay(TURNS, [0.3, 0.6, 0.75], [0.6, 0.2, 0.8], much);
  }

  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
    this.watch.dispose();
    this.ray.dispose();
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
