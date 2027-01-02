import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type PlatesTask, platesTask } from "../../logic";
import ground from "../../packs/geo-plates.json";

export const geoPlates = defineStreet<PlatesTask>({
  id: "geo-plates",
  place: "countries",
  title: "הלוחות שזזים",
  summary: "מזיזים את הקרקע ורואים מה נוצר",
  subjects: ["גיאוגרפיה", "מדעים", "חשבון"],
  skills: [
    { id: "plates-make", name: "איך נוצרים הרים, בקעים ושברים", needs: [] },
    { id: "plates-comes", name: "מה יקרה כשלוחות זזים", needs: ["plates-make"] },
    { id: "plates-sinks", name: "למה יש הרי געש ליד הים", needs: ["plates-comes"] },
    { id: "plates-years", name: "כמה זז לוח בהרבה שנים", needs: ["plates-make"] },
    { id: "plates-quakes", name: "איפה האדמה רועדת", needs: ["plates-sinks"] },
  ],
  ages: { from: 8 },
  item: platesTask,
  packs: [ground] as ContentPack<unknown>[] as ContentPack<PlatesTask>[],
});
