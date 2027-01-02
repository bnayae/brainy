import { mixed, Stop, type StopState } from "./stop";

/** The layers of the wall that one can read, from the upper one to the lower one, and what was there when each came to be. */
export const layers = { lime: "sea", sand: "dunes", mud: "river" } as const;
export type Rock = keyof typeof layers;
export type Was = (typeof layers)[Rock];
export const rocks = Object.keys(layers) as Rock[];
const all = Object.values(layers) as Was[];

/**
 * What one finds out about the place itself. `whose`: for whom the canyon is kept. `found`: what one does with what one
 * finds there. The first answer is the right one.
 */
export const cares = {
  whose: ["everyone", "scholars", "payers"],
  found: ["draw", "take", "hide"],
} as const;
export type Care = keyof typeof cares;
export type CareAnswer = (typeof cares)[Care][number];
const both = Object.keys(cares) as Care[];
/** What is asked about the layers: where something stayed, or which of them was there first, or last. */
export const finds = ["trace", "first", "last"] as const;
export type Find = (typeof finds)[number];

export type RockAnswer = CareAnswer | Rock | Was;
/**
 * `scope`: what one sees from near. `bench`: what lies there. `lens`: what each layer is made of. `layers`: how one layer
 * comes over the other. `trace`: what stayed, once more. `lily`: who lives in the sea that came back.
 */
export type RockPoint = "scope" | "bench" | "lens" | "layers" | "trace" | "lily";
export interface RockTask {
  care: Care;
  find: Find;
  /** In which of them one looks at what stayed. */
  rock: Rock;
  offers: readonly CareAnswer[];
  rocks: readonly Rock[];
  times: readonly Was[];
}
/** 0: the place, and who keeps it. 1: the layers. 2: what was here when one of them came to be. */
export type RockState = StopState<RockTask, RockAnswer, RockPoint>;
export interface RockKept {
  care: Care;
  find: Find;
  rock: Rock;
  round: number;
}
/** Seconds: one goes to the house and looks around, holds the lens before a layer, sees all of them fall into place, and sees what was. */
export const SEES = { care: 2.8, trace: 4.6, falls: 5, was: 4.2 } as const;

const taskOf = (made: Omit<RockKept, "round">, random: () => number): RockTask => ({
  ...made,
  offers: mixed(cares[made.care], random),
  rocks: mixed(rocks, random),
  times: mixed(all, random),
});
/** The first time the shell, high up over the river, where nobody thinks of a sea. */
export const rockTask = (random: () => number, first = false): RockTask =>
  taskOf(
    {
      care: first ? "whose" : (mixed(both, random)[0] as Care),
      find: first ? "trace" : (mixed(finds, random)[0] as Find),
      rock: first ? "lime" : (mixed(rocks, random)[0] as Rock),
    },
    random,
  );
function found(kept: unknown): RockKept | null {
  if (typeof kept !== "object" || !kept) return null;
  const { care, find, rock, round } = kept as Partial<RockKept>;
  if (!care || !both.includes(care) || !find || !finds.includes(find)) return null;
  if (!rock || !rocks.includes(rock) || ![0, 1, 2].includes(round as number)) return null;
  return { care, find, rock, round: round as number };
}

/** A ranger in the Grand Canyon, and a wall whose layers tell what was here before. */
export class Canyon extends Stop<RockTask, RockAnswer, RockPoint> {
  protected readonly rounds = 3;

  constructor(random: () => number, first = false, kept?: unknown) {
    const was = found(kept);
    super(was ? taskOf(was, random) : rockTask(random, first), was?.round);
  }
  get keeps(): RockKept {
    const { task, round } = this.state;
    const { care, find, rock } = task;
    return { care, find, rock, round };
  }
  protected get offers(): readonly RockAnswer[] {
    const { round, task } = this.state;
    return [task.offers, task.rocks, task.times][round] ?? task.times;
  }
  protected get is(): RockAnswer {
    const { round, task } = this.state;
    if (!round) return cares[task.care][0];
    if (round === 2) return layers[task.rock];
    return task.find === "trace" ? task.rock : task.find === "first" ? "mud" : "lime";
  }
  protected get takes(): number {
    const { round, task } = this.state;
    if (!round) return SEES.care;
    return round === 2 ? SEES.was : task.find === "trace" ? SEES.trace : SEES.falls;
  }
  /** Once the sea is there one may touch who lives in it. */
  override get points(): readonly RockPoint[] {
    const { phase, round, task } = this.state;
    const there = round === 2 && task.rock === "lime" && (phase === "right" || phase === "over");
    return there ? ["lily"] : super.points;
  }
  protected get sides(): readonly RockPoint[] {
    return [["scope", "bench"] as const, ["lens", "layers"] as const, ["trace", "lens"] as const][
      this.state.round
    ] as readonly RockPoint[];
  }
}
