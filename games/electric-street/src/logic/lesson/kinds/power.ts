import type { Solution } from "../../circuits";
import { say } from "../../circuits";
import { amps, type Board, CELL, cells, LETTERS, type Leaf, lamp, meter, reads, run } from "../board";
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
/** Numbers stay calm: no lamp of more watts than that. */
const MOST = 72;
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
    if (!say(i) || !Number.isInteger(p) || p > MOST || (level < 2 && !Number.isInteger(i))) return null;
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
    const many = level < 2 ? 2 : 3;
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
    if (best > MOST || new Set(all.map((a) => a.p)).size !== many) return null;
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
      if (!Number.isInteger(p) || p > MOST) return null;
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

/**
 * Lamps beside each other, each on a way of its own to the same cells. The meter before them counts what the cells give, and with `tells`
 * the power of each stands beside it.
 */
const street = (many: number, lamps: number, ohms: number, tells = false): Board => {
  const name = tells ? { name: `${(many * CELL) ** 2 / ohms}W` } : {};
  const one = (i: number): Leaf => ({ ...lamp(i ? `lamp${i}` : "lamp", ohms), ...name });
  return reads({
    cells: cells(many),
    load: {
      row: [
        meter("all", ""),
        lamps === 1 ? one(0) : { side: Array.from({ length: lamps }, (_, i) => one(i)) },
      ],
    },
  });
};
/** The lamps that are known from the stage before, each with its cells, in calm numbers. One begins with the lamp of 3 ohms. */
const KNOWN = [
  { many: 2, ohms: 3 },
  { many: 1, ohms: 3 },
  { many: 2, ohms: 6 },
  { many: 2, ohms: 2 },
  { many: 4, ohms: 6 },
] as const;
const COUNT = ["", "פנס אחד", "שני פנסים", "שלושה פנסים", "ארבעה פנסים", "חמישה פנסים"] as const;
/**
 * One more street lamp, and one more: each on a way of its own to the same cells. The push on each of them stays as it was, and what the
 * cells give grows with each: one, two, three times. That is the sum that one makes before the street is lit.
 */
const adds: KindOf = {
  stage: "power",
  from: 0,
  first: true,
  make(d, level) {
    const { many, ohms } = d.pick(level ? KNOWN.slice(0, 3 + level) : KNOWN.slice(0, 2));
    const v = many * CELL;
    const lamps = level === 0 ? 2 : d.whole(2, level + 2);
    const before = street(many, lamps - 1, ohms);
    const after = street(many, lamps, ohms, true);
    const now = run(after);
    const i = amps(now, "lamp");
    const p = round(watts(now, "lamp"));
    if (!Number.isInteger(i) || !Number.isInteger(p)) return null;
    const how = [
      "לכל פנס דרך משלו אל אותן סוללות, ולכן המתח עליו לא משתנה",
      "אם המתח לא משתנה, גם הזרם וההספק של כל פנס לא משתנים",
      "מה שהסוללות נותנות הוא של כל הפנסים יחד, ולכן סופרים את כולם",
    ];
    const boards = [before];
    if (level === 0 && d.chance(40))
      return {
        boards,
        after,
        ask: "מוסיפים עוד פנס, עם דרך משלו. מה נשאר בדיוק כמו שהיה?",
        choices: d.mix([
          { id: "volts", name: "המתח על כל פנס", tells: `על כל פנס עדיין ${v} וולט` },
          {
            id: "amps",
            name: "הזרם מהסוללות",
            tells: `הזרם מהסוללות גדל, מ-${i} ל-${2 * i} אמפר`,
          },
          { id: "watts", name: "ההספק של כולם", tells: `ההספק של כולם גדל, מ-${p} ל-${2 * p} ואט` },
        ]),
        answer: "volts",
        because: `על כל פנס ${v} וולט, ולכן כל אחד מאיר כמו קודם. הזרם וההספק מהסוללות גדלו פי 2`,
        how,
      };
    if (level === 0) {
      const all = round(Math.abs(now.amps.cell0 ?? 0));
      return {
        boards,
        after,
        ask: `פנס אחד לוקח ${i} אמפר. מוסיפים עוד אחד כמוהו, עם דרך משלו. כמה אמפר נותנות הסוללות?`,
        choices: near(
          d,
          all,
          [i, i + 1, i * 3, i * i, v].filter((n) => n > 0),
        ).map((n) => ({
          id: String(n),
          name: `${n} אמפר`,
          tells:
            n === all ? `בכל דרך ${i}, ומהסוללות ${all}` : `בכל דרך ${i}. מהסוללות יוצאים ${all}, ולא ${n}`,
        })),
        answer: String(all),
        because: `${i} אמפר לכל פנס, פעמיים: ${all}. המתח על כל אחד נשאר ${v} וולט`,
        how,
      };
    }
    if (level === 2 && d.chance(50)) {
      const most = p * lamps + (p > 1 ? d.whole(0, p - 1) : 0);
      return {
        boards: [street(many, 1, ohms)],
        after,
        ask: `הסוללות נותנות עד ${most} ואט, וכל פנס לוקח ${p}. כמה פנסים יאירו יחד?`,
        choices: near(
          d,
          lamps,
          [1, lamps - 1, lamps + 1, lamps + 2].filter((n) => n > 0 && n < COUNT.length),
        ).map((n) => ({
          id: String(n),
          name: COUNT[n] as string,
          tells:
            n > lamps
              ? `${COUNT[n]} צריכים ${n * p} ואט. זה יותר מ-${most}`
              : n < lamps
                ? `${COUNT[n]} לוקחים ${n * p} ואט. נשאר מקום לעוד אחד`
                : `${COUNT[n]} לוקחים ${n * p} ואט, ועוד אחד כבר לא ייכנס`,
        })),
        answer: String(lamps),
        because: `${lamps} כפול ${p} הם ${lamps * p} ואט. עוד פנס היה צריך ${(lamps + 1) * p}, יותר מ-${most}`,
        how: [
          "כל פנס מוסיף את אותו הספק",
          "מוסיפים פנס אחרי פנס וסופרים ואטים",
          "עוצרים לפני שעוברים את מה שיש",
        ],
      };
    }
    const all = p * lamps;
    return {
      boards,
      after,
      ask: `${v} וולט, ובכל פנס ${i} אמפר. מה ההספק של ${COUNT[lamps]} יחד?`,
      choices: near(
        d,
        all,
        [p, v + i, all + p, v * lamps, i * lamps, all + v].filter((n) => n > 0),
      ).map((n) => ({
        id: String(n),
        name: `${n} ואט`,
        tells: n === all ? `מד ההספק מראה ${all} ואט` : `מד ההספק מראה ${all} ואט, ולא ${n}`,
      })),
      answer: String(all),
      because: `פנס אחד: ${v} כפול ${i} הם ${p} ואט. ${COUNT[lamps]}: ${lamps} כפול ${p} הם ${all}`,
      how: ["מוצאים קודם את ההספק של פנס אחד: מתח כפול זרם", ...how.slice(1)],
    };
  },
};

export const power = { adds, rate, more, energy };
