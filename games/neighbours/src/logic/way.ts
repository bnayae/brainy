import { mixed, Stop, type StopState } from "./stop";

/** Who touches whom on land, among those of this way and beside it (packages/world: the borders of the globe). */
export const touches = {
  MX: ["US", "GT", "BZ"],
} as const;
export type Neighbour = (typeof touches)["MX"][number];
/** What tells it: butterflies, a river on the border, or the side of the world. */
export const clues = ["butterflies", "river", "north"] as const;
export type Clue = (typeof clues)[number];
/** `border`: which side each neighbour is on. `story`: more about the clue. */
export type WayPoint = "border" | "story";
export interface WayTask {
  clue: Clue;
  offers: readonly Neighbour[];
}
export type WayState = StopState<WayTask, Neighbour, WayPoint>;
/** So long one looks at the line between the two. */
export const LINE = 2.2;

const wayTask = (clue: Clue, random: () => number): WayTask => ({
  clue,
  offers: mixed(touches.MX, random),
});
/** Before the globe: which of the neighbours is the next country on the way? */
export class Way extends Stop<WayTask, Neighbour, WayPoint> {
  protected readonly rounds = 1;
  constructor(random: () => number, first = false, kept?: unknown) {
    const was = (kept as { clue?: Clue } | null | undefined)?.clue;
    super(
      wayTask(
        was && clues.includes(was) ? was : first ? "butterflies" : (mixed(clues, random)[0] as Clue),
        random,
      ),
    );
  }
  get keeps() {
    return { clue: this.state.task.clue };
  }
  protected get offers() {
    return this.state.task.offers;
  }
  protected get is(): Neighbour {
    return "US";
  }
  protected get takes() {
    return LINE;
  }
  protected get sides(): readonly WayPoint[] {
    return ["border", "story"];
  }
}
