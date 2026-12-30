import { Vector3 } from "three";
import { ease } from "../motion";
import { Light } from "./light";
import type { Going, Hands, Heard, Power, Target, View } from "./power";

/** When each part of an answer ends, in seconds: turning to us, drawing, holding, pushing, flying. */
const SEND = [0.24, 1.0, 1.12, 1.34, 1.84] as const;
const TOUCH = [0.2, 0.62] as const;
/** Which way it faces while it draws: to us, and a little to its right hand. */
const TO_US = -0.5;

/** An answer on its way: to what, for how long already, and how many of its sounds were heard. */
interface Act {
  kind: "send" | "touch";
  t: number;
  target: Target;
  done(): void;
  heard: number;
}

/** Draws the very shape of a thing in the air, in light, and pushes it there. From close, the light runs around the thing. */
export class Draw implements Power {
  readonly lamp = new Vector3();
  #hands: Hands;
  #light: Light;
  #act: Act | null = null;
  #facing = 0;

  constructor(hands: Hands) {
    this.#hands = hands;
    this.#light = new Light(hands.paint.inked, hands.color, hands.calm);
  }
  get group() {
    return this.#light.group;
  }
  get bright() {
    return this.#light.bright;
  }

  start(kind: "send" | "touch", target: Target) {
    this.#act?.done();
    return new Promise<void>((done) => {
      this.#act = { kind, t: 0, target, done, heard: 0 };
    });
  }
  act(dt: number, go: Going, view: View) {
    const a = this.#act;
    if (!a) {
      this.#light.hide();
      return null;
    }
    a.t += dt;
    const reach = a.kind === "send" ? this.#sending(dt, a.t, go, view) : this.#touching(dt, a.t);
    return { facing: this.#facing, reach };
  }
  step(dt: number) {
    this.#light.step(dt);
  }

  /** Each sound of an answer once, in its order. */
  #hear(...names: Heard[]) {
    const a = this.#act as Act;
    for (const name of names.slice(a.heard)) this.#hands.hear(name);
    const all = a.heard >= names.length;
    a.heard = Math.max(a.heard, names.length);
    return !all;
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
    // Beside it, on the side of its right hand and a little nearer to us, so the body doesn't hide it. On a narrow
    // picture there is no room beside it at the edge, so there it is over the head.
    const beside = v2.set(
      go.x - (view.upright ? 0.35 : 0.4 + (box.w * size) / 2) - middle.x * size,
      go.y + (view.upright ? 2.2 + (box.h * size) / 2 : 2.48) - middle.y * size,
      go.z + 0.3,
    );
    const m = this.#hands.motion;
    const wide = view.upright ? 0.034 : 0.026;
    m.reach.open = 0;
    m.mood.focus = 0.7 * (1 - ease(held, pushed, t));
    m.mood.lift = this.#hands.calm() ? 0 : ease(0.1, 0.5, t) * (1 - ease(pushed, there, t));
    if (t < held) {
      this.#facing = TO_US;
      const n = points.length;
      const share = Math.min(n, Math.max(0, (t - turned) / (drawn - turned)) * n);
      Light.head(points, share, v3).multiplyScalar(size).add(beside);
      if (share > 0) {
        this.#hear("draw");
        this.#light.draw(points, beside, size, wide, share, ease(drawn, held, t) * 0.8);
        this.#light.scatter(dt, points, beside, size, share);
      } else this.#light.hide();
      m.reach.to.copy(v3);
      this.lamp.copy(v3);
      return ease(0.02, turned, t);
    }
    const from = beside;
    this.#facing = Math.atan2(at.x - go.x, at.z - go.z);
    if (t < pushed) {
      this.#hear("draw", "throw");
      // A short pull back, and a push with the open hand.
      const k = ease(held, pushed, t);
      const pull = this.#hands.calm() ? 0 : 0.16 * Math.sin(k * Math.PI);
      this.#light.draw(
        points,
        v3.copy(from).setZ(from.z + pull),
        size,
        wide * (1 + 0.5 * k),
        points.length,
        0.8,
      );
      m.reach.open = k;
      this.lamp.copy(from);
      const f = go.facing;
      m.reach.to.set(
        go.x + 0.6 * Math.sin(f) - 0.2 * Math.cos(f),
        go.y + 1.35 * this.#hands.tall,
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
        out.y += this.#hands.calm() ? 0 : Math.sin(x * Math.PI) * 0.5;
        return out;
      };
      const s = (x: number) => size + (1 - size) * x;
      this.#light.draw(points, place(e, v3), s(e), wide + (0.075 - wide) * e, points.length, 0.8);
      const steps = [e - 0.12, e - 0.26]
        .filter((x) => x > 0)
        .map((x) => ({ at: place(x, new Vector3()), size: s(x), wide: wide + (0.075 - wide) * x }));
      this.#light.follow(dt, points, v3, steps);
      this.lamp.copy(v3);
      return 1;
    }
    if (this.#hear("draw", "throw", "hit")) {
      this.#light.land(a.target);
      this.lamp.copy(at);
      a.done();
    }
    if (t > there + 0.35) this.#act = null;
    return 1 - ease(there, there + 0.3, t);
  }

  #touching(dt: number, t: number): number {
    const a = this.#act as Act;
    const { points, at } = a.target;
    const [up, around] = TOUCH;
    this.#facing = Math.PI;
    const m = this.#hands.motion;
    m.reach.open = 0;
    m.reach.to.copy(at).setY(at.y + 0.6);
    m.mood.lift = this.#hands.calm() ? 0 : 0.6 * ease(0, 0.3, t);
    if (t < up) return ease(0, up, t);
    if (t < around) {
      this.#hear("draw");
      const share = ((t - up) / (around - up)) * points.length;
      this.#light.draw(points, at, 1, 0.075, share);
      Light.head(points, share, this.lamp).add(at);
      this.#light.scatter(dt, points, at, 1, share);
      return 1;
    }
    if (this.#hear("draw", "hit")) {
      this.#light.land(a.target);
      a.done();
    }
    if (t > around + 0.4) this.#act = null;
    return 1 - ease(around, around + 0.35, t);
  }

  dispose() {
    this.#act?.done();
    this.#act = null;
    this.#light.dispose();
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
