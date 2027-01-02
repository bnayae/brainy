import { homes, type TimesTask, timesTask } from "../times-item";
import { called, range } from "./kit";

/** From which to which number, and how short the shorter side may be at the least in one of its places. */
const LIGHT: readonly (readonly [from: number, to: number, side: number])[] = [
  [6, 20, 2],
  [12, 30, 3],
  [24, 50, 4],
  [42, 90, 6],
];
/** A number that is asked about everywhere has so many places. */
const PLACES = 3;

/** Windows for all the levels: every number that the house has room for, those that are easy to see first. */
export function windows(): TimesTask[] {
  const all: TimesTask[] = [];
  const add = (task: TimesTask) => void (timesTask.safeParse(task).success && all.push(task));
  for (const [level, [from, to, side]] of LIGHT.entries())
    for (const windows of range(from, to))
      if (homes(windows).some(([r, c]) => Math.min(r, c) >= side))
        add({ id: called("light", [windows]), level, ask: "light", windows });
  for (const windows of range(12, 50)) {
    if (homes(windows).length < PLACES) continue;
    const task = { id: called("everywhere", [windows]), ask: "everywhere", windows } as const;
    if (windows < 30) add({ ...task, level: 3 });
    if (windows >= 18) add({ ...task, level: 4 });
  }
  for (const floors of range(4, 9))
    for (const columns of range(4, 10)) {
      const windows = floors * columns;
      if (windows > 30)
        add({ id: called("floors", [windows, floors], columns), level: 4, ask: "floors", windows, floors });
    }
  return all;
}
