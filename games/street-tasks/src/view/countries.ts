import { hoursTakes, troveTakes } from "@brainy/world/town/plays";
import { made } from "../logic";
import { heightsStation } from "./countries/heights";
import { hoursStation } from "./countries/hours";
import { platesStation } from "./countries/plates";
import { sizesStation } from "./countries/sizes";
import { together } from "./countries/together";
import { troveStation } from "./countries/trove";
import { street as streetOf } from "./fractions/street";
import lands, { takes as landsTakes } from "./lands";

export default together(
  lands,
  streetOf(
    [
      hoursStation(made.hours(Math.random)),
      sizesStation(made.sizes(Math.random)),
      troveStation(made.troves(Math.random)),
      heightsStation(made.heights(Math.random)),
      platesStation(made.plates(Math.random)),
    ],
    true,
  ),
);
export { lands as street } from "./lands-street";
/** What the plays of this street move of the things that stand in it. */
export const takes = { ...landsTakes, ...hoursTakes, ...troveTakes };
