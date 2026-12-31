import type { Cell } from "../floor";
import { enter } from "../ladder";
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
import {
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
import { area, type Field, halves, roads, side, sown } from "./field";
import type { FieldItem } from "./item";
import { type Watered, water } from "./miss";
import { demo, mathOf, why } from "./teach";
import { type Together, together } from "./together";
import * as words from "./words";

/** aim: set how much water, and send it. fold: one half over the other. join: push together what the roads left. */
export type Spot = "aim" | "fold" | "join";
interface Did {
  folded: boolean;
  joined: boolean;
}
/** The fields beside the city: beds, and water. */
export interface Fields {
  item: FieldItem;
  stage: Stage;
  subject: Subject;
  spot: Spot;
  help: Help;
  did: Did;
  poured: Watered;
  together: Together;
}
/** What is on the field now. */
export interface Ground extends GroundOf<Fields>, Did {
  field: Field;
  /** The part that is asked about stands out: it isn't blooming yet. */
  marked: boolean;
}
export type Scene = SceneOf<Fields, Ground>;
export type State = StateOf<Fields>;
export type Summary = SummaryOf<Fields>;

const lesson: Lesson<Fields> = {
  stages,
  first: enter("half"),
  enter,
  pick,
  pickTest,
  solved,
  helpOf,
  noHelp,
  seen,
  spotsOf: ({ fold, join }) => [
    "aim",
    ...(fold ? ["fold" as const] : []),
    ...(join ? ["join" as const] : []),
  ],
  area,
  pour: water,
  together,
  demo,
  why,
  fresh: { folded: false, joined: false },
  tried: ({ folded, joined }) => folded || joined,
  words: {
    ...words,
    math: (item) => `${mathOf(item)} = ${area(item)}`,
    told: (item, { miss }) => (miss ? words.told(item, miss) : ""),
    hints: (item, stage) => words.hints[stage](item),
    subjectOf: (stage) => (stage === "half" || stage === "peak" ? "trees" : "roads"),
  },
};

/** The game in the fields without a screen. */
export class Session extends Round<Fields, Ground> {
  constructor(options: Options<Fields>) {
    super(options, lesson);
  }
  get ground(): Ground {
    const { item, folded, joined, poured, pouring } = this.state;
    const marked = !poured || !!poured.miss;
    const dry = !poured && !pouring;
    // Water is seen on the field as it is, and not while a part of it is folded or pushed.
    return { ...this.base, field: item, marked, folded: folded && dry, joined: joined && dry };
  }
  /** Half after half, or the roads and then what they left. */
  protected pointed(): Cell[] {
    const { item, hint, joined } = this.state;
    if (item.peak !== undefined) {
      const [a] = halves(item);
      return (hint === 1 && a ? side(item, a, "front") : sown(item)).flat();
    }
    // While the parts are together there is no road to point at.
    if (hint === 2 || joined) return sown(item).flat();
    const { down, across } = roads(item);
    return [...down, ...across.filter(([x]) => x !== item.down)];
  }
  protected lessByHint() {
    const { down, across } = this.state.item;
    return { w: down !== undefined, h: across !== undefined };
  }
  /** In the first field of a stage one sees first what is equal, or what is left, and then comes the water. */
  protected first(): Spot | null {
    const { course, folded, joined } = this.state;
    if (course.solved && !course.eased) return null;
    return folded || joined ? "aim" : this.help.fold ? "fold" : this.help.join ? "join" : "aim";
  }
  protected moved(spot: "fold" | "join"): Partial<Did> {
    return spot === "fold" ? { folded: !this.state.folded } : { joined: !this.state.joined };
  }
}

export const taskView = ({ state }: Pick<Session, "state">) => viewOf(state, lesson);
export const summaryOf = (state: Pick<State, "test" | "course">): Summary => endOf(state, lesson);
