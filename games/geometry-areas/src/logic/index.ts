// The one door between the two sides (AGENTS.md): the view takes everything from here,
// and nothing in this folder knows how the game looks.
export { type Help, isKind, type Stage, type Subject, stages } from "./course";
/** The second place where areas are learned, with names of its own. */
export * as fields from "./fields";
export {
  area,
  type Cell,
  cells,
  type Floor,
  isOn,
  missing,
  type Part,
  parts,
  ring,
  type Side,
  type Split,
  TEN,
  written,
} from "./floor";
export { type Item, isShape, item } from "./item";
export { made } from "./made";
export { comesTo, type Mark, type Token, type Trace } from "./marks";
export type { Pour } from "./miss";
/** The third place: a fox out of shapes, on the square. */
export * as mosaic from "./mosaic";
export {
  type Choice,
  type Cue,
  type Effort,
  endOf,
  type GroundOf,
  type Kind,
  type Options,
  type Round,
  type SceneOf,
  type SummaryOf,
  soFar,
  type TaskView,
  viewOf,
} from "./round";
export {
  type Floors,
  type Ground,
  type Scene,
  Session,
  type Spot,
  type State,
  type Summary,
  summaryOf,
  taskView,
} from "./session";
/** The shapes with sides that lean: where their corners are, and what moves. */
export * as shapes from "./shapes";
export type { Point, Reason, Seen } from "./teach";
export { type Step, stepOf, type Together } from "./together";
export { subjectName } from "./words";
