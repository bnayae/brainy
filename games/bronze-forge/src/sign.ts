import type { GameSign } from "@brainy/game-sdk";
import type { Script } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Script> = {
  id: "bronze-forge",
  title: "הנפחייה של הפייסטוס",
  summary: "מיתולוגיה וכימיה: יוצקים ברונזה ביחס הנכון, ומשלימים ענק",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
