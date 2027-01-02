import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type FractionsTask, fractionsTask } from "../logic";
import glass from "../packs/fractions-barrels.json";
import planks from "../packs/fractions-boards.json";
import lanes from "../packs/fractions-boats.json";
import span from "../packs/fractions-bridge.json";
import wings from "../packs/fractions-butterfly.json";
import eighths from "../packs/fractions-fountain.json";
import tiles from "../packs/fractions-mosaic.json";
import slices from "../packs/fractions-pies.json";
import blocks from "../packs/fractions-towers.json";
import bricks from "../packs/fractions-wall.json";

/** The street of fractions: in each of its places something else is learned. */
export const fractions = defineStreet<FractionsTask>({
  id: "fractions-street",
  place: "fractions",
  title: "רחוב השברים",
  summary: "בכל מקום ברחוב לומדים משהו אחר על שברים",
  subjects: ["חשבון", "שברים"],
  skills: [
    { id: "fraction-part", name: "שבר הוא חלק מתוך שלם", needs: [] },
    { id: "fraction-number", name: "שבר הוא מספר, עם מקום בין 0 ל-1", needs: ["fraction-part"] },
    { id: "fraction-eighths", name: "אותו חלק, בחלקים קטנים יותר", needs: ["fraction-part"] },
    { id: "fraction-equal", name: "שברים שווים, הרחבה וצמצום", needs: ["fraction-eighths"] },
    { id: "fraction-hundred", name: "עשרוני ואחוזים", needs: ["fraction-equal"] },
    { id: "fraction-compare", name: "השוואה בין שברים", needs: ["fraction-equal"] },
    {
      id: "fraction-order",
      name: "סדר וגודל על הקו מ-0 עד 1, ואחריו",
      needs: ["fraction-number", "fraction-compare"],
    },
    { id: "fraction-add-same", name: "חיבור וחיסור במכנה זהה", needs: ["fraction-part"] },
    { id: "fraction-mixed", name: "יותר משלם אחד", needs: ["fraction-add-same"] },
    {
      id: "fraction-mixed-sums",
      name: "חיבור וחיסור של מספרים מעורבים",
      needs: ["fraction-mixed", "fraction-add-same"],
    },
    { id: "fraction-common", name: "מכנה משותף", needs: ["fraction-equal", "fraction-add-same"] },
    { id: "fraction-butterfly", name: "שיטת הפרפר", needs: ["fraction-common"] },
    { id: "fraction-of-amount", name: "חלק מתוך כמות", needs: ["fraction-part"] },
    { id: "fraction-times", name: "כפל שברים", needs: ["fraction-of-amount", "fraction-equal"] },
    { id: "fraction-divide", name: "חילוק שברים", needs: ["fraction-times"] },
    { id: "fraction-divide-rest", name: "חילוק שלא יוצא שלם", needs: ["fraction-divide", "fraction-mixed"] },
    { id: "fraction-rest", name: "כמה חסר לשלם", needs: ["fraction-part"] },
  ],
  ages: { from: 8 },
  item: fractionsTask,
  packs: [
    eighths,
    bricks,
    lanes,
    glass,
    blocks,
    wings,
    span,
    slices,
    tiles,
    planks,
  ] as ContentPack<unknown>[] as ContentPack<FractionsTask>[],
});
