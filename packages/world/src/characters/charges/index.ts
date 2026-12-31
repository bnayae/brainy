import type { Charge, ChargeOptions } from "../charge";
import type { powers } from "../powers";

/** How each power sets an amount of light and pours it. A new power can't be left without a way. */
export const charges: Record<keyof typeof powers, () => Promise<new (o: ChargeOptions) => Charge>> = {
  draw: () => import("./watch").then((m) => m.WatchCharge),
  kick: () => import("./toe").then((m) => m.ToeCharge),
  pulse: () => import("./palms").then((m) => m.PalmsCharge),
  robot: () => import("./robot").then((m) => m.RobotCharge),
  surf: () => import("./board").then((m) => m.BoardCharge),
};
