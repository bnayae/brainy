import { Group } from "three";
import type { Body } from "./body";
import { Charge } from "./charge";
import type { Character as Listed } from "./list";
import { ease, Motion } from "./motion";
import type { Paint } from "./paint";
import { type Going, type Power, powers, type Target, type View } from "./powers";

/** A little bigger than life, so that a small screen shows who it is. */
const TALL = 1.18;
/** Which way it faces while it waits: to us, and a little to its right hand. */
const TO_US = -0.5;

/** A character that lives in the street: its body, how it moves, and its own power. */
export class Player {
  readonly group = new Group();
  /** Which way it wants to face now, or null when that is up to where it goes. */
  wants: number | null = null;
  /** What is heard: a shoe, the drawing, the push and the landing. */
  onSound?: (name: "step" | "draw" | "throw" | "hit") => void;
  #body: Body;
  #motion: Motion;
  #power: Power;
  #calm: () => boolean;
  #wave = 9;
  #glad = 9;
  #still = 0;
  #charge: Charge | null = null;
  #paint: Paint;
  #color: string;

  constructor(body: Body, { kind, color }: Listed["power"], paint: Paint, calm: () => boolean) {
    this.#paint = paint;
    this.#color = color;
    this.#body = body;
    this.#calm = calm;
    body.group.scale.setScalar(TALL);
    const motion = new Motion(body, TALL);
    motion.onStep = () => this.onSound?.("step");
    this.#motion = motion;
    const hear = (name: "draw" | "throw" | "hit") => this.onSound?.(name);
    this.#power = new powers[kind]({ motion, paint, color, tall: TALL, calm, hear });
    this.group.add(body.group, this.#power.group);
  }

  /** Sends its power to a thing from where it stands. Ends when it lands. */
  send(target: Target): Promise<void> {
    return this.#power.start("send", target);
  }
  /** Uses it on a thing that it stands next to. */
  touch(target: Target): Promise<void> {
    return this.#power.start("touch", target);
  }
  /** Setting an amount on the watch, and beaming it in a steady ray. The watch is on the wrist once this was asked for. */
  charge(font?: string): Charge {
    if (!this.#charge) {
      const [body, motion, tall] = [this.#body, this.#motion, TALL];
      this.#charge = new Charge({
        body,
        motion,
        tall,
        paint: this.#paint,
        color: this.#color,
        calm: this.#calm,
        font,
      });
      this.group.add(this.#charge.group);
    }
    return this.#charge;
  }
  cheer() {
    this.#wave = 0;
    this.#glad = 0;
  }
  /** A smile. */
  glad() {
    this.#glad = 0;
  }

  move(dt: number, go: Going, view: View) {
    const { group } = this.#body;
    group.position.set(go.x, go.y, go.z);
    group.rotation.y = go.facing;
    group.updateMatrixWorld(true);
    const m = this.#motion;
    this.#still = go.speed > 0.3 ? 0 : this.#still + dt;
    this.#wave += dt;
    this.#glad += dt;
    m.mood.smile = this.#glad < 2.6 ? 1 : 0;
    m.mood.focus = 0;
    m.mood.wide = 0;
    m.mood.lift = 0;
    this.wants = null;
    let reach = 0;
    const answer = this.#power.act(dt, go, view);
    if (answer) {
      this.wants = answer.facing;
      reach = answer.reach;
    } else if (this.#charge?.busy || this.#charge?.facing(group.position) != null) {
      this.wants = this.#charge?.facing(group.position) ?? null;
    } else if (this.#wave < 2.2) reach = this.#waving(go);
    // Standing around, it turns to whoever plays.
    else if (this.#still > 0.45) this.wants = TO_US;
    const ahead = angle(-go.facing);
    m.mood.look = go.speed < 0.3 && Math.abs(ahead) < 1.3 ? [(ahead * 180) / Math.PI, 2] : null;
    m.reach.much += (reach - m.reach.much) * (1 - Math.exp(-dt * 16));
    if (m.reach.much < 0.01) m.reach.much = 0;
    m.update(dt, go.speed, go.turn);
    this.#power.step(dt);
    const ray = this.#charge?.ray;
    const calm = this.#calm() ? 0.12 : 0.2;
    if (ray && ray.much > 0.02) this.#body.glow(ray.from, ray.much * calm);
    else this.#body.glow(this.#power.lamp, this.#power.bright * calm);
  }

  #waving(go: Going): number {
    const m = this.#motion;
    this.wants = 0;
    const t = this.#wave;
    m.reach.open = 1;
    // Up beside the head, on the side of its right hand.
    const side = -0.42 + (this.#calm() ? 0 : 0.1 * Math.sin(t * 9));
    m.reach.to.set(
      go.x + side * Math.cos(go.facing) + 0.16 * Math.sin(go.facing),
      go.y + 1.66 * TALL,
      go.z - side * Math.sin(go.facing) + 0.16 * Math.cos(go.facing),
    );
    return ease(0, 0.3, t) * (1 - ease(1.8, 2.2, t));
  }

  dispose() {
    this.#charge?.dispose();
    this.#power.dispose();
    this.#body.dispose();
  }
}
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
