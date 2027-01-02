import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type ApplesTask, applesTask } from "../logic";
import apples from "../packs/times-apples.json";

export const timesApples = defineStreet<ApplesTask>({
  id: "times-apples",
  place: "times",
  title: "דוכן התפוחים",
  summary: "קוף לקח מתחת לבד, ומגלים כמה נשארו",
  subjects: ["חשבון", "חיסור"],
  skills: [
    { id: "apples-take", name: "חיסור עד 10, ובדיקה בחיבור", needs: [] },
    { id: "apples-ten", name: "חיסור דרך ה-10", needs: ["apples-take"] },
    { id: "apples-took", name: "מוצאים את ההפרש בהשלמה", needs: ["apples-ten"] },
    { id: "apples-rows", name: "חיסור של עשרות שלמות", needs: ["apples-ten"] },
    { id: "apples-near", name: "חיסור ליד מספר עגול", needs: ["apples-rows"] },
  ],
  ages: { from: 6 },
  item: applesTask,
  packs: [apples] as ContentPack<unknown>[] as ContentPack<ApplesTask>[],
});
