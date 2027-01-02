import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Round> = {
  id: "wind-sailing",
  title: "לשוט עם הרוח",
  summary: "מדעים: יד על כל מפרש, עם הרוח, מהצד ובזיגזג נגדה",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
