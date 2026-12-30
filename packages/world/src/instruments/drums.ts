import { Group, Vector3 } from "three";
import { type Coat, Maker, type XYZ } from "./maker";
import type { Lacquer } from "./paint";

export type Hit = "kick" | "snare" | "tomL" | "tomR" | "floor" | "hat" | "crash" | "ride";
export interface Drums {
  group: Group;
  /** Where a stick meets each of them, and which way is out of it. Whoever plays sits at -z and looks along z. */
  spots: Record<Exclude<Hit, "kick">, { at: Vector3; up: Vector3 }>;
  /** The seat, and where the shoes stand: on the pedal of the kick (left) and on the one of the hat. */
  seat: number;
  behind: number;
  shoes: { Left: XYZ; Right: XYZ };
  /** One hit now, from 0 to 1. */
  strike(what: Hit, much?: number): void;
  step(dt: number): void;
}
const metal: Coat = { color: "#b5b0ac", finish: "metal" };
const iron: Coat = { color: "#3b3836", finish: "matte", edge: "#6d6660" };
const shell: Coat = { color: "#c4232c", finish: "gloss", edge: "#f2817a" };
const skin: Coat = { color: "#f1e9da", finish: "matte" };

/** A drum that stands on y = 0 and looks up: a shell of iron plates, two rims, bolts, and a line of light around it. */
function drum(m: Maker, r: number, h: number, bolts: number, sides = 28) {
  m.lathe(
    [
      [r * 0.985, 0],
      [r * 0.985, h],
    ],
    sides,
    shell,
  );
  for (const y of [0, h])
    m.lathe(
      [
        [r * 0.99, y - 0.008],
        [r * 1.045, y - 0.008],
        [r * 1.05, y + 0.006],
        [r * 1.0, y + 0.009],
        [r * 0.985, y + 0.001],
      ],
      sides,
      metal,
    );
  m.lathe(
    [
      [0, h + 0.0015],
      [r * 0.99, h + 0.0015],
    ],
    sides,
    skin,
  );
  m.lathe(
    [
      [0, -0.001],
      [r * 0.99, -0.001],
    ].reverse() as [number, number][],
    sides,
    skin,
  );
  // A worn circle in the middle, where the sticks fall.
  m.lathe(
    [
      [0, h + 0.0022],
      [r * 0.42, h + 0.0022],
    ],
    18,
    { color: "#d9cdb8" },
  );
  for (let i = 0; i < bolts; i++) {
    const a = ((i + 0.5) / bolts) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * r * 1.03, Math.cos(a) * r * 1.03];
    m.rod([x, 0, z], [x, h + 0.004, z], 0.0026, metal, 5);
    for (const y of h > 0.2 ? [h * 0.24, h * 0.76] : [h * 0.5])
      m.box([0.018, Math.min(0.05, h * 0.42), 0.014], 0.004, metal, {
        at: [Math.sin(a) * r * 1.01, y, Math.cos(a) * r * 1.01],
        turn: [0, (a * 180) / Math.PI, 0],
      });
  }
}
function cymbal(m: Maker, r: number, color: string) {
  m.lathe(
    [
      [0, 0.024],
      [r * 0.1, 0.022],
      [r * 0.17, 0.012],
      [r * 0.2, 0.008],
      [r * 0.6, 0.002],
      [r, -0.008],
      [r * 0.995, -0.0095],
      [r * 0.6, 0.0],
      [r * 0.2, 0.006],
      [0, 0.02],
    ],
    30,
    { color, finish: "metal" },
    {},
    20,
  );
  // Grooves, as thin dark circles.
  for (const k of [0.36, 0.52, 0.68, 0.84]) {
    const y = 0.0072 - (k - 0.2) * 0.0165;
    m.lathe(
      [
        [r * k, y + 0.0016],
        [r * (k + 0.012), y + 0.0013],
      ],
      30,
      { color: "#7d5622" },
    );
  }
  m.lathe(
    [
      [0, 0.045],
      [0.009, 0.043],
      [0.009, 0.026],
      [0.016, 0.024],
    ],
    8,
    iron,
  );
}
/** Three legs and a pole up to y. */
function stand(m: Maker, x: number, z: number, top: number, turn = 0) {
  m.rod([x, 0.1, z], [x, top, z], 0.0085, metal);
  m.rod([x, 0.12, z], [x, top * 0.62, z], 0.012, metal);
  m.lathe(
    [
      [0, 0.016],
      [0.02, 0.014],
      [0.02, -0.014],
      [0, -0.016],
    ],
    10,
    iron,
    { at: [x, top * 0.62, z] },
  );
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    m.rod([x, 0.27, z], [x + s * 0.17, 0.015, z + c * 0.17], 0.007, metal, 6);
    m.rod([x, 0.13, z], [x + s * 0.1, 0.12, z + c * 0.1], 0.005, metal, 6);
    m.ball(0.013, iron, { at: [x + s * 0.17, 0.012, z + c * 0.17] }, 7);
  }
}

/** Red drums, as on the painted stage: seen from the front, the snare and the hat are on the left. */
export function drums(lacquer: Lacquer): Drums {
  const group = new Group();
  const m = new Maker();
  const DEG = Math.PI / 180;
  const KICK = 0.27;
  // The kick lies on its side. Its front is pale, with a small round hole.
  m.group({ at: [0, KICK + 0.02, 0.32], turn: [90, 0, 0] }, () => drum(m, KICK, 0.36, 8, 36));
  m.group({ at: [0, KICK + 0.02, 0.683], turn: [90, 0, 0] }, () => {
    m.lathe(
      [
        [0, 0.001],
        [KICK * 0.97, 0.001],
      ],
      36,
      { color: "#f3ecdf" },
    );
    m.lathe(
      [
        [0, 0.0025],
        [0.036, 0.0025],
        [0.042, 0.001],
      ],
      18,
      { color: "#6f6a70", edge: "#6f6a70" },
      { at: [0.1, 0, 0.115] },
    );
  });
  for (const s of [-1, 1]) m.rod([s * 0.23, 0.2, 0.62], [s * 0.36, 0.012, 0.74], 0.009, metal);
  const spots = {} as Drums["spots"];
  /** A drum on the ground or on an arm, tilted to the player. */
  const put = (name: keyof Drums["spots"], r: number, h: number, bolts: number, at: XYZ, tilt: XYZ) => {
    m.group({ at, turn: tilt }, () => {
      m.group({ at: [0, -h, 0] }, () => drum(m, r, h, bolts));
    });
    const up = new Vector3(0, 1, 0)
      .applyAxisAngle(new Vector3(0, 0, 1), tilt[2] * DEG)
      .applyAxisAngle(new Vector3(1, 0, 0), tilt[0] * DEG);
    spots[name] = { at: new Vector3(...at).addScaledVector(up, 0.004), up };
  };
  put("snare", 0.165, 0.13, 8, [-0.2, 0.62, -0.02], [-7, 0, 0]);
  put("tomR", 0.128, 0.17, 6, [-0.15, 0.82, 0.38], [-24, 0, -7]);
  put("tomL", 0.118, 0.16, 6, [0.15, 0.83, 0.38], [-24, 0, 7]);
  put("floor", 0.185, 0.31, 8, [0.42, 0.61, 0.08], [-5, 0, 4]);
  // The basket of the snare, the arms of the toms and the legs of the floor drum.
  stand(m, -0.2, 0, 0.46, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = 0.6 + (i / 3) * Math.PI * 2;
    m.pipe(
      [
        [-0.2, 0.44, 0],
        [-0.2 + Math.sin(a) * 0.12, 0.465, Math.cos(a) * 0.12],
        [-0.2 + Math.sin(a) * 0.176, 0.49, Math.cos(a) * 0.176],
      ],
      0.006,
      metal,
    );
  }
  for (const s of [-1, 1])
    m.pipe(
      [
        [s * 0.03, 0.55, 0.52],
        [s * 0.035, 0.7, 0.52],
        [s * 0.07, 0.735, 0.49],
        [s * 0.1, 0.74, 0.44],
      ],
      0.0095,
      metal,
      { sides: 8 },
    );
  m.box([0.12, 0.03, 0.06], 0.006, iron, { at: [0, 0.565, 0.52] });
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i / 3) * Math.PI * 2;
    const [x, z] = [0.42 + Math.sin(a) * 0.2, 0.08 + Math.cos(a) * 0.2];
    m.rod([x, 0.45, z], [x, 0.012, z], 0.0075, metal, 6);
    m.ball(0.013, iron, { at: [x, 0.012, z] }, 7);
  }
  const HAT: XYZ = [-0.47, 0.86, 0.1];
  const CRASH: XYZ = [-0.42, 1.2, 0.5];
  const RIDE: XYZ = [0.5, 1.12, 0.48];
  stand(m, HAT[0], HAT[2], HAT[1], 0.3);
  stand(m, CRASH[0], CRASH[2], CRASH[1] - 0.01, 0.2);
  stand(m, RIDE[0], RIDE[2], RIDE[1] - 0.01, 0.9);
  // The seat.
  const SEAT = 0.5;
  const BACK = -0.4;
  m.lathe(
    [
      [0, 0.0],
      [0.13, -0.002],
      [0.15, -0.02],
      [0.148, -0.05],
      [0.13, -0.062],
      [0, -0.062],
    ],
    20,
    { color: "#33302f", finish: "gloss" },
    { at: [0, SEAT, BACK] },
  );
  m.rod([0, 0.1, BACK], [0, SEAT - 0.06, BACK], 0.016, metal, 10);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + (i / 3) * Math.PI * 2;
    m.rod([0, 0.24, BACK], [Math.sin(a) * 0.19, 0.012, BACK + Math.cos(a) * 0.19], 0.009, metal, 6);
    m.ball(0.015, iron, { at: [Math.sin(a) * 0.19, 0.012, BACK + Math.cos(a) * 0.19] }, 7);
  }
  // Two pedals: the hat for the left shoe, the kick for the right one.
  const pedal = (x: number, z: number) => {
    m.box([0.085, 0.008, 0.29], 0.003, iron, { at: [x, 0.006, z] });
    m.box([0.074, 0.01, 0.25], 0.004, metal, { at: [x, 0.036, z + 0.004], turn: [-9, 0, 0] });
    for (let i = 0; i < 4; i++)
      m.box([0.05, 0.003, 0.012], 0.001, iron, {
        at: [x, 0.03 + i * 0.0068, z - 0.045 + i * 0.043],
        turn: [-9, 0, 0],
      });
  };
  pedal(0.13, 0.13);
  pedal(-0.36, 0.02);
  m.rod([0.17, 0.1, 0.25], [0.09, 0.1, 0.25], 0.007, metal);
  for (const x of [0.17, 0.09]) m.rod([x, 0.006, 0.26], [x, 0.12, 0.25], 0.006, metal);
  group.add(lacquer.mesh(m.done()));

  const parts: Record<
    string,
    { g: Group; swing: number; speed: number; stiff: number; soft: number; way: Vector3 }
  > = {};
  const moving = (
    name: string,
    at: XYZ,
    tilt: XYZ,
    make: (m: Maker) => void,
    stiff: number,
    soft: number,
  ) => {
    const p = new Maker();
    make(p);
    const holder = new Group();
    holder.position.set(...at);
    holder.rotation.set(tilt[0] * DEG, 0, tilt[2] * DEG);
    const g = lacquer.mesh(p.done());
    holder.add(g);
    group.add(holder);
    parts[name] = { g, swing: 0, speed: 0, stiff, soft, way: new Vector3() };
    return holder;
  };
  const edge = (name: "hat" | "crash" | "ride", at: XYZ, tilt: XYZ, r: number, out: XYZ) => {
    const holder = moving(
      name,
      at,
      tilt,
      (p) => cymbal(p, r, name === "ride" ? "#c99a45" : "#dcae52"),
      90,
      2.2,
    );
    holder.updateMatrixWorld(true);
    const v = new Vector3(...out).normalize().multiplyScalar(r * 0.78);
    v.y = 0.002;
    const up = new Vector3(0, 1, 0).transformDirection(holder.matrixWorld);
    spots[name] = { at: v.applyMatrix4(holder.matrixWorld), up };
    (parts[name] as { way: Vector3 }).way.set(out[2], 0, -out[0]).normalize();
  };
  moving("bottom", [HAT[0], HAT[1] - 0.022, HAT[2]], [180, 0, 0], (p) => cymbal(p, 0.158, "#c99a45"), 90, 30);
  edge("hat", HAT, [-4, 0, 0], 0.16, [0.5, 0, -1]);
  edge("crash", CRASH, [-20, 0, -12], 0.205, [0.35, 0, -1]);
  edge("ride", RIDE, [-18, 0, 12], 0.225, [-0.35, 0, -1]);
  // The beater of the kick turns around its axle.
  moving(
    "beater",
    [0.13, 0.1, 0.25],
    [0, 0, 0],
    (p) => {
      p.rod([0, 0, 0], [0, 0.17, -0.055], 0.004, metal, 6);
      p.lathe(
        [
          [0, 0.02],
          [0.022, 0.016],
          [0.026, -0.016],
          [0, -0.02],
        ],
        12,
        { color: "#e8ddc8" },
        { at: [0, 0.17, -0.05], turn: [90, 0, 0] },
      );
    },
    260,
    14,
  );
  return {
    group,
    spots,
    seat: SEAT,
    behind: BACK,
    shoes: { Left: [0.13, 0.05, 0.13], Right: [-0.36, 0.05, 0.02] },
    strike(what, much = 1) {
      if (what === "kick") {
        const b = parts.beater as { swing: number; speed: number };
        b.swing = 1;
        b.speed = 0;
      }
      const p = parts[what];
      if (p) p.speed += much * (what === "hat" ? 1.2 : 3.4);
    },
    step(dt) {
      for (const [name, p] of Object.entries(parts)) {
        const n = Math.max(1, Math.ceil(dt / 0.01));
        for (let i = 0; i < n; i++) {
          p.speed += (-p.swing * p.stiff - p.speed * p.soft) * (dt / n);
          p.swing += (p.speed * dt) / n;
        }
        if (name === "beater") p.g.rotation.x = 0.33 * Math.max(0, p.swing);
        else p.g.quaternion.setFromAxisAngle(p.way, -p.swing);
      }
    },
  };
}

/** One drum stick: held at the middle of the hand, it points along z. */
export function stick(lacquer: Lacquer): Group {
  const m = new Maker();
  const wood: Coat = { color: "#c98f52", finish: "gloss" };
  m.rod([0, 0, -0.1], [0, 0, 0.2], 0.0068, wood, 8);
  m.rod([0, 0, 0.2], [0, 0, 0.268], 0.0068, wood, 8, 0.0035);
  m.ball(0.0062, wood, { at: [0, 0, 0.272], scale: [1, 1, 1.4] }, 8);
  m.rod([0, 0, -0.098], [0, 0, -0.03], 0.0074, { color: "#c4232c", finish: "gloss" }, 8);
  return lacquer.mesh(m.done());
}
/** Where the tip of a stick is, from the hand. */
export const TIP = 0.275;
