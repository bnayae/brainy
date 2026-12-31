import { type ContentPack, defineGame } from "@brainy/game-sdk";
// Not through the door of the logic: the app starts with this, and the rules come with the game.
import { type Item, item } from "./logic/item";
import triangles from "./packs/triangles.json";
import { fits } from "./view/sizes";

export type { Item } from "./logic/item";

export default defineGame<Item>({
  id: "geometry-triangles",
  title: "רחוב הגגות",
  summary: "גאומטריה: רצים בעיר ומוצאים את המשולש הנכון",
  subjects: ["חשבון", "גאומטריה"],
  skills: [
    { id: "right-angle", name: "זווית ישרה", needs: [] },
    { id: "triangle-kinds", name: "סוגי משולשים לפי הזוויות", needs: ["right-angle"], usual: 3 },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  // The rules of a task come from the logic, and the size of the houses from the street.
  item: item.refine(
    fits,
    "a roof doesn't fit its house in the street, or a mark is bigger than its triangle",
  ),
  packs: [triangles] as ContentPack<unknown>[] as ContentPack<Item>[],
  load: () => import("./view/Game"),
});
