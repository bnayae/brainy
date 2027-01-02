import type { GameSign } from "@brainy/game-sdk";
import type { Round } from "./logic";

/** What the app would open with. The game isn't registered in the app: its look waits for the owners. */
export const sign: GameSign<Round> = {
  id: "states-journey",
  title: "מסע בהר",
  summary: "מדעים: קרח, מים וגז, ומה שביניהם, עם פנס ששומר חום",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
