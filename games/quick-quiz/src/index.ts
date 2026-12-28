import { type ContentPack, defineGame, z } from "@brainy/game-sdk";
import english from "./packs/english-animals.json";
import times from "./packs/times-table.json";

export const question = z
  .object({
    ask: z.string().min(1).max(120),
    options: z.array(z.string().min(1).max(60)).min(2).max(4),
    /** Which option is right, counted from 0. */
    answer: z.number().int().min(0),
  })
  .refine((q) => q.answer < q.options.length, "answer points at an option that doesn't exist")
  .refine((q) => new Set(q.options).size === q.options.length, "two options are the same");
export type Question = z.infer<typeof question>;

export default defineGame<Question>({
  id: "quick-quiz",
  title: "חידון זריז",
  summary: "עונים על שאלות, לבד או עם חברים",
  subjects: ["חשבון", "אנגלית"],
  ages: { from: 6 },
  players: { min: 1, max: 4 },
  item: question,
  packs: [times, english] as ContentPack<Question>[],
  load: () => import("./Game"),
});
