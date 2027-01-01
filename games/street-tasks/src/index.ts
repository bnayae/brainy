import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type ShareTask, shareTask } from "./logic/share-item";
import { type TimesTask, timesTask } from "./logic/times-item";
import crates from "./packs/harbour-share.json";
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

export const harbour = defineStreet<ShareTask>({
  id: "harbour-share",
  place: "harbour",
  title: "מעמיסים שווה בשווה",
  summary: "כל עגלה מקבלת אותו מספר ארגזים",
  subjects: ["חשבון", "חילוק"],
  skills: [
    { id: "divide-equal", name: "מחלקים שווה בשווה", needs: ["times-table"] },
    { id: "divide-rest", name: "מה עושים עם השארית", needs: ["divide-equal"] },
    { id: "divide-check", name: "בודקים חילוק בעזרת כפל", needs: ["divide-equal"] },
    { id: "divide-long", name: "קודם עשרות, ואז אחדות", needs: ["divide-rest"] },
  ],
  ages: { from: 7 },
  item: shareTask,
  packs: [crates] as ContentPack<unknown>[] as ContentPack<ShareTask>[],
  load: () => import("./view/harbour"),
});
