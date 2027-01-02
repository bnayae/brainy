import { type Board, CELL, cellsOf, LETTERS, type Leaf, lamp, run, swap } from "../board";
import { type KindOf, near } from "../exercise";

const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
/** What the row pushes with, when the cells that are turned push against the others. */
export const pushOf = (row: readonly Leaf[]) =>
  sum(row.map((c) => (c.kind === "cell" ? (c.turned ? -c.volts : c.volts) : 0)));

const COUNT = ["אין סוללה", "סוללה אחת", "שתי סוללות", "שלוש סוללות", "ארבע סוללות", "חמש סוללות"] as const;
const many = (n: number) => COUNT[n] as string;
const push = (n: number) => (n === 1 ? "דוחפת" : "דוחפות");
/** Volts are met only later. Until then the cells are all alike, and one counts how many push to each side. */
const sides = (row: readonly Leaf[]) => {
  const back = row.filter((c) => c.turned).length;
  return [row.length - back, back] as const;
};

/** Which way does it flow, or do the cells hold each other back? */
const way: KindOf = {
  stage: "source",
  from: 0,
  make(d, level) {
    const length = level === 0 ? d.whole(1, 2) : level === 1 ? 3 : d.whole(4, 5);
    const row = cellsOf(
      Array.from({ length }, () => CELL),
      Array.from({ length }, () => d.chance(45)),
    );
    const board: Board = {
      cells: row,
      load: {
        row: [{ id: "in", kind: "wire", mark: "א" }, lamp("lamp"), { id: "out", kind: "wire", mark: "ב" }],
      },
    };
    const now = run(board).amps.lamp ?? 0;
    const answer = now > 1e-6 ? "ab" : now < -1e-6 ? "ba" : "none";
    const [most, least] = [Math.max(...sides(row)), Math.min(...sides(row))];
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
        length === 1
          ? "הזרם יוצא מהפלוס, עובר בנורה וחוזר אל המינוס"
          : answer === "none"
            ? `${many(most)} ${push(most)} לצד אחד, ו${many(least)} לצד השני. הן מבטלות זו את זו`
            : least
              ? `${many(most)} ${push(most)} לצד אחד, ורק ${many(least)} נגדן. הצד החזק קובע`
              : "כל הסוללות פונות לאותו צד ודוחפות יחד",
      how: [
        "מסתכלים לאן פונה הפלוס של כל סוללה, הקו הארוך",
        "סופרים כמה סוללות דוחפות לכל צד",
        "הצד שיש בו יותר קובע את הכיוון. אם הם שווים, אין זרם",
      ],
    };
  },
};

/** Which one is the wrong way round? At the top: how few have to be turned. */
const turn: KindOf = {
  stage: "source",
  from: 0,
  make(d, level) {
    const length = level === 0 ? 3 : d.whole(3, 5);
    const back = new Set(
      d.mix(Array.from({ length }, (_, i) => i)).slice(0, level === 2 ? d.whole(1, length - 1) : 1),
    );
    const row = cellsOf(
      Array.from({ length }, () => CELL),
      Array.from({ length }, (_, i) => back.has(i)),
    ).map((c, i) => ({ ...c, mark: LETTERS[i] as string }));
    const board: Board = { cells: row, load: lamp("lamp") };
    const flip = (ids: readonly string[]) =>
      swap(board, Object.fromEntries(ids.map((id) => [id, (p: Leaf) => ({ ...p, turned: !p.turned })])));
    const light = (b: Board) => Math.abs(run(b).volts.lamp ?? 0);
    if (level === 2) {
      // Those that are fewer are turned, whichever way they look.
      const [there, away] = sides(row);
      const few = row.filter((c) => !!c.turned === away <= there);
      const after = flip(few.map((c) => c.id));
      if (light(after) !== length * CELL) return null;
      const numbers = near(
        d,
        few.length,
        Array.from({ length: length - 1 }, (_, i) => i + 1),
      );
      const names = few.map((c) => c.mark).join(", ");
      return {
        boards: [board],
        ask: "כמה סוללות לפחות צריך להפוך, כדי שכולן ידחפו יחד?",
        choices: numbers.map((n) => ({
          id: String(n),
          name: many(n),
          board: n === few.length ? after : undefined,
          tells:
            n === few.length
              ? `הופכים את ${names}, וכולן דוחפות יחד`
              : n < few.length
                ? `גם אחרי שהופכים ${many(n)} עוד נשארת סוללה שפונה אחרת מהשאר`
                : "אפשר גם בפחות",
        })),
        answer: String(few.length),
        because: `${many(Math.max(there, away))} פונות לצד אחד ו${many(few.length)} לצד השני. הופכים את המעטות: ${names}`,
        how: [
          "מסתכלים לאן פונה הקו הארוך של כל סוללה",
          "סופרים כמה פונות לכל צד",
          "קל יותר להפוך את הקבוצה הקטנה. לא משנה לאן כולן פונות, רק שיפנו יחד",
        ],
      };
    }
    const tried = row.map((c) => {
      const after = flip([c.id]);
      const [a, b] = sides(after.cells);
      return { mark: c.mark, board: after, light: light(after), most: Math.max(a, b), least: Math.min(a, b) };
    });
    const best = Math.max(...tried.map((t) => t.light));
    const right = tried.filter((t) => t.light === best);
    if (right.length !== 1) return null;
    const answer = (right[0] as (typeof tried)[number]).mark;
    return {
      boards: [board],
      ask: "איזו סוללה כדאי להפוך, כדי שהנורה תאיר הכי חזק?",
      choices: tried.map((t) => ({
        id: t.mark,
        name: t.mark,
        board: t.board,
        tells: !t.light
          ? "עכשיו הדחיפות מבטלות זו את זו, והנורה חשוכה"
          : t.least
            ? `עכשיו ${many(t.most)} ${push(t.most)} לצד אחד ו${many(t.least)} נגדן`
            : `עכשיו ${many(t.most)} ${push(t.most)} יחד`,
      })),
      answer,
      because: `רק ${answer} דחפה נגד האחרות. אחרי שהופכים אותה, כולן דוחפות יחד`,
      how: ["מסמנים לאן פונה הפלוס של כל סוללה", "מחפשים מי דוחפת נגד הרוב", "הופכים אותה, וכולן דוחפות יחד"],
    };
  },
};

export const source = { way, turn };
