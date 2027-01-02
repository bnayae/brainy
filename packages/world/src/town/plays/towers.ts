import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Shot, Stage } from "../live";
import { Craft, hueOf, INK, plainly, withPlain } from "./craft";
import { GROUNDS } from "./grounds";
import type { Row } from "./wall";

/** Under the crane, before the house of the quarters: how high a whole is, and how wide and deep a block. */
const TALL = 4.2;
const WIDE = 1.5;
const DEEP = 1.3;
const FOOT = 0.35;
const SIDE = 1.8;
/** Where the same height stands again, close to the first one. */
const CLOSE = WIDE + 0.08;
const MOST = 24;
/** A piece that is left over when a block doesn't break into such parts. */
const LEFT = "#ff5a48";

interface Stack {
  /** One under the other, from below: into how many parts the whole is cut, and whose colour it has. */
  of: number;
  color: string;
}
/** One tower as it stands: its blocks from below, and where. */
export interface Heap {
  x: -1 | 0 | 1;
  blocks: readonly { n: number; of: number; color: string }[];
}
/** All the blocks of one fraction, in the colour of its parts. */
export const heap = (x: Heap["x"], ...rows: readonly Row[]): Heap => ({
  x,
  blocks: rows.map((r) => ({ ...r, color: hueOf(r.of) })),
});
const tall = (h: Heap) => h.blocks.reduce((sum, b) => sum + b.n / b.of, 0);
const fine = (n: number) => Math.abs(n - Math.round(n)) < 1e-6;
/** Towers that are measured in parts of different sizes, and a place between them where they come together. */
export class Towers {
  readonly craft: Craft;
  readonly #ticks: T.InstancedMesh;
  readonly #hook = new T.Group();
  /** From one top to the other, when both are as high. */
  readonly #line: T.Mesh;
  #blocks: T.Object3D[] = [];
  #was = "";

  constructor(stage: Stage) {
    const craft = new Craft(stage, ...GROUNDS.towers);
    this.craft = craft;
    craft.add(craft.brick({ wide: 5.3, high: FOOT, deep: 2, color: "#d6cfc3", seed: 9 }), 0, 0, 0);
    craft.solid(0, 0, 5.3, 2);
    const white = craft.plain("#ffffff");
    this.#ticks = craft.own(
      new T.InstancedMesh(craft.own(new T.BoxGeometry(WIDE + 0.26, 1, 0.06)), white, MOST + 3),
    );
    // The two poles beside them are the same box, standing.
    const pole = new T.Matrix4().makeScale(0.06 / (WIDE + 0.26), TALL, 1);
    for (const i of [0, 1])
      this.#ticks.setMatrixAt(i, pole.setPosition((i * 2 - 1) * (WIDE / 2 + 0.1), TALL / 2, -0.02));
    this.#ticks.frustumCulled = false;
    craft.add(this.#ticks, 0, FOOT, 0.72);
    const beam = craft.brick({ wide: 0.9, high: 0.24, deep: 0.5, color: "#f0b01c" });
    const rope = (e: number) =>
      new T.CylinderGeometry(0.025, 0.025, 0.62).rotateZ(e * 0.62).translate(e * 0.5, -0.1, 0);
    const cable = new T.CylinderGeometry(0.035, 0.035, 9).translate(0, 4.7, 0);
    const lines = [rope(-1), rope(1), cable].map((g) => plainly(g, INK));
    this.#hook.add(
      craft.mesh(mergeGeometries([plainly(beam.geometry), ...lines]), withPlain(beam.material as T.Material)),
    );
    craft.add(this.#hook, SIDE, 6, 0);
    this.#line = craft.add(
      new T.Mesh(craft.own(new T.BoxGeometry(CLOSE + WIDE + 0.5, 0.07, 0.06)), craft.plain("#ffd873")),
    );
    this.#line.visible = false;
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
   * `parts`: into what they are broken, or null. Where one doesn't break into it, what is left over is red, and nothing
   * moves. But two of three that do break into it come together, and the third one waits beside them. `into`: all go to
   * the middle, or the second one is taken from the first. `beside`: the same in another way, for the same height.
   */
  show(all: readonly Heap[], parts: number | null, into: "add" | "take", beside: Heap | null = null) {
    const key = JSON.stringify([all, parts, into]);
    // It stands beside what is there already, and that stays as it is.
    if (beside && !this.#line.visible) this.#again(beside);
    if (key === this.#was) return;
    this.#was = key;
    for (const o of this.#blocks) this.craft.group.remove(o);
    this.#blocks = [];
    const m = new T.Matrix4();
    const ticks = parts ?? 1;
    for (let i = 0; i <= ticks; i++)
      this.#ticks.setMatrixAt(
        i + 2,
        m.makeScale(1, i % ticks ? 0.045 : 0.08, 1).setPosition(0, (TALL * i) / ticks, 0),
      );
    this.#ticks.count = ticks + 3;
    this.#ticks.instanceMatrix.needsUpdate = true;
    const keep = (o: readonly T.Object3D[]) => this.#blocks.push(...o);
    const as = (n: number, of: number, color: string): Stack[] =>
      Array.from({ length: Math.round(n) }, () => ({ of, color }));
    const whole = (h: Heap) => h.blocks.flatMap((b) => as(b.n, b.of, b.color));
    /** The same tower in smaller parts, each in the colour it had. */
    const broken = (h: Heap, of: number) => h.blocks.flatMap((b) => as((b.n * of) / b.of, of, b.color));
    const at = (x: number, n: number, of: number, base = 0) =>
      Array.from({ length: n }, (_, i) => [x * SIDE, ((base + i) * TALL) / of] as const);
    const fit = all.filter((h) => parts !== null && h.blocks.every((b) => fine((b.n * parts) / b.of)));
    const joins = parts !== null && (fit.length === all.length || (all.length > 2 && fit.length === 2));
    let [top, x] = [tall(all.at(-1) ?? heap(0)), SIDE];
    this.#line.visible = false;
    if (parts === null)
      all.forEach((h, i) => {
        keep(this.#stack(whole(h), h.x * SIDE, [], i * 0.15));
      });
    else if (!joins)
      for (const h of all) {
        const high = tall(h);
        const n = Math.floor(high * parts + 1e-6);
        keep(this.#stack(fit.includes(h) ? broken(h, parts) : as(n, parts, hueOf(parts)), h.x * SIDE, [], 0));
        const left = (high - n / parts) * TALL;
        if (left < 0.01) continue;
        const o = new T.Mesh(this.craft.own(new T.BoxGeometry(WIDE, left - 0.03, DEEP)), this.#red);
        this.craft.group.add(o);
        this.craft.send(o, [h.x * SIDE, FOOT + (n * TALL) / parts + left / 2 + 0.02, 0], {
          born: 0,
          after: 0.3,
          long: 0.3,
        });
        keep([o]);
      }
    else if (into === "add") {
      x = 0;
      // Who stands in the middle stays there, and the others come down on it.
      const order = [...fit].sort((p, q) => Math.abs(p.x) - Math.abs(q.x));
      const blocks = order.flatMap((h) => broken(h, parts));
      const from = order.flatMap((h) => at(h.x, broken(h, parts).length, parts));
      keep(this.#stack(blocks, 0, from, 0.2));
      top = blocks.length / parts;
      for (const h of all)
        if (!fit.includes(h)) {
          const to = h.x || 1;
          const base = whole(h);
          const was = base.map((b, i) => [h.x * SIDE, (i * TALL) / b.of] as const);
          keep(this.#stack(base, to * SIDE, to === h.x ? [] : was, 0));
        }
    } else {
      // As many as the second one has go beside it, and the rest stays in the middle.
      const [a, b] = all.map((h) => broken(h, parts));
      const rest = (a?.length ?? 0) - (b?.length ?? 0);
      keep(this.#stack(a?.slice(0, rest) ?? [], 0, at(-1, rest, parts), 0.2));
      keep(this.#stack(a?.slice(rest) ?? [], -SIDE, at(-1, b?.length ?? 0, parts, rest), 0.2));
      keep(this.#stack(b ?? [], SIDE, [], 0));
      [top, x] = [rest / parts, 0];
    }
    this.craft.send(this.#hook, [x, FOOT + top * TALL + 0.45, 0], { long: 1, high: x ? 0 : 1 });
  }
  #again(h: Heap) {
    const all = h.blocks.flatMap(({ n, of, color }) => Array.from({ length: n }, () => ({ of, color })));
    this.#blocks.push(...this.#stack(all, CLOSE, [], 0.1));
    this.#line.visible = true;
    this.#line.position.set(CLOSE / 2, FOOT + tall(h) * TALL + 0.03, 0.72);
  }
  readonly #red = new T.MeshBasicMaterial({ color: LEFT });
  /** A question over what is left. */
  step(dt: number, cam: T.Camera, on: boolean) {
    this.craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 6.6, 9.9], [0, 1.45, 1], 64)
      : this.craft.shot([0, 5, 9.6], [0, 1.7, 0.6], 50);
  }
  dispose() {
    this.#red.dispose();
    this.craft.dispose();
  }
}
