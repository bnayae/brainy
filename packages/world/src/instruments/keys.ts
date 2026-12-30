import { Group, Vector3 } from "three";
import { type Coat, Maker as Make, outline, type XYZ } from "./maker";
import type { Lacquer } from "./paint";

/** White keys and the black ones between them. */
const BLACK = [0, 1, 3, 4, 5];
const WHITE = 0.0205;

/** Something with piano keys. Whoever plays stands at -z and looks along z, so the low sounds are at +x, by the left hand. */
export interface Keyed {
  group: Group;
  /** The top of a white key near its front edge, counted from the lowest. */
  key(i: number): Vector3;
  whites: number;
  /** Presses the keys down: which, and how much. */
  press(keys: ReadonlyMap<number, number>): void;
}

/** A row of keys that go down, from `x0`, at the height `y`. Their front edge is at z = 0, and they go to +z. */
function row(whites: number, long: number, lacquer: Lacquer, light: Coat, dark: Coat) {
  const group = new Group();
  const make = (coat: Coat, [w, h, d]: XYZ) => {
    const m = new Make();
    m.box([w, h, d], 0.0012, coat, { at: [0, -h / 2, d / 2] });
    return m.done();
  };
  const white = make(light, [WHITE - 0.0012, 0.014, long]);
  const black = make(dark, [WHITE * 0.55, 0.013, long * 0.62]);
  const keys: Group[] = [];
  for (let i = 0; i < whites; i++) {
    const k = lacquer.mesh(white, { lined: false, shadow: false });
    k.position.set((i + 0.5) * WHITE, 0, 0);
    keys.push(k);
    group.add(k);
    if (i + 1 < whites && BLACK.includes(i % 7)) {
      const b = lacquer.mesh(black, { lined: false, shadow: false });
      b.position.set((i + 1) * WHITE, 0.0085, long * 0.36);
      group.add(b);
    }
  }
  const press = (now: ReadonlyMap<number, number>) => {
    keys.forEach((k, i) => {
      k.position.y = -0.008 * (now.get(i) ?? 0);
    });
  };
  return { group, press, wide: whites * WHITE };
}

/** How high the white keys are over the ground, before the body is made bigger. */
const HIGH = 0.9;

/** A slim dark stage piano on crossed legs. */
export function keyboard(lacquer: Lacquer): Keyed {
  const group = new Group();
  const metal: Coat = { color: "#8d8a94", finish: "metal" };
  const coal: Coat = { color: "#35313a", finish: "matte", edge: "#6a6472" };
  const black: Coat = { color: "#1d1a21", finish: "gloss" };
  const glow: Coat = { color: "#ffc24d", finish: "glow" };
  const m = new Make();
  const WHITES = 36;
  const half = (WHITES * WHITE) / 2;
  const w = half * 2 + 0.09;
  // From the side it is a wedge: thin at the player, a little higher at the back.
  m.group({ at: [w / 2, HIGH, 0], turn: [0, -90, 0] }, () =>
    m.plate(
      outline([
        [-0.022, -0.058, 0.01],
        [0.225, -0.066, 0.014],
        [0.236, 0.014, 0.01],
        [0.215, 0.026, 0.008],
        [0.128, 0.013, 0.003],
        [0.126, -0.013],
        [0.0, -0.013],
        [-0.004, 0.0, 0.002],
        [-0.022, 0.0, 0.005],
      ]),
      0,
      w,
      0.005,
      coal,
    ),
  );
  for (const s of [-1, 1]) {
    m.box([0.042, 0.032, 0.142], 0.004, coal, { at: [s * (half + 0.022), HIGH - 0.004, 0.056] });
    m.lathe(
      [
        [0, 0.012],
        [0.012, 0.01],
        [0.014, 0],
      ],
      12,
      metal,
      { at: [s * (half + 0.022), HIGH + 0.0125, 0.075] },
    );
  }
  // The panel behind the keys, on its slope: a small screen, knobs and a line of light.
  m.group({ at: [0, HIGH + 0.0208, 0.172], turn: [-8.5, 0, 0] }, () => {
    m.box([w - 0.06, 0.004, 0.066], 0.0014, black);
    m.box([0.1, 0.004, 0.04], 0.001, { color: "#b9e4ea", finish: "gloss" }, { at: [0, 0.003, 0] });
    for (let i = 0; i < 12; i++)
      m.lathe(
        [
          [0, 0.013],
          [0.0062, 0.012],
          [0.0078, 0],
        ],
        8,
        metal,
        { at: [(i < 6 ? -0.33 : 0.13) + (i % 6) * 0.042, 0.002, 0] },
      );
    m.box([w - 0.08, 0.002, 0.004], 0.0004, glow, { at: [0, 0.003, 0.027] });
  });
  // The crossed legs, one pair in front and one behind, and the bars on the ground.
  const [x, low, high] = [half * 0.74, 0.03, HIGH - 0.075];
  for (const [z, s] of [
    [0.05, 1],
    [0.15, -1],
  ] as const) {
    m.rod([-x * s, low, z], [x * s, high, z], 0.0135, metal);
    m.box([0.05, 0.03, 0.3], 0.008, black, { at: [-x * s, 0.018, 0.1] });
    m.box([0.036, 0.024, 0.22], 0.006, black, { at: [x * s, high + 0.004, 0.1] });
  }
  m.lathe(
    [
      [0, 0.075],
      [0.022, 0.075],
      [0.026, 0.06],
      [0.026, -0.06],
      [0.022, -0.075],
      [0, -0.075],
    ],
    12,
    black,
    { at: [0, (low + high) / 2, 0.1], turn: [90, 0, 0] },
  );
  group.add(lacquer.mesh(m.done()));
  const keys = row(
    WHITES,
    0.122,
    lacquer,
    { color: "#fbf6ea", finish: "gloss" },
    { color: "#26222a", finish: "gloss" },
  );
  keys.group.position.set(half, HIGH + 0.003, 0);
  keys.group.scale.x = -1;
  group.add(keys.group);
  return {
    group,
    whites: WHITES,
    key: (i) => new Vector3(half - (i + 0.5) * WHITE, HIGH + 0.003, 0.028),
    press: keys.press,
  };
}
