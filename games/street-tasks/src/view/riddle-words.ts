import { type RiddleState, type RiddleTask, type Sign, startOf, sumOf, tryOut, type Values } from "../logic";
import { ltr } from "./sums";

/** For so many riddles it is also said what one does next. */
const SAYS = 3;
const THE: Readonly<Record<Sign, string>> = { cup: "הספל", cookie: "העוגייה" };
const WHICH = ["הראשונה", "השנייה"] as const;

/** The numbers of a line in their places, such as 10 + 10. */
const numbers = (t: RiddleTask, i: number, values: Values) =>
  (t.lines[i] ?? [0, 0]).flatMap((n, k) => Array(n).fill(`${values[k]}`)).join(" + ");

/** The way from the line that is enough by itself to the other one. */
function way({ task: t, values }: RiddleState): { first: string; after: string } {
  const at = startOf(t);
  const line = t.lines[at] ?? [0, 0];
  const k = line[0] ? 0 : 1;
  const the = THE[t.signs[k]];
  return {
    first: `${the}: ${ltr(`${sumOf(t, values, at)} : ${line[k]} = ${values[k]}`)}`,
    after: `שמים ${values[k]} במקום ${the} בשורה ${WHICH[1 - at]}`,
  };
}

/** What is said now, and under it what one does next. */
export function riddleWords(s: RiddleState): { name: string; text: string } {
  const { task, values, ask, phase, hints, guess, known } = s;
  const asked = THE[task.signs[task.asks]];
  const start = startOf(task);
  if (phase === "done") return { name: `✓ ${asked} שווה ${values[task.asks]}`, text: "הלוח נפתח" };
  const tried = guess === null ? null : tryOut(task, values, guess, known);
  /** The line that doesn't come out with the number that was tried, and what comes out of it instead. */
  const fails = () => {
    if (!tried) return "";
    const i = tried.sums.findIndex((sum, k) => sum !== sumOf(task, values, k));
    return `צריך ${sumOf(task, values, i)}, אבל ${ltr(`${numbers(task, i, tried.values)} = ${tried.sums[i]}`)}`;
  };
  if (ask.is === "start") {
    const help = [
      "בודקים כמה דברים שונים יש בכל שורה",
      "בשורה אחת יש רק דבר אחד",
      `זו השורה ${WHICH[start]}`,
    ][hints - 1];
    if (phase === "unsure")
      return { name: "בשורה הזאת יש שני דברים", text: help ?? "ועדיין לא יודעים אף אחד מהם" };
    return { name: "באיזו שורה מתחילים?", text: help ?? fails() };
  }
  const { first, after } = way(s);
  const help = (known ? [after, after, after] : ["מתחילים בשורה שיש בה רק דבר אחד", first, after])[hints - 1];
  if (phase === "unsure") return { name: `השורה ${WHICH[1 - start]} לא יוצאת`, text: help ?? fails() };
  if (known) return { name: `✓ ${first}`, text: help ?? `וכמה שווה ${asked}?` };
  return { name: `כמה שווה ${asked}?`, text: help ?? (s.solved < SAYS ? "עומדים על המספר" : "") };
}
