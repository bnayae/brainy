import type { Takes } from "@brainy/world/town";
import { APPLE_CART, BERRY_STAND, FRUIT, fruitAhead } from "@brainy/world/town/plays";
import { fruitMade } from "../logic";
import { applesStation } from "./apples";
import { timesApples } from "./apples-street";
import { berriesStation } from "./berries";
import { timesBerries } from "./berries-street";
import { together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import { fruitStation } from "./fruit";
import { timesFruit } from "./fruit-street";
import house from "./times";

/** The street of the times table: the board and its house on the way, and beside it the vans with fruit. */
const stands = [FRUIT.ground, APPLE_CART.ground, BERRY_STAND.ground];
export default together(
  house,
  streetOf([
    fruitStation(
      timesFruit.packs.flatMap((p) => p.items),
      fruitMade.makeFruit,
    ),
    applesStation(
      timesApples.packs.flatMap((p) => p.items),
      fruitMade.makeApples,
    ),
    berriesStation(
      timesBerries.packs.flatMap((p) => p.items),
      fruitMade.makeBerries,
    ),
  ]),
  // Whoever goes to a van reads its name, also from where its light first reaches them.
  (at) => stands.some(([x, z]) => Math.hypot(at.x - x, at.z - z) < 12),
);
export { times as street } from "./times-street";
/** The van with the oranges stands where a painted stand was. */
export const takes: Takes = {
  "fruit-stand-1": (at) =>
    Math.hypot((at[0] as number) - FRUIT.ground[0], (at[2] as number) - FRUIT.ground[1]) < 1,
};
export const ahead = fruitAhead;
