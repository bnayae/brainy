import type { Files } from "../ahead";
import type { Paint } from "../characters";
import { cowFiles } from "../cow/look";
import { lookOf } from "../street/looks";
import type { StreetLook } from "../street/looks/look";

// Each address is written whole, or the build doesn't find the file.
const maps = {
  city: {
    meadow: new URL("../../assets/fields/city-meadow.webp", import.meta.url).href,
    near: new URL("../../assets/fields/city-near.webp", import.meta.url).href,
    paving: new URL("../../assets/fields/city-paving.webp", import.meta.url).href,
    beds: new URL("../../assets/fields/city-beds.webp", import.meta.url).href,
    plants: new URL("../../assets/fields/city-plants.webp", import.meta.url).href,
  },
  sketch: {
    meadow: new URL("../../assets/fields/sketch-meadow.webp", import.meta.url).href,
    near: new URL("../../assets/fields/sketch-near.webp", import.meta.url).href,
    paving: new URL("../../assets/fields/sketch-paving.webp", import.meta.url).href,
    beds: new URL("../../assets/fields/sketch-beds.webp", import.meta.url).href,
    plants: new URL("../../assets/fields/sketch-plants.webp", import.meta.url).href,
  },
};

/** How the fields are painted. */
export interface FieldLook {
  street: StreetLook;
  inked: boolean;
  maps: (typeof maps)["city"];
  haze: string;
  people: Paint;
  pad: { line: string; fill: string };
  /** What is built here and isn't in the drawing: the line around it, wood, stone, the pump, its wheel and the tractor. */
  ink: string;
  wood: string;
  road: string;
  stone: string;
  pump: string;
  wheel: string;
  tractor: { body: string; dark: string; glass: string; light: string };
  water: string;
  mud: string;
}
export function fieldLook(id: string): FieldLook {
  const street = lookOf(id);
  if (street.circles.inked)
    return {
      street,
      inked: true,
      maps: maps.sketch,
      haze: "#ffffff",
      people: street.people,
      pad: { line: "#111111", fill: "#ffffff" },
      ink: "#111111",
      wood: "#ffffff",
      road: "#ffffff",
      stone: "#ffffff",
      pump: "#ffffff",
      wheel: "#ffffff",
      tractor: { body: "#ffffff", dark: "#333333", glass: "#ffffff", light: "#ffffff" },
      water: "#ffffff",
      mud: "#111111",
    };
  return {
    street: {
      ...street,
      circles: { inked: false, line: "#f4f2ea", fill: ["#e8644e", "#6a63b4", "#74b0c8"] },
    },
    inked: false,
    maps: maps.city,
    haze: "#a9cfe8",
    // A clear morning.
    people: { ...street.people, sun: "#fff6e2", shade: "#a9b0c4", edge: "#fff4cf", shadow: 0.34 },
    pad: { line: "#fffaf0", fill: "#3b3a66" },
    ink: "#2c1c10",
    wood: "#b98d5c",
    road: "#cfae7c",
    stone: "#b9bab4",
    pump: "#2f86a4",
    wheel: "#e0452f",
    tractor: { body: "#e8482f", dark: "#2b3140", glass: "#a9d6ea", light: "#f6efdc" },
    water: "#5fb4e6",
    mud: "#4a6f86",
  };
}

/** What the fields are made of. */
export const fieldFiles = (id: string): Files => [
  ...Object.values(fieldLook(id).maps),
  ...Object.values(cowFiles),
];
