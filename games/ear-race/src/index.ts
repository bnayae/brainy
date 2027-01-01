import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Pair, pair } from "./logic";
import pairs from "./packs/pairs.json";
import { sign } from "./sign";

export type { Pair } from "./logic";

export default defineGame<Pair>({
  ...sign,
  subjects: ["אנגלית"],
  skills: [
    { id: "hear-long-short", name: "לשמוע את ההבדל בין ship ל-sheep", needs: [] },
    { id: "hear-open-mid", name: "לשמוע את ההבדל בין cap ל-cup", needs: ["hear-long-short"] },
    { id: "hear-open-round", name: "לשמוע את ההבדל בין ball ל-bowl", needs: ["hear-long-short"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: pair,
  packs: [pairs] as ContentPack<unknown>[] as ContentPack<Pair>[],
});
