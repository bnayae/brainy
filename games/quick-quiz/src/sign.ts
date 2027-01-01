import type { GameSign } from "@brainy/game-sdk";
import type { Question } from "./logic/question";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Question> = {
  id: "quick-quiz",
  title: "חידון זריז",
  summary: "עונים על שאלות, לבד או עם חברים",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
