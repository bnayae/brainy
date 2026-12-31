// The one door between the two sides (AGENTS.md): the view takes everything from here,
// and nothing in this folder knows how the game looks.
export { type Help, type Stage, type Subject, stages } from "./course";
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
  written,
} from "./floor";
export { type Item, item } from "./item";
export type { Pour } from "./miss";
export {
  type Cue,
  type Ground,
  type Scene,
  Session,
  type Spot,
  type State,
  type Summary,
  summaryOf,
  type TaskView,
  taskView,
} from "./session";
export { type Step, stepOf, type Together } from "./together";
export { stageName, subjectName } from "./words";
