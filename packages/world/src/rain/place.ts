import type { Spot } from "../town/live";
import type { TownPlace } from "../town/places";

/** The bay of the rain cycle. It belongs to a game, so it isn't one of the places of the world that one walks through. */
export const rain: TownPlace = {
  id: "rain",
  title: "מעגל הגשם",
  summary: "מפרץ עם ים, שדה יבש והר. מכאן מביאים גשם",
  file: new URL("../../assets/town/rain/place.bin", import.meta.url).href,
  pictures: {
    dry: new URL("../../assets/town/rain/dry.webp", import.meta.url).href,
    wet: new URL("../../assets/town/rain/wet.webp", import.meta.url).href,
    after: new URL("../../assets/town/rain/after.webp", import.meta.url).href,
    bare: new URL("../../assets/town/rain/bare.webp", import.meta.url).href,
    grown: new URL("../../assets/town/rain/grown.webp", import.meta.url).href,
    stands: new URL("../../assets/town/rain/stands.webp", import.meta.url).href,
    cloud: new URL("../../assets/town/rain/cloud.webp", import.meta.url).href,
    sky: new URL("../../assets/town/rain/sky.webp", import.meta.url).href,
    paving: new URL("../../assets/town/rain/paving.webp", import.meta.url).href,
    bricks: new URL("../../assets/town/rain/bricks.webp", import.meta.url).href,
    gate: new URL("../../assets/town/rain/gate.webp", import.meta.url).href,
  },
  size: 1_040_000,
  back: { wide: 5.6, tall: 5.98 },
  tilt: { wide: 0.06, tall: 0.02 },
  people: { sun: "#fff4dc", shade: "#b9b4cf", edge: "#fff0c8", bright: 1.12, from: [-0.45, 0.7, 0.55] },
};

/** How big a circle on the terrace is, in metres. */
export const RING = 0.52;
/** The three circles, from the sea to the mountain. In a tall picture they stand closer, so that all of them are seen. */
const aside = { wide: 2.2, tall: 1.34 };
export const places = ["sea", "middle", "mountain"] as const;
export type Place = (typeof places)[number];
export const spots: readonly (Spot & { id: Place })[] = places.map((id, i) => ({
  id,
  x: (i - 1) * aside.wide,
  z: 0,
  r: RING,
}));
/** And from each of them the camera looks at what one changes there. */
const sides = { wide: [0.14, 0.02, 0.1], tall: [0.34, 0.12, -0.24] };
export function arrange(tall: boolean) {
  const how = tall ? "tall" : "wide";
  spots.forEach((s, i) => {
    s.x = (i - 1) * aside[how];
    s.side = sides[how][i];
  });
}
