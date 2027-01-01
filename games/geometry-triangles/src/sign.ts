import type { GameSign } from "@brainy/game-sdk";
import type { Item } from "./logic/item";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Item> = {
  id: "geometry-triangles",
  title: "רחוב הגגות",
  summary: "גאומטריה: רצים בעיר ומוצאים את המשולש הנכון",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
