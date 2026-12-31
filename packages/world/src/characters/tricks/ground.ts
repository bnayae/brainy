import { Vector3 } from "three";
import type { Pour } from "../charge";
import type { Bend } from "../motion";
import { type Cast, type Kind, plain, type Trick, V } from "./cast";

/** The ray of everyone is there by now, and so is every power. Then it stays until all of the light was poured. */
const SOON = 1.12;
/** The ring on the ground, or on what stands there, that a power is used on. */
const [WIDE, STANDS] = [0.55, 0.4];
const CORNERS = 16;
const UP = new Vector3(0, 1, 0);

/** Another power of a character, in the place where amounts of light are poured: it goes there, and stays. */
export class TrickPour implements Pour {
  readonly #c: Cast;
  #trick: Trick | null = null;
  #held = false;

  constructor(cast: Cast) {
    this.#c = cast;
  }
  get on() {
    return !!this.#trick;
  }
  get there() {
    return !!this.#trick && this.#c.t >= this.#hit;
  }
  get lamp() {
    return this.#c.lamp;
  }
  get bright() {
    return this.#trick ? this.#c.bright : 0;
  }
  get #hit() {
    return this.#c.calm() ? 0.6 : (this.#trick?.hit ?? 0);
  }

  use(make: Kind) {
    this.stop();
    this.#trick = new make();
    this.#held = true;
    this.#c.begin();
  }
  end() {
    this.#held = false;
  }
  stop() {
    if (!this.#trick) return;
    this.#trick = null;
    this.#held = false;
    this.#c.bright = 0;
    this.#c.kit.clear();
  }

  pose(bend: Bend) {
    if (!this.#trick) return;
    const { mood } = this.#c.motion;
    mood.focus = Math.max(mood.focus, this.#held ? 0.7 : 0);
    if (this.#c.calm()) plain.pose(bend, this.#c, this.#held ? 9 : this.#hit);
    else this.#trick?.pose(bend, this.#c);
  }
  draw(dt: number, from: Vector3, facing: number, aim: Vector3, stands: boolean) {
    const [c, trick, hit] = [this.#c, this.#trick, this.#hit];
    if (!trick) return;
    c.kit.clear();
    c.u += dt;
    // Let go before it was there: the rest of the way is skipped.
    if (!this.#held) c.t = c.t < hit ? hit : c.t + dt * 1.5;
    else if (c.t < hit) c.t = Math.min(hit, c.t + dt * Math.max(1, hit / SOON));
    c.held = this.#held;
    c.ground = true;
    c.stand(from.x, from.y, from.z, facing);
    c.to.copy(aim);
    if (stands) c.n.copy(c.me).sub(c.to).setY(0).normalize();
    else c.n.copy(UP);
    const across = stands ? V().crossVectors(UP, c.n) : V(1, 0, 0);
    const up = stands ? UP : V(0, 0, -1);
    c.size = stands ? STANDS : WIDE;
    c.edge = Array.from({ length: CORNERS }, (_, i) => {
      const a = (i / CORNERS) * Math.PI * 2;
      return V()
        .copy(c.to)
        .addScaledVector(across, Math.cos(a) * c.size)
        .addScaledVector(up, Math.sin(a) * c.size);
    });
    c.bright = 0;
    if (c.calm()) plain.draw(c, hit);
    else trick.draw(c);
    if (c.t > (c.calm() ? hit + 0.4 : trick.end)) this.stop();
  }
  hold() {
    if (this.#trick && !this.#c.calm()) this.#trick.hold(this.#c);
    this.#c.keep();
  }
}
