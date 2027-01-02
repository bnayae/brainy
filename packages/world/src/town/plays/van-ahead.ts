import { capuchins } from "./capuchin";
import { vans } from "./van";

/** The vans and the monkeys of the fruit, before somebody builds them: a street that is ready has them from its first picture. */
export const fruitAhead = () => Promise.all([vans.bring(), capuchins.bring()]);
