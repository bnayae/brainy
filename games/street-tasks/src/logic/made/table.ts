import { shuffled } from "../ladder";
import { FIZZ, GREY, METALS, type Metal, PAIRS, type Pair, type TableTask, tableTask } from "../table-item";
import { called, range } from "./kit";

/** Every choice of some of these, in the order that they have. */
const some = <V>(all: readonly V[]): V[][] =>
  all.reduce<V[][]>((sets, one) => [...sets, ...sets.map((s) => [...s, one])], [[]]);

/**
 * Experiments for all the levels. How much is in the bowl is made up, and what a metal or a foam does is as it is in
 * nature, so there are only as many of these as are true. At the last level anything may come.
 */
export function experiments(random: () => number): TableTask[] {
  const all: TableTask[] = [];
  const last = 7;
  const add = (...kinds: TableTask[]) => {
    for (const task of kinds)
      if (tableTask.safeParse(task).success)
        all.push(task, ...(task.level > 0 ? [{ ...task, level: last }] : []));
  };
  for (const bowl of range(-5, 5)) {
    if (Math.abs(bowl) > 1) add({ id: called("drops", [bowl]), level: 0, ask: "drops", bowl });
    add({ id: called("count", [bowl < 0 ? "base" : "acid"], Math.abs(bowl)), level: 1, ask: "count", bowl });
  }
  for (const base of range(3, 6))
    for (const acid of range(1, 3))
      add({ id: called("before", [base, acid], base - acid), level: 2, ask: "before", base, acid });
  for (const set of some<Metal>(METALS)) {
    // With one that reacts alone there is nothing to compare.
    if (set.filter((m) => FIZZ[m]).length < 2) continue;
    for (const want of ["most", "none"] as const) {
      const metals = shuffled(set, random);
      add({ id: called(`metals_${want}`, set), level: 3, ask: "metals", metals, want });
    }
  }
  for (const metal of GREY) add({ id: called("unknown", [metal]), level: 4, ask: "unknown", metal });
  for (const pair of Object.keys(PAIRS) as Pair[])
    for (const why of ["foam", "helper"] as const)
      add({ id: called("foam", [pair, why]), level: 5, ask: "foam", pair, why });
  for (const why of ["silver", "blue"] as const)
    add({ id: called("silver", [why]), level: 6, ask: "silver", why });
  return all;
}
