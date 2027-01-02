import * as T from "three";
import type { Craft } from "./craft";
import { joined, thing } from "./inked";
import { made } from "./metal";

const SIX = 36;
/** Beams and boards that change their size, all of them drawn in one go, with one line of ink around each. */
export class Timber {
  readonly group: T.Group;
  readonly #at: T.BufferAttribute;
  /** The corners of a box of one by one, in the order of its points. */
  readonly #corners: Float32Array;
  /** `stands`: those that stand, so their grain goes up. */
  constructor(
    craft: Craft,
    map: T.Texture,
    tones: readonly string[],
    stands: readonly number[] = [],
    line = 0.0013,
  ) {
    const shape = joined(
      tones.map((tone, i) => {
        const box = new T.BoxGeometry(1, 1, 1);
        const uv = box.getAttribute("uv");
        if (stands.includes(i)) for (let p = 0; p < uv.count; p++) uv.setXY(p, uv.getY(p), uv.getX(p));
        return made("wood", box, [0, 0, 0], [0, 0, 0], tone);
      }),
    );
    this.#at = shape.getAttribute("position") as T.BufferAttribute;
    this.#corners = Float32Array.from(this.#at.array);
    this.group = thing(craft, shape, { map, line });
    for (const m of this.group.children) m.frustumCulled = false;
  }
  /** Where the middle of one of them is, and how large it is. */
  set(i: number, [x, y, z]: readonly [number, number, number], [w, h, d]: readonly [number, number, number]) {
    const [at, c] = [this.#at, this.#corners];
    for (let p = i * SIX; p < (i + 1) * SIX; p++)
      at.setXYZ(
        p,
        x + (c[p * 3] as number) * w,
        y + (c[p * 3 + 1] as number) * h,
        z + (c[p * 3 + 2] as number) * d,
      );
    at.needsUpdate = true;
  }
}
