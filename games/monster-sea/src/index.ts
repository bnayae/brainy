import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Round, round } from "./logic";
import strait from "./packs/strait.json";
import { sign } from "./sign";

export type { Round } from "./logic";

export default defineGame<Round>({
  ...sign,
  subjects: ["מיתולוגיה", "מדעים"],
  skills: [
    { id: "repeating-pattern", name: "מוצאים סדר שחוזר על עצמו, ויודעים מה הבא", needs: [] },
    { id: "lead-time", name: "מכוונים למה שיהיה, ולא למה שיש עכשיו", needs: ["repeating-pattern"] },
    { id: "cycle-on-a-clock", name: "מחזור כעיגול, וזמן כקשת", needs: ["repeating-pattern"] },
    { id: "fits-in-the-gap", name: "בודקים אם דרך נכנסת בזמן פנוי", needs: ["cycle-on-a-clock"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: round,
  packs: [strait] as ContentPack<unknown>[] as ContentPack<Round>[],
});
