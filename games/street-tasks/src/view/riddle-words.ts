import {
  type Example,
  type RiddleState,
  type RiddleTask,
  type Sign,
  startOf,
  sumOf,
  tryOut,
  type Values,
} from "../logic";
import { ltr } from "./sums";

/** For so many riddles it is also said what one does next. */
const SAYS = 3;
/** Each thing: this one, one of them, many of them, and two of them. */
const NAMES: Readonly<Record<Sign, { the: string; one: string; many: string; two: string }>> = {
  cup: { the: "הספל", one: "ספל אחד", many: "ספלים", two: "שני ספלים" },
  cookie: { the: "העוגייה", one: "עוגייה אחת", many: "עוגיות", two: "שתי עוגיות" },
  apple: { the: "התפוח", one: "תפוח אחד", many: "תפוחים", two: "שני תפוחים" },
  pear: { the: "האגס", one: "אגס אחד", many: "אגסים", two: "שני אגסים" },
};
const WHICH = ["הראשונה", "השנייה"] as const;
/** How the help calls that in its list. */
export const LEARN = "איך פותרים?";

/** The numbers of a line in their places, such as 10 + 10. */
const numbers = (t: RiddleTask, i: number, values: Values) =>
  (t.lines[i] ?? [0, 0]).flatMap((n, k) => Array(n).fill(`${values[k]}`)).join(" + ");
/** The thing that one begins with, and the one that is asked for. */
const both = (t: RiddleTask) => ({ one: NAMES[t.signs[t.asks ? 0 : 1]], asked: NAMES[t.signs[t.asks]] });

/** The way, one step after another, in another riddle. What is asked in one step is told in the next one. */
function exampleWords({ task: t, values, step }: Example): { name: string; text: string } {
  const start = startOf(t);
  const k = t.asks ? 0 : 1;
  const { one, asked } = both(t);
  const many = t.lines[start]?.[k] ?? 1;
  const [first, last] = [sumOf(t, values, start), sumOf(t, values, 1 - start)];
  const put = (t.lines[1 - start]?.[k] ?? 1) * values[k];
  const all = many === 2 ? one.two : `${many} ${one.many}`;
  return (
    [
      { name: "חידה אחרת, אותה דרך", text: `קודם השורה שיש בה רק ${one.many}` },
      { name: `כמה שווה ${one.one}?`, text: `${all} שווים יחד ${first}` },
      { name: ltr(`${first} : ${many} = ${values[k]}`), text: `${one.one} שווה ${values[k]}` },
      { name: `שמים ${put} במקום ${one.the}`, text: `כמה חסר עד ${last}?` },
      {
        name: ltr(`${last} − ${put} = ${values[t.asks]}`),
        text: `${asked.the} שווה ${values[t.asks]}. ככה גם אצלך`,
      },
    ][step] ?? { name: "", text: "" }
  );
}

/** What is said now, and under it what one does next. Help shows where to look, and never a number that one has to find. */
export function riddleWords(s: RiddleState): { name: string; text: string } {
  const { task, values, ask, phase, hints, guess, known, example } = s;
  if (example) return exampleWords(example);
  const { one, asked } = both(task);
  const start = startOf(task);
  if (phase === "done") return { name: `✓ ${asked.the} שווה ${values[task.asks]}`, text: "הלוח נפתח" };
  /** The line that doesn't come out with the number that was tried, and what comes out of it instead. */
  const tried = guess === null ? null : tryOut(task, values, guess);
  const off = tried?.sums.findIndex((sum, k) => sum !== sumOf(task, values, k)) ?? start;
  const fails = tried
    ? `צריך ${sumOf(task, values, off)}, אבל ${ltr(`${numbers(task, off, tried.values)} = ${tried.sums[off]}`)}`
    : "";
  if (ask.is === "start") {
    const help = [
      "בודקים כמה דברים שונים יש בכל שורה",
      "בשורה אחת יש רק דבר אחד",
      `זו השורה ${WHICH[start]}`,
    ][hints - 1];
    if (phase === "unsure")
      return { name: "בשורה הזאת יש שני דברים", text: help ?? "ועדיין לא יודעים אף אחד מהם" };
    return { name: "באיזו שורה מתחילים?", text: help ?? fails };
  }
  const then = `מה שיוצא שמים בשורה ${WHICH[1 - start]}`;
  const help = (
    known
      ? [`בודקים כמה שווה ${one.one}`, then, `ואז רואים כמה חסר ל${asked.the.slice(1)}`]
      : ["באחת השורות יש רק דבר אחד", `מתחילים מהשורה ${WHICH[start]}`, then]
  )[hints - 1];
  if (phase === "unsure") return { name: `השורה ${WHICH[off as 0 | 1]} לא יוצאת`, text: help ?? fails };
  if (known)
    return {
      name: `✓ מתחילים בשורה ${WHICH[start]}`,
      text: help ?? `כמה שווה ${one.one}? וכמה ${asked.the}?`,
    };
  return { name: `כמה שווה ${asked.the}?`, text: help ?? (s.solved < SAYS ? "עומדים על המספר" : "") };
}
