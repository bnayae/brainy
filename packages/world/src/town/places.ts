import type { Paint } from "../characters/paint";

/** A place of the world that one can walk in. Its shapes and what stands where are made by model/town.mjs. */
export interface TownPlace {
  id: string;
  title: string;
  /** What one finds there, in a few words. */
  summary: string;
  file: string;
  /** The paintings by their name. */
  pictures: Record<string, string>;
  /** How many bytes all of it is, about. */
  size: number;
  /** The colours of the hour on whoever walks there. */
  people: Pick<Paint, "sun" | "shade" | "edge" | "bright"> & { from: [number, number, number] };
}

// The bundler has to see every address as it is.
export const places: readonly [TownPlace, ...TownPlace[]] = [
  {
    id: "square",
    title: "כיכר המזרקה",
    summary: "מכאן יוצאים לכל המקומות",
    file: new URL("../../assets/town/square/place.bin", import.meta.url).href,
    pictures: {
      bricks: new URL("../../assets/town/square/bricks.webp", import.meta.url).href,
      corner: new URL("../../assets/town/square/corner.webp", import.meta.url).href,
      far: new URL("../../assets/town/square/far.webp", import.meta.url).href,
      fountain: new URL("../../assets/town/square/fountain.webp", import.meta.url).href,
      gate: new URL("../../assets/town/square/gate.webp", import.meta.url).href,
      left: new URL("../../assets/town/square/left.webp", import.meta.url).href,
      numbers: new URL("../../assets/town/square/numbers.webp", import.meta.url).href,
      props: new URL("../../assets/town/square/props.webp", import.meta.url).href,
      ride: new URL("../../assets/town/square/ride.webp", import.meta.url).href,
      right: new URL("../../assets/town/square/right.webp", import.meta.url).href,
      ring: new URL("../../assets/town/square/ring.webp", import.meta.url).href,
      signs: new URL("../../assets/town/square/signs.webp", import.meta.url).href,
      sky: new URL("../../assets/town/square/sky.webp", import.meta.url).href,
      things: new URL("../../assets/town/square/things.webp", import.meta.url).href,
      tower: new URL("../../assets/town/square/tower.webp", import.meta.url).href,
    },
    size: 2_600_000,
    people: { sun: "#fff0f4", shade: "#a98fc0", edge: "#ffb27a", bright: 1.02, from: [0.5, 0.62, 0.6] },
  },
  {
    id: "times",
    title: "רחוב לוח הכפל",
    summary: "הבית שהוא לוח הכפל",
    file: new URL("../../assets/town/times/place.bin", import.meta.url).href,
    pictures: {
      far: new URL("../../assets/town/times/far.webp", import.meta.url).href,
      floor: new URL("../../assets/town/times/floor.webp", import.meta.url).href,
      gate: new URL("../../assets/town/times/gate.webp", import.meta.url).href,
      left: new URL("../../assets/town/times/left.webp", import.meta.url).href,
      numbers: new URL("../../assets/town/times/numbers.webp", import.meta.url).href,
      paving: new URL("../../assets/town/times/paving.webp", import.meta.url).href,
      props: new URL("../../assets/town/times/props.webp", import.meta.url).href,
      right: new URL("../../assets/town/times/right.webp", import.meta.url).href,
      sky: new URL("../../assets/town/times/sky.webp", import.meta.url).href,
      table: new URL("../../assets/town/times/table.webp", import.meta.url).href,
      things: new URL("../../assets/town/times/things.webp", import.meta.url).href,
    },
    size: 3_050_000,
    people: { sun: "#f2e8ff", shade: "#8f8cc4", edge: "#ffab66", bright: 0.96, from: [-0.5, 0.62, 0.6] },
  },
  {
    id: "fractions",
    title: "אזור השברים",
    summary: "תעלה, גשרים ובתים שווי חלקים",
    file: new URL("../../assets/town/fractions/place.bin", import.meta.url).href,
    pictures: {
      bank: new URL("../../assets/town/fractions/bank.webp", import.meta.url).href,
      broken: new URL("../../assets/town/fractions/broken.webp", import.meta.url).href,
      gate: new URL("../../assets/town/fractions/gate.webp", import.meta.url).href,
      props: new URL("../../assets/town/fractions/props.webp", import.meta.url).href,
      quarters: new URL("../../assets/town/fractions/quarters.webp", import.meta.url).href,
      shore: new URL("../../assets/town/fractions/shore.webp", import.meta.url).href,
      "shore-low": new URL("../../assets/town/fractions/shore-low.webp", import.meta.url).href,
      sky: new URL("../../assets/town/fractions/sky.webp", import.meta.url).href,
      slices: new URL("../../assets/town/fractions/slices.webp", import.meta.url).href,
      stones: new URL("../../assets/town/fractions/stones.webp", import.meta.url).href,
      things: new URL("../../assets/town/fractions/things.webp", import.meta.url).href,
      tower: new URL("../../assets/town/fractions/tower.webp", import.meta.url).href,
      walls: new URL("../../assets/town/fractions/walls.webp", import.meta.url).href,
    },
    size: 2_200_000,
    people: { sun: "#fff6ea", shade: "#b9acd0", edge: "#fff0cf", bright: 1.16, from: [0.62, 0.6, 0.6] },
  },
];
export const placeById = (id?: string | null) => places.find((p) => p.id === id);

/** The gate to the geometry street leads to a game, so the app knows where that is. */
export const titles: Record<string, string> = {
  ...Object.fromEntries(places.map((p) => [p.id, p.title])),
  geometry: "גאומטריה",
};
/** Where one can go from a place, for a device that can't show it. The same gates as in its file. */
export const waysFrom = (id: string) => (id === "square" ? ["times", "fractions", "geometry"] : ["square"]);

/** What is seen through a gate, by the place it leads to. */
export const views: Record<string, string> = {
  square: new URL("../../assets/town/views/square.webp", import.meta.url).href,
  times: new URL("../../assets/town/views/times.webp", import.meta.url).href,
  fractions: new URL("../../assets/town/views/fractions.webp", import.meta.url).href,
  geometry: new URL("../../assets/town/views/geometry.webp", import.meta.url).href,
};
