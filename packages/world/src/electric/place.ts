import type { Spot, View } from "../town/live";
import type { TownPlace } from "../town/places";
import { STAND } from "./way";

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
/** The circuit, the one who works it, and the street that it lights. */
export const views = {
  circuit: {
    wide: { from: [0.5, 2.0, 4.6], to: [-4.1, 2.45, -4.6], fov: 56 },
    tall: { from: [3.1, 1.9, 1.9], to: [-5.5, 2.5, -0.6], fov: 69 },
    stand: { wide: [STAND.x, STAND.z, -2.05], tall: [STAND.x, STAND.z, -2.05] },
  },
  street: {
    wide: { from: [1.3, 1.75, 8.6], to: [-2.1, 3.2, -14], fov: 58 },
    tall: { from: [4.4, 1.8, 14.4], to: [-7.6, 5.2, -14], fov: 72 },
    stand: { wide: [STAND.x, STAND.z, -2.05], tall: [STAND.x, STAND.z, -2.05] },
  },
} satisfies Record<string, View>;
