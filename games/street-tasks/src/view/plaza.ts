import { JETS_ROW } from "@brainy/world/town/plays";
import { together } from "./countries/together";
import { street as streetOf } from "./fractions/street";
import { jetsStation } from "./jets";
import { squareJets } from "./jets-street";
import riddle from "./riddle";

/** The square: the riddle on the board of the coffee house, and the fountain in the middle that draws a line. */
const [x, z] = JETS_ROW.ground;
export default together(
  riddle,
  streetOf([jetsStation(squareJets.packs.flatMap((p) => p.items))]),
  (at) => Math.abs(at.x - x) < 4.2 && at.z - z < 14,
);
export { riddle as street } from "./riddle-street";
