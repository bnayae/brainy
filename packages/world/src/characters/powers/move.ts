import { Group, Vector3 } from "three";
import { type Bend, ease, type Over } from "../motion";
import { Light } from "./light";
import type { Answer, Going, Hands, Heard, Power, Target, View } from "./power";
import { Strokes } from "./strokes";

/** From close: the hand gets up, and the light has run around the thing. */
const TOUCH = [0.2, 0.62] as const;

/** An answer on its way: to what, for how long already, and how many of its sounds were heard. */
export interface Act {
  kind: "send" | "touch";
  t: number;
  target: Target;
  /** Where it began. */
  from: Going | null;
  done(): void;
  heard: number;
}

/**
 * What the moves have in common: an answer that goes on by itself, lands as the true shape of the thing, and has its
 * sounds. A move only says what happens in the air and what the body does.
 */
export abstract class Move implements Power {
  readonly group = new Group();
  readonly lamp = new Vector3();
  protected readonly hands: Hands;
  protected readonly light: Light;
  /** Lines and balls of light, for a move that asks for them. */
  protected readonly air: Strokes | null;
  protected bright_ = 0;
  /** How open the hand is that touches. */
  protected palm = 0;
  /** The arm that sends nothing hangs freely. */
  protected free = false;
  #act: Act | null = null;
  #over: Over;
  #before: Over | null = null;

  constructor(hands: Hands, lines = 0) {
    this.hands = hands;
    this.light = new Light(hands.paint.inked, hands.color, hands.calm);
    this.air = lines ? new Strokes(hands.paint.inked, hands.color, hands.calm, lines, 2) : null;
    this.group.add(this.light.group);
    if (this.air) this.group.add(this.air.group);
    const free = () => this.free || this.#act?.kind === "touch";
    this.#over = {
      get ease() {
        return free() ? 1 : 0;
      },
      pose: (bend) => {
        const a = this.#act;
        if (!a) return;
        if (a.kind === "send") this.pose(bend, a.t);
        else this.lean(bend, a.t);
      },
      hold: () => {
        const a = this.#act;
        if (a?.kind === "send") this.hold(a.t);
      },
    };
  }
  get bright() {
    return Math.max(this.light.bright, this.bright_);
  }

  start(kind: "send" | "touch", target: Target) {
    this.#act?.done();
    if (!this.#act) {
      this.#before = this.hands.motion.over;
      this.hands.motion.over = this.#over;
    }
    return new Promise<void>((done) => {
      this.#act = { kind, t: 0, target, from: null, done, heard: 0 };
      this.began(kind);
    });
  }
  rest() {
    if (!this.#act) return;
    this.#act.done();
    this.#end();
    this.air?.clear();
    this.bright_ = 0;
    this.light.hide();
  }
  act(dt: number, go: Going, view: View): Answer | null {
    this.air?.clear();
    this.bright_ = 0;
    const a = this.#act;
    if (!a) {
      this.light.hide();
      return null;
    }
    a.t += dt;
    a.from ??= { ...go };
    const answer = a.kind === "send" ? this.send(a, dt, go, view) : this.touch(a, dt);
    if (!answer) this.#end();
    return answer;
  }
  step(dt: number) {
    this.light.step(dt);
    this.air?.step(dt);
  }

  /** One frame of an answer from far. Null when it is over. */
  protected abstract send(a: Act, dt: number, go: Going, view: View): Answer | null;
  /** What the body does meanwhile, over standing. */
  protected pose(_bend: Bend, _t: number) {}
  /** Where the hands go, once the body stands. */
  protected hold(_t: number) {}
  /** And what it does next to a thing that it touches. */
  protected lean(_bend: Bend, _t: number) {}
  protected began(_kind: Act["kind"]) {}

  /** It is there: the shape itself shines on the thing. */
  protected land(a: Act) {
    this.light.land(a.target);
    this.lamp.copy(a.target.at);
    a.done();
  }
  /** Each sound of an answer once, in its order. True when there was a new one. */
  protected hear(a: Act, ...names: Heard[]) {
    for (const name of names.slice(a.heard)) this.hands.hear(name);
    const fresh = a.heard < names.length;
    a.heard = Math.max(a.heard, names.length);
    return fresh;
  }

  /** The light runs around the thing, from the hand. */
  protected touch(a: Act, dt: number): Answer | null {
    const { t } = a;
    const { points, at } = a.target;
    const [up, around] = TOUCH;
    const facing = Math.PI;
    const m = this.hands.motion;
    m.reach.open = this.palm;
    m.reach.to.copy(at).setY(at.y + 0.6);
    m.mood.lift = this.hands.calm() ? 0 : 0.6 * ease(0, 0.3, t);
    if (t < up) return { facing, reach: ease(0, up, t) };
    if (t < around) {
      this.hear(a, "draw");
      const share = ((t - up) / (around - up)) * points.length;
      this.light.draw(points, at, 1, 0.075, share);
      Light.head(points, share, this.lamp).add(at);
      this.light.scatter(dt, points, at, 1, share);
      return { facing, reach: 1 };
    }
    if (this.hear(a, "draw", "hit")) this.land(a);
    if (t > around + 0.4) return null;
    return { facing, reach: 1 - ease(around, around + 0.35, t) };
  }

  #end() {
    this.#act = null;
    const { motion } = this.hands;
    if (motion.over === this.#over) motion.over = this.#before;
    this.#before = null;
  }
  dispose() {
    this.#act?.done();
    this.#end();
    this.light.dispose();
    this.air?.dispose();
  }
}

/** The middle of a thing, in the world. */
export function middleOf({ points, at }: Target, out: Vector3) {
  let [x, y] = [0, 0];
  for (const p of points) {
    x += p[0] / points.length;
    y += p[1] / points.length;
  }
  return out.set(at.x + x, at.y + y, at.z + 0.1);
}
