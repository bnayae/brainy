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
    tall: { from: [1.3, 2.1, 3.3], to: [-4.9, 3.15, -5.1], fov: 62 },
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
/** Where so many circles lie on the pavement, from left to right, and where one waits before choosing. */
export const picks = (count: number): Omit<Offer, "draw"> => {
  const apart = count > 3 ? 1.34 : 1.6;
  const all = Array.from({ length: count }, (_, i) => [-4.5, -0.1 + ((count - 1) / 2 - i) * apart] as const);
  return {
    at: { wide: all, tall: all },
    size: 0.62,
    turn: Math.PI / 2,
    reach: 4.6,
    floor: RISE,
    start: [-4.3, -3.2],
  };
};
