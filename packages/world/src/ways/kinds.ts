import { kind as arch } from "./arch";
import { kind as atom } from "./atom";
import { kind as boat } from "./boat";
import { kind as book } from "./book";
import { kind as cauldron } from "./cauldron";
import { kind as globe } from "./globe";
import { kind as mirror } from "./mirror";
import { kind as puddle } from "./puddle";
import { kind as tiles } from "./tiles";
import { kind as vein } from "./vein";
import type { WayKind } from "./way";
import { kind as window } from "./window";

/** Every way through that there is. Most of them stand in the square, where one starts, so they come with the town. */
export const kinds = {
  arch,
  atom,
  boat,
  book,
  cauldron,
  globe,
  mirror,
  puddle,
  tiles,
  vein,
  window,
} satisfies Record<string, WayKind>;
