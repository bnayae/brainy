import * as T from "three";

/** A row of a table: where it is, and then its values. */
type Row = readonly number[];
/** Goes smoothly through the rows of a table, and never over what is in it. */
function through(rows: readonly Row[]): (at: number) => number[] {
  const at = rows.map((r) => r[0] as number);
  const n = rows.length;
  const many = (rows[0]?.length ?? 1) - 1;
  const curves = Array.from({ length: many }, (_, k) => {
    const y = rows.map((r) => r[k + 1] as number);
    const d = at.slice(1).map((x, i) => ((y[i + 1] ?? 0) - (y[i] ?? 0)) / (x - (at[i] ?? 0)));
    const m = y.map((_, i) => {
      const [a, b] = [d[i - 1] ?? d[0] ?? 0, d[i] ?? d[n - 2] ?? 0];
      if (!i || i === n - 1) return i ? a : b;
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
    return (t: number) => {
      let i = 0;
      while (i < n - 2 && t > (at[i + 1] ?? 0)) i++;
      const [x0 = 0, x1 = 1] = [at[i], at[i + 1]];
      const q = x1 - x0;
      const s = Math.min(1, Math.max(0, (t - x0) / q));
      const [a, b] = [s * s, s * s * s];
      return (
        (2 * b - 3 * a + 1) * (y[i] ?? 0) +
        (b - 2 * a + s) * q * (m[i] ?? 0) +
        (3 * a - 2 * b) * (y[i + 1] ?? 0) +
        (b - a) * q * (m[i + 1] ?? 0)
      );
    };
  });
  return (t) => curves.map((f) => f(t));
}

const ALONG = 84;
const ROUND = 44;
/** Each part gets its corners, its place on the skin and its faces in here. */
interface Mesh {
  at: number[];
  skin: number[];
  faces: number[];
  /** 1 where the painted skin is, and 0 on the fins. */
  body: number[];
}
/**
 * The body, from its nose (0) to its tail (about 1). Each row: where, how high its middle is there, how far it goes up and
 * down from that, and to the side. On the skin one goes along it from left to right, and from the back over the side to
 * the belly.
 */
function body(to: Mesh, rows: readonly Row[]) {
  const f = through(rows);
  const first = rows[0]?.[0] ?? 0;
  const last = rows[rows.length - 1]?.[0] ?? 1;
  const from = to.at.length / 3;
  for (let i = 0; i <= ALONG; i++) {
    const t = first + (last - first) * (i / ALONG) ** 1.15;
    const [mid = 0, up = 0, down = 0, side = 0] = f(t);
    for (let j = 0; j <= ROUND; j++) {
      const a = (j / ROUND) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // A little fuller than round.
      const full = (v: number) => Math.sign(v) * Math.abs(v) ** 0.92;
      to.at.push(t, mid + (c > 0 ? up : down) * full(c), side * full(s));
      to.skin.push(t, 1 - (j <= ROUND / 2 ? j / (ROUND / 2) : 2 - j / (ROUND / 2)));
      to.body.push(1);
    }
  }
  for (let i = 0; i < ALONG; i++)
    for (let j = 0; j < ROUND; j++) {
      const a = from + i * (ROUND + 1) + j;
      const b = a + ROUND + 1;
      to.faces.push(a, a + 1, b, b, a + 1, b + 1);
    }
}
type Point = readonly [x: number, y: number, z: number];
/** From the root of a fin to its tip: its front edge, its back edge, and how thick it is there. */
export type Fin = { thin: Point; rows: readonly (readonly [front: Point, back: Point, thick: number])[] };
const LONG = 14;
const OVER = 16;
function fin(to: Mesh, { thin, rows }: Fin) {
  const f = through(rows.map(([a, b, thick], i) => [i / (rows.length - 1), ...a, ...b, thick]));
  const n = new T.Vector3(...thin).normalize();
  const from = to.at.length / 3;
  for (let i = 0; i <= LONG; i++) {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, g = 0, thick = 0] = f(i / LONG);
    for (let j = 0; j <= OVER; j++) {
      const q = (j / OVER) * Math.PI * 2;
      const s = (1 - Math.cos(q)) / 2;
      const k = Math.sin(q) * thick * (1.25 - s * 0.75);
      to.at.push(a + (d - a) * s + n.x * k, b + (e - b) * s + n.y * k, c + (g - c) * s + n.z * k);
      to.skin.push(s, i / LONG);
      to.body.push(0);
    }
  }
  for (let i = 0; i < LONG; i++)
    for (let j = 0; j < OVER; j++) {
      const a = from + i * (OVER + 1) + j;
      const b = a + OVER + 1;
      to.faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
}
/** The same fin on the other side of the body. */
const both = (f: Fin): Fin[] => {
  const over = ([x, y, z]: Point): Point => [x, y, -z];
  return [f, { thin: over(f.thin), rows: f.rows.map(([a, b, t]) => [over(a), over(b), t] as const) }];
};

/** What an animal is made of. `flat`: its tail lies, and goes up and down. Otherwise it stands, and goes from side to side. */
export interface Shape {
  flat: boolean;
  rows: readonly Row[];
  fins: readonly Fin[];
  /** From where on its body bends, and how much at its end. */
  bends: readonly [from: number, much: number];
  /** The colour of its fins. */
  fin: string;
}
const UP: Point = [0, 0, 1];
const LIES: Point = [0, 1, 0];

/** Knuckles instead of a fin: behind the hump the line of its back goes up and down, and ends in the tail. */
const knuckles = Array.from({ length: 8 }, (_, i) => {
  const [t, h] = [0.705 + i * 0.026, 0.06 - i * 0.0052];
  return [
    [t, 0.012, h + 0.006, 0.055 - i * 0.005, 0.049 - i * 0.0045],
    [t + 0.013, 0.012, h - 0.003, 0.052 - i * 0.005, 0.046 - i * 0.0045],
  ];
}).flat();

export const shapes = {
  dolphin: {
    flat: true,
    bends: [0.3, 1],
    fin: "#4a627d",
    rows: [
      [0, -0.022, 0.004, 0.004, 0.004],
      [0.012, -0.022, 0.017, 0.016, 0.02],
      [0.06, -0.02, 0.022, 0.021, 0.026],
      [0.085, -0.012, 0.034, 0.028, 0.036],
      [0.11, 0, 0.058, 0.042, 0.052],
      [0.16, 0.006, 0.078, 0.066, 0.07],
      [0.26, 0.006, 0.092, 0.092, 0.085],
      [0.38, 0.006, 0.098, 0.1, 0.09],
      [0.52, 0.006, 0.088, 0.088, 0.078],
      [0.66, 0.008, 0.066, 0.062, 0.054],
      [0.78, 0.01, 0.044, 0.04, 0.033],
      [0.88, 0.012, 0.028, 0.026, 0.018],
      [0.945, 0.012, 0.018, 0.016, 0.012],
      [0.97, 0.012, 0.004, 0.004, 0.006],
    ],
    fins: [
      {
        thin: UP,
        rows: [
          [[0.4, 0.085, 0], [0.56, 0.083, 0], 0.014],
          [[0.455, 0.135, 0], [0.565, 0.125, 0], 0.01],
          [[0.515, 0.172, 0], [0.578, 0.165, 0], 0.006],
          [[0.565, 0.192, 0], [0.592, 0.19, 0], 0.002],
        ],
      },
      ...both({
        // Short at its root, and then back along the body, like a blade.
        thin: [0, 0.85, 0.52],
        rows: [
          [[0.235, -0.038, 0.07], [0.318, -0.044, 0.074], 0.012],
          [[0.292, -0.062, 0.096], [0.362, -0.06, 0.097], 0.009],
          [[0.355, -0.084, 0.116], [0.41, -0.079, 0.117], 0.006],
          [[0.42, -0.1, 0.131], [0.452, -0.096, 0.132], 0.003],
          [[0.468, -0.107, 0.138], [0.476, -0.106, 0.139], 0.001],
        ],
      }),
      ...both({
        thin: LIES,
        rows: [
          [[0.91, 0.012, 0], [1, 0.012, 0], 0.012],
          [[0.93, 0.012, 0.05], [1.005, 0.012, 0.05], 0.01],
          [[0.965, 0.012, 0.1], [1.018, 0.012, 0.1], 0.007],
          [[1.01, 0.012, 0.145], [1.042, 0.012, 0.148], 0.003],
          [[1.045, 0.012, 0.168], [1.05, 0.012, 0.17], 0.001],
        ],
      }),
    ],
  },
  "blue-shark": {
    flat: false,
    bends: [0.28, 1.25],
    fin: "#2c61a0",
    rows: [
      [0, 0.004, 0.003, 0.003, 0.004],
      [0.012, 0.004, 0.012, 0.012, 0.02],
      [0.05, 0.004, 0.028, 0.026, 0.038],
      [0.1, 0.004, 0.043, 0.042, 0.047],
      [0.18, 0.004, 0.057, 0.058, 0.054],
      [0.28, 0.004, 0.068, 0.066, 0.06],
      [0.4, 0.004, 0.07, 0.066, 0.058],
      [0.54, 0.004, 0.058, 0.054, 0.046],
      [0.68, 0.004, 0.04, 0.038, 0.032],
      [0.8, 0.004, 0.024, 0.024, 0.019],
      [0.87, 0.005, 0.018, 0.018, 0.012],
      [0.91, 0.012, 0.012, 0.012, 0.008],
      [0.94, 0.022, 0.003, 0.003, 0.003],
    ],
    fins: [
      {
        thin: UP,
        rows: [
          [[0.4, 0.064, 0], [0.505, 0.06, 0], 0.01],
          [[0.445, 0.105, 0], [0.512, 0.09, 0], 0.007],
          [[0.487, 0.138, 0], [0.522, 0.128, 0], 0.004],
          [[0.515, 0.155, 0], [0.53, 0.15, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.7, 0.036, 0], [0.745, 0.034, 0], 0.005],
          [[0.725, 0.052, 0], [0.755, 0.044, 0], 0.003],
          [[0.75, 0.058, 0], [0.768, 0.05, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.7, -0.03, 0], [0.742, -0.028, 0], 0.005],
          [[0.728, -0.05, 0], [0.755, -0.04, 0], 0.003],
          [[0.752, -0.056, 0], [0.768, -0.048, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.865, -0.002, 0], [0.93, -0.004, 0], 0.009],
          [[0.91, 0.05, 0], [0.955, 0.03, 0], 0.007],
          [[0.965, 0.115, 0], [0.99, 0.09, 0], 0.005],
          [[1.02, 0.178, 0], [1.035, 0.15, 0], 0.003],
          [[1.05, 0.208, 0], [1.056, 0.196, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.87, 0, 0], [0.925, 0.01, 0], 0.008],
          [[0.895, -0.035, 0], [0.93, -0.018, 0], 0.006],
          [[0.925, -0.07, 0], [0.944, -0.055, 0], 0.003],
          [[0.948, -0.092, 0], [0.954, -0.086, 0], 0.001],
        ],
      },
      ...both({
        thin: [0, 1, 0.35],
        rows: [
          [[0.262, -0.03, 0.05], [0.335, -0.034, 0.052], 0.01],
          [[0.305, -0.055, 0.115], [0.358, -0.055, 0.12], 0.008],
          [[0.365, -0.08, 0.18], [0.395, -0.078, 0.184], 0.005],
          [[0.42, -0.1, 0.232], [0.43, -0.098, 0.234], 0.001],
        ],
      }),
      ...both({
        thin: [0, 1, 0.5],
        rows: [
          [[0.6, -0.04, 0.028], [0.645, -0.04, 0.028], 0.006],
          [[0.63, -0.062, 0.055], [0.66, -0.06, 0.055], 0.004],
          [[0.658, -0.075, 0.07], [0.668, -0.073, 0.07], 0.001],
        ],
      }),
    ],
  },
  /** The largest fish there is. Its head is wide and flat, its mouth is in front, and its tail stands. */
  "whale-shark": {
    flat: false,
    bends: [0.34, 1],
    fin: "#45667f",
    rows: [
      [0, 0.004, 0.012, 0.012, 0.05],
      [0.014, 0.006, 0.03, 0.03, 0.078],
      [0.05, 0.008, 0.046, 0.046, 0.094],
      [0.12, 0.01, 0.064, 0.062, 0.1],
      [0.22, 0.01, 0.082, 0.078, 0.098],
      [0.34, 0.01, 0.092, 0.084, 0.092],
      [0.46, 0.01, 0.086, 0.076, 0.078],
      [0.58, 0.01, 0.066, 0.06, 0.058],
      [0.7, 0.01, 0.046, 0.042, 0.04],
      [0.8, 0.012, 0.03, 0.028, 0.028],
      [0.87, 0.014, 0.022, 0.022, 0.018],
      [0.915, 0.02, 0.014, 0.014, 0.01],
      [0.945, 0.03, 0.003, 0.003, 0.003],
    ],
    fins: [
      {
        thin: UP,
        rows: [
          [[0.47, 0.078, 0], [0.58, 0.066, 0], 0.012],
          [[0.515, 0.125, 0], [0.592, 0.1, 0], 0.008],
          [[0.56, 0.158, 0], [0.6, 0.142, 0], 0.005],
          [[0.588, 0.172, 0], [0.606, 0.166, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.7, 0.046, 0], [0.752, 0.04, 0], 0.006],
          [[0.728, 0.07, 0], [0.762, 0.056, 0], 0.004],
          [[0.752, 0.08, 0], [0.768, 0.072, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.865, 0.002, 0], [0.935, 0.004, 0], 0.012],
          [[0.905, 0.062, 0], [0.965, 0.042, 0], 0.009],
          [[0.955, 0.13, 0], [1, 0.108, 0], 0.006],
          [[1.01, 0.19, 0], [1.035, 0.168, 0], 0.003],
          [[1.045, 0.222, 0], [1.054, 0.212, 0], 0.001],
        ],
      },
      {
        thin: UP,
        rows: [
          [[0.87, 0.008, 0], [0.93, 0.016, 0], 0.011],
          [[0.895, -0.045, 0], [0.945, -0.022, 0], 0.008],
          [[0.93, -0.094, 0], [0.962, -0.074, 0], 0.004],
          [[0.96, -0.126, 0], [0.97, -0.116, 0], 0.001],
        ],
      },
      ...both({
        thin: [0, 1, 0.45],
        rows: [
          [[0.27, -0.04, 0.085], [0.36, -0.045, 0.084], 0.014],
          [[0.31, -0.07, 0.145], [0.385, -0.07, 0.145], 0.01],
          [[0.365, -0.1, 0.2], [0.412, -0.098, 0.204], 0.006],
          [[0.42, -0.122, 0.242], [0.436, -0.12, 0.244], 0.001],
        ],
      }),
    ],
  },
  /** It has no fin on its back: a low hump, and behind it a row of knuckles down to a tail that lies flat. */
  "grey-whale": {
    flat: true,
    bends: [0.42, 0.9],
    fin: "#63737f",
    rows: [
      [0, -0.045, 0.006, 0.012, 0.01],
      [0.02, -0.038, 0.022, 0.026, 0.026],
      [0.06, -0.022, 0.04, 0.044, 0.038],
      [0.11, -0.006, 0.056, 0.06, 0.05],
      [0.17, 0.006, 0.07, 0.074, 0.064],
      [0.25, 0.012, 0.084, 0.088, 0.08],
      [0.36, 0.012, 0.094, 0.1, 0.092],
      [0.48, 0.012, 0.092, 0.096, 0.086],
      [0.58, 0.012, 0.082, 0.08, 0.07],
      [0.635, 0.012, 0.079, 0.068, 0.061],
      [0.66, 0.012, 0.084, 0.064, 0.058],
      [0.685, 0.012, 0.067, 0.06, 0.053],
      ...knuckles,
      [0.93, 0.012, 0.016, 0.014, 0.011],
      [0.965, 0.012, 0.005, 0.005, 0.006],
    ],
    fins: [
      ...both({
        thin: [0, 0.7, 0.7],
        rows: [
          [[0.25, -0.045, 0.068], [0.345, -0.05, 0.072], 0.016],
          [[0.285, -0.1, 0.115], [0.375, -0.1, 0.12], 0.012],
          [[0.335, -0.15, 0.15], [0.395, -0.148, 0.152], 0.007],
          [[0.385, -0.178, 0.168], [0.398, -0.176, 0.169], 0.002],
        ],
      }),
      ...both({
        thin: LIES,
        rows: [
          [[0.9, 0.012, 0], [0.975, 0.012, 0], 0.012],
          [[0.915, 0.012, 0.05], [1, 0.012, 0.045], 0.011],
          [[0.945, 0.012, 0.1], [1.018, 0.012, 0.1], 0.008],
          [[0.985, 0.012, 0.145], [1.022, 0.012, 0.15], 0.004],
          [[1.022, 0.012, 0.175], [1.028, 0.012, 0.177], 0.001],
        ],
      }),
    ],
  },
} as const satisfies Record<string, Shape>;
export type Kind = keyof typeof shapes;

/** One piece of geometry for all of it. */
export function build(shape: Shape): T.BufferGeometry {
  const to: Mesh = { at: [], skin: [], faces: [], body: [] };
  body(to, shape.rows);
  for (const f of shape.fins) fin(to, f);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(to.at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(to.skin, 2));
  g.setAttribute("painted", new T.Float32BufferAttribute(to.body, 1));
  g.setIndex(to.faces);
  g.computeVertexNormals();
  seam(g);
  return g;
}
/** Where a round comes back to its beginning two corners lie on each other. They look the same way, so that no edge shows. */
function seam(g: T.BufferGeometry) {
  const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
  const same = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2e4)).join();
    const all = same.get(key);
    if (all) all.push(i);
    else same.set(key, [i]);
  }
  const sum = new T.Vector3();
  const one = new T.Vector3();
  for (const all of same.values()) {
    if (all.length < 2) continue;
    sum.set(0, 0, 0);
    for (const i of all) sum.add(one.fromBufferAttribute(n, i));
    if (sum.lengthSq() < 1e-9) continue;
    sum.normalize();
    for (const i of all) n.setXYZ(i, sum.x, sum.y, sum.z);
  }
}
