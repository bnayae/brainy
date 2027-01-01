import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type HelixTask, helixTask } from "../logic";
import ladders from "../packs/garden-helix.json";

export const garden = defineStreet<HelixTask>({
  id: "garden-helix",
  place: "biology",
  title: "משלימים את הסליל",
  summary: "כל שלב בסולם הוא זוג שמתאים",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "dna-pairs", name: "הזוגות שבונים את הסליל", needs: [] },
    { id: "dna-sides", name: "מצד אחד יודעים את השני", needs: ["dna-pairs"] },
    { id: "dna-change", name: "מוצאים זוג שהתחלף", needs: ["dna-sides"] },
  ],
  ages: { from: 9 },
  item: helixTask,
  packs: [ladders] as ContentPack<unknown>[] as ContentPack<HelixTask>[],
});
