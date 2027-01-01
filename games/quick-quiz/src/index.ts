import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Question, question } from "./logic/question";
import english from "./packs/english-animals.json";
import times from "./packs/times-table.json";
import { sign } from "./sign";

export default defineGame<Question>({
  ...sign,
  subjects: ["חשבון", "אנגלית"],
  skills: [
    { id: "times-table", name: "לוח הכפל", needs: [] },
    { id: "english-animals", name: "חיות באנגלית", needs: [] },
  ],
  ages: { from: 6 },
  players: { min: 1, max: 4 },
  item: question,
  packs: [times, english] as ContentPack<Question>[],
});
