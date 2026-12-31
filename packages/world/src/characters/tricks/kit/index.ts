import { type BufferGeometry, Group, type Vector3 } from "three";
import { Strokes } from "../../powers/strokes";
import { Cord } from "./cord";
import { Solids } from "./solids";
import { Water } from "./water";

/** What the powers draw with. Everything is made once, at its first use, and laid again in every frame. */
export class Kit {
  readonly group = new Group();
  readonly air: Strokes;
  readonly #inked: boolean;
  readonly #color: string;
  readonly #solids = new Map<string, Solids>();
  readonly #water: Water[] = [];
  readonly #cords: Cord[] = [];
  constructor(inked: boolean, color: string, calm: () => boolean) {
    this.#inked = inked;
    this.#color = color;
    this.air = new Strokes(inked, color, calm, 26, 6);
    this.group.add(this.air.group);
  }
  /** A line as in a comic. `fade` tells how strong it is along the way, from 0 to 1. */
  cord(i: number, points: readonly Vector3[], wide: number, much = 1, fade: (s: number) => number = () => 1) {
    let c = this.#cords[i];
    if (!c) {
      c = new Cord(this.#inked, this.#color);
      this.#cords[i] = c;
      this.group.add(c.mesh);
    }
    c.put(points, wide, much, fade);
  }
  /** Up to `n` equal solid things. */
  solids(name: string, geo: () => BufferGeometry, n: number, o?: { line?: number; edges?: boolean }) {
    let s = this.#solids.get(name);
    if (!s) {
      const shape = geo();
      s = new Solids(shape, n, this.#inked, this.#color, o);
      shape.dispose();
      this.#solids.set(name, s);
      this.group.add(s.group);
    }
    return s;
  }
  water(i: number, nu = 21, nv = 40) {
    let w = this.#water[i];
    if (!w) {
      w = new Water(nu, nv, this.#inked, this.#color);
      this.#water[i] = w;
      this.group.add(w.mesh);
    }
    return w;
  }
  /** Before every frame of a power, and after its last. */
  clear() {
    this.air.clear();
    for (const c of this.#cords) if (c) c.mesh.visible = false;
    for (const s of this.#solids.values()) s.clear();
    for (const w of this.#water) if (w) w.mesh.visible = false;
  }
  step(dt: number) {
    this.air.step(dt);
  }
  dispose() {
    this.air.dispose();
    for (const c of this.#cords) c?.dispose();
    for (const s of this.#solids.values()) s.dispose();
    for (const w of this.#water) w?.dispose();
  }
}
