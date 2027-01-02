import { bringCuts } from "./cutouts";
import { bringStall } from "./stall";
import { vans } from "./van";

/** The three vans and what lives in them, before somebody builds them: a street that is ready has them from its first picture. */
export const fruitAhead = () =>
  Promise.all([bringCuts(), ...(["apples", "berries", "fruit"] as const).map(bringStall), vans.bring()]);
