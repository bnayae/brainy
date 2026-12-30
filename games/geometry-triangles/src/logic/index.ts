// The one door between the two sides (AGENTS.md): the view takes everything from here,
// and nothing in this folder knows how the game looks.
export { type Item, item, type Shape } from "./item";
export { type LessonStep, lesson, STEP_SECONDS } from "./lesson";
export type { Stage } from "./round";
export {
  type Act,
  type Cue,
  type How,
  type Mark,
  type Scene,
  Session,
  type State,
  type TaskView,
  taskView,
} from "./session";
export { type Shown, type Summary, summaryOf } from "./summary";
export { compared, cornerNames, type Together, wordsOf } from "./together";
export {
  type Angles,
  type Corner,
  height,
  largest,
  onBase,
  type Point,
  type Triangle,
  turned,
} from "./triangle";
export { intro } from "./words";
