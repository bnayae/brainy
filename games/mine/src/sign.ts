import type { GameSign } from "@brainy/game-sdk";
import type { Script } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Script> = {
  id: "mine",
  title: "המכרה",
  summary: "חדר בריחה שיורד אל לב הארץ: מביאים אוויר לחוצבים, ומקשיבים לכנרית",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
