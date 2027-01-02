import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type KinTask, kinTask } from "../logic";
import kinship from "../packs/garden-kin.json";

/** Who is close to whom, by one protein that all of them have: in the laboratory of the living garden. */
export const kin = defineStreet<KinTask>({
  id: "garden-kin",
  place: "biology",
  title: "מי קרוב למי",
  summary: "משווים חלבון אחד אצל שלושה יצורים, ומגלים מי נפרד ממי מאוחר יותר",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "dna-compares", name: "אצל יצורים קרובים יש פחות הבדלים", needs: ["dna-new"] },
    { id: "dna-branches", name: "מעט הבדלים אומרים שנפרדו מאוחר", needs: ["dna-compares"] },
  ],
  ages: { from: 9 },
  item: kinTask,
  packs: [kinship] as ContentPack<unknown>[] as ContentPack<KinTask>[],
});
