import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type ShareTask, shareTask } from "../logic";
import crates from "../packs/harbour-share.json";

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
});
