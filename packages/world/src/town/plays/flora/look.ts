import type { Lens } from "./things";

/** One picture of what is explained, with all that is written in it. */
export type PlantsPicture =
  /** Three plants, each in its pot. `needs`: how much sun and water is good for each, and where it lives. */
  | {
      show: "homes";
      lens?: Lens;
      /** What is under the circles on the floor. In a low picture there is no room there, so it is written here. */
      names?: readonly string[];
      needs?: readonly { sun: number; water: number; name: string }[];
    }
  /** One that grew in the light, and one that grew in the dark. */
  | { show: "dark"; under: readonly [Lines, Lines] }
  /** A leaf, and what goes into it and comes out. */
  | { show: "sugar"; light: string; air: Lines; water: Lines; sugar: string; oxygen: Lines }
  /** Three pots with a seed in each: cold, good and hot. `names`: as above. `came`: what became of them. */
  | { show: "seeds"; lens?: Lens; names?: readonly string[]; came?: readonly string[] }
  /** Two pots cut open: with air between the crumbs, and with water. */
  | { show: "roots"; under: readonly [Lines, Lines] };
/** A few words, and under them a few smaller ones. */
export type Lines = readonly [string, string];
