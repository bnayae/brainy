import type { LabState } from "../logic";

/** What is built into melanin, in letters, wherever melanin is talked about. */
const MADE = "חלק אחד ממנו בנוי כך: C₈H₇NO₂";
const COPIES = "לכל אדם יש שני עותקים. כאן שניהם מתחלפים יחד";
const HINTS = {
  none: ["ה-DNA כתוב ב-4 אותיות: A, T, G, C", "אות אחת יכולה לשנות כמה חומר הגוף עושה", COPIES],
  eyes: ["מלנין הוא החומר שצובע עיניים, עור ושיער", MADE, COPIES],
  skin: ["מלנין צובע את העור, וגם מגן עליו מהשמש", MADE, COPIES],
  hair: ["גם את השיער צובע המלנין", MADE, COPIES],
} as const;
/** While one guesses: what to think about, and never what comes. */
const GUESSING = [
  "הרבה מלנין נראה כהה, ומעט נראה בהיר",
  "מנחשים קודם, ואז רואים מה קורה",
  "אותה אות יכולה לעשות אחרת במקום אחר",
] as const;

/** What is said now, and under it what one does next or what there is to know about it. */
export function labWords(s: LabState): { name: string; text: string } {
  const { task, letters, last, changes, asks, guessed, both, hints } = s;
  if (asks)
    return {
      name: `${asks.to} במקום ${asks.from}: מה יקרה?`,
      text: GUESSING[hints - 1] ?? "מנחשים: יותר מלנין, החומר שצובע, או פחות?",
    };
  /** What one thought is said together with what came of it. */
  const thought = guessed === null ? "" : guessed ? "כמו שניחשת: " : "הפוך ממה שניחשת: ";
  const help = HINTS[task?.id ?? "none"][hints - 1];
  if (!task) return { name: "מה משנים היום ב-DNA?", text: help ?? "אין נכון ולא נכון. עומדים על עיגול" };
  const place = task.places[last?.at ?? 0];
  const now = letters[last?.at ?? 0];
  const more = now === place?.more;
  const other = place?.letters.find((l) => l !== now);
  if (task.id === "skin") {
    if (!last) return { name: "4 אותיות, וכל אחת מזיזה קצת", text: help ?? "עומדים על אות ומחליפים אותה" };
    return {
      name: `${last.to} במקום ${last.from}: ${more ? "יותר" : "פחות"} מלנין`,
      text:
        help ??
        (both
          ? `במקום אחר ${last.to} עשתה הפוך. גם המקום חשוב`
          : thought
            ? `${thought}הגוון זז קצת`
            : changes > 1
              ? "אלה 4 מקומות. באמת יש הרבה יותר"
              : "הגוון זז קצת. אפשר להחליף עוד אחת"),
    };
  }
  const eyes = task.id === "eyes";
  const looks = eyes ? `עיניים ${more ? "חומות" : "כחולות"}` : `שיער קצת יותר ${more ? "כהה" : "בהיר"}`;
  if (!last)
    return { name: `האות ${now}: ${looks}`, text: help ?? `ומה תעשה ${other}? עומדים עליה ומחליפים` };
  const why = eyes
    ? more
      ? "יש יותר מלנין, החומר שצובע"
      : "פחות מלנין, ולא צבע כחול"
    : `אותה הוראה, רק קצת יותר ${more ? "חזקה" : "חלשה"}`;
  const known = eyes ? "זו האות העיקרית, ויש עוד" : "אות אחת מהרבה, ולכן השינוי קטן";
  return {
    name: eyes ? `${now} במקום ${other}: ${looks}` : `${now}: ${looks}`,
    text: help ?? (changes > 1 ? known : `${thought}${why}`),
  };
}
