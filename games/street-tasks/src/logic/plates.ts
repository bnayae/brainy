import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { shuffled } from "./ladder";
import { LANDS, MOVES, type PlatesTask, SPOTS } from "./plates-item";

/** The ground is made of plates that move, and mountains, valleys and earthquakes are what comes of it. */
export const LEVELS = 5;
/** What a plate does in so many years, or how many years it takes. */
export const comesTo = (t: Extract<PlatesTask, { ask: "years" }>) =>
  t.years === undefined ? (t.far ?? 0) / t.speed : t.speed * t.years;

export const rightOf = (task: PlatesTask): number => {
  switch (task.ask) {
    case "make":
    case "comes":
      return MOVES.indexOf(LANDS[task.land].moves);
    // The ground of the sea goes down, and the fire rises over it, in the land.
    case "sinks":
      return 0;
    case "fire":
      return 1;
    case "years":
      return task.offers.indexOf(comesTo(task));
    case "quakes":
      return task.spots.findIndex((s) => SPOTS[s].edge);
  }
};

/** Why it is so, or how one reckons it. */
export type Reason =
  | "folds"
  | "snow"
  | "wind"
  | "gap"
  | "rain"
  | "digs"
  | "slides"
  | "old"
  | "car"
  | "heavy"
  | "wet"
  | "low"
  | "melts"
  | "sun"
  | "high"
  | "edge"
  | "beach"
  | "hot"
  | `=${string}`;
const rules: PickRules<PlatesTask, number, Reason> = {
  levels: LEVELS,
  options: () => [0, 1, 2],
  right: (task, i) => i === rightOf(task),
  reasons(task, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    switch (task.ask) {
      case "make":
      case "comes": {
        const { moves } = LANDS[task.land];
        return moves === "together"
          ? mix("folds", "snow", "wind")
          : moves === "apart"
            ? mix("gap", "rain", "digs")
            : mix("slides", "old", "car");
      }
      case "sinks":
        return mix("heavy", "wet", "low");
      case "fire":
        return mix("melts", "sun", "high");
      case "years": {
        const [a, b] = [task.years ?? task.far ?? 0, task.speed];
        return task.years === undefined
          ? mix(`=${a}:${b}`, `=${a}-${b}`, `=${a}×${b}`)
          : mix(`=${b}×${a}`, `=${b}+${a}`, `=${a}:${b}`);
      }
      case "quakes":
        return mix("edge", "beach", "hot");
    }
  },
};
export type State = PickState<PlatesTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Plates extends Picks<PlatesTask, number, Reason> {
  constructor(o: Options<PlatesTask>) {
    super(rules, o);
  }
}
