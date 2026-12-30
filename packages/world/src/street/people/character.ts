import { Group, Vector3 } from "three";
import type { Body } from "./body";
import { Energy, type Target } from "./energy";
import { ease, Motion } from "./motion";
import type { Paint } from "./paint";

/** Where a character is and how it goes, at one moment. */
export interface Going {
  x: number;
  y: number;
  z: number;
  /** Which way it faces: 0 is towards us. */
  facing: number;
  /** Metres and radians a second. */
  speed: number;
  turn: number;
}
/** How the picture is held now, for what is drawn in the air. */
export interface View {
  /** Pixels of the canvas for a metre, at a distance of one metre. */
  pixels: number;
  /** A small picture gets a bigger drawing. */
  upright: boolean;
}

/** When each part of an answer ends, in seconds: turning to us, drawing, holding, pushing, flying. */
const SEND = [0.24, 1.0, 1.12, 1.34, 1.84] as const;
const TOUCH = [0.2, 0.62] as const;
/** A little bigger than life, so that a small screen shows who it is. */
const TALL = 1.18;
/** Which way it faces while it draws or waits: to us, and a little to its right hand. */
const TO_US = -0.5;

/** An answer on its way: to whom, for how long already, and how many of its sounds were heard. */
interface Act {
  kind: "send" | "touch";
  t: number;
  target: Target;
  done(): void;
  heard: number;
}

/** A character that lives in the street: its body, how it moves, and the energy it sends. */
export class Character {
  readonly group = new Group();
  /** Which way it wants to face now, or null when that is up to where it goes. */
  wants: number | null = null;
  /** What is heard: a shoe, the drawing, the push and the landing. */
  onSound?: (name: "step" | "draw" | "throw" | "hit") => void;
  #body: Body;
  #motion: Motion;
  #energy: Energy;
  #asked: () => boolean;
  #act: Act | null = null;
  #wave = 9;
  #glad = 9;
  #still = 0;

  constructor(body: Body, paint: Paint, calm: () => boolean) {
    this.#body = body;
    body.group.scale.setScalar(TALL);
    this.#motion = new Motion(body, TALL);
    this.#motion.onStep = () => this.onSound?.("step");
    this.#energy = new Energy(paint, calm);
    this.#asked = calm;
    this.group.add(body.group, this.#energy.group);
  }

  /** Less motion was asked for. */
  get #calm() {
    return this.#asked();
  }

  /** Draws the shape of a thing in the air and sends it there. Ends when it lands. */
  send(target: Target): Promise<void> {
    return this.#start("send", target);
  }
  /** Raises a hand to a thing that it stands next to, and the light runs around it. */
  touch(target: Target): Promise<void> {
    return this.#start("touch", target);
  }
  #start(kind: "send" | "touch", target: Target) {
    this.#act?.done();
    return new Promise<void>((done) => {
      this.#act = { kind, t: 0, target, done, heard: 0 };
    });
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
    if (this.#act) reach = this.#acting(dt, go, view);
    else if (this.#wave < 2.2) reach = this.#waving(go);
    else {
      this.#energy.hide();
      // Standing around, it turns to whoever plays.
      if (this.#still > 0.45) this.wants = TO_US;
    }
    const ahead = angle(-go.facing);
    m.mood.look = go.speed < 0.3 && Math.abs(ahead) < 1.3 ? [(ahead * 180) / Math.PI, 2] : null;
    m.reach.much += (reach - m.reach.much) * (1 - Math.exp(-dt * 16));
    if (m.reach.much < 0.01) m.reach.much = 0;
    m.update(dt, go.speed, go.turn);
    this.#energy.step(dt, view.pixels * 0.16);
    this.#body.glow(this.#lamp, this.#energy.power * (this.#calm ? 0.12 : 0.2));
  }
  #lamp = new Vector3();

  #waving(go: Going): number {
    const m = this.#motion;
    this.wants = 0;
    const t = this.#wave;
    m.reach.open = 1;
    // Up beside the head, on the side of its right hand.
    const side = -0.42 + (this.#calm ? 0 : 0.1 * Math.sin(t * 9));
    m.reach.to.set(
      go.x + side * Math.cos(go.facing) + 0.16 * Math.sin(go.facing),
      go.y + 1.66 * TALL,
      go.z - side * Math.sin(go.facing) + 0.16 * Math.cos(go.facing),
    );
    return ease(0, 0.3, t) * (1 - ease(1.8, 2.2, t));
  }

  /** Each sound of an answer once, in its order. */
  #hear(...names: ("draw" | "throw" | "hit")[]) {
    const a = this.#act as Act;
    for (const name of names.slice(a.heard)) this.onSound?.(name);
    const all = a.heard >= names.length;
    a.heard = Math.max(a.heard, names.length);
    return !all;
  }

  #acting(dt: number, go: Going, view: View): number {
    const a = this.#act as Act;
    a.t += dt;
    return a.kind === "send" ? this.#sending(dt, a.t, go, view) : this.#touching(a.t);
  }

  #sending(dt: number, t: number, go: Going, view: View): number {
    const a = this.#act as Act;
    const [turned, drawn, held, pushed, there] = SEND;
    const { points, at } = a.target;
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const box = { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    const size = (view.upright ? 1.5 : 1.3) / Math.max(box.w, box.h * 1.1);
    const middle = v1.set(
      (Math.max(...xs) + Math.min(...xs)) / 2,
      (Math.max(...ys) + Math.min(...ys)) / 2,
      0,
    );
    // Beside it, on the side of its right hand and a little nearer to us, so the body doesn't hide it.
    const beside = v2.set(
      go.x - 0.4 - (box.w * size) / 2 - middle.x * size,
      go.y + (view.upright ? 1.45 : 2.48) - middle.y * size,
      go.z + 0.3,
    );
    const m = this.#motion;
    const wide = view.upright ? 0.034 : 0.026;
    m.reach.open = 0;
    m.mood.focus = 0.7 * (1 - ease(held, pushed, t));
    m.mood.lift = this.#calm ? 0 : ease(0.1, 0.5, t) * (1 - ease(pushed, there, t));
    if (t < held) {
      this.wants = TO_US;
      const n = points.length;
      const share = Math.min(n, Math.max(0, (t - turned) / (drawn - turned)) * n);
      Energy.head(points, share, v3).multiplyScalar(size).add(beside);
      if (share > 0) {
        this.#hear("draw");
        this.#energy.draw(points, beside, size, wide, share, ease(drawn, held, t) * 0.8);
        if (Math.random() < dt * 60) this.#energy.spark(v3, 0.6);
      } else this.#energy.hide();
      m.reach.to.copy(v3);
      this.#lamp.copy(v3);
      return ease(0.02, turned, t);
    }
    const from = beside;
    this.wants = Math.atan2(at.x - go.x, at.z - go.z);
    if (t < pushed) {
      this.#hear("draw", "throw");
      // A short pull back, and a push with the open hand.
      const k = ease(held, pushed, t);
      const pull = this.#calm ? 0 : 0.16 * Math.sin(k * Math.PI);
      this.#energy.draw(
        points,
        v3.copy(from).setZ(from.z + pull),
        size,
        wide * (1 + 0.5 * k),
        points.length,
        0.8,
      );
      m.reach.open = k;
      this.#lamp.copy(from);
      const f = go.facing;
      m.reach.to.set(
        go.x + 0.6 * Math.sin(f) - 0.2 * Math.cos(f),
        go.y + 1.35 * TALL,
        go.z + 0.6 * Math.cos(f) + 0.2 * Math.sin(f),
      );
      return 1;
    }
    m.reach.open = 1;
    m.reach.to.copy(at).setY(at.y + 1);
    if (t < there) {
      const k = (t - pushed) / (there - pushed);
      const e = k * k * (1.6 - 0.6 * k);
      const place = (x: number, out: Vector3) => {
        out.copy(from).lerp(at, x);
        out.y += this.#calm ? 0 : Math.sin(x * Math.PI) * 0.5;
        return out;
      };
      const s = (x: number) => size + (1 - size) * x;
      this.#energy.draw(points, place(e, v3), s(e), wide + (0.075 - wide) * e, points.length, 0.8);
      const steps = [e - 0.12, e - 0.26]
        .filter((x) => x > 0)
        .map((x) => ({ at: place(x, new Vector3()), size: s(x), wide: wide + (0.075 - wide) * x }));
      this.#energy.follow(points, steps);
      this.#lamp.copy(v3);
      return 1;
    }
    if (this.#hear("draw", "throw", "hit")) {
      this.#energy.land(a.target);
      this.#lamp.copy(at);
      a.done();
    }
    if (t > there + 0.35) this.#act = null;
    return 1 - ease(there, there + 0.3, t);
  }

  #touching(t: number): number {
    const a = this.#act as Act;
    const { points, at } = a.target;
    const [up, around] = TOUCH;
    this.wants = Math.PI;
    const m = this.#motion;
    m.reach.open = 0;
    m.reach.to.copy(at).setY(at.y + 0.6);
    m.mood.lift = this.#calm ? 0 : 0.6 * ease(0, 0.3, t);
    if (t < up) return ease(0, up, t);
    if (t < around) {
      this.#hear("draw");
      const share = ((t - up) / (around - up)) * points.length;
      this.#energy.draw(points, at, 1, 0.075, share);
      Energy.head(points, share, this.#lamp).add(at);
      if (Math.random() < 0.7) this.#energy.spark(this.#lamp, 0.9);
      return 1;
    }
    if (this.#hear("draw", "hit")) {
      this.#energy.land(a.target);
      a.done();
    }
    if (t > around + 0.4) this.#act = null;
    return 1 - ease(around, around + 0.35, t);
  }

  dispose() {
    this.#act?.done();
    this.#act = null;
    this.#body.dispose();
    this.#energy.dispose();
  }
}
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
