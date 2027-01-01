import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type LabTask, labTask } from "../logic";
import letters from "../packs/garden-lab.json";

export const laboratory = defineStreet<LabTask>({
  id: "garden-lab",
  place: "biology",
  title: "מעבדת ה-DNA",
  summary: "מחליפים אות, ורואים מה משתנה",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "dna-says", name: "אות ב-DNA משנה כמה חומר הגוף עושה", needs: ["dna-pairs"] },
    { id: "dna-many", name: "הרבה אותיות, וכל אחת מזיזה קצת", needs: ["dna-says"] },
  ],
  ages: { from: 9 },
  item: labTask,
  packs: [letters] as ContentPack<unknown>[] as ContentPack<LabTask>[],
});
