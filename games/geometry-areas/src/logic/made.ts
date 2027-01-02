import { stages } from "./course";
import { area, around, type Floor, TEN, turnsFor } from "./floor";
import { type Item, MOST_TURNS, nameOf, type ShapeItem } from "./item";
import { kindOf, laid, type Shape, area as spread } from "./shapes/shape";
import { demo } from "./show";

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
/** No way that is wrong gives the right number, and nobody has to turn the watch on and on. */
const fair = (f: Floor) => {
  const n = area(f);
  return n !== around(f) && n !== f.w + f.h && turnsFor(n) <= MOST_TURNS;
};
/** Some of them belong to the tests, so that nothing that is asked there was met before: always the same ones. */
function parted<T extends Item>(all: readonly T[], every = 3): { test: T[]; practice: T[] } {
  const names = [...new Set(all.map(nameOf))];
  const tested = new Set(names.filter((_, i) => i % every === 1));
  return {
    test: all.filter((t) => tested.has(nameOf(t))),
    practice: all.filter((t) => !tested.has(nameOf(t))),
  };
}

/** A floor of each size, and which stages it fits: first few tiles, then more of them. */
function floors(): Item[] {
  const of = (ws: readonly number[]): Floor[] =>
    ws.flatMap((w) => range(2, 9).map((h) => ({ w, h }))).filter(fair);
  const all = of(range(2, 9)).map((f) => ({ use: "test" as const, ...f }));
  // The smallest ones are all for the practice, where one begins with them.
  const few = all.filter((f) => area(f) <= 12);
  const { test, practice } = parted(all.filter((f) => area(f) > 12));
  const small = [...few, ...practice];
  const big = parted(
    of([TEN + 1, TEN + 2]).map((f) => ({ use: "test-big" as const, ...f })),
    2,
  );
  const within = (use: "count" | "rows" | "edge" | "lengths", from: number, to: number) =>
    small.filter((f) => area(f) >= from && area(f) <= to).map((f) => ({ ...f, use }));
  return [
    ...within("count", 6, 20),
    ...within("rows", 9, 36),
    ...within("edge", 24, 63),
    ...within("lengths", 18, 81),
    ...big.practice.map((f) => ({ ...f, use: "big" as const })),
    ...test,
    ...big.test,
  ];
}
/** Floors with a missing corner. Every part is at least two tiles wide, and the corner is never most of the floor. */
function corners(): Item[] {
  const all = range(4, 9).flatMap((w) =>
    range(4, 7).flatMap((h) =>
      range(2, w - 2).flatMap((cw) =>
        range(2, h - 2).flatMap((ch) =>
          (["left", "right"] as const).map((side) => ({
            use: "test-corner" as const,
            w,
            h,
            cut: { w: cw, h: ch, side },
          })),
        ),
      ),
    ),
  );
  const { test, practice } = parted(
    all.filter((f) => fair(f) && area(f) <= 60 && f.cut.w * f.cut.h * 2 < f.w * f.h),
  );
  return [...practice.map((f) => ({ ...f, use: "corner" as const })), ...test];
}
/** How far a side leans, next to how high it is: one can still see that it isn't the height. */
const leans = ({ w, h, top, lean }: Shape) => Math.max(Math.abs(lean), Math.abs(w - top - lean)) <= h + 2;
function shapes(): Item[] {
  const all: ShapeItem[] = [];
  for (const w of range(3, 10))
    for (const h of range(3, 7))
      for (const top of [0, ...range(2, w)])
        for (const lean of top === w ? range(1 - w, w - 1) : range(0, w - top)) {
          const s: Shape = { w, h, top, lean };
          if (top === w && !lean) continue;
          const n = spread(s);
          if (!Number.isInteger(n) || n < 6 || n > 60 || turnsFor(n) > MOST_TURNS) continue;
          if ([w + h, w + h + top, 2 * (w + h)].includes(n)) continue;
          if (laid(s).floor.w > 12 || (kindOf(s) !== "half" && !leans(s))) continue;
          all.push({ use: "test-shapes", ...s });
        }
  const { test, practice } = parted(all);
  return [...practice.map((s) => ({ ...s, use: kindOf(s) })), ...test];
}

/**
 * Everything that can be asked on the stage. It is computed when one comes, and the round takes what wasn't there lately.
 * What a demonstration solves isn't among it.
 */
export function made(): Item[] {
  const shown = new Set(stages.map((stage) => nameOf(demo(stage).item)));
  return [...floors(), ...corners(), ...shapes()].filter((t) => !shown.has(nameOf(t)));
}
