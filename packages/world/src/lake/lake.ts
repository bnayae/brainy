import * as T from "three";
import type { Doer, Doing } from "../characters/strike";
import { Moves } from "../physics/moves";
import { Words } from "../physics/words";
import { Circles } from "../states/rings";
import type { Live, Stage } from "../town/live";
import { began, type Ice, ice, type Now } from "./ice";
import { HOLE, only, sizes, spots } from "./place";
import { type Knock, Pole } from "./pole";
import { things } from "./things";

/** The frozen lake. It knows nothing about right and wrong: the game says what to show. */
export class Lake implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Circles({ spots, sizes, only, below: true });
  readonly now: Now = began();
  readonly #knock: Knock = { held: 1, up: 0 };
  readonly #moves = new Moves();
  #pole?: Pole;
  /** It touched the ice, and the rings begin where its tip is in the next picture. */
  #hit = false;
  readonly #o: Stage;
  readonly #words = new Words();
  readonly #ice: Ice;
  readonly #things: ReturnType<typeof things>;

  constructor(o: Stage) {
    this.#o = o;
    this.#ice = ice(o, this.now);
    this.#things = things(this.now);
    this.glows.push(this.#ice.group, this.#things.group, this.#words.group);
    o.scene.scene.add(...this.glows);
  }
  /** What the player does with its body here. */
  readonly holds = (o: Doer): Doing => {
    this.#pole = new Pole(o, this.#knock, this.now.warm);
    return this.#pole;
  };
  /** The pole goes up and comes down on the ice, and its sound goes out in rings from its tip. */
  async knock(heard?: () => void) {
    const k = this.#knock;
    await this.#moves.add(0.34, (t) => {
      k.up = t * t * (3 - 2 * t);
    });
    await this.#moves.add(0.13, (t) => {
      k.up = 1 - t * t;
    });
    k.up = 0;
    this.#hit = true;
    heard?.();
    await this.#moves.add(0.5, () => {});
  }
  step(dt: number, _eye: T.Vector3, camera: T.PerspectiveCamera, [, h]: readonly [number, number, number]) {
    this.rings.write(camera, h);
    const at = new T.Vector3(HOLE.x - 0.05, -0.02, HOLE.z + HOLE.l + 0.2);
    this.#words.step([{ key: "h2o", text: "H₂O", size: 17, colour: "#bfe9ff", at, show: 1 }], camera, h);
    const { pole } = this.#things;
    pole.visible = !!this.#pole && this.#knock.held > 0;
    if (this.#pole) {
      pole.position.copy(this.#pole.tip);
      pole.quaternion.copy(this.#pole.turn);
      const { x, z } = this.#pole.feet;
      this.now.feet.value.set(x, z, 1);
    }
    const { time, knock } = this.now;
    this.#moves.step(dt, this.#o.calm);
    knock.value.z += dt;
    if (this.#hit && this.#pole) knock.value.set(this.#pole.tip.x, this.#pole.tip.z, 0);
    this.#hit = false;
    if (this.#o.calm) return;
    time.value += dt;
    this.#things.step();
  }
  dispose() {
    this.#moves.halt();
    this.#ice.dispose();
    this.#words.dispose();
    this.#things.dispose();
    this.rings.dispose();
  }
}
