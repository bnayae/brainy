import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type CopyTask, copyTask } from "../logic";
import halves from "../packs/garden-copy.json";

/** How the DNA makes another of itself, and how something new comes in: in the laboratory of the living garden. */
export const copy = defineStreet<CopyTask>({
  id: "garden-copy",
  place: "biology",
  title: "מעתיקים את הסליל",
  summary: "הסליל נפתח, וכל צד בונה צד חדש",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "dna-copies", name: "כל צד של הסליל בונה את הצד השני", needs: ["dna-pairs"] },
    { id: "dna-new", name: "לפעמים נכנסת אות חדשה, והיא עוברת הלאה", needs: ["dna-copies"] },
  ],
  ages: { from: 9 },
  item: copyTask,
  packs: [halves] as ContentPack<unknown>[] as ContentPack<CopyTask>[],
});
