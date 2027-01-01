import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlaceScene } from "../scene";

/** Cream paper, a little worn, with its edge in ink, in the manner of the street. */
export function paper(w: number, h: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#fbf3df");
  g.addColorStop(0.6, "#f6ebcf");
  g.addColorStop(1, "#ecdcb6");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgba(120,92,58,.3)";
  c.lineWidth = w / 300;
  for (const [x, y, way] of [
    [0, 0.08, 1],
    [w, 0.55, -1],
    [0, 0.82, 1],
  ] as const) {
    c.beginPath();
    c.moveTo(x, y * h);
    c.quadraticCurveTo(x + way * w * 0.06, (y + 0.02) * h, x + way * w * 0.11, (y + 0.09) * h);
    c.stroke();
  }
  c.strokeStyle = "#4a3a2c";
  c.lineWidth = w / 75;
  c.strokeRect(0, 0, w, h);
  return { canvas, c };
}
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
  /** Whatever in it has one colour and stays where it is in it becomes one thing, so that the phone draws it in one go. */
  join(group: T.Group) {
    const alike = new Map<unknown, T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]>();
    for (const o of group.children)
      if (o instanceof T.Mesh) alike.set(o.material, [...(alike.get(o.material) ?? []), o]);
    for (const [first, ...others] of alike.values()) {
      if (!first || !others.length) continue;
      const all = [first, ...others];
      for (const o of all) {
        o.updateMatrix();
        o.geometry.applyMatrix4(o.matrix);
      }
      group.add(new T.Mesh(mergeGeometries(all.map((o) => o.geometry)), first.material));
      group.remove(...all);
      for (const o of all) o.geometry.dispose();
    }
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
