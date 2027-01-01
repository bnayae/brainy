import * as T from "three";
import type { Shot, Stage } from "../live";
import { height } from "../walk";
import { Craft, hueOf } from "./craft";

/** The bridge of the quarters: 0 is where it begins on the left, and 1 where it ends on the right. */
const Z = 5;
const LONG = 9.64;
const DEEP = 1.5;
export const onBridge = (f: number) => (f - 0.5) * LONG;
export const alongBridge = (x: number) => Math.min(1, Math.max(0, x / LONG + 0.5));

/** The bridge as a line of numbers: marks on it, light where one stands, and jumps from 0. */
export class Span {
  readonly craft: Craft;
  readonly #stage: Stage;
  #marks: T.Object3D[] = [];
  #shown: T.Object3D[] = [];
  #wasMarks = "";
  #was = "";

  constructor(stage: Stage) {
    this.#stage = stage;
    this.craft = new Craft(stage, 0, Z);
  }
  #high(x: number) {
    return height(this.#stage.data.walk, Math.min(4.75, Math.max(-4.75, x)), Z);
  }
  /** Where a circle lies on it. A little above the stone, because the bridge is round and the circle is flat. */
  pad(x: number): [x: number, z: number, y: number] {
    return [x, Z + 0.35, this.#high(x) + 0.16];
  }
  /** What covers the bridge from one place to another. */
  #deck(from: number, to: number, paint: T.Material, up = 0.035): T.Mesh {
    const many = Math.max(2, Math.ceil((to - from) * 48));
    const xyz: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= many; i++) {
      const x = onBridge(from + ((to - from) * i) / many);
      for (const z of [-DEEP, DEEP]) xyz.push(x, this.#high(x) + up, z);
      if (i < many) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = this.craft.own(new T.BufferGeometry());
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(index);
    const o = new T.Mesh(g, paint);
    o.renderOrder = 2;
    return o;
  }
  /** Into how many parts it is marked, or 0 when one has to feel it. */
  marks(of: number) {
    const key = `${of}`;
    if (key === this.#wasMarks) return;
    this.#wasMarks = key;
    for (const o of this.#marks) this.craft.group.remove(o);
    this.#marks = [];
    if (!of) return;
    const white = this.craft.plain("#fff6dc", 0.9, { side: T.DoubleSide });
    for (let i = 1; i < of; i++) {
      const o = this.#deck(i / of - 0.004, i / of + 0.004, white, 0.045);
      o.renderOrder = 3;
      this.craft.group.add(o);
      this.#marks.push(o);
    }
  }
  /**
   * `said`: where one lit it and isn't right, and what is there. `right`: so many jumps of one size, which cover the way.
   */
  show(said: { at: number; text: string } | null, right: { n: number; of: number } | null) {
    const key = JSON.stringify([said, right]);
    if (key === this.#was) return;
    this.#was = key;
    const { craft } = this;
    for (const o of this.#shown) craft.group.remove(o);
    this.#shown = [];
    const keep = <O extends T.Object3D>(o: O): O => {
      this.#shown.push(o);
      craft.group.add(o);
      return o;
    };
    if (said) {
      const x = onBridge(said.at);
      const y = this.#high(x);
      keep(
        this.#deck(Math.max(0, said.at - 0.012), Math.min(1, said.at + 0.012), craft.plain("#ff6a5a"), 0.06),
      );
      keep(
        craft.beam(
          [
            [x, y, -DEEP - 0.1],
            [x, y + 2.3, -DEEP - 0.1],
          ],
          "#ff8a76",
          0.045,
        ),
      );
      keep(craft.words(said.text, 1.5, "#ffd0c6")).position.set(x, y + 3, -DEEP);
    }
    if (right) {
      const { n, of } = right;
      const way = craft.plain(hueOf(of), 0.62, { side: T.DoubleSide });
      for (let i = 0; i < n; i++) {
        const [a, b] = [i / of, (i + 1) / of];
        keep(this.#deck(a + 0.004, b - 0.004, way));
        const [p, q] = [onBridge(a), onBridge(b)];
        const [y, v] = [this.#high(p), this.#high(q)];
        const up = Math.max(y, v) + 0.9 + 2.2 / of;
        // Every jump begins where the one before it ended, and the first one on the 0 itself.
        keep(
          craft.beam(
            [
              [p, y + 0.1, -DEEP],
              [p + (q - p) * 0.25, y + (up - y) * 0.8, -DEEP],
              [(p + q) / 2, up, -DEEP],
              [q - (q - p) * 0.25, v + (up - v) * 0.8, -DEEP],
              [q, v + 0.1, -DEEP],
            ],
            "#ffe08a",
            0.04,
          ),
        );
        const word = craft.words(`1/${of}`, of > 6 ? 0.95 : 1.25);
        craft.group.add(word);
        this.#shown.push(word);
        craft.send(word, [(p + q) / 2, up + 0.75, -DEEP], {
          from: [(p + q) / 2, up + 0.75, -DEEP],
          born: 0,
          size: of > 6 ? 0.95 : 1.25,
          after: i * 0.22,
          long: 0.25,
        });
      }
    }
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    this.craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 11.6, 13.2], [0, 0.6, -0.2], 58)
      : this.craft.shot([0, 6.4, 11.2], [0, 1.3, 0], 48);
  }
  dispose() {
    this.craft.dispose();
  }
}
