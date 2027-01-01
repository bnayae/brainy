import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Plan, plan } from "./logic";
import journeys from "./packs/journeys.json";

/**
 * Only the logic is here. The app doesn't know this game: it has no line in apps/web/src/games.ts, and gets one only
 * after an owner approved how it looks (specs/2027-01-01-0937-journey.md).
 */
export default defineGame<Plan>({
  id: "world-journey",
  title: "מסע מסביב לעולם",
  summary: "יוצאים מהגלובוס, מבקרים במדינות, ומתכננים איך לחזור בכמה שפחות ימים",
  subjects: ["גיאוגרפיה", "חשבון"],
  skills: [
    { id: "find-country", name: "מוצאים מדינה על הגלובוס", needs: [] },
    { id: "days-from-length", name: "מאורך ומהירות אל ימים", needs: ["times-table"] },
    { id: "plan-journey", name: "מתכננים סדר ודרך", needs: ["find-country", "days-from-length"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  item: plan,
  packs: [journeys] as ContentPack<unknown>[] as ContentPack<Plan>[],
  load: () => import("./view/Game"),
});
