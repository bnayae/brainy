import { barrelTakes, boatTakes } from "@brainy/world/town/plays";
import { barrelsStation } from "./fractions/barrels";
import { boatsStation } from "./fractions/boats";
import { butterflyStation } from "./fractions/butterfly";
import { fountainStation } from "./fractions/fountain";
import { street as streetOf } from "./fractions/street";
import { towersStation } from "./fractions/towers";
import { wallStation } from "./fractions/wall";
import { fractions } from "./fractions-street";

const tasks = fractions.packs.flatMap((p) => p.items);

export default streetOf([
  fountainStation(tasks),
  wallStation(tasks),
  boatsStation(tasks),
  barrelsStation(tasks),
  towersStation(tasks),
  butterflyStation(tasks),
]);
export { fractions as street };
/** What the plays of this street move of the things that stand in it. */
export const takes = { ...boatTakes, ...barrelTakes };
