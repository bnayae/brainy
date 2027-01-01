import { type ContentPack, defineStreet } from "@brainy/game-sdk";
import { type FractionsTask, fractionsTask } from "./logic/fractions/item";
import { type TimesTask, timesTask } from "./logic/times-item";
import eighths from "./packs/fractions-fountain.json";
import windows from "./packs/times-house.json";

export const times = defineStreet<TimesTask>({
  id: "times-house",
  place: "times",
  title: "מדליקים את הבית",
  summary: "כל צעד על הלוח מדליק קומה או טור חלונות",
  subjects: ["חשבון", "כפל"],
  skills: [
    { id: "times-table", name: "לוח הכפל", needs: [] },
    { id: "times-from-known", name: "מגיעים לכפל ממה שמכירים", needs: ["times-table"] },
    { id: "times-homes", name: "כל הדרכים אל אותו מספר", needs: ["times-table"] },
    { id: "times-missing", name: "מוצאים את הגורם החסר", needs: ["times-from-known"] },
  ],
  ages: { from: 7 },
  item: timesTask,
  packs: [windows] as ContentPack<unknown>[] as ContentPack<TimesTask>[],
  load: () => import("./view/times"),
});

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
  load: () => import("./view/fractions"),
});
