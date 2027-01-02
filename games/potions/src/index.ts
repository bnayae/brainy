import { type ContentPack, defineGame, z } from "@brainy/game-sdk";
import { ASKS, POTIONS, type Recipe } from "./logic";
import potions from "./packs/potions.json";
import { sign } from "./sign";

export type { Recipe } from "./logic";

const all = POTIONS.flatMap((p) => [...ASKS[p]]);
const recipe = z
  .object({ id: z.enum(POTIONS), asks: z.array(z.enum(all)).min(1) })
  .refine(
    (r) => r.asks.every((a) => (ASKS[r.id] as readonly string[]).includes(a)),
    "asks of another potion",
  );

export default defineGame<Recipe>({
  ...sign,
  subjects: ["כימיה"],
  skills: [
    { id: "chemistry-warm-is-faster", name: "חם מאיץ תגובה, וקור מאט אותה", needs: [] },
    { id: "chemistry-crystal-grows", name: "גביש גדל מהנקודה שבה התחיל", needs: [] },
    { id: "chemistry-what-is-left", name: "מה נשאר אחרי שחומצה ובסיס נפגשו", needs: [] },
    { id: "chemistry-halving", name: "כל צעד חצי: כמה זמן זה יימשך", needs: ["chemistry-warm-is-faster"] },
    { id: "chemistry-even-pace", name: "קצב קבוע: מתי זה יגיע", needs: ["chemistry-crystal-grows"] },
    { id: "chemistry-tenfold", name: "פי עשרה מים, צעד אחד בסולם", needs: ["chemistry-what-is-left"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: recipe,
  packs: [potions] as ContentPack<unknown>[] as ContentPack<Recipe>[],
});
