import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Round> = {
  id: "states-journey",
  title: "מסע בהר",
  summary: "מדעים: קרח, מים וגז, ומה שביניהם, עם פנס ששומר חום",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
