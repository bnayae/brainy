import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Round> = {
  id: "monster-sea",
  title: "ים המפלצות",
  summary: "מיתולוגיה ומדעים: מוצאים את הסדר והמחזור, ועוברים בין סקילה לכריבדיס",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
