import { Vector3 } from "three";
import type { Files } from "../ahead";
import type { Paint } from "../characters";
import { lookOf } from "../street/looks";
import type { StreetLook } from "../street/looks/look";
import { filesOf, placeById, type TownPlace } from "../town/places";

const stones = {
  city: new URL("../../assets/mosaic/city-stones.webp", import.meta.url).href,
  sketch: new URL("../../assets/mosaic/sketch-stones.webp", import.meta.url).href,
};
const order = new URL("../../assets/mosaic/order.webp", import.meta.url).href;
/** The living fox. It comes only when the mosaic is nearly whole. */
export const foxFiles = {
  shape: new URL("../../assets/mosaic/fox.bin", import.meta.url).href,
  coat: new URL("../../assets/mosaic/coat.webp", import.meta.url).href,
  stone: new URL("../../assets/mosaic/coat-stone.webp", import.meta.url).href,
  eye: new URL("../../assets/mosaic/eye.webp", import.meta.url).href,
};

/** How the mosaic is painted. The square around it is the one of the geometry. */
export interface MosaicLook {
  street: StreetLook;
  inked: boolean;
  place: TownPlace;
  stones: string;
  order: string;
  haze: string;
  people: Paint;
  pad: { line: string; fill: string };
  /** The lines of light around what is asked about, the height, and what is too much. */
  line: string;
  height: string;
  spill: string;
}
export function mosaicLook(id: string): MosaicLook {
  const street = lookOf(id);
  const place = placeById("geometry") as TownPlace;
  const { from, ...hour } = place.people;
  const both = { place, order, street };
  if (street.circles.inked)
    return {
      ...both,
      inked: true,
      stones: stones.sketch,
      haze: "#ffffff",
      people: street.people,
      pad: { line: "#111111", fill: "#ffffff" },
      line: "#111111",
      height: "#111111",
      spill: "#111111",
    };
  return {
    ...both,
    street: { ...street, circles: { inked: false, line: "#fff4e0", fill: ["#5a3f9e"] } },
    inked: false,
    stones: stones.city,
    haze: "#bcd6ea",
    people: { inked: false, ...hour, light: new Vector3(...from), shadow: 0.34 },
    pad: { line: "#fffaf0", fill: "#3b3a66" },
    line: "#a6e4ff",
    height: "#ffffff",
    spill: "#ff8a2e",
  };
}
/** What the place is made of. The fox comes later by itself. */
export function mosaicFiles(id: string): Files {
  const { stones, order, place } = mosaicLook(id);
  return [...filesOf(place.id), stones, order];
}
