import { say } from "../../circuits";
import {
  amps,
  type Board,
  CELL,
  cells,
  type Leaf,
  lamp,
  resistor,
  rest,
  run,
  swap,
  type Tree,
} from "../board";
import { type KindOf, near } from "../exercise";

/** Two of volts, ohms and amps are known. What is the third? */
const third: KindOf = {
  stage: "law",
  from: 0,
  make(d, level) {
    const many = d.whole(1, 4);
    const v = many * CELL;
    const parts = level === 0 ? 1 : 2;
    const side = level === 2 && d.chance(50);
    const one = d.pick([1, 2, 3, 4, 6]);
    const list = side ? [one, one] : Array.from({ length: parts }, () => d.pick([1, 2, 3, 4, 6]));
    const rs = list.map((r, i) => resistor(`r${i}`, r));
    const load: Tree = side ? { side: rs } : { row: rs };
    const board: Board = { cells: cells(many), load };
    const i = amps(run(board), "cell0");
    const whole = v / i;
    if (!Number.isInteger(Math.round(i * 2 * 1e6) / 1e6) || !say(i) || !say(whole)) return null;
    if (level === 0 && !Number.isInteger(i)) return null;
    const ask = d.pick(level === 0 ? (["i", "v", "r"] as const) : (["i", "v"] as const));
    const right = ask === "i" ? i : ask === "v" ? v : whole;
    const unit = { i: "אמפר", v: "וולט", r: "אוהם" }[ask];
    const [I, V, R] = [say(i), say(v), say(whole)] as [string, string, string];
    const wrong = [
      v * whole,
      v / whole,
      v + whole,
      Math.abs(v - whole),
      i * v,
      i + whole,
      i,
      v,
      whole,
      right * 2,
      right / 2,
    ];
    const numbers = near(
      d,
      right,
      wrong.filter((n) => n > 0 && n <= 72 && say(n) && (Number.isInteger(n) || !Number.isInteger(right))),
    );
    const total =
      parts === 1 ? "" : side ? `שני נגדים שווים זה לצד זה הם כמו ${R} אוהם. ` : `יחד ${R} אוהם. `;
    const sum =
      ask === "i"
        ? `${V} חלקי ${R} הם ${I} אמפר`
        : ask === "v"
          ? `${I} כפול ${R} הם ${V} וולט`
          : `${V} חלקי ${I} הם ${R} אוהם`;
    return {
      // What is asked about isn't written on the wall.
      boards: [
        ask === "v"
          ? { ...board, cells: [{ id: "cell0", kind: "cell", volts: v, name: "?" }] }
          : ask === "r"
            ? swap(board, { r0: (p): Leaf => ({ ...p, name: "?" }) })
            : board,
      ],
      after:
        ask === "v" ? { ...board, cells: [{ id: "cell0", kind: "cell", volts: v, name: `${V}V` }] } : board,
      ask:
        ask === "i"
          ? `${V} וולט דוחפים. כמה זרם יוצא מהסוללות?`
          : ask === "v"
            ? `יוצא זרם של ${I} אמפר. כמה וולט דוחפים?`
            : `${V} וולט דוחפים זרם של ${I} אמפר. כמה אוהם יש לנגד?`,
      choices: numbers.map((n) => ({
        id: String(n),
        name: `${say(n)} ${unit}`,
        tells: n === right ? `מודדים: ${say(right)} ${unit}` : `מודדים: ${say(right)} ${unit}, ולא ${say(n)}`,
      })),
      answer: String(right),
      because: `${total}${sum}`,
      how: [
        ...(parts === 1
          ? []
          : [side ? "שני נגדים שווים זה לצד זה: חצי מאחד" : "נגדים בטור: מחברים את האוהמים"]),
        "מתח שווה זרם כפול התנגדות",
        ask === "v" ? "כופלים את הזרם בהתנגדות" : `מחלקים את המתח ${ask === "i" ? "בהתנגדות" : "בזרם"}`,
        "בודקים: המספר הגיוני? יותר התנגדות נותנת פחות זרם",
      ],
    };
  },
};

/** The cells are too strong for the lamp. Which resistor guards it? */
const guard: KindOf = {
  stage: "law",
  from: 1,
  make(d) {
    const many = d.whole(2, 4);
    const v = many * CELL;
    const good = d.pick([1, 3 / 2, 2, 3]);
    const own = d.pick([2, 3, 6]);
    const r = v / good - own;
    if (!Number.isInteger(r) || r < 1) return null;
    const gap: Leaf = { id: "guard", kind: "block", mark: "?" };
    const board: Board = {
      cells: cells(many),
      load: {
        row: d.mix<Tree>([gap, { ...lamp("lamp", own, { good, most: good * 1.2 }), name: `${own}Ω` }]),
      },
    };
    const ohms = near(
      d,
      r,
      [r + own, r * 2, r + 3, r + 4, r - 1, r - 2, r - 3, Math.round(r / 2)].filter((n) => n > 0),
      2,
    );
    const tried = ohms.map((o) => {
      const after = swap(board, { guard: () => resistor("guard", o) });
      const moments = rest(after);
      const now = amps(moments[0] as (typeof moments)[number], "lamp");
      return { o, after, now, burns: moments.length > 1, well: Math.abs(now - good) < 1e-6 };
    });
    // One that is only a little off would be a matter of taste, and not of a sum.
    if (tried.some((t) => !t.well && (t.now > good ? !t.burns : t.now > good * 0.85))) return null;
    if (tried.filter((t) => t.well).length !== 1) return null;
    return {
      boards: [board],
      ask: `הנורה של ${own} אוהם צריכה ${say(good)} אמפר. איזה נגד ישמור עליה?`,
      choices: tried.map((t) => ({
        id: String(t.o),
        name: `${t.o} אוהם`,
        board: t.after,
        tells: t.well
          ? `עובר זרם של ${say(good)} אמפר, והנורה מאירה היטב`
          : t.burns
            ? "עובר זרם חזק מדי, והנורה נשרפת"
            : "עובר מעט זרם, והאור חלש",
      })),
      answer: String(r),
      because: `${v} וולט חלקי ${say(good)} אמפר הם ${r + own} אוהם. הנורה נותנת ${own}, והנגד משלים ${r}`,
      how: [
        "מחלקים את המתח בזרם שהנורה צריכה, ויודעים כמה אוהם דרושים בסך הכול",
        "מחסירים את האוהמים של הנורה עצמה",
        "מה שנשאר הוא הנגד",
      ],
    };
  },
};

export const law = { third, guard };
