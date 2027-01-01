import type { GameSign } from "@brainy/game-sdk";
import type { Journey } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Journey> = {
  id: "vessel-journey",
  title: "המסע בכלי הדם",
  summary: "ביולוגיה: שוחים עם הדם אל המקום שבו החיידקים נכנסו",
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
