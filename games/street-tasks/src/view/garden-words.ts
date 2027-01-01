import { fitOf, GONE, HALVES, type Half, type HelixState } from "../logic";

/** For so many tasks it is also said what one does next. */
const SAYS = 3;
const size = (half: Half) => (HALVES[half].long ? "ארוך" : "קצר");

/** What is said now, and under it what one does next. */
export function helixWords(s: HelixState): { name: string; text: string } {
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
  const help = [
    "מסתכלים על החצי שכבר שם: הוא ארוך או קצר?",
    mine && `הוא ${size(mine)}, אז צריך ${size(fitOf(mine))}`,
    mine && `ויש בו ${HALVES[mine].teeth} שיניים, אז צריך ${HALVES[mine].teeth}`,
  ][hints - 1];
  if (phase === "fill")
    return { name: "להשלים את הסליל", text: help || (known ? "" : "עומדים על החצי שמתאים לשלב שמאיר") };
  if (task.ask === "changed") {
    if (phase === "done") {
      const i = [...task.strand].findIndex((half, k) => half !== task.now[k]);
      return {
        name: `✓ זוג ${i + 1} התחלף`,
        text: "שינוי כזה לא תמיד רואים מבחוץ",
      };
    }
    const look = [
      "משווים שלב שלב, מלמעלה למטה",
      "בכל שלב מסתכלים על הצבע ועל האורך",
      `זה לא בזוגות ${[1, 2, 3, 4]
        .filter((n) => task.strand[n - 1] === task.now[n - 1])
        .slice(0, 2)
        .join(" ו-")}`,
    ][hints - 1];
    if (phase === "unsure")
      return { name: `זוג ${(chosen ?? 0) + 1} לא השתנה`, text: look || (known ? "" : "עומדים על מספר אחר") };
    return { name: "הפטריות שינו צבע", text: look || "איזה זוג התחלף?" };
  }
  if (phase === "done") return { name: "✓ הסליל שלם", text: "מצד אחד בונים שני. כך DNA מועתק" };
  const gone = left.slice(-GONE);
  const first = gone[hints - 1];
  const look =
    first &&
    `${["למעלה", "באמצע", "למטה"][hints - 1]}: ${size(first)} עם ${HALVES[first].teeth} שיניים, אז מולו ${size(fitOf(first))} עם ${HALVES[first].teeth}`;
  if (phase === "unsure") {
    const side = sides[chosen ?? -1] ?? [];
    const wrong = side.filter((half, i) => half !== fitOf(gone[i] ?? "A")).length;
    return {
      name: wrong === 1 ? "כמעט. שלב אחד לא נסגר" : `${wrong} שלבים לא נסגרים`,
      text: look || (known ? "" : "עומדים על צד אחר"),
    };
  }
  return { name: "הצד השני נעלם. מה היה בו?", text: look || (known ? "" : "עומדים על הצד שמתאים") };
}
