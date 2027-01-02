import type { Vector3 } from "three";
import { Kit, letGo, soft } from "../../ways/kit";
import type { Hint, HintOptions, MakeHint } from "./hint";

/** What grows in which street. The code of each comes with its own street, and not before. */
const grows = {
  embers: () => import("./embers"),
  stones: () => import("./stones"),
  drop: () => import("./drop"),
  flake: () => import("./flake"),
  crates: () => import("./crates"),
  strand: () => import("./strand"),
  elements: () => import("./elements"),
} as const satisfies Record<string, () => Promise<{ make: MakeHint }>>;
export type Grows = keyof typeof grows;

/** How much of it is awake before its words come. */
const SAYS = 0.6;
/** For whoever asked for less motion: a moment when all of it is there. */
const STILL = 7;

/** The hint of a street: it wakes when somebody comes near, and falls asleep behind them. */
export class Hinted {
  readonly hint: Hint;
  readonly #calm: boolean;
  #near = 0;
  #t = 0;

  private constructor(hint: Hint, calm: boolean) {
    this.hint = hint;
    this.#calm = calm;
  }
  /** `ready` builds its programs before it is seen. */
  static async load(
    what: Grows,
    o: Omit<HintOptions, "kit">,
    ready: (hint: Hint) => Promise<unknown>,
  ): Promise<Hinted> {
    const { make } = await grows[what]();
    const hint = await make({ ...o, kit: new Kit(o.scene, {}) });
    await ready(hint);
    return new Hinted(hint, o.calm);
  }
  /** Puts it into its street. */
  show({ scene, glows }: HintOptions["scene"], walk: HintOptions["data"]["walk"]) {
    const { group, stops } = this.hint;
    scene.add(group);
    glows.push(group);
    if (!stops) return;
    const [x, z, turn, wide, deep, high] = stops;
    walk.boxes.push([x, z, turn, wide, deep]);
    walk.solids.push([x, z, turn, wide, deep, 0, high]);
  }
  /** How much of it is awake, from 0 to 1. */
  get near() {
    return this.#near;
  }
  /** It is awake, so its words stand under it. */
  get awake() {
    return this.#near > SAYS;
  }
  /** `quiet`: something else is going on there now. */
  step(dt: number, who: Vector3, pixels: number, quiet: boolean) {
    const { at, from = [at.x, at.z], wakes } = this.hint;
    const to = quiet ? 0 : soft(wakes[0], wakes[1], Math.hypot(who.x - from[0], who.z - from[1]));
    this.#near = this.#calm ? Math.round(to) : this.#near + (to - this.#near) * (1 - Math.exp(-dt * 2.6));
    if (!to && this.#near < 0.01) this.#near = 0;
    this.#t += dt;
    this.hint.step({ t: this.#calm ? STILL : this.#t, dt, near: this.#near, calm: this.#calm, pixels, who });
  }
  dispose() {
    this.hint.dispose?.();
    letGo(this.hint.group);
  }
}
