import { hoursTakes, troveTakes } from "@brainy/world/town/plays";
import { heightsStation } from "./countries/heights";
import { geoHeights } from "./countries/heights-street";
import { hoursStation } from "./countries/hours";
import { geoHours } from "./countries/hours-street";
import { platesStation } from "./countries/plates";
import { geoPlates } from "./countries/plates-street";
import { sizesStation } from "./countries/sizes";
import { geoSizes } from "./countries/sizes-street";
import { together } from "./countries/together";
import { troveStation } from "./countries/trove";
import { geoTrove } from "./countries/trove-street";
import { street as streetOf } from "./fractions/street";
import lands, { takes as landsTakes } from "./lands";

export default together(
  lands,
  streetOf(
    [
      hoursStation(geoHours.packs.flatMap((p) => p.items)),
      sizesStation(geoSizes.packs.flatMap((p) => p.items)),
      troveStation(geoTrove.packs.flatMap((p) => p.items)),
      heightsStation(geoHeights.packs.flatMap((p) => p.items)),
      platesStation(geoPlates.packs.flatMap((p) => p.items)),
    ],
    true,
  ),
);
export { lands as street } from "./lands-street";
/** What the plays of this street move of the things that stand in it. */
export const takes = { ...landsTakes, ...hoursTakes, ...troveTakes };
