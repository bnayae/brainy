import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Item, item } from "./item";
import triangles from "./packs/triangles.json";

export type { Item } from "./item";

export default defineGame<Item>({
  id: "geometry-triangles",
  title: "רחוב הגגות",
  summary: "גאומטריה: רצים בעיר ומוצאים את המשולש הנכון",
  subjects: ["חשבון", "גאומטריה"],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item,
  packs: [triangles] as ContentPack<unknown>[] as ContentPack<Item>[],
  load: () => import("./Game"),
});
