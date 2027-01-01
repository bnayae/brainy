import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type SizesTask, sizesTask } from "../../logic";
import sizes from "../../packs/geo-sizes.json";

export const geoSizes = defineStreet<SizesTask>({
  id: "geo-sizes",
  place: "countries",
  title: "המפה משקרת",
  summary: "למה גרינלנד נראית ענקית",
  subjects: ["גיאוגרפיה", "חשבון"],
  skills: [
    { id: "sizes-larger", name: "הגודל על הגלובוס והגודל במפה", needs: [] },
    { id: "sizes-where", name: "איפה המפה מותחת יותר", needs: ["sizes-larger"] },
    { id: "sizes-times", name: "פי 2 לרוחב ולגובה הם פי 4 בשטח", needs: ["sizes-where"] },
    { id: "sizes-real", name: "מהגודל במפה אל הגודל האמיתי", needs: ["sizes-times"] },
    { id: "sizes-way", name: "הדרך הקצרה על הגלובוס", needs: ["sizes-larger"] },
  ],
  ages: { from: 9 },
  item: sizesTask,
  packs: [sizes] as ContentPack<unknown>[] as ContentPack<SizesTask>[],
});
