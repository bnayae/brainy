import type { Takes } from "@brainy/world/town";
import type { MakePlay } from "@brainy/world/town/plays";
import { APPLE_CART, BERRY_STAND, FRUIT, fruitAhead } from "@brainy/world/town/plays";
import { fruitMade } from "../logic";
import { applesStation } from "./apples";
import { berriesStation } from "./berries";
import { alone, together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import { fruitStation } from "./fruit";
import house from "./times";

/** The street of the times table: the board and its house on the way, and beside it the vans with fruit. */
const stands = [FRUIT.ground, APPLE_CART.ground, BERRY_STAND.ground];
/** Whether the vans came. Without them the street has its house, and the painted stand stays where it was. */
let here = true;
export const ahead = async () => {
  here = await fruitAhead();
};
const both = together(
  house,
  // Their exercises are made while one plays. What was written ahead is only for whoever checks them, and isn't brought here.
  streetOf([
    fruitStation([], fruitMade.makeFruit),
    applesStation([], fruitMade.makeApples),
    berriesStation([], fruitMade.makeBerries),
  ]),
  // Whoever goes to a van reads its name, also from where its light first reaches them.
  (at) => stands.some(([x, z]) => Math.hypot(at.x - x, at.z - z) < 12),
);
const only = alone(house);
const play: MakePlay = (o) => (here ? both : only)(o);
export default play;
export { times as street } from "./times-street";
/** The van with the oranges stands where a painted stand was. */
export const takes: Takes = {
  "fruit-stand-1": (at) =>
    here && Math.hypot((at[0] as number) - FRUIT.ground[0], (at[2] as number) - FRUIT.ground[1]) < 1,
};
