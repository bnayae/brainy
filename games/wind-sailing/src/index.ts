import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Round, round } from "./logic";
import winds from "./packs/first-winds.json";
import { sign } from "./sign";

export type { Round } from "./logic";

export default defineGame<Round>({
  ...sign,
  subjects: ["מדעים", "מיתולוגיה"],
  skills: [
    { id: "wind-pushes", name: "מבינים מאיפה הרוח באה, ומתי מפרש תופס אותה", needs: [] },
    { id: "trims-a-sail", name: "מוצאים את הזווית שבה המפרש מלא", needs: ["wind-pushes"] },
    { id: "balance-of-forces", name: "רואים מה נשאר משני כוחות שמושכים לצדדים", needs: ["trims-a-sail"] },
    { id: "angle-to-the-wind", name: "יודעים לאן אפשר לשוט ולאן לא, לפי זווית", needs: ["trims-a-sail"] },
    { id: "plans-a-zigzag", name: "מתכננים דרך משני קווים במקום אחד ישר", needs: ["angle-to-the-wind"] },
  ],
  ages: { from: 10 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: round,
  packs: [winds] as ContentPack<unknown>[] as ContentPack<Round>[],
});
