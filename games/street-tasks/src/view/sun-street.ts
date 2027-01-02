import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type SunTask, sunTask } from "../logic";
import balance from "../packs/garden-sun.json";

/** One material, more of it or less: in the laboratory of the living garden, beside the letters that decide how much. */
export const sun = defineStreet<SunTask>({
  id: "garden-sun",
  place: "biology",
  title: "כמה מלנין",
  summary: "משנים כמות של חומר, ורואים מה קורה",
  subjects: ["מדעים", "ביולוגיה"],
  skills: [
    { id: "dna-amount", name: "אותו חומר, וכמות אחרת נותנת צבע אחר", needs: ["dna-says"] },
    { id: "dna-balance", name: "איזון הוא בין שני צרכים, ותלוי בשמש", needs: ["dna-amount"] },
  ],
  ages: { from: 10 },
  item: sunTask,
  packs: [balance] as ContentPack<unknown>[] as ContentPack<SunTask>[],
});
