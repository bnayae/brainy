import * as T from "three";
import { type Air, clamp, mix, soft } from "./paint";
import { along, LONG, Ribbons } from "./ribbons";
import { Things } from "./things";

/** For how long its air comes out, and how far it gets by that, in metres. */
const FLIES = 2.6;
const FAR = 1;
const PUFFS = 7;
/** The balloon itself, from its round end to its open mouth, along x. */
export function shape() {
  const at: T.Vector2[] = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 0.94;
    at.push(new T.Vector2(Math.sin(a) * 0.36 * (1 - 0.12 * Math.cos(a)), -Math.cos(a) * 0.46));
  }
  at.push(new T.Vector2(0.06, 0.47), new T.Vector2(0.062, 0.53), new T.Vector2(0.095, 0.555));
  at.push(new T.Vector2(0.085, 0.575), new T.Vector2(0.05, 0.56));
  return new T.LatheGeometry(at, 36).rotateZ(-Math.PI / 2);
}

/** A balloon whose air goes to the right, so that it goes to the left: the air in gold, and what it does to the balloon in light blue. */
export class Balloon {
  readonly group = new T.Group();
  readonly ribbons = new Ribbons(PUFFS + 1);
  readonly #it: Things;
  /** From where one looks, to the right. */
  readonly #right = new T.Vector3(1, 0, 0);
  readonly #home = new T.Vector3();
  /** For how long it flies by now. Less than 0: it is still closed. */
  #t = -1;
  #time = 0;
  /** From 0, not here, to 1. */
  #here = 0;
  wanted = false;

  constructor(air: Air) {
    this.#it = new Things([{ g: shape(), c: "#e2493f" }], air, 0.0024);
    this.group.add(this.#it.group);
    this.group.visible = false;
    this.ribbons.mesh.visible = false;
  }
  /** Opens it. `at`: at once to the end, for whoever asked for less motion. */
  open(calm = false) {
    this.#t = calm ? FLIES * 0.6 : 0;
  }
  close() {
    this.#t = -1;
  }
  /** Where it waits, and which way is right there. */
  place(at: T.Vector3, right: T.Vector3) {
    this.#home.copy(at);
    this.#right.copy(right);
  }
  get at() {
    return this.group.position;
  }
  step(dt: number, calm: boolean) {
    this.#here = clamp(this.#here + (this.wanted ? dt : -dt) * 3.5);
    if (calm) this.#here = Number(this.wanted);
    this.group.visible = this.#here > 0;
    this.ribbons.mesh.visible = this.group.visible;
    if (!this.group.visible) return this.close();
    if (!calm) {
      this.#time += dt;
      if (this.#t >= 0) this.#t += dt;
    }
    const k = clamp(this.#t / FLIES);
    // The same push all the time, so it goes faster and faster, and the sea air stops it in the end.
    const far = FAR * (k < 0.75 ? k * k * 1.2 : 1 - (1 - k) * (1 - k) * 5.2);
    const sways = Math.sin(this.#time * 1.7) * 0.035;
    this.group.position.copy(this.#home).addScaledVector(this.#right, 0.45 - far);
    this.group.position.y += sways;
    const size = mix(1, 0.56, soft(0, 1, k)) * soft(0, 1, this.#here);
    this.group.scale.set(mix(1, size, 0.8), size, size);
    this.group.rotation.set(0, Math.atan2(-this.#right.z, this.#right.x), sways * 0.8);
  }
  draw(eye: T.Vector3) {
    if (!this.group.visible) return;
    const { line, gold, seen } = Ribbons;
    const r = this.#right;
    const k = this.#t / FLIES;
    const much = this.#t < 0 ? 0 : soft(0, 0.06, k) * (1 - soft(0.82, 1, k));
    const { position: o, scale } = this.group;
    for (let i = 0; i < PUFFS; i++) {
      const way = (i / (PUFFS - 1) - 0.5) * 2;
      const head = ((this.#time * 1.5 + i * 0.37) % 1) * 1.9;
      for (let j = 0; j < LONG; j++) {
        const at = Math.max(0, head - 0.7 * (1 - along(j / (LONG - 1), 0.2)));
        const x = 0.58 * scale.x + at;
        line[j]?.copy(o).addScaledVector(r, x);
        (line[j] as T.Vector3).y += way * (0.03 + at * 0.24);
        gold[j] = 1;
        seen[j] = much * soft(0, 0.3, j / LONG) * (1 - soft(1.3, 1.9, at)) * Number(head > 0.05);
      }
      this.ribbons.put(i, eye, 1.5);
    }
    for (let j = 0; j < LONG; j++) {
      const u = along(j / (LONG - 1), 0.34);
      line[j]?.copy(o).addScaledVector(r, -0.5 * scale.x - 0.08 - u * 0.72);
      gold[j] = -1;
      seen[j] = much;
    }
    this.ribbons.put(PUFFS, eye, 3.4);
    this.ribbons.done();
  }
}
