import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Journey, journey } from "./logic";
import journeys from "./packs/journeys.json";
import { sign } from "./sign";

export type { Journey } from "./logic";

export default defineGame<Journey>({
  ...sign,
  subjects: ["ביולוגיה", "מדעים"],
  skills: [
    { id: "blood-flows", name: "הדם זורם במעגל ונושא תאים", needs: [] },
    { id: "body-signals", name: "הגוף מסמן איפה נפצעו", needs: ["blood-flows"] },
    { id: "vessels-narrow", name: "כלי הדם נעשים צרים עד הנימים", needs: ["blood-flows"] },
    { id: "cells-leave", name: "תא דם לבן יוצא בין תאי הדופן", needs: ["body-signals", "vessels-narrow"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: journey,
  packs: [journeys] as ContentPack<unknown>[] as ContentPack<Journey>[],
});
