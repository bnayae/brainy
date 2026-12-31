import type { Charge, ChargeOptions } from "../charge";
import type { powers } from "../powers";
import { BoardCharge } from "./board";
import { PalmsCharge } from "./palms";
import { RobotCharge } from "./robot";
import { ToeCharge } from "./toe";
import { WatchCharge } from "./watch";

/** How each power sets an amount of light and pours it. A new power can't be left without a way. */
export const charges: Record<keyof typeof powers, new (o: ChargeOptions) => Charge> = {
  draw: WatchCharge,
  kick: ToeCharge,
  pulse: PalmsCharge,
  robot: RobotCharge,
  surf: BoardCharge,
};
