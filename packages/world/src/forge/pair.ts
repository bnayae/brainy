import type * as T from "three";
import type { PlaceScene } from "../town/scene";
import { Plate } from "./cast";
import type { Thing } from "./heap";
import { BENCH, BLOWS, onBench, type Point } from "./site";

/** Where the two lie on the bench, beside the scales: the cooled one at the right, and the hammered one at the left. */
const AT = [1.12, -0.28] as const;
const DEEP = 0.12;
/** How high they lie, on bars of tin at both ends, and how big they are next to one that comes out of the mould. */
const LIFTS = 0.25;
const SIZE = 0.84;
/** How far each bends under the weight: bronze that was only cast is softer than bronze that was hammered cold. */
const BENDS = [0.62, 0.09] as const;
const WEIGHTS = 3;
const mixed = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * Two plates of the same bronze on the bench, and the same weight that comes down on both. One was only left to cool,
 * and the other was hammered too. It shows what comes of it, and knows nothing of who guessed what.
 */
export class Pair {
  readonly meshes: T.Object3D[];
  readonly #plates: Plate[];
  /** How far the weight came down, from 0 to 1. Before that there is none. */
  down = -1;
  /** How much of its bend each has. */
  bend = 0;
  on = false;

  constructor(scene: PlaceScene, tex: T.Texture | undefined) {
    this.#plates = AT.map((_, i) => {
      const plate = new Plate(scene, tex);
      plate.fresh("good");
      plate.set("hot", 0);
      plate.mesh.scale.setScalar(SIZE);
      plate.mesh.rotation.y = BENCH.turn;
      if (!i) return plate;
      BLOWS.forEach((_, n) => {
        plate.dent(n, 0.5);
      });
      plate.set("flat_", 1);
      return plate;
    });
    this.meshes = this.#plates.map((p) => p.mesh);
  }
  /** How high the middle of a plate lies now: it goes down where it bends. */
  #high = (i: number) => LIFTS - 0.35 * SIZE * (BENDS[i] ?? 0) * this.bend;
  /** The middle of a plate, or of the weight on it. */
  at(i: 0 | 1): Point {
    return onBench(AT[i], DEEP, this.#high(i) + (this.down >= 1 ? 0.46 : 0.1));
  }
  /** Puts the plates in their places, and says what lies under and on them. */
  lay(): Thing[] {
    for (const [i, p] of this.#plates.entries()) {
      p.mesh.visible = this.on;
      p.mesh.position.set(...onBench(AT[i as 0 | 1], DEEP, this.#high(i)));
      p.set("bend", (BENDS[i] ?? 0) * this.bend);
    }
    if (!this.on) return [];
    return AT.flatMap((x, i): Thing[] => [
      ...[-0.44, 0.44].flatMap((end) =>
        [0, 0.13].map((high) => ({
          part: "bar-tin",
          at: onBench(x + end, DEEP, high),
          turn: BENCH.turn + Math.PI / 2,
          size: 0.72,
        })),
      ),
      ...Array.from({ length: this.down < 0 ? 0 : WEIGHTS }, (_, n) => ({
        part: "bar-copper",
        at: onBench(x, DEEP, this.#high(i) + 0.1 + n * 0.15 + mixed(1.5 + n * 0.2, 0, this.down)),
        turn: BENCH.turn + (n % 2) * 0.35,
      })),
    ]);
  }
  dispose() {
    for (const p of this.#plates) p.dispose();
  }
}
