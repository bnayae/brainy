import { hoursTakes } from "@brainy/world/town/plays";
import { hoursStation } from "./countries/hours";
import { geoHours } from "./countries/hours-street";
import { together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import lands, { takes as landsTakes } from "./lands";

export default together(lands, streetOf([hoursStation(geoHours.packs.flatMap((p) => p.items))]));
export { lands as street } from "./lands-street";
/** What the plays of this street move of the things that stand in it. */
export const takes = { ...landsTakes, ...hoursTakes };
