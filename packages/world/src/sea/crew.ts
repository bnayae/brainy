import * as T from "three";
import type { Player } from "../characters/character";
import type { Bend } from "../characters/motion";
import type { Doing } from "../characters/strike";
import { clamp, soft } from "./paint";
import { FLOOR, SIZE, seated, sits } from "./sits";

/** A throw: the arm goes back, and then over the head. In seconds. */
const LONG = 0.75;
/** When the hand lets go, as a part of that. */
export const LETS_GO = 0.42 * LONG;

/** Who is in the boat: sits at the helm, leans against the boat when it leans, and throws. */
export class Crew {
  readonly group = new T.Group();
  #who: Player | null = null;
  #t = 0;
  #threw = 9;
  /** How much the boat leans, and how much one turns it. */
  lean = 0;
  helm = 0;
  /** Where one looks: degrees to the left, and down. */
  look: [number, number] = [0, 0];
  /** From 0, sitting, to 1, standing and waving. */
  glad = 0;

  constructor(at: readonly [number, number, number]) {
    this.group.position.set(at[0], FLOOR, at[2]);
    this.group.scale.setScalar(SIZE);
  }
  become(who: Player) {
    const old = this.#who;
    this.#who = who;
    who.group.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial && o.material.stencilWrite)
        o.visible = false;
    });
    this.group.add(who.group);
    who.over(({ body, motion }) => {
      const sits = this.#sits(body.at("Hips").y, () => {
        if (motion.over === sits) motion.over = null;
      });
      motion.over = sits;
      return sits;
    });
    old?.group.removeFromParent();
    old?.dispose();
  }
  #sits(high: number, over: () => void): Doing {
    const me = this;
    return {
      get seat() {
        return seated(high, 1 - soft(0, 1, me.glad));
      },
      ease: 1,
      get look() {
        return me.look;
      },
      pose: (bend) => this.#pose(bend),
      hold() {},
      dispose: over,
    };
  }
  #pose(bend: Bend) {
    const sit = 1 - soft(0, 1, this.glad);
    sits(bend, sit, this.#t, this.lean, this.helm);
    const k = this.#threw / LONG;
    if (k < 1) {
      const back = soft(0, 0.28, k) * (1 - soft(0.28, 0.46, k));
      const over = soft(0.28, 0.5, k) * (1 - soft(0.62, 1, k));
      bend("RightArm", 34 * back - 118 * over, 0, 26 * back);
      bend("RightForeArm", -40 * back + 34 * over, 0, 0);
      bend("Spine1", 9 * over - 7 * back, -14 * back + 12 * over, 0);
    }
    if (this.glad > 0) {
      const w = soft(0.3, 1, this.glad);
      bend("RightArm", -120, 0, 20 + 14 * Math.sin(this.#t * 8), w);
      bend("LeftArm", -112, 0, -20 - 14 * Math.sin(this.#t * 8 + 1), w);
    }
  }
  throws() {
    this.#threw = 0;
  }
  /** Where the hand is that throws, in the world. */
  hand(out: T.Vector3) {
    return this.group.localToWorld(out.set(0.34, 1.35, -0.1));
  }
  step(dt: number, wind: number) {
    this.#t += dt;
    this.#threw += dt;
    this.#who?.move(
      dt,
      { x: 0, y: 0, z: 0, speed: 0, turn: clamp(wind, -1, 1) * 0.001, facing: Math.PI },
      VIEW,
    );
  }
  /** The lamp beside one. */
  lit(at: T.Vector3, much: number) {
    if (this.#who) this.#who.beside = { at, much, colour: WARM };
  }
  dispose() {
    this.#who?.dispose();
    this.#who = null;
  }
}
const WARM = new T.Color(1, 0.72, 0.4);
const VIEW = { upright: true };
