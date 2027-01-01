import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type TroveTask, troveTask } from "../../logic";
import snow from "../../packs/geo-trove.json";

export const geoTrove = defineStreet<TroveTask>({
  id: "geo-trove",
  place: "countries",
  title: "מפה, מצפן ואוצר",
  summary: "קוראים מפה וחופרים בשלג",
  subjects: ["גיאוגרפיה", "חשבון"],
  skills: [
    { id: "trove-map", name: "למצוא מקום לפי מפה", needs: [] },
    { id: "trove-compass", name: "ללכת לפי צפון, דרום, מזרח ומערב", needs: ["trove-map"] },
    { id: "trove-turned", name: "לקרוא מפה שהצפון שלה לא למעלה", needs: ["trove-compass"] },
    { id: "trove-scale", name: "קנה מידה", needs: ["trove-compass"] },
    { id: "trove-seen", name: "למצוא איפה אני לפי שני כיוונים", needs: ["trove-compass"] },
  ],
  ages: { from: 7 },
  item: troveTask,
  packs: [snow] as ContentPack<unknown>[] as ContentPack<TroveTask>[],
});
