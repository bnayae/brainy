import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Round> = {
  id: "rain-cycle",
  title: "מעגל הגשם",
  summary: "גאוגרפיה: מביאים גשם לשדה יבש, ומגלים לאן המים ממשיכים",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
