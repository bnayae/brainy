import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Round, round } from "./logic";
import rounds from "./packs/rounds.json";
import { sign } from "./sign";

export type { Round } from "./logic";

export default defineGame<Round>({
  ...sign,
  subjects: ["פיזיקה", "מדעים"],
  skills: [
    { id: "fall-together", name: "כבד וקל נופלים יחד", needs: [] },
    { id: "fall-faster", name: "מה שנופל מאיץ: 1, 3, 5, 7", needs: ["fall-together"] },
    { id: "pull-height", name: "כבידה חלשה פי 6, קפיצה גבוהה פי 6", needs: ["fall-faster"] },
    { id: "push-back", name: "מי שדוחף נדחף בחזרה, באותו כוח", needs: [] },
    { id: "fall-around", name: "להקיף זה ליפול ולפספס", needs: ["fall-faster"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: round,
  packs: [rounds] as ContentPack<unknown>[] as ContentPack<Round>[],
});
