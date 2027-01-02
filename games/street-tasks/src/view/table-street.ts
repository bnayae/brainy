import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type TableTask, tableTask } from "../logic";
import experiments from "../packs/experiment-table.json";

export const table = defineStreet<TableTask>({
  id: "experiment-table",
  place: "chemistry",
  title: "שולחן הניסויים",
  summary: "חומצה, בסיס, מתכות, ומה שקורה כשהם נפגשים",
  subjects: ["מדעים", "כימיה"],
  skills: [
    { id: "acid-base", name: "חומצה, בסיס ומה שביניהם", needs: [] },
    { id: "acid-parts", name: "כמה חלקים צריך כדי להגיע לאמצע", needs: ["acid-base"] },
    { id: "metals-acid", name: "מי מגיב בחומצה, ומאיפה בא הגז", needs: ["acid-base"] },
    { id: "metals-order", name: "מסדרים מתכות לפי הבועות", needs: ["metals-acid"] },
    { id: "what-speeds", name: "מה מזרז תגובה", needs: ["metals-acid"] },
    { id: "metal-swap", name: "מתכת אחת מחליפה אחרת", needs: ["metals-order"] },
  ],
  ages: { from: 9 },
  item: tableTask,
  packs: [experiments] as ContentPack<unknown>[] as ContentPack<TableTask>[],
});
