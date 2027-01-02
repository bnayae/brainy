import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type BerriesTask, berriesTask } from "../logic";
import berries from "../packs/times-berries.json";

export const timesBerries = defineStreet<BerriesTask>({
  id: "times-berries",
  place: "times",
  title: "דוכן התותים",
  summary: "אורזים תותים מכמה סלים, ומגלים כמה מקומות צריך",
  subjects: ["חשבון", "חיבור"],
  skills: [
    { id: "berries-both", name: "חיבור עד 10, וחילוף הסדר", needs: [] },
    { id: "berries-ten", name: "חיבור דרך ה-10", needs: ["berries-both"] },
    { id: "berries-three", name: "שלושה מספרים, וקודם מה שמשלים ל-10", needs: ["berries-ten"] },
    { id: "berries-tens", name: "עשרות לחוד ויחידות לחוד", needs: ["berries-ten"] },
    { id: "berries-near", name: "חיבור ליד מספר עגול", needs: ["berries-tens"] },
  ],
  ages: { from: 6 },
  item: berriesTask,
  packs: [berries] as ContentPack<unknown>[] as ContentPack<BerriesTask>[],
});
