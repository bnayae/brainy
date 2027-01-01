import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Item, item } from "./logic/item";
import pack from "./packs/yards.json";
import { stage as sign } from "./sign";

export default defineGame<Item>({
  ...sign,
  subjects: ["חשבון", "גאומטריה"],
  skills: [
    { id: "area-count", name: "סופרים ריבועים בתוך צורה", needs: [] },
    { id: "area-rows", name: "שורות שלמות", needs: ["area-count"] },
    { id: "area-rectangle", name: "שטח של מלבן", needs: ["area-rows", "times-table"], usual: 4 },
    { id: "area-big", name: "מחלקים מלבן גדול", needs: ["area-rectangle"] },
    { id: "area-corner", name: "שטח של צורה משני מלבנים", needs: ["area-rectangle"] },
    // The triangles belong here too. They are declared once, by the fields below.
    { id: "area-parallelogram", name: "שטח של מקבילית", needs: ["area-rectangle"] },
    { id: "area-trapezoid", name: "שטח של טרפז", needs: ["area-parallelogram"] },
  ],
  ages: { from: 8 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item,
  packs: [pack] as ContentPack<unknown>[] as ContentPack<Item>[],
});
