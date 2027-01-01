import * as T from "three";
import type { Glassware, Three } from "../lab/data";
import { pieces } from "../lab/elements";
import { glassware } from "../lab/glassware";
import { type Letters, NameSet } from "../lab/names";
import type { Shot, Stage } from "../live";
import { Mark } from "./choices";
import { Craft } from "./craft";
import { fromGround, type Ground } from "./grounds";
import { sign } from "./paint";
import { bright, drawn, flat, Many } from "./things";
import { Bubbles, Grows, toon, Vessel } from "./vessels";

/** The table stands along the brick house, and one looks at it from the middle of the street. */
const TABLE: Ground = [-10.1, 22.75, Math.PI / 2];
/** A point of the street as the table sees it: to its right, and how far before it. */
export const fromTable = (x: number, z: number) => fromGround(TABLE, x, z);
/** From which side the camera looks at it. */
export const TABLE_SIDE = TABLE[2];
/** How high its top is. */
const TOP = 1;
/** Where the circles lie before it, for two, three and four of them. */
const row = (n: number, apart: number) =>
  Array.from({ length: n }, (_, i): [number, number] => [(i - (n - 1) / 2) * apart, 2.6]);
const spots = new Map([
  [2, row(2, 1.38)],
  [3, row(3, 1.06)],
  [4, row(4, 0.78)],
]);
/** How large they are, by how many there are. */
const SIZES: Readonly<Record<number, number>> = { 2: 0.53, 3: 0.46, 4: 0.34 };
/** A picture that is wider than high has room for larger ones, and further apart. */
const WIDER = { size: 1.28, apart: 1.34 };

/** The fifteen steps of the scale, from the strongest acid to the strongest base. Seven, in the middle, is green. */
const SCALE = [
  "#e0203c",
  "#e5363a",
  "#ea5233",
  "#ee752e",
  "#f09a2e",
  "#edc03a",
  "#b4cf48",
  "#3fc566",
  "#2eb48c",
  "#2d9dba",
  "#3c80d6",
  "#4c64dd",
  "#654fdb",
  "#7c40d2",
  "#9637c6",
] as const;
/**
 * Where on the scale so many parts too much stand. An acid that is strong stays far from the middle as long as any of it is
 * left: ten times less of it is only one step. So the colour jumps with the last part.
 */
export function stepOf(left: number): number {
  const far = left ? 2 - Math.log10(Math.abs(left)) : 7;
  return left < 0 ? 14 - far : far;
}
const shade = (at: number) => {
  const [a, k] = [Math.floor(at), at % 1];
  return new T.Color(SCALE[a] ?? SCALE[7]).lerp(new T.Color(SCALE[Math.min(14, a + 1)] ?? SCALE[7]), k);
};
const METAL = {
  Mg: "#dfe5ea",
  Zn: "#aebccb",
  Fe: "#82868f",
  Cu: "#d07a45",
  Au: "#f2c33d",
  "?": "#a9aeb8",
} as const;
const GREY = "#a9aeb8";

/** What stands on the table now. */
export type OnTable =
  | {
      set: "bowl";
      /** Parts of acid left over, or below 0 of base. */
      left: number;
      met: number;
      /** What was added is told and lies before the two flasks, and what is in the bowl isn't. */
      told: { acid: number; base: number } | null;
      /** What came out may be written. */
      says: boolean;
    }
  | {
      set: "tubes";
      tubes: readonly { metal: string; fizz: number; grey?: boolean }[];
      ran: boolean;
    }
  | { set: "foam"; ways: readonly string[]; ran: boolean; sinks: boolean }
  | { set: "silver"; metals: readonly string[]; ran: boolean; says: boolean };

const TOKEN = ["H", "OH", "H2O"] as const;
type Token = (typeof TOKEN)[number];
/** So many of each there can be at once. */
const MOST = 14;
const ACID = { x: -1.42, y: TOP + 0.42, r: 0.3, h: 0.86 };
const BASE = { ...ACID, x: 1.42 };
const BOWL = { r: 0.76, h: 1.2 };
/** Seconds between two parts that go in, and how long one is on its way. */
const EACH = 0.3;
const FLIES = 0.6;

/** A formula with its middle at a point, each element in its own colour. `most`: how wide it may be. */
function formula(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, most = 1e9) {
  const all = pieces(text);
  const font = (low: boolean, s: number) => {
    c.font = `800 ${low ? s * 0.62 : s}px ${sign.font}`;
  };
  const wide = (s: number) =>
    all.reduce((sum, p) => {
      font(p.low, s);
      return sum + c.measureText(p.text).width;
    }, 0);
  const s = size * Math.min(1, most / wide(size));
  c.direction = "ltr";
  c.textBaseline = "middle";
  c.textAlign = "left";
  let at = x - wide(s) / 2;
  for (const p of all) {
    font(p.low, s);
    c.fillStyle = p.colour ?? "#fff";
    c.fillText(p.text, at, y + (p.low ? s * 0.24 : 0) + s * 0.05);
    at += c.measureText(p.text).width;
  }
}
/** The same in a circle on the ground. In the near half, so whoever stands there doesn't hide it. */
export const inCircleOf = (text: string) => (c: CanvasRenderingContext2D, w: number) =>
  formula(c, text, w / 2, w * 0.62, w * 0.42, w * 0.66);

/** One part as a ball of glass with its letters, as everywhere in this street. */
function ball(c: CanvasRenderingContext2D, w: number, token: Token) {
  const r = w * 0.46;
  c.translate(w / 2, w / 2);
  const edge = { H: "#ffb3ab", OH: "#c9b2ff", H2O: "#aef0ff" }[token];
  const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  g.addColorStop(0, "rgb(12 16 30 / 0.5)");
  g.addColorStop(0.8, "rgb(12 16 30 / 0.66)");
  g.addColorStop(1, "rgb(12 16 30 / 0.3)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = w * 0.045;
  c.beginPath();
  c.arc(0, 0, r * 0.93, 0, 7);
  c.stroke();
  c.fillStyle = "#fff";
  c.globalAlpha = 0.85;
  c.beginPath();
  c.ellipse(-r * 0.5, -r * 0.58, r * 0.2, r * 0.11, -0.7, 0, 7);
  c.fill();
  c.globalAlpha = 1;
  formula(c, token, 0, 0, w * { H: 0.56, OH: 0.44, H2O: 0.36 }[token]);
}

export class ExperimentTable {
  readonly group = new T.Group();
  readonly #craft: Craft;
  readonly #stage: Stage;
  readonly #names = new NameSet(9);
  readonly #sets: Record<OnTable["set"], T.Group>;
  readonly #rise: Record<OnTable["set"], number> = { bowl: 0, tubes: 0, foam: 0, silver: 0 };
  readonly #vessels: Vessel[] = [];
  readonly #tokens = new Map<Token, Many>();
  readonly #bowl: Vessel;
  readonly #tubes: Vessel[];
  readonly #rods: T.InstancedMesh;
  readonly #rodAt: number[] = [0, 0, 0, 0];
  readonly #bubbles: Bubbles;
  readonly #cones: Vessel[];
  readonly #foam: Grows[];
  readonly #tanks: Vessel[];
  readonly #trees: T.Mesh[];
  readonly #silver: Grows[];
  readonly #helpers: Readonly<Record<string, T.Object3D>>[];
  readonly #pane: T.Group;
  readonly #halo: T.Mesh;
  readonly #marks: { end: readonly Mark[]; now: Mark };
  readonly #static: { dispose(): void }[] = [];
  #on: OnTable | null = null;
  /** What is in the bowl as one sees it: it follows, one part after the other. */
  #inside: { token: Token; i: number }[] = [];
  #left = 0;
  #met = 0;
  #soon: { after: number; go: () => void }[] = [];
  #scale = 7;
  #time = 0;

  constructor(stage: Stage, light: boolean) {
    this.#stage = stage;
    const [x, z, turn] = TABLE;
    const c = new Craft(stage, x, z, turn);
    this.#craft = c;
    const { scene, data, calm } = stage;
    c.solid(0, 0, 4.3, 1.2);

    // ---- the table itself: a slab of stone on two pillars, and a shelf of wood under it
    const stone = { color: "#8b86a3", seed: 3 };
    c.add(c.brick({ wide: 4.3, high: 0.15, deep: 1.25, ...stone }), 0, TOP - 0.15, 0);
    for (const s of [-1, 1]) {
      c.add(c.brick({ wide: 0.42, high: TOP - 0.15, deep: 1.02, color: "#77728f", seed: 5 }), s * 1.84, 0, 0);
      c.add(c.brick({ wide: 0.6, high: 0.1, deep: 1.16, color: "#6b6684", seed: 8 }), s * 1.84, 0, 0);
    }
    c.add(c.brick({ wide: 3.3, high: 0.07, deep: 0.86, color: "#7b4a38", seed: 4 }), 0, 0.3, 0);

    const copper = this.#own(toon("#c4733f", { shine: 0.6 }));
    const pipe = (points: readonly Three[], thick = 0.032, to: T.Object3D = c.group) => {
      const way = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
      const m = new T.Mesh(
        this.#own(new T.TubeGeometry(way, points.length * 9, thick, light ? 6 : 8)),
        copper,
      );
      to.add(m);
      return m;
    };
    // What is round is made in the street itself, and what is straight where the table stands.
    const set = () => {
      const g = new T.Group();
      this.group.add(g);
      return g;
    };
    this.#sets = { bowl: set(), tubes: set(), foam: set(), silver: set() };
    const inner = (to: T.Group) => {
      const g = new T.Group();
      g.position.copy(c.group.position);
      g.rotation.copy(c.group.rotation);
      to.add(g);
      return g;
    };

    const bowl = this.#sets.bowl;
    const here = inner(bowl);

    // ---- the scale: fifteen glasses on a bow of copper behind the bowl. The other experiments don't need it, so then it isn't there
    const bow = (i: number): Three => {
      const k = (i - 7) / 7;
      return [k * 1.96, TOP + 1.72 - 0.54 * k * k, -0.42];
    };
    const steps = SCALE.map((hue, i): Glassware => {
      const [a, b, d] = c.out(bow(i));
      const q = new T.Color(hue).convertLinearToSRGB();
      return ["tube", a, b - 0.34, d, 0.088, 0.56, [q.r, q.g, q.b], 0.74];
    });
    for (const up of [0, -0.24])
      pipe(
        Array.from({ length: 15 }, (_, i): Three => {
          const [a, b, d] = bow(i);
          return [a, b + up, d + 0.1];
        }),
        0.022,
        here,
      );
    for (const s of [-1, 1])
      pipe(
        [
          [s * 1.96, TOP, -0.42],
          [s * 1.96, TOP + 0.6, -0.42],
          [s * 1.96, TOP + 1.1, -0.34],
        ],
        0.03,
        here,
      );
    // Glass on the shelf, as in every laboratory. Only where no letters stand before it.
    const list: Glassware[] = [];
    const shelf = ["#6a46d8", "#2fb9a4"];
    shelf.forEach((hue, i) => {
      const [a, , d] = c.out([i ? 0.47 : -0.47, 0, 0.16]);
      const q = new T.Color(hue).convertLinearToSRGB();
      const kind = i % 2 ? "cone" : "flask";
      list.push([kind, a, 0.37, d, 0.15, 0.4, [q.r, q.g, q.b], i % 2 ? 0.42 : 0.5]);
    });
    const shared = {
      time: scene.time,
      low: { value: -1e3 },
      mist: data.mood.mist as Three,
      round: light ? 20 : 32,
    };
    const add = (glasses: readonly Glassware[], to: T.Object3D) => {
      const { inside, clear } = glassware({ ...shared, list: glasses });
      for (const m of [inside, clear]) {
        if (!m) continue;
        m.frustumCulled = false;
        to.add(m);
        this.#static.push(m.geometry, m.material);
      }
      clear.renderOrder = 8;
    };
    add(list, this.group);
    add(steps, bowl);

    // ---- the bowl between the two flasks
    const vessel = (kind: Glassware[0], at: Three, r: number, h: number, to: T.Group) => {
      const v = new Vessel(stage, kind, c.out(at), r, h, light);
      this.#vessels.push(v);
      to.add(v.group);
      return v;
    };
    this.#bowl = vessel("beaker", [0, TOP, 0.05], BOWL.r, BOWL.h, bowl);
    const [red, violet] = [SCALE[1], SCALE[13]].map((h) => new T.Color(h).convertLinearToSRGB());
    add(
      [ACID, BASE].map(({ x: a, y, r, h }, i): Glassware => {
        const q = (i ? violet : red) ?? new T.Color();
        const [wx, wy, wz] = c.out([a, y, 0.02]);
        return ["flask", wx, wy, wz, r, h, [q.r, q.g, q.b], 0.56];
      }),
      bowl,
    );
    for (const s of [-1, 1]) {
      const at = s * ACID.x * -1;
      // A ring that holds the flask, on three legs, and a pipe that leads to the bowl.
      const ring = new T.Mesh(this.#own(new T.TorusGeometry(0.26, 0.028, 8, 24)), copper);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(at, ACID.y + 0.14, 0.02);
      here.add(ring);
      for (const a of [0.5, 2.6, 4.71]) {
        const [p, q] = [Math.cos(a), Math.sin(a)];
        pipe(
          [
            [at + p * 0.26, ACID.y + 0.14, 0.02 + q * 0.26],
            [at + p * 0.33, TOP + 0.2, 0.02 + q * 0.33],
            [at + p * 0.37, TOP, 0.02 + q * 0.37],
          ],
          0.022,
          here,
        );
      }
      pipe(
        [
          [at, ACID.y + 0.03, 0.02],
          [at - s * 0.04, ACID.y - 0.12, 0.02],
          [at - s * 0.38, ACID.y - 0.1, 0.02],
          [at - s * 0.56, ACID.y + 0.62, 0.02],
          [at - s * 0.88, ACID.y + 0.84, 0.03],
          [at - s * 0.94, ACID.y + 0.66, 0.04],
        ],
        0.03,
        here,
      );
    }
    for (const token of TOKEN) {
      const px = 160;
      const map = this.#own(drawn(px, px, (k, w) => ball(k, w, token)));
      const m = new Many(stage, flat(1, 1), bright(map), MOST);
      m.mesh.renderOrder = 9;
      this.#tokens.set(token, m);
      bowl.add(m.mesh);
    }

    // ---- four tubes with acid, and a rod of metal for each
    const tubes = this.#sets.tubes;
    const rack = inner(tubes);
    this.#tubes = [0, 1, 2, 3].map((i) =>
      vessel("tube", [this.#tubeAt(i, 4), TOP + 0.1, 0.06], 0.21, 1.12, tubes),
    );
    this.#rods = new T.InstancedMesh(
      this.#own(new T.CapsuleGeometry(0.075, 0.44, 4, light ? 10 : 14)),
      this.#own(rodPaint()),
      4,
    );
    this.#rods.frustumCulled = false;
    this.#rods.renderOrder = 3;
    rack.add(this.#rods);
    for (let i = 0; i < 4; i++) this.#rods.setColorAt(i, new T.Color(1, 1, 1));
    const wood = { deep: 0.4, color: "#7b4a38" };
    rack.add(at(c.brick({ wide: 3.3, high: 0.1, ...wood, seed: 6 }), 0, TOP, 0.06));
    const [ax, , az] = [Math.cos(turn), 0, -Math.sin(turn)];
    this.#bubbles = new Bubbles(
      this.#tubes.map((_, i) => c.out([this.#tubeAt(i, 4), TOP + 0.24, 0.2])),
      0.15,
      0.82,
      light ? 26 : 40,
      [ax, 0, az],
    );
    tubes.add(this.#bubbles.mesh);

    // ---- two flasks whose foam comes over the edge
    const foam = this.#sets.foam;
    const before = inner(foam);
    this.#cones = [-1, 1].map((s) => vessel("cone", [s * 0.94, TOP + 0.13, 0.06], 0.46, 0.98, foam));
    const white = toon("#ecd9e6", { shine: 0.15 });
    this.#foam = [-1, 1].map((s) => {
      const g = new Grows(
        new T.IcosahedronGeometry(1, light ? 1 : 2),
        white.clone(),
        foamOf(s * 0.94, s, light ? 90 : 150),
      );
      g.mesh.renderOrder = 10;
      before.add(g.mesh);
      return g;
    });
    white.dispose();
    this.#helpers = [-1, 1].map((s) => {
      const all = this.#beside(s * 0.94);
      for (const o of Object.values(all)) before.add(o);
      return all;
    });

    // ---- two glasses in which silver grows, or doesn't
    const silver = this.#sets.silver;
    const inSilver = inner(silver);
    this.#tanks = [-1, 1].map((s) => vessel("beaker", [s * 0.94, TOP, 0.05], 0.66, 1.3, silver));
    const { wood: branches, twigs } = treeOf();
    this.#trees = [-1, 1].map((s) => {
      const m = new T.Mesh(branches, toon(METAL.Cu, { shine: 0.6 }));
      this.#static.push(m.material);
      m.position.set(s * 0.94, TOP + 0.1, 0.05);
      m.renderOrder = 3;
      inSilver.add(m);
      return m;
    });
    this.#static.push(branches);
    const shard = new T.OctahedronGeometry(1, 0).scale(0.34, 1, 0.34);
    this.#silver = [-1, 1].map((s) => {
      const g = new Grows(shard.clone(), toon("#eef3fa", { shine: 0.9 }), twigs);
      g.mesh.position.set(s * 0.94, TOP + 0.1, 0.05);
      g.mesh.renderOrder = 4;
      inSilver.add(g.mesh);
      return g;
    });
    shard.dispose();

    // ---- the glass in front of what is only looked at
    this.#pane = new T.Group();
    c.add(this.#pane, 0, 0, 0.78);
    const [w, lo, hi] = [2.0, TOP + 0.02, TOP + 2.35];
    for (const line of [
      [
        [-w, lo, 0],
        [-w, hi, 0],
      ],
      [
        [w, lo, 0],
        [w, hi, 0],
      ],
      [
        [-w, hi, 0],
        [w, hi, 0],
      ],
      [
        [-w, lo, 0],
        [w, lo, 0],
      ],
    ] as Three[][])
      pipe([line[0] ?? [0, 0, 0], line[1] ?? [0, 0, 0]], 0.03, this.#pane);
    const sheen = this.#own(
      drawn(512, 256, (k, a, b) => {
        for (const [from, wide, much] of [
          [0.1, 0.1, 0.16],
          [0.24, 0.03, 0.12],
          [0.72, 0.07, 0.13],
        ] as const) {
          k.fillStyle = `rgb(225 236 255 / ${much})`;
          k.beginPath();
          k.moveTo(a * (from + 0.14), 0);
          k.lineTo(a * (from + 0.14 + wide), 0);
          k.lineTo(a * (from + wide), b);
          k.lineTo(a * from, b);
          k.fill();
        }
      }),
    );
    const glass = new T.Mesh(flat(w * 2, hi - lo), bright(sheen));
    glass.position.y = (hi + lo) / 2;
    glass.renderOrder = 11;
    this.#pane.add(glass);
    this.#static.push(glass.geometry, glass.material);

    // ---- where one is on the scale
    const light_ = this.#own(
      drawn(128, 128, (k, a) => {
        const g = k.createRadialGradient(a / 2, a / 2, 0, a / 2, a / 2, a / 2);
        g.addColorStop(0, "rgb(255 252 235 / 0.7)");
        g.addColorStop(0.4, "rgb(255 240 190 / 0.4)");
        g.addColorStop(1, "rgb(255 240 190 / 0)");
        k.fillStyle = g;
        k.fillRect(0, 0, a, a);
      }),
    );
    this.#halo = new T.Mesh(flat(0.66, 1.15), bright(light_));
    this.#static.push(this.#halo.geometry, this.#halo.material as T.Material);
    this.#halo.renderOrder = 9;
    c.group.add(this.#halo);
    const label = (i: number): Three => {
      const [a, b, d] = bow(i);
      return c.out([a * 0.97, b + 0.42, d]);
    };
    this.#marks = {
      end: [new Mark("0", label(0), 0.62), new Mark("14", label(14), 0.62)],
      now: new Mark("7", label(7), 0.85),
    };
    for (const m of [...this.#marks.end, this.#marks.now]) this.group.add(m.mesh);
    this.#bow = bow;
    this.#label = label;

    scene.scene.add(this.group);
    scene.glows.push(this.group);
    this.group.add(this.#names.group);
    this.step(0, null, false, [800, 1]);
    if (calm) for (const v of this.#vessels) v.step(9);
  }
  readonly #bow: (i: number) => Three;
  readonly #label: (i: number) => Three;
  #own<D extends { dispose(): void }>(d: D): D {
    this.#static.push(d);
    return d;
  }
  #tubeAt(i: number, n: number) {
    return (i - (n - 1) / 2) * 0.82;
  }
  /** What tells one flask from the other: a flame or ice under it, and the helper as powder, as a lump, or not there. */
  #beside(x: number): Record<string, T.Object3D> {
    const own = <M extends T.Mesh>(m: M) => {
      this.#own(m.geometry);
      this.#own(m.material as T.Material);
      return m;
    };
    const plate = (colour: string, glow: string) => {
      const g = new T.Group();
      g.add(
        at(own(new T.Mesh(new T.CylinderGeometry(0.5, 0.54, 0.12, 28), toon(colour))), x, TOP + 0.06, 0.06),
      );
      const map = this.#own(
        drawn(128, 64, (k, w, h) => {
          const q = k.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
          q.addColorStop(0, glow);
          q.addColorStop(1, "rgb(0 0 0 / 0)");
          k.fillStyle = q;
          k.fillRect(0, 0, w, h);
        }),
      );
      const light = own(new T.Mesh(flat(1.7, 0.62), bright(map)));
      light.renderOrder = 7;
      g.add(at(light, x, TOP + 0.14, 0.62));
      return g;
    };
    const dark = "#9a63cf";
    const powder = new T.Group();
    powder.add(
      at(own(new T.Mesh(new T.ConeGeometry(0.3, 0.13, 20), toon(dark, { shine: 0 }))), x, TOP + 0.24, 0.06),
    );
    const lump = new T.Group();
    const stone = own(new T.Mesh(new T.DodecahedronGeometry(0.15), toon(dark, { shine: 0.2 })));
    lump.add(at(stone, x, TOP + 0.31, 0.06));
    for (const g of [powder, lump])
      g.traverse((o) => {
        o.renderOrder = 3;
      });
    return {
      warm: plate("#c2532f", "rgb(255 150 60 / 0.75)"),
      cold: plate("#a9d8ee", "rgb(150 220 255 / 0.6)"),
      powder,
      lump,
    };
  }

  /** From where one sees it. `up`: the picture is higher than wide. */
  shot(up: boolean): Shot {
    return up
      ? this.#craft.shot([0, 4.5, 8.7], [0, 0.42, 0], 57)
      : // From higher up, so that what stands on the table begins under the words at the top.
        this.#craft.shot([0, 5.8, 5.4], [0, 1.13, 0], 54);
  }
  /** Where so many circles lie, in the street. A low picture has less room before the table. */
  places(n: number, up: boolean): [x: number, z: number][] {
    return (spots.get(n) ?? []).map(([x, z]) =>
      this.#craft.spot(x * (up ? 1 : WIDER.apart), up ? z : z - 1.05),
    );
  }
  size(n: number, up: boolean) {
    // Two are large already, and the words under them have to stay in the picture.
    return n === 2 && !up ? 0.55 : (SIZES[n] ?? 0.5) * (up ? 1 : WIDER.size);
  }
  /** What the light of the player goes to. */
  aim(i: number, n: number): Three {
    const on = this.#on;
    if (on?.set === "bowl") return this.#craft.out([n === 2 ? (i ? BASE.x : ACID.x) : 0, TOP + 0.9, 0.3]);
    if (on?.set === "tubes" && on.tubes.length === n)
      return this.#craft.out([this.#tubeAt(i, n), TOP + 1, 0.3]);
    return this.#craft.out([n === 2 ? (i ? 0.94 : -0.94) : 0, TOP + 0.9, 0.3]);
  }

  /** `fresh`: it is another experiment, so nothing comes from what was there. */
  show(on: OnTable, fresh: boolean) {
    const was = fresh ? null : this.#on;
    this.#on = on;
    if (!was) this.#soon = [];
    if (on.set === "bowl") this.#pours(on, was?.set === "bowl" ? was : null);
    if (on.set === "tubes") this.#dips(on, !was);
    if (on.set === "foam") this.#foams(on, !was);
    if (on.set === "silver") this.#grows(on, !was);
  }

  /** What was chosen is still on its way, and one hasn't seen yet what comes of it. */
  get busy(): boolean {
    const on = this.#on;
    if (on?.set === "bowl") return this.#soon.length > 0;
    if (on?.set === "tubes") return on.ran && on.tubes.some((_, i) => (this.#rodAt[i] ?? 0) < 1);
    // The quick one tells. For the slow one nobody waits.
    const [all, much] =
      on?.set === "foam" ? [this.#foam, 0.97] : on?.set === "silver" ? [this.#silver, 0.6] : [[], 0];
    return all.some((g) => g.speed >= 0.2 && g.k < g.goal * much);
  }

  // ---- the bowl
  /** Where the parts that are left stand in the bowl, and under them those that met. */
  #slot(i: number) {
    const [col, line] = [i % 3, Math.floor(i / 3)];
    return this.#token([(col - 1) * 0.42, TOP + 0.94 - line * 0.35, 0.88], 0.38);
  }
  #pair(i: number) {
    return this.#token([((i % 3) - 1) * 0.42, TOP + 0.3 + Math.floor(i / 3) * 0.34, 0.9], 0.38);
  }
  #token(at: Three, size: number) {
    const [x, y, z] = this.#craft.out(at);
    return { x, y, z, turn: TABLE[2], size };
  }
  #flask(acid: boolean) {
    return this.#token([acid ? ACID.x : BASE.x, ACID.y + 0.36, 0.4], 0.2);
  }
  #free(token: Token) {
    const used = new Set(this.#inside.filter((t) => t.token === token).map((t) => t.i));
    for (let i = 0; i < MOST; i++) if (!used.has(i)) return i;
    return 0;
  }
  #pours(on: Extract<OnTable, { set: "bowl" }>, was: Extract<OnTable, { set: "bowl" }> | null) {
    const back = was && (on.met < was.met || on.left === was.left);
    if (!was || back) {
      if (was && on.left === was.left && on.met === was.met) return;
      this.#soon = [];
      for (const m of this.#tokens.values()) for (let i = 0; i < MOST; i++) m.put(i, null);
      this.#inside = [];
      this.#left = on.left;
      this.#met = on.met;
      for (let i = 0; i < Math.abs(on.left); i++) {
        const token = on.left > 0 ? "H" : "OH";
        this.#inside.push({ token, i });
        this.#tokens.get(token)?.put(i, this.#slot(i));
      }
      for (let i = 0; i < Math.min(6, on.met); i++) this.#tokens.get("H2O")?.put(i, this.#pair(i));
      if (on.told) {
        // What was added stands before its flask.
        for (let i = 0; i < on.told.acid; i++) this.#tokens.get("H")?.put(8 + i, this.#spent(true, i));
        for (let i = 0; i < on.told.base; i++) this.#tokens.get("OH")?.put(8 + i, this.#spent(false, i));
      }
      this.#colour(!was);
      return;
    }
    if (on.told) {
      // Now one sees all the pairs that there were.
      for (let i = this.#met; i < on.met; i++) {
        const k = i - this.#met;
        this.#soon.push({
          after: 0.12 * k,
          go: () => this.#tokens.get("H2O")?.send(i, this.#pair(i), { long: 0.4 }),
        });
      }
      this.#met = on.met;
      return;
    }
    const acid = on.left + 0 > was.left;
    const many = Math.abs(on.left - was.left);
    for (let k = 0; k < many; k++) this.#soon.push({ after: k * EACH, go: () => this.#adds(acid) });
  }
  /** One part flies into the bowl. There it meets one of the other kind and both are water, or it stays. */
  #adds(acid: boolean) {
    const token: Token = acid ? "H" : "OH";
    const mine = this.#tokens.get(token);
    const i = this.#free(token);
    const other = this.#left && this.#left > 0 !== acid ? this.#inside.pop() : undefined;
    mine?.put(i, this.#flask(acid));
    this.#left += acid ? 1 : -1;
    if (!other) {
      this.#inside.push({ token, i });
      mine?.send(i, this.#slot(this.#inside.length - 1), { long: FLIES, high: 0.5 });
      this.#soon.push({ after: FLIES, go: () => this.#colour() });
      return;
    }
    const to = this.#slot(this.#inside.length);
    mine?.send(i, { ...to, x: to.x + 0.03 }, { long: FLIES, high: 0.5 });
    const n = this.#met++;
    this.#soon.push({
      after: FLIES,
      go: () => {
        mine?.send(i, null, { long: 0.16 });
        this.#tokens.get(other.token)?.send(other.i, null, { long: 0.16 });
        const water = this.#tokens.get("H2O");
        water?.put(n, { ...to, size: 0.1 });
        water?.send(n, this.#pair(n), { after: 0.08, long: 0.5 });
        this.#colour();
      },
    });
  }
  #spent(acid: boolean, i: number) {
    const side = acid ? ACID.x : BASE.x;
    const [col, line] = [i % 3, Math.floor(i / 3)];
    return this.#token([side + (col - 1) * 0.3, TOP + 0.5 - line * 0.3, 0.78], 0.3);
  }
  /** The colour of what is in the bowl now, and the light on the scale. */
  #colour(now = false) {
    this.#scale = stepOf(this.#inside.reduce((n, t) => n + (t.token === "H" ? 1 : -1), 0));
    this.#bowl.fill(shade(this.#scale), 0.86, now);
  }

  // ---- the metals
  #dips(on: Extract<OnTable, { set: "tubes" }>, fresh: boolean) {
    const n = on.tubes.length;
    this.#tubes.forEach((v, i) => {
      const one = on.tubes[i];
      v.group.visible = !!one;
      // The tubes were made for four, and stand closer together when there are fewer.
      const by = one ? this.#tubeAt(i, n) - this.#tubeAt(i, 4) : 0;
      const [x, , z] = this.#craft.out([by, 0, 0]);
      const [a, , b] = this.#craft.out([0, 0, 0]);
      v.group.position.set(x - a, 0, z - b);
      if (fresh) {
        v.fill("#f2a7b4", 0.66, true);
        this.#rodAt[i] = on.ran ? 1 : 0;
      }
      if (one) {
        const hue = one.grey ? GREY : (METAL[one.metal as keyof typeof METAL] ?? GREY);
        this.#rods.setColorAt(i, new T.Color(hue).convertLinearToSRGB());
      }
      this.#bubbles.set(i, one && on.ran ? one.fizz : 0);
    });
    if (this.#rods.instanceColor) this.#rods.instanceColor.needsUpdate = true;
    const [x, , z] = this.#craft.out([(4 - n) * 0.41, 0, 0]);
    const [a, , b] = this.#craft.out([0, 0, 0]);
    this.#bubbles.mesh.position.set(x - a, 0, z - b);
  }

  // ---- the foam
  #foams(on: Extract<OnTable, { set: "foam" }>, fresh: boolean) {
    on.ways.forEach((way, i) => {
      const other = on.ways[1 - i] ?? "";
      const quick = way === "warm" || way === "powder" || way === "with";
      const grain = way === "warm" || way === "cold" || way === "with" ? "powder" : way;
      for (const [name, o] of Object.entries(this.#helpers[i] ?? {}))
        o.visible = name === way || name === grain;
      const foam = this.#foam[i];
      const v = this.#cones[i];
      if (!foam || !v) return;
      if (fresh) {
        foam.clear();
        v.fill("#bfe3f2", 0.5, true);
      }
      // Without a helper it goes so slowly that nothing is seen.
      foam.speed = on.sinks ? 0.4 : quick ? 0.42 : way === "without" ? 0.006 : 0.085;
      foam.goal = !on.ran ? 0 : on.sinks ? 0 : way === "without" ? 0.04 : other ? 1 : 0;
    });
  }

  // ---- the silver
  #grows(on: Extract<OnTable, { set: "silver" }>, fresh: boolean) {
    on.metals.forEach((metal, i) => {
      const [tree, tank, silver] = [this.#trees[i], this.#tanks[i], this.#silver[i]];
      if (!tree || !tank || !silver) return;
      const paint = tree.material as T.ShaderMaterial;
      const hue = METAL[metal as keyof typeof METAL] ?? METAL.Cu;
      (paint.uniforms.c as T.IUniform<T.Color>).value.set(hue).convertLinearToSRGB();
      const mine = metal === "Cu" && on.ran;
      if (fresh) silver.clear();
      silver.speed = 0.2;
      silver.goal = mine ? 1 : 0;
      tank.fill(mine ? "#3f93e0" : "#c3d9e6", 0.84, fresh);
    });
  }

  /** What each thing is made of, in letters. */
  #letters(): Letters[] {
    const on = this.#on;
    const all: Letters[] = [];
    if (!on) return all;
    const tell = (key: string, name: string, at: Three, over = 0, high = 15) =>
      all.push({ key, name, at: new T.Vector3(...this.#craft.out(at)), over, high });
    if (on.set === "bowl") {
      tell("acid", "HCl", [ACID.x, TOP - 0.08, 0.72]);
      tell("base", "NaOH", [BASE.x, TOP - 0.08, 0.72]);
      if (on.says) tell("bowl", "H2O + NaCl", [0, TOP + BOWL.h + 0.2, 0.4], 0, 17);
    }
    if (on.set === "tubes") {
      const n = on.tubes.length;
      for (const [i, { metal }] of on.tubes.entries())
        tell(`${i}`, metal, [this.#tubeAt(i, n), TOP + 1.95, 0.1], 0, 17);
      tell("acid", "HCl", [0, TOP - 0.1, 0.74], 0, 15);
      const most = on.tubes.reduce((a, t, i) => (t.fizz > (on.tubes[a]?.fizz ?? 0) ? i : a), 0);
      if (on.ran) tell("gas", "H2", [this.#tubeAt(most, n), TOP + 1.42, 0.1], 0, 14);
    }
    if (on.set === "foam")
      [-0.94, 0.94].forEach((x, i) => {
        tell(`in${i}`, "H2O2", [x, TOP - 0.08, 0.72], 0, 15);
        if ((this.#foam[i]?.k ?? 0) > 0.6) tell(`out${i}`, "O2", [x, TOP + 2.3, 0.1], 0, 17);
      });
    if (on.set === "silver")
      on.metals.forEach((metal, i) => {
        const x = i ? 0.94 : -0.94;
        tell(`m${i}`, metal, [x, TOP + 0.38, 0.72], 0, 15);
        const grew = (this.#silver[i]?.k ?? 0) > 0.55;
        if (grew) tell(`ag${i}`, "Ag", [x, TOP + 1.52, 0.1], 0, 17);
        tell(`in${i}`, grew && on.says ? "Cu(NO3)2" : "AgNO3", [x, TOP - 0.12, 0.7], 0, 14);
      });
    return all;
  }

  /** `cam`: null before the first picture. The last is how many pixels high the page is, and how many real ones each has. */
  step(dt: number, cam: T.PerspectiveCamera | null, near: boolean, [tall, ratio]: readonly [number, number]) {
    const { calm } = this.#stage;
    this.#time += dt;
    for (const s of this.#soon) s.after -= calm ? 9 : dt;
    const due = this.#soon.filter((s) => s.after <= 0);
    this.#soon = this.#soon.filter((s) => s.after > 0);
    for (const s of due) s.go();
    const on = this.#on?.set;
    for (const [name, g] of Object.entries(this.#sets) as [OnTable["set"], T.Group][]) {
      const k = on === name ? Math.min(1, this.#rise[name] + (calm ? 1 : dt * 2.6)) : 0;
      this.#rise[name] = k;
      g.visible = k > 0;
      g.position.y = (1 - k) ** 3 * 0.5;
    }
    this.#pane.visible = on === "foam" || on === "silver";
    for (const v of this.#vessels) v.step(dt);
    for (const m of this.#tokens.values()) m.step(dt);
    for (const g of [...this.#foam, ...this.#silver]) g.step(dt, calm);
    if (on === "tubes" && this.#on?.set === "tubes") this.#dip(dt, this.#on);
    // The light goes along the scale to where the bowl is.
    const shines = on === "bowl";
    this.#halo.visible = shines;
    for (const m of [...this.#marks.end, this.#marks.now]) m.mesh.visible = false;
    if (shines) {
      const i = Math.round(this.#scale);
      const [x, y, z] = this.#bow(i);
      this.#halo.position.set(x, y - 0.1, z + 0.14);
    }
    if (!cam) return;
    this.#bubbles.step(dt, tall * ratio, calm);
    const much = near ? 1 : 0;
    if (shines) {
      const i = Math.round(this.#scale);
      this.#marks.now.move(this.#label(i));
      this.#marks.now.write(`${i}`);
      this.#marks.now.step(much, cam);
      this.#marks.end[0]?.step(i > 1 ? much * 0.75 : 0, cam);
      this.#marks.end[1]?.step(i < 13 ? much * 0.75 : 0, cam);
    }
    this.#names.step(dt, near ? this.#letters() : [], cam, tall, calm);
  }
  #dip(dt: number, on: Extract<OnTable, { set: "tubes" }>) {
    const n = on.tubes.length;
    for (let i = 0; i < 4; i++) {
      const was = this.#rodAt[i] ?? 0;
      const k = Math.min(1, Math.max(0, was + (on.ran ? dt * 1.5 : -9) * (this.#stage.calm ? 9 : 1)));
      this.#rodAt[i] = k;
      const s = i < n ? 1 : 1e-4;
      const e = k * k * (3 - 2 * k);
      one.makeRotationZ(0.05).setPosition(this.#tubeAt(i, n), TOP + 1.58 - e * 0.94, 0.06);
      one.scale(size.setScalar(s));
      this.#rods.setMatrixAt(i, one);
    }
    this.#rods.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    for (const v of this.#vessels) v.dispose();
    for (const m of this.#tokens.values()) m.dispose();
    for (const g of [...this.#foam, ...this.#silver]) g.dispose();
    for (const m of [...this.#marks.end, this.#marks.now]) m.dispose();
    for (const d of this.#static) d.dispose();
    this.#rods.dispose();
    this.#bubbles.dispose();
    this.#names.dispose();
    this.#craft.dispose();
  }
}
const one = new T.Matrix4();
const size = new T.Vector3();
const at = <O extends T.Object3D>(o: O, x: number, y: number, z: number): O => {
  o.position.set(x, y, z);
  return o;
};
/** Rods, each in the colour of its metal. */
function rodPaint() {
  const m = toon("#ffffff", { shine: 0.7 });
  m.vertexShader = m.vertexShader
    .replace("varying vec3 vN,vE;", "varying vec3 vN,vE,vC;")
    .replace(
      "m=m*instanceMatrix;",
      "m=m*instanceMatrix;\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif",
    );
  m.fragmentShader = m.fragmentShader
    .replace("uniform vec3 c;varying vec3 vN,vE;", "varying vec3 vN,vE,vC;")
    .replace("void main(){", "void main(){vec3 c=vC;");
  return m;
}

const dice = (seed: number) => {
  let a = seed * 9301 + 49297;
  return () => {
    a = (a * 9301 + 49297) % 233280;
    return a / 233280;
  };
};
/** The places of the foam: first up out of the neck, then over the edge, down the glass and along the table. */
function foamOf(x: number, seed: number, many: number) {
  const r = dice(seed + 7);
  return Array.from({ length: many }, (_, i) => {
    const s = i / many;
    const a = r() * Math.PI * 2;
    let [p, y, q, big] = [0, 0, 0, 0];
    if (s < 0.5) {
      // A column that leans and swells.
      const k = s / 0.5;
      const wide = 0.1 + 0.2 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62);
      p = Math.cos(a) * wide * r() ** 0.5 + Math.sin(k * 5) * 0.05;
      q = Math.sin(a) * wide * r() ** 0.5;
      y = 0.86 + k * 0.92;
      big = 0.13 + r() * 0.07;
    } else if (s < 0.78) {
      const k = (s - 0.5) / 0.28;
      const wide = 0.2 + 0.36 * k;
      p = Math.cos(a) * wide;
      q = Math.abs(Math.sin(a)) * wide * 1.02;
      y = 0.98 - k * 0.86;
      big = 0.115 + r() * 0.06;
    } else {
      const k = (s - 0.78) / 0.22;
      const wide = 0.5 + 0.34 * k * r();
      p = Math.cos(a) * wide * 0.94;
      q = Math.sin(a) * 0.42 + 0.08;
      y = 0.02 + r() * 0.1;
      big = 0.1 + r() * 0.07;
    }
    return {
      from: s,
      at: new T.Matrix4()
        .makeRotationFromEuler(new T.Euler(r() * 3, r() * 3, r() * 3))
        .scale(new T.Vector3(big, big * 0.86, big))
        .setPosition(x + p, TOP + 0.13 + y, 0.06 + q),
    };
  });
}
/** A small tree of wire, and where the crystals sit on it. */
function treeOf() {
  const r = dice(23);
  const tubes: T.BufferGeometry[] = [];
  const twigs: { at: T.Matrix4; from: number }[] = [];
  const up = new T.Vector3(0, 1, 0);
  const branch = (from: T.Vector3, way: T.Vector3, long: number, thick: number, deep: number) => {
    const mid = from
      .clone()
      .addScaledVector(way, long * 0.5)
      .add(new T.Vector3((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06));
    const end = from.clone().addScaledVector(way, long);
    const line = new T.QuadraticBezierCurve3(from, mid, end);
    tubes.push(new T.TubeGeometry(line, 5, thick, 6));
    const n = deep > 1 ? 5 : deep ? 8 : 9;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.6) / n;
      const a = r() * 7;
      const out = new T.Vector3(Math.cos(a), 0.45 + r() * 0.7, Math.sin(a))
        .addScaledVector(way, 0.5)
        .normalize();
      const big = (0.055 + r() * 0.075) * (deep > 1 ? 0.7 : 1);
      const at = line.getPoint(k).addScaledVector(out, big * 0.7);
      twigs.push({
        from: Math.min(0.99, (2 - deep) * 0.24 + k * 0.3 + r() * 0.18),
        at: new T.Matrix4()
          .makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up, out))
          .scale(new T.Vector3(big, big, big))
          .setPosition(at),
      });
    }
    if (!deep) return;
    const many = deep > 1 ? 5 : 3;
    for (let i = 0; i < many; i++) {
      const a = (i / many) * Math.PI * 2 + r();
      const k = deep > 1 ? 0.5 + 0.5 * ((i + 1) / many) : 0.45 + 0.55 * ((i + 1) / many);
      const next = way
        .clone()
        .multiplyScalar(0.75)
        .add(new T.Vector3(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.5))
        .normalize();
      branch(line.getPoint(k), next, long * (0.56 + r() * 0.14), thick * 0.66, deep - 1);
    }
  };
  branch(new T.Vector3(0, 0, 0), up, 0.5, 0.032, 2);
  const wood = mergeTubes(tubes);
  return { wood, twigs };
}
function mergeTubes(all: T.BufferGeometry[]) {
  const xyz: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (const g of all) {
    const n = xyz.length / 3;
    xyz.push(...(g.getAttribute("position").array as Float32Array));
    normal.push(...(g.getAttribute("normal").array as Float32Array));
    for (const i of g.index?.array ?? []) index.push(i + n);
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  out.setIndex(index);
  return out;
}
