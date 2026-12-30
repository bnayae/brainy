import { type Group, type Mesh, type Shape, Vector3 } from "three";
import { type Coat, hole, inside, Maker as Make, type Maker, outline, rounded, type XY } from "./maker";
import type { Lacquer } from "./paint";

/**
 * A guitar or a bass. Its strings run along x, from the bridge to the head, and look along z. The low string is
 * above, at +y, where the player's head is. The hand that picks is around x = 0.
 */
export interface Strung {
  group: Group;
  /** How long the string is between the bridge and the nut, and where the nut is. */
  scale: number;
  nut: number;
  /** The height of string `i` (0 is the lowest sound) at x, and of the strings over the neck. */
  string(i: number, x: number): number;
  strings: number;
  over: number;
  /** The middle between two bars, for a finger. */
  fret(n: number): number;
  /** Where the strap is held, at the tail and at the horn. */
  strap: [Vector3, Vector3];
  /** Shakes the strings: how much, at which moment. */
  shake(much: number, time: number): void;
}

interface Neck {
  bridge: number;
  scale: number;
  strings: number;
  frets: number;
  /** Half the width of the strings at the nut and at the bridge. */
  spread: readonly [number, number];
  /** Where the neck goes into the body. */
  joint: number;
  head: readonly (readonly [number, number, number?])[];
  /** Places of the tuners: on the head, and which way their ears point. */
  tuners: readonly (readonly [x: number, y: number, out: number])[];
  thick: number;
}
interface Colors {
  neck: Coat;
  board: Coat;
  head: Coat;
  metal: Coat;
  glow: Coat;
}

const OVER = 0.0045;

function neck(m: Maker, n: Neck, c: Colors) {
  const nut = n.bridge + n.scale;
  const at = (k: number) => n.bridge + n.scale / 2 ** (k / 12);
  const end = at(n.frets) - 0.012;
  const half = (x: number) => n.spread[1] + ((n.spread[0] - n.spread[1]) * (x - n.bridge)) / n.scale + 0.0055;
  // The back of the neck is round, and the board on it is flat.
  const [a, b] = [end, nut + 0.004];
  const rings: XY[][] = [n.joint - 0.03, n.joint + 0.03, nut - 0.03, nut + 0.004].map((x, i) => {
    const h = half(x);
    const deep = n.thick * (i === 0 ? 1.5 : i === 3 ? 0.8 : 1);
    return Array.from({ length: 9 }, (_, k): XY => {
      const t = (k / 8) * Math.PI;
      return [Math.cos(t) * h, -0.005 - Math.sin(t) ** 0.75 * deep];
    });
  });
  const xs = [n.joint - 0.03, n.joint + 0.03, nut - 0.03, nut + 0.004];
  m.loft(
    rings.map((r, i) => r.map(([y, z]) => [xs[i] as number, y, z] as const)),
    c.neck,
  );
  m.plate(
    outline([
      [a, -half(a), 0.004],
      [b, -half(b)],
      [b, half(b)],
      [a, half(a), 0.004],
    ]),
    -0.0055,
    0,
    0.0012,
    c.board,
  );
  for (let k = 1; k <= n.frets; k++) {
    const x = at(k);
    const h = half(x) - 0.0008;
    m.box([0.0022, h * 2, 0.0022], 0.0006, c.metal, { at: [x, 0, 0.0004] });
  }
  // Small triangles instead of dots.
  for (const k of [3, 5, 7, 9, 12, 15, 17, 19].filter((k) => k <= n.frets)) {
    const x = (at(k) + at(k - 1)) / 2;
    const s = Math.min(0.0085, (at(k - 1) - at(k)) * 0.34);
    for (const y of k === 12 ? [-0.009, 0.009] : [0])
      m.plate(
        outline([
          [x - s, y - s * 0.8],
          [x + s, y],
          [x - s, y + s * 0.8],
        ]),
        -0.002,
        0.0005,
        0,
        c.glow,
      );
  }
  m.box(
    [0.005, half(nut) * 2, 0.0075],
    0.001,
    { color: "#efe6d6", finish: "gloss" },
    { at: [nut + 0.002, 0, 0] },
  );

  m.group({ at: [nut + 0.004, 0, -0.0035], turn: [0, 7, 0] }, () => {
    const s = outline(n.head);
    m.plate(s, -0.015, 0, 0.0025, c.head);
    for (const [x, y, out] of n.tuners) {
      m.lathe(
        [
          [0, 0.012],
          [0.0032, 0.0115],
          [0.0032, 0.003],
          [0.0062, 0.002],
          [0.0062, -0.0002],
        ],
        10,
        c.metal,
        { at: [x, y, 0], turn: [90, 0, 0] },
      );
      m.rod([x, y, -0.0125], [x, y + out * 0.024, -0.0125], 0.002, c.metal, 6);
      m.box([0.013, 0.012, 0.006], 0.002, c.metal, { at: [x, y + out * 0.029, -0.0125] });
      m.box([0.014, 0.014, 0.008], 0.002, c.metal, { at: [x, y, -0.017] });
    }
  });
  return { nut, at, half };
}

/** The strings, each its own thin bar, so that they can shake. */
function strings(n: Neck, metal: Coat, lacquer: Lacquer, thick: readonly number[]) {
  const nut = n.bridge + n.scale;
  const y = (i: number, x: number) => {
    const s = n.spread[1] + ((n.spread[0] - n.spread[1]) * (x - n.bridge)) / n.scale;
    return s - (2 * s * i) / (n.strings - 1);
  };
  const m = new Make();
  for (let i = 0; i < n.strings; i++) {
    const r = thick[i] as number;
    const [a, b] = [n.bridge, nut];
    // More points in the middle, where it swings widest.
    const N = 8;
    for (let k = 0; k < N; k++) {
      const x0 = a + ((b - a) * k) / N;
      const x1 = a + ((b - a) * (k + 1)) / N;
      m.rod([x0, y(i, x0), OVER], [x1, y(i, x1), OVER], r, metal, 3);
    }
    const t = n.tuners[i] as readonly [number, number, number];
    const deg = (7 * Math.PI) / 180;
    m.rod(
      [nut, y(i, nut), OVER * 0.9],
      [nut + 0.004 + t[0] * Math.cos(deg), t[1], -0.0035 - t[0] * Math.sin(deg) + 0.006],
      r,
      metal,
      3,
    );
  }
  const g = m.done();
  const p = g.getAttribute("position");
  const rest = Float32Array.from(p.array);
  const group = lacquer.mesh(g, { lined: false, shadow: false });
  (group.children[0] as Mesh).frustumCulled = false;
  const shake = (much: number, time: number) => {
    for (let k = 0; k < p.count; k++) {
      const x = rest[k * 3] as number;
      if (x < n.bridge || x > nut) continue;
      const y0 = rest[k * 3 + 1] as number;
      const w = Math.sin((Math.PI * (x - n.bridge)) / n.scale);
      p.setY(k, y0 + w * much * 0.0022 * Math.sin(time * 230 + y0 * 900));
    }
    p.needsUpdate = true;
  };
  return { group, y, shake };
}

function pickup(m: Maker, x: number, long: number, wide: number, poles: number, metal: Coat, tilt = 0) {
  m.group({ at: [x, 0, 0], turn: [0, 0, tilt] }, () => {
    m.plate(rounded(wide + 0.008, long + 0.01, 0.004), -0.012, -0.0055, 0.0012, metal);
    m.plate(rounded(wide, long, 0.003), -0.01, -0.001, 0.0014, { color: "#17151d", finish: "gloss" });
    for (let i = 0; i < poles; i++)
      m.lathe(
        [
          [0, 0.0012],
          [0.0022, 0.0008],
          [0.0022, -0.002],
        ],
        6,
        metal,
        { at: [0, (i / (poles - 1) - 0.5) * (long - 0.012), -0.001], turn: [90, 0, 0] },
      );
  });
}
function knob(m: Maker, x: number, y: number, z: number, r: number, metal: Coat, glow: Coat) {
  m.lathe(
    [
      [0, 0.011],
      [r * 0.82, 0.011],
      [r * 0.92, 0.0095],
      [r, 0.001],
      [r * 1.18, 0],
    ],
    12,
    metal,
    { at: [x, y, z], turn: [90, 0, 0] },
    25,
  );
  m.box([r * 0.7, 0.0022, 0.001], 0, glow, { at: [x + r * 0.35, y, z + 0.0113] });
}

const METAL: Coat = { color: "#b4b3bb", finish: "metal" };
const WOOD: Coat = { color: "#8a5c3c", finish: "gloss" };
const BOARD: Coat = { color: "#3a2a24", edge: "#5a443a" };
const PEARL: Coat = { color: "#f3e9cf", finish: "glow" };
const DARK: Coat = { color: "#2a262c", finish: "gloss", edge: "#57505c" };

/** What makes each of them itself: its body, its head and its colour. */
interface Kind {
  color: string;
  edge: string;
  line: string;
  neck: Neck;
  body: Shape;
  /** Pale lines of light on its face, along these outlines. */
  lines: readonly (readonly XY[])[];
  pickups: readonly number[];
  knobs: readonly XY[];
  strap: Strung["strap"];
  thick: readonly number[];
}
const pointed = (six: boolean): Pick<Neck, "head" | "tuners"> => ({
  head: [
    [0, -0.02],
    [0.03, -0.03, 0.012],
    [0.165, -0.04],
    [0.15, -0.004, 0.012],
    [0.1, 0.022, 0.03],
    [0.03, 0.03, 0.012],
    [0, 0.02],
  ],
  tuners: (six ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).map((i) => {
    const x = 0.03 + i * (six ? 0.0185 : 0.028);
    return [x, 0.014 - (x - 0.03) * 0.24, 1] as const;
  }),
});
const six: Pick<Neck, "scale" | "strings" | "frets" | "spread" | "thick"> = {
  scale: 0.6,
  strings: 6,
  frets: 21,
  spread: [0.0165, 0.0255],
  thick: 0.019,
};

function make(k: Kind, lacquer: Lacquer): Strung {
  const m = new Make();
  const paint: Coat = { color: k.color, finish: "gloss", edge: k.edge };
  const light: Coat = { color: k.line, finish: "glow" };
  const n = k.neck;
  m.plate(k.body, -0.054, -0.0105, 0.008, paint, {}, { curve: 4 });
  for (const l of k.lines) m.ribbon(l, -0.0101, 0.0048, light);
  const c = neck(m, n, { neck: WOOD, board: BOARD, head: paint, metal: METAL, glow: PEARL });
  const long = n.spread[1] * 2;
  for (const x of k.pickups) pickup(m, x, long + 0.016, 0.02, n.strings, METAL);
  m.plate(rounded(0.034, long + 0.024, 0.004), -0.0125, -0.0035, 0.0018, METAL, {
    at: [n.bridge - 0.009, 0, 0],
  });
  const step = long / (n.strings - 1);
  for (let i = 0; i < n.strings; i++)
    m.box([0.016, Math.min(0.012, step * 0.68), 0.007], 0.0012, METAL, {
      at: [n.bridge - 0.002, n.spread[1] - i * step, -0.0005],
    });
  for (const [x, y] of k.knobs) knob(m, x, y, -0.0105, 0.0105, DARK, light);
  for (const s of k.strap) button(m, s, METAL);
  return finish(m, n, c, k.strap, METAL, lacquer, k.thick);
}

/** A yellow bolt of lightning. */
export function lightning(lacquer: Lacquer): Strung {
  const body = outline([
    [0.105, 0.03, 0.004],
    [0.13, 0.052],
    [0.0, 0.125],
    [-0.018, 0.084, 0.006],
    [-0.31, 0.15],
    [-0.038, -0.17],
    [0.014, -0.083, 0.006],
    [0.215, -0.178],
    [0.105, -0.03, 0.004],
  ]);
  return make(
    {
      color: "#f2c81e",
      edge: "#fff0a0",
      line: "#fff6c4",
      neck: { ...six, ...pointed(true), bridge: -0.115, joint: 0.08 },
      body,
      lines: [inside(body, 0.016, 2)],
      pickups: [0.03, -0.035],
      knobs: [[-0.085, 0.078]],
      strap: [new Vector3(-0.285, 0.136, -0.032), new Vector3(0.12, 0.044, -0.032)],
      thick: [0.0009, 0.0008, 0.0007, 0.00055, 0.00045, 0.0004],
    },
    lacquer,
  );
}

/** A coral hexagon with an open middle. The strings run over the hole. */
export function hexagon(lacquer: Lacquer): Strung {
  const mid = -0.05;
  const hex = (r: number, round = 0) =>
    [0, 60, 120, 180, 240, 300].map(
      (a) => [mid + Math.sin((a * Math.PI) / 180) * r, Math.cos((a * Math.PI) / 180) * r, round] as const,
    );
  const body = hole(outline(hex(0.182, 0.008)), hex(0.088, 0.004));
  return make(
    {
      color: "#ee6a5c",
      edge: "#ffc0ae",
      line: "#ffd9cc",
      neck: { ...six, ...pointed(true), frets: 17, bridge: -0.16, joint: 0.08 },
      body,
      lines: [inside(outline(hex(0.182, 0.008)), 0.018, 2), inside(outline(hex(0.088, 0.004)), -0.014, 2)],
      pickups: [0.038],
      knobs: [
        [-0.142, -0.066],
        [-0.108, -0.108],
      ],
      strap: [new Vector3(-0.205, 0.06, -0.032), new Vector3(0.105, 0.085, -0.032)],
      thick: [0.0009, 0.0008, 0.0007, 0.00055, 0.00045, 0.0004],
    },
    lacquer,
  );
}

/** A blue star with four arms, and four thick strings: the bass. */
export function star(lacquer: Lacquer): Strung {
  const body = outline([
    [0.1, 0.032, 0.006],
    [0.235, 0.158],
    [0.005, 0.088, 0.02],
    [-0.3, 0.196],
    [-0.21, 0.004, 0.02],
    [-0.31, -0.188],
    [0.0, -0.088, 0.02],
    [0.215, -0.182],
    [0.1, -0.032, 0.006],
  ]);
  return make(
    {
      color: "#1f62d6",
      edge: "#8cc6ff",
      line: "#a9e2ff",
      neck: {
        ...pointed(false),
        bridge: -0.155,
        scale: 0.71,
        strings: 4,
        frets: 20,
        spread: [0.0145, 0.026],
        joint: 0.08,
        thick: 0.02,
      },
      body,
      lines: [inside(body, 0.016, 2)],
      pickups: [0.005, -0.075],
      knobs: [
        [-0.13, -0.078],
        [-0.175, -0.096],
      ],
      strap: [new Vector3(-0.285, 0.178, -0.032), new Vector3(0.222, 0.146, -0.032)],
      thick: [0.0016, 0.0014, 0.0011, 0.0009],
    },
    lacquer,
  );
}

const button = (m: Maker, { x, y, z }: Vector3, metal: Coat) =>
  m.lathe(
    [
      [0, 0.012],
      [0.006, 0.011],
      [0.006, 0.0085],
      [0.003, 0.007],
      [0.003, 0],
      [0.006, -0.001],
    ],
    10,
    metal,
    { at: [x, y, z], turn: [0, 0, x < 0 ? 60 : -30] },
  );

function finish(
  m: Maker,
  n: Neck,
  c: ReturnType<typeof neck>,
  strap: Strung["strap"],
  metal: Coat,
  lacquer: Lacquer,
  thick: readonly number[],
): Strung {
  const s = strings(n, metal, lacquer, thick);
  const group = lacquer.mesh(m.done());
  group.add(s.group);
  return {
    group,
    scale: n.scale,
    nut: c.nut,
    strings: n.strings,
    over: OVER,
    string: s.y,
    fret: (k) => c.at(k) + (c.at(k - 1) - c.at(k)) * 0.35,
    strap,
    shake: s.shake,
  };
}
