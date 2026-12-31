import { type FloorStage, isKind, type Stage } from "./course";
import { area, type Cell, cells, cellsOf, type Part, parts } from "./floor";
import type { FloorItem } from "./item";
import type { Mark } from "./marks";
import type { Floors } from "./session";
import { demo as shape } from "./shapes";
import type { Beat, Demo } from "./teach";

/**
 * A floor for each stage, which isn't one that is asked there or in a test, because its answer is told. The numbers are
 * easy, because only the way is new.
 */
const shown: Record<FloorStage, FloorItem> = {
  count: { use: "count", w: 3, h: 2 },
  rows: { use: "rows", w: 5, h: 3 },
  edge: { use: "edge", w: 5, h: 4 },
  lengths: { use: "lengths", w: 6, h: 3 },
  big: { use: "big", w: 12, h: 2 },
  corner: { use: "corner", w: 6, h: 4, cut: { w: 2, h: 2, side: "right" } },
};

/** How the explorer calculates one floor of a stage, for whoever asked to see it. */
export function demo(stage: Stage): Demo<Floors> {
  if (isKind(stage)) return shape(stage);
  const item = shown[stage];
  const { w, h } = item;
  const n = area(item);
  const all = cells(item);
  const row = (y: number): Cell[] => all.filter((c) => c[1] === y);
  const column = all.filter(([x]) => !x);
  const light = (say: string, math = `${h} × ${w} = ${n}`): Beat<Floors> => ({
    say,
    math,
    go: "aim",
    send: n,
  });
  const near: Mark = { lines: [{ from: [0, 0], to: [w, 0] }], side: "near" };
  const side: Mark = { lines: [{ from: [0, 0], to: [0, h] }], side: "left" };
  /** Row after row: each one is lit, and added to what there was. */
  const line = (say: string, math: string): Beat<Floors> => ({ say, math, go: "line", act: "line" });
  const part = (say: string, p: Part): Beat<Floors> => ({
    say,
    math: `${p.h} × ${p.w} = ${p.w * p.h}`,
    point: { cells: cellsOf(p) },
  });
  switch (stage) {
    case "count":
      return {
        item,
        beats: [
          { say: "כמה אריחים של אור צריך כדי למלא את כל הרחבה?" },
          { say: `סופרים שורה אחת. יש בה ${w}.`, math: `${w}`, point: { cells: row(0) } },
          {
            say: `גם בשורה השנייה יש ${w}, אז ממשיכים לספור.`,
            math: `${w} + ${w} = ${n}`,
            point: { cells: row(1) },
          },
          light(`מכוונים ${n} ויורים. כל אריח קיבל אור.`, `${w} + ${w} = ${n}`),
        ],
      };
    case "rows":
      return {
        item,
        beats: [
          line(`לא סופרים אריח אחרי אריח. מאירים שורה שלמה, ויש בה ${w}.`, `${w}`),
          line(`עוד שורה, ועוד ${w}.`, `${w} + ${w} = ${2 * w}`),
          line(`ועוד אחת. ביחד ${h} שורות של ${w}.`, `${h} × ${w} = ${n}`),
          light(`מכוונים ${n} ויורים. במקום לספור הכול, כופלים.`),
        ],
      };
    case "edge":
      return {
        item,
        beats: [
          { say: "אין צורך לספור את האמצע. מספיקים שני צדדים." },
          { say: `בשורה הקרובה יש ${w} אריחים.`, math: `${w}`, marks: [near], point: { cells: row(0) } },
          {
            say: `בטור שבצד יש ${h}, אז יש ${h} שורות כאלה.`,
            math: `${h}`,
            marks: [side],
            point: { cells: column },
          },
          {
            say: `${h} שורות של ${w}.`,
            math: `${h} × ${w} = ${n}`,
            marks: [side, near],
            point: { cells: all },
          },
          light(`מכוונים ${n} ויורים, והכול מתמלא.`),
        ],
      };
    case "lengths":
      return {
        item,
        beats: [
          {
            say: `האורך ${w} אומר שבכל שורה יש ${w} אריחים.`,
            math: `${w}`,
            marks: [near],
            point: { cells: row(0) },
          },
          {
            say: `הרוחב ${h} אומר שיש ${h} שורות כאלה.`,
            math: `${h}`,
            marks: [side],
            point: { cells: column },
          },
          {
            say: "לכן כופלים את שני האורכים.",
            math: `${h} × ${w} = ${n}`,
            marks: [side, near],
            point: { cells: all },
          },
          light(`מכוונים ${n} ויורים. ככה מחשבים שטח של מלבן: אורך כפול רוחב.`),
        ],
      };
    default: {
      const [a, b] = parts(item, stage === "big" ? "down" : "across") as [Part, Part];
      const [m, k] = [a.w * a.h, b.w * b.h];
      const big = stage === "big";
      return {
        item,
        beats: [
          { say: big ? `קשה לכפול ${w} ב-${h} בבת אחת.` : "חסרה פינה, אז זה לא מלבן אחד." },
          {
            say: big ? "מותחים קו אחרי עשרה טורים." : "מותחים קו אחד, ויש שני מלבנים.",
            go: "split",
            act: "split",
          },
          part(big ? "קודם עשרה טורים, כי בעשר קל לכפול." : "קודם המלבן הקרוב.", a),
          part(big ? "עכשיו מה שנשאר." : "עכשיו המלבן השני.", b),
          { say: "מחברים את שניהם.", math: `${m} + ${k} = ${n}`, point: { cells: all } },
          light(
            `מכוונים ${n} ויורים. ${big ? "מספר גדול" : "צורה כזאת"} מחלקים לחלקים קלים.`,
            `${m} + ${k} = ${n}`,
          ),
        ],
      };
    }
  }
}
