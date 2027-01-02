import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Round, round } from "./logic";
import rounds from "./packs/rounds.json";
import { sign } from "./sign";

export type { Round } from "./logic";

export default defineGame<Round>({
  ...sign,
  subjects: ["חשמל", "מדעים"],
  skills: [{ id: "closes-a-circuit", name: "מבינים שזרם צריך דרך שלמה, הלוך וחזור", needs: [] }],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: round,
  packs: [rounds] as ContentPack<unknown>[] as ContentPack<Round>[],
});
