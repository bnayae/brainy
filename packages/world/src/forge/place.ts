import type { Spot, View } from "../town/live";
import type { Offer } from "../town/picks";
import type { TownPlace } from "../town/places";
import { spots as spotOf, type WaySpot } from "../ways/spots";
import { ANVIL, ahead, GIANT, onBench, POSTS, SMITH, STONES, STRIKES, WORK } from "./site";

/** The place itself. It belongs to a game, so it isn't one of the places of the world that one walks through. */
export const forge: TownPlace = {
  id: "forge",
  title: "הנפחייה של הפייסטוס",
  summary: "סדנה בתוך הר געש, וענק מברונזה שצריך להשלים",
  file: new URL("../../assets/town/forge/place.bin", import.meta.url).href,
  pictures: {
    boards: new URL("../../assets/town/forge/boards.avif", import.meta.url).href,
    cave: new URL("../../assets/town/forge/cave.avif", import.meta.url).href,
    frames: new URL("../../assets/town/forge/frames.avif", import.meta.url).href,
    gate: new URL("../../assets/town/forge/gate.avif", import.meta.url).href,
    ground: new URL("../../assets/town/forge/ground.webp", import.meta.url).href,
    hearth: new URL("../../assets/town/forge/hearth.avif", import.meta.url).href,
    paving: new URL("../../assets/town/forge/paving.avif", import.meta.url).href,
    shop: new URL("../../assets/town/forge/shop.avif", import.meta.url).href,
    sky: new URL("../../assets/town/forge/sky.avif", import.meta.url).href,
    talos: new URL("../../assets/town/forge/talos.avif", import.meta.url).href,
  },
  size: 980_000,
  pieces: 2000,
  people: { sun: "#ffe6cc", shade: "#c79a96", edge: "#ffb066", bright: 1.16, from: [-0.5, 0.45, 0.75] },
  hint: { to: "chemistry", grows: "elements" },
  lives: {
    file: new URL("../../assets/town/forge/smith.glb", import.meta.url).href,
    tall: 1.2,
    at: POSTS.greets,
  },
};

/** An anvil and a hammer, and an open scroll. */
const ANVIL_DRAWING =
  "M6 27h30c0 5-4 7.500-9 8v4.500h4M27 35H17v4.500h-4M17 35c-5-.5-10-3-11-8M30 6.500l9 5-2.500 4.500-9-5zM31.500 13 26 22";
const SCROLL =
  "M14 8h23c-3 0-4 2-4 4.500V35c0 3-2 5-5 5H10c-3 0-4.500-2-4.500-4.500V33H24v2.500c0 2.500 1.500 4.500 4 4.500M10.500 33V12c0-2.500 1.500-4 3.500-4M17 16h10M17 23h10";
type Story = "hephaestus" | "talos" | "cyclopes" | "prometheus";
const story = (id: Story, who: string, [x, z]: [number, number]) => ({
  id,
  x,
  z,
  name: `הסיפור על ${who}`,
  drawing: SCROLL,
});
/** Where one can do something: at the bench one casts bronze, which is what the place is for. The others tell a story. */
export const spots: readonly (Spot & { id: "bench" | Story })[] = [
  { id: "bench", x: WORK[0], z: WORK[1], name: "יוצקים ברונזה", drawing: ANVIL_DRAWING, leads: true },
  story("hephaestus", "הפייסטוס", [ahead(4.6, 0, -2.6)[0], ahead(4.6, 0, -2.6)[2]]),
  story("talos", "טאלוס", [GIANT[0], GIANT[2] + 8.6]),
  story("cyclopes", "הקיקלופים", [-5.2, 6.6]),
  story("prometheus", "פרומתאוס", [5, -5.8]),
];

/** The same places on every screen. */
const both = <const T>(at: T) => ({ wide: at, tall: at });
/** The circles that one chooses in, from the right as one reads. */
export const PICKS = {
  /** The three reasons, beside the anvil. */
  why: {
    at: both([
      [5.15, 9.3],
      [3.75, 11.05],
      [2.35, 9.3],
    ]),
    size: 0.8,
    reach: 3.8,
    start: [3.9, 8],
  },
  /** One of two guesses about what stands on the anvil, in the same place. */
  guess: {
    // An upright screen is narrow, and there one stands behind the other.
    at: {
      wide: [
        [4.25, 9.35],
        [2.45, 9.75],
      ],
      tall: [
        [2.95, 9.4],
        [2.95, 11.25],
      ],
    },
    size: 0.8,
    reach: 3.8,
    start: [3.75, 8.05],
  },
  /** Which of four bars it is, in front of the bench that they lie on. Only a wide screen has room for one row. */
  bars: {
    at: {
      wide: [
        [2, 12.6],
        [0.2, 12.6],
        [-1.6, 12.6],
        [-3.4, 12.6],
      ],
      tall: [
        [0.2, 12.55],
        [-1.6, 12.55],
        [0.2, 14.28],
        [-1.6, 14.28],
      ],
    },
    size: 0.8,
    reach: 4.6,
    start: [-0.7, 13.4],
  },
  /** Which of two, each in front of its own pan of the scales. */
  scale: {
    at: both([
      [-1.6, 12.5],
      [-3.4, 12.5],
    ]),
    size: 0.8,
    reach: 4,
    start: [-2.5, 13.35],
  },
  /** Which of two plates, each in front of its own. An upright screen is narrow, and there they stand nearer together. */
  trial: {
    at: {
      wide: [
        [0.95, 12.1],
        [-1.15, 12.1],
      ],
      tall: [
        [0.42, 12.05],
        [-0.92, 12.05],
      ],
    },
    size: 0.56,
    reach: 3.4,
    start: [-0.25, 13.1],
  },
  /** Where copper comes from: out of the sea, the forest or the ground. In front of the bench with the green stone on it. */
  origin: {
    at: {
      wide: [
        [0.85, 12.7],
        [-0.75, 12.7],
        [-2.35, 12.7],
      ],
      tall: [
        [0.33, 13.1],
        [-0.75, 13.1],
        [-1.83, 13.1],
      ],
    },
    size: 0.5,
    reach: 3.4,
    start: [-0.1, 14.25],
  },
  /** Whether tin comes out of the same mine. */
  tin: {
    at: both([
      [0.05, 13.1],
      [-1.55, 13.1],
    ]),
    size: 0.62,
    reach: 3.4,
    start: [-0.75, 11.95],
  },
} as const satisfies Record<string, Omit<Offer, "draw">>;

const [bx, , bz] = onBench(0, 0);
const { x: ax, z: az } = ANVIL;
const stand: [number, number, number] = [
  STRIKES[0] - SMITH.far * Math.sin(SMITH.faces),
  STRIKES[2] - SMITH.far * Math.cos(SMITH.faces),
  SMITH.faces,
];
const pour: View = {
  wide: { from: [bx + 0.9, 3.5, bz + 2.6], to: [0.4, 0.6, 2.4], fov: 50 },
  tall: { from: [1.9, 5.4, bz + 3.2], to: [0.15, 0.5, 2.6], fov: 62 },
};
/** The bench from before it, with the circles of a question about where metal comes from. */
const asks: View = {
  wide: { from: [-0.75, 4.9, 18.2], to: [-0.75, 0.42, 10.4], fov: 37 },
  tall: { from: [-0.75, 5.6, 19.2], to: [-0.75, 0.75, 11.4], fov: 57 },
  free: true,
};
/** One of the things on the bench, from close by: how far to the right it lies there. On a wide screen the words are beside it. */
const near = (x: number, fov: number): View => {
  const [a, b, c] = onBench(x, 0.1, 0.07);
  return {
    wide: { from: [a + 0.1, b + 0.55, c + 1.1], to: [a + 0.16, b + 0.04, c], fov },
    tall: { from: [a + 0.03, b + 0.86, c + 1.0], to: [a, b + 0.06, c], fov: 46 },
  };
};
const mouth = spotOf.forge?.mine as WaySpot;
/** A point before the opening behind the furnace, seen from it: x to the right, and z towards us. */
const before = (x: number, y: number, z: number): [number, number, number] => [
  mouth.x + x * Math.cos(mouth.turn) + z * Math.sin(mouth.turn),
  y,
  mouth.z - x * Math.sin(mouth.turn) + z * Math.cos(mouth.turn),
];
const [mx, , mz] = before(-0.95, 0, 3.1);
const waits: [number, number, number] = [mx, mz, mouth.turn + Math.PI - 0.3];
/** What the camera looks at while one doesn't walk. */
export const shots: Record<
  | keyof typeof PICKS
  | ("bench" | "pour" | "runs" | "strike" | "beside" | "mirror" | "coins" | "giant")
  | ("stone" | "jug" | "tinstone" | "mouth" | "ore"),
  View
> = {
  bench: {
    wide: { from: [bx + 0.3, 3.05, bz + 4.4], to: [bx + 0.3, 1.55, bz - 1.6], fov: 50 },
    tall: { from: [bx + 0.1, 4.3, bz + 5.5], to: [bx + 0.1, 0.9, bz - 0.8], fov: 62 },
    // Behind the bench, so that one sees who works there, and it doesn't hide the furnace.
    stand: { wide: [bx + 2.3, bz - 1.85, 0.05], tall: [bx + 1.1, bz - 1.75, 0.05] },
  },
  /** From the furnace to the mould, while the metal runs. Meanwhile whoever plays goes to the anvil. */
  pour,
  runs: { ...pour, stand: { wide: stand, tall: stand } },
  /** Whoever plays tries the plate on the anvil. From the side, so that one sees the hammer come down, and the fire behind. */
  strike: {
    wide: { from: [ax + 2.5, 1.7, az + 2.95], to: [ax + 0.05, 1.05, az - 0.35], fov: 37 },
    tall: { from: [ax + 2.97, 1.98, az + 3.72], to: [ax + 0.09, 0.98, az - 0.25], fov: 51 },
    stand: { wide: stand, tall: stand },
  },
  /** The same, and there is room for what leans on the floor beside it. */
  beside: {
    wide: { from: [ax + 2.5, 1.7, az + 2.95], to: [ax + 0.05, 1.05, az - 0.35], fov: 37 },
    tall: { from: [ax + 2.62, 2.1, az + 4.02], to: [ax - 0.2, 0.86, az], fov: 54 },
    stand: { wide: stand, tall: stand },
  },
  /**
   * The same, for a mirror on the anvil. Whoever plays stands on the other side of it than the camera, so that one sees
   * them in it: it is turned half way between the two.
   */
  mirror: {
    wide: { from: [ax + 2.5, 1.7, az + 2.95], to: [ax + 0.22, 1.2, az - 0.35], fov: 32 },
    tall: { from: [ax + 2.68, 1.9, az + 3.55], to: [ax + 0.22, 1.0, az - 0.09], fov: 58 },
    stand: { wide: [ax + 1.1, az + 0.02, -Math.PI / 2], tall: [ax + 1.05, az, -Math.PI / 2] },
  },
  /** The floor in front of the anvil, with the circles of a question. One walks there, and the camera stays. */
  why: {
    wide: { from: [3.75, 5.3, 16.1], to: [3.75, 0.5, 9.15], fov: 42 },
    tall: { from: [3.75, 7.4, 16.2], to: [3.75, 0.2, 9.1], fov: 56 },
    free: true,
  },
  /** The same, and a little nearer. */
  guess: {
    wide: { from: [3.75, 2.95, 12.9], to: [3.05, 0.55, 7.9], fov: 42 },
    tall: { from: [3.7, 4.9, 15.2], to: [2.5, 0.2, 9.1], fov: 52 },
    free: true,
  },
  /** The bench from near: what lies on it is small, and there is a lot of it. */
  coins: {
    wide: { from: onBench(0.42, 2.5, 1.35), to: onBench(0.3, -0.1, 0.2), fov: 44 },
    tall: { from: onBench(0.35, 4.5, 2.7), to: onBench(0.28, 0.1, 0.1), fov: 64 },
    stand: { wide: [bx + 2.3, bz - 1.85, 0.05], tall: [bx + 1.1, bz - 1.75, 0.05] },
  },
  /** The bars on the bench, and the circles in front of it. A wide screen is low: there the words end over the bars. */
  bars: {
    wide: { from: [-0.7, 6.4, 17.3], to: [-0.7, 0, 9.5], fov: 44 },
    tall: { from: [-0.7, 6.4, 19], to: [-0.7, 0.3, 12.6], fov: 54 },
    free: true,
  },
  /** The same from nearer, so that one sees which pan goes down. */
  scale: {
    wide: { from: [-2.5, 6.4, 17.1], to: [-2.5, 0, 9.2], fov: 44 },
    tall: { from: [-2.5, 5.2, 17.6], to: [-2.5, 0.6, 11.5], fov: 58 },
    free: true,
  },
  /** Two plates side by side, from near, and the circles in front of them. */
  trial: {
    wide: { from: [-0.5, 4.3, 17.2], to: [-0.5, 1.25, 11.2], fov: 42 },
    tall: { from: [-0.3, 4.9, 17.7], to: [-0.3, 1.1, 11.6], fov: 50 },
    free: true,
  },
  origin: asks,
  tin: asks,
  stone: near(STONES.stone, 20),
  jug: near(STONES.jug, 25),
  tinstone: near(STONES.tin, 20),
  /** The opening behind the furnace, and the lift in it. Whoever plays stands before it. */
  mouth: {
    wide: { from: before(0.9, 1.9, 7.6), to: before(0, 1.5, -0.4), fov: 42 },
    tall: { from: before(0.3, 2.3, 8.9), to: before(0.05, 2.35, -0.4), fov: 60 },
    stand: { wide: waits, tall: waits },
  },
  /** What was brought lies before the fire. */
  ore: {
    wide: { from: [1.7, 2.5, 7.9], to: [-1.9, 0.85, 1.9], fov: 42 },
    tall: { from: [1.9, 3.0, 9.2], to: [-1.9, 0.55, 2.4], fov: 54 },
  },
  giant: {
    wide: { from: [1.4, 3.4, 1.8], to: [2.1, 6.6, -17], fov: 46 },
    tall: { from: [1.6, 3.2, 2.2], to: [2.1, 6.4, -17], fov: 66 },
  },
};
