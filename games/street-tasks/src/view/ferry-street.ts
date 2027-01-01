import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type FerryTask, ferryTask } from "../logic";
import barrels from "../packs/harbour-ferry.json";

export const harbourFerry = defineStreet<FerryTask>({
  id: "harbour-ferry",
  place: "harbour",
  title: "כמה סירות צריך?",
  summary: "מה עושים עם מה שנשאר",
  subjects: ["חשבון", "חילוק"],
  skills: [
    { id: "ferry-boats", name: "חילוק עם שארית, כשגם השארית צריכה מקום", needs: [] },
    { id: "ferry-full", name: "חילוק עם שארית, כשסופרים רק שלמים", needs: ["ferry-boats"] },
    { id: "ferry-rope", name: "להבין מהשאלה מה עושים עם השארית", needs: ["ferry-full"] },
    { id: "ferry-last", name: "השארית עצמה היא התשובה", needs: ["ferry-rope"] },
    { id: "ferry-back", name: "חוזרים מהמנה ומהשארית אל המספר", needs: ["ferry-last"] },
  ],
  ages: { from: 8 },
  item: ferryTask,
  packs: [barrels] as ContentPack<unknown>[] as ContentPack<FerryTask>[],
});
