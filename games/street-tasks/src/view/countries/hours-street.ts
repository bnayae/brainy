import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type HoursTask, hoursTask } from "../../logic";
import lines from "../../packs/geo-hours.json";

export const geoHours = defineStreet<HoursTask>({
  id: "geo-hours",
  place: "countries",
  title: "מה השעה שם?",
  summary: "למה כאן צהריים ושם לילה",
  subjects: ["גיאוגרפיה", "חשבון"],
  skills: [
    { id: "hours-sky", name: "יום במקום אחד, ולילה במקום אחר", needs: [] },
    { id: "hours-degrees", name: "15 מעלות הן שעה", needs: ["hours-sky"] },
    { id: "hours-reckon", name: "לחשב את השעה בקו אורך אחר", needs: ["hours-degrees"] },
    { id: "hours-clock", name: "שעון של ארץ ושעת השמש", needs: ["hours-reckon"] },
  ],
  ages: { from: 9 },
  item: hoursTask,
  packs: [lines] as ContentPack<unknown>[] as ContentPack<HoursTask>[],
});
