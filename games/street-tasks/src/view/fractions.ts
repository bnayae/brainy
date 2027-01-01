import { fractions } from "../index";
import { fountainStation } from "./fractions/fountain";
import { street } from "./fractions/street";

const tasks = fractions.packs.flatMap((p) => p.items);

export default street([fountainStation(tasks)]);
