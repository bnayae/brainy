import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Plan, plan } from "./logic";
import leg from "./packs/first-leg.json";
import { sign } from "./sign";

export type { Plan } from "./logic";

export default defineGame<Plan>({
  ...sign,
  subjects: ["גיאוגרפיה", "חשבון"],
  skills: [
    { id: "find-country", name: "מוצאים מדינה על הגלובוס", needs: [] },
    { id: "days-from-length", name: "מאורך ומהירות אל ימים", needs: ["times-table"] },
    { id: "plan-journey", name: "מתכננים סדר ודרך", needs: ["find-country", "days-from-length"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: plan,
  // The whole journeys (packs/journeys.json) come in when they can be played. With one pack the game opens at once.
  packs: [leg] as ContentPack<unknown>[] as ContentPack<Plan>[],
});
