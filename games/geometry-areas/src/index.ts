import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { fields as field, type Item, item } from "./logic";
import fieldPack from "./packs/fields.json";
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

/** The second place where areas are learned: what divides a field, and how much is left. */
export const fields = defineGame<field.FieldItem>({
  id: "geometry-fields",
  title: "השדות",
  summary: "גאומטריה: משולשים ודרכים בשדה, ומשקים בדיוק כמה שצריך",
  subjects: ["חשבון", "גאומטריה"],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: field.item,
  packs: [fieldPack] as ContentPack<unknown>[] as ContentPack<field.FieldItem>[],
  load: () => import("./view/fields/Game"),
});
