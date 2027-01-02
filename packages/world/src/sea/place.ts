/** The sea of monsters. It belongs to a game, so it isn't one of the places of the world that one walks through. */
export const sea = {
  id: "sea",
  title: "ים המפלצות",
  summary: "שטים בין סקילה לכריבדיס, אל האי של הנפחייה",
  files: {
    sea: new URL("../../assets/town/sea/sea.bin", import.meta.url).href,
    boat: new URL("../../assets/town/sea/boat.bin", import.meta.url).href,
  },
  pictures: {
    beast: new URL("../../assets/town/sea/beast.avif", import.meta.url).href,
    scales: new URL("../../assets/town/sea/scales.avif", import.meta.url).href,
    rock: new URL("../../assets/town/sea/rock.avif", import.meta.url).href,
    boat: new URL("../../assets/town/sea/boat.avif", import.meta.url).href,
    // It is the sky over the forge, and one sees both from either side.
    sky: new URL("../../assets/town/forge/sky.avif", import.meta.url).href,
  },
  /** How many bytes all of them are. */
  size: 560_000,
  people: {
    sun: "#fff0e6",
    shade: "#8f86c0",
    edge: "#ffab72",
    bright: 1.02,
    from: [0.577, 0.65, 0.577] as [number, number, number],
  },
} as const;
/** What one gets for what one can do with the wind, one after the other. They come only when they are looked at. */
export const badges = [
  new URL("../../assets/town/sea/badge-1.avif", import.meta.url).href,
  new URL("../../assets/town/sea/badge-2.avif", import.meta.url).href,
  new URL("../../assets/town/sea/badge-3.avif", import.meta.url).href,
  new URL("../../assets/town/sea/badge-4.avif", import.meta.url).href,
] as const;
export const files = () => [...Object.values(sea.files), ...Object.values(sea.pictures)];

/** Where the boat can be tied, one after the other, and which way it looks there: 0 is ahead. */
export const berths = [
  { x: 1, z: 0.4, turn: -0.06 },
  { x: 1.3, z: -10.2, turn: 0.42 },
  { x: -3.4, z: -19.8, turn: -0.55 },
  { x: 2.2, z: -25.9, turn: -1.5 },
] as const;
export type Berth = (typeof berths)[number];
/** The ways from each of them to the next, around the whirlpool, and the last one on to the forge. */
export const ways: readonly (readonly (readonly [x: number, z: number])[])[] = [
  [
    [1, 0.4],
    [0.9, -3],
    [1.3, -7],
    [1.3, -10.2],
  ],
  [
    [1.3, -10.2],
    [-0.9, -12.9],
    [-2.8, -16.2],
    [-3.4, -19.8],
  ],
  [
    [-3.4, -19.8],
    [-2.6, -23],
    [-0.4, -25.3],
    [2.2, -25.9],
  ],
  [
    [2.2, -25.9],
    [6.6, -25],
    [9, -28.6],
    [8.6, -34],
    [8.8, -41],
  ],
];
/** What one can't sail through: x, z and how wide. */
export const rocks: readonly (readonly [x: number, z: number, r: number])[] = [
  [-8.6, -12.5, 5.0],
  [-14.1, -6.5, 3.5],
  [-4.4, -6.1, 1.1],
  [-2.4, -9.1, 0.75],
  [12.5, -27, 3.3],
  [20, -52, 4],
  [-22, -70, 7],
  [9, -120, 15],
  [15, 3, 3.1],
  [-15, 9, 4],
  [6, 24, 3.5],
  [-9, 30, 5],
  [27, -18, 6],
  [-27, -34, 7],
];
/** Her water: whoever is in it is near enough for a hungry head. */
export const HERS = { x: -7.2, z: -10.2, r: 7.7 } as const;
/** How far the whirlpool reaches while it swallows. */
export const REACH = 7;
