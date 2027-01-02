import { parted } from "../ferry";
import { FERRY, type FerryTask, ferryTask } from "../ferry-item";
import { called, offersOf, range } from "./kit";

type Ask = FerryTask["ask"];
/** What is asked at each level, and about how many things. */
const LEVELS: readonly (readonly (readonly [ask: Ask, from: number, to: number])[])[] = [
  [["boats", 6, 16]],
  [
    ["full", 11, 24],
    ["boats", 17, 30],
  ],
  [
    ["rope", 11, 27],
    ["boats", 17, 30],
  ],
  [["last", 13, 32]],
  [["back", 14, FERRY.things]],
];

/** What comes out, what comes out of the usual mistakes, and the most that can be drawn. */
function answers({ ask, things, each }: Pick<FerryTask, "ask" | "things" | "each">) {
  const { full, left } = parted({ things, each } as FerryTask);
  const boats = { most: FERRY.boats };
  switch (ask) {
    case "boats":
      // The rest is forgotten, or there is one more boat for a rest that isn't there.
      return { ...boats, right: full + (left ? 1 : 0), wrong: [left ? full : full + 1, full - 1, full + 2] };
    case "full":
    case "rope":
      // The rest is taken for a whole one, or is the answer.
      return { ...boats, right: full, wrong: [full + 1, full - 1, left] };
    case "last":
      // The boats instead of the barrels, what is missing in the last boat, and a full one.
      return { right: left, wrong: [full, each - left, each, left + 1], most: each };
    case "back":
      // The rest is forgotten, or is taken for a whole boat, or all the numbers are added up.
      return {
        right: things,
        wrong: [full * each, (full + 1) * each, full + each + left],
        most: FERRY.things + 6,
      };
  }
}

/** Barrels, ropes and boats for all the levels. The wrong answers are others in every visit. */
export function ferries(random: () => number): FerryTask[] {
  return LEVELS.flatMap((kinds, level) =>
    kinds.flatMap(([ask, from, to]) =>
      range(from, to).flatMap((things) =>
        range(2, FERRY.each).flatMap((each) => {
          const { right, wrong, most } = answers({ ask, things, each });
          const offers = offersOf(right, wrong, random, (n) => n > 0 && n <= most);
          const id = called(ask, [things, each], right);
          const task = { id, level, ask, things, each, offers };
          // A single boat is no question.
          return offers && things >= 2 * each && ferryTask.safeParse(task).success ? [task as FerryTask] : [];
        }),
      ),
    ),
  );
}
