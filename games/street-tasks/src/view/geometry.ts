import { made } from "../logic";
import { doorsStation } from "./doors";
import { geometryDoors } from "./doors-street";
import { street as streetOf } from "./fractions/street";

export default streetOf([doorsStation(made.gates(Math.random))]);
export { geometryDoors as street };
