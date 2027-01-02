import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Round> = {
  id: "physics-street",
  title: "רחוב הפיזיקה",
  summary: "פיזיקה: מתפוח שנופל מהעץ ועד לירח, שנופל כל הזמן ולא מגיע",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
