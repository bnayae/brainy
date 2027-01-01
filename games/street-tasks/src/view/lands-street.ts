import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type LandsTask, landsTask } from "../logic";
import places from "../packs/lands-grow.json";

export const lands = defineStreet<LandsTask>({
  id: "lands-grow",
  place: "countries",
  title: "איפה זה גדל?",
  summary: "מקו המשווה עד הקוטב, ולמה בצפון קר",
  subjects: ["גיאוגרפיה", "מדעים"],
  skills: [
    { id: "climate-plants", name: "צמחים חיים לפי מזג האוויר", needs: [] },
    { id: "climate-latitude", name: "מזג האוויר לפי קו הרוחב", needs: ["climate-plants"] },
    { id: "climate-sun", name: "למה ליד הקוטב קר", needs: ["climate-latitude"] },
    { id: "climate-height", name: "ככל שעולים קר יותר", needs: ["climate-latitude"] },
  ],
  ages: { from: 8 },
  item: landsTask,
  packs: [places] as ContentPack<unknown>[] as ContentPack<LandsTask>[],
});
