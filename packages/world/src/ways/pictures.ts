import type { Box } from "../street/place/place";
import seen from "./arrivals.json" with { type: "json" };
import boxes from "./sheet.json" with { type: "json" };
import type { Arrival } from "./way";

/** What the ways through are painted with, on one sheet, and where on it. packages/world/model/ways.py puts them there. */
export const sheet: { url: string; boxes: Record<string, Box> } = {
  url: new URL("../../assets/ways/sheet.avif", import.meta.url).href,
  boxes: boxes as unknown as Record<string, Box>,
};
/** A street as one sees it on arriving there from the square. packages/world/model/arrivals.mjs takes them. */
export const arrivals: Record<string, { url: string; seen: Arrival }> = {
  biology: {
    url: new URL("../../assets/ways/to/biology.avif", import.meta.url).href,
    seen: seen.biology,
  },
  chemistry: {
    url: new URL("../../assets/ways/to/chemistry.webp", import.meta.url).href,
    seen: seen.chemistry,
  },
  countries: {
    url: new URL("../../assets/ways/to/countries.avif", import.meta.url).href,
    seen: seen.countries,
  },
  forge: {
    url: new URL("../../assets/ways/to/forge.avif", import.meta.url).href,
    seen: seen.forge,
  },
  fractions: {
    url: new URL("../../assets/ways/to/fractions.avif", import.meta.url).href,
    seen: seen.fractions,
  },
  geometry: {
    url: new URL("../../assets/ways/to/geometry.avif", import.meta.url).href,
    seen: seen.geometry,
  },
  harbour: {
    url: new URL("../../assets/ways/to/harbour.avif", import.meta.url).href,
    seen: seen.harbour,
  },
  languages: {
    url: new URL("../../assets/ways/to/languages.webp", import.meta.url).href,
    seen: seen.languages,
  },
  physics: {
    url: new URL("../../assets/ways/to/physics.avif", import.meta.url).href,
    seen: seen.physics,
  },
  mine: {
    url: new URL("../../assets/ways/to/mine.avif", import.meta.url).href,
    seen: seen.mine,
  },
  math: {
    url: new URL("../../assets/ways/to/math.avif", import.meta.url).href,
    seen: seen.math,
  },
  square: {
    url: new URL("../../assets/ways/to/square.avif", import.meta.url).href,
    seen: seen.square,
  },
  sea: {
    url: new URL("../../assets/ways/to/sea.avif", import.meta.url).href,
    seen: seen.sea,
  },
  vessel: {
    url: new URL("../../assets/ways/to/vessel.avif", import.meta.url).href,
    seen: seen.vessel,
  },
  times: {
    url: new URL("../../assets/ways/to/times.avif", import.meta.url).href,
    seen: seen.times,
  },
};
/** The square as it is seen in the mirror that stands in it, taken by the same tool. */
export const mirrored = new URL("../../assets/ways/mirror.avif", import.meta.url).href;
