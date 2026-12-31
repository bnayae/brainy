import {
  type Course,
  chapters,
  enter,
  type Help,
  helpOf,
  isKind,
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
import { type Item, isShape } from "./item";
import { type Miss, type Pour, pour } from "./miss";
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
import * as shapes from "./shapes";
import { demo } from "./show";
import { type Together, together } from "./together";
import * as words from "./words";

export { MOST } from "./round";

/**
 * The places where one can do something. aim: set how much light, and send it. line: a line of light over one more row.
 * split: a line that divides the floor. twin: another one like the shape comes, and turns until both make a shape that one
 * knows. shift: a part of the shape goes to its other side.
 */
export type Spot = "aim" | "line" | "split" | "twin" | "shift";
/** What was done on the floor: tiles that were walked on, rows that were lit, how it is divided, and what was moved. */
interface Did {
  counted: Cell[];
  lines: number;
  split: Split | null;
  /** How much of what moves beside a shape is where it goes to. */
  joined: number;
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
  /** A shape with sides that lean, and the floor is what it and its twin need. Joined: the twin or the part is there. */
  shape: shapes.Shape | null;
  joined: number;
}
export type Scene = SceneOf<Floors, Ground>;
export type State = StateOf<Floors>;
export type SessionOptions = Options<Floors>;
export type Summary = SummaryOf<Floors>;

const lesson: Lesson<Floors> = {
  stages,
  chapters,
  first: enter("count"),
  enter,
  pick,
  pickTest,
  solved: (course, how) => solved(course as Course, how),
  helpOf,
  noHelp,
  seen,
  spotsOf: ({ line, split, move }) => [
    "aim",
    ...(line ? ["line" as const] : []),
    ...(split ? ["split" as const] : []),
    ...(move ? [move] : []),
  ],
  area: (item) => (isShape(item) ? shapes.area(item) : area(item)),
  // While all of the tiles are counted, nobody saw the sides.
  pour: (item, amount, { lengths, tiles }) =>
    isShape(item) ? shapes.pour(item, amount) : pour(item, amount, lengths || tiles === "edge"),
  together: (item) => (isShape(item) ? shapes.together(item) : together(item)),
  why: (item) => (isShape(item) ? shapes.why(item) : undefined),
  fresh: { counted: [], lines: 0, split: null, joined: 0 },
  // A line that divides the floor doesn't count anything.
  tried: ({ counted, lines }) => counted.length > 0 || lines > 0,
  demo,
  words: {
    ...words,
    rule: { ...words.rule, ...shapes.words.rule },
    stageName: { ...words.stageName, ...shapes.words.stageName },
    described: (item) => (isShape(item) ? shapes.words.described(item) : words.described(item)),
    right: (item, stage) =>
      isShape(item)
        ? shapes.words.right(item)
        : words.right(item, stage as Parameters<typeof words.right>[1]),
    exact: (item) => shapes.words.exact(item as shapes.Shape),
    why: (item, test, flat) => shapes.words.why(item as shapes.Shape, test, flat),
    math: (item) => (isShape(item) ? shapes.words.math(item) : undefined),
    told: (item, { miss }) =>
      !miss
        ? ""
        : isShape(item)
          ? shapes.words.told(item, miss as shapes.ShapeMiss)
          : words.told(miss as Miss),
    hints: (item, stage) =>
      isShape(item)
        ? shapes.words.hints[shapes.kindOf(item)](item)
        : words.hints[stage as keyof typeof words.hints](item),
    done: (item, { lines, counted, split, joined }) =>
      isShape(item)
        ? joined
          ? shapes.words.done(item, joined)
          : undefined
        : lines
          ? words.lined(lines, item.w)
          : counted.length
            ? words.counted(counted.length)
            : split
              ? words.divided(item, split)
              : undefined,
    subjectOf: (stage) => (isKind(stage) ? "shapes" : stage === "corner" || stage === "big" ? stage : "rect"),
  },
};

/** The game on the stage without a screen. */
export class Session extends Round<Floors, Ground> {
  constructor(options: SessionOptions) {
    super(options, lesson);
  }
  get ground(): Ground {
    const { item, counted, lines, split, poured, joined, why } = this.state;
    if (isShape(item)) {
      const { base } = this;
      // What moved stays while the light comes, and then the shape is as it was. Only light that fell on the twin keeps it.
      const there = poured ? Number(!!poured.twin) : joined;
      const { floor } = shapes.laid(item);
      return {
        ...base,
        floor,
        counted: [],
        split: null,
        shape: item,
        joined: this.told
          ? (this.told.joined ?? 0)
          : there || (why?.seen != null ? (why.reasons[why.seen]?.point.joined ?? 0) : 0),
      };
    }
    const seen = lines ? cells(item).filter(([, y]) => y < lines) : counted;
    return {
      ...this.base,
      floor: item,
      counted: poured ? [] : seen,
      split: this.told ? (this.state.together?.split ?? null) : split,
      shape: null,
      joined: 0,
    };
  }
  /** At the circle on the right there is what moves next, or what moved last, and that brings all of it back. */
  override get spots(): Spot[] {
    const { item, joined } = this.state;
    if (!isShape(item)) return super.spots;
    const { moves } = shapes.laid(item);
    const move = moves[Math.min(joined, moves.length - 1)]?.turn ? "twin" : "shift";
    return super.spots.map((s) => (s === "aim" ? s : move));
  }
  protected pointed(): Cell[] {
    const { item, counted, course, split, hint } = this.state;
    if (isShape(item)) {
      const all = shapes.touched(shapes.laid(item).dots);
      return hint === 1 ? all.filter(([, y]) => !y) : all;
    }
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
  /** The first of a kind is understood by what moves, and only then comes the light. */
  protected first(): Spot | null {
    const { course, item, joined } = this.state;
    const { move } = this.help as Help;
    if (!move || (course.solved && !course.eased) || !isShape(item)) return null;
    return shapes.next(item, joined) ? (this.spots[1] ?? null) : "aim";
  }
  protected moved(spot: Exclude<Spot, "aim">): Partial<Did> {
    const { lines, split, item, joined } = this.state;
    if (isShape(item)) return { joined: shapes.next(item, joined) ? joined + 1 : 0 };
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
