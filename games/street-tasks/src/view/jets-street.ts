import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type JetsTask, jetsTask } from "../logic";
import rows from "../packs/square-jets.json";

export const squareJets = defineStreet<JetsTask>({
  id: "square-jets",
  place: "square",
  title: "המזרקה שמציירת קו",
  summary: "מוצאים את הכלל בסדרה של מספרים",
  subjects: ["חשבון", "סדרות"],
  skills: [
    { id: "jets-next", name: "ממשיכים סדרה עם קפיצות שוות", needs: [] },
    { id: "jets-gap", name: "משלימים מספר באמצע, וגם כשיורדים", needs: ["jets-next"] },
    { id: "jets-far", name: "מוצאים כלל ומגיעים רחוק בלי לספור", needs: ["jets-gap"] },
    { id: "jets-times", name: "סדרה שבה כל מספר הוא פי כמה מהקודם", needs: ["jets-gap"] },
    { id: "jets-grow", name: "סדרה שבה גם הקפיצה גדלה", needs: ["jets-times"] },
  ],
  ages: { from: 8 },
  item: jetsTask,
  packs: [rows] as ContentPack<unknown>[] as ContentPack<JetsTask>[],
});
