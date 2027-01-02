import type { GameSign } from "@brainy/game-sdk";
import type { Plan } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Plan> = {
  id: "world-journey",
  title: "מסע מסביב לעולם",
  summary: "גיאוגרפיה: אונייה, רכבת או מכונית, ומה מביא אותנו בזמן",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
