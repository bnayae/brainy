import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type TimesTask, timesTask } from "./logic/times-item";
import windows from "./packs/times-house.json";

export const times = defineStreet<TimesTask>({
  id: "times-house",
  place: "times",
  title: "מדליקים את הבית",
  summary: "כל צעד על הלוח מדליק קומה או טור חלונות",
  subjects: ["חשבון", "כפל"],
  skills: [
    { id: "times-table", name: "לוח הכפל", needs: [] },
    { id: "times-from-known", name: "מגיעים לכפל ממה שמכירים", needs: ["times-table"] },
    { id: "times-homes", name: "כל הדרכים אל אותו מספר", needs: ["times-table"] },
    { id: "times-missing", name: "מוצאים את הגורם החסר", needs: ["times-from-known"] },
  ],
  ages: { from: 7 },
  item: timesTask,
  packs: [windows] as ContentPack<unknown>[] as ContentPack<TimesTask>[],
  load: () => import("./view/times"),
});
