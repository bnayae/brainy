import { alike } from "@brainy/game-sdk";
import type { Place } from "./places";
import { daysOf, type Road, roads, shownKm, speeds, type Vehicle } from "./roads";

/** One thing that is asked, and another one like it for whoever wants to see how it is done. */
export interface Other {
  id: string;
  from: Place;
  to: Place;
  ways: { by: Vehicle; km: number; days: number }[];
}
const wayOf = (r: Road) => ({ by: r.by, km: shownKm(r), days: daysOf(r) });
/** All that goes between two places, the slowest first. */
export const others: readonly Other[] = [...new Set(roads.map((r) => r.ends.join(" ")))].map((id) => {
  const all = roads.filter((r) => r.ends.join(" ") === id);
  const [from, to] = (all[0] as Road).ends;
  return { id, from, to, ways: all.map(wayOf).sort((a, b) => b.days - a.days) };
});
const fewest = (o: Other) => Math.min(...o.ways.map((w) => w.days));
const quickest = (o: Other) => o.ways.at(-1)?.by ?? "";

/** Another place where one chooses between vehicles, and where another one of them is the quickest. */
export const otherChoice = (task: Other, turn = 0) =>
  alike(
    others.filter((o) => o.ways.length > 1),
    task,
    { kind: () => "", answer: quickest, tells: (o) => [quickest(o)], size: fewest },
    turn,
  );
/** Another way with the same vehicle, which takes another number of days. */
export const otherCount = (task: Other, turn = 0) =>
  alike(
    others.filter((o) => o.ways.length === 1 && fewest(o) > 2),
    task,
    { kind: quickest, answer: fewest, tells: (o) => o.ways.flatMap((w) => [w.days, w.km]), size: fewest },
    turn,
  );
export const speedOf = (by: Vehicle) => speeds[by];
