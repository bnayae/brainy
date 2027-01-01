import type * as T from "three";
import type { Stage } from "../live";
import type { Ground } from "./grounds";
import type { Setting } from "./setting";

/**
 * From how far the code of a place comes, in metres, and from how far its pictures do. They are as large as a street is,
 * and a phone has room for those of one place, so they come late, and are let go as soon as one is further away again, or
 * when another place is so much nearer.
 */
const CODE = 14;
export const PICTURES = { come: 8.6, go: 11, nearer: 1.2 } as const;
/** How far somebody is from the middle of a place. */
export const farFrom = ([x, z]: Ground, cam: T.PerspectiveCamera, me?: readonly [x: number, z: number]) =>
  me ? Math.hypot(me[0] - x, me[1] - z) : Math.hypot(cam.position.x - x, cam.position.z - z);

/**
 * The place around an activity, for whoever only walks by: nothing of it is there until somebody is near. Without it the
 * activity is as it was, in the street.
 */
export class Around<S extends Setting = Setting> {
  /** The place itself, once it came. */
  now: S | null = null;
  /** What of the activity belongs to the street, and isn't there in this place. */
  readonly leaves: T.Object3D[] = [];
  readonly #stage: Stage;
  readonly #ground: Ground;
  readonly #load: () => Promise<new (stage: Stage, ground: Ground) => S>;
  #asked = false;
  #over = false;

  constructor(stage: Stage, ground: Ground, load: () => Promise<new (stage: Stage, ground: Ground) => S>) {
    this.#stage = stage;
    this.#ground = ground;
    this.#load = load;
  }
  get whole() {
    return !!this.now?.whole;
  }
  get share() {
    return this.now?.share ?? 0;
  }
  /** `on`: somebody is at it. `me`: where the player is. */
  step(dt: number, on: boolean, cam: T.PerspectiveCamera, me?: readonly [x: number, z: number]) {
    if (this.now) return this.now.step(dt, on, cam, me);
    if (this.#asked || (!on && farFrom(this.#ground, cam, me) > CODE)) return;
    this.#asked = true;
    this.#load()
      .then((Place) => {
        if (this.#over) return;
        this.now = new Place(this.#stage, this.#ground);
        this.now.leaves.push(...this.leaves);
      })
      .catch(() => {
        this.#asked = false;
      });
  }
  draw(gl: T.WebGLRenderer, cam: T.PerspectiveCamera, guests: readonly T.Object3D[]) {
    this.now?.draw(gl, cam, guests);
  }
  dispose() {
    this.#over = true;
    this.now?.dispose();
  }
}
