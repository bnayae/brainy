import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type DoorsTask, doorsTask } from "../logic";
import shapes from "../packs/geometry-doors.json";

export const geometryDoors = defineStreet<DoorsTask>({
  id: "geometry-doors",
  place: "geometry",
  title: "מכירים צורות",
  summary: "מה זה משולש, משושה ומתומן, ואיך מגלים: עוברים בשער הנכון",
  subjects: ["גאומטריה"],
  skills: [
    { id: "doors-name", name: "לזהות מצולע לפי מספר הצלעות", needs: [] },
    { id: "doors-sides", name: "לספור צלעות ולקרוא למצולע בשם", needs: ["doors-name"] },
    { id: "doors-not", name: "להבדיל בין מצולע לצורה שאינה מצולע", needs: ["doors-sides"] },
    { id: "doors-angles", name: "סכום הזוויות במצולע לפי משולשים", needs: ["doors-sides"] },
    { id: "doors-floor", name: "אילו צורות מרצפות בלי רווח", needs: ["doors-angles"] },
  ],
  ages: { from: 7 },
  item: doorsTask,
  packs: [shapes] as ContentPack<unknown>[] as ContentPack<DoorsTask>[],
});
