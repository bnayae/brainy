import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type CellTask, cellTask } from "../logic";
import inside from "../packs/garden-cell.json";

/** The way into the laboratory of the living garden: where the letters are that one changes there. */
export const cell = defineStreet<CellTask>({
  id: "garden-cell",
  place: "biology",
  title: "מהתא אל האותיות",
  summary: "נכנסים לתא, ומגיעים עד האותיות",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [{ id: "dna-where", name: "ה-DNA שמור בגרעין, וארוז בכרומוזומים", needs: [] }],
  ages: { from: 8 },
  item: cellTask,
  packs: [inside] as ContentPack<unknown>[] as ContentPack<CellTask>[],
});
