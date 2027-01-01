import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, hueOf, INK } from "./craft";
import { GROUNDS } from "./grounds";
import type { Row } from "./wall";

/** Under the crane, before the house of the quarters: how high a whole is, and how wide and deep a block. */
const TALL = 4.2;
const WIDE = 1.5;
const DEEP = 1.3;
const FOOT = 0.35;
const SIDE = 1.8;
const MOST = 24;
/** A piece that is left over when a block doesn't break into such parts. */
const LEFT = "#ff5a48";

interface Stack {
  /** One under the other, from below: into how many parts the whole is cut, and whose colour it has. */
  of: number;
  color: string;
}
/** Two towers that are measured in parts of different sizes, and a place between them where they come together. */
export class Towers {
  readonly craft: Craft;
  readonly #ticks: T.InstancedMesh;
  readonly #hook = new T.Group();
  #blocks: T.Object3D[] = [];
  #was = "";

  constructor(stage: Stage) {
    const craft = new Craft(stage, ...GROUNDS.towers);
    this.craft = craft;
    craft.add(craft.brick({ wide: 5.3, high: FOOT, deep: 2, color: "#d6cfc3", seed: 9 }), 0, 0, 0);
    craft.solid(0, 0, 5.3, 2);
    const white = craft.plain("#ffffff");
    const pole = craft.own(new T.BoxGeometry(0.06, TALL, 0.06));
    for (const e of [-1, 1]) craft.add(new T.Mesh(pole, white), e * (WIDE / 2 + 0.1), FOOT + TALL / 2, 0.7);
    this.#ticks = craft.own(
      new T.InstancedMesh(craft.own(new T.BoxGeometry(WIDE + 0.26, 1, 0.06)), white, MOST + 1),
    );
    this.#ticks.frustumCulled = false;
    craft.add(this.#ticks, 0, FOOT, 0.72);
    const ink = craft.plain(INK);
    this.#hook.add(craft.brick({ wide: 0.9, high: 0.24, deep: 0.5, color: "#f0b01c" }));
    for (const e of [-1, 1]) {
      const rope = new T.Mesh(craft.own(new T.CylinderGeometry(0.025, 0.025, 0.62)), ink);
      rope.position.set(e * 0.5, -0.1, 0);
      rope.rotation.z = e * 0.62;
      this.#hook.add(rope);
    }
    const line = new T.Mesh(craft.own(new T.CylinderGeometry(0.035, 0.035, 9).translate(0, 4.7, 0)), ink);
    this.#hook.add(line);
    craft.add(this.#hook, SIDE, 6, 0);
  }
  /** `from`: where each block was before, so that it goes from there. */
  #stack(
    all: readonly Stack[],
    x: number,
    from: readonly (readonly [x: number, y: number])[],
    after: number,
  ) {
    let y = FOOT;
    return all.map(({ of, color }, i) => {
      const high = TALL / of;
      const o = this.craft.brick({
        wide: WIDE,
        high: high - 0.035,
        deep: DEEP,
        color,
        front: `1/${of}`,
        seed: of + (i % 3),
      });
      this.craft.group.add(o);
      const was = from[i];
      this.craft.send(o, [x, y + 0.02, 0], {
        from: was ? [was[0], FOOT + was[1], 0] : [x, y + 0.02, 0],
        born: was ? 1 : 0,
        after: after + i * 0.1,
        long: was ? 0.7 : 0.3,
        high: was && was[0] !== x ? 1.1 : 0,
      });
      y += high;
      return o;
    });
  }
  /**
   * `parts`: into what both are broken, or null. Where one doesn't break into it, what is left over is red, and nothing
   * moves. `into`: both go to the middle, or the second one is taken from the first.
   */
  show(a: Row, b: Row, parts: number | null, into: "add" | "take") {
    const key = JSON.stringify([a, b, parts, into]);
    if (key === this.#was) return;
    this.#was = key;
    for (const o of this.#blocks) this.craft.group.remove(o);
    this.#blocks = [];
    const m = new T.Matrix4();
    const ticks = parts ?? 1;
    for (let i = 0; i <= ticks; i++)
      this.#ticks.setMatrixAt(
        i,
        m.makeScale(1, i % ticks ? 0.045 : 0.08, 1).setPosition(0, (TALL * i) / ticks, 0),
      );
    this.#ticks.count = ticks + 1;
    this.#ticks.instanceMatrix.needsUpdate = true;
    const many = (r: Row) => (parts ? (r.n * parts) / r.of : 0);
    const fits = parts !== null && Number.isInteger(many(a)) && Number.isInteger(many(b));
    const rows = (r: Row, color = hueOf(r.of)) => Array.from({ length: r.n }, () => ({ of: r.of, color }));
    const keep = (o: readonly T.Object3D[]) => this.#blocks.push(...o);
    let top = (b.n / b.of) * TALL;
    if (parts === null) {
      keep(this.#stack(rows(a), -SIDE, [], 0));
      keep(this.#stack(rows(b), SIDE, [], 0.15));
    } else if (!fits)
      for (const [r, x] of [
        [a, -SIDE],
        [b, SIDE],
      ] as const) {
        const whole = Math.floor(many(r) + 1e-9);
        keep(this.#stack(rows({ n: whole, of: parts }), x, [], 0));
        const high = (r.n / r.of - whole / parts) * TALL;
        if (high < 0.01) continue;
        const o = new T.Mesh(this.craft.own(new T.BoxGeometry(WIDE, high - 0.03, DEEP)), this.#red);
        this.craft.group.add(o);
        this.craft.send(o, [x, FOOT + (whole * TALL) / parts + high / 2 + 0.02, 0], {
          born: 0,
          after: 0.3,
          long: 0.3,
        });
        keep([o]);
      }
    else {
      const [p, q] = [many(a), many(b)];
      const at = (x: number, n: number, base = 0) =>
        Array.from({ length: n }, (_, i) => [x, ((base + i) * TALL) / parts] as const);
      const [red, blue] = [hueOf(a.of), hueOf(b.of)];
      const both = (n: number, color: string) => rows({ n, of: parts }, color);
      if (into === "add") {
        keep(this.#stack([...both(p, red), ...both(q, blue)], 0, [...at(-SIDE, p), ...at(SIDE, q)], 0.2));
        top = ((p + q) / parts) * TALL;
      } else {
        // As many as the second one has go beside it, and the rest stays in the middle.
        keep(this.#stack(both(p - q, red), 0, at(-SIDE, p - q), 0.2));
        keep(this.#stack(both(q, red), -SIDE, at(-SIDE, q, p - q), 0.2));
        keep(this.#stack(both(q, blue), SIDE, [], 0));
        top = ((p - q) / parts) * TALL;
      }
    }
    this.craft.send(this.#hook, [fits ? 0 : SIDE, FOOT + top + 0.45, 0], { long: 1, high: fits ? 1 : 0 });
  }
  readonly #red = new T.MeshBasicMaterial({ color: LEFT });
  /** A question over what is left. */
  step(dt: number, cam: T.Camera, on: boolean) {
    this.craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 6.6, 9.8], [0, 1.35, 1.1], 62)
      : this.craft.shot([0, 5, 9.6], [0, 1.7, 0.6], 50);
  }
  dispose() {
    this.#red.dispose();
    this.craft.dispose();
  }
}
