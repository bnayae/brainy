import type { Takes } from "@brainy/world/town";
import type { MakePlay } from "@brainy/world/town/plays";
import { APPLE_CART, BERRY_STAND, FRUIT } from "@brainy/world/town/plays";
import { fruitMade } from "../logic";
import { applesStation } from "./apples";
import { berriesStation } from "./berries";
import { together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import { fruitStation } from "./fruit";

export { fruitAhead as ahead } from "@brainy/world/town/plays";

const stands = [FRUIT.ground, APPLE_CART.ground, BERRY_STAND.ground];
/** The three vans with fruit, beside what is on the way. */
export const besides = (way: MakePlay): MakePlay =>
  together(
    way,
    // Their exercises are made while one plays. What was written ahead is only for whoever checks them, and isn't brought here.
    streetOf([
      fruitStation([], fruitMade.makeFruit),
      applesStation([], fruitMade.makeApples),
      berriesStation([], fruitMade.makeBerries),
    ]),
    // Whoever goes to a van reads its name, also from where its light first reaches them.
    (at) => stands.some(([x, z]) => Math.hypot(at.x - x, at.z - z) < 12),
  );
/** The van with the oranges stands where a painted stand was. */
export const takes: Takes = {
  "fruit-stand-1": (at) =>
    Math.hypot((at[0] as number) - FRUIT.ground[0], (at[2] as number) - FRUIT.ground[1]) < 1,
};
