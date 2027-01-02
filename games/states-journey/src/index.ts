import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Round, round } from "./logic";
import rounds from "./packs/rounds.json";
import { sign } from "./sign";

export type { Round } from "./logic";

export default defineGame<Round>({
  ...sign,
  subjects: ["מדעים", "פיזיקה", "כימיה"],
  skills: [
    { id: "ice-kinds", name: "עבה לא אומר חזק: ממה הקרח עשוי", needs: [] },
    { id: "heat-moves", name: "מים שקופאים נותנים חום, וקרח שנמס לוקח אותו", needs: [] },
    { id: "wet-snow", name: "שלג מתמלא במים לפני שהוא משחרר אותם", needs: ["heat-moves"] },
    { id: "force-hardens", name: "גם כוח מחליט אם חומר זורם", needs: [] },
    { id: "boils-cold", name: "לכל חומר נקודת רתיחה משלו, גם בקור", needs: ["heat-moves"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: round,
  packs: [rounds] as ContentPack<unknown>[] as ContentPack<Round>[],
});
