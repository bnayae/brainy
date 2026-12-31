import {
  type Course,
  enter,
  type Help,
  helpOf,
  noHelp,
  pick,
  pickTest,
  type Stage,
  type Subject,
  seen,
  solved,
  stages,
} from "./course";
import { area, type Cell, cells, cellsOf, type Floor, isOn, parts, type Split } from "./floor";
import type { Item } from "./item";
import { type Pour, pour } from "./miss";
import {
  endOf,
  type GroundOf,
  type Lesson,
  type Options,
  Round,
  type SceneOf,
  type StateOf,
  type SummaryOf,
  viewOf,
} from "./round";
import { demo } from "./show";
import { type Together, together } from "./together";
import * as words from "./words";

export { MOST } from "./round";

/**
 * The places where one can do something. aim: set how much light, and send it. line: a line of light over one more row.
 * split: a line that divides the floor.
 */
export type Spot = "aim" | "line" | "split";
/** What was done on the floor: tiles that were walked on, rows that were lit, and how it is divided. */
interface Did {
  counted: Cell[];
  lines: number;
  split: Split | null;
}
/** The rock stage: a floor of tiles, and light. */
export interface Floors {
  item: Item;
  stage: Stage;
  subject: Subject;
  spot: Spot;
  help: Help;
  did: Did;
  poured: Pour;
  together: Together;
}
/** What is on the floor now. */
export interface Ground extends GroundOf<Floors> {
  floor: Floor;
  /** The tiles that were counted by walking or by a line of light. */
  counted: Cell[];
  split: Split | null;
}
export type Scene = SceneOf<Floors, Ground>;
export type State = StateOf<Floors>;
export type SessionOptions = Options<Floors>;
export type Summary = SummaryOf<Floors>;

const lesson: Lesson<Floors> = {
  stages,
  first: enter("count"),
  enter,
  pick,
  pickTest,
  solved: (course, how) => solved(course as Course, how),
  helpOf,
  noHelp,
  seen,
  spotsOf: ({ line, split }) => [
    "aim",
    ...(line ? ["line" as const] : []),
    ...(split ? ["split" as const] : []),
  ],
  area,
  // While all of the tiles are counted, nobody saw the sides.
  pour: (item, amount, { lengths, tiles }) => pour(item, amount, lengths || tiles === "edge"),
  together,
  fresh: { counted: [], lines: 0, split: null },
  // A line that divides the floor doesn't count anything.
  tried: ({ counted, lines }) => counted.length > 0 || lines > 0,
  demo,
  words: {
    ...words,
    told: (_, { miss }) => (miss ? words.told(miss) : ""),
    hints: (item, stage) => words.hints[stage](item),
    done: (item, { lines, counted, split }) =>
      lines
        ? words.lined(lines, item.w)
        : counted.length
          ? words.counted(counted.length)
          : split
            ? words.divided(item, split)
            : undefined,
    subjectOf: (stage) => (stage === "corner" || stage === "big" ? stage : "rect"),
  },
};

/** The game on the stage without a screen. */
export class Session extends Round<Floors, Ground> {
  constructor(options: SessionOptions) {
    super(options, lesson);
  }
  get ground(): Ground {
    const { item, counted, lines, split, poured } = this.state;
    const seen = lines ? cells(item).filter(([, y]) => y < lines) : counted;
    return { ...this.base, floor: item, counted: poured ? [] : seen, split };
  }
  protected pointed(): Cell[] {
    const { item, counted, course, split, hint } = this.state;
    const all = cells(item);
    if (course.stage === "count") return all.filter((c) => !counted.some((d) => same(c, d)));
    if (course.stage === "rows") return all.filter(([, y]) => y === 0);
    if (course.stage === "edge" || course.stage === "lengths") return all.filter(([x, y]) => !x || !y);
    return cellsOf(
      (parts(item, split ?? (item.cut ? "across" : "down")) as NonNullable<ReturnType<typeof parts>>)[
        hint === 1 ? 0 : 1
      ],
    );
  }
  protected moved(spot: "line" | "split"): Partial<Did> {
    const { lines, split, item } = this.state;
    return spot === "line"
      ? { lines: lines === item.h ? 1 : lines + 1 }
      : { split: split === "across" || !item.cut ? "down" : "across" };
  }
  /** The player walks over a tile. */
  step(x: number, y: number) {
    const { item, counted } = this.state;
    if (
      !this.open ||
      this.state.aiming ||
      !(this.help as Help).step ||
      !isOn(item, x, y) ||
      counted.some((c) => same(c, [x, y]))
    )
      return;
    this.set({ counted: [...counted, [x, y]], note: null });
    this.cue("count");
  }
}
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];

export const taskView = ({ state }: Pick<Session, "state">) => viewOf(state, lesson);
export const summaryOf = (state: Pick<State, "test" | "course">): Summary => endOf(state, lesson);
