import type { GameSign } from "@brainy/game-sdk";
import type { Pair } from "./logic";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const sign: GameSign<Pair> = {
  id: "live-mistakes",
  title: "הטעות קמה לחיים",
  summary: "אנגלית: מה הפה עושה בכל צליל, ומה קורה כשיוצאת מילה אחרת",
  // It lives in the street where a Hebrew speaker learns English.
  languages: ["he"],
  game: () => import("./index"),
  view: () => import("./view/Game"),
};
