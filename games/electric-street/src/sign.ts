import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Round> = {
  id: "electric-street",
  title: "רחוב החשמל",
  summary: "חשמל: סוגרים מעגל, והאור חוזר לרחוב",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
