import type { Takes } from "@brainy/world/town";
import type { MakePlay } from "@brainy/world/town/plays";
import { alone } from "./countries/together";
import house from "./times";

/**
 * The street of the times table: the board and its house on the way, and beside it the vans with fruit. The vans come
 * with their own code, and only once they are here. Without them the street has its house, and the painted stand stays.
 */
let vans: typeof import("./vans") | null = null;
export const ahead = async () => {
  const them = await import("./vans").catch(() => null);
  vans = (await them?.ahead()) ? them : null;
};
const play: MakePlay = (o) => (vans ? vans.besides : alone)(house)(o);
export default play;
export { times as street } from "./times-street";
export const takes: Takes = {
  "fruit-stand-1": (at) => vans?.takes["fruit-stand-1"]?.(at) ?? false,
};
