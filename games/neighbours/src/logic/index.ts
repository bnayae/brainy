// The one door between the two sides (AGENTS.md): the view takes everything from here.

export {
  BLOW,
  type Craft,
  type Feast,
  type FeastAnswer,
  type Form,
  feasts,
  forms,
  GOES,
  Paper,
  type PaperAnswer,
  type PaperPoint,
  type PaperState,
  SHEETS,
  type Tool,
} from "./paper";
export {
  Canyon,
  type Care,
  type CareAnswer,
  cares,
  type Find,
  finds,
  layers,
  type Rock,
  type RockAnswer,
  type RockPoint,
  type RockState,
  rocks,
  SEES,
  type Was,
} from "./rock";
export { type Country, countries, type Route, route } from "./route";
export {
  type Animal,
  type Answer,
  animals,
  breathes,
  FOLLOWS,
  isAnimal,
  Sea,
  type SeaKept,
  type SeaPoint,
  type SeaState,
  type SeaTask,
  seaTask,
} from "./sea";
export {
  type Choice,
  isPlace,
  type Options,
  type Phase,
  type Place,
  type Point,
  places,
  type Result,
  Session,
  type State,
  soFar,
} from "./session";
export { type Clue, type From, type Neighbour, Way, type WayPoint, type WayState, ways } from "./way";
