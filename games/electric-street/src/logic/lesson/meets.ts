import type { Board, Leaf } from "./board";
import { all } from "./board";
import { type Exercise, STAGES, type StageId } from "./exercise";

/** What can be seen on the wall, each with a sign of its own. */
export type Sign =
  "battery" | "lamp" | "switch" | "bar" | "gap" | "meter" | "thin" | "resistor" | "fuse" | "maybe";
/** Something new: it is shown by itself, with its name, before the first exercise of its stage. */
export interface Meet {
  sign?: Sign;
  /** What it is called. In the exercises the word is used only from here on. */
  word: string;
  says: string;
}
export const signOf = (p: Leaf): Sign | null =>
  p.as ??
  (p.kind === "cell"
    ? "battery"
    : p.kind === "block"
      ? "gap"
      : p.kind === "lamp" || p.kind === "switch" || p.kind === "resistor"
        ? p.kind
        : null);
export const signsOf = (b: Board): Sign[] => [...new Set(all(b).flatMap((p) => signOf(p) ?? []))];

/** One at a time, and only what the next circuit needs. Whoever met them goes straight to the circuits. */
export const MEETS: Readonly<Record<StageId, readonly Meet[]>> = {
  loop: [
    { word: "מטענים", says: "חלקיקים זעירים שכבר נמצאים בתוך החוט. כשהם זזים יחד, זה זרם" },
    { sign: "battery", word: "סוללה", says: "יש לה שני קצוות, פלוס ומינוס. היא מזיזה את המטענים שבחוט" },
    { sign: "lamp", word: "נורה", says: "עיגול עם איקס הוא הסימן שלה. היא מאירה כשמטענים עוברים בה" },
    { sign: "switch", word: "מפסק", says: "גשר קטן בחוט. כשהוא סגור עוברים בו, וכשהוא פתוח הדרך קטועה" },
    { sign: "bar", word: "מוליך", says: "חומר שמטענים יכולים לזוז בו, כמו נחושת. חומר שעוצר אותם הוא מבודד" },
  ],
  source: [
    {
      sign: "battery",
      word: "פלוס ומינוס",
      says: "הקו הארוך הוא הפלוס, והקצר הוא המינוס. הזרם יוצא מהפלוס וחוזר אל המינוס",
    },
  ],
  same: [
    { sign: "meter", word: "מד זרם", says: "סופר כמה מטען עובר בו בכל שנייה. הזרם עובר דרכו וממשיך הלאה" },
    {
      sign: "meter",
      word: "אמפר",
      says: "היחידה של המד, ומסמנים A. שתי סוללות דוחפות חזק יותר, ועובר פי 2: 2 אמפר",
    },
    { word: "אנרגיה", says: "מה שנורה צריכה כדי להאיר. הסוללה נותנת אותה, והמטענים מעבירים" },
  ],
  volts: [{ word: "מתח", says: "כמה חזק הסוללה דוחפת. מודדים אותו בוולט, ומסמנים V" }],
  ohms: [
    { sign: "thin", word: "התנגדות", says: "כמה קשה לעבור. בחוט ארוך ודק קשה יותר" },
    { sign: "resistor", word: "נגד", says: "חלק קטן שמעכב את הזרם. מודדים אותו באוהם, ומסמנים Ω" },
  ],
  ways: [
    { word: "בטור", says: "אחת אחרי השנייה, על אותה דרך" },
    { word: "במקביל", says: "זו לצד זו, ולכל אחת דרך משלה" },
  ],
  law: [{ word: "חוק אוהם", says: "מתח = זרם × התנגדות. כששניים ידועים, מוצאים את השלישי" }],
  power: [
    { word: "הספק", says: "כמה אור וחום יוצאים בכל שנייה. מודדים אותו בוואט, ומסמנים W" },
    { word: "ג'ול", says: "כך מודדים אנרגיה. ואט אחד נותן ג'ול אחד בכל שנייה" },
  ],
  fuse: [
    { sign: "maybe", word: "קצר", says: "דרך מהפלוס אל המינוס כמעט בלי התנגדות. הזרם בה ענק, והכול מתחמם" },
    { sign: "fuse", word: "נתיך", says: "חוט דק שניתך ראשון כשהזרם חזק מדי, ומנתק את המעגל" },
  ],
};
/**
 * What is new in an exercise for somebody who met these words already: of its own stage also what has no sign, and of
 * the stages before only what is on the wall, for whoever came here straight away.
 */
export function newIn(e: Exercise, met: readonly string[]): Meet[] {
  const on = new Set([...e.boards, ...e.choices.flatMap((c) => c.board ?? [])].flatMap(signsOf));
  const seen = new Set(met);
  const out: Meet[] = [];
  for (const stage of STAGES.slice(0, STAGES.indexOf(e.stage) + 1))
    for (const m of MEETS[stage]) {
      if (seen.has(m.word) || (m.sign ? !on.has(m.sign) : stage !== e.stage)) continue;
      seen.add(m.word);
      out.push(m);
    }
  return out;
}
/** The gap needs no name: one sees it. */
export const SEEN: readonly Sign[] = ["gap"];
/** Words that nobody has to know before they are met, and where that is. */
export const WORDS: readonly (readonly [RegExp, StageId])[] = [
  [/מוליכ|מוליך|מבודד/, "loop"],
  [/פלוס|מינוס/, "loop"],
  [/אמפר/, "same"],
  [/וולט|מתח(?!מם|מי|יל|לק|בר)/, "volts"],
  [/התנגדות|מתנגד|אוהם|הנגד|נגדים|איזה נגד/, "ohms"],
  [/בטור|במקביל/, "ways"],
  [/אנרגיה/, "same"],
  [/הספק|ואט|ג'ול/, "power"],
  [/(?<!ל|וה)קצר(?! יותר)|נתיך/, "fuse"],
];
