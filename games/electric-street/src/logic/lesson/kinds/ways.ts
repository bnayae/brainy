import { say } from "../../circuits";
import {
  amps,
  type Board,
  cells,
  DARK,
  LETTERS,
  lamp,
  meter,
  resistor,
  run,
  reads as shown,
  swap,
  type Tree,
} from "../board";
import type { Dice } from "../dice";
import { type KindOf, near } from "../exercise";

/** Identical lamps, one after another and side by side, in any way that can be drawn. */
function string(d: Dice, marks: readonly string[], row: boolean): Tree {
  if (marks.length === 1) return lamp(marks[0] as string, 3, { mark: marks[0] as string });
  const cut = d.whole(1, marks.length - 1);
  const parts = [marks.slice(0, cut), marks.slice(cut)].map((m) => string(d, m, !row));
  return row ? { row: parts } : { side: parts };
}
const many = (d: Dice, level: number) => (level === 0 ? d.whole(2, 3) : level === 1 ? 3 : d.whole(3, 5));
const counted = (n: number) => ["אף אחת", "אחת", "שתיים", "שלוש", "ארבע"][n] ?? String(n);

/** One lamp is taken out. How many go on shining? */
const out: KindOf = {
  stage: "ways",
  from: 0,
  make(d, level) {
    const marks = LETTERS.slice(0, many(d, level));
    const board: Board = { cells: cells(2), load: string(d, marks, d.chance(50)) };
    const gone = d.pick(marks);
    const gap = swap(board, { [gone]: (p) => ({ id: p.id, kind: "block", mark: gone }) });
    const after = run(gap);
    const left = marks.filter((m) => m !== gone && amps(after, m) > DARK);
    const dark = marks.filter((m) => m !== gone && !left.includes(m));
    const numbers = near(
      d,
      left.length,
      marks.map((_, i) => i),
    );
    const seen = left.length
      ? `${left.join(", ")} ${left.length === 1 ? "ממשיכה" : "ממשיכות"} להאיר${dark.length ? `, ו-${dark.join(", ")} ${dark.length === 1 ? "כבתה" : "כבו"}` : ""}`
      : "כולן כבו";
    return {
      boards: [board],
      ask: `מוציאים את נורה ${gone}. כמה נורות ימשיכו להאיר?`,
      choices: numbers.map((n) => ({ id: String(n), name: counted(n), board: gap, tells: seen })),
      answer: String(left.length),
      because: dark.length
        ? left.length
          ? `${seen}: ${dark.length === 1 ? "היא הייתה" : "הן היו"} על אותה דרך עם ${gone}, ולשאר יש דרך אחרת`
          : `כל הדרכים עוברות דרך ${gone}. בלעדיה אין שום דרך שלמה`
        : `לכל נורה אחרת יש דרך משלה אל הסוללה, שלא עוברת דרך ${gone}`,
      how: [
        "מוחקים במחשבה את הנורה שיצאה, ונשאר שם רווח",
        "מכל נורה אחרת מחפשים דרך אל הפלוס ודרך אל המינוס",
        "מי שיש לה דרך שלמה ממשיכה להאיר",
      ],
    };
  },
};

/** Identical lamps. Which of them shines the most, or are they all alike? */
const strong: KindOf = {
  stage: "ways",
  from: 0,
  make(d, level) {
    const marks = LETTERS.slice(0, level === 0 ? d.whole(2, 3) : d.whole(3, 3 + level));
    const board: Board = { cells: cells(2), load: string(d, marks, d.chance(60)) };
    const now = run(board);
    const light = marks.map((m) => amps(now, m));
    const best = Math.max(...light);
    const top = marks.filter((_, i) => best - (light[i] as number) < 1e-6);
    if (top.length !== 1 && top.length !== marks.length) return null;
    const even = top.length === marks.length;
    const answer = even ? "even" : (top[0] as string);
    const row = !("side" in board.load);
    // No more than four circles on the pavement.
    const offered = even
      ? marks.slice(0, 3)
      : [answer, ...d.mix(marks.filter((m) => m !== answer)).slice(0, 2)];
    return {
      boards: [board],
      ask: "כל הנורות זהות. מי מאירה הכי חזק?",
      choices: [
        ...marks
          .flatMap((m, i) => (offered.includes(m) ? [{ m, i }] : []))
          .map(({ m, i }) => ({
            id: m,
            name: `נורה ${m}`,
            tells: even
              ? "כולן מאירות באותה עוצמה"
              : m === answer
                ? `ב-${m} עובר הזרם החזק ביותר`
                : (light[i] as number) < best
                  ? `ב-${m} עובר פחות זרם מאשר ב-${answer}`
                  : `ב-${m} עובר זרם חזק`,
          })),
        {
          id: "even",
          name: "כולן שוות",
          tells: even ? "כולן מאירות באותה עוצמה" : `${answer} מאירה חזק מהשאר`,
        },
      ],
      answer,
      because: even
        ? row
          ? "כולן על אותה דרך, ולכן אותו זרם עובר בכולן. אף אחת לא לוקחת אותו לפני האחרות"
          : "לכל דרך יש אותה דחיפה ואותה התנגדות, ולכן אותו זרם"
        : amps(now, answer) > amps(now, "cell0") - 1e-6
          ? `כל הזרם עובר ב-${answer}. אחר כך הדרך מתפצלת, ובכל נורה אחרת עובר רק חלק ממנו`
          : `הדרך של ${answer} מתנגדת הכי פחות, כי אין עליה עוד נורות. לכן עובר בה הכי הרבה זרם`,
      how: [
        "מסמנים איפה הדרך מתפצלת ואיפה היא חוזרת ומתאחדת",
        "לפני הפיצול עובר כל הזרם, ובכל דרך רק חלק ממנו",
        "דרך עם יותר נורות בטור מקבלת פחות זרם",
      ],
    };
  },
};

/** What comes to a crossing also leaves it. */
const join: KindOf = {
  stage: "ways",
  from: 1,
  make(d, level) {
    const branches = level === 2 ? 3 : 2;
    const volts = d.whole(2, 4) * 3;
    const fits = [1, 2, 3, 4, 6, 9, 12].filter((r) => volts % r === 0);
    const branch = Array.from({ length: branches }, () => d.pick(fits));
    const load = (names: Record<string, string>): Tree => ({
      row: [
        meter("main", "א", names.main),
        {
          side: branch.map(
            (r, i): Tree => ({
              row: [meter(`b${i}`, LETTERS[i + 1] as string, names[`b${i}`]), resistor(`r${i}`, r)],
            }),
          ),
        },
      ],
    });
    const now = run({ cells: cells(volts / 3), load: load({}) });
    const ids = ["main", ...branch.map((_, i) => `b${i}`)];
    const reads = Object.fromEntries(ids.map((id) => [id, amps(now, id)]));
    const ask = d.pick(ids);
    const right = reads[ask] as number;
    const parts = branch.map((_, i) => reads[`b${i}`] as number);
    const main = reads.main as number;
    const names = Object.fromEntries(
      ids.map((id) => [id, id === ask ? "?" : (say(reads[id] as number) ?? "")]),
    );
    const numbers = near(
      d,
      right,
      [main, ...parts, right + 1, right - 1, main + right].filter((n) => n > 0 && say(n)),
    );
    const mark = LETTERS[ids.indexOf(ask)];
    const others = parts.filter((_, i) => `b${i}` !== ask);
    return {
      boards: [{ cells: cells(volts / 3), load: load(names) }],
      after: shown({ cells: cells(volts / 3), load: load(names) }),
      ask: `מה יראה מד ${mark}?`,
      choices: numbers.map((n) => ({
        id: String(n),
        name: `${say(n)} אמפר`,
        tells: `מד ${mark} מראה ${say(right)} אמפר`,
      })),
      answer: String(right),
      because:
        ask === "main"
          ? `כל הדרכים מתאחדות במד א: ${parts.map(say).join(" ועוד ")} הם ${say(right)}`
          : `מה שנכנס לפיצול גם יוצא ממנו: ${say(main)} פחות ${others.map(say).join(" ופחות ")} הם ${say(right)}`,
      how: [
        "מוצאים את המקום שבו הדרך מתפצלת",
        "כל מה שנכנס לפיצול חייב לצאת ממנו",
        "מחברים את הדרכים, או מחסירים מהזרם הראשי את מה שכבר ידוע",
      ],
    };
  },
};

export const ways = { out, strong, join };
