import type { GameSign } from "@brainy/game-sdk";
import type { Route } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Route> = {
  id: "neighbours",
  title: "קופצים לשכנים",
  summary: "גיאוגרפיה: מדינה ליד מדינה, והים שביניהן",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
