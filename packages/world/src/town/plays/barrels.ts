import * as T from "three";
import { Board } from "../../yard/signs";
import type { Shot, Stage } from "../live";
import { Craft, figures, INK } from "./craft";
import { GROUNDS } from "./grounds";
import type { Takes } from "./play";
import { Many } from "./things";

/** Where the barrels of glass stand, how high and how wide they are, and what they stand on. */
const TALL = 3.6;
const WIDE = 0.56;
const FOOT = 0.9;
const MOST = 4;
/** What was poured from the first one and from the second one, in every barrel. */
export const JUICE = ["#dd5140", "#2aa3ad"] as const;
/** So much of a barrel rises in a second. */
const FAST = 0.75;
/** The bench makes room for whoever pours, and stands beside the barrels. */
const BENCH = [7, -1.6] as const;
const near = (x: number, z: number, [a, b]: readonly [number, number]) => Math.hypot(x - a, z - b) < 1.2;
export const barrelTakes: Takes = {
  "fill-tubes": () => true,
  bench: ([x = 0, , z = 0]) => near(x, z, BENCH),
};

/** One barrel: into how many parts it is marked, and how much of each juice is in it, as parts of the whole. */
export interface Barrel {
  of: number;
  full: readonly [first: number, second: number];
  /** What is written under it: as `figures` reads it. */
  name: string;
}
interface Glass {
  group: T.Group;
  juice: { body: T.Mesh; top: T.Mesh; now: number; to: number }[];
  marks: T.InstancedMesh;
  name: Board;
  said: string;
}
export class Barrels {
  readonly craft: Craft;
  readonly #glasses: Glass[];
  readonly #ring: T.Mesh;
  #ringed: T.Mesh | null = null;
  readonly #flows: T.Group[] = [];
  #was = "";
  readonly #calm: boolean;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUNDS.barrels);
    this.craft = craft;
    const { walk } = stage.data;
    walk.boxes = walk.boxes.filter(([x, z]) => !near(x, z, BENCH) && !near(x, z, [7.6, -7.4]));
    const bench = craft.own(Many.of(stage, "bench", 1));
    bench.put(0, { x: 11.4, y: 0, z: -6.4, turn: -Math.PI / 2 - 0.5 });
    bench.step(0);
    stage.scene.scene.add(bench.mesh);
    walk.boxes.push([11.4, -6.4, -Math.PI / 2 - 0.5, 0.95, 0.28]);
    craft.add(craft.brick({ wide: 6.1, high: FOOT, deep: 1.6, color: "#cfc8bd", seed: 7 }), 0, 0, 0.05);
    craft.solid(0, 0.05, 6.1, 1.6);

    const gold = craft.painted(256, 64, metal);
    const wet = JUICE.map((c) => craft.painted(256, 64, juice(c)));
    const tops = JUICE.map((c) =>
      craft.plain(`#${new T.Color(c).lerp(new T.Color("#ffffff"), 0.35).getHexString()}`),
    );
    const body = craft.own(
      new T.CylinderGeometry(WIDE * 0.88, WIDE * 0.88, 1, 32, 1, true).translate(0, 0.5, 0),
    );
    const lid = craft.own(new T.CircleGeometry(WIDE * 0.87, 32).rotateX(-Math.PI / 2));
    const glass = craft.own(new T.CylinderGeometry(WIDE, WIDE, TALL, 32, 1, true).translate(0, TALL / 2, 0));
    const clear = craft.plain("#e6f6fa", 0.15, { side: T.DoubleSide });
    const shine = craft.plain("#ffffff", 0.5);
    const hoop = craft.own(new T.TorusGeometry(WIDE * 1.02, 0.036, 6, 36).rotateX(Math.PI / 2));
    const hoops = craft.plain("#b9924f");
    const cap = craft.mesh(new T.CylinderGeometry(WIDE * 1.2, WIDE * 1.2, 0.2, 32), gold);
    const roof = craft.mesh(new T.CylinderGeometry(0.12, WIDE * 1.1, 0.34, 32).translate(0, 0.17, 0), gold);
    craft.mesh(body, gold);
    this.#glasses = Array.from({ length: MOST }, () => {
      const group = new T.Group();
      const put = <O extends T.Object3D>(o: O, y: number, x = 0, z = 0): O => {
        o.position.set(x, y, z);
        group.add(o);
        return o;
      };
      const juices = JUICE.map((_, i) => ({
        body: put(new T.Mesh(body, wet[i]), FOOT),
        top: put(new T.Mesh(lid, tops[i]), FOOT),
        now: 0,
        to: 0,
      }));
      put(new T.Mesh(glass, clear), FOOT).renderOrder = 8;
      for (const [a, w] of [
        [-0.55, 0.05],
        [0.62, 0.03],
      ] as const) {
        const line = new T.Mesh(craft.own(new T.PlaneGeometry(w, TALL * 0.94)), shine);
        put(line, FOOT + TALL / 2, Math.sin(a) * WIDE * 1.02, Math.cos(a) * WIDE * 1.02).renderOrder = 9;
      }
      for (const y of [FOOT, FOOT + TALL]) put(cap.clone(), y);
      put(roof.clone(), FOOT + TALL + 0.1);
      const marks = craft.own(new T.InstancedMesh(hoop, hoops, 12));
      marks.frustumCulled = false;
      marks.renderOrder = 7;
      put(marks, FOOT);
      const name = craft.own(new Board(200, 200, 3));
      put(name.mesh, FOOT * 0.5, 0, 0.87);
      name.mesh.scale.setScalar(FOOT * 0.94);
      craft.group.add(group);
      return { group, juice: juices, marks, name, said: "" };
    });
    this.#ring = craft.add(
      craft.mesh(new T.TorusGeometry(WIDE * 1.32, 0.045, 8, 40).rotateX(Math.PI / 2), craft.plain("#ff6a5a")),
    );
    this.#ring.visible = false;
  }
  #x(i: number, many: number) {
    return (i - (many - 1) / 2) * (many > 3 ? 1.46 : 1.85);
  }
  /**
   * `now`: at once, for a new task. `ring`: what was said, on the last barrel, as a part of the whole and in words.
   * `flows`: from which barrel to which one it is poured.
   */
  show(
    all: readonly Barrel[],
    {
      now = false,
      ring = null,
      flows = [],
    }: {
      now?: boolean;
      ring?: { at: number; text: string; barrel: number } | null;
      flows?: readonly (readonly [from: number, to: number])[];
    } = {},
  ) {
    const key = JSON.stringify([all, ring, flows]);
    if (key === this.#was) return;
    this.#was = key;
    const m = new T.Matrix4();
    this.#glasses.forEach((g, i) => {
      const b = all[i];
      g.group.visible = !!b;
      if (!b) return;
      g.group.position.x = this.#x(i, all.length);
      for (let k = 1; k < b.of; k++) g.marks.setMatrixAt(k - 1, m.makeTranslation(0, (TALL * k) / b.of, 0));
      g.marks.count = b.of - 1;
      g.marks.instanceMatrix.needsUpdate = true;
      g.juice.forEach((j, k) => {
        j.to = b.full[k] ?? 0;
        if (now || this.#calm) j.now = j.to;
      });
      if (g.said === b.name) return;
      g.said = b.name;
      g.name.draw((c, w, h) => figures(c, b.name, w / 2, h / 2, h * 0.84, { color: INK, most: w * 0.96 }));
    });
    this.#ring.visible = !!ring;
    if (this.#ringed) this.craft.group.remove(this.#ringed);
    this.#ringed = null;
    if (ring) {
      const x = this.#x(ring.barrel, all.length);
      const y = FOOT + TALL * ring.at;
      this.#ring.position.set(x, y, 0);
      this.#ringed = this.craft.add(this.craft.words(ring.text, 1, "#ffc0b6"), x + 0.5, y + 0.1, WIDE + 0.5);
    }
    for (const f of this.#flows) this.craft.group.remove(f);
    this.#flows.length = 0;
    const top = FOOT + TALL + 0.5;
    for (const [from, to] of this.#calm ? [] : flows) {
      const [a, b] = [this.#x(from, all.length), this.#x(to, all.length)];
      this.#flows.push(
        this.craft.beam(
          [
            [a, top, 0.2],
            [(a + b) / 2, top + 0.4 + Math.abs(b - a) * 0.1, 0.2],
            [b, top, 0.2],
          ],
          "#ffd873",
          0.045,
        ),
      );
    }
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    let moves = false;
    for (const { juice } of this.#glasses) {
      let low = 0;
      for (const j of juice) {
        const way = j.to - j.now;
        if (way) moves = true;
        j.now += Math.sign(way) * Math.min(Math.abs(way), dt * FAST);
        const high = j.now * TALL;
        j.body.visible = j.top.visible = high > 0.004;
        j.body.position.y = FOOT + low;
        j.body.scale.y = Math.max(0.001, high);
        low += high;
        j.top.position.y = FOOT + low + 0.004;
      }
      // Only the upper one has a surface.
      const [first, second] = juice;
      if (first && second?.top.visible) first.top.visible = false;
    }
    for (const f of this.#flows) f.visible = moves;
    this.craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 7.8, 11.6], [0, 1, 1.9], 60)
      : this.craft.shot([0, 5.9, 10.2], [0, 1.35, 1.1], 50);
  }
  dispose() {
    this.craft.dispose();
  }
}

/** Brass: light from one side, and a line of ink at each end. */
function metal(c: CanvasRenderingContext2D, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, w, 0);
  ["#6a4a2a", "#b28c50", "#f0d9a0", "#a98345", "#5c4024"].forEach((v, i) => {
    g.addColorStop(i / 4, v);
  });
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = INK;
  c.fillRect(0, 0, w, 5);
  c.fillRect(0, h - 5, w, 5);
}
const juice = (color: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 0, w, 0);
  for (const [at, light] of [
    [0, "rgb(40 10 40 / 0.35)"],
    [0.28, "rgb(255 255 255 / 0)"],
    [0.36, "rgb(255 255 255 / 0.45)"],
    [0.44, "rgb(255 255 255 / 0)"],
    [1, "rgb(40 10 40 / 0.35)"],
  ] as const)
    g.addColorStop(at, light);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};
