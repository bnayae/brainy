import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type FractionsTask, fractionsTask } from "../logic";
import eighths from "../packs/fractions-fountain.json";

/** The street of fractions: in each of its places something else is learned. */
export const fractions = defineStreet<FractionsTask>({
  id: "fractions-street",
  place: "fractions",
  title: "רחוב השברים",
  summary: "בכל מקום ברחוב לומדים משהו אחר על שברים",
  subjects: ["חשבון", "שברים"],
  skills: [
    { id: "fraction-part", name: "שבר הוא חלק מתוך שלם", needs: [] },
    { id: "fraction-eighths", name: "אותו חלק, בחלקים קטנים יותר", needs: ["fraction-part"] },
    { id: "fraction-rest", name: "כמה חסר לשלם", needs: ["fraction-part"] },
  ],
  ages: { from: 8 },
  item: fractionsTask,
  packs: [eighths] as ContentPack<unknown>[] as ContentPack<FractionsTask>[],
});
