import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type FieldItem, item } from "./logic/fields/item";
import pack from "./packs/fields.json";
import { fields as sign } from "./sign";

/** The second place where areas are learned: what divides a field, and how much is left. */
export default defineGame<FieldItem>({
  ...sign,
  subjects: ["חשבון", "גאומטריה"],
  skills: [
    { id: "area-half", name: "משולש ישר זווית הוא חצי מלבן", needs: ["area-rectangle"] },
    { id: "area-road", name: "שטח בלי דרך שחוצה אותו", needs: ["area-rectangle"] },
    { id: "area-triangle", name: "שטח של כל משולש", needs: ["area-half"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item,
  packs: [pack] as ContentPack<unknown>[] as ContentPack<FieldItem>[],
});
