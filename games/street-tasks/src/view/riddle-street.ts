import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type RiddleTask, riddleTask } from "../logic";
import boards from "../packs/cafe-riddle.json";

export const riddle = defineStreet<RiddleTask>({
  id: "cafe-riddle",
  place: "square",
  title: "לוח החידה",
  summary: "מוצאים מספר שלא יודעים",
  subjects: ["חשבון"],
  skills: [
    { id: "unknown-number", name: "מוצאים מספר שלא יודעים", needs: [] },
    { id: "unknown-letter", name: "אות במקום מספר", needs: ["unknown-number"] },
    { id: "unknown-two", name: "שתי שורות יחד", needs: ["unknown-letter"] },
  ],
  ages: { from: 8 },
  item: riddleTask,
  packs: [boards] as ContentPack<unknown>[] as ContentPack<RiddleTask>[],
});
