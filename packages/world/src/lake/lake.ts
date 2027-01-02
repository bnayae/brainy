import * as T from "three";
import type { Doer, Doing } from "../characters/strike";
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
  readonly rings = new Circles({ spots, sizes, only, whole: true });
  readonly now: Now = began();
  readonly #knock: Knock = { held: 1, up: 0 };
  #pole?: Pole;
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
    this.#pole = new Pole(o, this.#knock);
    return this.#pole;
  };
  /** The pole comes down on the ice, and its sound goes out in rings. */
  knock(up: number, since = 0.15) {
    this.#knock.up = up;
    if (this.#pole && up === 0) this.now.knock.value.set(this.#pole.tip.x, this.#pole.tip.z, since);
  }
  step(dt: number, _eye: T.Vector3, camera: T.PerspectiveCamera, [, h]: readonly [number, number, number]) {
    this.rings.write(camera, h);
    const at = new T.Vector3(HOLE.x - 0.05, -0.02, HOLE.z + HOLE.l + 0.16);
    this.#words.step([{ key: "h2o", text: "H₂O", size: 17, colour: "#bfe9ff", at, show: 1 }], camera, h);
    const { pole } = this.#things;
    pole.visible = !!this.#pole && this.#knock.held > 0;
    if (this.#pole) {
      pole.position.copy(this.#pole.tip);
      pole.quaternion.copy(this.#pole.turn);
    }
    if (this.#o.calm) return;
    this.now.time.value += dt;
    this.now.knock.value.z += dt;
  }
  dispose() {
    this.#ice.dispose();
    this.#words.dispose();
    this.#things.dispose();
    this.rings.dispose();
  }
}
