import type { Spot } from "../town/live";
import type { TownPlace } from "../town/places";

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
    leaves: new URL("../../assets/town/physics/leaves.avif", import.meta.url).href,
    // These are in the app already, and so they weigh nothing more.
    grass: new URL("../../assets/town/biology/turf.avif", import.meta.url).href,
    paving: new URL("../../assets/town/globe-norway/ground.webp", import.meta.url).href,
    things: new URL("../../assets/town/square/things.avif", import.meta.url).href,
    globe: new URL("../../assets/town/globe/map.avif", import.meta.url).href,
    gate: new URL("../../assets/town/countries/gate.avif", import.meta.url).href,
  },
  size: 480_000,
  back: { wide: 6.4, tall: 5.98 },
  holds: { much: 0.85, near: 1 },
  tilt: { wide: 0.1, tall: 0.02 },
  people: { sun: "#fff0d2", shade: "#a9b2d6", edge: "#ffe9b8", bright: 1.1, from: [-0.62, 0.52, 0.55] },
};

/** The two places where one chooses: under the branch, and further up between the walls. */
export const stages = ["tree", "earth"] as const;
export type StageName = (typeof stages)[number];
export const AT: Record<StageName, number> = { tree: -2.3, earth: -10.3 };
/** How big a circle is and how far it is to the next, in metres. A word has to be read in it also from afar. */
const RING = { wide: 0.68, tall: 0.5 };
const APART = { wide: 1.55, tall: 1.06 };
/** From right to left, as one reads. */
export const spots: readonly (Spot & { id: string; stage: StageName; side: number; r: number })[] =
  stages.flatMap((stage) =>
    [1, 0, -1].map((k, i) => ({
      id: `${stage}-${i}`,
      stage,
      x: k * APART.wide,
      z: AT[stage],
      r: RING.wide,
      side: 0,
    })),
  );
/** In a tall picture they stand closer, so that all of them are seen. */
export function arrange(tall: boolean) {
  spots.forEach((s, i) => {
    s.x = (1 - (i % 3)) * APART[tall ? "tall" : "wide"];
    s.r = RING[tall ? "tall" : "wide"];
  });
}
