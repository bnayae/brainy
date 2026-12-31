import { Vector3 } from "three";
import { Charge, type ChargeOptions } from "../charge";
import { type Bend, clamp, ease } from "../motion";
import { Board } from "../powers/board";

const UP = new Vector3(0, 1, 0);
/** How high the board floats while the amount is set, and how it rides: over the place, and a little behind it. */
const FLOATS = 0.17;
const OVER = 1.15;
const BEHIND = 0.95;
/** How far from something that stands up she stops, and how high she is then. */
const BEFORE = 4.6;
const BY = 0.95;

/** The surfer: the edge of her board fills up with light, and then she rides over the place and pours it from under the board. */
export class BoardCharge extends Charge {
  #board = new Board();
  #off = new Vector3();
  #was = new Vector3();
  #speed = 0;
  #rides = 0;
  protected override readonly shows = 0.5;

  constructor(o: ChargeOptions) {
    super(o, 5);
  }
  protected setting(bend: Bend, w: number) {
    const s = this.o.calm() ? 0 : Math.sin(this.time * 2.6);
    this.#stands(bend, w * 0.55, s);
    bend("Head", 10, 0, 0, w);
  }
  protected pouring(bend: Bend, a: number) {
    this.#stands(bend, a, clamp(this.#speed * 0.3, -1, 1));
    bend("Head", 16, 0, 0, a);
  }
  /** Sideways on the board, the knees soft and the arms out. */
  #stands(bend: Bend, k: number, sway: number) {
    bend("RightUpLeg", -34, 0, -13, k);
    bend("RightLeg", 58, 0, 0, k);
    bend("RightFoot", -20, 0, 8, k);
    bend("LeftUpLeg", -42, 0, 15, k);
    bend("LeftLeg", 64, 0, 0, k);
    bend("LeftFoot", -24, 0, -8, k);
    bend("Spine", 14, 0, 5 * sway, k);
    bend("LeftArm", -12, 0, 60 + 9 * sway, k);
    bend("RightArm", 14, 0, -56 + 9 * sway, k);
  }
  /** She goes there first, and then the light falls. */
  protected override get ready() {
    return this.o.calm() || this.#rides > 0.9;
  }
  protected place(w: number, a: number, dt: number) {
    const { body, calm } = this.o;
    const much = Math.max(w, a);
    const { position } = body.group;
    // Where she stands without the ride.
    const home = v1.copy(position).sub(this.#off);
    this.#was.copy(this.#off);
    const to = v2.set(0, FLOATS * much, 0);
    if (a > 0.05 && !calm()) {
      to.copy(this.aim).sub(home);
      if (this.stands) {
        const far = Math.hypot(to.x, to.z);
        to.multiplyScalar(Math.max(0, 1 - BEFORE / far)).setY(BY);
      } else to.add(v3.set(0, OVER, BEHIND));
      to.multiplyScalar(ease(0, 0.6, a));
    }
    this.#off.lerp(to, 1 - Math.exp(-dt * (a > 0.05 ? 7.5 : 6)));
    if (much < 0.01 && this.#off.length() < 0.02) this.#off.set(0, 0, 0);
    const far = this.#off.distanceTo(to);
    this.#rides = a > 0.05 ? clamp(1.35 - far, 0, 1) : 0;
    this.#speed = (this.#off.x - this.#was.x) / Math.max(dt, 1e-3);
    this.off = this.#off.lengthSq() > 0 ? this.#off : null;

    const board = this.#board;
    this.out(0, 0, 0, board.middle).y -= 0.02;
    this.dial.at.copy(board.middle);
    this.ray.from.copy(board.middle);
    board.open = this.off ? Math.max(much, clamp(this.#off.length() * 2, 0, 1)) : much;
    const { strokes: air } = this;
    if (!air || board.open < 0.01) return;
    // Along her feet: she stands sideways on it.
    this.way(1, 0, 0.1, board.way);
    board.lean = clamp(this.#speed * 0.12, -1, 1);
    board.draw(air, 0, a > w ? 1 : Math.min(0.999, this.share));
    if (a <= w && !calm()) {
      const k = (this.time * 0.8) % 1;
      air.ring(3, v3.copy(board.middle).setY(home.y + 0.03), UP, 0.3 + 0.6 * k, 0.014, w * (1 - k) * 0.8);
    }
    if (this.ray.much > 0.2) air.ball(0, board.middle, 0.24, a);
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
