import type { Spot, View } from "../town/live";
import type { TownPlace } from "../town/places";

/** The ledge over the valley of the snow and the wall. It belongs to a game, so it isn't one of the places that one only walks in. */
export const states: TownPlace = {
  id: "states",
  title: "מסע בהר",
  summary: "הר מושלג, וחומה שסוגרת את הדרך",
  file: new URL("../../assets/town/states/place.bin", import.meta.url).href,
  pictures: {
    snow: new URL("../../assets/town/states/snow.avif", import.meta.url).href,
    bare: new URL("../../assets/town/states/bare.avif", import.meta.url).href,
    // The middle again, twice as large: what a phone that is held upright sees of the slopes.
    "snow-core": new URL("../../assets/town/states/snow-core.avif", import.meta.url).href,
    "bare-core": new URL("../../assets/town/states/bare-core.avif", import.meta.url).href,
    melt: new URL("../../assets/town/states/melt.avif", import.meta.url).href,
    // Where the dam is, which of its stones are gone once it broke, and where snow lies on it. And what is behind it.
    dam: new URL("../../assets/town/states/dam.avif", import.meta.url).href,
    "back-snow": new URL("../../assets/town/states/back-snow.avif", import.meta.url).href,
    "back-bare": new URL("../../assets/town/states/back-bare.avif", import.meta.url).href,
    ledge: new URL("../../assets/town/states/ledge.avif", import.meta.url).href,
  },
  size: 1_755_000,
  people: { sun: "#fff0d2", shade: "#a3aed8", edge: "#ffe9b8", bright: 1.08, from: [-0.58, 0.5, 0.5] },
};

/** Where the big wheel stands, how big it is, and where whoever turns it holds it from: a little beside it, so that the lantern in its middle is seen. */
export const WHEEL = { x: -1.05, y: 1.12, z: -2.6, r: 0.84, before: 0.37, beside: -0.5 };

/** Where the posts of the rope stand, along the edge of the ledge, and how high it is tied to them. */
export const POSTS = [-3.45, -0.4, 3.2].map((z) => ({ x: 1.41, y: -0.04, z }));
export const TIED = 0.84;

/** The picture of the valley was made for eyes that stand about here, so the camera never goes far from it. */
const over = {
  wide: { from: [0, 4.1, 6.0], to: [0.22, 1.45, -7], fov: 41 },
  tall: { from: [-0.2, 3.95, 5.25], to: [0, 0.95, -7], fov: 55 },
} satisfies View;
const turn = Math.PI;
export const views = {
  /** One walks on the ledge and chooses. */
  ledge: { ...over, free: true, circles: true },
  /** Before one chooses one stands behind the circles, so that all that is written in them is seen. */
  choices: {
    ...over,
    free: true,
    circles: true,
    stand: { wide: [0.7, -2.27, turn], tall: [0.7, -2.27, turn] },
  },
  /** One holds the wheel, or looks at what comes of it. */
  wheel: {
    ...over,
    // In a tall picture the wheel and whoever holds it stand at its edge, so the camera goes a little to them.
    tall: { ...over.tall, from: [-0.4, 3.95, 5.25], to: [-0.22, 0.95, -7] },
    stand: {
      wide: [WHEEL.x + WHEEL.beside, WHEEL.z + WHEEL.before, turn],
      tall: [WHEEL.x + WHEEL.beside, WHEEL.z + WHEEL.before, turn],
    },
  },
} satisfies Record<string, View>;

type Both = Record<"wide" | "tall", number>;
const RING: Both = { wide: 0.58, tall: 0.44 };
const APART: Both = { wide: 1.27, tall: 1.0 };
const MIDDLE: Both = { wide: -0.5, tall: 0 };
/** Three circles from right to left, as one reads, and the one before the wheel. */
export const spots: readonly (Spot & { id: string; r: number })[] = [
  ...[0, 1, 2].map((i) => ({ id: `choice-${i}`, x: 0, z: -1.6, r: 0 })),
  { id: "wheel", x: WHEEL.x + WHEEL.beside, z: WHEEL.z + WHEEL.before + 0.06, r: 0 },
];
const WHEEL_RING = 0.42;
/** How wide each of them is when it is there. */
export const sizes = [0, 0, 0, WHEEL_RING];
let there = [false, false, false, false];
/** How the screen is held. */
export const laid = { tall: false };
/** In a tall picture they stand closer, so that all of them are seen. */
export function arrange(tall: boolean) {
  laid.tall = tall;
  const way = tall ? "tall" : "wide";
  for (const [i, s] of spots.entries())
    if (i < 3) [s.x, sizes[i]] = [MIDDLE[way] + (1 - i) * APART[way], RING[way]];
  only(there);
}
/** Nobody stands in a circle that isn't there now: those to choose from reach over the one before the wheel. */
export function only(now: readonly boolean[]) {
  there = [...now];
  for (const [i, s] of spots.entries()) s.r = there[i] ? (sizes[i] ?? 0) : -1;
}
arrange(false);
