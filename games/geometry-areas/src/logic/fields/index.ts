// The rules of the fields, the second place where areas are learned. The view will take everything from here, once an
// owner has approved the drawing: specs/2026-12-30-2155-geometry-fields.md.
export {
  type Course,
  type Help,
  helpOf,
  joined,
  noHelp,
  type Stage,
  type Subject,
  solved,
  stages,
} from "./course";
export {
  area,
  bare,
  type Field,
  type Half,
  halves,
  lies,
  type Point,
  type Portion,
  piece,
  roads,
  sown,
  trees,
} from "./field";
export { type FieldItem, item } from "./item";
export { type Miss, missOf, type Watered, water } from "./miss";
export { type Together, together } from "./together";
export { described, hints, question, right, rule, stageName, subjectName, told } from "./words";
