import { type Bend, ease } from "../motion";
import { type Act, Move, middleOf } from "../powers/move";
import type { Answer, Going, Hands, View } from "../powers/power";
import { type Cast, type Kind, PLAIN, plain, type Trick, V } from "./cast";

/** Nobody waits for an answer longer than this. What takes more time goes a little faster. */
const LONG = 2.4;
/** The powers that turn a little to us, so that one sees what the hands do. */
const TO_US = Math.PI + 0.45;

/** A power from the list of a character, sent to a thing in a street. It lands as the true shape, like the others. */
export class TrickMove extends Move {
  readonly #c: Cast;
  #trick?: Trick;

  constructor(hands: Hands, cast: Cast) {
    super(hands);
    this.#c = cast;
  }
  override step(dt: number) {
    super.step(dt);
    this.#c.kit.step(dt);
  }
  override rest() {
    super.rest();
    this.#c.kit.clear();
  }
  /** Which one the next answer is. */
  use(make: Kind) {
    this.#trick = new make();
    this.#c.begin();
  }
  protected override pose(bend: Bend) {
    if (this.#c.calm()) plain.pose(bend, this.#c);
    else this.#trick?.pose(bend, this.#c);
  }
  protected override hold() {
    if (!this.#c.calm()) this.#trick?.hold(this.#c);
  }

  override act(dt: number, go: Going, view: View) {
    // Also for what is poured, which is drawn after this.
    this.#c.upright = view.upright;
    return super.act(dt, go, view);
  }
  protected send(a: Act, dt: number, go: Going): Answer | null {
    const [c, trick] = [this.#c, this.#trick];
    c.kit.clear();
    if (!trick) return null;
    const calm = c.calm();
    const [hit, end] = calm ? [PLAIN, PLAIN + 0.5] : [trick.hit, trick.end];
    const pace = Math.max(1, hit / LONG);
    c.t = a.t * pace;
    c.u += dt * pace;
    c.held = false;
    c.ground = false;
    c.stand(go.x, go.y, go.z, go.facing);
    middleOf(a.target, c.to);
    const { at, points, turn = 0 } = a.target;
    // Out of the thing, and to its right as one looks at it.
    c.n.set(Math.sin(turn), 0, Math.cos(turn));
    c.edge = points.map(([x, y]) =>
      V(at.x + x * c.n.z, at.y + y, at.z - x * c.n.x).addScaledVector(c.n, 0.08),
    );
    // A sign may be seen from its back: then that is the side it lands on.
    if (V().subVectors(c.me, c.to).dot(c.n) < 0) {
      for (const e of c.edge) e.addScaledVector(c.n, -0.16);
      c.n.negate();
    }
    c.size = Math.max(...c.edge.map((e) => e.distanceTo(c.to)));
    c.bright = 0;

    const { mood } = c.motion;
    const there = c.t >= hit;
    mood.focus = there ? 0 : 0.7;
    if (there) mood.smile = 1;
    mood.lift = calm ? 0 : 0.5 * ease(0.1, 0.5, c.t) * (1 - ease(hit, hit + 0.3, c.t));
    if (calm) plain.draw(c);
    else trick.draw(c);
    if (there) {
      if (this.hear(a, "hit")) this.land(a);
    } else {
      this.lamp.copy(c.lamp);
      this.bright_ = c.bright;
    }
    if (c.t > end) {
      c.kit.clear();
      return null;
    }
    const facing = Math.atan2(c.to.x - go.x, c.to.z - go.z);
    return { facing: facing + (calm ? 0 : trick.us(c.t, c) * TO_US), reach: 0 };
  }
}
