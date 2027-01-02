import { SHORT, say } from "../../circuits";
import {
  amps,
  type Board,
  CELL,
  cells,
  DARK,
  fuse,
  LETTERS,
  type Leaf,
  lamp,
  run,
  swap,
  type Tree,
} from "../board";
import type { Dice } from "../dice";
import type { KindOf } from "../exercise";

const maybe = (mark: string): Leaf => ({ id: `w${mark}`, kind: "block", as: "maybe", mark });
const beside = (t: Tree, mark: string): Tree => ({ side: [t, maybe(mark)] });

/** Three wires wait to be joined. One of them would let the whole current past the lamps. */
const bypass: KindOf = {
  stage: "fuse",
  from: 0,
  make(d, level) {
    const [x, y, z] = d.mix(["א", "ב", "ג"]) as [string, string, string];
    const at = (i: number): Leaf => lamp(`lamp${i}`, 3);
    const some = (i: number): Tree => (level === 2 && d.chance(50) ? { side: [at(i), at(i + 5)] } : at(i));
    // Either a wire round everything, or one round the last thing that still holds the current back.
    const load: Tree =
      level > 0 && d.chance(45)
        ? {
            row: [
              { side: [at(0), { id: "there", kind: "wire" }] },
              ...d.mix([beside(some(1), x), beside({ id: "plain", kind: "wire" }, y)]),
            ],
          }
        : beside({ row: [beside(some(0), x), ...d.mix([beside(some(1), y), ...(level ? [at(2)] : [])])] }, z);
    const board: Board = { cells: cells(2), load };
    if (run(board).short) return null;
    const marks = ["א", "ב", "ג"].filter((m) => JSON.stringify(load).includes(`"w${m}"`));
    const lamps = (b: Board) => {
      const now = run(b);
      return ["lamp0", "lamp1", "lamp2", "lamp5", "lamp6"].filter((id) => amps(now, id) > DARK).length;
    };
    const before = lamps(board);
    const tried = marks.map((m) => {
      const after = swap(board, {
        [`w${m}`]: ({ id, mark }) => ({ id, kind: "wire", mark: mark as string }),
      });
      return { m, after, short: run(after).short, lit: lamps(after) };
    });
    const right = tried.filter((t) => t.short);
    if (right.length !== 1) return null;
    const answer = (right[0] as (typeof tried)[number]).m;
    return {
      boards: [board],
      ask: "איזה חוט אסור לחבר, כי הוא יוצר קצר?",
      choices: tried.map((t) => ({
        id: t.m,
        name: `חוט ${t.m}`,
        board: t.after,
        tells: t.short
          ? `חוט ${t.m} מחבר את הפלוס ישר אל המינוס. הזרם ענק, והכול מתחמם`
          : t.lit < before
            ? `חוט ${t.m} מכבה נורה, אבל לזרם עדיין יש התנגדות בדרך`
            : `חוט ${t.m} לא עוקף שום דבר`,
      })),
      answer,
      because: `עם חוט ${answer} יש דרך מהפלוס אל המינוס שאין עליה שום התנגדות, וכמעט כל הזרם הולך בה`,
      how: [
        "מוסיפים במחשבה את החוט",
        "מחפשים דרך מהפלוס אל המינוס שלא עוברת באף נורה",
        "אם יש כזאת, זה קצר: מעגל סגור כמעט בלי התנגדות",
      ],
    };
  },
};

const SIZES = [1, 2, 3, 5, 8, 10, 13, 16] as const;
const branches = (d: Dice, many: number) => {
  const volts = d.whole(1, 3) * CELL;
  const fits = [1, 2, 3, 6, 9].filter((r) => volts % r === 0);
  const ohms = Array.from({ length: many }, () => d.pick(fits));
  return { volts, load: { side: ohms.map((r, i) => lamp(`lamp${i}`, r)) } as Tree };
};
/** The fuse has to bear what always flows, and hardly more than that. */
const size: KindOf = {
  stage: "fuse",
  from: 0,
  make(d, level) {
    const { volts, load } = branches(d, 1 + Math.min(level, 2) + d.whole(0, 1));
    const board: Board = { cells: cells(volts / CELL), load: { row: [fuse("fuse", "?"), load] } };
    const i = Math.round(amps(run(board), "fuse") * 1e6) / 1e6;
    const right = SIZES.find((s) => s > i);
    const less = SIZES.filter((s) => s < i).at(-1);
    const more = SIZES.filter((s) => right && s > right && s >= i * 2).slice(0, 3);
    if (!right || !less || !more.length || !say(i)) return null;
    const big = d.pick(more);
    return {
      boards: [board],
      ask: `בדרך כלל עובר כאן זרם של ${say(i)} אמפר. איזה נתיך מתאים?`,
      choices: d.mix([less, right, big]).map((s) => ({
        id: String(s),
        name: `${s} אמפר`,
        // One that bears too much is seen only when something goes wrong: a lamp lets more through than the wires bear, and it doesn't cut.
        board: {
          ...swap(board, {
            fuse: (p) => ({ ...p, name: String(s) }),
            ...(s > right && {
              lamp0: (p: Leaf) => lamp(p.id, volts / ((right + s) / 2 - i + amps(run(board), p.id))),
            }),
          }),
          bears: right,
        },
        tells:
          s < i
            ? `נתיך של ${s} ניתך גם כשהכול תקין, והאור כבה`
            : s === right
              ? `נתיך של ${s} מחזיק ב-${say(i)}, וניתך מהר כשהזרם קופץ`
              : `נתיך של ${s} נותן לזרם חזק מדי לעבור, והחוטים מתחממים`,
      })),
      answer: String(right),
      because: `הנתיך צריך להחזיק את הזרם הרגיל, ${say(i)} אמפר, ולהיות הקרוב ביותר מעליו`,
      how: [
        "מוצאים כמה זרם עובר כשהכול תקין",
        "פוסלים נתיכים קטנים ממנו: הם ינתקו סתם",
        "מכל השאר לוקחים את הקטן ביותר",
      ],
    };
  },
};

/** One fuse for all the ways. Where does it cut the current, wherever it goes wrong? */
const place: KindOf = {
  stage: "fuse",
  from: 1,
  make(d, level) {
    const many = level === 2 ? 3 : 2;
    const marks = d.mix(LETTERS.slice(0, many + 1));
    const spot = (i: number): Leaf => ({ id: `s${i}`, kind: "wire", mark: marks[i] as string });
    const ways = Array.from({ length: many }, (_, i): Tree => ({ row: [spot(i + 1), lamp(`lamp${i}`, 3)] }));
    const board: Board = { cells: cells(2), load: { row: [spot(0), { side: ways }] } };
    // In each way in turn something goes wrong, and it is seen where too much flows.
    const wrong = ways.map((_, i) => run(swap(board, { [`lamp${i}`]: (p) => ({ id: p.id, kind: "wire" }) })));
    const tried = marks.map((m, i) => ({ m, cuts: wrong.filter((w) => amps(w, `s${i}`) > SHORT).length }));
    const right = tried.filter((t) => t.cuts === many);
    if (right.length !== 1) return null;
    const answer = (right[0] as (typeof tried)[number]).m;
    return {
      boards: [board],
      ask: "יש רק נתיך אחד. איפה הוא ישמור על כל המעגל?",
      choices: LETTERS.slice(0, many + 1).map((m) => ({
        id: m,
        name: `ב-${m}`,
        // Where it guards only one way, something goes wrong in another one, and the wires glow.
        board: swap(board, {
          [`s${marks.indexOf(m)}`]: (p) => fuse(p.id, "", m),
          ...(m !== answer && {
            [`lamp${(marks.indexOf(m) % many) as number}`]: (p: Leaf) => ({ id: p.id, kind: "wire" }),
          }),
        }),
        tells:
          m === answer
            ? `כל הזרם עובר ב-${m}, ולכן קצר בכל אחת מהדרכים יתיך את הנתיך`
            : `ב-${m} הוא שומר רק על הדרך הזאת. קצר בדרך אחרת לא עובר בו`,
      })),
      answer,
      because: `${answer} נמצא לפני הפיצול. כל הזרם עובר שם, וכשהנתיך ניתך הכול מתנתק`,
      how: [
        "מסמנים איפה הדרך מתפצלת",
        "שואלים: אם יהיה קצר בכל אחת מהדרכים, הזרם שלו יעבור כאן?",
        "המקום שכל הזרם עובר בו שומר על כולם",
      ],
    };
  },
};

export const fuses = { bypass, size, place };
