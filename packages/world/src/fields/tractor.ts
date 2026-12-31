import { type Group, MathUtils, Vector2 } from "three";
import type { FloorPlan } from "../yard/ground";
import type { FieldLook } from "./look";
import type { Plot } from "./plot";
import { disposeOf, Solid } from "./solid";

/** Where it rests, beside the hay, and where it looks. */
const REST = { x: 8.9, z: -7.3, turn: -0.75 };
/** Metres in a second, on a road that it opens and on its way back. */
const [WORK, HOME] = [4.2, 7.5];

/** A small electric tractor. It opens the roads of a field, and goes back to the hay. */
export class Tractor {
  readonly body: Group;
  #plot: Plot;
  #way: { at: Vector2; speed: number; reach?: () => void }[] = [];
  /** The road that is being opened: how far it is, from its far end. */
  #cut: { road: "down" | "across"; from: number; long: number } | null = null;
  #turn = REST.turn;

  constructor(look: FieldLook, plot: Plot) {
    this.#plot = plot;
    const { body, dark, glass, light } = look.tractor;
    const s = new Solid();
    // It looks towards us. The back wheels are large, and the roller is in front.
    for (const x of [-1, 1]) {
      s.pipe(dark, [x * 0.3, 0.52, -0.55], [x * 0.52, 0.52, -0.55], 0.52, 0.52, 22);
      s.pipe(light, [x * 0.52, 0.52, -0.55], [x * 0.545, 0.52, -0.55], 0.26, 0.26, 16);
      s.pipe(dark, [x * 0.32, 0.32, 0.72], [x * 0.48, 0.32, 0.72], 0.32, 0.32, 18);
      s.pipe(light, [x * 0.48, 0.32, 0.72], [x * 0.5, 0.32, 0.72], 0.15, 0.15, 14);
      s.pipe(light, [x * 0.17, 0.92, 0.98], [x * 0.17, 0.92, 1.03], 0.075, 0.075, 12);
    }
    s.box(body, [0, 0.78, 0.35], [0.56, 0.46, 1.25]).box(light, [0, 0.72, 0.985], [0.4, 0.2, 0.03]);
    s.box(body, [0, 0.74, -0.52], [0.6, 0.36, 0.8]).box(glass, [0, 1.32, -0.48], [0.62, 0.74, 0.76]);
    for (const x of [-1, 1])
      for (const z of [-0.86, -0.1]) s.box(dark, [x * 0.3, 1.32, z], [0.06, 0.76, 0.06]);
    s.box(body, [0, 1.74, -0.48], [0.8, 0.1, 0.98]).box(dark, [0, 0.2, 1.2], [0.9, 0.14, 0.3]);
    s.pipe(body, [-0.46, 0.26, 1.3], [0.46, 0.26, 1.3], 0.16);
    this.body = s.done(look.ink, look.inked, 0.018);
    this.#rest();
  }
  #rest() {
    this.body.position.set(REST.x, 0, REST.z);
    this.#turn = this.body.rotation.y = REST.turn;
  }
  /** Goes to a new field and opens its roads, one after another. */
  open({ w, h, field }: FloorPlan, calm: boolean) {
    this.#way = [];
    this.#cut = null;
    if (calm || !field) return this.#rest();
    const { down, across } = field;
    const go = (x: number, y: number, speed = HOME, reach?: () => void) =>
      this.#way.push({ at: new Vector2(...this.#plot.at(x, y)), speed, reach });
    if (down !== undefined) {
      this.body.position.set(this.#plot.at(down + 0.5, h + 1)[0], 0, this.#plot.at(0, h + 1.2)[1]);
      this.#turn = 0;
      go(down + 0.5, h + 0.4, HOME, () => {
        this.#cut = { road: "down", from: this.#plot.at(0, h)[1], long: h };
      });
      go(down + 0.5, -0.9, WORK, () => {
        this.#plot.opened.down = 1;
        this.#cut = null;
      });
      if (across !== undefined) go(w + 0.9, -0.6);
    } else this.body.position.set(this.#plot.at(w + 1.6, 0)[0], 0, this.#plot.at(0, (across ?? 0) + 0.5)[1]);
    if (across !== undefined) {
      go(w + 1, across + 0.5, HOME, () => {
        this.#cut = { road: "across", from: this.#plot.at(w, 0)[0], long: w };
      });
      go(-0.7, across + 0.5, WORK, () => {
        this.#plot.opened.across = 1;
        this.#cut = null;
      });
      // Back over its own road.
      go(w + 1.2, across + 0.5);
    } else go(w + 1, -0.7);
    go(w + 1.2, h + 0.3);
    this.#way.push({ at: new Vector2(REST.x, REST.z), speed: HOME });
  }
  get busy() {
    return this.#way.length > 0;
  }
  step(dt: number) {
    const next = this.#way[0];
    const p = this.body.position;
    let to = REST.turn;
    if (next) {
      const [dx, dz] = [next.at.x - p.x, next.at.y - p.z];
      const far = Math.hypot(dx, dz);
      const by = next.speed * dt;
      to = far > 0.05 ? Math.atan2(dx, dz) : this.#turn;
      if (far <= by) {
        p.set(next.at.x, 0, next.at.y);
        next.reach?.();
        this.#way.shift();
      } else p.set(p.x + (dx / far) * by, 0, p.z + (dz / far) * by);
      if (this.#cut) {
        // Its roller is in front of it.
        const { road, from, long } = this.#cut;
        const gone = road === "down" ? p.z + 1.3 - from : from - (p.x - 1.3);
        this.#plot.opened[road] = MathUtils.clamp(gone / long, 0, 1);
      }
      p.y = this.#cut ? 0.06 + Math.random() * 0.012 : 0;
    }
    const turn = Math.atan2(Math.sin(to - this.#turn), Math.cos(to - this.#turn));
    this.#turn += turn * (1 - Math.exp(-dt * 12));
    this.body.rotation.y = this.#turn;
  }
  dispose() {
    disposeOf(this.body);
  }
}
