import type { Charge, ChargeOptions } from "../charge";
import type { powers } from "../powers";

/** How each power sets an amount of light and pours it. A new power can't be left without a way. */
export const charges: Record<keyof typeof powers, () => Promise<new (o: ChargeOptions) => Charge>> = {
  draw: () => import("../own/draw").then((m) => m.WatchCharge),
  kick: () => import("../own/kick").then((m) => m.ToeCharge),
  pulse: () => import("../own/pulse").then((m) => m.PalmsCharge),
  robot: () => import("../own/robot").then((m) => m.RobotCharge),
  surf: () => import("../own/surf").then((m) => m.BoardCharge),
};
