import type { GameSign } from "@brainy/game-sdk";
import type { Recipe } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Recipe> = {
  id: "potions",
  title: "חדר השיקויים",
  summary: "כימיה: שיקויים שמאירים, נעשים גביש ומחליפים צבע, והמדע שמאחורי הקסם",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
