import type { Cell, Side } from "../floor";
import { type Course, draw, enter, type How } from "../ladder";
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
} from "../round";
import { areaOf, type Figure, figureOf, heights, like, written } from "./figure";
import type { Height } from "./form";
import type { Part } from "./fox";
import { type FoxItem, lights, partsOf, type Stage, stages } from "./item";
import { type Shone, shine } from "./miss";
import { demo, why } from "./teach";
import { type Together, together } from "./together";
import * as words from "./words";

/** aim: set how much light, and send it. move: a step until the shape is a rectangle. It has no circle. */
export type Spot = "aim" | "move";
interface Did {
  /** How many steps were made until there is a rectangle. */
  joined: number;
}
/** `ghost`: it isn't a part of the fox, but one like it that the light draws. */
type Item = FoxItem & { ghost?: keyof typeof like };
export interface Help {
  /** The rectangle that it becomes is seen from the start. */
  moved: boolean;
}
/** The mosaic on the square: the parts of a fox, and light. */
export interface Fox {
  item: Item;
  stage: Stage;
  subject: "fox";
  spot: Spot;
  help: Help;
  did: Did;
  poured: Shone;
  together: Together;
}
/** What is on the mosaic now. */
export interface Ground extends GroundOf<Fox>, Did {
  /** Parts that have their colour, and those that are asked about. After it was right also those that are like them. */
  done: readonly Part[];
  asked: readonly Part[];
  also: readonly Part[];
  figure: Figure;
  lengths: readonly Side[];
  heights: readonly Height[];
  /** The light draws a shape over the mosaic, with other numbers. */
  ghost: boolean;
  /** The twin was counted too. */
  over: boolean;
  /** A hint speaks about the height. */
  tall: boolean;
  /** The time to see all of the fox. */
  all: boolean;
  /** Every part has its colour. */
  whole: boolean;
  /** Only a few parts are left. */
  soon: boolean;
}
export type Scene = SceneOf<Fox, Ground>;
export type State = StateOf<Fox>;
export type Summary = SummaryOf<Fox>;

const shapeOf = (t: Item) => (t.ghost ? like[t.ghost][t.use] : figureOf(t));
/** Every part is asked once, and then comes the next one. */
const solved = (c: Course<Stage>, _: How): Course<Stage> | "over" => {
  const next = stages[stages.indexOf(c.stage) + 1];
  return next ? enter(next) : "over";
};
const nameOf = (t: Item) => t.about;
const lesson: Lesson<Fox> = {
  stages,
  first: enter("body"),
  enter,
  pick: (pool, stage, used, random) => {
    const mine = pool.filter((t) => t.use === stage);
    // The one that comes first in the content is the easier one, and the next fox asks about the other.
    const fresh = mine.find((t) => !used.has(nameOf(t)));
    if (!fresh) return draw(pool, stage, nameOf, used, random);
    used.add(nameOf(fresh));
    return fresh;
  },
  // There is no test here.
  pickTest: () => [],
  solved,
  helpOf: (c) => ({ moved: c.eased }),
  noHelp: { moved: false },
  seen: () => ({ moved: true }),
  spotsOf: () => ["aim"],
  area: (item) => areaOf(shapeOf(item)),
  pour: (item, amount) => shine(shapeOf(item), amount),
  together: (item) => together(item.use),
  alike: (item) => ({ ...item, ghost: "together" }),
  untested: true,
  demo,
  why,
  fresh: { joined: 0 },
  tried: ({ joined }) => joined > 0,
  words: {
    ...words,
    math: (item) => (item.ghost ? undefined : words.math(item)),
    done: (item, did) => (item.ghost ? undefined : words.done(item, did)),
    described: (item) => (item.ghost ? "" : words.described(item)),
    told: (item, { miss }) => (miss ? words.told(item, miss) : ""),
    hints: (item, stage) => words.hints[stage](item),
    subjectOf: () => "fox",
  },
};
const lengths = new WeakMap<Figure, Side[]>();
const tall = new WeakMap<Figure, Height[]>();

/** The game on the mosaic without a screen. */
export class Session extends Round<Fox, Ground> {
  constructor(options: Options<Fox>) {
    super(options, lesson);
  }
  get ground(): Ground {
    const { item, joined, poured, pouring, phase, why, course, screen, hint } = this.state;
    const figure = shapeOf(item);
    const { base } = this;
    const right = !!poured && !poured.miss && !item.ghost;
    const over = screen === "over";
    const before = stages.slice(0, stages.indexOf(course.stage)).flatMap((s) => lights[s]);
    const steps = figure.moves?.steps ?? 0;
    const asked = item.ghost ? [] : partsOf(item);
    const reason = why?.seen != null ? why.reasons[why.seen] : undefined;
    // What was counted wrongly is seen: with its twin when that was counted too, and else as the rectangle that it becomes.
    const after = poured?.miss
      ? poured.miss.kind === "twin"
        ? 1
        : poured.miss.kind === "light"
          ? 0
          : steps
      : 0;
    const by = this.help.moved || (hint > 1 && phase === "ask") ? steps : 0;
    if (!lengths.has(figure)) lengths.set(figure, written(figure));
    if (!tall.has(figure)) tall.set(figure, heights(figure));
    return {
      ...base,
      joined: item.ghost
        ? (this.told?.joined ?? joined)
        : pouring || over
          ? 0
          : reason
            ? (reason.point.joined ?? 0)
            : poured
              ? after
              : by,
      done: before,
      asked,
      also: right || over ? lights[course.stage].filter((p) => !asked.includes(p)) : [],
      figure,
      lengths: lengths.get(figure) as Side[],
      heights: tall.get(figure) as Height[],
      ghost: !!item.ghost,
      over: poured?.miss?.kind === "twin" || !!reason?.point.whole,
      tall: hint === 1 && phase === "ask" && !pouring,
      all: over || (right && phase === "right"),
      whole: (right || over) && course.stage === stages.at(-1),
      soon: stages.indexOf(course.stage) >= stages.length - 2,
    };
  }
  protected pointed(): Cell[] {
    return [];
  }
  protected moved(): Partial<Did> {
    return { joined: this.state.joined + 1 };
  }
}
export const taskView = ({ state }: Pick<Session, "state">) => viewOf(state, lesson);
export const summaryOf = (state: Pick<State, "test" | "course">): Summary => endOf(state, lesson);
