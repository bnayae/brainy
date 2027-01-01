// The one door between the two sides (AGENTS.md): the view takes everything from here.
export { isLand, isPlace, type Land, lands, type Place, places } from "./places";
export { daysOf, type Road, roads, shownKm, speeds, type Vehicle, vehicles } from "./roads";
export {
  type Aim,
  aimAt,
  aims,
  backTo,
  type Choice,
  choices,
  daysSoFar,
  fromSaved,
  go,
  isOver,
  type Leg,
  lateBy,
  newTrip,
  type Plan,
  plan,
  shortcuts,
  spanOf,
  type Trip,
  toSave,
} from "./trip";
