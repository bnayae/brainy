import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Script, script } from "./logic";
import rounds from "./packs/rounds.json";
import { sign } from "./sign";

export type { Script } from "./logic";

export default defineGame<Script>({
  ...sign,
  subjects: ["מדעים", "פיזיקה"],
  skills: [
    { id: "warm-air-rises", name: "אוויר חם עולה, ואוויר אחר בא במקומו", needs: [] },
    { id: "wind-easy-way", name: "רוח הולכת בדרך הקלה", needs: ["warm-air-rises"] },
    { id: "gauge-by-halves", name: "למדוד בלי מכשיר: למצוא מה חוזר בכל צעד", needs: [] },
    { id: "lead-the-wind", name: "להוביל רוח לאן שצריך", needs: ["wind-easy-way", "gauge-by-halves"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: script,
  packs: [rounds] as ContentPack<unknown>[] as ContentPack<Script>[],
});
