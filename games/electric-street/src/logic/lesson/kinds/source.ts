import { say } from "../../circuits";
import { type Board, CELL, cellsOf, LETTERS, type Leaf, lamp, run, swap } from "../board";
import type { KindOf } from "../exercise";

const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
/** What the row pushes with, when the cells that are turned push against the others. */
export const pushOf = (row: readonly Leaf[]) =>
  sum(row.map((c) => (c.kind === "cell" ? (c.turned ? -c.volts : c.volts) : 0)));

/** Which way does it flow, or do the cells hold each other back? */
const way: KindOf = {
  stage: "source",
  from: 0,
  make(d, level) {
    const many = level === 0 ? d.whole(1, 2) : level === 1 ? 3 : 4;
    const row = cellsOf(
      Array.from({ length: many }, () => (level === 2 ? d.pick([CELL, CELL, 2 * CELL]) : CELL)),
      Array.from({ length: many }, () => d.chance(45)),
    );
    const board: Board = {
      cells: row,
      load: {
        row: [{ id: "in", kind: "wire", mark: "א" }, lamp("lamp"), { id: "out", kind: "wire", mark: "ב" }],
      },
    };
    const now = run(board).amps.lamp ?? 0;
    const answer = now > 1e-6 ? "ab" : now < -1e-6 ? "ba" : "none";
    const [with_, against] = [
      sum(row.map((c) => (c.kind === "cell" && !c.turned ? c.volts : 0))),
      sum(row.map((c) => (c.kind === "cell" && c.turned ? c.volts : 0))),
    ];
    const seen =
      answer === "none"
        ? "הדחיפות שוות והפוכות, שום דבר לא זז והנורה חשוכה"
        : `הזרם עובר מ-${answer === "ab" ? "א ל-ב" : "ב ל-א"}`;
    return {
      boards: [board],
      ask: "לאן יזרום הזרם בנורה?",
      choices: [
        { id: "ab", name: "מ-א ל-ב", tells: seen },
        { id: "ba", name: "מ-ב ל-א", tells: seen },
        { id: "none", name: "לא יזרום", tells: seen },
      ],
      answer,
      because:
        many === 1
          ? "הזרם יוצא מהפלוס, עובר בנורה וחוזר אל המינוס"
          : answer === "none"
            ? `${with_} וולט לצד אחד ו-${against} וולט לצד השני: הדחיפות מבטלות זו את זו`
            : with_ && against
              ? `${Math.max(with_, against)} וולט לצד אחד ורק ${Math.min(with_, against)} לשני. הצד החזק קובע`
              : "כל הסוללות פונות לאותו צד ודוחפות יחד",
      how: [
        "מסתכלים לאן פונה הפלוס של כל סוללה, הקו הארוך",
        "מחברים את הדחיפות שלכל צד",
        "הצד שדוחף חזק יותר קובע את הכיוון. אם הם שווים, אין זרם",
      ],
    };
  },
};

/** Which one is the wrong way round? Turning it makes all of them push together. */
const turn: KindOf = {
  stage: "source",
  from: 0,
  make(d, level) {
    const many = level === 0 ? 3 : d.whole(3, 5);
    const volts = Array.from({ length: many }, () => (level === 2 ? d.pick([1, 2, 3]) * CELL : CELL));
    const odd = d.whole(0, many - 1);
    const other = level === 2 && d.chance(60) ? d.whole(0, many - 1) : odd;
    const row = cellsOf(
      volts,
      volts.map((_, i) => i === odd || i === other),
    ).map((c, i) => ({
      ...c,
      mark: LETTERS[i] as string,
    }));
    const board: Board = { cells: row, load: lamp("lamp") };
    const tried = row.map((c) => {
      const after = swap(board, { [c.id]: (p) => ({ ...p, turned: !p.turned }) });
      return { mark: c.mark, board: after, push: Math.abs(run(after).volts.lamp ?? 0) };
    });
    const most = Math.max(...tried.map((t) => t.push));
    const right = tried.filter((t) => t.push === most);
    const before = Math.abs(pushOf(row));
    if (right.length !== 1 || most <= before) return null;
    const answer = (right[0] as (typeof tried)[number]).mark;
    return {
      boards: [board],
      ask: "איזו סוללה כדאי להפוך, כדי שהנורה תאיר הכי חזק?",
      choices: tried.map((t) => ({
        id: t.mark,
        name: t.mark,
        board: t.board,
        tells: t.push
          ? `עכשיו נשארת דחיפה של ${say(t.push)} וולט`
          : "עכשיו הדחיפות מבטלות זו את זו, והנורה חשוכה",
      })),
      answer,
      because: `לפני כן נשארו ${before ? `${say(before)} וולט` : "0 וולט"}. כש-${answer} מצטרפת לאחרות יש ${say(most)}`,
      how: [
        "מסמנים לאן פונה הפלוס של כל סוללה",
        "מחפשים מי דוחפת נגד הרוב",
        level === 2 ? "אם יש כמה כאלה, הופכים את החזקה מביניהן" : "הופכים אותה, וכולן דוחפות יחד",
      ],
    };
  },
};

export const source = { way, turn };
