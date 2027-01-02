import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type NightsTask, nightsTask } from "../logic";
import pots from "../packs/garden-nights.json";

export const gardenNights = defineStreet<NightsTask>({
  id: "garden-nights",
  place: "biology",
  title: "ניסוי לילה",
  summary: "איך עושים ניסוי הוגן, ומה צמח צריך",
  subjects: ["ביולוגיה", "מדע"],
  skills: [
    { id: "nights-change", name: "בניסוי משנים דבר אחד", needs: [] },
    { id: "nights-fair", name: "מוצאים מה לא הוגן בניסוי, ומתקנים", needs: ["nights-change"] },
    { id: "nights-read", name: "מבינים מהצמח מה היה חסר לו", needs: ["nights-change"] },
    { id: "nights-dose", name: "יותר זה לא תמיד טוב יותר", needs: ["nights-read"] },
    { id: "nights-design", name: "למה חוזרים על ניסוי, ועם מה משווים", needs: ["nights-fair"] },
  ],
  ages: { from: 8 },
  item: nightsTask,
  packs: [pots] as ContentPack<unknown>[] as ContentPack<NightsTask>[],
});
