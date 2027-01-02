import type { Spot } from "../town/live";
import type { TownPlace } from "../town/places";
import { ARCH } from "./worlds";

/** The orchard at the foot of the mountain. It belongs to a game, so it isn't one of the places that one only walks in. */
export const physics: TownPlace = {
  id: "physics",
  title: "רחוב הפיזיקה",
  summary: "מטע תפוחים על רגל הר. מכאן מתחילים לגלות למה הירח לא נופל",
  file: new URL("../../assets/town/physics/place.bin", import.meta.url).href,
  pictures: {
    near: new URL("../../assets/town/physics/near.avif", import.meta.url).href,
    far: new URL("../../assets/town/physics/far.avif", import.meta.url).href,
    noon: new URL("../../assets/town/physics/noon.avif", import.meta.url).href,
    night: new URL("../../assets/town/physics/night.avif", import.meta.url).href,
    dusk: new URL("../../assets/town/physics/dusk.avif", import.meta.url).href,
    lines: new URL("../../assets/town/physics/lines.avif", import.meta.url).href,
    leaves: new URL("../../assets/town/physics/leaves.avif", import.meta.url).href,
    // These are in the app already, and so they weigh nothing more.
    grass: new URL("../../assets/town/biology/turf.avif", import.meta.url).href,
    paving: new URL("../../assets/town/globe-norway/ground.webp", import.meta.url).href,
    things: new URL("../../assets/town/square/things.avif", import.meta.url).href,
    globe: new URL("../../assets/town/globe/map.avif", import.meta.url).href,
    // What one sees through the gate beside the ruler.
    beyond: new URL("../../assets/town/views/fractions.webp", import.meta.url).href,
    gate: new URL("../../assets/town/countries/gate.avif", import.meta.url).href,
  },
  size: 545_000,
  back: { wide: 6.4, tall: 5.98 },
  holds: { much: 0.85, near: 1 },
  tilt: { wide: 0.1, tall: 0.02 },
  // The arch beside the ruler (ruler.ts): to where one learns how to divide by a fraction.
  gates: [{ to: "fractions", x: ARCH.x, z: ARCH.z, turn: ARCH.turn, own: { wide: 0.7, deep: 0.2 } }],
  // Whoever another subject leads to the cart stands before it at once.
  greets: { cart: { stands: [-0.1, -9.7, -Math.PI / 2], tilt: 0.05 } },
  people: { sun: "#fff0d2", shade: "#a9b2d6", edge: "#ffe9b8", bright: 1.1, from: [-0.62, 0.52, 0.55] },
};

/** The places where one chooses: under the branch, at the water beside the way, and further up between the walls: at the board, at the
 * cart across from it, and at the small earth. */
export const stages = ["tree", "water", "leap", "slope", "cart", "earth"] as const;
export type StageName = (typeof stages)[number];
type Both = Record<"wide" | "tall", number>;
/** The middle of three circles, and from there to the right for whoever looks at what they are about. */
interface Stand {
  x: number;
  z: number;
  right: readonly [x: number, z: number];
  /** How big a circle is and how far it is to the next, in metres. A word has to be read in it also from afar. */
  ring: Both;
  apart: Both;
}
const wide = { ring: { wide: 0.68, tall: 0.5 }, apart: { wide: 1.55, tall: 1.06 } };
export const STANDS: Record<StageName, Stand> = {
  tree: { x: 0, z: -2.3, right: [1, 0], ...wide },
  water: {
    x: -1.12,
    z: -1.9,
    right: [0, -1],
    ring: { wide: 0.5, tall: 0.37 },
    apart: { wide: 1.2, tall: 0.83 },
  },
  /** Before the ruler, and each world stands behind its circle. */
  leap: {
    x: 1.35,
    z: -2.05,
    right: [0, 1],
    ring: { wide: 0.5, tall: 0.37 },
    apart: { wide: 1.3, tall: 0.9 },
  },
  slope: {
    x: 1.2,
    z: -10.3,
    right: [0, 1],
    ring: { wide: 0.5, tall: 0.37 },
    apart: { wide: 1.2, tall: 0.83 },
  },
  cart: {
    x: -1.2,
    z: -10.3,
    right: [0, -1],
    ring: { wide: 0.5, tall: 0.37 },
    apart: { wide: 1.2, tall: 0.83 },
  },
  earth: { x: 0, z: -10.3, right: [1, 0], ...wide },
};
/** From right to left, as one reads. */
export const spots: readonly (Spot & { id: string; stage: StageName; side: number; r: number })[] =
  stages.flatMap((stage) => {
    const [x, z] = STANDS[stage].right;
    return [0, 1, 2].map((i) => ({ id: `${stage}-${i}`, stage, x: 0, z: 0, r: 0, side: Math.atan2(-z, x) }));
  });
let upright = false;
let here: StageName = "tree";
/** In a tall picture they stand closer, so that all of them are seen. Nobody stands in those of another place. */
export function arrange(tall = upright, stage = here) {
  [upright, here] = [tall, stage];
  const way = tall ? "tall" : "wide";
  spots.forEach((s, i) => {
    const { x, z, right, ring, apart } = STANDS[s.stage];
    const far = (1 - (i % 3)) * apart[way];
    [s.x, s.z] = [x + right[0] * far, z + right[1] * far];
    s.r = s.stage === stage ? ring[way] : -9;
  });
}
arrange();
