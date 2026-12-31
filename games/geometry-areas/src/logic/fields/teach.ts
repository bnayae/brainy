import { type Cell, cellsOf } from "../floor";
import type { Mark } from "../marks";
import type { Beat, Demo, Reason } from "../teach";
import type { Stage } from "./course";
import { area, type Field, halves, roads, sown, trees } from "./field";
import type { FieldItem } from "./item";
import type { Fields } from "./session";

const whole = ({ w, h }: Field): Cell[] => cellsOf({ x: 0, y: 0, w, h });
/** Along the width, and then away from us, where that length is written. */
const along = ({ w }: Field): Mark => ({ lines: [{ from: [0, 0], to: [w, 0] }], side: "near" });
const away = ({ w, h, peak }: Field): Mark =>
  peak === undefined
    ? { lines: [{ from: [w, 0], to: [w, h] }], side: "right" }
    : { lines: [{ from: [0, 0], to: [0, h] }], side: "left" };
/** The bed that a road took from the width, or from the height. */
const took = (f: Field, where: "w" | "h"): Mark => {
  const { down = 0, across = 0, w } = f;
  return where === "w"
    ? { lines: [{ from: [down, 0], to: [down + 1, 0] }], side: "near" }
    : { lines: [{ from: [w, across], to: [w, across + 1] }], side: "right" };
};
/** The line of trees: it cuts the field, or each part of it, in two. */
const cut = (f: Field): Mark => ({ lines: trees(f), cut: true });
/** One for each number of a way to calculate. */
const marksOf = (f: Field, on: { w: boolean; h: boolean } = { w: false, h: false }): Mark[] => [
  along(f),
  ...(on.w ? [took(f, "w")] : []),
  away(f),
  ...(on.h ? [took(f, "h")] : []),
];
/** The number of a length, with one less where a road took it. */
const less = (n: number, on: boolean) => (on ? `(${n} − 1)` : `${n}`);
/** How the area is calculated, from the lengths that are written on the field. */
export const mathOf = ({ w, h, peak, down, across }: Field): string =>
  peak !== undefined
    ? `${w} × ${h} : 2`
    : `${less(w, down !== undefined)} × ${less(h, across !== undefined)}`;

/** Four fields that aren't in the pack, one for each stage. The numbers are easy, because only the way is new. */
const shown: Record<Stage, FieldItem> = {
  half: { use: "half", w: 5, h: 4, peak: 5 },
  road: { use: "road", w: 6, h: 3, down: 2 },
  cross: { use: "cross", w: 5, h: 6, down: 2, across: 3 },
  peak: { use: "peak", w: 4, h: 5, peak: 2 },
};
export function demo(stage: Stage): Demo<Fields> {
  const item = shown[stage];
  const { w, h } = item;
  const [all, n] = [w * h, area(item)];
  const rows: Beat<Fields> = {
    say: `קודם כל השדה: ${h} שורות של ${w} ערוגות.`,
    math: `${w} × ${h} = ${all}`,
    marks: marksOf(item),
    point: { cells: whole(item), whole: true },
  };
  const water = (say: string): Beat<Fields> => ({
    say,
    math: `${mathOf(item)} = ${n}`,
    go: "aim",
    send: n,
    point: { less: { w: item.down !== undefined, h: item.across !== undefined } },
  });
  if (stage === "half")
    return {
      item,
      beats: [
        { say: "משקים רק את החצי המסומן, שלפני העצים. כמה מנות מים הוא צריך?" },
        rows,
        {
          say: "עכשיו החצי השני מסתובב, ונוחת בדיוק על שלנו. שני החצאים שווים!",
          go: "fold",
          act: "fold",
        },
        { say: "לכן צריך רק חצי מכל השדה.", math: `${all} : 2 = ${n}`, marks: [null, cut(item)] },
        water(`מכוונים ${n} ומשקים. ככה מחשבים שטח של משולש: אורך כפול רוחב, חלקי 2.`),
      ],
    };
  if (stage === "peak") {
    const [a, b] = halves(item);
    return {
      item,
      beats: [
        { say: "עכשיו המשולש באמצע, ויש עצים משני הצדדים." },
        rows,
        {
          say: "קו מהקודקוד מחלק לשני מלבנים. בכל אחד חצי מסתובב, ונוחת בדיוק על החצי שלנו.",
          go: "fold",
          act: "fold",
        },
        {
          say: "מכל מלבן לקחנו חצי, אז גם המשולש כולו הוא חצי מהשדה.",
          math: a && b ? `${all} : 2 = ${n}` : undefined,
          marks: [null, cut(item)],
        },
        water("ככה מחשבים כל משולש: אורך הבסיס כפול הגובה, חלקי 2."),
      ],
    };
  }
  const { down, across } = roads(item);
  if (stage === "road")
    return {
      item,
      beats: [
        { say: "הטרקטור פתח דרך, ואותה לא משקים. כמה מנות מים צריך כל השאר?" },
        {
          say: `הדרך לקחה ערוגה אחת מכל שורה. לכן ליד ${w} כותבים פחות 1.`,
          math: `${w} − 1 = ${w - 1}`,
          marks: [along(item), took(item, "w")],
          point: { cells: down, less: { w: true } },
        },
        {
          say: "מצמידים את החלקים, ורואים מלבן אחד.",
          math: `${w - 1} × ${h} = ${n}`,
          go: "join",
          act: "join",
          point: { less: { w: true } },
        },
        water(`מכוונים ${n} ומשקים, והדרך נשארת יבשה.`),
      ],
    };
  return {
    item,
    beats: [
      { say: "עכשיו יש שתי דרכים, ושתיהן נשארות יבשות." },
      {
        say: `הדרך הראשונה מורידה 1 מה-${w}.`,
        math: `${w} − 1 = ${w - 1}`,
        marks: [along(item), took(item, "w")],
        point: { cells: down, less: { w: true } },
      },
      {
        say: `הדרך השנייה מורידה 1 מה-${h}.`,
        math: `${h} − 1 = ${h - 1}`,
        marks: [away(item), took(item, "h")],
        point: { cells: across, less: { w: true, h: true } },
      },
      {
        say: "מצמידים את החלקים, ומקבלים מלבן אחד קטן יותר.",
        math: `${w - 1} × ${h - 1} = ${n}`,
        go: "join",
        act: "join",
        point: { less: { w: true, h: true } },
      },
      water(`מכוונים ${n} ומשקים. כל דרך הורידה 1 ממספר אחד.`),
    ],
  };
}

/** Three ways to calculate: the right one, and what one does who forgets the trees or a road, or adds the sides. */
export function why(f: Field): Reason[] {
  const { w, h, peak, down, across } = f;
  const mine = { cells: sown(f).flat() };
  const all: Reason = {
    math: `${w} × ${h}`,
    marks: marksOf(f),
    point: { cells: whole(f), whole: true },
    tell:
      peak !== undefined
        ? "ככה סופרים את כל השדה, גם את מה שמאחורי העצים."
        : `ככה סופרים את כל השדה, וגם ${across !== undefined && down !== undefined ? "הדרכים מקבלות" : "הדרך מקבלת"} מים.`,
  };
  let list: Reason[];
  if (peak !== undefined)
    list = [
      { math: mathOf(f), marks: [...marksOf(f), cut(f)], point: mine, tell: null },
      all,
      {
        math: `${w} + ${h}`,
        marks: marksOf(f),
        // Only two lengths, and nothing between them is counted.
        point: {},
        tell: "ככה מחברים רק שתי צלעות, ולא סופרים את מה שביניהן.",
      },
    ];
  else {
    const both = down !== undefined && across !== undefined;
    const on = { w: down !== undefined, h: across !== undefined };
    const off = both ? { w: true, h: false } : { w: !on.w, h: !on.h };
    list = [
      { math: mathOf(f), marks: marksOf(f, on), point: { ...mine, less: on }, tell: null },
      all,
      {
        math: `${less(w, off.w)} × ${less(h, off.h)}`,
        marks: marksOf(f, off),
        // Without a row or a column, but not the one that the road took.
        counts: whole(f).filter(([x, y]) => (off.w ? x < w - 1 : true) && (off.h ? y < h - 1 : true)),
        point: { cells: [...roads(f)[both ? "across" : on.w ? "down" : "across"]], less: off },
        tell: both
          ? "ככה ירדה רק דרך אחת. גם השנייה נשארת יבשה."
          : `הדרך לקחה ערוגה אחת מכל ${on.w ? `שורה של ${w}` : `טור של ${h}`}, אז שם כותבים פחות 1.`,
      },
    ];
  }
  // The right one isn't always at the same place.
  const from = (w * 2 + h + (peak ?? down ?? across ?? 0)) % 3;
  return [...list.slice(from), ...list.slice(0, from)];
}
