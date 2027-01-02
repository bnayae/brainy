import * as T from "three";
import type { Doer, Doing } from "../characters/strike";
import { Moves } from "../physics/moves";
import { Words } from "../physics/words";
import { Circles } from "../states/rings";
import type { Live, Stage } from "../town/live";
import { began, type Ice, ice, type Now } from "./ice";
import { ground, HOLE, LANTERN, lay, only, sizes, spots } from "./place";
import { type Knock, Pole } from "./pole";
import { square, type Things, things } from "./things";

/** What is seen when nothing moves. */
export interface Seen {
  /** Whether one walks out and chooses a way, lets the water freeze, or chooses between words. */
  does: "way" | "fill" | "why";
  /** How many marks of heat are in the lantern, and how many squares of the water are frozen. */
  heat: number;
  frozen: number;
  /** Which ways didn't carry. */
  broke: readonly { at: number; how: "cracks" | "opens" }[];
}
/** All the heat that the lantern holds, in marks. */
const FULL = 12;
const ease = (k: number) => k * k * (3 - 2 * k);

/** The frozen lake. It knows nothing about right and wrong: the game says what to show. */
export class Lake implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Circles({ spots, sizes, only, below: () => ground.below });
  readonly now: Now = began();
  readonly #knock: Knock = { held: 1, up: 0 };
  readonly #moves = new Moves();
  #pole?: Pole;
  /** It touched the ice, and the rings begin where its tip is in the next picture. */
  #hit = false;
  readonly #o: Stage;
  readonly #words = new Words();
  readonly #ice: Ice;
  readonly #things: Things;
  /** Told at every picture, for whoever has to look where the player is. */
  every: (() => void) | null = null;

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
  /** At once, without any motion. */
  set({ does, heat, frozen, broke }: Seen) {
    this.#moves.halt();
    lay(does === "way" ? "far" : "near");
    const { now } = this;
    now.warm.value = heat / FULL;
    now.frozen.value = frozen;
    now.counts.value = does === "way" ? 0 : 1;
    this.#things.block.visible = does === "way";
    this.#things.spark.visible = false;
    this.#knock.held = Number(does === "way");
    for (const [i, h] of now.hurt.value.entries()) {
      const b = broke[i];
      const s = b && spots[b.at];
      if (b && s) h.set(s.x, s.z, 99, b.how === "cracks" ? 1 : 2);
      else h.w = 0;
    }
  }
  /** It didn't carry: the white cracks like a star, and the slush opens. */
  async breaks(at: number, how: "cracks" | "opens") {
    const { value } = this.now.hurt;
    const free = value.find((h) => !h.w) ?? value[0];
    const s = spots[at];
    if (s) free?.set(s.x, s.z, 0, how === "cracks" ? 1 : 2);
    await this.#moves.add(1.5, () => {});
  }
  /**
   * So many squares of water freeze, one after another, and each gives its mark of heat to the lantern. When that is full
   * the heat has nowhere to go, and what is left stays water.
   */
  async freeze(many: number, has: number, each?: () => void) {
    const { warm, frozen } = this.now;
    const { spark } = this.#things;
    const fits = Math.min(many, FULL - has);
    const to = new T.Vector3(LANTERN.x, 0.3, LANTERN.z);
    for (let i = 0; i < fits; i++) {
      const from = square(i);
      let told = false;
      await this.#moves.add(0.5, (k) => {
        frozen.value = i + ease(Math.min(1, k * 1.5));
        const t = Math.min(1, Math.max(0, (k - 0.25) / 0.65));
        spark.visible = t > 0 && t < 1 && !this.#o.calm;
        spark.position.lerpVectors(from, to, ease(t)).y += 0.42 * Math.sin(Math.PI * t);
        warm.value = (has + ease(Math.min(1, Math.max(0, (k - 0.8) / 0.2)))) / FULL + i / FULL;
        if (t === 1 && !told) {
          told = true;
          each?.();
        }
      });
    }
    spark.visible = false;
    // The next one begins, and can't.
    if (many > fits)
      await this.#moves.add(1.6, (k) => {
        frozen.value = fits + 0.34 * Math.sin(Math.PI * Math.min(1, k * 1.2)) ** 2;
      });
    await this.#moves.add(0.7, () => {});
  }
  /** The heat goes back into the water, for another try. */
  async thaws(has: number) {
    const { warm, frozen } = this.now;
    const was = [warm.value, frozen.value] as const;
    await this.#moves.add(0.9, (k) => {
      warm.value = was[0] + (has / FULL - was[0]) * ease(k);
      frozen.value = was[1] * (1 - ease(k));
    });
  }
  halt() {
    this.#moves.halt();
  }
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
    for (const s of this.now.hurt.value) s.z += dt;
    if (this.#hit && this.#pole) knock.value.set(this.#pole.tip.x, this.#pole.tip.z, 0);
    this.#hit = false;
    this.every?.();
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
