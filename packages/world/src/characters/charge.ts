import { Group, Vector3 } from "three";
import type { Body } from "./body";
import { Dial } from "./dial";
import { type Bend, ease, type Motion, type Over } from "./motion";
import type { Paint } from "./paint";
import { Ray } from "./powers/ray";
import { Strokes } from "./powers/strokes";

/** Another power of a character that pours: see tricks/. */
export interface Pour {
  /** It is still seen, and it has got to its place. */
  readonly on: boolean;
  readonly there: boolean;
  /** The light that falls from it on the body. */
  readonly lamp: Vector3;
  readonly bright: number;
  /** The light has been poured, so it goes away. */
  end(): void;
  stop(): void;
  pose(bend: Bend): void;
  draw(dt: number, from: Vector3, facing: number, aim: Vector3, stands: boolean): void;
  hold(): void;
}

export interface ChargeOptions {
  body: Body;
  motion: Motion;
  tall: number;
  paint: Paint;
  color: string;
  calm(): boolean;
  /** The font of the number on the dial. */
  font?: string;
  /** Who helps this character, such as a robot. */
  helper?: Body;
  /** Who pours this time: another power of the character, or null for its own ray. */
  turn?(): Pour | null;
}

/**
 * Setting an amount of energy, and pouring exactly that much of it on a place in a steady ray. The number and the ray
 * are the same for everyone. What the body does meanwhile, and where the ray comes from, is up to each character: a file
 * in charges/. It moves the body over standing and running.
 */
export abstract class Charge implements Over {
  readonly group = new Group();
  readonly dial: Dial;
  readonly ray: Ray;
  /** How far the body is from where it stands, for who rides. */
  off: Vector3 | null = null;
  protected readonly o: ChargeOptions;
  /** Lines and balls of light, for a character that asks for them. */
  protected readonly strokes: Strokes | null;
  /** What is asked for. */
  #open = false;
  #to: Vector3 | null = null;
  #pour: Pour | null = null;
  /** How far the body is into setting and into pouring, from 0 to 1. */
  #opened = 0;
  #aimed = 0;
  /** Where it pours, softly. */
  protected readonly aim = new Vector3(0, 0.1, 3);
  /** What it pours on stands up from the ground, such as a pump, so nobody goes over it. */
  protected stands = false;
  #turn = 0;
  /** How many steps the ring was turned, softly, and how full it is. */
  protected turned = 0;
  protected share = 0;
  #full = 0;
  protected time = 0;

  constructor(o: ChargeOptions, lines = 0) {
    this.o = o;
    this.dial = new Dial(o.tall, o.paint.inked, o.color, o.font);
    this.ray = new Ray(o.paint.inked, o.color, o.calm);
    this.strokes = lines ? new Strokes(o.paint.inked, o.color, o.calm, lines, 2) : null;
    this.group.add(this.ray.group, this.dial.mesh);
    if (this.strokes) this.group.add(this.strokes.group);
    o.motion.over = this;
  }

  /** Gets ready to set an amount and opens the dial, or closes it. */
  set(open: boolean) {
    this.#open = open;
    if (open) this.#to = null;
  }
  /** What stands on the dial: how many steps it was turned, how full it is, and the number. */
  amount(steps: number, share: number, text: string) {
    this.#turn = steps;
    this.#full = share;
    this.dial.set(this.turned / 24, share, text);
  }
  /**
   * Pours on a place in the world, for as long as it isn't called again with null. The place may move. `stands`: it
   * isn't a place on the ground, and one doesn't go over it. `own`: it has to be exact, so it is the ray.
   */
  beam(to: Vector3 | null, stands = false, own = false) {
    if (to && !this.#to) {
      this.#pour?.stop();
      this.#pour = own ? null : (this.o.turn?.() ?? null);
    } else if (!to) this.#pour?.end();
    this.#to = to;
    if (to) this.stands = stands;
    if (to) this.#open = false;
  }
  /** Which way to face for it, or null when any way will do. */
  facing(from: Vector3): number | null {
    if (this.#to)
      return Math.atan2(this.#to.x - from.x, this.#to.z - from.z) + (this.#pour ? 0 : this.beside);
    return this.#open ? this.shows : null;
  }
  /** How far to the side it stands while it pours, and which way it faces while it sets: 0 is to us. */
  protected readonly beside: number = 0;
  protected readonly shows: number = 0;
  /** Busy with the amount or with the ray. */
  get busy() {
    return this.#opened > 0.02 || this.#aimed > 0.02 || !!this.#pour?.on;
  }
  /** Until there is something to set or to pour, it just stands. */
  get ease() {
    return this.busy ? 0 : 1;
  }
  /** The light has got to its place. */
  get there() {
    return this.#pour ? this.#pour.there : this.ray.there;
  }
  /** The light that falls on the body: from where, and how much of it. */
  get shine() {
    const p = this.#pour;
    return p?.on ? { from: p.lamp, much: p.bright } : this.ray;
  }

  pose(bend: Bend, dt: number) {
    this.time += dt;
    const go = (a: number, to: number, up: number, down: number) =>
      to > a ? Math.min(to, a + dt / up) : Math.max(to, a - dt / down);
    this.#opened = go(this.#opened, this.#open ? 1 : 0, 0.32, 0.26);
    this.#aimed = go(this.#aimed, this.#to && !this.#pour ? 1 : 0, 0.24, 0.3);
    this.turned += (this.#turn - this.turned) * (1 - Math.exp(-dt * 18));
    this.share += (this.#full - this.share) * (1 - Math.exp(-dt * 14));
    if (this.#to) this.aim.lerp(this.#to, this.#aimed < 0.3 ? 1 : 1 - Math.exp(-dt * 20));
    const w = ease(0, 1, this.#opened);
    const a = ease(0, 1, this.#aimed);
    const { calm, motion } = this.o;
    const { mood } = motion;
    mood.focus = Math.max(mood.focus, 0.45 * w, 0.8 * a);
    mood.lift = Math.max(mood.lift, calm() ? 0 : 0.55 * a);
    this.setting(bend, w);
    this.pouring(bend, a);
    this.#pour?.pose(bend);
  }
  hold(dt: number) {
    const w = ease(0, 1, this.#opened);
    const a = ease(0, 1, this.#aimed);
    this.strokes?.clear();
    this.place(w, a, dt);
    const { group } = this.o.body;
    this.#pour?.draw(dt, group.position, group.rotation.y, this.aim, this.stands);
    this.#pour?.hold();
    if (!this.#to && this.#pour && !this.#pour.on) this.#pour = null;
    this.dial.open = w;
    this.dial.step(dt);
    this.ray.to.copy(this.aim);
    const on = this.#to && !this.#pour && this.#aimed > 0.85 && this.ready ? 1 : 0;
    this.ray.much += (on - this.ray.much) * (1 - Math.exp(-dt * 26));
    this.ray.step(dt);
    this.strokes?.step(dt);
  }
  /** Whether the ray may begin. */
  protected get ready() {
    return true;
  }

  /** Bends the body, by so much, while the amount is set and while it pours. */
  protected abstract setting(bend: Bend, much: number): void;
  protected abstract pouring(bend: Bend, much: number): void;
  /** Once the body stands: the hands, the light, where the dial belongs and where the ray comes from. */
  protected abstract place(set: number, pour: number, dt: number): void;

  /** From the resting body to the world: a place, and a direction. */
  protected out(x: number, y: number, z: number, v: Vector3) {
    return this.o.body.group.localToWorld(v.set(x, y, z));
  }
  protected way(x: number, y: number, z: number, v: Vector3) {
    return v.set(x, y, z).transformDirection(this.o.body.group.matrixWorld);
  }
  dispose() {
    this.#pour?.stop();
    if (this.o.motion.over === this) this.o.motion.over = null;
    this.dial.dispose();
    this.ray.dispose();
    this.strokes?.dispose();
  }
}
