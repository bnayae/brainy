import * as T from "three";
import type { PlaceScene } from "../scene";

/** Makes small things in the look of the street: with its light, its shadow and its mist. */
export class Kit {
  readonly #scene: PlaceScene;
  readonly #held: T.Texture[] = [];
  readonly #plain = new Map<string, T.ShaderMaterial>();

  constructor(scene: PlaceScene) {
    this.#scene = scene;
  }
  mesh(shape: T.BufferGeometry, m: T.ShaderMaterial) {
    const n = shape.getAttribute("position").count;
    shape.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
    return new T.Mesh(shape, m);
  }
  flat(colour: string) {
    const made = this.#plain.get(colour);
    if (made) return made;
    const c = new T.Color(colour).convertLinearToSRGB();
    const t = new T.DataTexture(new Uint8Array([...c.toArray().map((v) => Math.round(v * 255)), 255]), 1, 1);
    t.needsUpdate = true;
    this.#held.push(t);
    const m = this.#scene.painted(t);
    this.#plain.set(colour, m);
    return m;
  }
  /** What is drawn on a canvas. Draw on it again, and say so to the picture of it (`map.needsUpdate`). */
  painted(canvas: HTMLCanvasElement) {
    const t = new T.CanvasTexture(canvas);
    t.colorSpace = T.NoColorSpace;
    t.anisotropy = 8;
    this.#held.push(t);
    return this.#scene.painted(t);
  }
  dispose() {
    for (const t of this.#held) t.dispose();
  }
}
