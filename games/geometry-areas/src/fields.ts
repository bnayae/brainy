import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type FieldItem, item } from "./logic/fields";
import fields from "./packs/fields.json";

/** The second place where areas are learned: what divides a field, and how much is left. */
export default defineGame<FieldItem>({
  id: "geometry-fields",
  title: "השדות",
  summary: "גאומטריה: משולשים ודרכים בשדה, ומשקים בדיוק כמה שצריך",
  subjects: ["חשבון", "גאומטריה"],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item,
  packs: [fields] as ContentPack<unknown>[] as ContentPack<FieldItem>[],
  load: () => import("./view/fields/Game"),
});
