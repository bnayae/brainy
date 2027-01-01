import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type GlowTask, glowTask } from "../logic";
import light from "../packs/garden-jelly.json";

/** It is done in the laboratory of the living garden, as the last thing that one can choose there. */
export const jelly = defineStreet<GlowTask>({
  id: "garden-jelly",
  place: "biology",
  title: "המדוזה שמאירה",
  summary: "בונים 9 אותיות, והמדוזה נדלקת",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "dna-threes", name: "3 אותיות, בסדר הנכון, בונות חרוז בחלבון", needs: ["dna-pairs"] },
    { id: "dna-change", name: "אות אחרת משנה את החלבון, ולפעמים לא", needs: ["dna-threes"] },
  ],
  ages: { from: 10 },
  item: glowTask,
  packs: [light] as ContentPack<unknown>[] as ContentPack<GlowTask>[],
});
