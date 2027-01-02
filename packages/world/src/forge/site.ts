/**
 * Where things are in the forge, in metres. The same numbers as in design/2026-12-31-greek-mythology/forge/place.py,
 * from which its file was made.
 */
export type Point = [x: number, y: number, z: number];
export const FURNACE = { x: -3.7, z: 0, turn: 0.95 };
/** A point in front of the furnace, along the channel. */
export const ahead = (far: number, y = 0, aside = 0): Point => [
  FURNACE.x + far * Math.sin(FURNACE.turn) + aside * Math.cos(FURNACE.turn),
  y,
  FURNACE.z + far * Math.cos(FURNACE.turn) - aside * Math.sin(FURNACE.turn),
];
export const GIANT: Point = [2, 0, -17];
/** The elbow that his arm waves from, next to the middle of the giant. */
export const ELBOW: Point = [4.45, 8.15, 0.5];
/** The middle of the bench, and how high its top is. */
export const BENCH = { x: -0.9, y: 1.02, z: 10.2, turn: 0.06 };
/** The hole in the roof, over the giant. */
export const SKYLIGHT: Point = [3.2, 14.6, -15.8];
export const LAMPS: Point[] = [
  [-6.6, 1.62, 11.4],
  [6.4, 1.62, 9.6],
  [6.2, 1.62, -7.4],
];
/** A point on the bench: x to the right, z towards us, and y over its top. */
export const onBench = (x: number, z: number, y = 0): Point => [
  BENCH.x + x * Math.cos(BENCH.turn) + z * Math.sin(BENCH.turn),
  BENCH.y + y,
  BENCH.z - x * Math.sin(BENCH.turn) + z * Math.cos(BENCH.turn),
];
/** The anvil, where what was cast is tried with the hammer: its middle, how high its top is, and which way it lies. */
export const ANVIL = { x: 2, y: 0.78, z: 7.4, turn: 0.66 };
/** Which way whoever strikes looks there, and how far from the metal they stand. */
export const SMITH = { faces: -0.6, far: 1.0 };
/** The circle where the work begins. */
export const WORK: [number, number] = [0.9, 12.6];
/**
 * Where the smith himself stands, and which way he faces: where one comes in, beside the circle where the work begins,
 * by the furnace, behind the bench, and beside the anvil. He guides, and whoever plays does the work.
 */
export const POSTS = {
  greets: [0.1, 13.9, 0.95],
  leads: [-0.5, 12.1, 0.62],
  home: [ahead(3.6, 0, -2.7)[0], ahead(3.6, 0, -2.7)[2], 0.75],
  bench: [BENCH.x - 0.4, BENCH.z - 1.9, 0.2],
  /** Beside the scales, in front of the bench: from there he never walks over the circles of the two plates. */
  pair: [BENCH.x - 2.3, BENCH.z + 1.9, 1.9],
  anvil: [ANVIL.x - 1.33, ANVIL.z - 0.88, 0.9],
} as const satisfies Record<string, readonly [number, number, number]>;
/** How big the plate is while one works on it, next to when it was made. */
export const SMALL = 0.56;
/** Where the plate lies, and where the hammer lands on it. */
export const CASTS: Point = [ANVIL.x + 0.05, ANVIL.y - 0.01, ANVIL.z - 0.04];
export const STRIKES: Point = [CASTS[0], CASTS[1] + 0.09, CASTS[2]];
/** Where on the plate each of the three blows lands: along it and across it, as it was made. */
export const BLOWS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-0.24, 0.07],
  [0.23, -0.06],
];
/** The eight parts of the giant that are missing at first, in the order that they are made. */
export const PLATES = ["foot", "shin", "thigh", "belly", "shoulder", "upper", "fore", "face"] as const;
export type Plate = (typeof PLATES)[number];
export const METALS = ["copper", "tin", "bronze", "gold", "silver", "electrum", "zinc", "brass"] as const;
export type Metal = (typeof METALS)[number];
/** What each is made of, in letters. Bronze is a mixture, so it has the letters of both. */
export const LETTERS: Record<Metal, string> = {
  copper: "Cu",
  tin: "Sn",
  bronze: "Cu + Sn",
  gold: "Au",
  silver: "Ag",
  electrum: "Au + Ag",
  zinc: "Zn",
  brass: "Cu + Zn",
};
/** The bar of each. Silver is as bright as tin, and its letters say which it is. Nothing is made of what comes out. */
export const BARS: Record<Metal, string> = {
  copper: "bar-copper",
  tin: "bar-tin",
  bronze: "bar-bronze",
  gold: "bar-gold",
  silver: "bar-tin",
  electrum: "bar-gold",
  // A stone with zinc in it (ore.ts).
  zinc: "ore-zinc",
  brass: "bar-gold",
};
/** The things that are made here beside the giant. Each has its file in things/. */
export const THINGS = ["shield", "bell", "mirror", "flower"] as const;
export type Making = (typeof THINGS)[number];
/** What came out of the mould. */
export type Cast = "good" | "soft" | "brittle";
/** How far to the right of the middle of the bench lies what tells where metal comes from. */
export const STONES = { copper: -0.52, tinned: 0.0, stone: 0.52, jug: 1.32, tin: 0.52 };
/** Before the fire, where the stones lie that were brought from the mine. */
export const ORES: readonly { at: Point; size: number; turn: number }[] = [
  { at: [-0.72, 0.02, 4.1], size: 1, turn: 0.4 },
  { at: [-0.3, 0.02, 4.35], size: 0.86, turn: 2.1 },
  { at: [-1.12, 0.02, 4.42], size: 0.8, turn: 4.4 },
  { at: [-0.7, 0.3, 4.22], size: 0.74, turn: 5.2 },
];
