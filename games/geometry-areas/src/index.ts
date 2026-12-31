import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Item, item } from "./logic";
import yards from "./packs/yards.json";

export type { Item } from "./logic";

export default defineGame<Item>({
  id: "geometry-areas",
  title: "רחבות האור",
  summary: "גאומטריה: מחשבים שטח, טוענים אור ומאירים רחבה",
  subjects: ["חשבון", "גאומטריה"],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item,
  packs: [yards] as ContentPack<unknown>[] as ContentPack<Item>[],
  load: () => import("./view/stage/Game"),
});
