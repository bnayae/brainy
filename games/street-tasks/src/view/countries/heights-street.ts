import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type HeightsTask, heightsTask } from "../../logic";
import islands from "../../packs/geo-heights.json";

export const geoHeights = defineStreet<HeightsTask>({
  id: "geo-heights",
  place: "countries",
  title: "קווי הגובה",
  summary: "אי שלם על דף שטוח",
  subjects: ["גיאוגרפיה", "חשבון"],
  skills: [
    { id: "heights-shape", name: "להתאים מפת קווי גובה לאי", needs: [] },
    { id: "heights-steep", name: "קווים צפופים הם עלייה תלולה", needs: ["heights-shape"] },
    { id: "heights-climb", name: "לקרוא גובה לפי קווים", needs: ["heights-shape"] },
    { id: "heights-sea", name: "מה נשאר כשהים עולה", needs: ["heights-climb"] },
    { id: "heights-side", name: "לדמיין את האי מהצד", needs: ["heights-steep"] },
  ],
  ages: { from: 9 },
  item: heightsTask,
  packs: [islands] as ContentPack<unknown>[] as ContentPack<HeightsTask>[],
});
