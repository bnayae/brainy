import { APPLE_CART, BERRY_STAND, FRUIT } from "@brainy/world/town/plays";
import { applesStation } from "./apples";
import { timesApples } from "./apples-street";
import { berriesStation } from "./berries";
import { timesBerries } from "./berries-street";
import { together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import { fruitStation } from "./fruit";
import { timesFruit } from "./fruit-street";
import house from "./times";

/** The street of the times table: the board and its house on the way, and beside it the stands with fruit. */
const stands = [FRUIT.ground, APPLE_CART.ground, BERRY_STAND.ground];
export default together(
  house,
  streetOf([
    fruitStation(timesFruit.packs.flatMap((p) => p.items)),
    applesStation(timesApples.packs.flatMap((p) => p.items)),
    berriesStation(timesBerries.packs.flatMap((p) => p.items)),
  ]),
  // Whoever is nearer to a stand than to the board reads its name.
  (at) => stands.some(([x, z]) => Math.hypot(at.x - x, at.z - z) < 9.5),
);
export { times as street } from "./times-street";
