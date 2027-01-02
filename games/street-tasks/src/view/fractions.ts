import { barrelTakes, boatTakes } from "@brainy/world/town/plays";
import { made } from "../logic";
import { barrelsStation } from "./fractions/barrels";
import { boardsStation } from "./fractions/boards";
import { boatsStation } from "./fractions/boats";
import { bridgeStation } from "./fractions/bridge";
import { butterflyStation } from "./fractions/butterfly";
import { fountainStation } from "./fractions/fountain";
import { lanternsStation } from "./fractions/lanterns";
import { lightsStation } from "./fractions/lights";
import { mosaicStation } from "./fractions/mosaic";
import { piesStation } from "./fractions/pies";
import { street as streetOf } from "./fractions/street";
import { towersStation } from "./fractions/towers";
import { wallStation } from "./fractions/wall";
import { fractions } from "./fractions-street";

// They are made when one comes here, so that no visit is like the last one.
const tasks = made.fractions(Math.random);

export default streetOf([
  fountainStation(tasks),
  wallStation(tasks),
  boatsStation(tasks),
  barrelsStation(tasks),
  towersStation(tasks),
  butterflyStation(tasks),
  bridgeStation(tasks),
  piesStation(tasks),
  mosaicStation(tasks),
  lightsStation(tasks),
  lanternsStation(tasks),
  boardsStation(tasks),
]);
export { fractions as street };
/** What the plays of this street move of the things that stand in it. */
export const takes = { ...boatTakes, ...barrelTakes };
