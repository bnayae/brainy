import { Name } from "./choices";
import type { PlayCamera } from "./play";

/** From how far the name of a place is read, in metres, and how far from the middle of the picture it may be. */
const FAR = 24;
/** From nearer than this it would stand over the whole picture, and one sees the thing itself. */
const CLOSE = 6.5;
const AHEAD = 0.72;

/** The names of all that one learns in a street. One at a time: of the nearest one that the camera looks towards. */
export class Names {
  readonly #all: readonly { readonly name: Name; readonly at: readonly [x: number, y: number, z: number] }[];
  /** How much of each name is seen, and whose name it is now. */
  readonly #seen: number[];
  #now = -1;
  constructor(all: readonly { title: string; at: readonly [x: number, y: number, z: number] }[]) {
    this.#all = all.map(({ title, at }) => ({ name: new Name(title, at), at }));
    this.#seen = all.map(() => 0);
    // It is read whole, also when a tree stands before it.
    for (const { mesh } of this) for (const m of [mesh.material].flat()) m.depthTest = false;
  }
  *[Symbol.iterator]() {
    for (const { name } of this.#all) yield name;
  }
  /** `much`: how much of them may be seen. `has`: whether that one has a name to show now. */
  step(
    dt: number,
    [x, z]: readonly [number, number],
    cam: PlayCamera,
    much: number,
    calm: boolean,
    has: (i: number) => boolean = () => true,
  ) {
    const [, , , , , , , , c = 0, , d = 0] = cam.matrixWorld.elements;
    const far = this.#all.map(({ at: [a, , b] }, i) => {
      const [p, q] = [a - cam.position.x, b - cam.position.z];
      const away = Math.hypot(p, q);
      if (!has(i) || away > FAR || away < CLOSE || -(p * c + q * d) < away * AHEAD)
        return Number.POSITIVE_INFINITY;
      // Between two that are as near it doesn't jump from one to the other.
      return Math.hypot(a - x, b - z) - (i === this.#now ? 1 : 0);
    });
    const least = Math.min(...far);
    this.#now = Number.isFinite(least) ? far.indexOf(least) : -1;
    // The one before goes first.
    const clear = this.#seen.every((s, i) => i === this.#now || s < 0.05);
    this.#all.forEach(({ name }, i) => {
      const was = this.#seen[i] ?? 0;
      const seen = was + ((i === this.#now && clear ? 1 : 0) - was) * (calm ? 1 : 1 - Math.exp(-dt * 7));
      this.#seen[i] = seen;
      name.step(much * seen, cam);
    });
  }
  dispose() {
    for (const name of this) name.dispose();
  }
}
