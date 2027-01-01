import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Pair, pair } from "./logic";
import pairs from "./packs/pairs.json";
import { sign } from "./sign";

export type { Pair } from "./logic";

export default defineGame<Pair>({
  ...sign,
  subjects: ["אנגלית"],
  skills: [
    { id: "english-tongue-and-teeth", name: "הלשון בין השיניים או מאחוריהן", needs: [] },
    { id: "english-open-mouth", name: "כמה הפה נפתח בתנועה", needs: [] },
    { id: "english-humming-throat", name: "גרון שמזמזם וגרון ששותק", needs: [] },
    { id: "english-long-and-short", name: "תנועה ארוכה ותנועה קצרה", needs: ["english-open-mouth"] },
    { id: "english-words-apart", name: "שומעים את ההבדל בין שתי מילים", needs: ["english-tongue-and-teeth"] },
  ],
  ages: { from: 7 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: pair,
  packs: [pairs] as ContentPack<unknown>[] as ContentPack<Pair>[],
});
