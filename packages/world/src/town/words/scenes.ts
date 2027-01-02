import { Paint, Write } from "./draws";
import { Cake, Plant } from "./grows";
import type { Happens } from "./happens";
import { Open, Rain } from "./opens";
import type { Turn } from "./seen";
import { Spill } from "./spill";

/** What happens to a thing, each in a small world of its own. */
export const scenes: Record<Turn, new () => Happens> = {
  spill: Spill,
  plant: Plant,
  eat: Cake,
  open: Open,
  write: Write,
  paint: Paint,
  rain: Rain,
};
