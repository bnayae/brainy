import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type FruitTask, fruitTask } from "../logic";
import oranges from "../packs/times-fruit.json";

export const timesFruit = defineStreet<FruitTask>({
  id: "times-fruit",
  place: "times",
  title: "דוכן הפירות",
  summary: "כפל הוא ארגז של שורות שוות",
  subjects: ["חשבון", "כפל"],
  skills: [
    { id: "fruit-rows", name: "כפל כשורות שוות, והיפוך הסדר", needs: [] },
    { id: "fruit-large", name: "גורמים של מספרים גדולים", needs: ["fruit-rows"] },
    { id: "fruit-half", name: "חצי מהשורות ופי שניים בכל שורה", needs: ["fruit-large"] },
    { id: "fruit-split", name: "כפל במספר דו-ספרתי בפירוק לעשר ועוד", needs: ["fruit-half"] },
    { id: "fruit-near", name: "כפל ליד מספר עגול", needs: ["fruit-split"] },
  ],
  ages: { from: 7 },
  item: fruitTask,
  packs: [oranges] as ContentPack<unknown>[] as ContentPack<FruitTask>[],
});
