import { count, homes, type Lit, nearTo, type Off, type State, type TimesTask } from "../logic";
import { ltr } from "./sums";

const some = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
/** What came out, and what is wrong with it: "48. One column too many". */
export function offOf({ by, whole }: Off, came: number, asked: number): string {
  if (!whole) return `${came}, ולא ${asked}`;
  const n = Math.abs(whole.many);
  const columns = whole.of === "columns";
  const it = columns ? some(n, "טור אחד", "טורים") : some(n, "קומה אחת", "קומות");
  if (by > 0) return `${came}. ${it} יותר מדי`;
  const lacks = n > 1 ? (columns ? "חסרים" : "חסרות") : columns ? "חסר" : "חסרה";
  return `${came}. ${lacks} ${it}`;
}
const askOf = ({ ask, windows, floors }: TimesTask, found: number) =>
  ask === "everywhere"
    ? found
      ? `מאיזה עוד כפל יוצא ${windows}?`
      : `מאיזה כפל יוצא ${windows}?`
    : ask === "floors" && floors
      ? `${some(floors, "קומה אחת", "קומות")}, ${windows} חלונות`
      : `להדליק ${windows} חלונות`;

/** "4 floors of 8 are 32" */
const rows = (lit: Lit) =>
  `${some(lit.floors, "קומה אחת", "קומות")} של ${lit.columns} ${lit.floors === 1 ? "היא" : "הן"} ${count(lit)}`;
/** "and 8 more" */
export const more = (n: number) => (n > 0 ? `ועוד ${n}` : `פחות ${-n}`);
const helps: Readonly<Record<TimesTask["ask"], readonly [string, string]>> = {
  light: ["מתחילים ממה שקל: 5 או 10 בכל קומה. כמה קומות?", "קרוב? מוסיפים או מורידים קומה או טור"],
  floors: ["עומדים על טור אחד. כמה חלונות נדלקו?", "כל טור מוסיף אותו מספר. סופרים בקפיצות"],
  everywhere: ["מנסים כל פעם מספר קומות אחר", "מצאנו מקום? הופכים: הקומות לטורים"],
};
/** Another number, lit step by step. */
export function shown(task: TimesTask): readonly { name: string; text: string }[] {
  const { windows, ask } = task;
  if (ask === "everywhere") {
    const all = homes(windows).filter(([r, c]) => r <= c);
    const [a = 1, b = windows] = all[0] ?? [];
    return [
      { name: `מאיזה כפל יוצא ${windows}?`, text: "מנסים מספר קומות, ובודקים אם יוצא בדיוק" },
      { name: `${windows} : ${a} = ${b}`, text: `${some(a, "קומה אחת", "קומות")} של ${b}. זה מקום אחד` },
      { name: `הופכים: ${b} × ${a} = ${windows}`, text: "הקומות נהיו טורים, וזה עוד מקום" },
      {
        name: "וכך עם כל מספר קומות",
        text: all
          .slice(1)
          .map(([r, c]) => `${r} × ${c} = ${windows}`)
          .join(", "),
      },
    ];
  }
  const { from, to } = nearTo(task, []);
  const left = windows - count(from);
  const wide = to.columns - from.columns;
  return [
    {
      name: askOf(task, 0),
      text: ask === "floors" ? "בכל קומה אותו מספר. מתחילים ממה שקל" : "מתחילים ממה שקל, ומתקרבים",
    },
    { name: `${from.floors} × ${from.columns} = ${count(from)}`, text: `נשארו עוד ${left}` },
    {
      name: `בכל טור יש ${some(from.floors, "חלון אחד", "חלונות")}`,
      text: `עוד ${some(wide, "טור אחד", "טורים")}, כי ${left} : ${from.floors} = ${wide}`,
    },
    { name: `${to.floors} × ${to.columns} = ${windows}`, text: `${rows(to)}` },
  ];
}
/** For so many tasks it is also said what one does next. After that one knows, and the question mark says it again. */
const SAYS = 3;
/**
 * What is said now: one line, and under it what one does next, as long as that is new. `stands`: the player is on the board.
 * A hint says how to look, and never how many floors or columns it takes.
 */
export function words(s: State, stands: boolean, places: number) {
  const { task, phase, off, house, hints, found, ways, chosen } = s;
  const next = (text: string) => (s.solved < SAYS ? text : "");
  const way = hints ? "קודם הכפל הקל, ואז מה שמוסיפים או מורידים" : "";
  const help = helps[task.ask][hints - 1] ?? "";
  if (phase === "off" && off && house)
    return {
      name: offOf(off, count(house), task.windows),
      text: help || next("עוברים לאבן אחרת, ומדליקים שוב"),
    };
  if (phase === "why")
    return {
      name: `✓ ${task.windows}. איך יודעים?`,
      text: way || next(`עומדים על הדרך שמגיעה ל-${task.windows}`),
    };
  const wrong = ways[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return {
      name: `יוצא ${wrong.comes}, ולא ${task.windows}`,
      text: way || next("עומדים על דרך אחרת"),
    };
  if (phase === "done") {
    if (task.ask === "everywhere")
      return {
        name: `✓ ${task.windows} גר ב-${places} מקומות`,
        text: `וכל מקום הוא כפל אחר שיוצא ממנו ${task.windows}`,
      };
    const { floors, columns } = house ?? { floors: 1, columns: task.windows };
    return {
      name: `✓ ${ltr(`${floors} × ${columns} = ${task.windows}`)}`,
      text: "קומות כפול חלונות בקומה, בלי לספור אחד אחד",
    };
  }
  const name = askOf(task, found.length);
  if (!stands) return { name, text: "עולים על הלוח" };
  if (help) return { name, text: help };
  if (task.ask === "everywhere") return { name, text: `${found.length} מתוך ${places}` };
  return { name, text: next("כל צעד על הלוח מדליק קומה או טור") };
}
