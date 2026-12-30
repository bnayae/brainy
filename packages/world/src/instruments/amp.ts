import type { Group } from "three";
import { type Coat, inside, Maker, rounded, type XYZ } from "./maker";
import type { Lacquer } from "./paint";

const CASE: Coat = { color: "#3a353b", finish: "matte", edge: "#6e6670" };
const FRONT: Coat = { color: "#211e24" };
const RIM: Coat = { color: "#57525c", finish: "gloss", edge: "#8d8794" };
const METAL: Coat = { color: "#9c98a2", finish: "metal" };

/** A speaker that looks along z: a ring that lights up in the show, a deep cone and a cap. */
function speaker(m: Maker, r: number, color: string, at: XYZ) {
  m.group({ at, turn: [90, 0, 0] }, () => {
    m.lathe(
      [
        [r * 0.9, 0.008],
        [r * 0.93, 0.018],
        [r * 1.06, 0.018],
        [r * 1.1, 0.0],
      ],
      30,
      RIM,
    );
    m.lathe(
      [
        [r * 0.95, 0.0186],
        [r * 1.035, 0.0186],
      ],
      30,
      { color, finish: "glow" },
    );
    m.lathe(
      [
        [r * 0.3, 0.001],
        [r * 0.74, 0.0085],
        [r * 0.8, 0.013],
        [r * 0.9, 0.009],
      ],
      30,
      { color: "#4c4750", finish: "gloss" },
    );
    m.lathe(
      [
        [0, 0.022],
        [r * 0.17, 0.018],
        [r * 0.3, 0.001],
      ],
      18,
      { color: "#6b6570", finish: "gloss" },
    );
  });
}
/** A box with metal corners, a frame, a front behind it, and a handle on each side. */
function box(m: Maker, [w, h, d]: XYZ, frame: number) {
  m.box([w, h, d], 0.016, CASE, { at: [0, h / 2, 0] });
  const z = d / 2;
  const inner = rounded(w - frame * 2, h - frame * 2, 0.02);
  m.plate(inner, 0, 0.003, 0.0015, FRONT, { at: [0, h / 2, z] });
  m.group({ at: [0, h / 2, z + 0.004] }, () => m.ribbon(inside(inner, 0.006), 0, 0.007, RIM));
  const c = 0.055;
  for (const x of [-1, 1]) {
    for (const y of [0, 1])
      for (const s of [-1, 1])
        m.box([c, c, c], 0.01, METAL, {
          at: [
            x * (w / 2 - c / 2 + 0.005),
            h * y + (y ? -1 : 1) * (c / 2 - 0.005),
            s * (d / 2 - c / 2 + 0.005),
          ],
        });
    m.box([0.006, 0.15, 0.13], 0.002, FRONT, { at: [x * (w / 2 + 0.001), h * 0.62, 0] });
    m.box([0.02, 0.03, 0.11], 0.006, METAL, { at: [x * (w / 2 + 0.006), h * 0.62 + 0.012, 0] });
  }
}

/**
 * An amplifier with one big speaker, 0.86 metres wide. They stand two by two behind the band. `color` is the ring of
 * light around the speaker.
 */
export function amp(lacquer: Lacquer, color = "#ff5fa8"): Group {
  const m = new Maker();
  box(m, [0.86, 0.86, 0.48], 0.05);
  speaker(m, 0.27, color, [0, 0.4, 0.244]);
  m.box([0.7, 0.05, 0.006], 0.002, { color: "#8b8590", finish: "metal" }, { at: [0, 0.768, 0.245] });
  for (let i = 0; i < 6; i++)
    m.lathe(
      [
        [0, 0.018],
        [0.012, 0.017],
        [0.0155, 0],
      ],
      10,
      { color: "#1f1c22", finish: "gloss" },
      { at: [-0.29 + i * 0.062, 0.768, 0.248], turn: [90, 0, 0] },
    );
  m.box([0.05, 0.02, 0.006], 0.002, { color, finish: "glow" }, { at: [0.28, 0.768, 0.25] });
  return lacquer.mesh(m.done());
}

/** A big box with two speakers side by side, 1.5 metres wide. Three of them stand on each side of the stage. */
export function speakers(lacquer: Lacquer, left = "#ff5fa8", right = "#ffc53d"): Group {
  const m = new Maker();
  box(m, [1.5, 0.95, 0.95], 0.06);
  speaker(m, 0.27, left, [-0.33, 0.475, 0.479]);
  speaker(m, 0.27, right, [0.33, 0.475, 0.479]);
  return lacquer.mesh(m.done());
}

/** A microphone on a straight stand with a round foot. `high` is the middle of its head, in metres. */
export function microphone(lacquer: Lacquer, high = 1.5): Group {
  const m = new Maker();
  m.lathe(
    [
      [0, 0.034],
      [0.03, 0.03],
      [0.15, 0.016],
      [0.16, 0],
    ],
    24,
    METAL,
  );
  m.rod([0, 0.02, 0], [0, high * 0.6, 0], 0.013, METAL);
  m.rod([0, high * 0.6, 0], [0, high - 0.13, 0], 0.0085, METAL);
  m.lathe(
    [
      [0, 0.03],
      [0.018, 0.028],
      [0.018, -0.028],
      [0, -0.03],
    ],
    10,
    CASE,
    { at: [0, high * 0.6, 0] },
  );
  // It leans to whoever sings, who stands at -z.
  m.group({ at: [0, high - 0.12, 0], turn: [-38, 0, 0] }, () => {
    m.rod([0, 0, 0], [0, 0.13, 0], 0.014, { color: "#2c2930", finish: "gloss" }, 10, 0.02);
    m.lathe(
      [
        [0, 0.187],
        [0.02, 0.18],
        [0.03, 0.16],
        [0.029, 0.14],
        [0.022, 0.127],
      ],
      14,
      METAL,
    );
    m.rod([0, 0.147, 0], [0, 0.153, 0], 0.0315, { color: "#55505a", finish: "gloss" }, 14);
  });
  return lacquer.mesh(m.done());
}

/** A low stand that a guitar leans on when nobody plays it. The guitar's tail is on it, with the neck up. */
export function rack(lacquer: Lacquer): Group {
  const m = new Maker();
  m.pipe(
    Array.from({ length: 12 }, (_, i): XYZ => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.sin(a) * 0.19, 0.012, Math.cos(a) * 0.19];
    }),
    0.011,
    METAL,
    { closed: true, steps: 28 },
  );
  m.rod([0, 0.012, -0.19], [0, 0.62, -0.1], 0.012, METAL);
  m.pipe(
    [
      [-0.05, 0.64, -0.045],
      [-0.045, 0.62, -0.09],
      [0, 0.615, -0.1],
      [0.045, 0.62, -0.09],
      [0.05, 0.64, -0.045],
    ],
    0.008,
    CASE,
  );
  for (const s of [-1, 1])
    m.pipe(
      [
        [0, 0.2, -0.16],
        [s * 0.09, 0.17, -0.12],
        [s * 0.1, 0.165, -0.03],
        [s * 0.1, 0.185, -0.01],
      ],
      0.009,
      CASE,
    );
  return lacquer.mesh(m.done());
}
