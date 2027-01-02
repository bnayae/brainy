import type { Solution } from "../../circuits";
import { say } from "../../circuits";
import { amps, type Board, CELL, cells, LETTERS, lamp, run } from "../board";
import { type KindOf, near } from "../exercise";

/** What a part turns into light and heat in every second, in watts. */
export const watts = (now: Solution, id: string) => Math.abs((now.amps[id] ?? 0) * (now.volts[id] ?? 0));
const one = (many: number, ohms: number, name?: string): Board => ({
  cells: cells(many),
  load: { ...lamp("lamp", ohms), ...(name && { name }) },
});
/** What is written at a lamp: its amps, or at the top only its ohms, and then the amps have to be found first. */
const sign = (many: number, ohms: number, level: number) =>
  level < 2 ? `${say((many * CELL) / ohms)}A` : `${ohms}Ω`;
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Volts and amps together say how much light and heat comes out in a second. */
const rate: KindOf = {
  stage: "power",
  from: 0,
  make(d, level) {
    const many = d.whole(1, 4);
    const v = many * CELL;
    const ohms = d.pick([1, 2, 3, 4, 6, 9, 12]);
    const board = one(many, ohms, sign(many, ohms, level));
    const now = run(board);
    const [i, p] = [amps(now, "lamp"), round(watts(now, "lamp"))];
    if (!say(i) || !Number.isInteger(p) || (level < 2 && !Number.isInteger(i))) return null;
    const known = level === 2;
    const numbers = near(
      d,
      p,
      [v + i, v, i, v * ohms, p * 2, p + v, v / i].filter((n) => n > 0 && say(n)),
    );
    return {
      boards: [board],
      ask: known
        ? `${v} וולט על נורה של ${ohms} אוהם. מה ההספק שלה?`
        : `${v} וולט, ועובר זרם של ${say(i)} אמפר. מה ההספק של הנורה?`,
      choices: numbers.map((n) => ({
        id: String(n),
        name: `${say(n)} ואט`,
        tells: n === p ? `מד ההספק מראה ${p} ואט` : `מד ההספק מראה ${p} ואט, ולא ${say(n)}`,
      })),
      answer: String(p),
      because: known
        ? `${v} חלקי ${ohms} הם ${say(i)} אמפר. ${v} כפול ${say(i)} הם ${p} ואט`
        : `הספק הוא מתח כפול זרם: ${v} כפול ${say(i)} הם ${p} ואט`,
      how: [
        ...(known ? ["קודם מוצאים את הזרם: מתח חלקי התנגדות"] : []),
        "הספק אומר כמה אור וחום יוצאים בכל שנייה",
        "כופלים את המתח בזרם",
      ],
    };
  },
};

/** The most volts are not always the most power. */
const more: KindOf = {
  stage: "power",
  from: 0,
  make(d, level) {
    const many = level === 0 ? 2 : 3;
    const lamps = Array.from({ length: many }, () => ({
      cells: d.whole(1, 4),
      ohms: d.pick([1, 2, 3, 4, 6, 9, 12]),
    }));
    const boards = lamps.map((l) => one(l.cells, l.ohms, sign(l.cells, l.ohms, level)));
    const all = boards.map((b) => {
      const now = run(b);
      return { v: round(Math.abs(now.volts.lamp ?? 0)), i: amps(now, "lamp"), p: round(watts(now, "lamp")) };
    });
    if (all.some((a) => !say(a.i) || !say(a.p) || (level === 0 && !Number.isInteger(a.i)))) return null;
    const best = Math.max(...all.map((a) => a.p));
    if (new Set(all.map((a) => a.p)).size !== many) return null;
    const at = all.findIndex((a) => a.p === best);
    const volts = Math.max(...all.map((a) => a.v));
    // Most of the time whoever looks only at the volts is led astray.
    if (all[at]?.v === volts && d.chance(75)) return null;
    const answer = LETTERS[at] as string;
    const say_ = (a: (typeof all)[number]) => `${a.v} כפול ${say(a.i)} הם ${say(a.p)} ואט`;
    return {
      boards,
      ask: "באיזה מעגל יוצאים הכי הרבה אור וחום בכל שנייה?",
      choices: all.map((a, i) => ({
        id: LETTERS[i] as string,
        name: `מעגל ${LETTERS[i]}`,
        tells: `במעגל ${LETTERS[i]}: ${say_(a)}`,
      })),
      answer,
      because: `במעגל ${answer}: ${say_(all[at] as (typeof all)[number])}, יותר מבאחרים. צריך גם מתח וגם זרם`,
      how: ["בכל מעגל מוצאים את המתח ואת הזרם", "כופלים אותם זה בזה", "משווים את התוצאות, ולא רק את המתחים"],
    };
  },
};

/** Power, and how long it goes on: that is the energy that the cells give. */
const energy: KindOf = {
  stage: "power",
  from: 1,
  make(d, level) {
    if (level === 1 || d.chance(40)) {
      const many = d.whole(1, 4);
      const ohms = d.pick([1, 2, 3, 6, 9]);
      const board = one(many, ohms, `${(many * CELL) ** 2 / ohms}W`);
      const p = round(watts(run(board), "lamp"));
      const s = d.pick([2, 5, 10, 20, 60]);
      if (!Number.isInteger(p)) return null;
      const right = p * s;
      const numbers = near(
        d,
        right,
        [p + s, p, right * 2, right + p, right / 2, right * 10].filter((n) => Number.isInteger(n)),
      );
      return {
        boards: [board],
        ask: `הנורה היא של ${p} ואט, ומאירה ${s} שניות. כמה אנרגיה לקחה מהסוללות?`,
        choices: numbers.map((n) => ({
          id: String(n),
          name: `${n} ג'ול`,
          tells: `${p} ג'ול בכל שנייה, במשך ${s} שניות: ${right} ג'ול`,
        })),
        answer: String(right),
        because: `ואט אחד הוא ג'ול אחד בכל שנייה. ${p} כפול ${s} הם ${right}`,
        how: ["הספק אומר כמה ג'ולים יוצאים בכל שנייה", "סופרים כמה שניות האור דלק", "כופלים זה בזה"],
      };
    }
    const lamps = Array.from({ length: 3 }, () => ({ p: d.whole(1, 12), h: d.whole(1, 10) }));
    const uses = lamps.map((l) => l.p * l.h);
    const best = Math.max(...uses);
    const at = uses.indexOf(best);
    if (new Set(uses).size !== 3 || new Set(lamps.map((l) => l.p)).size !== 3) return null;
    if (lamps[at]?.p === Math.max(...lamps.map((l) => l.p)) && d.chance(70)) return null;
    const answer = LETTERS[at] as string;
    return {
      // A lamp of p watts at 6 volts.
      boards: lamps.map((l) => one(2, 36 / l.p, `${l.p}W`)),
      ask: `א: ${lamps
        .map((l) => `${l.p} ואט, ${l.h} שעות`)
        .join("; ב: ")
        .replace(/; ב: ([^;]+); ב: /, "; ב: $1; ג: ")}. מי תיקח הכי הרבה אנרגיה?`,
      choices: lamps.map((l, i) => ({
        id: LETTERS[i] as string,
        name: `נורה ${LETTERS[i]}`,
        tells: `${l.p} כפול ${l.h} הם ${uses[i]}`,
      })),
      answer,
      because: `נורה ${answer}: ${lamps[at]?.p} כפול ${lamps[at]?.h} הם ${best}. ${lamps[at]?.p === Math.max(...lamps.map((l) => l.p)) ? "ההספק והזמן יחד קובעים" : "גם נורה חלשה לוקחת הרבה, אם היא דולקת זמן רב"}`,
      how: ["כופלים את ההספק במספר השעות", "עושים זאת לכל נורה", "משווים את התוצאות, ולא רק את ההספקים"],
    };
  },
};

export const power = { rate, more, energy };
