import { fitOf, GONE, HALVES, type Half, type HelixState } from "../logic";

/** For so many tasks it is also said what one does next. */
const SAYS = 3;
const size = (half: Half) => (HALVES[half].long ? "ארוך" : "קצר");

/** What is said now, and under it what one does next. */
export function helixWords(s: HelixState): { name: string; text: string } {
  if (s.shows) return shownOf(s, s.shows.step);
  const { phase, off, left, at, hints, task, sides, chosen } = s;
  const known = s.solved >= SAYS;
  const mine = left[at];
  if (phase === "off" && off && mine) {
    const name =
      off.why === "long"
        ? "שני ארוכים לא נכנסים"
        : off.why === "short"
          ? "שני קצרים לא נפגשים"
          : `לא נסגר. ${HALVES[off.half].teeth} שיניים ב-${off.half}, ${HALVES[mine].teeth} ב-${mine}`;
    return { name, text: known ? "" : "בוחרים חצי אחר" };
  }
  const help = ["מסתכלים על החצי שכבר שם: הוא ארוך או קצר?", "ארוך נפגש עם קצר, ויש בהם אותו מספר שיניים"][
    hints - 1
  ];
  if (phase === "fill")
    return {
      name: "להשלים סליל של DNA",
      text: help || `הוראות הבנייה של הגוף.${known ? "" : " עומדים על החצי שמתאים"}`,
    };
  if (task.ask === "changed") {
    if (phase === "done") {
      const i = [...task.strand].findIndex((half, k) => half !== task.now[k]);
      return {
        name: `✓ זוג ${i + 1} התחלף`,
        text: "לכן הצבע השתנה. לא כל שינוי ב-DNA רואים מבחוץ",
      };
    }
    const look = ["משווים שלב שלב, מלמעלה למטה", "בכל שלב מסתכלים על הצבע ועל האורך"][hints - 1];
    if (phase === "unsure")
      return { name: `זוג ${(chosen ?? 0) + 1} לא השתנה`, text: look || (known ? "" : "עומדים על מספר אחר") };
    return { name: "הפטריות שינו צבע", text: look || "הצבע כתוב ב-DNA. איזה זוג בו התחלף?" };
  }
  if (phase === "done") return { name: "✓ הסליל שלם", text: "מצד אחד בונים שני. כך DNA מועתק" };
  const gone = left.slice(-GONE);
  const look = ["מתחילים למעלה: החצי שנשאר ארוך או קצר?", "בכל שלב: ארוך מול קצר, ואותו מספר שיניים"][
    hints - 1
  ];
  if (phase === "unsure") {
    const side = sides[chosen ?? -1] ?? [];
    const wrong = side.filter((half, i) => half !== fitOf(gone[i] ?? "A")).length;
    return {
      name: wrong === 1 ? "כמעט. שלב אחד לא נסגר" : `${wrong} שלבים לא נסגרים`,
      text: look || (known ? "" : "עומדים על צד אחר"),
    };
  }
  return {
    name: "הצד השני נעלם. מה היה בו?",
    text: look || `צד אחד מספיק כדי לדעת.${known ? "" : " עומדים על הצד שמתאים"}`,
  };
}
/** What is said at each step of an example. */
function shownOf({ task, left, at, chosen }: HelixState, step: number): { name: string; text: string } {
  if (task.ask === "changed") {
    const i = chosen ?? 0;
    return (
      [
        { name: "גם הפטריות האלה שינו צבע", text: "מתחילים למעלה, ומשווים זוג זוג" },
        { name: "מה בודקים בכל זוג?", text: "את הצבע, ומי בו ארוך ומי קצר" },
      ][step] ?? { name: `✓ זוג ${i + 1} התחלף`, text: `היה שם ${task.strand[i]}, ועכשיו ${task.now[i]}` }
    );
  }
  const half = left[at] ?? "A";
  const { teeth } = HALVES[half];
  const fit = fitOf(half);
  // For a side that is gone its first step is told, and the others go the same way.
  const gone = at === left.length - GONE && task.ask === "fill" && !left[at + GONE];
  return (
    [
      { name: `מה מתאים ל-${half}?`, text: `הוא ${size(half)}, ויש בו ${teeth} שיניים` },
      { name: `צריך ${size(fit)}, עם ${teeth} שיניים`, text: "ארוך נפגש עם קצר, והשיניים נסגרות" },
    ][step] ?? {
      name: `✓ ${half} מול ${fit}`,
      text: gone ? "וכך ממשיכים, שלב אחר שלב" : "השלב נסגר",
    }
  );
}
