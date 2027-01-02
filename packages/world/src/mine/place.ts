import type { Spot } from "../town/live";
import type { TownPlace } from "../town/places";

/** The pictures of one hall: how much of each light reaches every point of it (`a`, `b`), and its colours. */
export const AIR = {
  "air-rock-a": new URL("../../assets/town/mine/air-rock-a.avif", import.meta.url).href,
  "air-rock-b": new URL("../../assets/town/mine/air-rock-b.avif", import.meta.url).href,
  "air-rock": new URL("../../assets/town/mine/air-rock.avif", import.meta.url).href,
  "air-things-a": new URL("../../assets/town/mine/air-things-a.avif", import.meta.url).href,
  "air-things-b": new URL("../../assets/town/mine/air-things-b.avif", import.meta.url).href,
  "air-things": new URL("../../assets/town/mine/air-things.avif", import.meta.url).href,
};
export const SONG = {
  "song-rock-a": new URL("../../assets/town/mine/song-rock-a.avif", import.meta.url).href,
  "song-rock-b": new URL("../../assets/town/mine/song-rock-b.avif", import.meta.url).href,
  "song-rock": new URL("../../assets/town/mine/song-rock.avif", import.meta.url).href,
  "song-things-a": new URL("../../assets/town/mine/song-things-a.avif", import.meta.url).href,
  "song-things-b": new URL("../../assets/town/mine/song-things-b.avif", import.meta.url).href,
  "song-things": new URL("../../assets/town/mine/song-things.avif", import.meta.url).href,
};
/** Two halls of the mine, one under the other. They belong to a game, so they aren't one of the places that one only walks in. */
export const mine: TownPlace = {
  id: "mine",
  title: "המכרה",
  summary: "מעלית אחת, ושני אולמות עמוק מתחת לאדמה. למעלה מביאים אוויר, ולמטה מקשיבים לכנרית",
  file: new URL("../../assets/town/mine/place.bin", import.meta.url).href,
  pictures: {
    ...AIR,
    ...SONG,
    stone: new URL("../../assets/town/mine/stone.avif", import.meta.url).href,
    floor: new URL("../../assets/town/mine/floor.avif", import.meta.url).href,
    moving: new URL("../../assets/town/mine/moving.avif", import.meta.url).href,
    dig: new URL("../../assets/town/mine/dig.avif", import.meta.url).href,
    "moving-way": new URL("../../assets/town/mine/moving-way.avif", import.meta.url).href,
    bird: new URL("../../assets/town/mine/bird.avif", import.meta.url).href,
    "bird-tired": new URL("../../assets/town/mine/bird-tired.avif", import.meta.url).href,
  },
  size: 4_500_000,
  back: { wide: 4.4, tall: 4.3 },
  tilt: { wide: 0.08, tall: 0.02 },
  // Whoever is here is lit anew at every picture (people.ts).
  people: { sun: "#ffdcae", shade: "#6b6a96", edge: "#ffc27a", bright: 1, from: [0.5, 0.6, 0.4] },
};

export const halls = ["air", "song"] as const;
export type HallName = (typeof halls)[number];

/** What each hall is made of, in metres: x to the right, z towards us. The shapes come from packages/world/model/mine. */
export const PLAN = {
  /** Where air comes down, and the other shaft, over the fire. */
  near: { x: -3, z: -3.4 },
  far: { x: -0.2, z: -15 },
  /** The arch with the door, and the one with the rails, which leads past those who dig. */
  short: { x: -0.2, z: -7.6 },
  long: { x: 3.4, z: -7.6 },
  crew: { x: 3.9, z: -13.4 },
  /** The lift of each hall, and which way one looks out of it. */
  lift: { air: { x: 6.95, z: 2.2, turn: -Math.PI / 2 }, song: { x: -6.65, z: 3, turn: Math.PI / 2 } },
  /** The three tunnels, and the stone that the cage stands on. */
  tunnels: [
    { x: -3.15, z: -6.2, bend: -1.2 },
    { x: 0, z: -6.6, bend: 0.5 },
    { x: 3.15, z: -6.2, bend: 1.3 },
  ],
  table: { x: 0, z: -0.9, high: 0.86 },
} as const;
/** Where one may walk in each hall, and what stands there: x, z, and how wide it is. */
export const ROOMS: Record<
  HallName,
  { room: [number, number, number, number]; posts: [number, number, number][] }
> = {
  air: {
    room: [-5.5, 5.3, -6.7, 8.4],
    posts: [
      [-3, -3.4, 0.75],
      [3.42, -2.3, 0.75],
      [-5.1, 1.6, 0.65],
      [-5.25, 3.4, 0.5],
      [-5.35, -0.2, 0.5],
      [-4.55, 2.55, 0.5],
      [5.1, -4.6, 0.55],
      [5.25, -6.1, 0.5],
      [-4.3, -5.7, 0.5],
      [-5, -2.1, 0.5],
    ],
  },
  song: {
    room: [-5.1, 5.1, -5.3, 7.2],
    posts: [
      [0, -0.9, 0.8],
      [4.9, 1.2, 0.7],
      [4.25, 2.1, 0.5],
      [-4.9, -2.6, 0.6],
      [5, 0.1, 0.5],
      [-5, -3.6, 0.5],
      [5, -4.3, 0.5],
      [4.7, -3.1, 0.5],
      [-4.3, -1.9, 0.5],
    ],
  },
};

/** The middle of the place where they dig (model/mine/dig.py). */
export const DIG = [3.9, 0, -13.2] as const;
type At = readonly [x: number, y: number, z: number];
const from = ([x, y, z]: At): At => [DIG[0] + x, DIG[1] + y, DIG[2] + z];
/** How high the upper boards are. */
const HIGH = 1.6;
/** How far from the wall one stands to strike it, and which way one looks: 0 is towards us, and a quarter of a round is the wall. */
const AWAY = 0.84;
/** Whoever lifts a pick winds up to the right, so those on the left begin a little more towards us. Then both are seen from the side. */
const turnOf = (side: number) => side * (side < 0 ? 1.2 : 1.6);
/**
 * The four who dig, in the order in which the wind gets to them: two below, and two on the boards above. What each of them
 * strikes, and the lantern by which one sees whether it has air.
 */
export const CREWS = (
  [
    { side: -1, strikes: [-1.22, 0.95, 0.5], lamp: [-1.14, 1.13, -0.5] },
    { side: 1, strikes: [1.22, 0.95, 0.12], lamp: [1.02, 1.13, -0.5] },
    { side: -1, strikes: [-1.16, HIGH + 0.9, -0.95], lamp: [-1.14, HIGH + 0.98, -1.2] },
    { side: 1, strikes: [1.2, HIGH + 0.9, -1.1], lamp: [1.1, HIGH + 0.84, -1.2] },
  ] as const
).map(({ side, strikes: [x, y, z], lamp }) => ({
  side,
  strikes: from([x, y, z]),
  lamp: from(lamp),
  // Whoever digs stands before the wall, a step away, and is seen from the side.
  stands: from([x - AWAY * Math.sin(turnOf(side)), y > HIGH ? HIGH : 0, z - AWAY * Math.cos(turnOf(side))]),
  turn: turnOf(side),
}));

/** Where one chooses: in the middle of a hall, at the lift, at the cage, and at the tunnels. */
export const stages = ["air", "lift", "cage", "tunnels", "song"] as const;
export type StageName = (typeof stages)[number];
type Both = Record<"wide" | "tall", number>;
interface Stand {
  x: number;
  z: number;
  right: readonly [x: number, z: number];
  ring: Both;
  apart: Both;
}
const row = { ring: { wide: 0.64, tall: 0.48 }, apart: { wide: 1.6, tall: 1.08 } };
export const STANDS: Record<StageName, Stand> = {
  air: { x: 0.28, z: 1.35, right: [1, 0], ...row },
  lift: { x: 4.5, z: 2.2, right: [1, 0], ...row },
  cage: { x: 0, z: 0.55, right: [1, 0], ...row },
  // Before the two where one listens first (`listensAt`).
  tunnels: {
    x: -1.58,
    z: -4.5,
    right: [1, 0],
    ring: { wide: 0.6, tall: 0.55 },
    apart: { wide: 1.58, tall: 1.58 },
  },
  song: { x: 0, z: 1.15, right: [1, 0], ...row, apart: { wide: 1.95, tall: 1.08 } },
};
/** From right to left, as one reads. */
export const spots: readonly (Spot & { id: string; stage: StageName; side: number; r: number })[] =
  stages.flatMap((stage) => {
    const [x, z] = STANDS[stage].right;
    return [0, 1, 2].map((i) => ({ id: `${stage}-${i}`, stage, x: 0, z: 0, r: 0, side: Math.atan2(-z, x) }));
  });
let upright = false;
let here: StageName = "air";
/** In a tall picture they stand closer, so that all of them are seen. Nobody stands in those of another place. */
export function arrange(tall = upright, stage: string = here) {
  [upright, here] = [tall, stage as StageName];
  const way = tall ? "tall" : "wide";
  spots.forEach((s, i) => {
    const { x, z, right, ring, apart } = STANDS[s.stage];
    const far = (1 - (i % 3)) * apart[way];
    [s.x, s.z] = [x + right[0] * far, z + right[1] * far];
    s.r = s.stage === here ? ring[way] : -9;
  });
}
arrange();
/** The circles stand before these two tunnels. Where the gas hides there is none yet. */
export function listensAt(a: number, b: number) {
  const [p, q] = [PLAN.tunnels[a]?.x ?? 0, PLAN.tunnels[b]?.x ?? 0];
  const half = Math.abs(p - q) / 2;
  Object.assign(STANDS.tunnels, { x: (p + q) / 2, apart: { wide: half, tall: half } });
  arrange();
}
