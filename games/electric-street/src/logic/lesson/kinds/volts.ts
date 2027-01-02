import { say } from "../../circuits";
import { amps, type Board, CELL, cellsOf, LETTERS, type Leaf, lamp, rest, run, swap } from "../board";
import { type KindOf, near } from "../exercise";
import { pushOf } from "./source";

/** What is the push of the whole row? */
const sum: KindOf = {
  stage: "volts",
  from: 0,
  make(d, level) {
    const many = d.whole(2, 4);
    const volts = Array.from({ length: many }, () => (level === 2 ? d.whole(1, 3) * CELL : CELL));
    const turned = volts.map(() => level > 0 && d.chance(30));
    const row = cellsOf(volts, turned);
    const board: Board = { cells: row, load: lamp("lamp") };
    const right = run(board).volts.lamp ?? 0;
    if (right < 0) return null;
    const plain = volts.reduce((a, b) => a + b, 0);
    const back = (plain - right) / 2;
    const numbers = near(
      d,
      right,
      [plain, volts[0] as number, right + CELL, right - CELL, many].filter((n) => n >= 0),
    );
    return {
      boards: [board],
      ask: "כמה וולט דוחפים את הזרם דרך הנורה?",
      choices: numbers.map((n) => ({
        id: String(n),
        name: `${n} וולט`,
        tells: n === right ? `מד המתח מראה ${right} וולט` : `מד המתח מראה ${right} וולט, ולא ${n}`,
      })),
      answer: String(right),
      because: back
        ? `${plain - back} וולט לכיוון אחד, ועוד ${back} וולט נגדם. נשארים ${right}`
        : `סוללות באותו כיוון מחברות את הדחיפות שלהן: ${volts.join(" ועוד ")} הם ${right}`,
      how: [
        "רושמים ליד כל סוללה כמה וולט יש לה",
        "מחברים את כל מי שפונות לאותו צד",
        "מי שהפוכה דוחפת נגד, ולכן מחסירים אותה",
      ],
    };
  },
};

/** How many cells does this lamp need? Too few and it is weak, too many and it burns. */
const fits: KindOf = {
  stage: "volts",
  from: 0,
  make(d, level) {
    const there = d.whole(1, 1 + level);
    // At the top one of those that are there pushes against the others.
    const back = level === 2 && there > 1 && d.chance(60) ? d.whole(0, there - 1) : -1;
    const push = (there - (back < 0 ? 0 : 2)) * CELL;
    const more = d.whole(1, 4);
    const wants = push + more * CELL;
    if (push < 0 || wants < CELL) return null;
    const own = d.pick([1, 2, 3, 6]);
    const row = (n: number) =>
      cellsOf(
        Array.from({ length: there + n }, () => CELL),
        Array.from({ length: there }, (_, i) => i === back),
      );
    const gap: Leaf = { id: "more", kind: "wire", mark: "?" };
    const board: Board = {
      cells: row(0),
      load: { row: d.mix([gap, lamp("lamp", own, { good: wants / own, most: (wants + 1) / own })]) },
    };
    const tried = [1, 2, 3, 4].map((n) => {
      // The cells that are added push the same way as the ones that are there.
      const after: Board = {
        cells: row(n),
        load: swap(board, { more: () => ({ id: "more", kind: "wire" }) }).load,
      };
      const moments = rest(after);
      const volts = push + n * CELL;
      const first = moments[0] as (typeof moments)[number];
      const well = moments.length === 1 && Math.abs(amps(first, "lamp") - wants / own) < 1e-6;
      return { n, after, well, volts, burns: moments.length > 1 };
    });
    const right = tried.filter((t) => t.well);
    if (right.length !== 1) return null;
    const keep = d.mix(tried.filter((t) => !t.well)).slice(0, 2);
    const answer = (right[0] as (typeof tried)[number]).n;
    return {
      boards: [board],
      ask: `הנורה צריכה ${wants} וולט. כמה סוללות של 3 וולט להוסיף?`,
      choices: tried
        .filter((t) => t.well || keep.includes(t))
        .map((t) => ({
          id: String(t.n),
          name: ["סוללה אחת", "שתי סוללות", "שלוש סוללות", "ארבע סוללות"][t.n - 1] as string,
          board: t.after,
          tells: t.well
            ? `יחד ${t.volts} וולט, והנורה מאירה בדיוק כמו שצריך`
            : t.burns
              ? `יחד ${t.volts} וולט: יותר מדי, והנורה נשרפת`
              : `יחד ${t.volts} וולט: מעט מדי, והאור חלש`,
        })),
      answer: String(answer),
      because:
        back < 0
          ? `כבר יש ${push} וולט. חסרים ${wants - push}, וכל סוללה מוסיפה 3`
          : `סוללה אחת הפוכה, ולכן יש רק ${push} וולט. חסרים ${wants - push}, וכל סוללה מוסיפה 3`,
      how: [
        "סופרים כמה וולט כבר יש",
        "מחסירים ממה שהנורה צריכה",
        "בודקים כמה סוללות של 3 וולט נותנות את מה שחסר",
      ],
    };
  },
};

/** The same lamp on three rows of cells. Which shines the most? */
const bright: KindOf = {
  stage: "volts",
  from: 0,
  make(d, level) {
    const boards = Array.from({ length: 3 }, (): Board => {
      const many = d.whole(1, 3 + Math.min(level, 1));
      return {
        cells: cellsOf(
          Array.from({ length: many }, () => CELL),
          Array.from({ length: many }, () => level > 0 && d.chance(35)),
        ),
        load: lamp("lamp"),
      };
    });
    const light = boards.map((b) => amps(run(b), "lamp"));
    if (new Set(light).size !== 3) return null;
    const least = level === 2 && d.chance(50);
    const best = least ? Math.min(...light) : Math.max(...light);
    const at = light.indexOf(best);
    const push = boards.map((b) => Math.abs(pushOf(b.cells)));
    const answer = LETTERS[at] as string;
    return {
      boards,
      ask: least
        ? "אותה נורה בשלושה מעגלים. איפה האור הכי חלש?"
        : "אותה נורה בשלושה מעגלים. איפה האור הכי חזק?",
      choices: boards.map((_, i) => ({
        id: LETTERS[i] as string,
        name: `מעגל ${LETTERS[i]}`,
        tells: push[i]
          ? `במעגל ${LETTERS[i]} דוחפים ${say(push[i] as number)} וולט`
          : `במעגל ${LETTERS[i]} הדחיפות מתבטלות, והנורה חשוכה`,
      })),
      answer,
      because: `אותה נורה, ולכן רק המתח קובע. במעגל ${answer} יש ${push[at]} וולט, ${least ? "הכי מעט" : "הכי הרבה"}`,
      how: [
        "בודקים שהנורות זהות, ואז רק המתח שונה",
        "בכל מעגל מחברים את הסוללות ומחסירים את ההפוכות",
        "ככל שהמתח גדול יותר, הזרם חזק יותר והאור חזק יותר",
      ],
    };
  },
};

export const volts = { sum, fits, bright };
