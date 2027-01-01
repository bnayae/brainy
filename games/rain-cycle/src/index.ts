import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Round, round } from "./logic";
import rounds from "./packs/rounds.json";

export type { Round } from "./logic";

export default defineGame<Round>({
  id: "rain-cycle",
  title: "מעגל הגשם",
  summary: "גאוגרפיה: מביאים גשם לשדה יבש, ומגלים לאן המים ממשיכים",
  subjects: ["גאוגרפיה", "מדעים"],
  skills: [
    { id: "water-vapour", name: "מים מתאדים ועולים לאוויר", needs: [] },
    { id: "clouds", name: "אדים מתקררים ונעשים ענן", needs: ["water-vapour"] },
    { id: "mountain-rain", name: "רוח, הר וגשם", needs: ["clouds"] },
    { id: "water-returns", name: "הדרכים של המים בחזרה", needs: ["mountain-rain"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: round,
  packs: [rounds] as ContentPack<unknown>[] as ContentPack<Round>[],
  load: () => import("./view/Game"),
});
