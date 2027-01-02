import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Pair, pair } from "./logic";
import pairs from "./packs/pairs.json";
import { sign } from "./sign";

export type { Pair } from "./logic";

export default defineGame<Pair>({
  ...sign,
  subjects: ["אנגלית"],
  skills: [
    {
      id: "english-hear-vowels",
      name: "מבדילים בשמיעה בין ship ל-sheep, ובין cap ל-cup",
      needs: ["english-words-apart"],
    },
    {
      id: "english-hear-consonants",
      name: "מבדילים בשמיעה בין three ל-tree, ובין vet ל-wet",
      needs: ["english-words-apart"],
    },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: pair,
  packs: [pairs] as ContentPack<unknown>[] as ContentPack<Pair>[],
});
