import type { Spot, View } from "../town/live";
import type { Offer } from "../town/picks";
import type { TownPlace } from "../town/places";
import { RISE, STAND } from "./way";

/** The street of the circuits. It belongs to a game, so it isn't one of the places that one only walks in. */
export const electric: TownPlace = {
  id: "electric",
  title: "רחוב החשמל",
  summary: "הפסקת חשמל. מחזירים את האור לרחוב, מעגל אחרי מעגל",
  file: new URL("../../assets/town/electric/place.bin", import.meta.url).href,
  pictures: {
    street: new URL("../../assets/town/electric/street.avif", import.meta.url).href,
    // These are in the app already, and so they weigh nothing more.
    boards: new URL("../../assets/town/times/boards.avif", import.meta.url).href,
    far: new URL("../../assets/town/times/far.avif", import.meta.url).href,
    gate: new URL("../../assets/town/times/gate.avif", import.meta.url).href,
    left: new URL("../../assets/town/times/left.avif", import.meta.url).href,
    paving: new URL("../../assets/town/times/paving.webp", import.meta.url).href,
    right: new URL("../../assets/town/times/right.avif", import.meta.url).href,
    // Its own evening: sky.py.
    sky: new URL("../../assets/town/electric/sky.avif", import.meta.url).href,
    tower: new URL("../../assets/town/square/tower.avif", import.meta.url).href,
  },
  size: 1_050_000,
  people: { sun: "#fbeeea", shade: "#9a92bd", edge: "#ffb66e", bright: 1.1, from: [0.72, 0.5, -0.22] },
};

/** Where one stands at the switch. */
export const spots: readonly (Spot & { id: "switch" })[] = [
  { id: "switch", x: STAND.x, z: STAND.z, r: 0.72, side: 0.95, leads: true },
];
/** The circuit with the one who works it and the lamp that it lights, a circuit that waits for an answer, and all of the street. */
export const views = {
  circuit: {
    wide: { from: [1.9, 2.0, 5.2], to: [-5.0, 3.0, -3.4], fov: 52 },
    tall: { from: [4.5, 1.9, 10.1], to: [-6, 4.1, -3.6], fov: 60 },
    stand: { wide: [STAND.x, STAND.z, -2.05], tall: [STAND.x, STAND.z, -2.05] },
  },
  /** What one chooses from lies on the pavement before the wall. */
  asks: {
    wide: { from: [2.9, 3.1, 1.3], to: [-5.2, 2.15, -0.75], fov: 45 },
    tall: { from: [3.9, 4.4, 1.5], to: [-5.5, 1.5, -0.42], fov: 69 },
    circles: true,
  },
  /** Near the first post, where one sees the current go up in it. A piece of the circuit is still there. */
  lamp: {
    wide: { from: [0.9, 2.1, 2.9], to: [-4.9, 3.0, -4.9], fov: 50 },
    tall: { from: [1.3, 2.1, 3.3], to: [-4.9, 3.62, -5.1], fov: 62 },
  },
  /** One post after another on the side of the wall. */
  row: {
    wide: { from: [3.4, 2.0, 4.2], to: [-3.2, 3.6, -12], fov: 54 },
    tall: { from: [1.6, 1.9, 6.6], to: [-4.6, 4.6, -12], fov: 62 },
  },
  /** Under the awning of the cafe. */
  cafe: {
    wide: { from: [2.4, 1.7, -4.2], to: [-5.2, 2.9, -9.2], fov: 46 },
    tall: { from: [2.2, 1.7, -4.2], to: [-5.2, 3.3, -9.2], fov: 62 },
  },
  /** What hangs over the street. */
  strings: {
    wide: { from: [0.4, 1.7, 9.5], to: [-0.3, 7.4, -9], fov: 60 },
    tall: { from: [0.4, 1.7, 13], to: [-0.4, 9.2, -9], fov: 66 },
  },
  /** The clock over the bridge. */
  clock: {
    wide: { from: [3.2, 2.0, 11], to: [-10.4, 21, -55], fov: 34 },
    tall: { from: [3.2, 2.0, 11], to: [-10.6, 20, -55], fov: 42 },
  },
  bridge: {
    wide: { from: [1.0, 1.9, -1.5], to: [-1.6, 6.4, -19.5], fov: 46 },
    tall: { from: [0.8, 1.9, 2.5], to: [-1.7, 7.2, -19.5], fov: 58 },
  },
  /** The shops across the street, from the pavement of the wall. */
  across: {
    wide: { from: [-3.2, 1.9, 6.4], to: [4.4, 3.2, -12], fov: 56 },
    tall: { from: [-3.4, 1.9, 7.6], to: [6.2, 4.3, -12], fov: 66 },
  },
  street: {
    wide: { from: [1.3, 1.75, 8.6], to: [-2.1, 3.2, -14], fov: 58 },
    tall: { from: [4.4, 1.8, 14.4], to: [-7.6, 5.2, -14], fov: 72 },
  },
} satisfies Record<string, View>;
/** Where so many circles lie on the pavement, from right to left as one reads, and where one waits before choosing. */
export const picks = (count: number): Omit<Offer, "draw"> => {
  const apart = count > 3 ? 1.34 : 1.6;
  const all = Array.from({ length: count }, (_, i) => [-4.5, -0.1 + (i - (count - 1) / 2) * apart] as const);
  return {
    at: { wide: all, tall: all },
    size: 0.62,
    turn: Math.PI / 2,
    reach: 4.6,
    floor: RISE,
    start: [-4.3, -3.2],
  };
};
