import { count, type Lit, type Off, type State, type TimesTask } from "../logic";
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
      ? `איפה עוד גר ${windows}?`
      : `איפה גר ${windows}?`
    : ask === "floors" && floors
      ? `${some(floors, "קומה אחת", "קומות")}, ${windows} חלונות`
      : `להדליק ${windows} חלונות`;

/** "4 floors of 8 are 32" */
const rows = (lit: Lit) =>
  `${some(lit.floors, "קומה אחת", "קומות")} של ${lit.columns} ${lit.floors === 1 ? "היא" : "הן"} ${count(lit)}`;
/** "and 8 more" */
export const more = (n: number) => (n > 0 ? `ועוד ${n}` : `פחות ${-n}`);
/** For so many tasks it is also said what one does next. After that one knows, and the question mark says it again. */
const SAYS = 3;
/**
 * What is said now: one line, and under it what one does next, as long as that is new. `stands`: the player is on the board.
 */
export function words(s: State, stands: boolean, homes: number, helps: { from: Lit; to: Lit }) {
  const { task, phase, off, house, hints, found, ways, chosen } = s;
  const { from, to } = helps;
  const next = (text: string) => (s.solved < SAYS ? text : "");
  /** One way after the other is worked out for whoever asks. */
  const worked = ways[hints - 1];
  const way = worked && `${rows(worked.base)}, ${more(worked.more)}`;
  const help =
    hints === 1
      ? `מתחילים ממה שקל: ${rows(from)}`
      : hints === 2
        ? `נשארו ${task.windows - count(from)}. בכל טור יש ${from.floors}`
        : hints > 2
          ? `${some(to.floors, "קומה אחת", "קומות")}, ${to.columns} בכל קומה`
          : "";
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
    if (task.ask === "everywhere") return { name: `✓ ${task.windows} גר ב-${homes} מקומות`, text: "" };
    const { floors, columns } = house ?? to;
    return { name: `✓ ${ltr(`${floors} × ${columns} = ${task.windows}`)}`, text: "" };
  }
  const name = askOf(task, found.length);
  if (!stands) return { name, text: "עולים על הלוח" };
  if (help) return { name, text: help };
  if (task.ask === "everywhere") return { name, text: `${found.length} מתוך ${homes}` };
  return { name, text: next("כל צעד על הלוח מדליק קומה או טור") };
}
