import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type FieldItem, item as field } from "./logic/fields/item";
import { type Item, item } from "./logic/item";
import { type FoxItem, item as part } from "./logic/mosaic/item";
import fieldPack from "./packs/fields.json";
import foxPack from "./packs/mosaic.json";
import yards from "./packs/yards.json";
import * as signs from "./sign";

export type { Item } from "./logic/item";

export default defineGame<Item>({
  ...signs.stage,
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
  packs: [yards] as ContentPack<unknown>[] as ContentPack<Item>[],
});

/** The second place where areas are learned: what divides a field, and how much is left. */
export const fields = defineGame<FieldItem>({
  ...signs.fields,
  subjects: ["חשבון", "גאומטריה"],
  skills: [
    { id: "area-half", name: "משולש ישר זווית הוא חצי מלבן", needs: ["area-rectangle"] },
    { id: "area-road", name: "שטח בלי דרך שחוצה אותו", needs: ["area-rectangle"] },
    { id: "area-triangle", name: "שטח של כל משולש", needs: ["area-half"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: field,
  packs: [fieldPack] as ContentPack<unknown>[] as ContentPack<FieldItem>[],
});

/** The third one: a mosaic of a fox, where every part is a shape with sides that lean. */
export const mosaic = defineGame<FoxItem>({
  ...signs.mosaic,
  subjects: ["חשבון", "גאומטריה"],
  skills: [
    {
      id: "area-compose",
      name: "צורה שבנויה מכמה צורות",
      needs: ["area-triangle", "area-parallelogram", "area-trapezoid"],
    },
  ],
  ages: { from: 10 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: part,
  packs: [foxPack] as ContentPack<unknown>[] as ContentPack<FoxItem>[],
});
