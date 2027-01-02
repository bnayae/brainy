import { FERRY_QUAY, ferryTakes, harbourTakes } from "@brainy/world/town/plays";
import { together } from "./countries/together";
import { ferryStation } from "./ferry";
import { harbourFerry } from "./ferry-street";
import { street as streetOf } from "./fractions/street";
import carts from "./harbour";

/** The harbour: the carts before the canal in the middle, and the boats before the one in the west. */
const [x] = FERRY_QUAY.ground;
export default together(
  carts,
  streetOf([ferryStation(harbourFerry.packs.flatMap((p) => p.items))]),
  (at) => at.x < x / 2,
);
/** What moves in either of the plays isn't part of the street. */
export const takes = Object.fromEntries(
  Object.entries({ ...harbourTakes, ...ferryTakes }).map(([name]) => [
    name,
    (at: readonly number[]) => !!harbourTakes[name]?.(at) || !!ferryTakes[name]?.(at),
  ]),
);
export { harbour as street } from "./harbour-street";
