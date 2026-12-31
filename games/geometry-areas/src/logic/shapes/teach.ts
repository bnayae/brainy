import type { ShapeItem } from "../item";
import type { Floors } from "../session";
import type { Beat, Demo, Reason } from "../teach";
import { area, both, kindOf, laid, leaning, type Shape, type ShapeKind, touched, twice } from "./shape";
import { mathOf } from "./words";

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
          { say: "שטח של מלבן כבר יודעים לחשב.", math: `${w} × ${h} = ${all}` },
          { say: "המשולש הוא בדיוק חצי ממנו.", math: `${all} : 2 = ${n}` },
          light(`מכוונים ${n} ויורים. צד כפול גובה, חלקי 2.`),
        ],
      };
    case "slant":
      return {
        item,
        beats: [
          { say: "זאת מקבילית. שני הצדדים שלה נוטים, אז היא לא מלבן." },
          bring("המשולש שבקצה עובר לצד השני, ויוצא מלבן.", "shift"),
          { say: "שום דבר לא נוסף ושום דבר לא נעלם, אז השטח אותו שטח.", math: `${w} × ${h} = ${n}` },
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
          { say: "השטח לא השתנה, ואת המלבן יודעים לחשב.", math: `${w} × ${h} = ${all}` },
          { say: "התאום הוא חצי, והמשולש שלנו הוא החצי השני.", math: `${all} : 2 = ${n}` },
          light(`מכוונים ${n} ויורים. ככה מחשבים כל משולש.`),
        ],
      };
    case "trapezoid":
      return {
        item,
        beats: [
          { say: `בטרפז יש שני צדדים מקבילים, ${w} ו־${top}, והם לא שווים.` },
          bring("תאום הפוך נצמד אליו, וביחד הם מקבילית.", "twin"),
          { say: "הצד שלה הוא שני הצדדים ביחד.", math: `${w} + ${top} = ${both(item)}` },
          known,
          { say: "השטח לא השתנה, ואת המלבן יודעים לחשב.", math: `${both(item)} × ${h} = ${all}` },
          { say: "התאום הוא חצי, והטרפז שלנו הוא החצי השני.", math: `${all} : 2 = ${n}` },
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
  const good: Reason = { math: mathOf(s), point: mine, tell: null };
  const added: Reason = {
    math: top && top !== w ? `${w} + ${top} + ${h}` : `${w} + ${h}`,
    point: { cells: mine.cells.filter(([, y]) => !y) },
    tell: "ככה מודדים רק אורך, ולא את כל מה שבפנים.",
  };
  const long = leaning(s)[0]?.long;
  let list: Reason[];
  if (kind === "slant")
    list = [
      good,
      long
        ? {
            math: `${w} × ${long}`,
            point: mine,
            tell: `ה־${long} הוא הצלע האלכסונית. במלבן שיוצא הצד הוא הגובה, ${h}.`,
          }
        : added,
      {
        math: `${w} × ${h} : 2`,
        point: { cells: mine.cells.filter(([, y]) => y < h / 2) },
        tell: "כאן אין תאום. המשולש רק עבר מקום, אז לא מחלקים.",
      },
    ];
  else
    list = [
      good,
      {
        math: kind === "trapezoid" ? `(${w} + ${top}) × ${h}` : `${w} × ${h}`,
        point: { ...mine, whole: true },
        tell: "ככה סופרים גם את התאום.",
      },
      kind === "trapezoid"
        ? {
            math: `${w} × ${h}`,
            point: { cells: mine.cells.filter(([, y]) => !y) },
            tell: `ככה סופרים כאילו כל השורות ארוכות כמו ${w}. הן נהיות קצרות יותר.`,
          }
        : added,
    ];
  // The right one isn't always at the same place.
  const from = (w * 2 + h + Math.abs(s.lean)) % 3;
  return [...list.slice(from), ...list.slice(0, from)];
}
