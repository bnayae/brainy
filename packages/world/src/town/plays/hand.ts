import * as T from "three";
import { Carry, type Load, newLoad } from "../../characters/carry";
import type { PlayOptions } from "./play";

/** Where the right hand holds it, as whoever plays sees it: to their left, up, and ahead. Beside them, so one sees it. */
const SIDE = [-0.52, 1.2, 0.34] as const;

/** Something with a ring or a handle that whoever plays carries around in the right hand. Nothing floats beside them. */
export class InHand {
  readonly #over: PlayOptions["over"];
  readonly #load: Load = newLoad();
  #carry: Carry | null = null;
  readonly #at = new T.Vector3();

  constructor(over: PlayOptions["over"]) {
    this.#over = over;
    Object.assign(this.#load.hands.Right, { palm: [0, -1, 0], rod: [1, 0, 0], round: 0.03 });
  }
  /** One picture on. Gives where the hand holds it, in the street, or null when it holds nothing. */
  step(dt: number, holds: boolean): T.Vector3 | null {
    const { Right } = this.#load.hands;
    if (holds && !this.#carry)
      this.#over?.((o) => {
        this.#carry = new Carry(o, this.#load);
        return this.#carry;
      });
    if (!this.#carry) return null;
    Right.much += ((holds ? 1 : 0) - Right.much) * (1 - Math.exp(-dt * 11));
    this.#carry.out(SIDE, this.#at);
    Right.at.copy(this.#at);
    if (holds) return this.#at;
    // The arm hangs again before the body is let go.
    if (Right.much < 0.03) this.drop();
    return null;
  }
  drop() {
    if (!this.#carry) return;
    this.#load.hands.Right.much = 0;
    this.#carry = null;
    this.#over?.(null);
  }
}
