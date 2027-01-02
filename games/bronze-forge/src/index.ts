import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Script, script } from "./logic";
import bell from "./packs/bell.json";
import bronze from "./packs/bronze.json";
import flower from "./packs/flower.json";
import mirror from "./packs/mirror.json";
import shield from "./packs/shield.json";
import { sign } from "./sign";

export type { Script } from "./logic";

export default defineGame<Script>({
  ...sign,
  subjects: ["מיתולוגיה", "כימיה", "חשבון"],
  skills: [
    { id: "ratio-parts", name: "יחס בין שני חלקים", needs: ["times-table"] },
    { id: "ratio-bigger", name: "מגדילים ושומרים על היחס", needs: ["ratio-parts"] },
    { id: "ratio-whole", name: "מהכמות כולה אל החלקים", needs: ["ratio-bigger"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: script,
  packs: [
    { ...bronze, items: [...bronze.items, shield, bell, mirror, flower] },
  ] as ContentPack<unknown>[] as ContentPack<Script>[],
});
