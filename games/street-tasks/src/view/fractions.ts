import { fountainStation } from "./fractions/fountain";
import { street as streetOf } from "./fractions/street";
import { fractions } from "./fractions-street";

const tasks = fractions.packs.flatMap((p) => p.items);

export default streetOf([fountainStation(tasks)]);
export { fractions as street };
