import { FRUIT } from "@brainy/world/town/plays";
import { together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import { fruitStation } from "./fruit";
import { timesFruit } from "./fruit-street";
import house from "./times";

/** The street of the times table: the board and its house on the way, and beside it the fruit stand. */
const [x, z] = FRUIT.ground;
export default together(
  house,
  streetOf([fruitStation(timesFruit.packs.flatMap((p) => p.items))]),
  // Whoever is nearer to the stand than to the board reads its name.
  (at) => Math.hypot(at.x - x, at.z - z) < 9.5,
);
export { times as street } from "./times-street";
