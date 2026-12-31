import type { ShapeItem } from "../item";
import type { Mark } from "../marks";
import type { Floors } from "../session";
import type { Beat, Demo, Reason } from "../teach";
import {
  area,
  both,
  type Dot,
  kindOf,
  laid,
  leaning,
  rect,
  type Shape,
  type ShapeKind,
  touched,
  twice,
  upright,
} from "./shape";
import { mathOf } from "./words";

const line = (from: Dot, to: Dot, side?: Mark["side"]): Mark => ({ lines: [{ from, to }], side });
/** One for each number of a way to calculate, on the shape as it is or on the rectangle that it became. */
function marksOf(s: Shape) {
  const { dots, height, moves } = laid(s);
  const [a, b, c, d] = [dots[0], dots[1], dots.at(-2), dots.at(-1)] as [Dot, Dot, Dot, Dot];
  const { x, long } = rect(s);
  const { from, to } = height;
  const edge = (at: number): Mark["side"] => (at === from[0] ? "left" : undefined);
  return {
    near: line(a, b, "near"),
    far: s.top ? line(d, c, "far") : null,
    // On a side that stands straight it runs beside it, and else inside.
    height: line(from, to, upright(s) ? (from[0] === a[0] ? "left" : "right") : undefined),
    long: line([x, 0], [x + long, 0], "near"),
    high: line(from, to, edge(x) ?? "right"),
    /** Where the shape and its twin touch. */
    cut: { lines: [moves[0].edge], cut: true } satisfies Mark,
  };
}

/** One of each kind that isn't asked, because its answer is told. */
const shown: Record<ShapeKind, ShapeItem> = {
  half: { use: "half", w: 5, h: 4, top: 0, lean: 0 },
  slant: { use: "slant", w: 5, h: 3, top: 5, lean: 2 },
  triangle: { use: "triangle", w: 6, h: 4, top: 0, lean: 2 },
  trapezoid: { use: "trapezoid", w: 5, h: 3, top: 3, lean: 1 },
};
export function demo(kind: ShapeKind): Demo<Floors> {
  const item = shown[kind];
  const { w, h, top } = item;
  const n = area(item);
  const all = twice(item);
  const m = marksOf(item);
  const bring = (say: string, spot: "twin" | "shift"): Beat<Floors> => ({ say, go: spot, act: spot });
  /** Any parallelogram is calculated as the rectangle that it becomes, also when it is only on the way. */
  const known = bring("ואיך מחשבים מקבילית? הקצה שלה עובר לצד השני, ויוצא מלבן.", "shift");
  const light = (say: string): Beat<Floors> => ({ say, math: `${mathOf(item)} = ${n}`, go: "aim", send: n });
  switch (kind) {
    case "half":
      return {
        item,
        beats: [
          { say: "כמה אריחים של אור נכנסים במשולש? קשה לספור חצאים." },
          bring("אז מביאים תאום. הוא מסתובב, ויחד הם מלבן.", "twin"),
          {
            say: "שטח של מלבן כבר יודעים לחשב.",
            math: `${w} × ${h} = ${all}`,
            marks: [m.near, m.height],
          },
          { say: "המשולש הוא בדיוק חצי ממנו.", math: `${all} : 2 = ${n}`, marks: [null, m.cut] },
          light(`מכוונים ${n} ויורים. צד כפול גובה, חלקי 2.`),
        ],
      };
    case "slant":
      return {
        item,
        beats: [
          { say: "זאת מקבילית. שני הצדדים שלה נוטים, אז היא לא מלבן." },
          bring("המשולש שבקצה עובר לצד השני, ויוצא מלבן.", "shift"),
          {
            say: "שום דבר לא נוסף ושום דבר לא נעלם, אז השטח אותו שטח.",
            math: `${w} × ${h} = ${n}`,
            marks: [m.long, m.high],
          },
          light(`מכוונים ${n} ויורים. צד כפול גובה, ולא כפול הצלע האלכסונית.`),
        ],
      };
    case "triangle":
      return {
        item,
        beats: [
          { say: "במשולש הזה אין זווית ישרה. הקו המקווקו הוא הגובה שלו." },
          bring("גם לו יש תאום. ביחד הם מקבילית.", "twin"),
          known,
          {
            say: "השטח לא השתנה, ואת המלבן יודעים לחשב.",
            math: `${w} × ${h} = ${all}`,
            marks: [m.long, m.high],
          },
          {
            say: "התאום הוא חצי, והמשולש שלנו הוא החצי השני.",
            math: `${all} : 2 = ${n}`,
            marks: [null, m.cut],
          },
          light(`מכוונים ${n} ויורים. ככה מחשבים כל משולש.`),
        ],
      };
    case "trapezoid":
      return {
        item,
        beats: [
          { say: `בטרפז יש שני צדדים מקבילים, ${w} ו־${top}, והם לא שווים.` },
          bring("תאום הפוך נצמד אליו, וביחד הם מקבילית.", "twin"),
          {
            say: "הצד שלה הוא שני הצדדים ביחד.",
            math: `${w} + ${top} = ${both(item)}`,
            marks: [m.near, m.far],
          },
          known,
          {
            say: "השטח לא השתנה, ואת המלבן יודעים לחשב.",
            math: `${both(item)} × ${h} = ${all}`,
            marks: [m.long, m.high],
          },
          {
            say: "התאום הוא חצי, והטרפז שלנו הוא החצי השני.",
            math: `${all} : 2 = ${n}`,
            marks: [null, m.cut],
          },
          light(`מכוונים ${n} ויורים. ככה מחשבים כל טרפז.`),
        ],
      };
  }
}

/** Three ways to calculate: the right one, and two that one may think of. */
export function why(s: Shape): Reason[] {
  const { w, h, top } = s;
  const kind = kindOf(s);
  const mine = { cells: touched(laid(s).dots) };
  const m = marksOf(s);
  const sides = kind === "slant" ? [m.long, m.high] : [m.near, ...(m.far ? [m.far] : []), m.height];
  // The twin is there again, or the part is at its other side, or one wouldn't see what is measured.
  const good: Reason = {
    math: mathOf(s),
    marks: kind === "slant" ? sides : [...sides, m.cut],
    point: { ...mine, joined: 1 },
    tell: null,
  };
  const added: Reason = {
    math: top && top !== w ? `${w} + ${top} + ${h}` : `${w} + ${h}`,
    marks: [m.near, ...(m.far && kind !== "slant" ? [m.far] : []), m.height],
    // Only lengths, and nothing between them is counted.
    point: {},
    tell: "ככה מחברים רק אורכים, ולא סופרים את מה שבפנים.",
  };
  const lean = leaning(s)[0];
  const long = lean?.long;
  const leans = lean ? line(lean.from, lean.to, lean.face) : null;
  let list: Reason[];
  if (kind === "slant")
    list = [
      good,
      long
        ? {
            math: `${w} × ${long}`,
            marks: [m.near, leans],
            point: mine,
            tell: `ה־${long} הוא הצלע האלכסונית. במלבן שיוצא הצד הוא הגובה, ${h}.`,
          }
        : added,
      {
        math: `${w} × ${h} : 2`,
        marks: [m.near, m.height, null],
        point: { cells: mine.cells.filter(([, y]) => y < h / 2) },
        tell: "כאן אין תאום. המשולש רק עבר מקום, אז לא מחלקים.",
      },
    ];
  else
    list = [
      good,
      {
        math: kind === "trapezoid" ? `(${w} + ${top}) × ${h}` : `${w} × ${h}`,
        marks: sides,
        point: { ...mine, whole: true, joined: 1 },
        tell: "ככה סופרים גם את התאום.",
      },
      kind === "trapezoid"
        ? {
            math: `${w} × ${h}`,
            marks: [m.near, m.height],
            point: { cells: mine.cells.filter(([, y]) => !y) },
            tell: `ככה סופרים כאילו כל השורות ארוכות כמו ${w}. הן נהיות קצרות יותר.`,
          }
        : added,
    ];
  // The right one isn't always at the same place.
  const from = (w * 2 + h + Math.abs(s.lean)) % 3;
  return [...list.slice(from), ...list.slice(0, from)];
}
