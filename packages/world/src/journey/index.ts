import type { Files } from "../ahead";
import { journey } from "./place";
import { Ride } from "./ride";

export type { Pin, Sight, Way } from "./globe";
export { Journey } from "./journey";
export type { By } from "./lines";
export { aboard, floor, journey, view } from "./place";
/** All that the place is made of, for whoever brings it before one gets here. */
export const journeyFiles = (): Files => [journey.file, ...Object.values(journey.pictures), ...Ride.files()];
