import { backOf, legs, onMap, sideOf, wayOf } from "../trove";
import { FIELD, type Spot, type Stands, type TroveTask, troveTask } from "../trove-item";
import { called, one, several } from "./kit";

/** So many there are at each level whenever somebody comes. */
const MANY = 24;
const LEVELS: readonly TroveTask["ask"][] = ["map", "steps", "turned", "scale", "seen"];
const THINGS: readonly Stands[] = ["flag", "tent", "sledge"];
const cells = Array.from(
  { length: FIELD.columns * FIELD.rows },
  (_, i): Spot => [i % FIELD.columns, Math.floor(i / FIELD.columns)],
);
/** How many steps there are between two places. */
const far = (a: Spot, b: Spot) => legs(a, b).reduce((sum, { many }) => sum + many, 0);
/** Something stands on the straight way from one place to another. */
const between = (a: Spot, b: Spot, all: readonly Spot[]) =>
  all.some((c) => far(a, c) + far(c, b) === far(a, b) && far(a, c) > 0 && far(c, b) > 0);

/** What is hidden can be found in one way, and no more than what this level teaches is needed for it. */
function fits(t: TroveTask) {
  const way = wayOf(t);
  const things = Object.values(t.stands);
  const straight = way.length === 1 && !between(t.stands[t.from], t.hidden, things);
  const steps = far(t.stands[t.from], t.hidden);
  switch (t.ask) {
    case "map":
      // One looks first at what is nearest.
      return straight && steps > 1 && things.every((s) => far(s, t.hidden) >= steps);
    case "steps":
      return way.length === 2 && steps > 2;
    case "turned":
      // In the middle of the field it lies there however the map is turned.
      return t.hidden[0] !== (FIELD.columns - 1) / 2 || t.hidden[1] !== (FIELD.rows - 1) / 2;
    case "scale":
      return straight && Number.isInteger(onMap(t)) && onMap(t) > 1;
    case "seen": {
      if (t.from === t.and || !straight || legs(t.stands[t.and], t.hidden).length !== 1) return false;
      if (between(t.stands[t.and], t.hidden, things)) return false;
      const [a, b] = [sideOf(t, t.from), sideOf(t, t.and)];
      // Two things on the same line leave many places between them.
      return a !== b && a !== backOf(b) && steps > 1 && far(t.stands[t.and], t.hidden) > 1;
    }
  }
}

/** Another field in the snow every time: what stands in it, and where something is hidden. */
export function troves(random: () => number): TroveTask[] {
  return LEVELS.flatMap((ask, level) =>
    several(MANY, () => {
      const [flag, tent, sledge, hidden] = [0, 0, 0, 0].map(() => one(cells, random)) as [
        Spot,
        Spot,
        Spot,
        Spot,
      ];
      const from = one(THINGS, random);
      const more = {
        map: {},
        steps: {},
        turned: { turned: one([1, 2, 3], random) },
        scale: { scale: one([2, 3], random) },
        seen: { and: one(THINGS, random) },
      }[ask];
      // Each is one of `cells`, so the same place is the same one.
      if (new Set([flag, tent, sledge, hidden]).size < 4) return null;
      const numbers = [flag, tent, sledge].map((s) => s.join(""));
      const task = {
        id: called(ask, [...numbers, from, ...Object.values(more)], hidden.join("")),
        level,
        ask,
        ...more,
        stands: { flag, tent, sledge },
        hidden,
        from,
      } as unknown as TroveTask;
      return fits(task) && troveTask.safeParse(task).success ? task : null;
    }),
  );
}
