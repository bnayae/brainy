import { around } from "../floor";
import { stages } from "./course";
import { area, type Field, halves } from "./field";
import { type FieldItem, nameOf, ROOM, type Use } from "./item";
import { demo } from "./teach";

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
/** No way that is wrong gives the right number. */
const fair = (f: Field) => ![f.w, f.h, f.w + f.h, around(f)].includes(area(f));
/** Some of them belong to the tests, so that nothing that is asked there was met before: always the same ones. */
function parted(all: readonly Field[], use: Use, test: Use, every = 3): FieldItem[] {
  const names = [...new Set(all.map(nameOf))];
  return all.map((f) => ({ use: names.indexOf(nameOf(f)) % every === 1 ? test : use, ...f }));
}

/**
 * Every field that there is room for: trees from corner to corner or to a point, and one road or two. It is computed when
 * one comes, and the round takes what wasn't there lately. What a demonstration solves isn't among it.
 */
export function made(): FieldItem[] {
  const { trees, roads } = ROOM;
  const planted = range(3, trees.w).flatMap((w) =>
    range(3, trees.h).flatMap((h) => range(0, w).map((peak): Field => ({ w, h, peak }))),
  );
  const even = planted.filter((f) => fair(f) && halves(f).every((p) => p.w >= 2 && (p.w * p.h) % 2 === 0));
  const isHalf = ({ w, peak }: Field) => peak === 0 || peak === w;
  const sizes = range(2, roads.w).flatMap((w) => range(2, roads.h).map((h) => ({ w, h })));
  const down = sizes.flatMap(({ w, h }) => range(1, w - 2).map((x): Field => ({ w, h, down: x })));
  const across = sizes.flatMap(({ w, h }) => range(1, h - 2).map((y): Field => ({ w, h, across: y })));
  const cross = down.flatMap((f) => range(1, f.h - 2).map((y): Field => ({ ...f, across: y })));
  const all = [
    ...parted(even.filter(isHalf), "half", "test-trees"),
    ...parted(
      even.filter((f) => !isHalf(f)),
      "peak",
      "test-trees",
      2,
    ),
    // On a square the wrong side can't be seen.
    ...parted(
      [...down, ...across].filter((f) => fair(f) && f.w !== f.h && area(f) > 5),
      "road",
      "test-roads",
    ),
    ...parted(
      cross.filter((f) => fair(f) && area(f) > 5),
      "cross",
      "test-roads",
    ),
  ];
  const shown = new Set(stages.map((stage) => nameOf(demo(stage).item)));
  return all.filter((f) => !shown.has(nameOf(f)));
}
