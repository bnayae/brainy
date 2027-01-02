import {
  BackSide,
  Color,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { Blob3D } from "../street/load";
import { FACE as BOSS_FACE, LOOK as BOSS_LOOK, Boss } from "./boss";
import { evening, Folk, figure, Things, WET } from "./folk";
import { ground, SKY } from "./ground";
import { outside, type Soft, soft } from "./haze";
import { FACE as PATROL_FACE, LOOK as PATROL_LOOK, Patrol } from "./patrol";

const at = (name: string) => new URL(`../../assets/cells/${name}`, import.meta.url).href;
/** What the street is made of. */
export const files = {
  shapes: {
    street: at("street.bin"),
    heart: at("heart.bin"),
    patrol: at("patrol.bin"),
    boss: at("boss.bin"),
  },
  pictures: {
    street: at("street.webp"),
    heart: at("heart.webp"),
    patrol: at("patrol.webp"),
    boss: at("boss.webp"),
    "patrol-face": at("patrol-face.webp"),
    "boss-face": at("boss-face.webp"),
    sky: at("sky.webp"),
  },
} as const;
type Shapes = Record<keyof typeof files.shapes, Blob3D>;
type Pictures = Record<keyof typeof files.pictures, Texture>;
export const bring = async (count?: (n: number) => void, signal?: AbortSignal) => {
  const all = await Promise.all(
    Object.entries(files.shapes).map(async ([k, url]) => [k, await figure(url, count, signal)]),
  );
  return Object.fromEntries(all) as Shapes;
};

/** A number between 0 and 1 that is always the same for the same place. */
const chance = (a: number, b: number, c = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
};
type Place = Parameters<Things["put"]>[1][number];
const ROOM = 1.8;
/** From which side of its middle the hole in the wall is, at each height: [height, from, to], along the wall. */
const HOLE: readonly [number, number, number][] = [
  [0, 3.5, 12.4],
  [1.2, 3.1, 12.6],
  [2.6, 3.2, 12.3],
  [4.0, 3.9, 11.7],
  [5.0, 4.8, 10.9],
  [5.9, 6.0, 9.8],
  [6.5, 7.4, 8.6],
];
const open = (along: number, high: number) => {
  for (let i = 1; i < HOLE.length; i++) {
    const [a, b] = [HOLE[i - 1], HOLE[i]];
    if (!a || !b || high > b[0]) continue;
    const t = (high - a[0]) / (b[0] - a[0]);
    const rough = (chance(Math.round(high * 2.7), 3) - 0.5) * 0.9;
    return along > a[1] + (b[1] - a[1]) * t + rough && along < a[2] + (b[2] - a[2]) * t - rough;
  }
  return false;
};

const STAND = [
  [2, 3.5, -10.7, 1.5, 0.75],
  [6, 1.1, -61, 6.5, 0.7],
  [3, 2.65, -9.5, 0.55, 0.8],
  [4, -3.3, -45, 1.6, 0.8],
  [5, 1.7, -22, 1.0, 0.6],
] as const;
/** The first corner of the city of cells, on a warm evening: who keeps it, and who has just broken in. */
export class CellStreet {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(62, 0.46, 0.1, 400);
  readonly air = evening();
  readonly patrol: Patrol;
  readonly boss: Boss;
  readonly #ground: ReturnType<typeof ground>;
  readonly #sky: Mesh<SphereGeometry, ShaderMaterial>;
  readonly #glows: ReturnType<typeof soft>;
  readonly #dust: ReturnType<typeof soft>;
  readonly #made: { dispose(): void }[] = [];
  /** The street as the puddles see it, from under the ground. */
  readonly #mirror = new WebGLRenderTarget(8, 8);
  readonly #under = new PerspectiveCamera();
  constructor(shapes: Shapes, tex: Pictures) {
    const { air, scene } = this;
    const things = new Things(shapes.street, tex.street, air, {
      grain: 2.2,
      line: 0.022,
      rim: 0.3,
      gloss: 0.5,
    });
    scene.add(things.group);
    this.#made.push(things);
    this.#rooms(things);
    this.#shops(things);
    this.#wall(things);
    this.#way(things);
    const heart = new Folk(shapes.heart, tex.heart, air, {
      tall: 4.7,
      grain: 1.6,
      line: 0.006,
      rim: 0.35,
      gloss: 0.5,
    });
    heart.group.position.set(0.9, -0.3, -66);
    heart.group.rotation.y = -0.08;
    scene.add(heart.group);
    const patrol = new Folk(shapes.patrol, tex.patrol, air, { ...PATROL_LOOK, tall: 1.36 });
    patrol.wear(
      { ...PATROL_FACE, at: [...PATROL_FACE.at], size: [...PATROL_FACE.size], map: tex["patrol-face"] },
      air,
    );
    this.patrol = new Patrol(patrol);
    const boss = new Folk(shapes.boss, tex.boss, air, BOSS_LOOK);
    boss.wear({ ...BOSS_FACE, at: [...BOSS_FACE.at], size: [...BOSS_FACE.size], map: tex["boss-face"] }, air);
    this.boss = new Boss(boss);
    for (const f of [patrol, boss]) scene.add(f.group);
    this.#ground = ground(tex.sky, this.#mirror.texture, air, [
      new Vector4(-3.0, -6.2, 1.15, 1.0),
      new Vector4(2.15, -6.0, 1.75, 1.05),
      new Vector4(-1.5, -18, 1.3, 2.2),
      new Vector4(0.2, -27, 1.6, 3),
      new Vector4(2.5, -9.1, 0.9, 0.5),
    ]);
    scene.add(this.#ground.mesh);
    // The lamp of the machine comes first, then what stays where it is.
    this.#glows = soft(
      [
        [0, 1, 0, 1.7, 1, 0.78, 0.36, 0.45],
        [0.9, 2.2, -60.2, 13, 1, 0.66, 0.3, 0.3],
        ...Array.from(
          { length: 9 },
          (_, i): Soft => [...this.#stall(-1.6 + i * 0.4, 1.86, 0.75), 0.75, 1, 0.7, 0.3, 0.55],
        ),
      ],
      true,
    );
    const puff = (x: number, y: number, z: number, wide: number, strong = 0.6): Soft => [
      x,
      y,
      z,
      wide,
      0.86,
      0.72,
      0.64,
      strong,
    ];
    this.#dust = soft(
      [
        ...Array.from({ length: 6 }, () => puff(0, 0.3, 0, 1, 0)),
        puff(5.4, 0.7, -14.6, 3.2, 0.5),
        puff(5.8, 1.0, -17, 4.2, 0.6),
        puff(4.6, 0.5, -19.5, 3.0, 0.5),
        puff(5.8, 2.4, -19, 3.4, 0.35),
        puff(7.5, 1.6, -15, 4.5, 0.5),
      ],
      false,
    );
    scene.add(this.#dust.mesh, this.#glows.mesh);
    this.#made.push(this.#dust, this.#glows);
    this.#sky = new Mesh(
      new SphereGeometry(300, 40, 24),
      new ShaderMaterial({
        uniforms: { sky: { value: tex.sky } },
        vertexShader:
          "varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}",
        fragmentShader: `precision highp float;varying vec3 vD;${SKY}void main(){gl_FragColor=vec4(heaven(normalize(vD)),1.);}`,
        side: BackSide,
        depthWrite: false,
      }),
    );
    this.#sky.layers.enable(WET);
    scene.add(this.#sky);
    this.#made.push(heart, patrol, boss, this.#ground, this.#sky.geometry, this.#sky.material, this.#mirror);
  }
  /** A house of living cells. Its front goes along a line, and it swells where its rooms do. */
  #rooms(things: Things) {
    const all = new Map<string, Place[]>();
    const put = (name: string, place: Place) => all.set(name, [...(all.get(name) ?? []), place]);
    const near = new Set([1, 2, 9, 13]);
    const mid = new Set([3, 5, 6, 7, 8, 15, 18, 19]);
    const house = (
      x: number,
      z: number,
      turn: number,
      wide: number,
      high: number,
      seed: number,
      foot = 0,
      names?: string[],
      grow = 1,
    ) => {
      const room = ROOM * grow;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (let j = 0; j < high; j++)
        for (let i = 0; i < wide; i++) {
          const r = chance(i, j, seed);
          const name =
            names?.[j * wide + i] ??
            (r < 0.34 ? "lit" : r < 0.5 ? "dark" : r < 0.62 ? "slit" : r < 0.82 ? "round" : "plain");
          const along = (i - (wide - 1) / 2) * room * 1.01 + (chance(i, j, seed + 1) - 0.5) * 0.1;
          const out = (chance(i, j, seed + 2) - 0.5) * 0.22;
          const size = grow + (chance(i, j, seed + 3) - 0.5) * 0.07;
          const warm = chance(i, j, seed + 4);
          const range = near.has(seed) ? "" : mid.has(seed) ? "mid " : z > -8 ? "far back " : "far ";
          put(range + name, {
            at: [x + along * c + out * s, foot + j * room * 0.985, z - along * s + out * c],
            turn: [0, turn + (chance(i, j, seed + 5) - 0.5) * 0.1, 0],
            size: [size, size * (1 + (r - 0.5) * 0.05), size],
            tint: new Color().setRGB(
              1.06 + warm * 0.12,
              1.02 + chance(j, i, seed) * 0.12,
              0.86 + (1 - warm) * 0.1,
            ),
          });
          if (j === high - 1 && foot + high > 2)
            put(`${range || "mid "}hairs`, {
              at: [x + along * c, foot + high * room * 0.985, z - along * s],
              turn: [0, turn + r, 0],
              size: 0.9 + r * 0.3,
            });
        }
    };
    // Near, on the left: as in the drawing, room by room, from below.
    house(
      -5.3,
      -13.5,
      1.05,
      5,
      5,
      1,
      1.45,
      [
        "plain",
        "lit",
        "round",
        "plain",
        "lit",
        "round",
        "lit",
        "plain",
        "plain",
        "round",
        "lit",
        "lit",
        "round",
        "dark",
        "lit",
        "round",
        "lit",
        "plain",
        "dark",
        "lit",
        "plain",
        "lit",
        "round",
        "slit",
        "lit",
      ],
      0.84,
    );
    house(-5.3, -13.5, 1.05, 5, 1, 9, 0, ["plain", "round", "round", "plain", "plain"], 0.84);
    house(-5.5, -25.2, 1.4, 4, 4, 2, 2.5);
    house(-5.9, -34.5, 1.48, 4, 3, 3, 2.5);
    house(6.3, -34.5, -1.42, 4, 5, 5, 2.4);
    house(-10.5, -19, 0.3, 3, 6, 6);
    // Where one comes from, on the left.
    house(-8.2, -6.9, 1.35, 3, 4, 13, 0);
    house(-8.2, 2.5, 1.57, 5, 3, 14, 0);
    house(-16, -24, 0.5, 4, 7, 15);
    // And behind, where the street turns away.
    house(-1.5, 11.5, Math.PI - 0.1, 8, 4, 16, 0);
    house(7.2, -44, -1.4, 4, 4, 7, 2.4);
    house(-6.8, -44.5, 1.45, 4, 4, 8, 2.4);
    // Beside the heart, so that the street is closed there.
    house(-11.5, -62, 0.5, 6, 4, 11, 0);
    house(16.5, -61, -0.55, 6, 5, 12, 0);
    house(-7.5, -57, 0.9, 5, 3, 18, 2.4);
    house(10.5, -57, -1.0, 4, 3, 19, 2.4);
    // The doors of the near house: one to the balcony, and one to the street.
    const near_ = (along: number, out: number, y: number): Vec => [
      -5.3 + along * 0.4976 + out * 0.8674,
      y,
      -13.5 - along * 0.8674 + out * 0.4976,
    ];
    things.put(
      "portal",
      [3.02, 0.13].map((y) => ({ at: near_(1.56, 0.7, y), turn: [0, 1.05, 0] as Vec, size: 0.96 })),
    );
    things.put("balcony", [{ at: near_(1.56, 0.62, 2.98), turn: [0, 1.05, 0], size: 0.82 }]);
    things.put("vine-red", [{ at: near_(0.62, 0, 0), turn: [0, 1.05, 0], size: [1, 1, 1.12] }]);
    things.put("vine-blue", [{ at: near_(-0.3, 0, 0.3), turn: [0, 1.05, 0], size: [1, 1, 1.12] }]);
    for (const [name, places] of all)
      things.put(name.replace(/^(far back|far|mid) /, ""), places, {
        far: name.startsWith("mid") ? "mid" : name.startsWith("far"),
      });
  }
  /** Somewhere on the stall: to its side, high, and towards the street. */
  #stall = (a: number, y: number, b: number): Vec => {
    const [c, s] = [Math.cos(1.18), Math.sin(1.18)];
    return [-4.85 + a * c + b * s, y, -10.4 - a * s + b * c];
  };
  #shops(things: Things) {
    const shops: Place[] = [];
    const tints = [
      new Color(1, 0.96, 0.9),
      new Color(0.62, 0.86, 0.92),
      new Color(0.95, 0.8, 0.82),
      new Color(0.78, 0.9, 0.84),
    ];
    const row = (x: number, z: number, turn: number, n: number, k: number) => {
      for (let i = 0; i < n; i++) {
        const along = (i - (n - 1) / 2) * 3.62;
        shops.push({
          at: [
            x + along * Math.cos(turn) + 0.55 * Math.sin(turn),
            0,
            z - along * Math.sin(turn) + 0.55 * Math.cos(turn),
          ],
          turn: [0, turn, 0],
          tint: tints[(i + k) % 4],
        });
      }
    };
    row(-5.5, -25.2, 1.4, 2, 0);
    row(-5.9, -34.5, 1.48, 2, 1);
    row(-6.8, -44.5, 1.45, 2, 2);
    row(6.3, -34.5, -1.42, 2, 3);
    row(7.2, -44, -1.4, 2, 1);
    row(-7.5, -57, 0.9, 2, 2);
    row(10.5, -57, -1.0, 2, 0);
    things.put("shop", shops, { far: true });
    things.put(
      "awning-green",
      [shops[1], shops[2], shops[7]].filter((s) => !!s).map((s) => ({ ...s, tint: undefined })),
    );
    things.put("awning-red", [
      { at: [-5.45, 0.05, -9.9], turn: [0, 1.18, 0], size: [1.02, 1, 1.5] },
      ...[shops[0], shops[4]].filter((s) => !!s).map((s) => ({ ...s, tint: undefined })),
    ]);
    const stall = this.#stall;
    things.put("crate", [
      { at: stall(-0.6, 0.72, 0), turn: [0.18, 1.18, 0] },
      { at: stall(0.5, 0.72, 0), turn: [0.18, 1.18, 0] },
      { at: stall(-0.6, 0.02, 0), turn: [0, 1.18, 0], size: [1.15, 1.45, 1] },
      { at: stall(0.55, 0.02, 0), turn: [0, 1.18, 0], size: [1.15, 1.45, 1] },
      { at: stall(-0.2, 0.06, 0.95), turn: [0, 1.0, 0], size: 0.85 },
    ]);
    things.put("fruit-orange", [{ at: stall(-0.6, 0.74, 0), turn: [0.18, 1.18, 0] }]);
    things.put("fruit-green", [
      { at: stall(0.5, 0.74, 0), turn: [0.18, 1.18, 0] },
      { at: stall(-0.2, 0.06, 0.95), turn: [0, 1.0, 0], size: 0.85 },
    ]);
    things.put(
      "bulb",
      Array.from({ length: 9 }, (_, i) => ({
        at: stall(-1.6 + i * 0.4, 1.98 - Math.sin(((i % 4) / 4) * Math.PI) * 0.14, 0.75),
        size: 1.35,
      })),
    );
  }
  #wall(things: Things) {
    const stones: Place[][] = [[], [], [], []];
    const caps: Place[] = [];
    const [x0, z0, turn] = [4.45, -9.2, -Math.PI / 2 + 0.2];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const place = (along: number, high: number, out = 0): Vec => [
      x0 - along * c + out * s,
      high,
      z0 + along * s + out * c,
    ];
    /** It begins behind us. */
    const START = -12;
    const long = 25.8;
    const rows = 15;
    for (let j = 0; j < rows; j++) {
      const y = 0.26 + j * 0.535;
      for (let i = 0; i < long / 1.13; i++) {
        const along = START + (i + (j % 2) * 0.5) * 1.13;
        const r = chance(i, j, 31);
        const turned: Vec = [0, turn + (chance(j, i) < 0.5 ? Math.PI : 0), 0];
        const tint = new Color()
          .setScalar(0.86 + chance(i, j, 35) * 0.24)
          .multiply(new Color(1, 0.97 + r * 0.05, 0.96 + r * 0.06));
        if (!open(along, y)) {
          // `along` grows away from us.
          const edge = open(along + 0.6, y) || open(along - 0.6, y) || open(along, y + 0.55);
          const out = (chance(i, j, 32) - 0.5) * (edge ? 0.3 : 0.07);
          stones[Math.floor(r * 4)]?.push({
            at: place(along, y, out),
            turn: turned,
            size: [1, 1, 1.45 + (edge ? r * 0.5 : 0)],
            tint,
          });
          continue;
        }
        // Where it broke, what is left of a stone sticks out.
        for (const side of [-1, 1]) {
          if (open(along + side * 0.56, y)) continue;
          const left = 0.3 + r * 0.45;
          stones[Math.floor(r * 4)]?.push({
            at: place(
              along + side * 0.56 * (1 - left),
              y + (chance(i, j, 37) - 0.5) * 0.06,
              (chance(i, j, 36) - 0.5) * 0.35,
            ),
            turn: [
              (chance(i, j, 38) - 0.5) * 0.14,
              turned[1] + (chance(i, j, 39) - 0.5) * 0.3,
              (chance(i, j, 40) - 0.5) * 0.2,
            ],
            size: [left, 1, 1.3 + r * 0.5],
            tint,
          });
        }
      }
    }
    for (let i = 0; i < long / 1.1; i++)
      caps.push({
        at: place(START + i * 1.1, rows * 0.535, 0),
        turn: [0, turn, (chance(i, 5) - 0.5) * 0.08],
        size: [1, 0.95 + chance(i, 6) * 0.25, 1.35],
      });
    things.put("cap", caps);
    // What fell: blocks that lie beside and on each other, and crumbs around them.
    const fell: [stone: number, x: number, y: number, z: number, turn: Vec, size: Vec][] = [
      [0, 3.75, 0.27, -11.1, [0.12, 0.5, 0.1], [0.78, 1.0, 1.0]],
      [1, 3.0, 0.2, -10.5, [0.0, -0.45, 0.06], [0.58, 0.8, 0.8]],
      [2, 3.6, 0.22, -10.05, [-0.1, 0.9, -0.08], [0.66, 0.85, 0.85]],
      [3, 3.35, 0.68, -10.65, [0.32, 0.2, 0.3], [0.7, 0.85, 0.85]],
      [1, 3.95, 0.72, -10.35, [-0.3, 1.2, 0.22], [0.6, 0.8, 0.8]],
      [0, 2.55, 0.16, -9.5, [0.04, 0.35, -0.03], [0.5, 0.64, 0.74]],
      [2, 3.15, 0.18, -11.9, [0.1, 1.3, 0.1], [0.55, 0.7, 0.75]],
      [3, 2.35, 0.13, -10.9, [0.1, 0.7, 0.35], [0.36, 0.5, 0.55]],
      [3, 3.9, 1.1, -10.75, [0.5, 0.4, -0.25], [0.5, 0.6, 0.6]],
      [1, 1.9, 0.2, -22.3, [0.1, 0.2, 0.1], [0.6, 0.85, 0.8]],
      [0, 1.5, 0.16, -21.4, [0.1, 1.0, 0.1], [0.45, 0.65, 0.6]],
    ];
    for (const [i, x, y, z, turn_, size] of fell)
      stones[i]?.push({
        at: [x, y, z],
        turn: turn_,
        size,
        tint: new Color(0.8 + chance(x, z) * 0.14, 0.8, 0.84),
      });
    const rubble: Place[][] = [[], [], []];
    for (let i = 0; i < 24; i++) {
      const [a, b, r] = [chance(i, 1, 50), chance(i, 2, 50), chance(i, 3, 50)];
      rubble[i % 3]?.push({
        at: place(a * 11, r * 0.05, 0.2 + b * 3.1),
        turn: [r * 6, a * 6, b * 6],
        size: 0.14 + r * 0.22,
        tint: new Color(0.8, 0.74, 0.76),
      });
    }
    stones.forEach((all, i) => {
      things.put(`stone${i}`, all);
    });
    rubble.forEach((all, i) => {
      things.put(`rubble${i}`, all);
    });
    // What is behind the hole.
    const beyond = outside(this.air);
    beyond.group.position.set(7.0, 0, -27.5);
    beyond.group.rotation.y = -0.22;
    this.scene.add(beyond.group);
    this.#made.push(beyond);
  }
  #way(things: Things) {
    const kerbs: Place[][] = [[], []];
    const slabs: Place[][] = [[], []];
    for (let i = 0; i < 52; i++) {
      kerbs[i % 2]?.push({
        at: [-3.35, 0.02, 1 - i * 1.17],
        turn: [0, Math.PI / 2, 0],
        tint: new Color().setScalar(0.92 + chance(i, 1) * 0.14),
      });
      for (let j = 0; j < 4; j++)
        slabs[(i + j) % 2]?.push({
          at: [-4.24 - j * 1.33, 0.07, 1 - i * 1.19 + (j % 2) * 0.5],
          turn: [0, Math.PI / 2, 0],
          tint: new Color().setScalar(0.88 + chance(i, j, 3) * 0.2),
        });
    }
    kerbs.forEach((all, i) => {
      things.put(`kerb${i}`, all);
    });
    slabs.forEach((all, i) => {
      things.put(`slab${i}`, all);
    });
    // The artery comes out of the heart, over the roofs, and goes down into the street.
    const from = new Vector3(-5.6, 9.6, -19);
    const to = new Vector3(-0.4, 10.2, -62);
    const n = Math.round(from.distanceTo(to) / 5.2);
    const way = to.clone().sub(from).normalize();
    const pitch = Math.asin(-way.y);
    const yaw = Math.atan2(way.x, way.z);
    things.put(
      "artery",
      Array.from({ length: n + 1 }, (_, i) => ({
        at: from
          .clone()
          .lerp(to, i / n)
          .toArray() as Vec,
        turn: [pitch, yaw, 0] as Vec,
        size: [2.3, 2.3, 3.3] as Vec,
      }))
        .concat([{ at: [-3.3, 5, -45], turn: [Math.PI / 2, 0, 0], size: [1.7, 1.7, 6.6] }])
        // A collar, where it goes into the heart.
        .concat(
          [0, 1].map((k) => ({
            at: from
              .clone()
              .lerp(to, 0.946 + k * 0.022)
              .toArray() as Vec,
            turn: [pitch, yaw, 0] as Vec,
            size: [2.75 + k * 0.5, 2.75 + k * 0.5, 1.1] as Vec,
          })),
        ),
    );
  }
  /** Where everyone stands in the drawing. */
  pose() {
    this.patrol.folk.group.position.set(-1.16, 0, -4.5);
    this.patrol.folk.group.rotation.y = Math.PI - 0.42;
    this.boss.folk.group.position.set(0.5, 0, -8.1);
    this.boss.folk.group.rotation.y = -0.74;
    this.camera.position.set(-0.55, 2.2, 0);
    this.camera.lookAt(-0.55, 2.34, -10);
  }
  step(
    dt: number,
    does: { patrol?: Parameters<Patrol["step"]>[1]; boss?: Parameters<Boss["step"]>[1] } = {},
  ) {
    this.patrol.step(dt, does.patrol ?? {});
    this.boss.step(dt, does.boss ?? {});
    const feet = [this.patrol.folk.group.position, this.boss.folk.group.position];
    this.#ground.time.value += dt;
    // What always stands there: the heap, the single block, and the foot of the artery.
    for (const [i, x, z, wide, dark] of STAND) this.#ground.shadows[i]?.set(x, z, wide, dark);
    feet.forEach((p, i) => {
      this.#ground.shadows[i]?.set(p.x + 0.1, p.z, i ? 1.3 : 0.52, 0.85);
    });
    this.#sky.position.copy(this.camera.position);
    const { group } = this.boss.folk;
    group.updateMatrixWorld(true);
    const lamp = group.localToWorld(new Vector3(0, 1.085, 0.8));
    this.#glows.move(0, lamp.x, lamp.y, lamp.z);
    // Dust goes up behind the rear wheel, and stays there while the machine goes on.
    this.#dust.time.value += dt;
    const fast = Math.min(1, (does.boss?.speed ?? 0) / 4);
    for (let i = 0; i < 6; i++) {
      const age = (this.#dust.time.value * 0.9 + i / 6) % 1;
      const p = group.localToWorld(
        new Vector3(Math.sin(i * 2.4) * 0.22, 0.16 + age * 0.45, -0.95 - age * 1.9),
      );
      this.#dust.move(i, p.x, p.y, p.z, 0.45 + age * 1.3, fast * 0.75 * (1 - age) * Math.min(1, age * 6));
    }
  }
  /** Before each picture: what lies in the puddles. Nothing of it is sharp, so a third of the dots is enough. */
  reflect(gl: WebGLRenderer) {
    const [eye, under] = [this.camera, this.#under];
    under.copy(eye, false);
    under.layers.set(WET);
    const ahead = eye.getWorldDirection(new Vector3());
    under.position.set(eye.position.x, -eye.position.y, eye.position.z);
    under.up.set(0, 1, 0);
    under.lookAt(eye.position.x + ahead.x, -eye.position.y - ahead.y, eye.position.z + ahead.z);
    gl.setRenderTarget(this.#mirror);
    gl.clear();
    gl.render(this.scene, under);
    gl.setRenderTarget(null);
  }
  /** How many real pixels the picture has. */
  fit(wide: number, high: number) {
    this.air.page.value.set(wide, high);
    this.camera.aspect = wide / high;
    // Held upright one sees further up and down, and sideways further to the sides.
    this.camera.fov = wide > high ? 46 : 62;
    this.camera.updateProjectionMatrix();
    this.#mirror.setSize(Math.ceil(wide / 3), Math.ceil(high / 3));
  }
  dispose() {
    for (const m of this.#made) m.dispose();
  }
}
type Vec = [number, number, number];
