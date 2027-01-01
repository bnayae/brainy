import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Board } from "../../yard/signs";
import type { Shot, Stage } from "../live";
import { Craft, figures, INK, plainly, withPlain } from "./craft";
import { GROUNDS } from "./grounds";
import type { Takes } from "./play";
import { Many } from "./things";

/** Where the barrels of glass stand, how high and how wide they are, and what they stand on. */
const TALL = 3.6;
const WIDE = 0.56;
const FOOT = 0.9;
const MOST = 4;
/** What was poured from the first one, from the second one and from the third one, in every barrel. */
export const JUICE = ["#dd5140", "#2aa3ad", "#e3a62c"] as const;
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
  full: readonly number[];
  /** What is written under it: as `figures` reads it. */
  name: string;
}
interface Glass {
  x: number;
  here: boolean;
  juice: { now: number; to: number }[];
}
export class Barrels {
  readonly craft: Craft;
  readonly #glasses: Glass[];
  /** What all of them have alike, and the hoops. Each is drawn once for all the barrels. */
  readonly #alike: T.InstancedMesh[];
  readonly #hoops: T.InstancedMesh;
  /** All the juice in all the barrels, each with what one sees of it from above. */
  readonly #juice: T.InstancedMesh;
  /** What is written under them: one painting, with a place for each. */
  readonly #names: Board;
  readonly #places: T.BufferGeometry;
  #said = "";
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
    const body = new T.CylinderGeometry(WIDE * 0.88, WIDE * 0.88, 1, 32, 1, true).translate(0, 0.5, 0);
    const lid = new T.CircleGeometry(WIDE * 0.87, 32).rotateX(-Math.PI / 2).translate(0, 1, 0);
    const glass = new T.CylinderGeometry(WIDE, WIDE, TALL, 32, 1, true).translate(0, FOOT + TALL / 2, 0);
    const shines = (
      [
        [-0.55, 0.05],
        [0.62, 0.03],
      ] as const
    ).map(([a, w]) =>
      new T.PlaneGeometry(w, TALL * 0.94).translate(
        Math.sin(a) * WIDE * 1.02,
        FOOT + TALL / 2,
        Math.cos(a) * WIDE * 1.02,
      ),
    );
    const caps = [FOOT, FOOT + TALL].map((y) =>
      new T.CylinderGeometry(WIDE * 1.2, WIDE * 1.2, 0.2, 32).translate(0, y, 0),
    );
    const roof = new T.CylinderGeometry(0.12, WIDE * 1.1, 0.34, 32).translate(0, FOOT + TALL + 0.27, 0);
    const alike = (shape: T.BufferGeometry, paint: T.Material, most: number, order = 0) => {
      const all = craft.many(shape, paint, most);
      all.renderOrder = order;
      return all;
    };
    this.#alike = [
      alike(mergeGeometries([...caps, roof]), gold, MOST),
      // Both sides at once, and the light on it after it: it is drawn in one go.
      alike(
        mergeGeometries([tinted(glass, "#e6f6fa", 0.15), ...shines.map((g) => tinted(g, "#ffffff", 0.5))]),
        craft.plain("#ffffff", 1, {
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          forceSinglePass: true,
        }),
        MOST,
        8,
      ),
    ];
    const hoop = new T.TorusGeometry(WIDE * 1.02, 0.036, 6, 36).rotateX(Math.PI / 2);
    this.#hoops = alike(hoop, craft.plain("#b9924f"), MOST * 11, 7);
    // Each juice has its strip of one painting, and each place in a barrel says which strip is its own.
    const all = MOST * JUICE.length;
    const wet = craft.painted(256, 64 * JUICE.length, (c, w, h) => {
      JUICE.forEach((color, i) => {
        c.save();
        c.translate(0, (i * h) / JUICE.length);
        juice(color)(c, w, h / JUICE.length);
        c.restore();
      });
    });
    if (wet instanceof T.ShaderMaterial)
      wet.vertexShader = `attribute float strip;${wet.vertexShader.replace("vU=uv", `vU=vec2(uv.x,1.-(strip+.5)/${JUICE.length}.)`)}`;
    const strips = Float32Array.from({ length: all }, (_, i) => i % JUICE.length);
    const juices = mergeGeometries([plainly(body), plainly(lid, "#ffffff")]);
    juices.setAttribute("strip", new T.InstancedBufferAttribute(strips, 1));
    // What one sees from above is the same juice, lighter.
    const tops = JUICE.map((color) => {
      const c = new T.Color(color)
        .lerp(new T.Color("#ffffff"), 0.35)
        .getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
      return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4))})`;
    });
    this.#juice = alike(
      juices,
      withPlain(wet, `vec4(strip<.5?${tops[0]}:strip<1.5?${tops[1]}:${tops[2]},plain.a)`),
      all,
    );
    this.#juice.count = all;
    this.#glasses = Array.from({ length: MOST }, () => ({
      x: 0,
      here: false,
      juice: JUICE.map(() => ({ now: 0, to: 0 })),
    }));
    this.#names = craft.own(new Board(200 * MOST, 200, 3));
    this.#names.mesh.geometry.dispose();
    this.#places = mergeGeometries(
      Array.from({ length: MOST }, (_, i) => {
        const g = new T.PlaneGeometry(FOOT * 0.94, FOOT * 0.94);
        const uv = g.getAttribute("uv");
        for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / MOST);
        return g;
      }),
    );
    (this.#names.mesh as T.Mesh).geometry = this.#places;
    this.#names.mesh.frustumCulled = false;
    craft.add(this.#names.mesh, 0, FOOT * 0.5, 0.87);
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
    let hoops = 0;
    const places = this.#places.getAttribute("position");
    this.#glasses.forEach((g, i) => {
      const b = all[i];
      g.here = !!b;
      g.x = this.#x(i, all.length);
      // The place of a name that isn't there has no size.
      const half = b ? (FOOT * 0.94) / 2 : 0;
      for (let k = 0; k < 4; k++) places.setX(i * 4 + k, g.x + (k % 2 ? half : -half));
      if (!b) return;
      for (const o of this.#alike) o.setMatrixAt(i, m.makeTranslation(g.x, 0, 0));
      for (let k = 1; k < b.of; k++)
        this.#hoops.setMatrixAt(hoops++, m.makeTranslation(g.x, FOOT + (TALL * k) / b.of, 0));
      g.juice.forEach((j, k) => {
        j.to = b.full[k] ?? 0;
        if (now || this.#calm) j.now = j.to;
      });
    });
    places.needsUpdate = true;
    const said = JSON.stringify(all.map((b) => b.name));
    if (said !== this.#said) {
      this.#said = said;
      this.#names.draw((c, w, h) => {
        all.forEach(({ name }, i) => {
          figures(c, name, (w * (i + 0.5)) / MOST, h / 2, h * 0.84, { color: INK, most: h * 0.96 });
        });
      });
    }
    for (const o of this.#alike) o.count = all.length;
    this.#hoops.count = hoops;
    for (const o of [...this.#alike, this.#hoops]) o.instanceMatrix.needsUpdate = true;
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
    const m = new T.Matrix4();
    this.#glasses.forEach(({ x, here, juice }, i) => {
      let low = 0;
      const highs = juice.map((j) => {
        const way = j.to - j.now;
        if (way) moves = true;
        j.now += Math.sign(way) * Math.min(Math.abs(way), dt * FAST);
        return here && j.now * TALL > 0.004 ? j.now * TALL : 0;
      });
      highs.forEach((high, k) => {
        const n = i * juice.length + k;
        this.#juice.setMatrixAt(n, m.makeScale(+!!high, high, +!!high).setPosition(x, FOOT + low, 0));
        low += high;
      });
    });
    this.#juice.instanceMatrix.needsUpdate = true;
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

/** A shape in one colour, as much as one sees through it, so that it can be drawn together with another one. */
function tinted(g: T.BufferGeometry, color: string, much: number) {
  const { r, g: green, b } = new T.Color(color);
  const many = g.getAttribute("position").count;
  const all = new Float32Array(many * 4);
  for (let i = 0; i < many; i++) all.set([r, green, b, much], i * 4);
  return g.setAttribute("color", new T.BufferAttribute(all, 4));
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
