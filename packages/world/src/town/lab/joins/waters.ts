import * as T from "three";
import type { Fall } from "./fall";

/** How the water on the wall is now. */
export interface Water {
  /** Seconds since the first drop, how much of it is there, and whether it stands still. */
  t: number;
  show: number;
  calm: boolean;
  /** How much of it is ice, and how much is vapour. */
  ice?: number;
  gas?: number;
  /** How high before it the molecules hang: there it is darker, so that one sees them. */
  lens?: number;
}
/** The water on the wall. There is one, whichever stage wants it, and its code comes only when one does. */
export class Waters {
  readonly group = new T.Group();
  readonly #compile?: (o: T.Object3D) => Promise<unknown>;
  #fall: Fall | null = null;
  #coming = false;
  #gone = false;
  #want: Water | null = null;
  constructor(compile?: (o: T.Object3D) => Promise<unknown>) {
    this.#compile = compile;
  }
  get here() {
    return this.#fall !== null;
  }
  async bring() {
    if (this.#coming) return;
    this.#coming = true;
    try {
      const { Fall } = await import("./fall");
      const fall = new Fall();
      await this.#compile?.(fall.group);
      if (this.#gone) return fall.dispose();
      this.#fall = fall;
      fall.group.name = "fall";
      this.group.add(fall.group);
    } catch {
      // Without it there are only the molecules, and the next one who comes tries again.
      this.#coming = false;
    }
  }
  /** A stage wants it in this picture. */
  show(water: Water) {
    this.#want = water;
  }
  /** The picture is on. What nobody asked for isn't there. */
  step(dt: number) {
    this.#fall?.step(dt, this.#want ?? { t: 0, show: 0, calm: false });
    this.#want = null;
  }
  dispose() {
    this.#gone = true;
    this.#fall?.dispose();
  }
}
