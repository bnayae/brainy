import { doorsStation } from "./doors";
import { geometryDoors } from "./doors-street";
import { street as streetOf } from "./fractions/street";

export default streetOf([doorsStation(geometryDoors.packs.flatMap((p) => p.items))]);
export { geometryDoors as street };
