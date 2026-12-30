import { city } from "./city";
import type { StreetLook } from "./look";
import { sketch } from "./sketch";

/** How the street looks in each skin of the world (packages/world/src/index.ts), by its id. */
export const looks: Record<string, StreetLook> = { city, sketch };
/** A skin that has no street of its own yet gets the city. */
export const lookOf = (id: string): StreetLook => looks[id] ?? city;
