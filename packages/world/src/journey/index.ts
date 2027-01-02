import type { Files } from "../ahead";
import { journey } from "./place";
import { Ride } from "./ride";
import { SeaWindow } from "./sea/window";

export type { Pin, Sight, Way } from "./globe";
export type { Inside, Room } from "./inside";
export { Journey } from "./journey";
export type { By } from "./lines";
export { aboard, floor, journey, view } from "./place";
export { BREATHES, type Kind, type SeaSight, SeaWindow } from "./sea/window";
/** What the window under the sea is made of. */
export const seaFiles = (): Files => SeaWindow.files();
/** All that the place is made of, for whoever brings it before one gets here. */
export const journeyFiles = (): Files => [journey.file, ...Object.values(journey.pictures), ...Ride.files()];
