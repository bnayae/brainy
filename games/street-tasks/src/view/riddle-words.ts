import { bothOf, type RiddleState, type RiddleTask, type Sign, startOf, sumOf, tryOut } from "../logic";

/** For so many tasks it is also said what one does next. */
const SAYS = 3;
const THE: Readonly<Record<Sign, string>> = {
  cup: "הספל",
  cookie: "העוגייה",
  cone: "הגלידה",
  x: "x",
  y: "y",
};
/** So that a sum reads from left to right inside Hebrew. */
const ltr = (text: string) => `\u2066${text}\u2069`;
const the = (sign: Sign) => (THE[sign].length > 1 ? THE[sign] : ltr(THE[sign]));

/** The numbers of a line in their places, such as 10 + 10. */
function numbers(t: RiddleTask, i: number, values: readonly (number | null)[]): string {
  const all: [sign: number, value: number][] = [];
  (t.lines[i] ?? [0, 0]).forEach((n, k) => {
    for (let q = 0; q < Math.abs(n); q++) all.push([Math.sign(n), values[k] ?? 0]);
  });
  all.sort((a, b) => b[0] - a[0]);
  return all.map(([s, v], k) => (k ? ` ${s < 0 ? "−" : "+"} ${v}` : `${v}`)).join("");
}
const WHICH = ["הראשונה", "השנייה"] as const;

/** The way from the line that is enough by itself to the other one. */
function way(t: RiddleTask): { first: string; after: string } {
  const at = startOf(t);
  const line = t.lines[at] ?? [0, 0];
  const k = line[0] ? 0 : 1;
  const n = Math.abs(line[k]);
  return {
    first: `${the(t.signs[k])}: ${ltr(`${sumOf(t, at)} : ${n} = ${t.values[k]}`)}`,
    after: `שמים ${t.values[k]} במקום ${the(t.signs[k])} בשורה ${WHICH[1 - at]}`,
  };
}

/** What is said now, and under it what one does next. */
export function riddleWords(s: RiddleState): { name: string; text: string } {
  const { task, ask, phase, hints, chosen } = s;
  const known = s.solved >= SAYS;
  const asked = task.signs[task.asks];
  const both = startOf(task) < 0;
  if (phase === "done") {
    if (both) return { name: `✓ ${ltr(`2x = ${bothOf(task)}`)}`, text: `${ltr("y")} נוסף ויורד, ונעלם` };
    return { name: `✓ מתחילים בשורה ${WHICH[startOf(task)] ?? ""}`, text: way(task).first };
  }
  if (ask.is === "value") {
    const help = both
      ? [
          "מחברים את שתי השורות, צד עם צד",
          `${ltr("y")} נוסף ויורד, ונשאר ${ltr(`2x = ${bothOf(task)}`)}`,
          `${ltr(`x = ${task.values[0]}`)}. שמים אותו בשורה הראשונה`,
        ]
      : ["מתחילים בשורה שיש בה רק דבר אחד", way(task).first, way(task).after];
    if (phase === "unsure" && chosen !== null) {
      const { values, sums } = tryOut(task, ask.of[chosen] ?? 0);
      const i = sums.findIndex((sum, k) => sum !== null && sum !== sumOf(task, k));
      return {
        name: `השורה ${WHICH[i] ?? ""} לא יוצאת`,
        text: help[hints - 1] || `${ltr(`${numbers(task, i, values)} = ${sums[i]}`)}, ולא ${sumOf(task, i)}`,
      };
    }
    return { name: `כמה שווה ${the(asked)}?`, text: help[hints - 1] || (known ? "" : "עומדים על המספר") };
  }
  if (ask.is === "start") {
    const help = [
      "בודקים כמה דברים שונים יש בכל שורה",
      "בשורה אחת יש רק דבר אחד",
      `זו השורה ${WHICH[startOf(task)] ?? ""}`,
    ][hints - 1];
    if (phase === "unsure")
      return { name: "בשורה הזאת יש שני דברים", text: help || "ועדיין לא יודעים אף אחד מהם" };
    return {
      name: `✓ ${task.values[task.asks]}. באיזו שורה מתחילים?`,
      text: help || (known ? "" : "עומדים על השורה"),
    };
  }
  const help = [
    `${ltr("x")} ועוד ${ltr("x")} זה ${ltr("2x")}`,
    `${ltr("y")} נוסף בשורה אחת ויורד בשנייה`,
    `${ltr(`${sumOf(task, 0)} + ${sumOf(task, 1)} = ${bothOf(task)}`)}`,
  ][hints - 1];
  if (phase === "unsure")
    return ask.of[chosen ?? -1] === "once"
      ? { name: `יש כאן ${ltr("x")} בכל שורה`, text: help || `אז כמה פעמים ${ltr("x")} יחד?` }
      : { name: `${ltr("y")} נוסף ויורד`, text: help || "אז מה נשאר?" };
  return {
    name: `✓ ${task.values[task.asks]}. מה יוצא משתי השורות יחד?`,
    text: help || (known ? "" : "מחברים צד עם צד"),
  };
}
