import type { Element, Kind, Node } from "./parts";
import { type Solution, settle } from "./solve";

/** A thing that the child carries in both hands and sets down in a gap. */
export type Part = Kind & { name: string };
/** A place in the circuit where a part is missing. */
export interface Gap {
  id: string;
  from: Node;
  to: Node;
}
/** One thing that is done, and always what it is good for. */
export interface Step {
  do: string;
  why: string;
}
export interface Station {
  id: string;
  /** What is made or found out here. It is said first, before any step. */
  makes: string;
  /** What it is good for, in the town. */
  for: string;
  steps: readonly Step[];
  /** What is said when it works. It names what was made, and then why it worked. */
  made: string;
  because: string;
  needs: readonly string[];
  /** What lies in the street already. */
  given: readonly Element[];
  gaps: readonly Gap[];
  /** What one may carry. Wrong things are here on purpose: each shows something true. */
  parts: Readonly<Record<string, Part>>;
  /** Whether it works. `turned` tells which parts lie the other way round. */
  works(now: Solution): boolean;
  /** What has to be true in daylight too, where there is something that feels light. */
  byDay?(now: Solution): boolean;
}
/** What the child has set down: for each gap a part, and whether it was turned round. */
export type Try = Readonly<Record<string, { part: string; turned?: boolean }>>;

const copper: Part = { name: "נחושת", kind: "wire" };
const wood: Part = { name: "עץ", kind: "block" };
const glass: Part = { name: "זכוכית", kind: "block" };
const resistor = (ohms: number): Part => ({ name: `נגד ${ohms}`, kind: "resistor", ohms });
/** The lamp of the street: it shines well at 2 amps and burns above 2½. */
const lamp = (id: string, from: Node, to: Node): Element => ({
  id,
  from,
  to,
  kind: "lamp",
  ohms: 3,
  good: 2,
  most: 5 / 2,
});
const wire = (id: string, from: Node, to: Node): Element => ({ id, from, to, kind: "wire" });
/** Cells in a row, each of 3 volts, from `minus` to `plus`. */
const cells = (count: number, minus: Node, plus: Node): Element[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `cell${i + 1}`,
    from: i ? `cell${i}+` : minus,
    to: i === count - 1 ? plus : `cell${i + 1}+`,
    kind: "cell",
    volts: 3,
  }));
const well = (now: Solution, id: string) => now.amps[id] === 2;

/** The seven circuits, from the bakery at the foot of the hill to the lamps of its stairs. */
export const STATIONS: readonly Station[] = [
  {
    id: "close",
    makes: "בונים מעגל שמדליק את המאפייה",
    for: "האופה מתחיל לעבוד לפני הזריחה, ואין לו אור",
    steps: [
      { do: "שמים משהו ברווח", why: "הזרם יוצא מהסוללה וחייב דרך חזרה אליה. הרווח עוצר אותו" },
      { do: "מנסים חומר אחר", why: "לא כל חומר נותן למטענים לעבור" },
    ],
    made: "בנית מעגל סגור, והמאפייה מאירה",
    because: "יש דרך שלמה מהפלוס, דרך הנורה ובחזרה למינוס",
    needs: [],
    given: [
      ...cells(2, "minus", "plus"),
      wire("far", "plus", "a"),
      lamp("lamp", "a", "b"),
      wire("side", "b", "c"),
      wire("near", "d", "minus"),
    ],
    gaps: [{ id: "gap", from: "c", to: "d" }],
    parts: { copper, wood, glass },
    works: (now) => well(now, "lamp"),
  },
  {
    id: "push",
    makes: "מחזקים את האור בחלונות הבתים",
    for: "האור חלש מדי, ואי אפשר לקרוא לידו",
    steps: [
      { do: "מוסיפים סוללה בטור", why: "כל סוללה מוסיפה דחיפה של 3 וולט, וזה המתח" },
      { do: "עוצרים בזמן", why: "דחיפה חזקה מדי שורפת את הנורה" },
    ],
    made: "חיזקת את האור, והבתים מאירים",
    because: "המתח גדל פי 2, ולכן גם הזרם",
    needs: ["close"],
    given: [...cells(1, "minus", "plus"), lamp("lamp", "a", "b"), wire("back", "b", "minus")],
    gaps: [{ id: "row", from: "plus", to: "a" }],
    parts: {
      none: copper,
      one: { name: "עוד סוללה", kind: "cell", volts: 3 },
      two: { name: "עוד שתי סוללות", kind: "cell", volts: 6 },
    },
    works: (now) => well(now, "lamp"),
  },
  {
    id: "same",
    makes: "מגלים אם הנורה אוכלת את הזרם",
    for: "בסמטה למעלה חוששים שהאור של השכנים ישאיר אותם בלי זרם",
    steps: [
      { do: "מנחשים מה יראה המד שאחרי הנורה", why: "ככה יודעים אם משהו הלך לאיבוד בדרך" },
      { do: "שמים מד גם שם", why: "מד נותן למטענים לעבור דרכו וסופר אותם" },
    ],
    made: "גילית שהזרם לא נגמר: 2 לפני הנורה, ו-2 אחריה",
    because: "הנורה לוקחת מהמטענים אנרגיה, ולא את המטענים עצמם",
    needs: ["push"],
    given: [...cells(2, "minus", "plus"), wire("before", "plus", "a"), lamp("lamp", "a", "b")],
    gaps: [{ id: "after", from: "b", to: "minus" }],
    parts: { meter: { name: "מד זרם", kind: "wire" } },
    works: (now) => well(now, "before") && well(now, "after"),
  },
  {
    id: "guard",
    makes: "בונים הגנה לנורה של שעון העיר",
    for: "לשעון יש ארבע סוללות, וכל נורה ששמים בו נשרפת",
    steps: [
      { do: "מודדים כמה זרם עובר בכל נגד", why: "ככה מגלים מה ההתנגדות עושה לזרם" },
      { do: "בוחרים נגד ושמים בדרך", why: "הוא מחליש את הזרם לפני שהוא מזיק לנורה" },
    ],
    made: "בנית הגנה, ושעון העיר מאיר",
    because: "12 וולט חלקי 6 אוהם הם 2 אמפר: בדיוק מה שהנורה צריכה",
    needs: ["same"],
    given: [
      ...cells(4, "minus", "plus"),
      wire("far", "plus", "a"),
      lamp("lamp", "a", "b"),
      wire("side", "b", "c"),
    ],
    gaps: [{ id: "gap", from: "c", to: "minus" }],
    parts: { r1: resistor(1), r3: resistor(3), r9: resistor(9) },
    works: (now) => well(now, "lamp"),
  },
  {
    id: "string",
    makes: "בונים שרשרת אורות שלא נכבית כולה",
    for: "בחג של הרחוב נורה אחת נשרפה, וכל השרשרת כבתה",
    steps: [
      { do: "מוציאים נורה אחת", why: "ככה בודקים אם השאר תלויות בה" },
      { do: "נותנים לכל נורה דרך משלה", why: "כשיש לה דרך משלה אל הסוללה, היא לא מחכה לאחרות" },
    ],
    made: "בנית שרשרת במקביל, והיא נשארת דולקת",
    because: "לכל נורה יש מעגל שלם משלה",
    needs: ["same"],
    // The second lamp is out. In a row it opens the only way there is, side by side only its own.
    given: [
      ...cells(2, "minus", "plus"),
      lamp("lamp", "a", "b"),
      { id: "out", from: "b", to: "minus", kind: "block" },
      wire("far", "plus", "a"),
    ],
    gaps: [{ id: "way", from: "b", to: "minus" }],
    parts: { none: wood, own: { name: "דרך משלה", kind: "wire" } },
    works: (now) => well(now, "lamp"),
  },
  {
    id: "oneway",
    makes: "מדליקים את החץ של הרחוב החד־סטרי",
    for: "בלי החץ אנשים נכנסים לסמטה הצרה משני הצדדים ונתקעים",
    steps: [
      { do: "שמים את הדיודה ברווח", why: "היא שער שנפתח רק לכיוון אחד, כמו הרחוב עצמו" },
      { do: "לא האיר? הופכים אותה", why: "הזרם צריך לצאת בצד של הפס" },
      { do: "שמים גם נגד", why: "לד בלי נגד לוקח זרם חזק מדי ונשרף" },
    ],
    made: "בנית שער חד־כיווני, והחץ מאיר",
    because: "הזרם נכנס לדיודה בצד החלק ויוצא בצד של הפס",
    needs: ["guard"],
    given: [
      ...cells(2, "minus", "plus"),
      { id: "arrow", from: "plus", to: "b", kind: "led", drop: 2, good: 1 / 60, most: 1 / 40 },
    ],
    gaps: [
      { id: "side", from: "b", to: "c" },
      { id: "gap", from: "c", to: "minus" },
    ],
    parts: { copper, r200: resistor(200), diode: { name: "דיודה", kind: "diode", drop: 7 / 10, most: 1 } },
    // It has to be the diode that lets it through, in either place, and the arrow has to last.
    works: (now) =>
      (now.amps.arrow ?? 0) > 1 / 80 &&
      !now.burnt.length &&
      [now.volts.gap, now.volts.side].some((volts) => Math.abs((volts ?? 0) - 7 / 10) < 1e-6),
  },
  {
    id: "dusk",
    makes: "בונים פנס שנדלק לבד כשמחשיך",
    for: "בכל ערב מישהו עולה את כל המדרגות ומדליק פנס אחרי פנס",
    steps: [
      { do: "שמים את חיישן האור", why: "בחושך ההתנגדות שלו עולה, וככה המעגל מרגיש שהגיע הערב" },
      { do: "שמים את הטרנזיסטור", why: "זרם קטן מאוד פותח אותו, והוא מעביר לפנס זרם חזק" },
      { do: "מסתירים את האור ביד", why: "ככה בודקים עכשיו, בלי לחכות ללילה" },
    ],
    made: "בנית פנס שנדלק לבד, ועכשיו כל המדרגות מאירות",
    because: "כשמחשיך הזרם הקטן פונה לטרנזיסטור ופותח אותו",
    needs: ["oneway"],
    given: [
      ...cells(2, "minus", "plus"),
      { id: "bias", from: "plus", to: "gate", kind: "resistor", ohms: 10_000 },
      { id: "lamp", from: "plus", to: "b", kind: "led", drop: 3, good: 1 / 50, most: 1 / 40, ohms: 150 },
    ],
    gaps: [
      { id: "eye", from: "gate", to: "minus" },
      { id: "door", from: "b", to: "minus" },
    ],
    parts: {
      copper,
      sensor: { name: "חיישן אור", kind: "sensor", light: 1_000, dark: 1_000_000, lit: false },
      transistor: { name: "טרנזיסטור", kind: "transistor", base: "gate", gain: 100 },
    },
    works: (now) => Math.abs((now.amps.lamp ?? 0) - 1 / 50) < 1e-4,
    byDay: (now) => now.amps.lamp === 0,
  },
];

/** The circuit with what the child has set down in it. An empty gap stays a gap. */
export function laid(station: Station, set: Try, lit = false): Element[] {
  const put = station.gaps.flatMap((gap): Element[] => {
    const choice = set[gap.id];
    const part = choice && station.parts[choice.part];
    if (!part) return [];
    const [from, to] = choice.turned ? [gap.to, gap.from] : [gap.from, gap.to];
    return [{ ...part, ...(part.kind === "sensor" ? { lit } : {}), id: gap.id, from, to } as Element];
  });
  return [...station.given, ...put];
}

/**
 * Lets the current into what the child has built, until it comes to rest. Every try is allowed. `lit`: whether it
 * is day. A lamp that feels light has to be right by night and by day, or it is only a lamp.
 */
export function tryOut(station: Station, set: Try, lit = false): { works: boolean; moments: Solution[] } {
  const moments = settle(laid(station, set, lit));
  const night = lit ? settle(laid(station, set)) : moments;
  const day = station.byDay && settle(laid(station, set, true));
  const calm = (m: readonly Solution[], ok: (now: Solution) => boolean) =>
    m.length === 1 && ok(m[0] as Solution);
  return { works: calm(night, station.works) && (!day || calm(day, station.byDay ?? (() => true))), moments };
}
